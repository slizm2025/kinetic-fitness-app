/**
 * KINETIC · 律动 — State Store, Compassionate Streak Engine, Active Workout & Analytics
 */

import {
  ACHIEVEMENTS,
  DEFAULT_TEMPLATES,
  EXERCISE_MAP,
  MUSCLE_GROUPS,
  MUSCLE_GROUP_MAP,
  createSeedData,
} from '../data/exercises.js';

export const STORAGE_KEY = 'kinetic_fitness_v1';

// ── Safe Persistence Layer (localStorage with in-memory fallback) ───────────

const memoryStorage = new Map();

function readStorage(key) {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage.getItem(key);
    }
  } catch {
    // Fallback to memory storage when localStorage is blocked or unavailable
  }
  return memoryStorage.has(key) ? memoryStorage.get(key) : null;
}

function writeStorage(key, value) {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      globalThis.localStorage.setItem(key, value);
      return;
    }
  } catch {
    // Fallback to memory storage on quota or security errors
  }
  memoryStorage.set(key, value);
}

// ── Date Helpers (strictly anchored to user's local timezone) ───────────────

export function getTodayDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDateKey(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

function shiftDateKey(dateKey, deltaDays) {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + deltaDays);
  return getTodayDateKey(d);
}

function diffDays(dateKeyA, dateKeyB) {
  const a = parseDateKey(dateKeyA);
  const b = parseDateKey(dateKeyB);
  return Math.round((a.getTime() - b.getTime()) / 86400000);
}

function getMondayDateKey(dateKey = getTodayDateKey()) {
  const d = parseDateKey(dateKey);
  const dow = d.getDay(); // 0=Sun..6=Sat
  const offsetToMon = dow === 0 ? -6 : 1 - dow;
  d.setDate(d.getDate() + offsetToMon);
  return getTodayDateKey(d);
}

export function calculateEst1RM(weight, reps) {
  const w = Number(weight) || 0;
  const r = Number(reps) || 0;
  if (w <= 0 || r <= 0) return 0;
  if (r === 1) return Math.round(w * 10) / 10;
  return Math.round(w * (1 + r / 30) * 10) / 10;
}

function generateId(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

// ── Internal State & Pub-Sub ────────────────────────────────────────────────

const listeners = new Set();

function normalizeState(raw) {
  const fallback = createSeedData();
  if (!raw || typeof raw !== 'object') return fallback;

  const settings = {
    weeklyGoal: Math.min(7, Math.max(1, Number(raw.settings?.weeklyGoal) || 4)),
    theme: raw.settings?.theme === 'dark' ? 'dark' : 'light',
    userName: typeof raw.settings?.userName === 'string' && raw.settings.userName.trim()
      ? raw.settings.userName.trim()
      : fallback.settings.userName,
    unit: raw.settings?.unit === 'lb' ? 'lb' : 'kg',
    soundEnabled: typeof raw.settings?.soundEnabled === 'boolean' ? raw.settings.soundEnabled : true,
  };

  const templates = Array.isArray(raw.templates) && raw.templates.length > 0
    ? raw.templates
    : fallback.templates;

  const workouts = Array.isArray(raw.workouts) ? raw.workouts : [];
  const checkIns = raw.checkIns && typeof raw.checkIns === 'object' ? raw.checkIns : {};
  const activeWorkout = raw.activeWorkout && typeof raw.activeWorkout === 'object'
    ? raw.activeWorkout
    : null;
  const unlockedAchievements = raw.unlockedAchievements && typeof raw.unlockedAchievements === 'object'
    ? raw.unlockedAchievements
    : {};

  return {
    version: 1,
    settings,
    templates,
    workouts,
    checkIns,
    activeWorkout,
    unlockedAchievements,
  };
}

function loadInitialState() {
  const rawStr = readStorage(STORAGE_KEY);
  if (rawStr) {
    try {
      const parsed = JSON.parse(rawStr);
      const normalized = normalizeState(parsed);
      return normalized;
    } catch {
      // Corrupted storage falls back cleanly to seed data
    }
  }
  const seeded = createSeedData();
  return seeded;
}

let state = loadInitialState();

function persist() {
  try {
    writeStorage(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore serialization errors
  }
}

function notify() {
  for (const listener of listeners) {
    try {
      listener(state);
    } catch (err) {
      console.error('[kinetic/store] listener error:', err);
    }
  }
}

function commit() {
  persist();
  notify();
}

export function subscribe(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getState() {
  return state;
}

// ── Activity Indexing & Compassionate Streak Engine ─────────────────────────

function buildDayActivityMap() {
  const map = new Map();

  for (const [dateKey, ci] of Object.entries(state.checkIns)) {
    if (!ci) continue;
    if (ci.type === 'workout' || ci.type === 'quick') {
      map.set(dateKey, 'workout');
    } else if (ci.type === 'rest') {
      if (!map.has(dateKey)) map.set(dateKey, 'rest');
    }
  }

  for (const w of state.workouts) {
    if (w?.date) {
      map.set(w.date, 'workout');
    }
  }

  return map;
}

function computeStreakMetrics() {
  const todayKey = getTodayDateKey();
  const currentWeekMonday = getMondayDateKey(todayKey);
  const dayMap = buildDayActivityMap();

  // 1. Current streak (walk backwards from today if active, else yesterday for morning grace)
  const todayActivity = dayMap.get(todayKey) || 'none';
  const startKey = todayActivity !== 'none' ? todayKey : shiftDateKey(todayKey, -1);

  let currentStreak = 0;
  let hasActiveWorkout = false;
  let shieldUsedThisWeek = false;
  let consecutiveMissesBack = 0;
  const missedPerWeekBack = {};
  const pendingShields = [];
  const restDatesAccepted = [];

  for (let i = 0; i < 365; i++) {
    const cursor = shiftDateKey(startKey, -i);
    const type = dayMap.get(cursor) || 'none';
    const weekKey = getMondayDateKey(cursor);

    if (type === 'workout') {
      // Confirm any bridged shields after this workout
      for (const sWeek of pendingShields) {
        if (sWeek === currentWeekMonday) shieldUsedThisWeek = true;
      }
      pendingShields.length = 0;
      consecutiveMissesBack = 0;
      currentStreak += 1;
      hasActiveWorkout = true;
    } else if (type === 'rest') {
      // Compassionate rule: up to 2 mindful rest days per 7-day window preserve continuity
      const restsWithin7d = restDatesAccepted.filter((d) => Math.abs(diffDays(d, cursor)) < 7).length;
      if (restsWithin7d < 2) {
        for (const sWeek of pendingShields) {
          if (sWeek === currentWeekMonday) shieldUsedThisWeek = true;
        }
        pendingShields.length = 0;
        consecutiveMissesBack = 0;
        restDatesAccepted.push(cursor);
        currentStreak += 1;
      } else if (consecutiveMissesBack === 0 && (missedPerWeekBack[weekKey] || 0) < 1) {
        missedPerWeekBack[weekKey] = 1;
        consecutiveMissesBack += 1;
        pendingShields.push(weekKey);
      } else {
        break;
      }
    } else {
      // Missed day: 1 weekly streak shield per Mon–Sun week bridges a single isolated missed day
      if (consecutiveMissesBack === 0 && (missedPerWeekBack[weekKey] || 0) < 1) {
        missedPerWeekBack[weekKey] = 1;
        consecutiveMissesBack += 1;
        pendingShields.push(weekKey);
      } else {
        break;
      }
    }
  }

  if (!hasActiveWorkout && restDatesAccepted.length === 0) {
    currentStreak = 0;
    shieldUsedThisWeek = false;
  }

  // 2. Best streak (scan chronologically across all history with identical compassionate rules)
  const allDates = Array.from(dayMap.keys()).sort();
  let bestStreak = currentStreak;

  if (allDates.length > 0) {
    const earliest = allDates[0];
    const totalSpan = Math.min(730, Math.max(0, diffDays(todayKey, earliest)) + 1);
    let run = 0;
    let consecutiveMissesFwd = 0;
    let recentRests = [];
    const missedPerWeekFwd = {};

    for (let i = 0; i < totalSpan; i++) {
      const cursor = shiftDateKey(earliest, i);
      const type = dayMap.get(cursor) || 'none';
      const weekKey = getMondayDateKey(cursor);

      if (type === 'workout') {
        run += 1;
        consecutiveMissesFwd = 0;
        if (run > bestStreak) bestStreak = run;
      } else if (type === 'rest') {
        recentRests = recentRests.filter((d) => diffDays(cursor, d) < 7);
        if (run > 0 && recentRests.length < 2) {
          recentRests.push(cursor);
          run += 1;
          consecutiveMissesFwd = 0;
          if (run > bestStreak) bestStreak = run;
        } else if (run > 0 && consecutiveMissesFwd === 0 && (missedPerWeekFwd[weekKey] || 0) < 1) {
          missedPerWeekFwd[weekKey] = 1;
          consecutiveMissesFwd += 1;
        } else {
          run = 0;
          consecutiveMissesFwd = 0;
          recentRests = [];
        }
      } else {
        if (run > 0 && consecutiveMissesFwd === 0 && (missedPerWeekFwd[weekKey] || 0) < 1) {
          missedPerWeekFwd[weekKey] = 1;
          consecutiveMissesFwd += 1;
        } else {
          run = 0;
          consecutiveMissesFwd = 0;
          recentRests = [];
        }
      }
    }
  }

  return {
    currentStreak,
    bestStreak,
    shieldUsedThisWeek,
    shieldAvailable: !shieldUsedThisWeek,
  };
}

export function getTodayCheckIn() {
  const todayKey = getTodayDateKey();
  return state.checkIns[todayKey] || null;
}

export function checkInToday({
  type = 'quick',
  mood = 'calm',
  energy = 3,
  note = '',
  workoutId = null,
} = {}) {
  const todayKey = getTodayDateKey();
  const validType = ['workout', 'rest', 'quick'].includes(type) ? type : 'quick';
  const existing = state.checkIns[todayKey];

  const record = {
    date: todayKey,
    type: validType,
    mood: mood || 'calm',
    energy: Math.min(5, Math.max(1, Number(energy) || 3)),
    note: typeof note === 'string' ? note.trim() : '',
    workoutId: workoutId || (validType === 'workout' ? existing?.workoutId || null : null),
    createdAt: new Date().toISOString(),
  };

  state.checkIns[todayKey] = record;
  syncAchievements();
  commit();
  return record;
}

export function getStreakStats() {
  const todayKey = getTodayDateKey();
  const mondayKey = getMondayDateKey(todayKey);
  const currentMonthPrefix = todayKey.slice(0, 7); // YYYY-MM

  const { currentStreak, bestStreak, shieldUsedThisWeek, shieldAvailable } = computeStreakMetrics();
  const dayMap = buildDayActivityMap();

  const weeklyGoal = state.settings.weeklyGoal || 4;
  let weeklyCompleted = 0;
  for (let i = 0; i < 7; i++) {
    const dk = shiftDateKey(mondayKey, i);
    if (dayMap.get(dk) === 'workout') {
      weeklyCompleted += 1;
    }
  }
  const weeklyProgressPct = Math.min(100, Math.round((weeklyCompleted / Math.max(1, weeklyGoal)) * 100));

  let totalVolumeKg = 0;
  let totalMinutes = 0;
  for (const w of state.workouts) {
    totalVolumeKg += Number(w.totalVolumeKg) || 0;
    totalMinutes += Number(w.durationMin) || 0;
  }

  let activeDaysThisMonth = 0;
  for (const [dk, kind] of dayMap.entries()) {
    if (dk.startsWith(currentMonthPrefix) && (kind === 'workout' || kind === 'rest')) {
      activeDaysThisMonth += 1;
    }
  }

  const todayCheckIn = state.checkIns[todayKey];
  let momentumStatus = 'ready';
  if (todayCheckIn?.type === 'rest') {
    momentumStatus = 'resting';
  } else if (currentStreak >= 5 || weeklyProgressPct >= 75) {
    momentumStatus = 'flowing';
  } else if (currentStreak >= 1 || weeklyCompleted >= 1) {
    momentumStatus = 'building';
  }

  return {
    currentStreak,
    bestStreak,
    weeklyGoal,
    weeklyCompleted,
    weeklyProgressPct,
    shieldAvailable,
    shieldUsedThisWeek,
    totalWorkouts: state.workouts.length,
    totalVolumeKg: Math.round(totalVolumeKg),
    totalMinutes: Math.round(totalMinutes),
    activeDaysThisMonth,
    momentumStatus,
  };
}

const WEEKDAY_LABELS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
const WEEKDAY_SHORT = ['一', '二', '三', '四', '五', '六', '日'];

export function getWeekRhythm() {
  const todayKey = getTodayDateKey();
  const mondayKey = getMondayDateKey(todayKey);

  const workoutsByDate = new Map();
  for (const w of state.workouts) {
    if (!workoutsByDate.has(w.date)) workoutsByDate.set(w.date, []);
    workoutsByDate.get(w.date).push(w);
  }

  const days = [];
  for (let i = 0; i < 7; i++) {
    const date = shiftDateKey(mondayKey, i);
    const dayWorkouts = workoutsByDate.get(date) || [];
    const checkIn = state.checkIns[date] || null;
    const minutes = dayWorkouts.reduce((acc, w) => acc + (Number(w.durationMin) || 0), 0);
    const volume = dayWorkouts.reduce((acc, w) => acc + (Number(w.totalVolumeKg) || 0), 0);

    let status = 'missed';
    if (date > todayKey) {
      status = 'future';
    } else if (dayWorkouts.length > 0 || checkIn?.type === 'workout' || checkIn?.type === 'quick') {
      status = 'workout';
    } else if (checkIn?.type === 'rest') {
      status = 'rest';
    } else if (date === todayKey) {
      status = 'today';
    }

    days.push({
      date,
      dayLabel: WEEKDAY_LABELS[i],
      shortLabel: WEEKDAY_SHORT[i],
      isToday: date === todayKey,
      status,
      minutes: Math.round(minutes),
      volume: Math.round(volume),
      workoutCount: dayWorkouts.length,
      checkIn,
    });
  }

  return days;
}

// ── Historical Performance & PR Helpers ─────────────────────────────────────

export function getPreviousExercisePerformance(exerciseId) {
  for (const w of state.workouts) {
    const ex = w.exercises?.find((e) => e.exerciseId === exerciseId);
    if (!ex) continue;
    const completedSets = (ex.sets || []).filter((s) => s.completed !== false && (s.reps > 0 || s.weight > 0));
    if (completedSets.length === 0) continue;

    let bestWeight = 0;
    let bestEst1RM = 0;
    let bestSet = completedSets[0];

    for (const s of completedSets) {
      const est = calculateEst1RM(s.weight, s.reps);
      if (s.weight > bestWeight) bestWeight = s.weight;
      if (est > bestEst1RM) {
        bestEst1RM = est;
        bestSet = s;
      }
    }

    const summaryText = bestSet.weight > 0
      ? `${bestSet.weight}kg × ${bestSet.reps}`
      : `${bestSet.reps}${ex.type === 'timed' ? '秒' : ex.type === 'cardio' ? '分' : '次'}`;

    return {
      date: w.date,
      workoutId: w.id,
      sets: completedSets.map((s) => ({ weight: Number(s.weight) || 0, reps: Number(s.reps) || 0 })),
      bestWeight,
      bestEst1RM,
      summaryText,
    };
  }
  return null;
}

function getHistoricalBest1RM(exerciseId) {
  let best = 0;
  let maxWeight = 0;
  for (const w of state.workouts) {
    const ex = w.exercises?.find((e) => e.exerciseId === exerciseId);
    if (!ex) continue;
    for (const s of ex.sets || []) {
      if (s.completed === false) continue;
      const weight = Number(s.weight) || 0;
      const reps = Number(s.reps) || 0;
      if (weight > maxWeight) maxWeight = weight;
      const est = calculateEst1RM(weight, reps);
      if (est > best) best = est;
    }
  }
  return { best1RM: best, maxWeight };
}

// ── Active Workout Session Engine ───────────────────────────────────────────

function createActiveExerciseEntry(exerciseId, overrides = {}) {
  const meta = EXERCISE_MAP[exerciseId];
  if (!meta) return null;

  const prev = getPreviousExercisePerformance(exerciseId);
  const targetSets = Math.max(1, Number(overrides.targetSets) || meta.defaultSets || 3);
  const restSec = overrides.restSec !== undefined ? Number(overrides.restSec) : (meta.type === 'strength' ? 90 : 45);

  const sets = Array.from({ length: targetSets }, (_, idx) => {
    const ghost = prev?.sets?.[idx] || prev?.sets?.[prev.sets.length - 1];
    const weight = ghost && ghost.weight > 0
      ? ghost.weight
      : (overrides.targetWeight !== undefined ? Number(overrides.targetWeight) : meta.defaultWeight);
    const reps = ghost && ghost.reps > 0
      ? ghost.reps
      : (overrides.targetReps !== undefined ? Number(overrides.targetReps) : meta.defaultReps);

    return {
      id: generateId('set'),
      weight: Number(weight) || 0,
      reps: Number(reps) || 0,
      completed: false,
      isPR: false,
      est1RM: 0,
      completedAt: null,
    };
  });

  return {
    exerciseId: meta.id,
    name: meta.name,
    enName: meta.enName,
    muscle: meta.muscle,
    secondaryMuscles: [...meta.secondaryMuscles],
    equipment: meta.equipment,
    type: meta.type,
    cue: meta.cue,
    restSec,
    prevSets: prev ? prev.sets : [],
    prevSummary: prev ? prev.summaryText : null,
    sets,
  };
}

export function startWorkout(templateIdOrCustom) {
  let template = null;

  if (typeof templateIdOrCustom === 'string') {
    template = state.templates.find((t) => t.id === templateIdOrCustom)
      || DEFAULT_TEMPLATES.find((t) => t.id === templateIdOrCustom)
      || null;
  } else if (templateIdOrCustom && typeof templateIdOrCustom === 'object') {
    template = templateIdOrCustom;
  }

  const exercises = (template?.exercises || [])
    .map((item) => {
      if (typeof item === 'string') return createActiveExerciseEntry(item);
      return createActiveExerciseEntry(item.exerciseId, item);
    })
    .filter(Boolean);

  state.activeWorkout = {
    id: generateId('w'),
    templateId: template?.id || 'custom',
    name: template?.name || '自由训练',
    subtitle: template?.subtitle || '按自己的节奏专注当下每一组动作',
    focus: template?.focus || '综合训练',
    accent: template?.accent || 'vermilion',
    startedAt: new Date().toISOString(),
    exercises,
  };

  commit();
  return state.activeWorkout;
}

export function getActiveWorkout() {
  return state.activeWorkout;
}

export function updateSet(exerciseIdx, setIdx, patch = {}) {
  const active = state.activeWorkout;
  const ex = active?.exercises?.[exerciseIdx];
  const set = ex?.sets?.[setIdx];
  if (!set) return null;

  if (patch.weight !== undefined) {
    const w = Number(patch.weight);
    set.weight = Number.isFinite(w) && w >= 0 ? Math.round(w * 100) / 100 : 0;
  }
  if (patch.reps !== undefined) {
    const r = Number(patch.reps);
    set.reps = Number.isFinite(r) && r >= 0 ? Math.round(r) : 0;
  }
  if (set.completed && ex.type === 'strength') {
    set.est1RM = calculateEst1RM(set.weight, set.reps);
  }

  commit();
  return set;
}

export function toggleSetComplete(exerciseIdx, setIdx) {
  const active = state.activeWorkout;
  const ex = active?.exercises?.[exerciseIdx];
  const set = ex?.sets?.[setIdx];
  if (!set) {
    return { completed: false, isPR: false, est1RM: 0, restSec: 0 };
  }

  set.completed = !set.completed;

  if (!set.completed) {
    set.isPR = false;
    set.est1RM = 0;
    set.completedAt = null;
    commit();
    return { completed: false, isPR: false, est1RM: 0, restSec: 0 };
  }

  let isPR = false;
  let est1RM = 0;

  if (ex.type === 'strength' && set.weight > 0 && set.reps > 0) {
    est1RM = calculateEst1RM(set.weight, set.reps);
    const { best1RM: historicalBest } = getHistoricalBest1RM(ex.exerciseId);

    // Also check other completed sets in this active session so PR triggers on new peak
    let sessionPrevBest = 0;
    ex.sets.forEach((other, idx) => {
      if (idx !== setIdx && other.completed && other.est1RM > sessionPrevBest) {
        sessionPrevBest = other.est1RM;
      }
    });

    const benchmark = Math.max(historicalBest, sessionPrevBest);
    if (historicalBest > 0 && est1RM > benchmark) {
      isPR = true;
    }
  }

  set.est1RM = est1RM;
  set.isPR = isPR;
  set.completedAt = new Date().toISOString();

  commit();
  return {
    completed: true,
    isPR,
    est1RM,
    restSec: ex.restSec || 90,
  };
}

export function addSet(exerciseIdx) {
  const active = state.activeWorkout;
  const ex = active?.exercises?.[exerciseIdx];
  if (!ex) return null;

  const last = ex.sets[ex.sets.length - 1];
  const meta = EXERCISE_MAP[ex.exerciseId];
  const newSet = {
    id: generateId('set'),
    weight: last ? last.weight : (meta?.defaultWeight || 0),
    reps: last ? last.reps : (meta?.defaultReps || 10),
    completed: false,
    isPR: false,
    est1RM: 0,
    completedAt: null,
  };
  ex.sets.push(newSet);
  commit();
  return newSet;
}

export function removeSet(exerciseIdx, setIdx) {
  const active = state.activeWorkout;
  const ex = active?.exercises?.[exerciseIdx];
  if (!ex || setIdx < 0 || setIdx >= ex.sets.length) return null;

  ex.sets.splice(setIdx, 1);
  commit();
  return ex.sets;
}

export function addExerciseToActive(exerciseId) {
  if (!state.activeWorkout) {
    startWorkout(null);
  }
  const entry = createActiveExerciseEntry(exerciseId);
  if (!entry) return null;

  state.activeWorkout.exercises.push(entry);
  commit();
  return entry;
}

export function removeExerciseFromActive(exerciseIdx) {
  const active = state.activeWorkout;
  if (!active || exerciseIdx < 0 || exerciseIdx >= active.exercises.length) return null;

  active.exercises.splice(exerciseIdx, 1);
  commit();
  return active.exercises;
}

export function finishActiveWorkout({
  rpe = 7,
  mood = 'energized',
  note = '',
  durationMin = null,
} = {}) {
  const active = state.activeWorkout;
  if (!active) return null;

  const finishedAt = new Date().toISOString();
  const date = getTodayDateKey();
  const elapsedMin = Math.round((new Date(finishedAt).getTime() - new Date(active.startedAt).getTime()) / 60000);
  const finalDurationMin = durationMin !== null && Number.isFinite(Number(durationMin))
    ? Math.max(1, Math.round(Number(durationMin)))
    : Math.max(1, elapsedMin || 1);

  let totalVolumeKg = 0;
  let totalSets = 0;
  let totalReps = 0;
  const musclesSet = new Set();
  const prs = [];

  const finalizedExercises = [];

  for (const ex of active.exercises) {
    const completedSets = ex.sets.filter((s) => s.completed);
    if (completedSets.length === 0) continue;

    musclesSet.add(ex.muscle);

    const { best1RM: prevBest1RM } = getHistoricalBest1RM(ex.exerciseId);
    let sessionBestSet = null;

    const cleanSets = completedSets.map((s) => {
      const weight = Number(s.weight) || 0;
      const reps = Number(s.reps) || 0;
      const est1RM = ex.type === 'strength' ? calculateEst1RM(weight, reps) : 0;

      if (ex.type === 'strength' && weight > 0 && reps > 0) {
        totalVolumeKg += weight * reps;
        if (!sessionBestSet || est1RM > sessionBestSet.est1RM) {
          sessionBestSet = { weight, reps, est1RM };
        }
      }
      totalSets += 1;
      totalReps += reps;

      return {
        id: s.id,
        weight,
        reps,
        completed: true,
        isPR: Boolean(s.isPR),
        est1RM,
        completedAt: s.completedAt || finishedAt,
      };
    });

    if (ex.type === 'strength' && sessionBestSet && prevBest1RM > 0 && sessionBestSet.est1RM > prevBest1RM) {
      prs.push({
        exerciseId: ex.exerciseId,
        exerciseName: ex.name,
        weight: sessionBestSet.weight,
        reps: sessionBestSet.reps,
        est1RM: sessionBestSet.est1RM,
        prevBest1RM,
      });
    }

    finalizedExercises.push({
      exerciseId: ex.exerciseId,
      name: ex.name,
      enName: ex.enName,
      muscle: ex.muscle,
      secondaryMuscles: [...(ex.secondaryMuscles || [])],
      equipment: ex.equipment,
      type: ex.type,
      restSec: ex.restSec,
      sets: cleanSets,
    });
  }

  const log = {
    id: active.id,
    date,
    startedAt: active.startedAt,
    finishedAt,
    templateId: active.templateId,
    name: active.name,
    focus: active.focus,
    accent: active.accent,
    durationMin: finalDurationMin,
    totalVolumeKg: Math.round(totalVolumeKg),
    totalSets,
    totalReps,
    rpe: Math.min(10, Math.max(1, Number(rpe) || 7)),
    mood: mood || 'energized',
    note: typeof note === 'string' ? note.trim() : '',
    musclesWorked: Array.from(musclesSet),
    prs,
    exercises: finalizedExercises,
  };

  state.workouts.unshift(log);
  state.activeWorkout = null;

  // Auto-create/update today's workout check-in
  state.checkIns[date] = {
    date,
    type: 'workout',
    mood: log.mood,
    energy: Math.min(5, Math.max(2, 6 - Math.floor(log.rpe / 3))),
    note: log.note || `完成了「${log.name}」`,
    workoutId: log.id,
    createdAt: finishedAt,
  };

  const newlyUnlocked = syncAchievements();
  const streakStats = getStreakStats();

  commit();

  return {
    ...log,
    newlyUnlocked,
    streakAfter: streakStats.currentStreak,
  };
}

export function cancelActiveWorkout() {
  if (!state.activeWorkout) return;
  state.activeWorkout = null;
  commit();
}

// ── Analytics, PRs, Recovery Map, Heatmap & Weekly Trends ───────────────────

export function getPersonalRecords() {
  const prMap = new Map();

  for (const w of state.workouts) {
    for (const ex of w.exercises || []) {
      if (ex.type !== 'strength') continue;
      for (const s of ex.sets || []) {
        if (s.completed === false) continue;
        const weight = Number(s.weight) || 0;
        const reps = Number(s.reps) || 0;
        if (weight <= 0 || reps <= 0) continue;

        const est1RM = calculateEst1RM(weight, reps);
        const current = prMap.get(ex.exerciseId);
        const meta = EXERCISE_MAP[ex.exerciseId];

        if (!current) {
          prMap.set(ex.exerciseId, {
            exerciseId: ex.exerciseId,
            name: ex.name || meta?.name || ex.exerciseId,
            enName: ex.enName || meta?.enName || '',
            muscle: ex.muscle || meta?.muscle || 'chest',
            muscleLabel: MUSCLE_GROUP_MAP[ex.muscle || meta?.muscle]?.label || '',
            equipment: ex.equipment || meta?.equipment || '',
            maxWeight: weight,
            bestWeight: weight,
            reps,
            est1RM,
            date: w.date,
          });
        } else {
          if (weight > current.maxWeight) {
            current.maxWeight = weight;
          }
          if (est1RM > current.est1RM) {
            current.est1RM = est1RM;
            current.bestWeight = weight;
            current.reps = reps;
            current.date = w.date;
          }
        }
      }
    }
  }

  return Array.from(prMap.values()).sort((a, b) => b.est1RM - a.est1RM);
}

export function getMuscleRecoveryMap() {
  const nowMs = Date.now();
  const WINDOW_HOURS = 72;

  const stats = {};
  for (const mg of MUSCLE_GROUPS) {
    stats[mg.id] = {
      id: mg.id,
      label: mg.label,
      recentSets: 0,
      weightedSets: 0,
      lastTrainedMs: null,
    };
  }

  for (const w of state.workouts) {
    const ts = new Date(w.finishedAt || w.startedAt || `${w.date}T18:00:00`).getTime();
    if (!Number.isFinite(ts)) continue;
    const hoursAgo = (nowMs - ts) / 3600000;
    if (hoursAgo < -1) continue;

    for (const ex of w.exercises || []) {
      const completedCount = (ex.sets || []).filter((s) => s.completed !== false).length;
      if (completedCount === 0) continue;

      const primary = stats[ex.muscle];
      if (primary) {
        if (primary.lastTrainedMs === null || ts > primary.lastTrainedMs) {
          primary.lastTrainedMs = ts;
        }
        if (hoursAgo <= WINDOW_HOURS) {
          primary.recentSets += completedCount;
          primary.weightedSets += completedCount;
        }
      }

      for (const secId of ex.secondaryMuscles || []) {
        const sec = stats[secId];
        if (!sec) continue;
        if (sec.lastTrainedMs === null || ts > sec.lastTrainedMs) {
          sec.lastTrainedMs = ts;
        }
        if (hoursAgo <= WINDOW_HOURS) {
          sec.weightedSets += completedCount * 0.45;
          sec.recentSets += Math.round(completedCount * 0.5);
        }
      }
    }
  }

  const result = {};
  for (const mg of MUSCLE_GROUPS) {
    const entry = stats[mg.id];
    const lastTrainedHoursAgo = entry.lastTrainedMs !== null
      ? Math.max(0, Math.round((nowMs - entry.lastTrainedMs) / 3600000))
      : null;

    if (entry.weightedSets <= 0 || lastTrainedHoursAgo === null || lastTrainedHoursAgo > WINDOW_HOURS) {
      result[mg.id] = {
        id: mg.id,
        label: mg.label,
        status: 'fresh',
        recoveryPct: 100,
        lastTrainedHoursAgo,
        recentSets: 0,
      };
      continue;
    }

    // Cardio recovers faster than heavy strength muscles
    const baseRecoveryHours = mg.id === 'cardio'
      ? 24
      : Math.min(72, 44 + entry.weightedSets * 2.2);

    const rawPct = Math.round((lastTrainedHoursAgo / baseRecoveryHours) * 100);
    const recoveryPct = Math.min(100, Math.max(12, rawPct));

    let status = 'fresh';
    if (recoveryPct < 45) {
      status = 'fatigued';
    } else if (recoveryPct < 80) {
      status = 'recovering';
    }

    result[mg.id] = {
      id: mg.id,
      label: mg.label,
      status,
      recoveryPct,
      lastTrainedHoursAgo,
      recentSets: Math.round(entry.recentSets),
    };
  }

  return result;
}

export function getRecommendedTemplate() {
  const recovery = getMuscleRecoveryMap();
  const templates = state.templates.length > 0 ? state.templates : DEFAULT_TEMPLATES;

  let bestTemplate = templates[0];
  let bestScore = -1;

  for (const tpl of templates) {
    const muscles = tpl.exercises
      .map((e) => EXERCISE_MAP[e.exerciseId]?.muscle)
      .filter(Boolean);
    if (muscles.length === 0) continue;

    const avgRecovery = muscles.reduce((acc, m) => acc + (recovery[m]?.recoveryPct ?? 100), 0) / muscles.length;
    // Slight preference for primary strength/cardio templates when fresh
    const priorityBonus = tpl.id === 'mobility-flow' ? -6 : 0;
    const score = avgRecovery + priorityBonus;

    if (score > bestScore) {
      bestScore = score;
      bestTemplate = tpl;
    }
  }

  return bestTemplate;
}

export function getHeatmapData(weeks = 12) {
  const todayKey = getTodayDateKey();
  const currentMonday = getMondayDateKey(todayKey);
  const startMonday = shiftDateKey(currentMonday, -7 * (Math.max(1, weeks) - 1));

  const workoutsByDate = new Map();
  for (const w of state.workouts) {
    if (!workoutsByDate.has(w.date)) workoutsByDate.set(w.date, []);
    workoutsByDate.get(w.date).push(w);
  }

  const cells = [];
  const totalDays = Math.max(1, weeks) * 7;

  for (let i = 0; i < totalDays; i++) {
    const date = shiftDateKey(startMonday, i);
    const isFuture = date > todayKey;
    const isToday = date === todayKey;
    const dayWorkouts = workoutsByDate.get(date) || [];
    const checkIn = state.checkIns[date] || null;

    let type = 'none';
    let level = 0;
    let volume = 0;
    let minutes = 0;
    let summary = isFuture ? '待开启' : '未记录';

    if (!isFuture) {
      if (dayWorkouts.length > 0) {
        type = 'workout';
        volume = dayWorkouts.reduce((acc, w) => acc + (Number(w.totalVolumeKg) || 0), 0);
        minutes = dayWorkouts.reduce((acc, w) => acc + (Number(w.durationMin) || 0), 0);
        const sets = dayWorkouts.reduce((acc, w) => acc + (Number(w.totalSets) || 0), 0);

        if (minutes >= 50 || volume >= 7500 || sets >= 20) level = 4;
        else if (minutes >= 35 || volume >= 4000 || sets >= 14) level = 3;
        else if (minutes >= 20 || volume >= 1500 || sets >= 8) level = 2;
        else level = 1;

        const names = dayWorkouts.map((w) => w.name).join(' · ');
        summary = volume > 0
          ? `${names} · ${minutes}分钟 · ${Math.round(volume).toLocaleString()}kg`
          : `${names} · ${minutes}分钟`;
      } else if (checkIn?.type === 'quick' || checkIn?.type === 'workout') {
        type = 'workout';
        level = 1;
        summary = checkIn.note ? `轻量打卡 · ${checkIn.note}` : '已完成今日轻律动打卡';
      } else if (checkIn?.type === 'rest') {
        type = 'rest';
        level = 1;
        summary = checkIn.note || '主动恢复日 · 守护节律';
      }
    }

    cells.push({
      date,
      weekday: i % 7,
      level,
      type,
      isToday,
      isFuture,
      volume: Math.round(volume),
      minutes: Math.round(minutes),
      summary,
    });
  }

  return cells;
}

export function getWeeklyTrends(weeks = 8) {
  const todayKey = getTodayDateKey();
  const currentMonday = getMondayDateKey(todayKey);
  const weeklyGoal = state.settings.weeklyGoal || 4;
  const count = Math.max(1, weeks);

  const trends = [];
  for (let wIdx = count - 1; wIdx >= 0; wIdx--) {
    const weekStart = shiftDateKey(currentMonday, -7 * wIdx);
    const weekEnd = shiftDateKey(weekStart, 6);

    let volumeKg = 0;
    let minutes = 0;
    let workouts = 0;
    let restDays = 0;
    const activeDates = new Set();

    for (const w of state.workouts) {
      if (w.date >= weekStart && w.date <= weekEnd) {
        workouts += 1;
        volumeKg += Number(w.totalVolumeKg) || 0;
        minutes += Number(w.durationMin) || 0;
        activeDates.add(w.date);
      }
    }

    for (let d = 0; d < 7; d++) {
      const dk = shiftDateKey(weekStart, d);
      const ci = state.checkIns[dk];
      if (!activeDates.has(dk) && ci?.type === 'rest') {
        restDays += 1;
      } else if (!activeDates.has(dk) && ci?.type === 'quick') {
        activeDates.add(dk);
      }
    }

    const [, mm, dd] = weekStart.split('-');
    trends.push({
      weekStart,
      weekLabel: wIdx === 0 ? '本周' : `${Number(mm)}/${Number(dd)}`,
      workouts,
      volumeKg: Math.round(volumeKg),
      minutes: Math.round(minutes),
      restDays,
      goalMet: activeDates.size >= weeklyGoal,
    });
  }

  return trends;
}

// ── Achievements Engine ─────────────────────────────────────────────────────

function evaluateAchievementProgress() {
  const streak = getStreakStats();
  const peakStreak = Math.max(streak.currentStreak, streak.bestStreak);

  let restCheckInCount = 0;
  for (const ci of Object.values(state.checkIns)) {
    if (ci?.type === 'rest') restCheckInCount += 1;
  }

  let prCount = 0;
  let morningWorkouts = 0;
  const musclesTrained = new Set();

  for (const w of state.workouts) {
    prCount += (w.prs || []).length;
    for (const m of w.musclesWorked || []) musclesTrained.add(m);
    if (w.startedAt) {
      const h = new Date(w.startedAt).getHours();
      if (h < 10) morningWorkouts += 1;
    }
  }

  return {
    'first-step': { current: state.workouts.length, target: 1 },
    'three-day-rhythm': { current: peakStreak, target: 3 },
    'full-week-flow': { current: peakStreak, target: 7 },
    'shield-guardian': { current: restCheckInCount + (streak.shieldUsedThisWeek ? 1 : 0), target: 2 },
    'pr-breaker': { current: prCount, target: 1 },
    'tonnage-10k': { current: streak.totalVolumeKg, target: 10000 },
    'balanced-sculptor': { current: musclesTrained.size, target: 6 },
    'morning-keeper': { current: morningWorkouts, target: 5 },
  };
}

function syncAchievements() {
  const progressMap = evaluateAchievementProgress();
  const newlyUnlocked = [];
  const nowIso = new Date().toISOString();

  for (const ach of ACHIEVEMENTS) {
    const p = progressMap[ach.id];
    if (!p) continue;
    if (p.current >= p.target && !state.unlockedAchievements[ach.id]) {
      state.unlockedAchievements[ach.id] = nowIso;
      newlyUnlocked.push({ ...ach, unlockedAt: nowIso });
    }
  }

  return newlyUnlocked;
}

export function getUnlockedAchievements() {
  const progressMap = evaluateAchievementProgress();

  return ACHIEVEMENTS.map((ach) => {
    const p = progressMap[ach.id] || { current: 0, target: ach.target || 1 };
    const unlockedAt = state.unlockedAchievements[ach.id] || null;
    const unlocked = Boolean(unlockedAt) || p.current >= p.target;
    const progressPct = Math.min(100, Math.round((p.current / Math.max(1, p.target)) * 100));

    return {
      ...ach,
      unlocked,
      unlockedAt,
      currentValue: p.current,
      progressPct,
      progressText: `${Math.min(p.current, p.target).toLocaleString()} / ${p.target.toLocaleString()} ${ach.unit}`,
    };
  });
}

// ── Templates, Logs, Settings & Data Portability ────────────────────────────

export function saveCustomTemplate(template) {
  if (!template || typeof template !== 'object') return null;

  const id = template.id || generateId('tpl');
  const cleanExercises = (template.exercises || [])
    .map((item) => {
      const exId = typeof item === 'string' ? item : item.exerciseId;
      const meta = EXERCISE_MAP[exId];
      if (!meta) return null;
      return {
        exerciseId: meta.id,
        targetSets: Math.max(1, Number(item.targetSets) || meta.defaultSets || 3),
        targetReps: Math.max(1, Number(item.targetReps) || meta.defaultReps || 10),
        targetWeight: Math.max(0, Number(item.targetWeight ?? meta.defaultWeight) || 0),
        restSec: Math.max(0, Number(item.restSec ?? 90) || 0),
      };
    })
    .filter(Boolean);

  const saved = {
    id,
    name: (template.name || '自定义训练计划').trim(),
    subtitle: (template.subtitle || '根据自身节奏量身定制的专属计划').trim(),
    focus: (template.focus || '自定义').trim(),
    estimatedMin: Math.max(5, Number(template.estimatedMin) || Math.max(15, cleanExercises.length * 8)),
    accent: ['vermilion', 'sage', 'ochre'].includes(template.accent) ? template.accent : 'vermilion',
    isDefault: Boolean(template.isDefault),
    isCustom: !template.isDefault,
    exercises: cleanExercises,
  };

  const idx = state.templates.findIndex((t) => t.id === id);
  if (idx >= 0) {
    state.templates[idx] = saved;
  } else {
    state.templates.unshift(saved);
  }

  commit();
  return saved;
}

export function deleteTemplate(templateId) {
  const before = state.templates.length;
  state.templates = state.templates.filter((t) => t.id !== templateId);
  if (state.templates.length === before) return false;
  commit();
  return true;
}

export function deleteWorkoutLog(logId) {
  const target = state.workouts.find((w) => w.id === logId);
  if (!target) return false;

  state.workouts = state.workouts.filter((w) => w.id !== logId);

  const ci = state.checkIns[target.date];
  if (ci && ci.workoutId === logId) {
    const anotherSameDay = state.workouts.find((w) => w.date === target.date);
    if (anotherSameDay) {
      ci.workoutId = anotherSameDay.id;
    } else {
      delete state.checkIns[target.date];
    }
  }

  commit();
  return true;
}

export function updateSettings(patch = {}) {
  if (!patch || typeof patch !== 'object') return state.settings;

  if (patch.weeklyGoal !== undefined) {
    state.settings.weeklyGoal = Math.min(7, Math.max(1, Number(patch.weeklyGoal) || 4));
  }
  if (patch.theme === 'light' || patch.theme === 'dark') {
    state.settings.theme = patch.theme;
  }
  if (typeof patch.userName === 'string' && patch.userName.trim()) {
    state.settings.userName = patch.userName.trim().slice(0, 24);
  }
  if (patch.unit === 'kg' || patch.unit === 'lb') {
    state.settings.unit = patch.unit;
  }
  if (typeof patch.soundEnabled === 'boolean') {
    state.settings.soundEnabled = patch.soundEnabled;
  }

  commit();
  return { ...state.settings };
}

export function exportDataJSON() {
  const payload = {
    app: 'KINETIC · 律动',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: state,
  };
  return JSON.stringify(payload, null, 2);
}

export function importDataJSON(jsonStr) {
  try {
    const parsed = typeof jsonStr === 'string' ? JSON.parse(jsonStr) : jsonStr;
    const rawData = parsed?.data && typeof parsed.data === 'object' ? parsed.data : parsed;
    if (!rawData || typeof rawData !== 'object' || (!Array.isArray(rawData.workouts) && !rawData.settings)) {
      return { ok: false, error: '无效的 KINETIC 备份文件格式' };
    }
    state = normalizeState(rawData);
    syncAchievements();
    commit();
    return {
      ok: true,
      workoutsCount: state.workouts.length,
      templatesCount: state.templates.length,
    };
  } catch (err) {
    return { ok: false, error: `JSON 解析失败：${err.message}` };
  }
}

export function resetDemoData() {
  const prevTheme = state.settings?.theme || 'light';
  state = createSeedData();
  state.settings.theme = prevTheme;
  syncAchievements();
  commit();
  return state;
}

export function clearAllData() {
  const prevSettings = { ...state.settings };
  state = {
    version: 1,
    settings: prevSettings,
    templates: DEFAULT_TEMPLATES.map((t) => ({
      ...t,
      exercises: t.exercises.map((e) => ({ ...e })),
    })),
    workouts: [],
    checkIns: {},
    activeWorkout: null,
    unlockedAchievements: {},
  };
  commit();
  return state;
}

// Initialize achievements on initial load and ensure initial seed is persisted
syncAchievements();
persist();
