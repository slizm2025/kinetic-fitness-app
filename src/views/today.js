/**
 * KINETIC · 律动 — Today View (今日节律中枢与每日签到)
 * Philosophy: "以节奏代替意志力" — compassionate streaks, weekly momentum ring,
 * low-friction daily check-in, muscle-readiness recommendation, and 1-tap routines.
 */

import { icon } from '../assets/icons.js';
import { EXERCISE_MAP, MUSCLE_GROUP_MAP } from '../data/exercises.js';
import {
  checkInToday,
  getMuscleRecoveryMap,
  getRecommendedTemplate,
  getState,
  getStreakStats,
  getTodayCheckIn,
  getTodayDateKey,
  getWeekRhythm,
  updateSettings,
} from '../core/store.js';
import { playCheckTick } from '../core/audio.js';

const WEEKDAY_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

const MOOD_OPTIONS = [
  { id: 'energized', label: '活力满满', iconName: 'bolt' },
  { id: 'calm', label: '专注平稳', iconName: 'sparkles' },
  { id: 'tired', label: '略感疲惫', iconName: 'moon' },
  { id: 'recovery', label: '松弛恢复', iconName: 'leaf' },
];

const MOOD_LABEL_MAP = Object.fromEntries(MOOD_OPTIONS.map((m) => [m.id, m.label]));

const ENERGY_HINTS = {
  1: '低电量 · 轻动或休整',
  2: '偏疲惫 · 建议微启动',
  3: '平稳 · 顺应节奏',
  4: '充沛 · 适合常规训练',
  5: '满格 · 冲刺好状态',
};

const DEFAULT_REST_NOTE = '今天交给恢复，让身体把努力沉淀下来';
const DEFAULT_QUICK_NOTE = '完成 5 分钟微启动唤醒，保持在节奏里';
const AUTO_DEFAULT_NOTES = new Set([DEFAULT_REST_NOTE, DEFAULT_QUICK_NOTE]);

function stripAutoDefaultNote(note) {
  const trimmed = typeof note === 'string' ? note.trim() : '';
  return AUTO_DEFAULT_NOTES.has(trimmed) ? '' : trimmed;
}

// Local ephemeral UI state scoped to today's date
let draftState = {
  dateKey: '',
  mood: 'calm',
  energy: 4,
  note: '',
  isEditing: false,
  altRecommendIdx: 0,
};

function ensureDraftForToday(existingCheckIn) {
  const todayKey = getTodayDateKey();
  if (draftState.dateKey !== todayKey) {
    draftState = {
      dateKey: todayKey,
      mood: existingCheckIn?.mood || 'calm',
      energy: existingCheckIn?.energy || 4,
      note: stripAutoDefaultNote(existingCheckIn?.note),
      isEditing: false,
      altRecommendIdx: 0,
    };
  }
}

function escapeHTML(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getTimeOfDayGreeting() {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) {
    return {
      greeting: '早安',
      subtitle: '以一次舒展开启今天，不必追求完美，保持在自己的节奏里。',
    };
  }
  if (h >= 12 && h < 18) {
    return {
      greeting: '午安',
      subtitle: '留一点时间给身体，每一次赴约都在沉淀长期力量。',
    };
  }
  if (h >= 18 && h < 23) {
    return {
      greeting: '晚安',
      subtitle: '卸下一天的紧绷，用流畅的动作或温和休整收尾今天。',
    };
  }
  return {
    greeting: '夜深了',
    subtitle: '早些休整同样是自律，把好状态留给明天的自己。',
  };
}

function formatHeaderDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  const dow = WEEKDAY_CN[now.getDay()] || '';
  return `${m}月${d}日 · ${dow} · ${y}`;
}

function getMomentumCopy(stats) {
  const { momentumStatus, weeklyCompleted, weeklyGoal, currentStreak } = stats;
  if (momentumStatus === 'resting') {
    return {
      tag: '主动恢复态',
      tagClass: 'tag--sage',
      headline: '今日交给恢复，节律稳步延续',
      desc: '懂得休整是长期主义者的底气。你已保护好当前的连续节律，让肌群充分吸收近期的努力。',
    };
  }
  if (weeklyCompleted >= weeklyGoal) {
    return {
      tag: '本周目标已闭环',
      tagClass: 'tag--sage',
      headline: `本周 ${weeklyCompleted}/${weeklyGoal} 天已达成`,
      desc: '本周节律环已圆满闭合。剩余天数可随心安排轻量活动或彻底放空，无需额外压力。',
    };
  }
  if (momentumStatus === 'flowing') {
    return {
      tag: '心流节奏在线',
      tagClass: 'tag--vermilion',
      headline: currentStreak >= 7 ? `稳态连胜 ${currentStreak} 天，状态极佳` : '节奏很稳，继续保持当下步调',
      desc: `本周已完成 ${weeklyCompleted}/${weeklyGoal} 天。你正在用稳定频率替代短暂冲动。`,
    };
  }
  if (momentumStatus === 'building') {
    return {
      tag: '节律建立中',
      tagClass: 'tag--ochre',
      headline: `本周已推进 ${weeklyCompleted}/${weeklyGoal} 天`,
      desc: '每一次到场都算数。按今天真实的体感选一次训练，或用 5 分钟微启动轻柔接上节奏。',
    };
  }
  return {
    tag: '随时轻盈起步',
    tagClass: 'tag--neutral',
    headline: '新的一周，从轻松的一步开始',
    desc: '无需等待精力满格。先完成今日状态签到，让系统按你的肌群恢复度推荐合适计划。',
  };
}

function formatTotalVolume(kg) {
  const v = Math.round(Number(kg) || 0);
  if (v >= 10000) return `${(v / 1000).toFixed(1)}t`;
  return `${v.toLocaleString('zh-CN')}kg`;
}

function getTemplateMuscles(template) {
  const seen = new Set();
  const result = [];
  for (const item of template?.exercises || []) {
    const mId = EXERCISE_MAP[item.exerciseId]?.muscle;
    if (mId && !seen.has(mId)) {
      seen.add(mId);
      result.push(mId);
    }
  }
  return result;
}

function resolveRecommendation(templates, recoveryMap, todayCheckIn) {
  const defaultRec = getRecommendedTemplate();
  if (!templates || templates.length === 0) {
    return { template: defaultRec, avgPct: 100, reason: '基于你的肌群恢复状态推荐' };
  }

  // Build ordered candidate list starting from smart recommendation
  const ordered = [
    defaultRec,
    ...templates.filter((t) => t.id !== defaultRec?.id),
  ].filter(Boolean);

  // If user marked rest today and hasn't manually cycled, prefer mobility-flow
  let chosen = ordered[draftState.altRecommendIdx % ordered.length];
  if (draftState.altRecommendIdx === 0 && todayCheckIn?.type === 'rest') {
    const mobility = templates.find((t) => t.id === 'mobility-flow');
    if (mobility) chosen = mobility;
  }

  const muscleIds = getTemplateMuscles(chosen);
  const avgPct = muscleIds.length > 0
    ? Math.round(
      muscleIds.reduce((sum, id) => sum + (recoveryMap[id]?.recoveryPct ?? 100), 0) / muscleIds.length
    )
    : 100;

  const muscleNames = muscleIds
    .slice(0, 3)
    .map((id) => MUSCLE_GROUP_MAP[id]?.label)
    .filter(Boolean)
    .join(' / ');

  let reason = `基于你的肌群恢复状态推荐 · 目标肌群（${muscleNames || '全身'}）平均就绪度 ${avgPct}%`;
  if (todayCheckIn?.type === 'rest') {
    reason = '今日已设为休整日；若想轻度放松筋膜，可尝试这套零负担舒展流';
  } else if (!todayCheckIn && draftState.mood === 'tired') {
    reason = `感受到你今天略感疲惫 · 可先尝试下方 5 分钟微启动，或按 ${avgPct}% 就绪度轻练此计划`;
  } else if (avgPct >= 90) {
    reason = `基于你的肌群恢复状态推荐 · ${muscleNames || '核心肌群'}已充分恢复（${avgPct}%），今日推进效率最佳`;
  }

  return { template: chosen, avgPct, reason, muscleIds };
}

function renderWeekStripHTML(weekDays) {
  return `
    <div class="week-strip" role="list" aria-label="本周节律">
      ${weekDays.map((day, idx) => {
        const classes = ['week-day'];
        if (day.status === 'workout') classes.push('is-workout');
        else if (day.status === 'rest') classes.push('is-rest');
        else if (day.status === 'missed') classes.push('is-missed');
        else if (day.status === 'future') classes.push('is-future');
        if (day.isToday) classes.push('is-today');

        let dotContent = '';
        if (day.status === 'workout') {
          dotContent = icon('check', 14, { strokeWidth: 2.2 });
        } else if (day.status === 'rest') {
          dotContent = icon('leaf', 14, { strokeWidth: 1.8 });
        } else if (day.status === 'missed') {
          dotContent = '–';
        } else {
          dotContent = String(Number(day.date.split('-')[2]));
        }

        const ariaState = day.status === 'workout'
          ? '已完成训练'
          : day.status === 'rest'
            ? '主动恢复日'
            : day.status === 'future'
              ? '待到来'
              : day.isToday
                ? '今天'
                : '未记录';

        return `
          <button type="button"
            class="${classes.join(' ')}"
            data-week-day-idx="${idx}"
            role="listitem"
            aria-label="${day.dayLabel} ${day.date} ${ariaState}">
            <span class="week-day-label">${day.shortLabel}</span>
            <span class="week-day-dot">${dotContent}</span>
          </button>
        `;
      }).join('')}
    </div>
  `;
}

function renderCheckInCardHTML(todayCheckIn, todayWorkout, recommended) {
  const showReceipt = Boolean(todayCheckIn) && !draftState.isEditing;

  if (showReceipt) {
    const isRest = todayCheckIn.type === 'rest';
    const isQuick = todayCheckIn.type === 'quick';
    const badgeIcon = isRest ? 'leaf' : isQuick ? 'sparkles' : 'check';
    const statusTitle = isRest
      ? '今日已设为休整日 · 连胜已守护'
      : isQuick
        ? '已完成 5 分钟微启动打卡'
        : '今日训练赴约已达成';
    const statusSub = isRest
      ? '主动恢复同样计入连续节律，让身体安心沉淀。'
      : isQuick
        ? '启动本身就是胜利，你的今日节律已经点亮。'
        : (todayWorkout ? `已完成「${todayWorkout.name}」· ${todayWorkout.durationMin} 分钟` : '你的今日运动记录已稳稳存入档案。');

    const moodLabel = MOOD_LABEL_MAP[todayCheckIn.mood] || '专注平稳';

    return `
      <section class="card checkin-card" aria-label="今日签到回执">
        <div class="checkin-header">
          <div>
            <div class="eyebrow">DAILY CHECK-IN · 今日回执</div>
            <h2 class="section-title" style="margin-top:4px;">今日节律已落笔</h2>
          </div>
          <button type="button" class="btn btn--ghost btn--sm" data-action="edit-checkin">
            ${icon('edit', 14)}
            <span>修改状态</span>
          </button>
        </div>

        <div class="checkin-done-banner">
          <div class="row" style="min-width:0;">
            <span style="width:34px;height:34px;border-radius:99px;background:var(--sage);color:#fff;display:grid;place-items:center;flex-shrink:0;">
              ${icon(badgeIcon, 17, { strokeWidth: 2 })}
            </span>
            <div style="min-width:0;">
              <div style="font-weight:600;font-size:var(--text-sm);color:var(--ink-primary);">${statusTitle}</div>
              <div style="font-size:var(--text-xs);color:var(--ink-secondary);margin-top:2px;">${escapeHTML(statusSub)}</div>
            </div>
          </div>
        </div>

        <div class="row-wrap">
          <span class="tag tag--neutral">状态 · ${escapeHTML(moodLabel)}</span>
          <span class="tag tag--ochre mono">精力 ${todayCheckIn.energy || 3} / 5</span>
          ${isRest ? '<span class="tag tag--sage">弹性恢复</span>' : '<span class="tag tag--vermilion">节律已点亮</span>'}
        </div>

        ${todayCheckIn.note ? `
          <div class="card--subtle" style="padding:10px 14px;font-size:var(--text-xs);color:var(--ink-secondary);line-height:1.5;">
            “${escapeHTML(todayCheckIn.note)}”
          </div>
        ` : ''}

        <div class="stack stack--sm" style="margin-top:auto;">
          ${todayWorkout ? `
            <button type="button" class="btn btn--ink btn--block" data-action="open-today-share">
              ${icon('share', 16)}
              <span>查看今日 2026 战报卡片</span>
            </button>
          ` : ''}
          <button type="button" class="btn btn--secondary btn--block" data-action="start-recommended">
            ${icon('play', 16)}
            <span>${todayWorkout ? '再开启一次训练' : `开启「${escapeHTML(recommended?.name || '今日推荐训练')}」`}</span>
          </button>
        </div>
      </section>
    `;
  }

  // Interactive check-in form
  const isTired = draftState.mood === 'tired';
  return `
    <section class="card checkin-card" aria-label="每日状态签到">
      <div class="checkin-header">
        <div>
          <div class="eyebrow">DAILY CHECK-IN · 每日签到</div>
          <h2 class="section-title" style="margin-top:4px;">此刻的身体感觉如何？</h2>
        </div>
        ${todayCheckIn ? `
          <button type="button" class="btn btn--ghost btn--sm" data-action="cancel-edit-checkin">取消</button>
        ` : `<span class="tag tag--neutral">3秒完成</span>`}
      </div>

      <div class="field-group">
        <span class="field-label">当前状态</span>
        <div class="mood-pills" role="radiogroup" aria-label="今日心情与体感">
          ${MOOD_OPTIONS.map((m) => `
            <button type="button"
              class="mood-pill${draftState.mood === m.id ? ' is-selected' : ''}"
              data-mood="${m.id}"
              role="radio"
              aria-checked="${draftState.mood === m.id ? 'true' : 'false'}">
              ${icon(m.iconName, 14)}
              <span>${m.label}</span>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="field-group">
        <div class="row-between">
          <span class="field-label">精力值</span>
          <span class="section-meta" data-energy-hint>${ENERGY_HINTS[draftState.energy] || ''}</span>
        </div>
        <div class="energy-scale" role="radiogroup" aria-label="精力评分 1 至 5">
          ${[1, 2, 3, 4, 5].map((lv) => `
            <button type="button"
              class="energy-btn${draftState.energy === lv ? ' is-selected' : ''}"
              data-energy="${lv}"
              role="radio"
              aria-checked="${draftState.energy === lv ? 'true' : 'false'}">
              ${lv}
            </button>
          `).join('')}
        </div>
      </div>

      <div class="field-group">
        <label class="field-label" for="kinetic-checkin-note">今日随记（可选）</label>
        <input id="kinetic-checkin-note"
          class="input"
          type="text"
          maxlength="120"
          value="${escapeHTML(draftState.note)}"
          placeholder="例如：肩颈微紧、昨晚睡得很好…"
          data-checkin-note />
      </div>

      <div data-tired-hint style="display:${isTired ? 'block' : 'none'};padding:9px 12px;border-radius:var(--radius-sm);background:var(--ochre-soft);color:var(--ochre);font-size:var(--text-xs);line-height:1.45;">
        状态偏低时，5 分钟微启动或主动休整都是对身体最好的回应。
      </div>

      <div class="stack stack--sm">
        <button type="button" class="btn btn--primary btn--block" data-action="start-recommended">
          ${icon('play', 16)}
          <span>开始今日推荐训练</span>
        </button>
        <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(168px, 1fr));gap:8px;min-width:0;">
          <button type="button" class="btn btn--secondary btn--sm" style="height:40px;width:100%;min-width:0;padding:0 10px;" data-action="checkin-rest">
            ${icon('leaf', 15)}
            <span>今日设为休整日（保连胜）</span>
          </button>
          <button type="button" class="btn ${isTired ? 'btn--ochre' : 'btn--secondary'} btn--sm" style="height:40px;width:100%;min-width:0;padding:0 10px;" data-action="checkin-quick">
            ${icon('sparkles', 15)}
            <span>5分钟微启动打卡</span>
          </button>
        </div>
      </div>
    </section>
  `;
}

/**
 * Renders the Today (今日) view into container.
 * @param {HTMLElement} container
 * @param {object} ctx
 */
export function renderTodayView(container, ctx) {
  if (!container) return;

  const state = getState();
  const settings = state.settings || {};
  const stats = getStreakStats();
  const weekDays = getWeekRhythm();
  const todayCheckIn = getTodayCheckIn();
  const recoveryMap = getMuscleRecoveryMap();
  const todayKey = getTodayDateKey();

  ensureDraftForToday(todayCheckIn);

  const todayWorkout = (todayCheckIn?.workoutId
    ? state.workouts.find((w) => w.id === todayCheckIn.workoutId)
    : null) || state.workouts.find((w) => w.date === todayKey) || null;

  const { greeting, subtitle } = getTimeOfDayGreeting();
  const momentumCopy = getMomentumCopy(stats);
  const recInfo = resolveRecommendation(state.templates, recoveryMap, todayCheckIn);
  const recommended = recInfo.template;

  // Weekly Goal Ring geometry
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference * (1 - Math.min(1, stats.weeklyProgressPct / 100));
  const ringIsSage = stats.weeklyCompleted >= stats.weeklyGoal || stats.momentumStatus === 'resting';

  const isDark = settings.theme === 'dark';

  const recAccentMod = todayCheckIn?.type === 'rest'
    ? ' recommended-card--sage'
    : recommended?.accent === 'sage'
      ? ' recommended-card--sage'
      : recommended?.accent === 'ochre'
        ? ' recommended-card--ochre'
        : '';

  container.innerHTML = `
    <div class="view-root">
      <header class="view-header">
        <div class="view-header-copy">
          <div class="eyebrow">${formatHeaderDate()}</div>
          <h1 class="view-title">${greeting}，<span class="serif">${escapeHTML(settings.userName || '行者')}</span></h1>
          <p class="view-subtitle">${subtitle}</p>
        </div>
        <div class="view-header-actions">
          <button type="button"
            class="btn btn--secondary btn--icon"
            data-action="toggle-theme"
            title="${isDark ? '切换至晨光浅色' : '切换至曜石暗调'}"
            aria-label="${isDark ? '切换至晨光浅色' : '切换至曜石暗调'}">
            ${icon(isDark ? 'sun' : 'moon', 18)}
          </button>
          <button type="button" class="btn btn--primary btn--sm" data-action="quick-freestyle">
            ${icon('plus', 15)}
            <span>自由训练</span>
          </button>
        </div>
      </header>

      <div class="today-grid view-section">
        <!-- Momentum Hero + Weekly Rhythm Strip -->
        <section class="card card--hero momentum-hero" aria-label="本周节律总览">
          <div class="momentum-top">
            <div class="ring-wrap" aria-label="本周训练目标进度 ${stats.weeklyCompleted} / ${stats.weeklyGoal} 天">
              <svg viewBox="0 0 120 120" aria-hidden="true">
                <circle class="ring-track" cx="60" cy="60" r="${radius}" />
                <circle class="ring-progress${ringIsSage ? ' ring-progress--sage' : ''}"
                  cx="60" cy="60" r="${radius}"
                  stroke-dasharray="${circumference.toFixed(2)}"
                  stroke-dashoffset="${circumference.toFixed(2)}"
                  data-ring-progress
                  data-target-offset="${targetOffset.toFixed(2)}" />
              </svg>
              <div class="ring-center">
                <span class="ring-value">${stats.weeklyCompleted}/${stats.weeklyGoal}</span>
                <span class="ring-label">本周天数</span>
              </div>
            </div>

            <div class="momentum-copy">
              <div class="row-wrap">
                <span class="tag ${momentumCopy.tagClass}">${momentumCopy.tag}</span>
                <span class="section-meta mono">完成度 ${stats.weeklyProgressPct}%</span>
              </div>
              <h2 class="momentum-headline">${momentumCopy.headline}</h2>
              <p class="momentum-desc">${momentumCopy.desc}</p>
            </div>
          </div>

          <div class="streak-banner${stats.momentumStatus === 'resting' ? ' streak-banner--resting' : ''}">
            <div class="streak-banner-main">
              <div class="streak-icon-badge">
                ${icon(stats.momentumStatus === 'resting' ? 'leaf' : 'flame', 18)}
              </div>
              <div>
                <div class="streak-count">连续节律 ${stats.currentStreak} 天</div>
                <div class="streak-sub">历史最佳 ${stats.bestStreak} 天 · 主动休整日同样延续连胜</div>
              </div>
            </div>
            <span class="shield-badge${stats.shieldUsedThisWeek ? ' shield-badge--used' : ''}"
              title="每周自动享有 1 次弹性守护，孤立缺席 1 天不断连胜">
              ${icon('shield', 13)}
              <span>${stats.shieldUsedThisWeek ? '弹性守护 · 本周已护航' : '弹性守护 · 本周可用'}</span>
            </span>
          </div>

          ${renderWeekStripHTML(weekDays)}

          <div class="momentum-kpis">
            <div class="momentum-kpi">
              <span class="momentum-kpi-val">${stats.activeDaysThisMonth}<span style="font-size:12px;font-weight:500;color:var(--ink-tertiary);margin-left:3px;">天</span></span>
              <span class="momentum-kpi-label">本月活跃天数</span>
            </div>
            <div class="momentum-kpi">
              <span class="momentum-kpi-val">${stats.totalWorkouts}<span style="font-size:12px;font-weight:500;color:var(--ink-tertiary);margin-left:3px;">次</span></span>
              <span class="momentum-kpi-label">累计训练赴约</span>
            </div>
            <div class="momentum-kpi">
              <span class="momentum-kpi-val">${formatTotalVolume(stats.totalVolumeKg)}</span>
              <span class="momentum-kpi-label">累计举起容量</span>
            </div>
          </div>
        </section>

        <!-- Daily Check-in Card -->
        ${renderCheckInCardHTML(todayCheckIn, todayWorkout, recommended)}
      </div>

      <!-- Smart Recommended Workout -->
      ${recommended ? `
        <section class="view-section" aria-label="今日智能推荐">
          <div class="section-header">
            <h2 class="section-title">今日智能推荐</h2>
            <button type="button" class="btn btn--ghost btn--sm" data-action="cycle-recommend">
              ${icon('refresh', 14)}
              <span>换一个推荐</span>
            </button>
          </div>
          <div class="card recommended-card${recAccentMod}">
            <div class="stack stack--sm" style="flex:1;min-width:240px;">
              <div class="row-wrap">
                <span class="tag tag--sage">${icon('sparkles', 12)} 肌群就绪 ${recInfo.avgPct}%</span>
                <span class="tag tag--neutral">${escapeHTML(recommended.focus || '综合训练')}</span>
                <span class="section-meta mono">约 ${recommended.estimatedMin || 30} 分钟 · ${recommended.exercises.length} 个动作</span>
              </div>
              <h3 style="font-size:var(--text-xl);font-weight:600;letter-spacing:var(--tracking-tight);">
                ${escapeHTML(recommended.name)}
              </h3>
              <p class="text-secondary" style="font-size:var(--text-sm);line-height:1.5;">
                ${escapeHTML(recInfo.reason)}
              </p>
              <div class="row-wrap" style="padding-top:4px;">
                ${recInfo.muscleIds.slice(0, 4).map((mId) => {
                  const m = MUSCLE_GROUP_MAP[mId];
                  const r = recoveryMap[mId];
                  const cls = r?.status === 'fatigued' ? 'tag--vermilion' : r?.status === 'recovering' ? 'tag--ochre' : 'tag--sage';
                  return `<span class="tag ${cls}">${escapeHTML(m?.label || mId)} ${r?.recoveryPct ?? 100}%</span>`;
                }).join('')}
              </div>
            </div>
            <div class="row" style="flex-shrink:0;">
              <button type="button" class="btn btn--primary btn--lg" data-action="start-template" data-template-id="${escapeHTML(recommended.id)}">
                ${icon('play', 17)}
                <span>开始训练</span>
              </button>
            </div>
          </div>
        </section>
      ` : ''}

      <!-- Quick-Start Routine Grid -->
      <section class="view-section" aria-label="快捷开练模板">
        <div class="section-header">
          <h2 class="section-title">快速开练计划</h2>
          <button type="button" class="btn btn--ghost btn--sm" data-action="goto-library">
            <span>管理全部计划</span>
            ${icon('chevronRight', 14)}
          </button>
        </div>

        <div class="template-grid template-grid--3">
          ${state.templates.map((tpl) => {
            const accent = tpl.accent || 'vermilion';
            const tagCls = accent === 'sage' ? 'tag--sage' : accent === 'ochre' ? 'tag--ochre' : 'tag--vermilion';
            const mLabels = getTemplateMuscles(tpl)
              .slice(0, 3)
              .map((id) => MUSCLE_GROUP_MAP[id]?.label)
              .filter(Boolean);
            return `
              <article class="template-card" data-accent="${escapeHTML(accent)}">
                <div>
                  <div class="row-between" style="align-items:flex-start;">
                    <div class="template-card-accent"></div>
                    <span class="tag ${tagCls}">${escapeHTML(tpl.focus || '训练')}</span>
                  </div>
                  <h3 class="template-card-title">${escapeHTML(tpl.name)}</h3>
                  <p class="template-card-sub">${escapeHTML(tpl.subtitle || '')}</p>
                  ${mLabels.length > 0 ? `
                    <div class="row-wrap" style="margin-top:10px;gap:5px;">
                      ${mLabels.map((lbl) => `<span class="tag tag--neutral">${escapeHTML(lbl)}</span>`).join('')}
                    </div>
                  ` : ''}
                </div>
                <div class="template-card-meta">
                  <span class="mono">${tpl.estimatedMin || 30} 分钟 · ${tpl.exercises.length} 动作</span>
                  <button type="button" class="btn btn--secondary btn--sm" data-action="start-template" data-template-id="${escapeHTML(tpl.id)}">
                    ${icon('play', 13)}
                    <span>开始</span>
                  </button>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      </section>
    </div>
  `;

  // Animate the Weekly Goal Ring smoothly on frame
  const ringEl = container.querySelector('[data-ring-progress]');
  if (ringEl) {
    const finalOffset = ringEl.getAttribute('data-target-offset');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        ringEl.style.strokeDashoffset = finalOffset;
      });
    });
  }

  // ── Event Bindings ────────────────────────────────────────────────────────

  // Theme toggle
  container.querySelector('[data-action="toggle-theme"]')?.addEventListener('click', () => {
    const nextTheme = getState().settings?.theme === 'dark' ? 'light' : 'dark';
    updateSettings({ theme: nextTheme });
    ctx?.applyTheme?.(nextTheme);
    if (ctx?.refresh) ctx.refresh();
    else renderTodayView(container, ctx);
  });

  // Quick freestyle workout
  container.querySelector('[data-action="quick-freestyle"]')?.addEventListener('click', () => {
    ctx?.startWorkout?.(null);
  });

  // Week strip interactive day preview
  container.querySelectorAll('[data-week-day-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-week-day-idx'));
      const day = weekDays[idx];
      if (!day) return;
      const [, mm, dd] = day.date.split('-');
      const prefix = `${Number(mm)}月${Number(dd)}日（${day.dayLabel}）`;
      if (day.status === 'workout') {
        const vol = day.volume > 0 ? ` · ${day.volume.toLocaleString('zh-CN')} kg` : '';
        const mins = day.minutes > 0 ? ` · ${day.minutes} 分钟` : '';
        ctx?.showToast?.(`${prefix} · 已完成节律训练${mins}${vol}`, 'success');
      } else if (day.status === 'rest') {
        ctx?.showToast?.(`${prefix} · 主动恢复日，连胜守护中`, 'success');
      } else if (day.status === 'future') {
        ctx?.showToast?.(`${prefix} · 留给未来的自己`);
      } else if (day.isToday) {
        ctx?.showToast?.(`${prefix} · 今天尚未签到，选择训练或休整日即可点亮`);
      } else {
        ctx?.showToast?.(`${prefix} · 未记录（周弹性护盾自动守护连续节律）`);
      }
    });
  });

  // Mood pills (update in-place to preserve note input focus)
  container.querySelectorAll('[data-mood]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const moodId = btn.getAttribute('data-mood');
      if (!moodId) return;
      draftState.mood = moodId;
      container.querySelectorAll('[data-mood]').forEach((b) => {
        const sel = b.getAttribute('data-mood') === moodId;
        b.classList.toggle('is-selected', sel);
        b.setAttribute('aria-checked', sel ? 'true' : 'false');
      });
      const tiredHint = container.querySelector('[data-tired-hint]');
      if (tiredHint) {
        tiredHint.style.display = moodId === 'tired' ? 'block' : 'none';
      }
      const quickBtn = container.querySelector('[data-action="checkin-quick"]');
      if (quickBtn) {
        quickBtn.classList.toggle('btn--ochre', moodId === 'tired');
        quickBtn.classList.toggle('btn--secondary', moodId !== 'tired');
      }
    });
  });

  // Energy buttons (update in-place)
  container.querySelectorAll('[data-energy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lv = Number(btn.getAttribute('data-energy'));
      if (!lv) return;
      draftState.energy = lv;
      container.querySelectorAll('[data-energy]').forEach((b) => {
        const sel = Number(b.getAttribute('data-energy')) === lv;
        b.classList.toggle('is-selected', sel);
        b.setAttribute('aria-checked', sel ? 'true' : 'false');
      });
      const hintEl = container.querySelector('[data-energy-hint]');
      if (hintEl) hintEl.textContent = ENERGY_HINTS[lv] || '';
    });
  });

  // Note input (update silently)
  const noteInput = container.querySelector('[data-checkin-note]');
  noteInput?.addEventListener('input', (e) => {
    draftState.note = e.target.value;
  });

  // Check-in primary action: start recommended workout
  container.querySelectorAll('[data-action="start-recommended"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (recommended?.id) {
        ctx?.startWorkout?.(recommended.id);
      } else {
        ctx?.startWorkout?.(null);
      }
    });
  });

  // Check-in compassionate rest day
  container.querySelector('[data-action="checkin-rest"]')?.addEventListener('click', () => {
    const userNote = stripAutoDefaultNote(draftState.note);
    checkInToday({
      type: 'rest',
      mood: draftState.mood === 'energized' ? 'recovery' : draftState.mood,
      energy: draftState.energy,
      note: userNote || DEFAULT_REST_NOTE,
    });
    draftState.note = userNote;
    draftState.isEditing = false;
    playCheckTick();
    ctx?.showToast?.('今天已设为休整日，你的连续节律依然在线', 'success');
    if (ctx?.refresh) ctx.refresh();
    else renderTodayView(container, ctx);
  });

  // Check-in 5-minute micro-start
  container.querySelector('[data-action="checkin-quick"]')?.addEventListener('click', () => {
    const userNote = stripAutoDefaultNote(draftState.note);
    checkInToday({
      type: 'quick',
      mood: draftState.mood,
      energy: draftState.energy,
      note: userNote || DEFAULT_QUICK_NOTE,
    });
    draftState.note = userNote;
    draftState.isEditing = false;
    playCheckTick();
    ctx?.showToast?.('5 分钟微启动已打卡，今日节律已点亮', 'success');
    if (ctx?.refresh) ctx.refresh();
    else renderTodayView(container, ctx);
  });

  // Edit / cancel edit check-in
  container.querySelector('[data-action="edit-checkin"]')?.addEventListener('click', () => {
    if (todayCheckIn) {
      draftState.mood = todayCheckIn.mood || 'calm';
      draftState.energy = todayCheckIn.energy || 3;
      draftState.note = stripAutoDefaultNote(todayCheckIn.note);
    }
    draftState.isEditing = true;
    renderTodayView(container, ctx);
  });

  container.querySelector('[data-action="cancel-edit-checkin"]')?.addEventListener('click', () => {
    draftState.isEditing = false;
    renderTodayView(container, ctx);
  });

  // Open today's workout share card
  container.querySelector('[data-action="open-today-share"]')?.addEventListener('click', () => {
    if (todayWorkout) {
      ctx?.openShareCard?.(todayWorkout);
    }
  });

  // Cycle recommendation
  container.querySelector('[data-action="cycle-recommend"]')?.addEventListener('click', () => {
    draftState.altRecommendIdx = (draftState.altRecommendIdx + 1) % Math.max(1, state.templates.length);
    renderTodayView(container, ctx);
  });

  // Start specific template
  container.querySelectorAll('[data-action="start-template"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tplId = btn.getAttribute('data-template-id');
      ctx?.startWorkout?.(tplId || null);
    });
  });

  // Navigate to library/plans
  container.querySelector('[data-action="goto-library"]')?.addEventListener('click', () => {
    ctx?.navigate?.('library');
  });
}
