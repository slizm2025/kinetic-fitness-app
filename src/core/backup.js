import { EXERCISE_MAP, MUSCLE_GROUP_MAP } from '../data/exercises.js';

const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => typeof value === 'string';
const amount = value => Number.isFinite(value) && value >= 0;
const timestamp = value => text(value) && Number.isFinite(Date.parse(value));
const day = value => timestamp(value) && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  new Date(value).toISOString().startsWith(value);
const known = (map, id) => text(id) && Object.prototype.hasOwnProperty.call(map, id);
const movement = item => object(item) && known(EXERCISE_MAP, item.exerciseId);
const load = set => object(set) && amount(set.weight) && amount(set.reps);
const identified = item => object(item) && text(item.id) && item.id.length > 0 && text(item.name);

function validExercise(ex, active) {
  if (!movement(ex) || !text(ex.name) || !amount(ex.restSec)) return false;
  const meta = EXERCISE_MAP[ex.exerciseId];
  return ex.type === meta.type && ex.muscle === meta.muscle &&
    Array.isArray(ex.secondaryMuscles) && ex.secondaryMuscles.every(id => known(MUSCLE_GROUP_MAP, id)) &&
    Array.isArray(ex.sets) && ex.sets.every(set => load(set) && text(set.id) &&
      typeof set.completed === 'boolean' && (set.completedAt == null || timestamp(set.completedAt))) &&
    (!active || (Array.isArray(ex.prevSets) && ex.prevSets.every(load)));
}

function validSession(log, active) {
  if (!identified(log) || !timestamp(log.startedAt) || !Array.isArray(log.exercises) ||
      !log.exercises.every(ex => validExercise(ex, active))) return false;
  return active || (day(log.date) && timestamp(log.finishedAt) && amount(log.durationMin) &&
    amount(log.totalSets) && amount(log.totalVolumeKg) && text(log.note) &&
    Array.isArray(log.prs) && log.prs.every(pr => movement(pr) && load(pr) && amount(pr.est1RM)) &&
    Array.isArray(log.musclesWorked) && log.musclesWorked.every(id => known(MUSCLE_GROUP_MAP, id)));
}

function validPlan(plan) {
  return identified(plan) && amount(plan.estimatedMin) && Array.isArray(plan.exercises) && plan.exercises.every(item =>
    movement(item) && Number.isInteger(item.targetSets) && item.targetSets > 0 && item.targetSets <= 100 &&
    amount(item.targetReps) && amount(item.targetWeight) && amount(item.restSec));
}

// A restore replaces the whole database. Never fill gaps in a partial file with sample data.
export function parseSnapshot(input) {
  const parsed = JSON.parse(typeof input === 'string' ? input : JSON.stringify(input));
  if (!object(parsed) || parsed.version !== 1) throw new Error('Invalid backup version');
  const data = 'data' in parsed ? parsed.data : parsed;
  if (!object(data) || data.version !== 1) throw new Error('Invalid snapshot version');
  const { settings, templates, workouts, activeWorkout, checkIns, unlockedAchievements } = data;
  if (!object(settings) || !text(settings.userName) || !amount(settings.weeklyGoal) ||
      settings.weeklyGoal < 1 || settings.weeklyGoal > 7 ||
      !['dark', 'light', 'system'].includes(settings.theme) || typeof settings.soundEnabled !== 'boolean' ||
      !Array.isArray(templates) || !templates.every(validPlan) ||
      !Array.isArray(workouts) || !workouts.every(log => validSession(log, false)) ||
      new Set(workouts.map(log => log.id)).size !== workouts.length ||
      new Set(templates.map(plan => plan.id)).size !== templates.length ||
      (activeWorkout !== null && (!validSession(activeWorkout, true) || workouts.some(w => w.id === activeWorkout.id))) ||
      !object(checkIns) || !Object.entries(checkIns).every(([key, ci]) => day(key) && object(ci) &&
        ci.date === key && ['workout', 'quick', 'rest'].includes(ci.type)) ||
      !object(unlockedAchievements) || !Object.values(unlockedAchievements).every(timestamp)) {
    throw new Error('Incomplete or invalid snapshot');
  }
  return data;
}
