/**
 * KINETIC · 律动 — Insights, Muscle Readiness Map, SVG Trends, PR Wall & History View
 */

import {
  getState,
  getStreakStats,
  getHeatmapData,
  getMuscleRecoveryMap,
  getWeeklyTrends,
  getPersonalRecords,
  getUnlockedAchievements,
  deleteWorkoutLog,
} from '../core/store.js';
import {
  MUSCLE_GROUPS,
  MUSCLE_GROUP_MAP,
  EXERCISE_MAP,
} from '../data/exercises.js';
import { icon, renderAnatomySVG } from '../assets/icons.js';

// ── Module-scoped UI state (preserved across soft refreshes) ────────────────

let selectedMuscleId = null;
let selectedHeatmapDate = null;
let activeVolumeWeekIdx = null;
let activeMinutesWeekIdx = null;
let prMuscleFilter = 'all';
let showAllPRs = false;
let historyVisibleLimit = 12;
let confirmDeleteId = null;
const expandedHistoryIds = new Set();

// ── Formatting & Escaping Helpers ───────────────────────────────────────────

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatVolumeHero(kg) {
  const n = Math.round(Number(kg) || 0);
  if (n >= 10000) {
    return {
      main: `${(n / 1000).toFixed(1)} t`,
      sub: `${n.toLocaleString()} kg 累计力量负荷`,
    };
  }
  return {
    main: `${n.toLocaleString()} kg`,
    sub: n > 0 ? '累计有效力量负荷' : '开启力量训练后记录',
  };
}

function formatVolumeShort(kg) {
  const n = Math.round(Number(kg) || 0);
  if (n <= 0) return '0';
  if (n >= 10000) return `${(n / 1000).toFixed(1)}k`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

function formatDurationHero(totalMin) {
  const m = Math.round(Number(totalMin) || 0);
  const hours = Math.floor(m / 60);
  const mins = m % 60;
  if (hours > 0 && mins > 0) {
    return { main: `${hours}h ${mins}m`, sub: `累计 ${m.toLocaleString()} 分钟` };
  }
  if (hours > 0) {
    return { main: `${hours}h`, sub: `累计 ${m.toLocaleString()} 分钟` };
  }
  return { main: `${m}m`, sub: m > 0 ? '持续积累中' : '等待首次出发' };
}

const WEEKDAY_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function formatDateCN(dateKey, includeWeekday = false) {
  if (!dateKey || typeof dateKey !== 'string') return '';
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return escapeHtml(dateKey);
  const [y, m, d] = parts;
  const base = `${m}月${d}日`;
  if (!includeWeekday) return base;
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  return `${y}年${m}月${d}日 · ${WEEKDAY_CN[dt.getDay()]}`;
}

function formatHoursAgo(hours) {
  if (hours === null || hours === undefined) return '近 72h 未训练';
  if (hours < 1) return '刚刚训练';
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  const rem = hours % 24;
  return rem > 0 ? `${days} 天 ${rem} 小时前` : `${days} 天前`;
}

const MOOD_LABELS = {
  energized: '活力饱满',
  focused: '专注平稳',
  calm: '松弛平和',
  proud: '成就满满',
  tired: '略感疲惫',
  great: '状态上佳',
};

function getMoodLabel(mood) {
  return MOOD_LABELS[mood] || (mood ? String(mood) : '平稳');
}

function getMuscleStatusMeta(status) {
  if (status === 'fatigued') {
    return {
      label: '需休整',
      tagClass: 'tag--vermilion',
      fillClass: '',
      tip: '近期负荷较高，建议安排拉伸放松或优先训练其他已恢复肌群。',
    };
  }
  if (status === 'recovering') {
    return {
      label: '恢复中',
      tagClass: 'tag--ochre',
      fillClass: 'progress-fill--ochre',
      tip: '正处于修复与超量恢复窗口，适合轻中负荷辅助或再休整半日。',
    };
  }
  return {
    label: '状态饱满',
    tagClass: 'tag--sage',
    fillClass: 'progress-fill--sage',
    tip: '肌群已充分就绪，非常适合作为今日训练的主力突破部位。',
  };
}

function resolveInitialSelectedMuscle(recoveryMap) {
  if (selectedMuscleId && recoveryMap[selectedMuscleId]) {
    return selectedMuscleId;
  }
  // Pick the most fatigued or recovering anatomical muscle so initial view highlights real recovery insight
  const anatomicalIds = MUSCLE_GROUPS.filter((m) => m.id !== 'cardio').map((m) => m.id);
  let lowestId = 'chest';
  let lowestPct = 101;
  for (const id of anatomicalIds) {
    const pct = recoveryMap[id]?.recoveryPct ?? 100;
    if (pct < lowestPct) {
      lowestPct = pct;
      lowestId = id;
    }
  }
  selectedMuscleId = lowestId;
  return selectedMuscleId;
}

// ── Heatmap Caption Markup ──────────────────────────────────────────────────

function buildHeatmapCaptionHTML(cell) {
  if (!cell) {
    return '<span class="text-tertiary" style="font-size:var(--text-xs)">点击或悬停任意日期方格查看当日训练与休整详情</span>';
  }
  let badgeClass = 'tag--neutral';
  let badgeText = '未记录';
  if (cell.isFuture) {
    badgeText = '待开启';
  } else if (cell.type === 'workout') {
    badgeClass = 'tag--vermilion';
    badgeText = cell.isToday ? '今日训练' : '训练日';
  } else if (cell.type === 'rest') {
    badgeClass = 'tag--ochre';
    badgeText = '主动休整';
  } else if (cell.isToday) {
    badgeClass = 'tag--sage';
    badgeText = '今日待开启';
  }

  const metricsParts = [];
  if (cell.minutes > 0) metricsParts.push(`${cell.minutes} 分钟`);
  if (cell.volume > 0) metricsParts.push(`${cell.volume.toLocaleString()} kg`);
  const metricsHTML = metricsParts.length > 0
    ? `<span class="mono text-secondary" style="font-size:var(--text-xs);white-space:nowrap">${escapeHtml(metricsParts.join(' · '))}</span>`
    : '';

  return `
    <div class="row-wrap" style="gap:8px;min-width:0">
      <span class="mono" style="font-size:var(--text-xs);font-weight:600;color:var(--ink-primary)">${escapeHtml(formatDateCN(cell.date, true))}</span>
      <span class="tag ${badgeClass}">${badgeText}</span>
      <span class="text-secondary" style="font-size:var(--text-xs)">${escapeHtml(cell.summary)}</span>
    </div>
    ${metricsHTML}
  `;
}

// ── Muscle Detail Card Markup ───────────────────────────────────────────────

function buildMuscleDetailHTML(muscleId, recoveryMap) {
  const meta = MUSCLE_GROUP_MAP[muscleId] || { id: muscleId, label: muscleId, enLabel: '' };
  const entry = recoveryMap[muscleId] || {
    id: muscleId,
    label: meta.label,
    status: 'fresh',
    recoveryPct: 100,
    lastTrainedHoursAgo: null,
    recentSets: 0,
  };
  const statusMeta = getMuscleStatusMeta(entry.status);
  const pct = Math.max(0, Math.min(100, Number(entry.recoveryPct) || 0));

  return `
    <div class="card--subtle stack stack--sm" style="border:1px solid var(--border-hairline);padding:var(--space-4)">
      <div class="row-between" style="align-items:flex-start">
        <div>
          <div style="font-size:var(--text-md);font-weight:600;color:var(--ink-primary);line-height:1.25">${escapeHtml(meta.label)}</div>
          <div class="eyebrow" style="margin-top:3px">${escapeHtml(meta.enLabel)}</div>
        </div>
        <span class="tag ${statusMeta.tagClass}">${statusMeta.label}</span>
      </div>

      <div class="stack stack--sm" style="gap:6px;margin-top:4px">
        <div class="row-between">
          <span class="text-tertiary" style="font-size:var(--text-xs)">当前准备度</span>
          <span class="mono" style="font-size:var(--text-md);font-weight:700;color:var(--ink-primary)">${pct}%</span>
        </div>
        <div class="progress-track" style="height:7px">
          <div class="progress-fill ${statusMeta.fillClass}" style="width:${pct}%"></div>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:4px">
        <div style="padding:8px 10px;border-radius:var(--radius-sm);background:var(--bg-surface);border:1px solid var(--border-subtle)">
          <div class="text-tertiary" style="font-size:11px">距上次训练</div>
          <div class="mono" style="font-size:var(--text-xs);font-weight:600;color:var(--ink-primary);margin-top:2px">${escapeHtml(formatHoursAgo(entry.lastTrainedHoursAgo))}</div>
        </div>
        <div style="padding:8px 10px;border-radius:var(--radius-sm);background:var(--bg-surface);border:1px solid var(--border-subtle)">
          <div class="text-tertiary" style="font-size:11px">近 72h 负荷</div>
          <div class="mono" style="font-size:var(--text-xs);font-weight:600;color:var(--ink-primary);margin-top:2px">${entry.recentSets} 组</div>
        </div>
      </div>

      <p class="text-secondary" style="font-size:var(--text-xs);line-height:1.5;margin-top:2px">${statusMeta.tip}</p>

      <button type="button" class="btn btn--secondary btn--sm btn--block" data-action="browse-muscle-exercises" data-muscle-id="${escapeHtml(muscleId)}" style="margin-top:4px">
        <span>查看针对动作</span>
        ${icon('chevronRight', 15)}
      </button>
    </div>
  `;
}

// ── 8-Week Custom Editorial SVG Charts ──────────────────────────────────────

function buildVolumeBarChartSVG(trends, activeIdx) {
  const W = 420;
  const H = 200;
  const padL = 36;
  const padR = 12;
  const padT = 26;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const values = trends.map((t) => Number(t.volumeKg) || 0);
  const rawMax = Math.max(...values, 1000);
  // Round ceiling to a clean step for legible axis
  const step = rawMax >= 20000 ? 5000 : rawMax >= 5000 ? 2000 : 1000;
  const maxVal = Math.ceil((rawMax * 1.12) / step) * step;
  const avgVal = values.length > 0
    ? Math.round(values.reduce((a, b) => a + b, 0) / values.length)
    : 0;

  const gridLines = [0, 0.5, 1].map((ratio) => {
    const y = padT + plotH * (1 - ratio);
    const labelVal = Math.round(maxVal * ratio);
    return `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}"
        stroke="var(--border-hairline)" stroke-width="1" ${ratio > 0 ? 'stroke-dasharray="3 4"' : ''} />
      <text x="${padL - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" class="chart-axis-label">${formatVolumeShort(labelVal)}</text>
    `;
  }).join('');

  const avgY = padT + plotH * (1 - avgVal / maxVal);
  const avgLine = avgVal > 0 ? `
    <line x1="${padL}" y1="${avgY.toFixed(1)}" x2="${W - padR}" y2="${avgY.toFixed(1)}"
      stroke="var(--ink-tertiary)" stroke-width="1" stroke-dasharray="4 3" opacity="0.65" />
    <text x="${W - padR}" y="${Math.max(12, avgY - 4).toFixed(1)}" text-anchor="end" class="chart-axis-label" opacity="0.85">均值 ${formatVolumeShort(avgVal)}</text>
  ` : '';

  const colW = plotW / Math.max(1, trends.length);
  const barW = Math.min(30, colW * 0.54);

  const bars = trends.map((t, i) => {
    const val = Number(t.volumeKg) || 0;
    const barH = val > 0 ? Math.max(4, (val / maxVal) * plotH) : 2;
    const cx = padL + colW * (i + 0.5);
    const x = cx - barW / 2;
    const y = padT + plotH - barH;
    const isActive = i === activeIdx;
    const opacity = isActive ? 1 : (val > 0 ? 0.52 : 0.22);

    return `
      <g class="vol-chart-col" data-vol-idx="${i}" style="cursor:pointer" role="button" tabindex="0" aria-label="${escapeHtml(t.weekLabel)} 容量 ${val.toLocaleString()} kg">
        <rect x="${(padL + colW * i).toFixed(1)}" y="${padT - 12}" width="${colW.toFixed(1)}" height="${plotH + padB + 12}" fill="transparent" />
        <rect class="chart-bar" data-vol-bar="${i}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="5"
          style="opacity:${opacity};fill:${isActive ? 'var(--accent)' : 'var(--accent)'}" />
        <text data-vol-val="${i}" x="${cx.toFixed(1)}" y="${Math.max(12, y - 6).toFixed(1)}" text-anchor="middle"
          class="chart-value-label" style="opacity:${isActive ? 1 : 0.72};fill:${isActive ? 'var(--ink-primary)' : 'var(--ink-secondary)'}">
          ${val > 0 ? formatVolumeShort(val) : '—'}
        </text>
        <text data-vol-axis="${i}" x="${cx.toFixed(1)}" y="${H - 8}" text-anchor="middle"
          class="chart-axis-label" style="font-weight:${isActive ? 700 : 500};fill:${isActive ? 'var(--ink-primary)' : 'var(--ink-tertiary)'}">
          ${escapeHtml(t.weekLabel)}
        </text>
      </g>
    `;
  }).join('');

  return `
    <svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="近8周每周训练容量柱状图">
      ${gridLines}
      ${avgLine}
      ${bars}
    </svg>
  `;
}

function buildSmoothPath(points, baselineY) {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;

  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = Math.min(baselineY, Math.max(12, p1.y + (p2.y - p0.y) / 6));
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = Math.min(baselineY, Math.max(12, p2.y - (p3.y - p1.y) / 6));

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function buildMinutesLineChartSVG(trends, activeIdx) {
  const W = 420;
  const H = 200;
  const padL = 34;
  const padR = 16;
  const padT = 26;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const baselineY = padT + plotH;

  const values = trends.map((t) => Number(t.minutes) || 0);
  const rawMax = Math.max(...values, 60);
  const step = rawMax >= 180 ? 60 : 30;
  const maxVal = Math.ceil((rawMax * 1.15) / step) * step;

  const gridLines = [0, 0.5, 1].map((ratio) => {
    const y = padT + plotH * (1 - ratio);
    const labelVal = Math.round(maxVal * ratio);
    return `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}"
        stroke="var(--border-hairline)" stroke-width="1" ${ratio > 0 ? 'stroke-dasharray="3 4"' : ''} />
      <text x="${padL - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" class="chart-axis-label">${labelVal}</text>
    `;
  }).join('');

  const colW = plotW / Math.max(1, trends.length);
  const points = trends.map((t, i) => {
    const val = Number(t.minutes) || 0;
    const x = padL + colW * (i + 0.5);
    const y = padT + plotH * (1 - val / maxVal);
    return { x, y, val, trend: t };
  });

  const linePath = buildSmoothPath(points, baselineY);
  const areaPath = points.length > 1
    ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${points[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`
    : '';

  const nodes = points.map((pt, i) => {
    const isActive = i === activeIdx;
    return `
      <g class="min-chart-col" data-min-idx="${i}" style="cursor:pointer" role="button" tabindex="0" aria-label="${escapeHtml(pt.trend.weekLabel)} 时长 ${pt.val} 分钟">
        <rect x="${(padL + colW * i).toFixed(1)}" y="${padT - 12}" width="${colW.toFixed(1)}" height="${plotH + padB + 12}" fill="transparent" />
        <line data-min-guide="${i}" x1="${pt.x.toFixed(1)}" y1="${pt.y.toFixed(1)}" x2="${pt.x.toFixed(1)}" y2="${baselineY.toFixed(1)}"
          stroke="var(--sage)" stroke-width="1" stroke-dasharray="2 3" style="opacity:${isActive ? 0.55 : 0}" />
        <circle data-min-dot="${i}" cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="${isActive ? 5.5 : 3.8}"
          fill="${isActive ? 'var(--sage)' : 'var(--bg-surface)'}" stroke="var(--sage)" stroke-width="2" />
        <text data-min-val="${i}" x="${pt.x.toFixed(1)}" y="${Math.max(12, pt.y - 9).toFixed(1)}" text-anchor="middle"
          class="chart-value-label" style="opacity:${isActive ? 1 : 0.72};fill:${isActive ? 'var(--ink-primary)' : 'var(--ink-secondary)'}">
          ${pt.val > 0 ? `${pt.val}m` : '—'}
        </text>
        <text data-min-axis="${i}" x="${pt.x.toFixed(1)}" y="${H - 8}" text-anchor="middle"
          class="chart-axis-label" style="font-weight:${isActive ? 700 : 500};fill:${isActive ? 'var(--ink-primary)' : 'var(--ink-tertiary)'}">
          ${escapeHtml(pt.trend.weekLabel)}
        </text>
      </g>
    `;
  }).join('');

  return `
    <svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="近8周每周投入时长曲线图">
      <defs>
        <linearGradient id="kinetic-minutes-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--sage)" stop-opacity="0.26" />
          <stop offset="100%" stop-color="var(--sage)" stop-opacity="0.01" />
        </linearGradient>
      </defs>
      ${gridLines}
      ${areaPath ? `<path d="${areaPath}" fill="url(#kinetic-minutes-area)" />` : ''}
      ${linePath ? `<path d="${linePath}" fill="none" stroke="var(--sage)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />` : ''}
      ${nodes}
    </svg>
  `;
}

function buildVolumeHeaderMeta(trends, idx) {
  const item = trends[idx];
  if (!item) return '';
  const prev = idx > 0 ? trends[idx - 1] : null;
  let deltaHTML = '';
  if (prev && prev.volumeKg > 0 && item.volumeKg > 0) {
    const pct = Math.round(((item.volumeKg - prev.volumeKg) / prev.volumeKg) * 100);
    const sign = pct > 0 ? '+' : '';
    const cls = pct >= 0 ? 'tag--sage' : 'tag--neutral';
    deltaHTML = `<span class="tag ${cls}">较前周 ${sign}${pct}%</span>`;
  }
  return `
    <div class="row-wrap" style="gap:8px">
      <span class="mono" style="font-size:var(--text-lg);font-weight:700;color:var(--ink-primary)">${item.volumeKg.toLocaleString()} kg</span>
      <span class="tag tag--neutral">${escapeHtml(item.weekLabel)} · ${item.workouts} 练</span>
      ${deltaHTML}
    </div>
  `;
}

function buildMinutesHeaderMeta(trends, idx) {
  const item = trends[idx];
  if (!item) return '';
  const restTag = item.restDays > 0
    ? `<span class="tag tag--ochre">${item.restDays} 休整日</span>`
    : '';
  const goalTag = item.goalMet
    ? '<span class="tag tag--sage">周目标达标</span>'
    : '';
  return `
    <div class="row-wrap" style="gap:8px">
      <span class="mono" style="font-size:var(--text-lg);font-weight:700;color:var(--ink-primary)">${item.minutes} 分钟</span>
      <span class="tag tag--neutral">${escapeHtml(item.weekLabel)}</span>
      ${goalTag}
      ${restTag}
    </div>
  `;
}

// ── History Item Formatter ──────────────────────────────────────────────────

function formatExerciseSetsSummary(ex) {
  const sets = (ex.sets || []).filter((s) => s.completed !== false);
  if (sets.length === 0) return '<span class="text-tertiary">无已完成组</span>';

  return sets.map((s) => {
    const prMark = s.isPR
      ? '<span class="pr-badge" style="padding:1px 5px;font-size:10px;margin-left:3px">PR</span>'
      : '';
    if (ex.type === 'timed') {
      return `<span class="mono" style="font-size:var(--text-xs)">${s.reps}s</span>`;
    }
    if (ex.type === 'cardio') {
      return `<span class="mono" style="font-size:var(--text-xs)">${s.reps}分</span>`;
    }
    if (s.weight > 0) {
      return `<span class="mono" style="font-size:var(--text-xs)">${s.weight}kg×${s.reps}${prMark}</span>`;
    }
    return `<span class="mono" style="font-size:var(--text-xs)">自重×${s.reps}${prMark}</span>`;
  }).join('<span class="text-tertiary" style="margin:0 5px">·</span>');
}

function buildHistoryItemHTML(w) {
  const isExpanded = expandedHistoryIds.has(w.id);
  const isConfirming = confirmDeleteId === w.id;
  const prCount = (w.prs || []).length;
  const accentColor = w.accent === 'sage'
    ? 'var(--sage)'
    : w.accent === 'ochre'
      ? 'var(--ochre)'
      : 'var(--accent)';

  const metricsStr = w.totalVolumeKg > 0
    ? `${w.durationMin} 分钟 · ${w.totalVolumeKg.toLocaleString()} kg`
    : `${w.durationMin} 分钟 · ${w.totalSets} 组`;

  let bodyHTML = '';
  if (isExpanded) {
    const exercisesHTML = (w.exercises || []).map((ex) => {
      const mLabel = MUSCLE_GROUP_MAP[ex.muscle]?.label || '';
      return `
        <div class="history-exercise-row" style="flex-wrap:wrap">
          <div class="row row--sm" style="min-width:140px">
            <span style="font-weight:600;color:var(--ink-primary)">${escapeHtml(ex.name)}</span>
            ${mLabel ? `<span class="tag tag--neutral">${escapeHtml(mLabel)}</span>` : ''}
          </div>
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:2px;color:var(--ink-secondary)">
            ${formatExerciseSetsSummary(ex)}
          </div>
        </div>
      `;
    }).join('');

    const noteHTML = w.note
      ? `<div style="margin-top:var(--space-3);padding:10px 14px;border-radius:var(--radius-sm);background:var(--bg-canvas);border-left:3px solid ${accentColor};font-size:var(--text-xs);color:var(--ink-secondary);line-height:1.55">${escapeHtml(w.note)}</div>`
      : '';

    const deleteControlsHTML = isConfirming
      ? `
        <div class="row row--sm" style="margin-left:auto">
          <span class="text-secondary" style="font-size:var(--text-xs)">确认删除此条记录？</span>
          <button type="button" class="btn btn--danger btn--sm" data-action="confirm-delete-workout" data-workout-id="${escapeHtml(w.id)}">确认删除</button>
          <button type="button" class="btn btn--ghost btn--sm" data-action="cancel-delete-workout">取消</button>
        </div>
      `
      : `
        <button type="button" class="btn btn--danger btn--sm" data-action="ask-delete-workout" data-workout-id="${escapeHtml(w.id)}" style="margin-left:auto">
          ${icon('trash', 14)}
          <span>删除记录</span>
        </button>
      `;

    bodyHTML = `
      <div class="history-item-body">
        ${noteHTML}
        <div class="stack stack--sm" style="gap:2px">
          ${exercisesHTML || '<div class="text-tertiary" style="padding-top:12px;font-size:var(--text-xs)">无详细动作组记录</div>'}
        </div>
        <div class="row-wrap" style="padding-top:var(--space-3);margin-top:var(--space-2);border-top:1px solid var(--border-subtle);gap:8px">
          <button type="button" class="btn btn--secondary btn--sm" data-action="open-share-card" data-workout-id="${escapeHtml(w.id)}">
            ${icon('share', 14)}
            <span>战报卡片</span>
          </button>
          <button type="button" class="btn btn--ghost btn--sm" data-action="repeat-workout" data-workout-id="${escapeHtml(w.id)}">
            ${icon('play', 14)}
            <span>再练一次</span>
          </button>
          ${deleteControlsHTML}
        </div>
      </div>
    `;
  }

  return `
    <article class="history-item" data-history-id="${escapeHtml(w.id)}">
      <button type="button" class="history-item-head" data-action="toggle-history" data-workout-id="${escapeHtml(w.id)}" aria-expanded="${isExpanded}">
        <div class="stack stack--sm" style="gap:5px;min-width:0">
          <div class="row-wrap" style="gap:8px">
            <span style="width:8px;height:8px;border-radius:999px;background:${accentColor};flex-shrink:0"></span>
            <span style="font-size:var(--text-base);font-weight:600;color:var(--ink-primary)">${escapeHtml(w.name)}</span>
            <span class="mono text-tertiary" style="font-size:var(--text-xs)">${escapeHtml(formatDateCN(w.date))}</span>
          </div>
          <div class="row-wrap" style="gap:6px">
            <span class="tag tag--neutral mono">RPE ${Number(w.rpe) || 7}</span>
            <span class="tag tag--neutral">${escapeHtml(getMoodLabel(w.mood))}</span>
            ${prCount > 0 ? `<span class="pr-badge">${icon('trophy', 11)} ${prCount} 项 PR</span>` : ''}
          </div>
        </div>
        <div class="row row--sm" style="flex-shrink:0">
          <span class="mono text-secondary" style="font-size:var(--text-xs)">${escapeHtml(metricsStr)}</span>
          <span style="display:inline-flex;color:var(--ink-tertiary);transition:transform var(--dur-fast) var(--ease-out);transform:rotate(${isExpanded ? '180deg' : '0deg'})">
            ${icon('chevronDown', 16)}
          </span>
        </div>
      </button>
      ${bodyHTML}
    </article>
  `;
}

// ── Main Exported Renderer ──────────────────────────────────────────────────

export function renderInsightsView(container, ctx) {
  if (!container) return;

  const state = getState();
  const streak = getStreakStats();
  const heatmapCells = getHeatmapData(12);
  const recoveryMap = getMuscleRecoveryMap();
  const trends = getWeeklyTrends(8);
  const allPRs = getPersonalRecords();
  const achievements = getUnlockedAchievements();
  const workouts = state.workouts || [];

  // Total historical PR breakthroughs across all sessions
  const totalBreakthroughs = workouts.reduce((sum, w) => sum + ((w.prs || []).length), 0);

  // Resolve defaults for interactive states
  const currentMuscle = resolveInitialSelectedMuscle(recoveryMap);

  const heatmapByDate = new Map(heatmapCells.map((c) => [c.date, c]));
  if (!selectedHeatmapDate || !heatmapByDate.has(selectedHeatmapDate)) {
    const latestActive = [...heatmapCells].reverse().find((c) => !c.isFuture && c.type !== 'none');
    const todayCell = heatmapCells.find((c) => c.isToday);
    selectedHeatmapDate = (latestActive || todayCell || heatmapCells[heatmapCells.length - 1])?.date || null;
  }
  const activeHeatCell = heatmapByDate.get(selectedHeatmapDate) || null;

  const heatWorkoutDays = heatmapCells.filter((c) => !c.isFuture && c.type === 'workout').length;
  const heatRestDays = heatmapCells.filter((c) => !c.isFuture && c.type === 'rest').length;

  const lastTrendIdx = Math.max(0, trends.length - 1);
  if (activeVolumeWeekIdx === null || activeVolumeWeekIdx >= trends.length) {
    activeVolumeWeekIdx = lastTrendIdx;
  }
  if (activeMinutesWeekIdx === null || activeMinutesWeekIdx >= trends.length) {
    activeMinutesWeekIdx = lastTrendIdx;
  }

  // PR filtering
  const prMusclesPresent = Array.from(new Set(allPRs.map((p) => p.muscle)));
  if (prMuscleFilter !== 'all' && !prMusclesPresent.includes(prMuscleFilter)) {
    prMuscleFilter = 'all';
  }
  const filteredPRs = prMuscleFilter === 'all'
    ? allPRs
    : allPRs.filter((p) => p.muscle === prMuscleFilter);
  const visiblePRs = showAllPRs ? filteredPRs : filteredPRs.slice(0, 9);

  // KPI formatting
  const volKPI = formatVolumeHero(streak.totalVolumeKg);
  const durKPI = formatDurationHero(streak.totalMinutes);
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  // Build heatmap cells HTML
  const heatmapCellsHTML = heatmapCells.map((cell) => {
    const cls = cell.type === 'rest' ? 'level-rest' : `level-${cell.level}`;
    const isSel = cell.date === selectedHeatmapDate;
    const extraStyle = [
      cell.isFuture ? 'opacity:0.32;cursor:default' : '',
      cell.isToday ? 'box-shadow:0 0 0 1.5px var(--ink-primary)' : '',
      isSel && !cell.isFuture ? 'border-color:var(--ink-primary);transform:scale(1.12);z-index:2' : '',
    ].filter(Boolean).join(';');
    const tip = `${formatDateCN(cell.date)} · ${cell.summary}`;
    return `<button type="button" class="heatmap-cell ${cls}${isSel ? ' is-selected' : ''}" data-heat-date="${escapeHtml(cell.date)}" title="${escapeHtml(tip)}" aria-label="${escapeHtml(tip)}"${extraStyle ? ` style="${extraStyle}"` : ''}></button>`;
  }).join('');

  // Quick muscle status list (all 11 canonical muscles)
  const muscleListHTML = MUSCLE_GROUPS.map((mg) => {
    const info = recoveryMap[mg.id] || { status: 'fresh', recoveryPct: 100 };
    const isSel = mg.id === currentMuscle;
    return `
      <button type="button" class="muscle-status-item${isSel ? ' is-selected' : ''}" data-muscle-select="${escapeHtml(mg.id)}" aria-pressed="${isSel}">
        <span class="row row--sm" style="gap:7px;min-width:0">
          <span class="anatomy-dot anatomy-dot--${escapeHtml(info.status)}"></span>
          <span style="font-weight:${isSel ? 600 : 500};color:var(--ink-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(mg.label)}</span>
        </span>
        <span class="mono text-secondary" style="font-size:11px;font-weight:600">${info.recoveryPct}%</span>
      </button>
    `;
  }).join('');

  // PR filter pills
  const prFilterHTML = prMusclesPresent.length > 1
    ? `
      <div class="chip-rail" style="margin-bottom:var(--space-4)">
        <button type="button" class="pill${prMuscleFilter === 'all' ? ' is-active' : ''}" data-pr-muscle="all">全部 (${allPRs.length})</button>
        ${prMusclesPresent.map((mId) => {
          const label = MUSCLE_GROUP_MAP[mId]?.label || mId;
          const cnt = allPRs.filter((p) => p.muscle === mId).length;
          return `<button type="button" class="pill${prMuscleFilter === mId ? ' is-active' : ''}" data-pr-muscle="${escapeHtml(mId)}">${escapeHtml(label)} (${cnt})</button>`;
        }).join('')}
      </div>
    `
    : '';

  // PR Cards
  const prCardsHTML = visiblePRs.length > 0
    ? `
      <div class="pr-grid">
        ${visiblePRs.map((pr) => `
          <div class="pr-card">
            <div class="row-between">
              <span class="tag tag--neutral">${escapeHtml(pr.muscleLabel || MUSCLE_GROUP_MAP[pr.muscle]?.label || '')}</span>
              <span class="mono text-tertiary" style="font-size:11px">${escapeHtml(formatDateCN(pr.date))}</span>
            </div>
            <div>
              <div style="font-size:var(--text-sm);font-weight:600;color:var(--ink-primary)">${escapeHtml(pr.name)}</div>
              <div class="text-tertiary" style="font-size:11px">${escapeHtml(pr.enName)}</div>
            </div>
            <div class="pr-card-val">${pr.bestWeight} <span style="font-size:var(--text-xs);font-weight:500;color:var(--ink-secondary)">kg × ${pr.reps}</span></div>
            <div class="row-between" style="padding-top:6px;border-top:1px solid var(--border-subtle)">
              <span class="tag tag--ochre mono">1RM ${pr.est1RM} kg</span>
              <span class="mono text-tertiary" style="font-size:11px">最大 ${pr.maxWeight} kg</span>
            </div>
          </div>
        `).join('')}
      </div>
      ${filteredPRs.length > 9 ? `
        <div style="margin-top:var(--space-4);text-align:center">
          <button type="button" class="btn btn--ghost btn--sm" data-action="toggle-all-prs">
            ${showAllPRs ? '收起部分纪录' : `展开全部 ${filteredPRs.length} 项纪录`}
          </button>
        </div>
      ` : ''}
    `
    : `
      <div class="empty-state card">
        <div class="empty-state-icon">${icon('trophy', 22)}</div>
        <div style="font-weight:600;color:var(--ink-primary)">暂无个人纪录</div>
        <p class="text-secondary" style="font-size:var(--text-xs)">完成力量训练并记录有效负重组后，你的个人最佳纪录将自动点亮于此。</p>
      </div>
    `;

  // Achievements Grid
  const achievementsHTML = achievements.map((ach) => {
    const accentTag = ach.unlocked
      ? (ach.accent === 'sage' ? 'tag--sage' : ach.accent === 'ochre' ? 'tag--ochre' : 'tag--vermilion')
      : 'tag--neutral';
    const fillMod = ach.accent === 'sage'
      ? 'progress-fill--sage'
      : ach.accent === 'ochre'
        ? 'progress-fill--ochre'
        : '';
    const iconBg = ach.unlocked
      ? (ach.accent === 'sage' ? 'var(--sage-soft)' : ach.accent === 'ochre' ? 'var(--ochre-soft)' : 'var(--accent-soft)')
      : 'var(--bg-subtle)';
    const iconColor = ach.unlocked
      ? (ach.accent === 'sage' ? 'var(--sage)' : ach.accent === 'ochre' ? 'var(--ochre)' : 'var(--accent)')
      : 'var(--ink-tertiary)';

    return `
      <div class="achievement-card ${ach.unlocked ? 'is-unlocked' : 'is-locked'}">
        <div class="row-between">
          <span style="width:32px;height:32px;border-radius:var(--radius-sm);background:${iconBg};color:${iconColor};display:grid;place-items:center">
            ${icon(ach.icon, 16)}
          </span>
          <span class="tag ${accentTag} mono">${ach.unlocked ? '已达成' : `${ach.progressPct}%`}</span>
        </div>
        <div style="font-size:var(--text-sm);font-weight:600;color:var(--ink-primary);margin-top:4px">${escapeHtml(ach.title)}</div>
        <div class="text-secondary" style="font-size:11px;line-height:1.45;flex:1">${escapeHtml(ach.subtitle)}</div>
        <div class="stack stack--sm" style="gap:4px;margin-top:6px">
          <div class="progress-track" style="height:4px">
            <div class="progress-fill ${fillMod}" style="width:${ach.progressPct}%"></div>
          </div>
          <div class="mono text-tertiary" style="font-size:10px">${escapeHtml(ach.progressText)}</div>
        </div>
      </div>
    `;
  }).join('');

  // History Timeline
  const visibleWorkouts = workouts.slice(0, historyVisibleLimit);
  const historyHTML = visibleWorkouts.length > 0
    ? `
      <div class="history-list">
        ${visibleWorkouts.map((w) => buildHistoryItemHTML(w)).join('')}
      </div>
      ${workouts.length > historyVisibleLimit ? `
        <div style="margin-top:var(--space-4);text-align:center">
          <button type="button" class="btn btn--secondary btn--sm" data-action="load-more-history">
            查看更多历史记录（剩余 ${workouts.length - historyVisibleLimit} 条）
          </button>
        </div>
      ` : ''}
    `
    : `
      <div class="empty-state card">
        <div class="empty-state-icon">${icon('calendar', 22)}</div>
        <div style="font-weight:600;color:var(--ink-primary)">你的第一份训练纪要，从今天开始落笔</div>
        <p class="text-secondary" style="font-size:var(--text-xs)">完成任意一次训练或 5 分钟微启动后，这里会完整保留你的每一次付出。</p>
        <button type="button" class="btn btn--primary btn--sm" data-action="go-today">前往今日节律</button>
      </div>
    `;

  container.innerHTML = `
    <div class="view-root">
      <!-- Editorial Header -->
      <header class="view-header">
        <div class="view-header-copy">
          <span class="eyebrow">INSIGHTS · 复利与恢复洞察</span>
          <h1 class="view-title">洞察 · 长期主义的复利</h1>
          <p class="view-subtitle">看见稳定节律如何沉淀为真实的力量增长与身体韧性。</p>
        </div>
        <div class="view-header-actions">
          <span class="tag tag--sage">
            ${icon('flame', 13)}
            <span class="mono">最长连胜 ${streak.bestStreak} 天</span>
          </span>
        </div>
      </header>

      <!-- 1. Top KPI Strip -->
      <section class="view-section" aria-label="核心训练统计">
        <div class="insights-kpi-row">
          <div class="kpi-tile">
            <span class="kpi-tile-label">累计训练次数</span>
            <span class="kpi-tile-val">${streak.totalWorkouts} <span style="font-size:var(--text-xs);font-weight:500;color:var(--ink-secondary)">次</span></span>
            <span class="text-tertiary" style="font-size:11px">本月活跃 ${streak.activeDaysThisMonth} 天</span>
          </div>
          <div class="kpi-tile">
            <span class="kpi-tile-label">总训练容量</span>
            <span class="kpi-tile-val">${escapeHtml(volKPI.main)}</span>
            <span class="text-tertiary mono" style="font-size:11px">${escapeHtml(volKPI.sub)}</span>
          </div>
          <div class="kpi-tile">
            <span class="kpi-tile-label">累计投入时长</span>
            <span class="kpi-tile-val">${escapeHtml(durKPI.main)}</span>
            <span class="text-tertiary" style="font-size:11px">${escapeHtml(durKPI.sub)}</span>
          </div>
          <div class="kpi-tile">
            <span class="kpi-tile-label">个人纪录 PR 数</span>
            <span class="kpi-tile-val">${allPRs.length} <span style="font-size:var(--text-xs);font-weight:500;color:var(--ink-secondary)">项</span></span>
            <span class="text-tertiary" style="font-size:11px">历史突破 ${totalBreakthroughs} 次</span>
          </div>
        </div>
      </section>

      <!-- 2. 12-Week Consistency Heatmap -->
      <section class="view-section" aria-label="12周节律热力图">
        <div class="card">
          <div class="section-header">
            <h2 class="section-title">12 周节律热力图</h2>
            <span class="section-meta mono">近 84 天 · 训练 ${heatWorkoutDays} 天 · 休整 ${heatRestDays} 天</span>
          </div>

          <div class="heatmap-scroll">
            <div class="heatmap-grid" role="grid" aria-label="过去12周训练与休整热力图">
              ${heatmapCellsHTML}
            </div>
          </div>

          <div data-heatmap-caption class="row-between" style="flex-wrap:wrap;gap:8px;margin-top:var(--space-4);padding:10px 14px;border-radius:var(--radius-md);background:var(--bg-canvas);border:1px solid var(--border-subtle)">
            ${buildHeatmapCaptionHTML(activeHeatCell)}
          </div>

          <div class="heatmap-legend">
            <div class="heatmap-legend-scale">
              <span class="heatmap-legend-swatch" style="background:var(--ochre-soft);border:1px solid var(--ochre-border)"></span>
              <span class="heatmap-legend-swatch" style="background:var(--heat-rest);border:1px solid var(--heat-rest-stroke)"></span>
              <span>休整日（柔韧保连胜）</span>
            </div>
            <div class="heatmap-legend-scale">
              <span>低</span>
              <span class="heatmap-legend-swatch" style="background:var(--heat-0)"></span>
              <span class="heatmap-legend-swatch" style="background:var(--heat-1)"></span>
              <span class="heatmap-legend-swatch" style="background:var(--heat-2)"></span>
              <span class="heatmap-legend-swatch" style="background:var(--heat-3)"></span>
              <span class="heatmap-legend-swatch" style="background:var(--heat-4)"></span>
              <span>高</span>
            </div>
          </div>
        </div>
      </section>

      <!-- 3. Interactive Anatomical Muscle Readiness Map -->
      <section class="view-section" aria-label="交互式肌群恢复图谱">
        <div class="card">
          <div class="section-header">
            <h2 class="section-title">肌群恢复图谱</h2>
            <span class="section-meta">点击解剖部位或列表，查看 72h 负荷与针对动作</span>
          </div>

          <div class="anatomy-panel">
            <div class="anatomy-stage">
              <div data-anatomy-svg-wrap style="width:100%;display:flex;justify-content:center">
                ${renderAnatomySVG(recoveryMap, { selectedMuscle: currentMuscle })}
              </div>
              <div class="anatomy-legend">
                <span class="anatomy-legend-item"><span class="anatomy-dot anatomy-dot--fresh"></span>状态饱满 (≥80%)</span>
                <span class="anatomy-legend-item"><span class="anatomy-dot anatomy-dot--recovering"></span>恢复中 (45–79%)</span>
                <span class="anatomy-legend-item"><span class="anatomy-dot anatomy-dot--fatigued"></span>需休整 (&lt;45%)</span>
              </div>
            </div>

            <div class="anatomy-detail">
              <div data-muscle-detail>
                ${buildMuscleDetailHTML(currentMuscle, recoveryMap)}
              </div>
              <div class="muscle-status-list" role="listbox" aria-label="各肌群恢复状态">
                ${muscleListHTML}
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 4. 8-Week Volume & Active Minutes SVG Charts -->
      <section class="view-section" aria-label="近8周趋势图表">
        <div class="section-header">
          <h2 class="section-title">近 8 周负荷与时长趋势</h2>
          <span class="section-meta">悬停或点击任意周次查看明细</span>
        </div>

        <div class="charts-grid">
          <div class="card chart-card">
            <div class="stack stack--sm" style="gap:6px">
              <span class="eyebrow">WEEKLY VOLUME · 每周训练容量</span>
              <div data-vol-header>${buildVolumeHeaderMeta(trends, activeVolumeWeekIdx)}</div>
            </div>
            <div data-vol-chart>
              ${buildVolumeBarChartSVG(trends, activeVolumeWeekIdx)}
            </div>
          </div>

          <div class="card chart-card">
            <div class="stack stack--sm" style="gap:6px">
              <span class="eyebrow">ACTIVE MINUTES · 每周投入时长</span>
              <div data-min-header>${buildMinutesHeaderMeta(trends, activeMinutesWeekIdx)}</div>
            </div>
            <div data-min-chart>
              ${buildMinutesLineChartSVG(trends, activeMinutesWeekIdx)}
            </div>
          </div>
        </div>
      </section>

      <!-- 5. Personal Records Wall -->
      <section class="view-section" aria-label="个人纪录墙">
        <div class="section-header">
          <h2 class="section-title">个人纪录墙 · PR</h2>
          <span class="section-meta">按估算 1RM 排序 · 共 ${allPRs.length} 项动作</span>
        </div>
        ${prFilterHTML}
        ${prCardsHTML}
      </section>

      <!-- 6. Adherence Achievements -->
      <section class="view-section" aria-label="节律成就徽章">
        <div class="section-header">
          <h2 class="section-title">身份里程碑</h2>
          <span class="section-meta mono">已解锁 ${unlockedCount} / ${achievements.length}</span>
        </div>
        <div class="achievement-grid">
          ${achievementsHTML}
        </div>
      </section>

      <!-- 7. Workout History Timeline -->
      <section class="view-section" aria-label="训练历史时间轴">
        <div class="section-header">
          <h2 class="section-title">训练纪要时间轴</h2>
          <span class="section-meta mono">共 ${workouts.length} 次记录</span>
        </div>
        ${historyHTML}
      </section>
    </div>
  `;

  // ── Bind Interactive Events ───────────────────────────────────────────────

  // 1. Heatmap hover / click / focus caption update (zero full re-render)
  const heatmapCaptionEl = container.querySelector('[data-heatmap-caption]');
  const heatmapGridEl = container.querySelector('.heatmap-grid');

  function setActiveHeatmapDate(dateKey, lockSelection = false) {
    const cell = heatmapByDate.get(dateKey);
    if (!cell || !heatmapCaptionEl) return;
    if (lockSelection) {
      selectedHeatmapDate = dateKey;
      container.querySelectorAll('.heatmap-cell.is-selected').forEach((el) => {
        el.classList.remove('is-selected');
        if (!el.style.boxShadow) el.style.borderColor = '';
        el.style.transform = '';
        el.style.zIndex = '';
      });
      const targetBtn = heatmapGridEl?.querySelector(`[data-heat-date="${dateKey}"]`);
      if (targetBtn && !cell.isFuture) {
        targetBtn.classList.add('is-selected');
        targetBtn.style.borderColor = 'var(--ink-primary)';
        targetBtn.style.transform = 'scale(1.12)';
        targetBtn.style.zIndex = '2';
      }
    }
    heatmapCaptionEl.innerHTML = buildHeatmapCaptionHTML(cell);
  }

  if (heatmapGridEl) {
    heatmapGridEl.addEventListener('mouseover', (e) => {
      const btn = e.target.closest('.heatmap-cell[data-heat-date]');
      if (!btn) return;
      setActiveHeatmapDate(btn.dataset.heatDate, false);
    });
    heatmapGridEl.addEventListener('mouseleave', () => {
      if (selectedHeatmapDate) setActiveHeatmapDate(selectedHeatmapDate, false);
    });
    heatmapGridEl.addEventListener('focusin', (e) => {
      const btn = e.target.closest('.heatmap-cell[data-heat-date]');
      if (!btn) return;
      setActiveHeatmapDate(btn.dataset.heatDate, false);
    });
    heatmapGridEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.heatmap-cell[data-heat-date]');
      if (!btn) return;
      setActiveHeatmapDate(btn.dataset.heatDate, true);
    });
  }

  // 2. Interactive Anatomy SVG & Quick Muscle List
  const detailContainerEl = container.querySelector('[data-muscle-detail]');
  const anatomyWrapEl = container.querySelector('[data-anatomy-svg-wrap]');

  function selectMuscle(muscleId) {
    if (!muscleId || !MUSCLE_GROUP_MAP[muscleId]) return;
    selectedMuscleId = muscleId;

    // Update SVG region highlight (handles muscles present on both front & back like shoulders/calves)
    if (anatomyWrapEl) {
      anatomyWrapEl.querySelectorAll('.muscle-region').forEach((g) => {
        g.classList.toggle('is-selected', g.dataset.muscle === muscleId);
      });
    }
    // Update quick list buttons
    container.querySelectorAll('.muscle-status-item[data-muscle-select]').forEach((btn) => {
      const match = btn.dataset.muscleSelect === muscleId;
      btn.classList.toggle('is-selected', match);
      btn.setAttribute('aria-pressed', String(match));
    });
    // Update detail card
    if (detailContainerEl) {
      detailContainerEl.innerHTML = buildMuscleDetailHTML(muscleId, recoveryMap);
    }
  }

  if (anatomyWrapEl) {
    anatomyWrapEl.addEventListener('click', (e) => {
      const region = e.target.closest('.muscle-region[data-muscle]');
      if (region) selectMuscle(region.dataset.muscle);
    });
    anatomyWrapEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const region = e.target.closest('.muscle-region[data-muscle]');
        if (region) {
          e.preventDefault();
          selectMuscle(region.dataset.muscle);
        }
      }
    });
  }

  // 3. 8-Week Charts hover & click highlight
  const volHeaderEl = container.querySelector('[data-vol-header]');
  const volChartEl = container.querySelector('[data-vol-chart]');
  const minHeaderEl = container.querySelector('[data-min-header]');
  const minChartEl = container.querySelector('[data-min-chart]');

  function highlightVolumeWeek(idx) {
    if (idx < 0 || idx >= trends.length) return;
    activeVolumeWeekIdx = idx;
    if (volHeaderEl) volHeaderEl.innerHTML = buildVolumeHeaderMeta(trends, idx);
    if (volChartEl) {
      volChartEl.querySelectorAll('[data-vol-bar]').forEach((rect) => {
        const i = Number(rect.dataset.volBar);
        const val = Number(trends[i]?.volumeKg) || 0;
        rect.style.opacity = i === idx ? '1' : (val > 0 ? '0.52' : '0.22');
      });
      volChartEl.querySelectorAll('[data-vol-val]').forEach((txt) => {
        const i = Number(txt.dataset.volVal);
        txt.style.opacity = i === idx ? '1' : '0.72';
        txt.style.fill = i === idx ? 'var(--ink-primary)' : 'var(--ink-secondary)';
      });
      volChartEl.querySelectorAll('[data-vol-axis]').forEach((txt) => {
        const i = Number(txt.dataset.volAxis);
        txt.style.fontWeight = i === idx ? '700' : '500';
        txt.style.fill = i === idx ? 'var(--ink-primary)' : 'var(--ink-tertiary)';
      });
    }
  }

  function highlightMinutesWeek(idx) {
    if (idx < 0 || idx >= trends.length) return;
    activeMinutesWeekIdx = idx;
    if (minHeaderEl) minHeaderEl.innerHTML = buildMinutesHeaderMeta(trends, idx);
    if (minChartEl) {
      minChartEl.querySelectorAll('[data-min-dot]').forEach((dot) => {
        const i = Number(dot.dataset.minDot);
        dot.setAttribute('r', i === idx ? '5.5' : '3.8');
        dot.setAttribute('fill', i === idx ? 'var(--sage)' : 'var(--bg-surface)');
      });
      minChartEl.querySelectorAll('[data-min-guide]').forEach((line) => {
        const i = Number(line.dataset.minGuide);
        line.style.opacity = i === idx ? '0.55' : '0';
      });
      minChartEl.querySelectorAll('[data-min-val]').forEach((txt) => {
        const i = Number(txt.dataset.minVal);
        txt.style.opacity = i === idx ? '1' : '0.72';
        txt.style.fill = i === idx ? 'var(--ink-primary)' : 'var(--ink-secondary)';
      });
      minChartEl.querySelectorAll('[data-min-axis]').forEach((txt) => {
        const i = Number(txt.dataset.minAxis);
        txt.style.fontWeight = i === idx ? '700' : '500';
        txt.style.fill = i === idx ? 'var(--ink-primary)' : 'var(--ink-tertiary)';
      });
    }
  }

  if (volChartEl) {
    const onVolEvent = (e) => {
      const col = e.target.closest('.vol-chart-col[data-vol-idx]');
      if (col) highlightVolumeWeek(Number(col.dataset.volIdx));
    };
    volChartEl.addEventListener('mouseover', onVolEvent);
    volChartEl.addEventListener('click', onVolEvent);
    volChartEl.addEventListener('focusin', onVolEvent);
  }

  if (minChartEl) {
    const onMinEvent = (e) => {
      const col = e.target.closest('.min-chart-col[data-min-idx]');
      if (col) highlightMinutesWeek(Number(col.dataset.minIdx));
    };
    minChartEl.addEventListener('mouseover', onMinEvent);
    minChartEl.addEventListener('click', onMinEvent);
    minChartEl.addEventListener('focusin', onMinEvent);
  }

  // 4. Delegated click handler bound on newly rendered .view-root (avoids duplicate listeners on container)
  const rootEl = container.querySelector('.view-root');
  if (rootEl) rootEl.addEventListener('click', (e) => {
    const muscleBtn = e.target.closest('[data-muscle-select]');
    if (muscleBtn) {
      selectMuscle(muscleBtn.dataset.muscleSelect);
      return;
    }

    const prFilterBtn = e.target.closest('[data-pr-muscle]');
    if (prFilterBtn) {
      prMuscleFilter = prFilterBtn.dataset.prMuscle || 'all';
      showAllPRs = false;
      renderInsightsView(container, ctx);
      return;
    }

    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.action;

    if (action === 'browse-muscle-exercises') {
      const targetMuscle = actionEl.dataset.muscleId || selectedMuscleId || 'chest';
      ctx.navigate('library', { subTab: 'exercises', muscle: targetMuscle });
      return;
    }

    if (action === 'toggle-all-prs') {
      showAllPRs = !showAllPRs;
      renderInsightsView(container, ctx);
      return;
    }

    if (action === 'toggle-history') {
      const id = actionEl.dataset.workoutId;
      if (!id) return;
      if (expandedHistoryIds.has(id)) {
        expandedHistoryIds.delete(id);
        if (confirmDeleteId === id) confirmDeleteId = null;
      } else {
        expandedHistoryIds.add(id);
      }
      renderInsightsView(container, ctx);
      return;
    }

    if (action === 'open-share-card') {
      const id = actionEl.dataset.workoutId;
      const workout = workouts.find((w) => w.id === id);
      if (workout && typeof ctx.openShareCard === 'function') {
        ctx.openShareCard(workout);
      }
      return;
    }

    if (action === 'repeat-workout') {
      const id = actionEl.dataset.workoutId;
      const workout = workouts.find((w) => w.id === id);
      if (!workout) return;
      const tplExists = (state.templates || []).some((t) => t.id === workout.templateId);
      if (tplExists) {
        ctx.startWorkout(workout.templateId);
      } else {
        ctx.startWorkout({
          name: workout.name,
          subtitle: '复用历史动作组合',
          focus: workout.focus || '综合训练',
          accent: workout.accent || 'vermilion',
          exercises: (workout.exercises || []).map((ex) => ({
            exerciseId: ex.exerciseId,
            targetSets: Math.max(1, (ex.sets || []).length || EXERCISE_MAP[ex.exerciseId]?.defaultSets || 3),
            targetReps: ex.sets?.[0]?.reps || EXERCISE_MAP[ex.exerciseId]?.defaultReps || 10,
            targetWeight: ex.sets?.[0]?.weight ?? EXERCISE_MAP[ex.exerciseId]?.defaultWeight ?? 0,
            restSec: ex.restSec ?? 90,
          })),
        });
      }
      return;
    }

    if (action === 'ask-delete-workout') {
      confirmDeleteId = actionEl.dataset.workoutId || null;
      renderInsightsView(container, ctx);
      return;
    }

    if (action === 'cancel-delete-workout') {
      confirmDeleteId = null;
      renderInsightsView(container, ctx);
      return;
    }

    if (action === 'confirm-delete-workout') {
      const id = actionEl.dataset.workoutId;
      if (id && deleteWorkoutLog(id)) {
        expandedHistoryIds.delete(id);
        confirmDeleteId = null;
        if (typeof ctx.showToast === 'function') {
          ctx.showToast('已删除该条训练记录', 'default');
        }
        if (typeof ctx.refresh === 'function') {
          ctx.refresh();
        } else {
          renderInsightsView(container, ctx);
        }
      }
      return;
    }

    if (action === 'load-more-history') {
      historyVisibleLimit += 12;
      renderInsightsView(container, ctx);
      return;
    }

    if (action === 'go-today') {
      ctx.navigate('today');
    }
  });
}
