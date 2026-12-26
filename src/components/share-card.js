/**
 * KINETIC · 律动 — 2026 Editorial Workout Poster / Receipt Share Card
 * Supports 3 curated print themes (alabaster / obsidian / vermilion),
 * crisp 1080×1350 retina PNG export via HTML5 Canvas, and formatted CN text copy.
 */

import { icon, renderBrandMark } from '../assets/icons.js';
import { MUSCLE_GROUP_MAP } from '../data/exercises.js';
import { getState, getStreakStats, getTodayDateKey } from '../core/store.js';

const POSTER_THEMES = {
  alabaster: {
    id: 'alabaster',
    label: '暖石',
    enLabel: 'Alabaster',
    bg: '#F6F3EC',
    bgAccent: '#EFEAE0',
    ink: '#151513',
    secondary: '#5E5B53',
    muted: '#8C877C',
    hairline: 'rgba(21, 21, 19, 0.14)',
    accent: '#D94E2A',
    accentSoft: 'rgba(217, 78, 42, 0.12)',
    ochre: '#B87A1F',
    ochreSoft: 'rgba(200, 138, 46, 0.14)',
    stampBg: '#D94E2A',
    stampInk: '#FFFFFF',
    tagBg: 'rgba(21, 21, 19, 0.06)',
    tagInk: '#3D3B35',
    border: 'rgba(21, 21, 19, 0.10)',
  },
  obsidian: {
    id: 'obsidian',
    label: '黑曜',
    enLabel: 'Obsidian',
    bg: '#141413',
    bgAccent: '#1D1C1A',
    ink: '#F4F1EA',
    secondary: '#B2ADA2',
    muted: '#7B776E',
    hairline: 'rgba(244, 241, 234, 0.14)',
    accent: '#ED6440',
    accentSoft: 'rgba(237, 100, 64, 0.18)',
    ochre: '#E6AA4E',
    ochreSoft: 'rgba(223, 160, 66, 0.18)',
    stampBg: '#ED6440',
    stampInk: '#FFFFFF',
    tagBg: 'rgba(244, 241, 234, 0.09)',
    tagInk: '#D8D3C8',
    border: 'rgba(244, 241, 234, 0.12)',
  },
  vermilion: {
    id: 'vermilion',
    label: '朱砂',
    enLabel: 'Vermilion',
    bg: '#C84422',
    bgAccent: '#B73B1B',
    ink: '#FDFBF7',
    secondary: 'rgba(253, 251, 247, 0.84)',
    muted: 'rgba(253, 251, 247, 0.64)',
    hairline: 'rgba(253, 251, 247, 0.22)',
    accent: '#FDFBF7',
    accentSoft: 'rgba(253, 251, 247, 0.16)',
    ochre: '#FFE1A8',
    ochreSoft: 'rgba(255, 225, 168, 0.18)',
    stampBg: '#151513',
    stampInk: '#FDFBF7',
    tagBg: 'rgba(253, 251, 247, 0.14)',
    tagInk: '#FDFBF7',
    border: 'rgba(253, 251, 247, 0.20)',
  },
};

const WEEKDAY_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

const RPE_LABEL_MAP = {
  6: '轻松游刃',
  7: '稳定流畅',
  8: '恰到好处',
  9: '挑战十足',
  10: '全力突破',
};

function escapeHTML(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatEditorialDate(dateKey) {
  const safeKey = typeof dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateKey)
    ? dateKey
    : getTodayDateKey();
  const [y, m, d] = safeKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  const dow = WEEKDAY_CN[dt.getDay()] || '';
  return {
    dateKey: safeKey,
    dotted: `${y}.${String(m).padStart(2, '0')}.${String(d).padStart(2, '0')}`,
    cn: `${y}年${m}月${d}日 · ${dow}`,
    short: `${m}月${d}日 · ${dow}`,
  };
}

function formatVolume(volumeKg) {
  const v = Math.round(Number(volumeKg) || 0);
  if (v <= 0) return '—';
  return v.toLocaleString('zh-CN');
}

function extractHighlights(record) {
  const prIds = new Set((record?.prs || []).map((p) => p.exerciseId));
  const items = [];

  for (const ex of record?.exercises || []) {
    const sets = (ex.sets || []).filter((s) => s.completed !== false);
    if (sets.length === 0) continue;

    let bestSet = sets[0];
    let bestScore = -1;
    let exVolume = 0;

    for (const s of sets) {
      const w = Number(s.weight) || 0;
      const r = Number(s.reps) || 0;
      const score = w > 0 ? w * (1 + r / 30) : r;
      if (w > 0 && r > 0) exVolume += w * r;
      if (score > bestScore) {
        bestScore = score;
        bestSet = s;
      }
    }

    const isPR = prIds.has(ex.exerciseId) || sets.some((s) => s.isPR);
    let metric = '';
    if (bestSet.weight > 0) {
      metric = `${bestSet.weight}kg × ${bestSet.reps}`;
    } else if (ex.type === 'timed') {
      metric = `${bestSet.reps}秒 · ${sets.length}组`;
    } else if (ex.type === 'cardio') {
      metric = `${bestSet.reps}分钟`;
    } else {
      metric = `${bestSet.reps}次 · ${sets.length}组`;
    }

    items.push({
      name: ex.name || '训练动作',
      metric,
      isPR,
      rankScore: (isPR ? 100000 : 0) + exVolume + bestScore * 10,
    });
  }

  items.sort((a, b) => b.rankScore - a.rankScore);
  return items.slice(0, 3);
}

function buildPosterData(workoutRecord) {
  const state = getState();
  const streak = getStreakStats();
  const record = workoutRecord || {};

  const dateInfo = formatEditorialDate(record.date);
  const allWorkouts = state.workouts || [];
  const idx = record.id ? allWorkouts.findIndex((w) => w.id === record.id) : -1;
  const issueNum = idx >= 0
    ? Math.max(1, allWorkouts.length - idx)
    : Math.max(1, allWorkouts.length);

  const prList = Array.isArray(record.prs) ? record.prs : [];
  const muscles = Array.isArray(record.musclesWorked) && record.musclesWorked.length > 0
    ? record.musclesWorked
    : Array.from(new Set((record.exercises || []).map((e) => e.muscle).filter(Boolean)));
  const muscleLabels = muscles
    .map((id) => MUSCLE_GROUP_MAP[id]?.label)
    .filter(Boolean)
    .slice(0, 4);

  const durationMin = Math.max(1, Math.round(Number(record.durationMin) || 0));
  const totalVolumeKg = Math.round(Number(record.totalVolumeKg) || 0);
  const totalSets = Number(record.totalSets)
    || (record.exercises || []).reduce((acc, ex) => acc + (ex.sets || []).filter((s) => s.completed !== false).length, 0);

  const rpe = Number(record.rpe) || 0;
  const rpeLabel = RPE_LABEL_MAP[Math.round(rpe)] || (rpe > 0 ? `RPE ${rpe}` : '');

  return {
    issueNo: `NO. ${String(issueNum).padStart(3, '0')}`,
    dateInfo,
    title: record.name || '自由训练',
    focus: record.focus || '节律训练',
    durationMin,
    totalVolumeKg,
    totalSets,
    prCount: prList.length,
    highlights: extractHighlights(record),
    muscleLabels,
    streakDays: Number(record.streakAfter) || streak.currentStreak || 1,
    userName: state.settings?.userName || '行者',
    rpeLabel,
    note: typeof record.note === 'string' ? record.note.trim() : '',
    signature: '以节奏代替意志力',
  };
}

function buildPosterMarkup(data, themeKey) {
  const t = POSTER_THEMES[themeKey] || POSTER_THEMES.alabaster;
  const themeClass = themeKey === 'obsidian' ? ' poster-card--dark' : '';

  const cardStyle = `background:${t.bg};color:${t.ink};border-color:${t.border};`;
  const hairlineStyle = `border-color:${t.hairline};`;

  const highlightsHtml = data.highlights.length > 0
    ? data.highlights.map((h) => `
      <div class="poster-highlight-row">
        <span style="display:inline-flex;align-items:center;gap:6px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
          <span style="width:5px;height:5px;border-radius:99px;background:${h.isPR ? t.ochre : t.accent};flex-shrink:0;"></span>
          <span style="overflow:hidden;text-overflow:ellipsis;">${escapeHTML(h.name)}</span>
          ${h.isPR ? `<span style="padding:1px 6px;border-radius:99px;background:${t.ochreSoft};color:${t.ochre};font-family:var(--font-mono);font-size:10px;font-weight:700;">PR</span>` : ''}
        </span>
        <span class="mono" style="font-weight:600;color:${t.secondary};flex-shrink:0;">${escapeHTML(h.metric)}</span>
      </div>
    `).join('')
    : `<div class="poster-highlight-row" style="color:${t.muted};"><span>专注当下，稳步完成本次节律训练</span><span class="mono">✓</span></div>`;

  const muscleTagsHtml = data.muscleLabels.length > 0
    ? `<div class="row-wrap" style="gap:6px;">
        ${data.muscleLabels.map((lbl) => `<span style="padding:3px 9px;border-radius:99px;background:${t.tagBg};color:${t.tagInk};font-size:11px;font-weight:500;">${escapeHTML(lbl)}</span>`).join('')}
        ${data.rpeLabel ? `<span style="padding:3px 9px;border-radius:99px;background:${t.accentSoft};color:${t.accent};font-size:11px;font-weight:600;">${escapeHTML(data.rpeLabel)}</span>` : ''}
      </div>`
    : '';

  const noteHtml = data.note
    ? `<div style="padding:10px 12px;border-radius:10px;background:${t.bgAccent};color:${t.secondary};font-size:12px;line-height:1.5;border-left:2px solid ${t.accent};">
        “${escapeHTML(data.note.slice(0, 88))}”
      </div>`
    : '';

  return `
    <div class="poster-card${themeClass}" data-poster-theme="${t.id}" style="${cardStyle}">
      <div class="poster-head" style="${hairlineStyle}gap:8px;">
        <span style="display:inline-flex;align-items:center;gap:6px;font-weight:700;opacity:1;white-space:nowrap;flex-shrink:0;">
          <span style="color:${t.accent};display:inline-flex;">${renderBrandMark(16)}</span>
          <span>KINETIC · 律动</span>
        </span>
        <span class="mono" style="white-space:nowrap;flex-shrink:0;">${escapeHTML(data.issueNo)} · ${escapeHTML(data.dateInfo.dotted)}</span>
      </div>

      <div>
        <div style="font-size:11px;letter-spacing:0.1em;text-transform:uppercase;color:${t.muted};margin-bottom:6px;">
          ${escapeHTML(data.dateInfo.short)} · ${escapeHTML(data.focus)}
        </div>
        <div class="poster-headline">${escapeHTML(data.title)}</div>
        <div class="poster-subline" style="color:${t.secondary};opacity:1;">
          ${escapeHTML(data.userName)} 的训练纪要
        </div>
      </div>

      <div class="poster-stats" style="${hairlineStyle}">
        <div class="poster-stat">
          <span class="poster-stat-val">${data.durationMin}<span style="font-size:12px;font-weight:500;margin-left:2px;opacity:0.7;">min</span></span>
          <span class="poster-stat-label">训练时长</span>
        </div>
        <div class="poster-stat">
          <span class="poster-stat-val">${formatVolume(data.totalVolumeKg)}<span style="font-size:12px;font-weight:500;margin-left:2px;opacity:0.7;">${data.totalVolumeKg > 0 ? 'kg' : ''}</span></span>
          <span class="poster-stat-label">总训练容量</span>
        </div>
        <div class="poster-stat">
          <span class="poster-stat-val">${data.totalSets}<span style="font-size:12px;font-weight:500;margin-left:2px;opacity:0.7;">组</span></span>
          <span class="poster-stat-label">完成组数</span>
        </div>
      </div>

      ${muscleTagsHtml}

      <div style="display:flex;flex-direction:column;gap:8px;">
        <div style="font-size:10px;letter-spacing:0.12em;text-transform:uppercase;color:${t.muted};font-weight:600;">
          SESSION HIGHLIGHTS · 亮点记录
        </div>
        <div class="poster-highlights">
          ${highlightsHtml}
        </div>
      </div>

      ${noteHtml}

      <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
        <span class="poster-stamp" style="background:${t.stampBg};color:${t.stampInk};">
          ${icon('flame', 13)}
          <span>连续节律 ${data.streakDays} 天</span>
        </span>
        ${data.prCount > 0 ? `
          <span class="poster-stamp" style="background:${t.ochreSoft};color:${t.ochre};">
            ${icon('trophy', 13)}
            <span>突破 ${data.prCount} 项新纪录 PR</span>
          </span>
        ` : ''}
      </div>

      <div class="poster-footer" style="border-top:1px solid ${t.hairline};padding-top:12px;color:${t.muted};opacity:1;">
        <span style="font-family:var(--font-sans);letter-spacing:0.06em;">${escapeHTML(data.signature)}</span>
        <span class="mono">2026 EDITION</span>
      </div>
    </div>
  `;
}

// ── 1080×1350 Retina Canvas Poster Renderer ─────────────────────────────────

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(ctx, text, maxWidth, maxLines = 2) {
  const chars = Array.from(text || '');
  const lines = [];
  let line = '';

  for (const ch of chars) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = ch;
      if (lines.length >= maxLines) break;
    } else {
      line = test;
    }
  }
  if (line && lines.length < maxLines) {
    lines.push(line);
  } else if (lines.length === maxLines && chars.join('').length > lines.join('').length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, -1)}…`;
  }
  return lines;
}

function renderPosterToCanvas(data, themeKey) {
  const t = POSTER_THEMES[themeKey] || POSTER_THEMES.alabaster;
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  if (!c) return null;

  const SANS = '"Plus Jakarta Sans", "Noto Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  const SERIF = '"Instrument Serif", "Noto Serif SC", "Songti SC", Georgia, serif';
  const MONO = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

  // Background fill
  c.fillStyle = t.bg;
  c.fillRect(0, 0, W, H);

  // Subtle editorial top glow & outer frame border
  const grad = c.createRadialGradient(W * 0.85, H * 0.08, 40, W * 0.85, H * 0.08, 560);
  grad.addColorStop(0, t.accentSoft);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = grad;
  c.fillRect(0, 0, W, H);

  // Inner editorial frame border
  c.strokeStyle = t.hairline;
  c.lineWidth = 2;
  drawRoundedRect(c, 42, 42, W - 84, H - 84, 28);
  c.stroke();

  const padX = 96;
  const innerW = W - padX * 2;
  let y = 112;

  // Brand emblem (vector drawn directly on canvas)
  c.save();
  c.strokeStyle = t.accent;
  c.lineWidth = 3.2;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.globalAlpha = 0.4;
  c.beginPath();
  c.arc(padX + 20, y - 6, 18, 0, Math.PI * 2);
  c.stroke();
  c.globalAlpha = 1;
  c.beginPath();
  c.moveTo(padX + 10, y + 1);
  c.lineTo(padX + 18, y - 13);
  c.lineTo(padX + 24, y - 2);
  c.lineTo(padX + 31, y - 11);
  c.stroke();
  c.fillStyle = t.accent;
  c.beginPath();
  c.arc(padX + 31, y - 11, 3.2, 0, Math.PI * 2);
  c.fill();
  c.restore();

  // Brand title & issue number
  c.fillStyle = t.ink;
  c.font = `700 26px ${SANS}`;
  c.textAlign = 'left';
  c.fillText('KINETIC · 律动', padX + 54, y + 3);

  c.fillStyle = t.muted;
  c.font = `500 22px ${MONO}`;
  c.textAlign = 'right';
  c.fillText(`${data.issueNo}  ·  ${data.dateInfo.dotted}`, W - padX, y + 2);

  y += 38;
  c.strokeStyle = t.hairline;
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(padX, y);
  c.lineTo(W - padX, y);
  c.stroke();

  // Date & Focus eyebrow
  y += 66;
  c.fillStyle = t.muted;
  c.font = `600 24px ${SANS}`;
  c.textAlign = 'left';
  c.fillText(`${data.dateInfo.cn}  ·  ${data.focus}`, padX, y);

  // Main Editorial Headline
  y += 86;
  c.fillStyle = t.ink;
  c.font = `600 72px ${SERIF}`;
  const titleLines = wrapTextLines(c, data.title, innerW, 2);
  for (const line of titleLines) {
    c.fillText(line, padX, y);
    y += 86;
  }

  c.fillStyle = t.secondary;
  c.font = `400 28px ${SANS}`;
  c.fillText(`${data.userName} 的训练纪要`, padX, y - 14);
  y += 36;

  // Core 3-column KPI block
  c.strokeStyle = t.hairline;
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(padX, y);
  c.lineTo(W - padX, y);
  c.stroke();

  const kpiTop = y + 66;
  const colW = innerW / 3;
  const kpis = [
    { val: `${data.durationMin}`, unit: 'min', label: '训练时长' },
    { val: formatVolume(data.totalVolumeKg), unit: data.totalVolumeKg > 0 ? 'kg' : '', label: '总训练容量' },
    { val: `${data.totalSets}`, unit: '组', label: '完成组数' },
  ];

  kpis.forEach((k, i) => {
    const x = padX + i * colW;
    c.fillStyle = t.ink;
    c.font = `700 56px ${MONO}`;
    c.textAlign = 'left';
    c.fillText(k.val, x, kpiTop);

    if (k.unit) {
      const valW = c.measureText(k.val).width;
      c.fillStyle = t.secondary;
      c.font = `500 24px ${SANS}`;
      c.fillText(k.unit, x + valW + 8, kpiTop - 4);
    }

    c.fillStyle = t.muted;
    c.font = `500 22px ${SANS}`;
    c.fillText(k.label, x, kpiTop + 38);
  });

  y = kpiTop + 76;
  c.strokeStyle = t.hairline;
  c.beginPath();
  c.moveTo(padX, y);
  c.lineTo(W - padX, y);
  c.stroke();

  // Muscle & RPE tags
  y += 42;
  let tagX = padX;
  const tags = [
    ...data.muscleLabels.map((label) => ({ label, bg: t.tagBg, ink: t.tagInk })),
    ...(data.rpeLabel ? [{ label: data.rpeLabel, bg: t.accentSoft, ink: t.accent }] : []),
  ];

  for (const tag of tags) {
    c.font = `600 22px ${SANS}`;
    const tw = c.measureText(tag.label).width + 38;
    if (tagX + tw > W - padX) break;
    c.fillStyle = tag.bg;
    drawRoundedRect(c, tagX, y - 28, tw, 44, 22);
    c.fill();
    c.fillStyle = tag.ink;
    c.textAlign = 'left';
    c.fillText(tag.label, tagX + 19, y + 2);
    tagX += tw + 14;
  }

  // Highlights section
  y += 72;
  c.fillStyle = t.muted;
  c.font = `600 21px ${MONO}`;
  c.textAlign = 'left';
  c.fillText('SESSION HIGHLIGHTS  ·  动作亮点', padX, y);
  y += 44;

  const list = data.highlights.length > 0
    ? data.highlights
    : [{ name: '稳步完成今日节律训练', metric: '已完成', isPR: false }];

  for (const item of list) {
    c.fillStyle = item.isPR ? t.ochre : t.accent;
    c.beginPath();
    c.arc(padX + 8, y - 8, 6, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = t.ink;
    c.font = `500 29px ${SANS}`;
    c.textAlign = 'left';
    c.fillText(item.name, padX + 28, y);

    if (item.isPR) {
      const nameW = c.measureText(item.name).width;
      const badgeX = padX + 42 + nameW;
      c.fillStyle = t.ochreSoft;
      drawRoundedRect(c, badgeX, y - 26, 62, 32, 16);
      c.fill();
      c.fillStyle = t.ochre;
      c.font = `700 18px ${MONO}`;
      c.fillText('PR', badgeX + 18, y - 3);
    }

    c.fillStyle = t.secondary;
    c.font = `600 28px ${MONO}`;
    c.textAlign = 'right';
    c.fillText(item.metric, W - padX, y);

    y += 58;
  }

  // Optional note quote block
  if (data.note) {
    y += 14;
    c.font = `400 25px ${SANS}`;
    const noteLines = wrapTextLines(c, `“${data.note}”`, innerW - 56, 2);
    const boxH = 44 + noteLines.length * 38;
    c.fillStyle = t.bgAccent;
    drawRoundedRect(c, padX, y, innerW, boxH, 16);
    c.fill();

    c.fillStyle = t.accent;
    drawRoundedRect(c, padX, y, 6, boxH, 3);
    c.fill();

    c.fillStyle = t.secondary;
    c.textAlign = 'left';
    noteLines.forEach((line, idx) => {
      c.fillText(line, padX + 28, y + 42 + idx * 38);
    });
    y += boxH + 24;
  }

  // Bottom stamps (Streak + PR count) anchored neatly above footer
  const stampY = H - 210;
  let stampX = padX;

  const drawStamp = (text, bg, ink) => {
    c.font = `600 24px ${SANS}`;
    const w = c.measureText(text).width + 52;
    c.fillStyle = bg;
    drawRoundedRect(c, stampX, stampY, w, 54, 27);
    c.fill();
    c.fillStyle = ink;
    c.textAlign = 'left';
    c.fillText(text, stampX + 26, stampY + 35);
    stampX += w + 16;
  };

  drawStamp(`连续节律 · ${data.streakDays} 天`, t.stampBg, t.stampInk);
  if (data.prCount > 0) {
    drawStamp(`新纪录 PR × ${data.prCount}`, t.ochreSoft, t.ochre);
  }

  // Footer hairline & signature
  const footerLineY = H - 124;
  c.strokeStyle = t.hairline;
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(padX, footerLineY);
  c.lineTo(W - padX, footerLineY);
  c.stroke();

  c.fillStyle = t.muted;
  c.font = `500 24px ${SANS}`;
  c.textAlign = 'left';
  c.fillText(data.signature, padX, footerLineY + 46);

  c.font = `500 20px ${MONO}`;
  c.textAlign = 'right';
  c.fillText('KINETIC · 2026 EDITORIAL LOG', W - padX, footerLineY + 45);

  return canvas;
}

function formatShareText(data) {
  const lines = [
    `KINETIC · 律动 | ${data.issueNo}`,
    `${data.title}（${data.dateInfo.cn}）`,
    `────────────────`,
    `⏱ 训练时长：${data.durationMin} 分钟`,
    ...(data.totalVolumeKg > 0 ? [`🏋️ 总训练容量：${data.totalVolumeKg.toLocaleString('zh-CN')} kg`] : []),
    `✓ 完成组数：${data.totalSets} 组`,
    ...(data.prCount > 0 ? [`🏆 本次突破：${data.prCount} 项个人纪录 PR`] : []),
  ];

  if (data.highlights.length > 0) {
    lines.push('');
    lines.push('亮点记录：');
    for (const h of data.highlights) {
      lines.push(`· ${h.name} — ${h.metric}${h.isPR ? ' [PR]' : ''}`);
    }
  }

  if (data.note) {
    lines.push('');
    lines.push(`“${data.note}”`);
  }

  lines.push('');
  lines.push(`🔥 连续节律 ${data.streakDays} 天 · ${data.signature}`);
  return lines.join('\n');
}

async function copyToClipboard(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Opens the bespoke 2026 Editorial Workout Poster Card modal.
 * @param {object} workoutRecord
 * @param {object} ctx
 */
export function openShareCardModal(workoutRecord, ctx) {
  const data = buildPosterData(workoutRecord);
  let activeTheme = getState().settings?.theme === 'dark' ? 'obsidian' : 'alabaster';

  const bodyHTML = `
    <div class="stack">
      <div class="row-between" style="flex-wrap:wrap;gap:10px;">
        <span class="eyebrow">选择刊物色调</span>
        <div class="segmented" role="tablist" aria-label="战报卡片主题" data-poster-theme-tabs>
          ${Object.values(POSTER_THEMES).map((t) => `
            <button type="button"
              class="${t.id === activeTheme ? 'is-active' : ''}"
              role="tab"
              aria-selected="${t.id === activeTheme ? 'true' : 'false'}"
              data-theme-choice="${t.id}">
              ${t.label}
            </button>
          `).join('')}
        </div>
      </div>

      <div class="poster-frame" data-poster-stage>
        ${buildPosterMarkup(data, activeTheme)}
      </div>
    </div>
  `;

  const footerHTML = `
    <div class="poster-actions" style="justify-content:space-between;">
      <div class="row-wrap" style="gap:8px;flex:1;">
        <button type="button" class="btn btn--primary btn--sm" data-poster-download>
          ${icon('download', 15)}
          <span>保存高清战报 PNG</span>
        </button>
        <button type="button" class="btn btn--secondary btn--sm" data-poster-copy>
          ${icon('share', 15)}
          <span>复制战报文字</span>
        </button>
      </div>
      <button type="button" class="btn btn--ghost btn--sm" data-poster-close>完成</button>
    </div>
  `;

  ctx?.openModal?.({
    title: '2026 训练战报卡片',
    subtitle: '高清 1080×1350 竖版刊物纪要，一键保存或分享',
    bodyHTML,
    footerHTML,
    size: 'default',
    onBind(modalEl) {
      const root = modalEl || document;
      const stage = root.querySelector('[data-poster-stage]');
      const tabButtons = root.querySelectorAll('[data-theme-choice]');
      const downloadBtn = root.querySelector('[data-poster-download]');
      const copyBtn = root.querySelector('[data-poster-copy]');
      const closeBtn = root.querySelector('[data-poster-close]');

      tabButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          const next = btn.getAttribute('data-theme-choice');
          if (!POSTER_THEMES[next]) return;
          activeTheme = next;
          tabButtons.forEach((b) => {
            const isSel = b.getAttribute('data-theme-choice') === activeTheme;
            b.classList.toggle('is-active', isSel);
            b.setAttribute('aria-selected', isSel ? 'true' : 'false');
          });
          if (stage) {
            stage.innerHTML = buildPosterMarkup(data, activeTheme);
          }
        });
      });

      downloadBtn?.addEventListener('click', () => {
        try {
          const canvas = renderPosterToCanvas(data, activeTheme);
          if (!canvas) {
            ctx?.showToast?.('当前环境暂不支持画布导出', 'ochre');
            return;
          }
          const filename = `kinetic-poster-${data.dateInfo.dateKey}-${activeTheme}.png`;
          const triggerDownload = (href) => {
            const a = document.createElement('a');
            a.href = href;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
          };

          if (typeof canvas.toBlob === 'function') {
            canvas.toBlob((blob) => {
              if (!blob) {
                triggerDownload(canvas.toDataURL('image/png'));
              } else {
                const url = URL.createObjectURL(blob);
                triggerDownload(url);
                setTimeout(() => URL.revokeObjectURL(url), 4000);
              }
              ctx?.showToast?.('已保存 1080×1350 高清战报 PNG', 'success');
            }, 'image/png');
          } else {
            triggerDownload(canvas.toDataURL('image/png'));
            ctx?.showToast?.('已保存 1080×1350 高清战报 PNG', 'success');
          }
        } catch (err) {
          console.error('[kinetic/share-card] export error:', err);
          ctx?.showToast?.('导出失败，请稍后重试', 'ochre');
        }
      });

      copyBtn?.addEventListener('click', async () => {
        const text = formatShareText(data);
        const ok = await copyToClipboard(text);
        if (ok) {
          ctx?.showToast?.('战报文字已复制到剪贴板', 'success');
        } else {
          ctx?.showToast?.('复制失败，请手动复制', 'ochre');
        }
      });

      closeBtn?.addEventListener('click', () => {
        ctx?.closeModal?.();
      });
    },
  });
}
