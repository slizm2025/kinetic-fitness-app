/**
 * KINETIC · 律动 — Minimalist 1.5px Stroke SVG Icons & Editorial Anatomical Silhouette
 * Pure ES module with zero DOM dependencies (Node & browser compatible).
 */

const ICON_PATHS = {
  flame:
    '<path d="M12 3.2c.4 3.1 4.8 4.8 4.8 9.2a4.8 4.8 0 1 1-9.6 0c0-1.6.7-3.1 1.6-4.2.2 1.2 1 2 1.8 2-.4-2.1-.1-4.8 1.4-7Z"/>',
  dumbbell:
    '<path d="M6.5 7.5v9M17.5 7.5v9M4 9.5v5M20 9.5v5M6.5 12h11M2.5 12H4M20 12h1.5"/>',
  check:
    '<path d="M5 12.5 9.8 17.2 19 7.5"/>',
  plus:
    '<path d="M12 5v14M5 12h14"/>',
  minus:
    '<path d="M5 12h14"/>',
  play:
    '<path d="M8 6.5v11l9.5-5.5L8 6.5Z"/>',
  pause:
    '<path d="M8.5 6.5v11M15.5 6.5v11"/>',
  timer:
    '<circle cx="12" cy="13.5" r="7.2"/><path d="M12 13.5V9.5M9.5 3.5h5M17.2 8.2l1.3-1.3"/>',
  trophy:
    '<path d="M8 4.5h8v5a4 4 0 0 1-8 0v-5ZM8 6.5H5a2 2 0 0 0 0 4h1.3M16 6.5h3a2 2 0 0 1 0 4h-1.3M12 13.5v4M8.5 19.5h7"/>',
  calendar:
    '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 3.2v3.3M16 3.2v3.3M3.5 9.8h17"/>',
  chart:
    '<path d="M4.5 19.5h15M7 16v-4.5M12 16V7.5M17 16v-6.5"/>',
  library:
    '<rect x="4" y="4.5" width="4.5" height="15" rx="1"/><rect x="10.2" y="4.5" width="4.5" height="15" rx="1"/><path d="m16.8 5 3.2 14"/>',
  sun:
    '<circle cx="12" cy="12" r="4"/><path d="M12 3.2v2.1M12 18.7v2.1M3.2 12h2.1M18.7 12h2.1M5.8 5.8l1.5 1.5M16.7 16.7l1.5 1.5M18.2 5.8l-1.5 1.5M7.3 16.7l-1.5 1.5"/>',
  moon:
    '<path d="M19.2 14.6A7.5 7.5 0 0 1 9.4 4.8a7.5 7.5 0 1 0 9.8 9.8Z"/>',
  share:
    '<path d="M12 4.5v10M8 8.5l4-4 4 4M5 14.5v3.5a1.8 1.8 0 0 0 1.8 1.8h10.4A1.8 1.8 0 0 0 19 18v-3.5"/>',
  download:
    '<path d="M12 4.5v10.5M8 11.2 12 15l4-3.8M5 16.5v1.8A1.7 1.7 0 0 0 6.7 20h10.6A1.7 1.7 0 0 0 19 18.3v-1.8"/>',
  upload:
    '<path d="M12 15V4.5M8 8.3 12 4.5l4 3.8M5 16.5v1.8A1.7 1.7 0 0 0 6.7 20h10.6A1.7 1.7 0 0 0 19 18.3v-1.8"/>',
  sparkles:
    '<path d="M12 3.5 13.7 8.8 19 10.5 13.7 12.2 12 17.5 10.3 12.2 5 10.5 10.3 8.8 12 3.5ZM18.5 15.5l.6 1.9 1.9.6-1.9.6-.6 1.9-.6-1.9-1.9-.6 1.9-.6.6-1.9Z"/>',
  heart:
    '<path d="M12 19.6S4.5 15 4.5 9.6A4.3 4.3 0 0 1 12 6.8a4.3 4.3 0 0 1 7.5 2.8c0 5.4-7.5 10-7.5 10Z"/>',
  leaf:
    '<path d="M19.5 4.5C12.5 4.5 6 8.2 5.2 15.2c-.2 1.8.8 3.6 2.8 3.8 6.8.7 11.5-5 11.5-14.5ZM5.5 18.5c2.8-2.8 6.2-5.4 10.2-7.5"/>',
  chevronRight:
    '<path d="m9.5 6.5 5.5 5.5-5.5 5.5"/>',
  chevronLeft:
    '<path d="m14.5 6.5-5.5 5.5 5.5 5.5"/>',
  chevronDown:
    '<path d="m6.5 9.5 5.5 5.5 5.5-5.5"/>',
  x:
    '<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>',
  trash:
    '<path d="M4.5 7h15M9.5 4.2h5M7.2 7l.8 12a1.6 1.6 0 0 0 1.6 1.5h4.8A1.6 1.6 0 0 0 16 19l.8-12M10.2 10.8v5.5M13.8 10.8v5.5"/>',
  edit:
    '<path d="M15.8 5.2a2.1 2.1 0 0 1 3 3L9 18l-4.2 1.2L6 15l9.8-9.8Z"/>',
  clock:
    '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
  shield:
    '<path d="M12 3.5 5.2 6.4v5.2c0 4.4 2.9 7.4 6.8 8.9 3.9-1.5 6.8-4.5 6.8-8.9V6.4L12 3.5Z"/>',
  bolt:
    '<path d="M13.2 3.5 6.2 13h5.2l-.6 7.5 7-9.5h-5.2l.6-7.5Z"/>',
  search:
    '<circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.6 15.6 4.2 4.2"/>',
  sliders:
    '<path d="M4.5 7h15M4.5 12h15M4.5 17h15"/><circle cx="9" cy="7" r="2" fill="var(--bg-surface, currentColor)"/><circle cx="15" cy="12" r="2" fill="var(--bg-surface, currentColor)"/><circle cx="10.5" cy="17" r="2" fill="var(--bg-surface, currentColor)"/>',
  activity:
    '<path d="M3.5 12h3.8l2.2-6 4.2 12 2.4-6h4.4"/>',
  volume:
    '<path d="M5 9.5h3.5L13 6v12l-4.5-3.5H5v-5ZM16.5 9.2a4 4 0 0 1 0 5.6M19 6.8a7.4 7.4 0 0 1 0 10.4"/>',
  volumeOff:
    '<path d="M5 9.5h3.5L13 6v12l-4.5-3.5H5v-5ZM16.5 9.5l4 5M20.5 9.5l-4 5"/>',
  refresh:
    '<path d="M19 12a7 7 0 1 1-2-4.9M19 4.5v3.8h-3.8"/>',
};

export const ICON_NAMES = Object.freeze(Object.keys(ICON_PATHS));

/**
 * Returns a crisp 1.5px stroke minimalist SVG string.
 * @param {string} name - Icon identifier
 * @param {number} [size=20] - Width & height in pixels
 * @param {object} [options] - Optional { className, strokeWidth, ariaLabel }
 * @returns {string} SVG markup string
 */
export function icon(name, size = 20, options = {}) {
  const { className = '', strokeWidth = 1.5, ariaLabel = '' } = options;
  const body = ICON_PATHS[name] || '<circle cx="12" cy="12" r="4"/>';
  const cls = className ? ` class="${className}"` : '';
  const aria = ariaLabel
    ? ` role="img" aria-label="${ariaLabel}"`
    : ' aria-hidden="true"';

  return `<svg${cls} width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round"${aria}>${body}</svg>`;
}

/**
 * Minimalist geometric kinetic brand emblem for sidebar & editorial posters.
 * @param {number} [size=20]
 * @returns {string}
 */
export function renderBrandMark(size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="8.5" opacity="0.35"/>
    <path d="M7.5 14.5 11.2 8.2 13.8 13.4 16.8 9.2"/>
    <circle cx="16.8" cy="9.2" r="1.4" fill="currentColor" stroke="none"/>
  </svg>`;
}

const MUSCLE_LABELS = {
  chest: '胸肌',
  back: '背部',
  shoulders: '肩部',
  biceps: '二头肌',
  triceps: '三头肌',
  core: '核心',
  quads: '股四头肌',
  hamstrings: '腘绳肌',
  glutes: '臀部',
  calves: '小腿',
};

const VALID_STATUSES = new Set(['fresh', 'recovering', 'fatigued']);

function resolveStatus(muscleStatusMap, id) {
  const entry = muscleStatusMap && muscleStatusMap[id];
  const raw = typeof entry === 'string' ? entry : entry && entry.status;
  return VALID_STATUSES.has(raw) ? raw : 'fresh';
}

function muscleGroup(id, muscleStatusMap, selectedMuscle, innerSvg) {
  const status = resolveStatus(muscleStatusMap, id);
  const selectedClass = selectedMuscle === id ? ' is-selected' : '';
  const label = MUSCLE_LABELS[id] || id;
  const statusText =
    status === 'fatigued' ? '疲劳恢复中' : status === 'recovering' ? '恢复中' : '状态充沛';

  return `<g class="muscle-region status-${status}${selectedClass}" data-muscle="${id}" data-status="${status}" role="button" tabindex="0" aria-label="${label}（${statusText}）">
    <title>${label} · ${statusText}</title>
    ${innerSvg}
  </g>`;
}

/**
 * Renders a minimalist editorial front & back anatomical silhouette SVG.
 * Clickable regions carry `data-muscle="<canonical-id>"` and `.status-fresh|.status-recovering|.status-fatigued`.
 * Accepts either `{ chest: 'fatigued' }` or `store.getMuscleRecoveryMap()` directly.
 *
 * @param {Record<string, string | { status?: string }>} [muscleStatusMap={}]
 * @param {object} [options] - Optional { selectedMuscle?: string, className?: string }
 * @returns {string} SVG markup string
 */
export function renderAnatomySVG(muscleStatusMap = {}, options = {}) {
  const { selectedMuscle = '', className = 'anatomy-svg' } = options;

  // Base non-interactive silhouette helper (head, neck, forearms, hands, knees, ankles, feet)
  const renderBaseFigure = (cx) => {
    const mirror = (dx) => cx + dx;
    return `<g class="anatomy-silhouette" fill="var(--muscle-base)" stroke="var(--muscle-outline)" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round">
      <!-- Head & Neck -->
      <ellipse cx="${cx}" cy="34" rx="14.5" ry="18.5"/>
      <path d="M${mirror(-6.5)} 51v13c0 2 13 2 13 0V51"/>
      <!-- Torso Structural Frame -->
      <path d="M${mirror(-26)} 66c8-3 44-3 52 0l4 32-9 64c-10 6-28 6-38 0l-9-64 4-32Z"/>
      <!-- Forearms & Hands -->
      <path d="M${mirror(-44)} 135l-6 41c-.6 4 2 8 5.2 8.2 3 .2 5.4-2.5 6-6.5l5-39Z"/>
      <path d="M${mirror(44)} 135l6 41c.6 4-2 8-5.2 8.2-3 .2-5.4-2.5-6-6.5l-5-39Z"/>
      <!-- Pelvis / Knee / Ankle Connectors -->
      <path d="M${mirror(-22)} 162h44l2 14h-48l2-14Z"/>
      <ellipse cx="${mirror(-13.5)}" cy="246" rx="7.5" ry="6"/>
      <ellipse cx="${mirror(13.5)}" cy="246" rx="7.5" ry="6"/>
      <!-- Feet -->
      <path d="M${mirror(-20)} 296c0 5-4 10-2 12 3 2 15 2 17-1 1-2-2-6-3-11Z"/>
      <path d="M${mirror(20)} 296c0 5 4 10 2 12-3 2-15 2-17-1-1-2 2-6 3-11Z"/>
    </g>`;
  };

  // Front View (centered at x = 110)
  const frontRegions = [
    muscleGroup(
      'shoulders',
      muscleStatusMap,
      selectedMuscle,
      `<path d="M84 67c-10 2-17 10-18 22 0 4 4 8 9 7 4-1 8-8 10-15 1-5 1-11-1-14Z"/>
       <path d="M136 67c10 2 17 10 18 22 0 4-4 8-9 7-4-1-8-8-10-15-1-5-1-11 1-14Z"/>`
    ),
    muscleGroup(
      'chest',
      muscleStatusMap,
      selectedMuscle,
      `<path d="M86 73c8-2 16-1 22 3v25c-8 3-19 2-24-4-3-4-2-17 2-24Z"/>
       <path d="M134 73c-8-2-16-1-22 3v25c8 3 19 2 24-4 3-4 2-17-2-24Z"/>`
    ),
    muscleGroup(
      'biceps',
      muscleStatusMap,
      selectedMuscle,
      `<path d="M68 97c-4 10-5 24-3 36 4 2 9 1 11-3 3-9 4-21 2-32-3-2-7-3-10-1Z"/>
       <path d="M152 97c4 10 5 24 3 36-4 2-9 1-11-3-3-9-4-21-2-32 3-2 7-3 10-1Z"/>`
    ),
    muscleGroup(
      'core',
      muscleStatusMap,
      selectedMuscle,
      `<path d="M93 108c11 2 23 2 34 0l-3 50c-8 4-20 4-28 0l-3-50Z"/>
       <path d="M110 110v49M97 123h26M98 138h24" fill="none" opacity="0.45"/>`
    ),
    muscleGroup(
      'quads',
      muscleStatusMap,
      selectedMuscle,
      `<path d="M86 174c7-3 17-3 22 2l-1 63c-6 4-15 3-20-3-4-17-5-43-1-62Z"/>
       <path d="M134 174c-7-3-17-3-22 2l1 63c6 4 15 3 20-3 4-17 5-43 1-62Z"/>`
    ),
    muscleGroup(
      'calves',
      muscleStatusMap,
      selectedMuscle,
      `<path d="M88 252c4-3 11-2 15 1l-2 41c-4 2-9 1-12-2-3-12-3-27-1-40Z"/>
       <path d="M132 252c-4-3-11-2-15 1l2 41c4 2 9 1 12-2 3-12 3-27 1-40Z"/>`
    ),
  ].join('');

  // Back View (centered at x = 330)
  const backRegions = [
    muscleGroup(
      'shoulders',
      muscleStatusMap,
      selectedMuscle,
      `<path d="M304 67c-10 2-17 10-18 22 0 4 4 8 9 7 4-1 8-8 10-15 1-5 1-11-1-14Z"/>
       <path d="M356 67c10 2 17 10 18 22 0 4-4 8-9 7-4-1-8-8-10-15-1-5-1-11 1-14Z"/>`
    ),
    muscleGroup(
      'back',
      muscleStatusMap,
      selectedMuscle,
      `<path d="M318 61h24l14 14-5 44-10 27c-7 3-15 3-22 0l-10-27-5-44 14-14Z"/>
       <path d="M330 64v82M312 88l18 14 18-14" fill="none" opacity="0.45"/>`
    ),
    muscleGroup(
      'triceps',
      muscleStatusMap,
      selectedMuscle,
      `<path d="M288 97c-4 10-5 24-3 36 4 2 9 1 11-3 3-9 4-21 2-32-3-2-7-3-10-1Z"/>
       <path d="M372 97c4 10 5 24 3 36-4 2-9 1-11-3-3-9-4-21-2-32 3-2 7-3 10-1Z"/>`
    ),
    muscleGroup(
      'glutes',
      muscleStatusMap,
      selectedMuscle,
      `<path d="M304 154c9-3 19-2 24 4v26c-8 6-20 4-25-4-2-7-2-19 1-26Z"/>
       <path d="M356 154c-9-3-19-2-24 4v26c8 6 20 4 25-4 2-7 2-19-1-26Z"/>`
    ),
    muscleGroup(
      'hamstrings',
      muscleStatusMap,
      selectedMuscle,
      `<path d="M306 190c7 3 16 2 22-2v51c-6 4-15 3-20-3-3-14-4-32-2-46Z"/>
       <path d="M354 190c-7 3-16 2-22-2v51c6 4 15 3 20-3 3-14 4-32 2-46Z"/>`
    ),
    muscleGroup(
      'calves',
      muscleStatusMap,
      selectedMuscle,
      `<path d="M308 252c5-3 12-2 16 2-1 14-2 28-3 40-4 2-9 1-12-2-3-12-3-27-1-40Z"/>
       <path d="M352 252c-5-3-12-2-16 2 1 14 2 28 3 40 4 2 9 1 12-2 3-12 3-27 1-40Z"/>`
    ),
  ].join('');

  return `<svg class="${className}" viewBox="0 0 440 344" fill="none" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="肌群恢复状态解剖图（正面与背面）">
    <!-- Editorial Center Divider -->
    <line x1="220" y1="26" x2="220" y2="306" stroke="var(--border-hairline)" stroke-width="1" stroke-dasharray="3 4"/>

    <!-- Front View -->
    ${renderBaseFigure(110)}
    ${frontRegions}

    <!-- Back View -->
    ${renderBaseFigure(330)}
    ${backRegions}

    <!-- Editorial Micro Labels -->
    <text x="110" y="332" text-anchor="middle" font-size="10.5" font-weight="600" letter-spacing="0.12em" fill="var(--ink-tertiary)">正面 · FRONT</text>
    <text x="330" y="332" text-anchor="middle" font-size="10.5" font-weight="600" letter-spacing="0.12em" fill="var(--ink-tertiary)">背面 · BACK</text>
  </svg>`;
}
