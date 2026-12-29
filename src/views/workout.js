/**
 * KINETIC · 律动 — Workout Launcher & Distraction-Free Active Session Overlay
 * Features: Live elapsed clock, tactile set logger with tappable ghost previous metrics,
 * live Epley 1RM PR celebration, floating smart rest timer, searchable exercise picker,
 * RPE/reflection finish modal, and 1-tap 2026 editorial share card handoff.
 */

import { icon } from '../assets/icons.js';
import {
  EXERCISES,
  EXERCISE_MAP,
  MUSCLE_GROUPS,
  MUSCLE_GROUP_MAP,
} from '../data/exercises.js';
import {
  addExerciseToActive,
  addSet,
  cancelActiveWorkout,
  checkInToday,
  finishActiveWorkout,
  getActiveWorkout,
  getMuscleRecoveryMap,
  getRecommendedTemplate,
  getState,
  removeExerciseFromActive,
  removeSet,
  toggleSetComplete,
  updateSet,
  updateSettings,
} from '../core/store.js';
import {
  playCheckTick,
  playPRFanfare,
  playTimerDone,
} from '../core/audio.js';

const RPE_OPTIONS = [
  { rpe: 6, label: '轻松游刃', mood: 'recovery' },
  { rpe: 7, label: '稳定流畅', mood: 'calm' },
  { rpe: 8, label: '恰到好处', mood: 'energized' },
  { rpe: 9, label: '挑战十足', mood: 'energized' },
  { rpe: 10, label: '全力突破', mood: 'energized' },
];

// ── Module Timer & Ephemeral UI State ───────────────────────────────────────

let elapsedIntervalId = null;
let activeOverlayContainer = null;
let activeCtxRef = null;
const expandedCueIds = new Set();

const restTimer = {
  active: false,
  totalSec: 90,
  remainingSec: 0,
  endAtMs: 0,
  label: '',
  intervalId: null,
};

function escapeHTML(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatClock(totalSeconds) {
  const sec = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function getElapsedSeconds(startedAt) {
  if (!startedAt) return 0;
  const ms = Date.now() - new Date(startedAt).getTime();
  return Math.max(0, Math.floor(ms / 1000));
}

function computeSessionMetrics(active) {
  let completedSets = 0;
  let totalSets = 0;
  let volumeKg = 0;
  let prCount = 0;

  for (const ex of active?.exercises || []) {
    for (const s of ex.sets || []) {
      totalSets += 1;
      if (s.completed) {
        completedSets += 1;
        if (ex.type === 'strength' && s.setType !== 'warmup' && Number(s.weight) > 0 && Number(s.reps) > 0) {
          volumeKg += Number(s.weight) * Number(s.reps);
        }
        if (s.isPR) prCount += 1;
      }
    }
  }

  return {
    completedSets,
    totalSets,
    volumeKg: Math.round(volumeKg),
    prCount,
  };
}

function getStructuralSignature(active) {
  if (!active) return 'none';
  return `${active.id}|${active.exercises
    .map((ex) => `${ex.exerciseId}:${ex.sets.map((s) => `${s.id}:${s.completed ? 1 : 0}:${s.isPR ? 1 : 0}`).join(',')}`)
    .join(';')}`;
}

function getTemplateMuscles(template) {
  const seen = new Set();
  const ids = [];
  for (const item of template?.exercises || []) {
    const mId = EXERCISE_MAP[item.exerciseId]?.muscle;
    if (mId && !seen.has(mId)) {
      seen.add(mId);
      ids.push(mId);
    }
  }
  return ids;
}

function getScrollHost(container) {
  if (!container) return null;
  if (container.classList?.contains('workout-overlay')) return container;
  return container.querySelector('.workout-overlay') || container;
}

function syncLiveStatsDOM(container, active) {
  if (!container || !active) return;
  const metrics = computeSessionMetrics(active);

  const setsEl = container.querySelector('[data-stat="sets"]');
  if (setsEl) setsEl.textContent = `${metrics.completedSets}/${metrics.totalSets}`;

  const volEl = container.querySelector('[data-stat="volume"]');
  if (volEl) volEl.textContent = `${metrics.volumeKg.toLocaleString('zh-CN')} kg`;

  const prsEl = container.querySelector('[data-stat="prs"]');
  if (prsEl) {
    prsEl.textContent = `${metrics.prCount}`;
    prsEl.classList.toggle('text-ochre', metrics.prCount > 0);
  }

  // Editing a checked row can move the record to another block without rerendering inputs.
  for (const badge of container.querySelectorAll('[data-record-badge]')) {
    const ex = active.exercises[badge.closest('[data-exercise-block]').dataset.exerciseBlock];
    const row = badge.closest('.set-row');
    badge.hidden = row ? !ex.sets[row.dataset.setIdx].isPR : !ex.sets.some(s => s.isPR);
  }

  const topSets = container.querySelector('[data-topbar-sets]');
  if (topSets) topSets.textContent = `已完 ${metrics.completedSets}/${metrics.totalSets} 组`;

  const topVol = container.querySelector('[data-topbar-volume]');
  if (topVol) topVol.textContent = `${metrics.volumeKg.toLocaleString('zh-CN')} kg`;
}

// ── Timer Engine (Elapsed Clock + Floating Smart Rest Timer) ────────────────

function stopElapsedTimer() {
  if (elapsedIntervalId !== null) {
    clearInterval(elapsedIntervalId);
    elapsedIntervalId = null;
  }
}

function startElapsedTimer(container) {
  stopElapsedTimer();
  const tick = () => {
    const active = getActiveWorkout();
    if (!active || !container || !container.isConnected) {
      stopElapsedTimer();
      return;
    }
    const clockEl = container.querySelector('[data-elapsed-clock]');
    if (clockEl) {
      clockEl.textContent = formatClock(getElapsedSeconds(active.startedAt));
    }
  };
  tick();
  elapsedIntervalId = setInterval(tick, 1000);
}

function stopRestTimerInterval() {
  if (restTimer.intervalId !== null) {
    clearInterval(restTimer.intervalId);
    restTimer.intervalId = null;
  }
}

function renderRestTimerHost(container) {
  const host = container?.querySelector('[data-rest-timer-host]');
  if (!host) return;

  if (!restTimer.active) {
    host.innerHTML = '';
    return;
  }

  const pct = restTimer.totalSec > 0
    ? Math.max(0, Math.min(100, (restTimer.remainingSec / restTimer.totalSec) * 100))
    : 0;

  host.innerHTML = `
    <div class="rest-timer-bar" role="status" aria-live="polite" aria-label="组间休息计时">
      <div class="rest-timer-top">
        <div class="rest-timer-readout">
          <span class="rest-timer-clock" data-rest-clock>${formatClock(restTimer.remainingSec)}</span>
          <span style="font-size:var(--text-xs);opacity:0.76;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:140px;">
            ${restTimer.label ? `组间休 · ${escapeHTML(restTimer.label)}` : '组间休息倒计时'}
          </span>
        </div>
        <div class="rest-timer-controls">
          <button type="button" class="rest-timer-btn" data-rest-adjust="-15">-15s</button>
          <button type="button" class="rest-timer-btn" data-rest-adjust="15">+15s</button>
          <button type="button" class="rest-timer-btn" data-rest-skip style="background:var(--accent);color:#fff;">跳过</button>
        </div>
      </div>

      <div class="row-between" style="gap:8px;">
        <div class="row row--sm" style="gap:5px;">
          ${[60, 90, 120].map((sec) => `
            <button type="button"
              class="rest-timer-btn"
              data-rest-preset="${sec}"
              style="height:24px;padding:0 8px;font-size:11px;${restTimer.totalSec === sec ? 'outline:1px solid var(--accent);' : 'opacity:0.78;'}">
              ${sec}s
            </button>
          `).join('')}
        </div>
        <span class="mono" style="font-size:11px;opacity:0.6;" data-rest-total>目标 ${restTimer.totalSec}s</span>
      </div>

      <div class="rest-timer-track">
        <div class="rest-timer-fill" data-rest-fill style="width:${pct.toFixed(1)}%;"></div>
      </div>
    </div>
  `;

  host.querySelectorAll('[data-rest-adjust]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const delta = Number(btn.getAttribute('data-rest-adjust')) || 0;
      adjustRestTimer(delta);
    });
  });

  host.querySelectorAll('[data-rest-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sec = Number(btn.getAttribute('data-rest-preset')) || 90;
      startRestTimer(sec, restTimer.label);
    });
  });

  host.querySelector('[data-rest-skip]')?.addEventListener('click', () => {
    cancelRestTimer();
  });
}

function updateRestTimerDOM() {
  if (!activeOverlayContainer) return;
  const clockEl = activeOverlayContainer.querySelector('[data-rest-clock]');
  const fillEl = activeOverlayContainer.querySelector('[data-rest-fill]');
  if (!clockEl || !fillEl) {
    renderRestTimerHost(activeOverlayContainer);
    return;
  }
  clockEl.textContent = formatClock(restTimer.remainingSec);
  const pct = restTimer.totalSec > 0
    ? Math.max(0, Math.min(100, (restTimer.remainingSec / restTimer.totalSec) * 100))
    : 0;
  fillEl.style.width = `${pct.toFixed(1)}%`;
}

function startRestTimer(seconds = 90, label = '') {
  const sec = Math.max(5, Math.round(Number(seconds) || 90));
  stopRestTimerInterval();
  restTimer.active = true;
  restTimer.totalSec = sec;
  restTimer.remainingSec = sec;
  restTimer.endAtMs = Date.now() + sec * 1000;
  restTimer.label = label || '';

  renderRestTimerHost(activeOverlayContainer);

  restTimer.intervalId = setInterval(() => {
    const leftMs = restTimer.endAtMs - Date.now();
    if (leftMs <= 0) {
      stopRestTimerInterval();
      restTimer.active = false;
      restTimer.remainingSec = 0;
      renderRestTimerHost(activeOverlayContainer);
      playTimerDone();
      activeCtxRef?.showToast?.('休息结束，准备好下一组', 'success');
      return;
    }
    const nextSec = Math.ceil(leftMs / 1000);
    if (nextSec !== restTimer.remainingSec) {
      restTimer.remainingSec = nextSec;
    }
    updateRestTimerDOM();
  }, 250);
}

function adjustRestTimer(deltaSec) {
  if (!restTimer.active) return;
  const nextRemaining = Math.max(5, restTimer.remainingSec + deltaSec);
  restTimer.remainingSec = nextRemaining;
  if (nextRemaining > restTimer.totalSec) {
    restTimer.totalSec = nextRemaining;
  }
  restTimer.endAtMs = Date.now() + nextRemaining * 1000;
  renderRestTimerHost(activeOverlayContainer);
}

function cancelRestTimer() {
  stopRestTimerInterval();
  restTimer.active = false;
  restTimer.remainingSec = 0;
  renderRestTimerHost(activeOverlayContainer);
}

/**
 * Clears all active workout elapsed and rest intervals cleanly.
 */
export function cleanupWorkoutTimers() {
  stopElapsedTimer();
  stopRestTimerInterval();
  restTimer.active = false;
  restTimer.remainingSec = 0;
}

// ── Exercise Picker Modal ───────────────────────────────────────────────────

function openExercisePickerModal(container, ctx) {
  let searchQuery = '';
  let selectedMuscle = 'all';

  const renderListHTML = () => {
    const q = searchQuery.trim().toLowerCase();
    const matches = EXERCISES.filter((ex) => {
      if (selectedMuscle !== 'all' && ex.muscle !== selectedMuscle) return false;
      if (!q) return true;
      const mLabel = MUSCLE_GROUP_MAP[ex.muscle]?.label || '';
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.enName.toLowerCase().includes(q) ||
        mLabel.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q)
      );
    });

    if (matches.length === 0) {
      return `
        <div class="empty-state" style="padding:32px 16px;">
          <div class="empty-state-icon">${icon('search', 20)}</div>
          <div style="font-size:var(--text-sm);">未找到匹配动作，试试切换肌群或关键词</div>
        </div>
      `;
    }

    return matches.map((ex) => {
      const mLabel = MUSCLE_GROUP_MAP[ex.muscle]?.label || ex.muscle;
      return `
        <div class="row-between" style="padding:11px 12px;border-radius:var(--radius-md);border:1px solid var(--border-hairline);background:var(--bg-elevated);">
          <div style="min-width:0;">
            <div style="font-size:var(--text-sm);font-weight:600;color:var(--ink-primary);">
              ${escapeHTML(ex.name)}
            </div>
            <div class="row-wrap" style="margin-top:4px;gap:5px;">
              <span class="tag tag--vermilion">${escapeHTML(mLabel)}</span>
              <span class="tag tag--neutral">${escapeHTML(ex.equipment)}</span>
              <span class="section-meta" style="font-size:11px;">${escapeHTML(ex.enName)}</span>
            </div>
          </div>
          <button type="button" class="btn btn--secondary btn--sm" data-pick-exercise="${escapeHTML(ex.id)}">
            ${icon('plus', 14)}
            <span>添加</span>
          </button>
        </div>
      `;
    }).join('');
  };

  const bodyHTML = `
    <div class="stack">
      <div class="input-wrap">
        ${icon('search', 16)}
        <input type="search"
          class="input"
          placeholder="搜索动作名、英文名、肌群或器械…"
          data-picker-search
          autocomplete="off" />
      </div>

      <div class="chip-rail" style="display:flex;gap:6px;overflow-x:auto;padding-bottom:4px;" data-picker-muscles>
        <button type="button" class="pill is-active" data-picker-muscle="all">全部 (${EXERCISES.length})</button>
        ${MUSCLE_GROUPS.map((m) => `
          <button type="button" class="pill" data-picker-muscle="${m.id}">${escapeHTML(m.label)}</button>
        `).join('')}
      </div>

      <div class="stack stack--sm" style="max-height:46vh;overflow-y:auto;padding-right:2px;" data-picker-list>
        ${renderListHTML()}
      </div>
    </div>
  `;

  ctx?.openModal?.({
    title: '添加训练动作',
    subtitle: '点击即可加入当前训练，自动带入上次历史数据',
    bodyHTML,
    footerHTML: `<button type="button" class="btn btn--ghost" data-picker-close>关闭</button>`,
    size: 'wide',
    onBind(modalEl) {
      const root = modalEl || document;
      const searchEl = root.querySelector('[data-picker-search]');
      const listEl = root.querySelector('[data-picker-list]');
      const muscleBtns = root.querySelectorAll('[data-picker-muscle]');
      const closeBtn = root.querySelector('[data-picker-close]');

      const bindAddButtons = () => {
        listEl?.querySelectorAll('[data-pick-exercise]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const exId = btn.getAttribute('data-pick-exercise');
            const added = addExerciseToActive(exId);
            if (added) {
              playCheckTick();
              ctx?.closeModal?.();
              renderWorkoutOverlay(container, ctx, { force: true });
              const scroller = getScrollHost(container);
              if (scroller) {
                requestAnimationFrame(() => {
                  scroller.scrollTo({ top: scroller.scrollHeight, behavior: 'smooth' });
                });
              }
              ctx?.showToast?.(`已添加「${added.name}」`, 'success');
            }
          });
        });
      };

      const refreshList = () => {
        if (listEl) {
          listEl.innerHTML = renderListHTML();
          bindAddButtons();
        }
      };

      searchEl?.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        refreshList();
      });

      muscleBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedMuscle = btn.getAttribute('data-picker-muscle') || 'all';
          muscleBtns.forEach((b) => {
            b.classList.toggle('is-active', b.getAttribute('data-picker-muscle') === selectedMuscle);
          });
          refreshList();
        });
      });

      closeBtn?.addEventListener('click', () => ctx?.closeModal?.());
      bindAddButtons();
      setTimeout(() => searchEl?.focus(), 60);
    },
  });
}

// ── Cancel & Finish Modals ──────────────────────────────────────────────────

function openCancelConfirmModal(ctx) {
  ctx?.openModal?.({
    title: '放弃本次训练？',
    subtitle: '放弃后当前未保存的组次记录将被清空，不会影响你的历史档案。',
    bodyHTML: `
      <div class="card--subtle" style="font-size:var(--text-sm);color:var(--ink-secondary);line-height:1.55;">
        如果只是暂时离开查看其他页面，可以直接点击左上角收起按钮，训练计时会在后台安全保留。
      </div>
    `,
    footerHTML: `
      <button type="button" class="btn btn--secondary" data-cancel-keep>继续训练</button>
      <button type="button" class="btn btn--danger" data-cancel-confirm>确认放弃</button>
    `,
    onBind(modalEl) {
      const root = modalEl || document;
      root.querySelector('[data-cancel-keep]')?.addEventListener('click', () => {
        ctx?.closeModal?.();
      });
      root.querySelector('[data-cancel-confirm]')?.addEventListener('click', () => {
        cleanupWorkoutTimers();
        cancelActiveWorkout();
        ctx?.closeModal?.();
        ctx?.closeWorkoutOverlay?.();
        ctx?.showToast?.('已放弃本次训练');
        ctx?.refresh?.();
      });
    },
  });
}

function openFinishCelebrationModal(summary, ctx) {
  const prs = summary.prs || [];
  const badges = summary.newlyUnlocked || [];

  const bodyHTML = `
    <div class="stack">
      <div class="card--subtle" style="text-align:center;padding:20px 16px;">
        <div class="eyebrow" style="color:var(--sage);">SESSION ARCHIVED · 完训结案</div>
        <h3 class="serif" style="font-size:1.75rem;margin-top:6px;color:var(--ink-primary);">
          今天这一章，已稳稳记下
        </h3>
        <p class="text-secondary" style="font-size:var(--text-xs);margin-top:6px;">
          ${escapeHTML(summary.name)} · 连续节律已达 <strong class="mono text-accent">${summary.streakAfter}</strong> 天
        </p>
      </div>

      <div class="momentum-kpis" style="padding-top:0;border-top:none;">
        <div class="card--subtle" style="text-align:center;padding:12px 8px;">
          <div class="momentum-kpi-val">${summary.durationMin}<span style="font-size:11px;font-weight:500;margin-left:2px;">分</span></div>
          <div class="momentum-kpi-label">训练时长</div>
        </div>
        <div class="card--subtle" style="text-align:center;padding:12px 8px;">
          <div class="momentum-kpi-val">${summary.totalVolumeKg > 0 ? summary.totalVolumeKg.toLocaleString('zh-CN') : '—'}<span style="font-size:11px;font-weight:500;margin-left:2px;">${summary.totalVolumeKg > 0 ? 'kg' : ''}</span></div>
          <div class="momentum-kpi-label">总容量</div>
        </div>
        <div class="card--subtle" style="text-align:center;padding:12px 8px;">
          <div class="momentum-kpi-val">${summary.totalSets}<span style="font-size:11px;font-weight:500;margin-left:2px;">组</span></div>
          <div class="momentum-kpi-label">完成组数</div>
        </div>
      </div>

      ${prs.length > 0 ? `
        <div class="stack stack--sm">
          <div class="eyebrow" style="color:var(--ochre);">PERSONAL RECORDS · 本次突破 ${prs.length} 项新纪录</div>
          ${prs.map((p) => `
            <div class="row-between" style="padding:10px 12px;border-radius:var(--radius-md);background:var(--ochre-soft);border:1px solid var(--ochre-border);">
              <div class="row row--sm">
                <span class="pr-badge">${icon('trophy', 12)} PR</span>
                <span style="font-size:var(--text-sm);font-weight:600;">${escapeHTML(p.exerciseName)}</span>
              </div>
              <span class="mono" style="font-size:var(--text-xs);font-weight:600;color:var(--ochre);">
                ${p.weight}kg × ${p.reps}（1RM ${p.est1RM}kg）
              </span>
            </div>
          `).join('')}
        </div>
      ` : ''}

      ${badges.length > 0 ? `
        <div class="stack stack--sm">
          <div class="eyebrow" style="color:var(--sage);">MILESTONE UNLOCKED · 解锁身份里程碑</div>
          ${badges.map((b) => `
            <div class="row" style="padding:10px 12px;border-radius:var(--radius-md);background:var(--sage-soft);border:1px solid var(--sage-border);">
              <span style="width:32px;height:32px;border-radius:99px;background:var(--sage);color:#fff;display:grid;place-items:center;flex-shrink:0;">
                ${icon(b.icon || 'sparkles', 16)}
              </span>
              <div>
                <div style="font-size:var(--text-sm);font-weight:600;color:var(--ink-primary);">${escapeHTML(b.title)}</div>
                <div style="font-size:var(--text-xs);color:var(--ink-secondary);">${escapeHTML(b.subtitle)}</div>
              </div>
            </div>
          `).join('')}
        </div>
      ` : ''}
    </div>
  `;

  ctx?.openModal?.({
    title: '训练完成',
    subtitle: '以节奏代替意志力',
    bodyHTML,
    footerHTML: `
      <button type="button" class="btn btn--secondary" data-done-home>返回今日</button>
      <button type="button" class="btn btn--primary" data-done-share>
        ${icon('share', 16)}
        <span>生成 2026 战报卡片</span>
      </button>
    `,
    onBind(modalEl) {
      const root = modalEl || document;
      root.querySelector('[data-done-home]')?.addEventListener('click', () => {
        ctx?.closeModal?.();
        ctx?.closeWorkoutOverlay?.();
        ctx?.navigate?.('today');
      });
      root.querySelector('[data-done-share]')?.addEventListener('click', () => {
        ctx?.closeWorkoutOverlay?.();
        ctx?.navigate?.('today');
        ctx?.openShareCard?.(summary);
      });
    },
  });
}

function openFinishWorkoutModal(ctx) {
  const active = getActiveWorkout();
  if (!active) return;

  const metrics = computeSessionMetrics(active);
  const elapsedMin = Math.max(1, Math.round(getElapsedSeconds(active.startedAt) / 60));

  // Gentle compassionate handling when 0 sets were checked off
  if (metrics.completedSets === 0) {
    ctx?.openModal?.({
      title: '尚未勾选完成组次',
      subtitle: '你还没有点击任何一组的完成按钮（✓）。',
      bodyHTML: `
        <div class="card--subtle" style="font-size:var(--text-sm);color:var(--ink-secondary);line-height:1.6;">
          如果你已经完成了一些热身或轻微活动，可以一键转为「5 分钟微启动打卡」点亮今日节律；或继续回到训练界面勾选组次。
        </div>
      `,
      footerHTML: `
        <button type="button" class="btn btn--danger btn--sm" data-zero-discard>放弃</button>
        <button type="button" class="btn btn--secondary btn--sm" data-zero-quick>转为 5 分钟微启动</button>
        <button type="button" class="btn btn--primary btn--sm" data-zero-back>继续训练</button>
      `,
      onBind(modalEl) {
        const root = modalEl || document;
        root.querySelector('[data-zero-back]')?.addEventListener('click', () => ctx?.closeModal?.());
        root.querySelector('[data-zero-discard]')?.addEventListener('click', () => {
          cleanupWorkoutTimers();
          cancelActiveWorkout();
          ctx?.closeModal?.();
          ctx?.closeWorkoutOverlay?.();
          ctx?.showToast?.('已放弃本次训练');
          ctx?.refresh?.();
        });
        root.querySelector('[data-zero-quick]')?.addEventListener('click', () => {
          cleanupWorkoutTimers();
          cancelActiveWorkout();
          checkInToday({
            type: 'quick',
            mood: 'calm',
            energy: 3,
            note: `完成「${active.name}」轻量启动`,
          });
          playCheckTick();
          ctx?.closeModal?.();
          ctx?.closeWorkoutOverlay?.();
          ctx?.showToast?.('已转为 5 分钟微启动打卡，今日节律已点亮', 'success');
          ctx?.navigate?.('today');
        });
      },
    });
    return;
  }

  let selectedRpe = 8;
  let selectedMood = 'energized';

  const bodyHTML = `
    <div class="stack">
      <div class="momentum-kpis" style="padding-top:0;border-top:none;">
        <div class="card--subtle" style="text-align:center;padding:12px 8px;">
          <div class="momentum-kpi-val">${elapsedMin}<span style="font-size:11px;font-weight:500;margin-left:2px;">分</span></div>
          <div class="momentum-kpi-label">本次时长</div>
        </div>
        <div class="card--subtle" style="text-align:center;padding:12px 8px;">
          <div class="momentum-kpi-val">${metrics.volumeKg > 0 ? metrics.volumeKg.toLocaleString('zh-CN') : '—'}<span style="font-size:11px;font-weight:500;margin-left:2px;">${metrics.volumeKg > 0 ? 'kg' : ''}</span></div>
          <div class="momentum-kpi-label">总容量</div>
        </div>
        <div class="card--subtle" style="text-align:center;padding:12px 8px;">
          <div class="momentum-kpi-val">${metrics.completedSets}<span style="font-size:11px;font-weight:500;margin-left:2px;">组</span></div>
          <div class="momentum-kpi-label">完成组数${metrics.prCount > 0 ? ` · ${metrics.prCount} PR` : ''}</div>
        </div>
      </div>

      <div class="field-group">
        <span class="field-label">主观体感强度（RPE 6–10）</span>
        <div class="rpe-selector" role="radiogroup" aria-label="本次训练 RPE 体感评分">
          ${RPE_OPTIONS.map((opt) => `
            <button type="button"
              class="rpe-option${opt.rpe === selectedRpe ? ' is-selected' : ''}"
              data-rpe="${opt.rpe}"
              data-rpe-mood="${opt.mood}"
              role="radio"
              aria-checked="${opt.rpe === selectedRpe ? 'true' : 'false'}">
              <span class="rpe-option-num">${opt.rpe}</span>
              <span class="rpe-option-label">${opt.label}</span>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="field-group">
        <label class="field-label" for="kinetic-finish-note">训练复盘随记（可选）</label>
        <textarea id="kinetic-finish-note"
          class="textarea"
          maxlength="240"
          placeholder="记下今天的小突破、顺手的配重或身体反馈…"
          data-finish-note></textarea>
      </div>
    </div>
  `;

  ctx?.openModal?.({
    title: '完成本次训练',
    subtitle: `${active.name} · 确认体感并存档至训练记录`,
    bodyHTML,
    footerHTML: `
      <button type="button" class="btn btn--ghost" data-finish-back>返回继续</button>
      <button type="button" class="btn btn--primary" data-finish-save>
        ${icon('check', 16)}
        <span>确认保存训练</span>
      </button>
    `,
    onBind(modalEl) {
      const root = modalEl || document;
      const rpeBtns = root.querySelectorAll('[data-rpe]');
      const noteEl = root.querySelector('[data-finish-note]');

      rpeBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedRpe = Number(btn.getAttribute('data-rpe')) || 8;
          selectedMood = btn.getAttribute('data-rpe-mood') || 'energized';
          rpeBtns.forEach((b) => {
            const isSel = Number(b.getAttribute('data-rpe')) === selectedRpe;
            b.classList.toggle('is-selected', isSel);
            b.setAttribute('aria-checked', isSel ? 'true' : 'false');
          });
        });
      });

      root.querySelector('[data-finish-back]')?.addEventListener('click', () => {
        ctx?.closeModal?.();
      });

      root.querySelector('[data-finish-save]')?.addEventListener('click', () => {
        const note = noteEl ? noteEl.value.trim() : '';
        const summary = finishActiveWorkout({
          rpe: selectedRpe,
          mood: selectedMood,
          note,
          durationMin: elapsedMin,
        });
        cleanupWorkoutTimers();

        if (!summary) {
          ctx?.closeModal?.();
          ctx?.closeWorkoutOverlay?.();
          return;
        }

        if ((summary.prs && summary.prs.length > 0) || (summary.newlyUnlocked && summary.newlyUnlocked.length > 0)) {
          playPRFanfare();
        } else {
          playCheckTick();
        }

        ctx?.refresh?.();
        openFinishCelebrationModal(summary, ctx);
      });
    },
  });
}

// ── View 1: Workout Launcher (训练启动台) ───────────────────────────────────

/**
 * Renders the Workout Launcher view when user opens the 训练 tab without active overlay.
 * @param {HTMLElement} container
 * @param {object} ctx
 */
export function renderWorkoutLauncherView(container, ctx) {
  if (!container) return;

  const state = getState();
  const recoveryMap = getMuscleRecoveryMap();
  const recommended = getRecommendedTemplate();

  const recMuscles = getTemplateMuscles(recommended);
  const recAvgPct = recMuscles.length > 0
    ? Math.round(recMuscles.reduce((a, id) => a + (recoveryMap[id]?.recoveryPct ?? 100), 0) / recMuscles.length)
    : 100;

  container.innerHTML = `
    <div class="view-root">
      <header class="view-header">
        <div class="view-header-copy">
          <div class="eyebrow">TRAINING STUDIO · 训练工作台</div>
          <h1 class="view-title">随时开启<span class="serif">训练</span></h1>
          <p class="view-subtitle">选择一套顺手的分化模板，或直接进入空白画布自由记录每一组。</p>
        </div>
        <div class="view-header-actions">
          <button type="button" class="btn btn--primary" data-launch-freestyle>
            ${icon('plus', 16)}
            <span>开始自由训练</span>
          </button>
        </div>
      </header>

      <!-- Quick Start Studio Cards -->
      <section class="view-section">
        <div class="template-grid">
          <article class="card card--interactive" data-launch-freestyle style="display:flex;flex-direction:column;justify-content:space-between;gap:16px;">
            <div>
              <div class="row-between">
                <span class="tag tag--neutral">${icon('bolt', 12)} 零预设画布</span>
                <span class="section-meta">随时增减动作</span>
              </div>
              <h2 style="font-size:var(--text-lg);font-weight:600;margin-top:10px;">自由训练</h2>
              <p class="text-secondary" style="font-size:var(--text-sm);margin-top:4px;line-height:1.5;">
                不设固定模板，从空白训练台开始，按当天灵感自由挑选动作并记录重量、次数与 PR。
              </p>
            </div>
            <div class="row-between" style="padding-top:12px;border-top:1px solid var(--border-subtle);">
              <span class="section-meta">自动计时 · 自动组间休</span>
              <span class="btn btn--secondary btn--sm">
                ${icon('play', 14)}
                <span>立即开启</span>
              </span>
            </div>
          </article>

          ${recommended ? `
            <article class="card card--interactive" data-launch-template="${escapeHTML(recommended.id)}" style="display:flex;flex-direction:column;justify-content:space-between;gap:16px;border-color:var(--accent-border);">
              <div>
                <div class="row-between">
                  <span class="tag tag--sage">${icon('sparkles', 12)} 智能推荐 · 就绪 ${recAvgPct}%</span>
                  <span class="section-meta mono">约 ${recommended.estimatedMin} 分钟</span>
                </div>
                <h2 style="font-size:var(--text-lg);font-weight:600;margin-top:10px;">${escapeHTML(recommended.name)}</h2>
                <p class="text-secondary" style="font-size:var(--text-sm);margin-top:4px;line-height:1.5;">
                  ${escapeHTML(recommended.subtitle || '根据你近 72 小时肌群负荷匹配的最佳分化计划。')}
                </p>
              </div>
              <div class="row-between" style="padding-top:12px;border-top:1px solid var(--border-subtle);">
                <div class="row-wrap" style="gap:5px;">
                  ${recMuscles.slice(0, 3).map((mId) => `<span class="tag tag--neutral">${escapeHTML(MUSCLE_GROUP_MAP[mId]?.label || mId)}</span>`).join('')}
                </div>
                <span class="btn btn--primary btn--sm">
                  ${icon('play', 14)}
                  <span>开始推荐</span>
                </span>
              </div>
            </article>
          ` : ''}
        </div>
      </section>

      <!-- All Templates Library -->
      <section class="view-section">
        <div class="section-header">
          <h2 class="section-title">全部训练计划</h2>
          <span class="section-meta">共 ${state.templates.length} 套模板</span>
        </div>

        <div class="template-grid">
          ${state.templates.map((tpl) => {
            const accent = tpl.accent || 'vermilion';
            const tagCls = accent === 'sage' ? 'tag--sage' : accent === 'ochre' ? 'tag--ochre' : 'tag--vermilion';
            const muscles = getTemplateMuscles(tpl);
            const previewNames = (tpl.exercises || [])
              .slice(0, 4)
              .map((item) => EXERCISE_MAP[item.exerciseId]?.name)
              .filter(Boolean);
            const extraCount = Math.max(0, (tpl.exercises || []).length - previewNames.length);

            return `
              <article class="template-card" data-accent="${escapeHTML(accent)}">
                <div class="stack stack--sm">
                  <div class="row-between" style="align-items:flex-start;">
                    <div class="template-card-accent"></div>
                    <div class="row row--sm">
                      ${tpl.isCustom ? '<span class="tag tag--neutral">自定义</span>' : ''}
                      <span class="tag ${tagCls}">${escapeHTML(tpl.focus || '综合')}</span>
                    </div>
                  </div>
                  <div>
                    <h3 class="template-card-title">${escapeHTML(tpl.name)}</h3>
                    <p class="template-card-sub">${escapeHTML(tpl.subtitle || '')}</p>
                  </div>
                  <div class="row-wrap" style="gap:5px;">
                    ${muscles.slice(0, 4).map((mId) => `<span class="tag tag--neutral">${escapeHTML(MUSCLE_GROUP_MAP[mId]?.label || mId)}</span>`).join('')}
                  </div>
                  ${previewNames.length > 0 ? `
                    <div style="font-size:var(--text-xs);color:var(--ink-tertiary);line-height:1.55;padding-top:4px;">
                      ${previewNames.map((n) => escapeHTML(n)).join(' · ')}${extraCount > 0 ? ` 等 ${tpl.exercises.length} 个动作` : ''}
                    </div>
                  ` : ''}
                </div>
                <div class="template-card-meta">
                  <span class="mono">${tpl.estimatedMin || 30} 分钟 · ${(tpl.exercises || []).length} 个动作</span>
                  <button type="button" class="btn btn--primary btn--sm" data-launch-template="${escapeHTML(tpl.id)}">
                    ${icon('play', 14)}
                    <span>开始训练</span>
                  </button>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      </section>
    </div>
  `;

  container.querySelectorAll('[data-launch-freestyle]').forEach((el) => {
    el.addEventListener('click', () => {
      ctx?.startWorkout?.(null);
    });
  });

  container.querySelectorAll('[data-launch-template]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const tplId = el.getAttribute('data-launch-template');
      ctx?.startWorkout?.(tplId || null);
    });
  });

  container.querySelector('[data-launch-resume]')?.addEventListener('click', () => {
    ctx?.openWorkoutOverlay?.();
  });
}

// ── View 2: Distraction-Free Active Workout Overlay ─────────────────────────

/**
 * Renders the full distraction-free active workout overlay.
 * Preserves input focus and scroll position cleanly.
 * @param {HTMLElement} container
 * @param {object} ctx
 * @param {object} [options]
 */
export function renderWorkoutOverlay(container, ctx, options = {}) {
  if (!container) return;

  activeOverlayContainer = container;
  activeCtxRef = ctx;

  const active = getActiveWorkout();
  if (!active) {
    cleanupWorkoutTimers();
    container.innerHTML = '';
    return;
  }

  // Guard: if a numeric set input inside this overlay currently has focus and
  // no structural change happened, only sync live stats without clobbering DOM.
  const nextSig = getStructuralSignature(active);
  const focusedEl = document.activeElement;
  const isEditingInput = Boolean(
    focusedEl &&
    container.contains(focusedEl) &&
    focusedEl.classList?.contains('set-input')
  );

  if (!options.force && isEditingInput && container.dataset.workoutSig === nextSig) {
    syncLiveStatsDOM(container, active);
    return;
  }

  const prevScrollTop = getScrollHost(container)?.scrollTop || 0;
  const state = getState();
  const soundEnabled = state.settings?.soundEnabled !== false;
  const metrics = computeSessionMetrics(active);
  const isSelfOverlay = container.classList.contains('workout-overlay');

  const exercisesHTML = active.exercises.length === 0
    ? `
      <div class="card empty-state">
        <div class="empty-state-icon">${icon('dumbbell', 22)}</div>
        <div style="font-size:var(--text-base);font-weight:600;color:var(--ink-primary);">自由训练画布已就绪</div>
        <div style="font-size:var(--text-xs);color:var(--ink-secondary);max-width:300px;">
          点击下方「添加动作」挑选你的第一个训练动作，系统会自动带入历史参考数据。
        </div>
      </div>
    `
    : active.exercises.map((ex, exIdx) => {
      const mLabel = MUSCLE_GROUP_MAP[ex.muscle]?.label || ex.muscle;
      const hasExercisePR = ex.sets.some((s) => s.completed && s.isPR);
      const isCueOpen = expandedCueIds.has(ex.exerciseId);
      const isTimed = ex.type === 'timed';
      const isCardio = ex.type === 'cardio';
      const weightColLabel = isCardio ? '强度' : 'kg';
      const repsColLabel = isTimed ? '秒' : isCardio ? '分' : '次';

      const rowsHTML = ex.sets.map((set, setIdx) => {
        const ghost = ex.prevSets?.[setIdx] || ex.prevSets?.[ex.prevSets.length - 1] || null;
        let ghostLabel = '—';
        if (ghost) {
          if (ghost.weight > 0) {
            ghostLabel = `${ghost.weight}×${ghost.reps}`;
          } else {
            ghostLabel = `${ghost.reps}${repsColLabel}`;
          }
        }

        const weightVal = set.weight === 0 && (isTimed || isCardio) ? '' : set.weight;
        const canRemoveSet = ex.sets.length > 1;

        return `
          <div class="set-row${set.completed ? ' set-row--done' : ''}" data-ex-idx="${exIdx}" data-set-idx="${setIdx}">
            <span class="set-index">${setIdx + 1}<span data-record-badge class="set-record" title="新个人纪录" ${set.isPR ? '' : 'hidden'}>PR</span></span>

            <div class="set-prev" style="display:flex;align-items:center;justify-content:space-between;gap:2px;">
              <div style="display:flex;align-items:center;gap:5px;min-width:0;overflow:hidden;">
                ${ghost ? `
                  <button type="button"
                    class="mono"
                    data-action="fill-ghost"
                    data-ex-idx="${exIdx}"
                    data-set-idx="${setIdx}"
                    title="点击一键填入上次数据（${escapeHTML(ghostLabel)}）"
                    style="font-size:var(--text-xs);color:var(--ink-tertiary);padding:2px;border-radius:6px;background:var(--bg-subtle);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                    ${escapeHTML(ghostLabel)}
                  </button>
                ` : `<span class="mono" style="color:var(--ink-tertiary);padding-left:4px;">—</span>`}
              </div>
              ${canRemoveSet ? `
                <button type="button"
                  data-action="remove-set"
                  data-ex-idx="${exIdx}"
                  data-set-idx="${setIdx}"
                  title="移除此组"
                  aria-label="移除第 ${setIdx + 1} 组"
                  style="width:22px;height:22px;border-radius:6px;display:grid;place-items:center;color:var(--ink-tertiary);flex-shrink:0;">
                  ${icon('x', 12)}
                </button>
              ` : ''}
            </div>

            <input type="number"
              class="set-input"
              inputmode="decimal"
              min="0"
              step="0.5"
              value="${weightVal}"
              placeholder="0"
              aria-label="第 ${setIdx + 1} 组${weightColLabel}"
              data-field="weight"
              data-ex-idx="${exIdx}"
              data-set-idx="${setIdx}" />

            <input type="number"
              class="set-input"
              inputmode="numeric"
              min="0"
              step="1"
              value="${set.reps}"
              placeholder="0"
              aria-label="第 ${setIdx + 1} 组${repsColLabel}"
              data-field="reps"
              data-ex-idx="${exIdx}"
              data-set-idx="${setIdx}" />

            <button type="button"
              class="set-check-btn${set.completed ? ' is-done' : ''}"
              data-action="toggle-set"
              data-ex-idx="${exIdx}"
              data-set-idx="${setIdx}"
              aria-label="${set.completed ? '取消完成' : '标记完成'}第 ${setIdx + 1} 组"
              aria-pressed="${set.completed ? 'true' : 'false'}">
              ${icon('check', 17, { strokeWidth: 2.2 })}
            </button>
          </div>
        `;
      }).join('');

      return `
        <article class="exercise-block" data-exercise-block="${exIdx}">
          <div class="exercise-block-header">
            <div style="min-width:0;">
              <div class="exercise-block-title">
                <span>${escapeHTML(ex.name)}</span>
                <span class="tag tag--vermilion">${escapeHTML(mLabel)}</span>
                <span class="tag tag--neutral">${escapeHTML(ex.equipment || '')}</span>
                <span data-record-badge class="pr-badge" ${hasExercisePR ? '' : 'hidden'}>${icon('trophy', 11)} 本次 PR</span>
              </div>
              ${ex.prevSummary ? `
                <div class="section-meta mono" style="margin-top:4px;">上次最佳 · ${escapeHTML(ex.prevSummary)}</div>
              ` : ''}
            </div>

            <div class="row row--sm" style="flex-shrink:0;">
              ${ex.cue ? `
                <button type="button"
                  class="btn btn--ghost btn--sm"
                  data-action="toggle-cue"
                  data-ex-id="${escapeHTML(ex.exerciseId)}"
                  aria-expanded="${isCueOpen ? 'true' : 'false'}">
                  <span>要点</span>
                </button>
              ` : ''}
              <button type="button"
                class="btn btn--ghost btn--icon btn--sm"
                data-action="remove-exercise"
                data-ex-idx="${exIdx}"
                title="移除此动作"
                aria-label="移除 ${escapeHTML(ex.name)}">
                ${icon('trash', 15)}
              </button>
            </div>
          </div>

          ${ex.cue ? `
            <div class="exercise-cue card--subtle"
              data-cue-box="${escapeHTML(ex.exerciseId)}"
              style="display:${isCueOpen ? 'block' : 'none'};margin-top:0;padding:10px 12px;">
              ${escapeHTML(ex.cue)}
            </div>
          ` : ''}

          <div class="sets-list">
            <div class="sets-head">
              <span>组</span>
              <span>上次</span>
              <span>${weightColLabel}</span>
              <span>${repsColLabel}</span>
              <span>完成</span>
            </div>
            ${rowsHTML}
          </div>

          <div class="row-between" style="padding-top:4px;">
            <button type="button" class="btn btn--secondary btn--sm" data-action="add-set" data-ex-idx="${exIdx}">
              ${icon('plus', 14)}
              <span>添加一组</span>
            </button>
            <button type="button"
              class="btn btn--ghost btn--sm mono"
              data-action="manual-rest"
              data-rest-sec="${ex.restSec || 90}"
              data-ex-name="${escapeHTML(ex.name)}"
              title="立即开启组间休息倒计时">
              ${icon('timer', 14)}
              <span>${ex.restSec === 0 ? '手动计时 90s' : `组间休 ${ex.restSec ?? 90}s`}</span>
            </button>
          </div>
        </article>
      `;
    }).join('');

  const innerMarkup = `
    <header class="workout-topbar">
      <div class="row" style="min-width:0;flex:1;">
        <button type="button"
          class="btn btn--ghost btn--icon"
          data-action="minimize-workout"
          title="收起并返回应用（训练在后台继续）"
          aria-label="最小化训练界面">
          ${icon('chevronDown', 20)}
        </button>
        <div class="workout-topbar-meta">
          <div class="workout-topbar-title">${escapeHTML(active.name)}</div>
          <div class="workout-topbar-stats">
            <span class="workout-timer" data-elapsed-clock>${formatClock(getElapsedSeconds(active.startedAt))}</span>
            <span class="hide-xs" data-topbar-sets>已完 ${metrics.completedSets}/${metrics.totalSets} 组</span>
            <span class="hide-xs" data-topbar-volume>${metrics.volumeKg.toLocaleString('zh-CN')} kg</span>
          </div>
        </div>
      </div>

      <div class="row row--sm" style="flex-shrink:0;">
        <button type="button"
          class="btn btn--ghost btn--icon btn--sm"
          data-action="toggle-sound"
          title="${soundEnabled ? '提示音已开启（点击静音）' : '提示音已静音（点击开启）'}"
          aria-label="切换训练提示音">
          ${icon(soundEnabled ? 'volume' : 'volumeOff', 16)}
        </button>
        <button type="button" class="btn btn--ghost btn--sm" data-action="cancel-workout">
          取消
        </button>
        <button type="button" class="btn btn--primary btn--sm" data-action="finish-workout">
          ${icon('check', 15)}
          <span>完成训练</span>
        </button>
      </div>
    </header>

    <main class="workout-body">
      <!-- Live Session Stats Ribbon -->
      <section class="card" style="padding:14px 18px;" aria-label="本次训练实时数据">
        <div class="momentum-kpis" style="padding-top:0;border-top:none;">
          <div class="momentum-kpi">
            <span class="momentum-kpi-val" data-stat="sets">${metrics.completedSets}/${metrics.totalSets}</span>
            <span class="momentum-kpi-label">已完成组数</span>
          </div>
          <div class="momentum-kpi">
            <span class="momentum-kpi-val" data-stat="volume">${metrics.volumeKg.toLocaleString('zh-CN')} kg</span>
            <span class="momentum-kpi-label">当前总容量</span>
          </div>
          <div class="momentum-kpi">
            <span class="momentum-kpi-val${metrics.prCount > 0 ? ' text-ochre' : ''}" data-stat="prs">${metrics.prCount}</span>
            <span class="momentum-kpi-label">本次 PR 计数</span>
          </div>
        </div>
      </section>

      ${exercisesHTML}

      <button type="button" class="btn btn--secondary btn--lg btn--block" data-action="open-picker">
        ${icon('plus', 18)}
        <span>添加动作</span>
      </button>
    </main>

    <div data-rest-timer-host></div>
  `;

  container.innerHTML = isSelfOverlay
    ? innerMarkup
    : `<div class="workout-overlay">${innerMarkup}</div>`;

  container.dataset.workoutSig = nextSig;

  // Restore scroll position cleanly
  const scroller = getScrollHost(container);
  if (scroller && prevScrollTop > 0) {
    scroller.scrollTop = prevScrollTop;
  }

  // Start / resume elapsed clock & re-mount rest timer if running
  startElapsedTimer(container);
  if (restTimer.active) {
    renderRestTimerHost(container);
  }

  // ── Event Bindings ────────────────────────────────────────────────────────

  // Minimize overlay (keeps active workout & elapsed timestamp intact)
  container.querySelector('[data-action="minimize-workout"]')?.addEventListener('click', () => {
    stopElapsedTimer();
    ctx?.closeWorkoutOverlay?.();
  });

  // Toggle sound feedback quietly
  container.querySelector('[data-action="toggle-sound"]')?.addEventListener('click', () => {
    const next = !(getState().settings?.soundEnabled !== false);
    updateSettings({ soundEnabled: next });
    ctx?.showToast?.(next ? '训练提示音已开启' : '训练提示音已静音');
    renderWorkoutOverlay(container, ctx, { force: true });
  });

  // Cancel workout with confirm modal
  container.querySelector('[data-action="cancel-workout"]')?.addEventListener('click', () => {
    openCancelConfirmModal(ctx);
  });

  // Finish workout modal
  container.querySelector('[data-action="finish-workout"]')?.addEventListener('click', () => {
    openFinishWorkoutModal(ctx);
  });

  // Open exercise picker
  container.querySelector('[data-action="open-picker"]')?.addEventListener('click', () => {
    openExercisePickerModal(container, ctx);
  });

  // Toggle coaching cue in-place (zero re-render)
  container.querySelectorAll('[data-action="toggle-cue"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const exId = btn.getAttribute('data-ex-id');
      if (!exId) return;
      const isOpen = expandedCueIds.has(exId);
      if (isOpen) expandedCueIds.delete(exId);
      else expandedCueIds.add(exId);

      btn.setAttribute('aria-expanded', isOpen ? 'false' : 'true');
      const box = container.querySelector(`[data-cue-box="${CSS.escape ? CSS.escape(exId) : exId}"]`);
      if (box) box.style.display = isOpen ? 'none' : 'block';
    });
  });

  // Remove exercise
  container.querySelectorAll('[data-action="remove-exercise"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const exIdx = Number(btn.getAttribute('data-ex-idx'));
      const cur = getActiveWorkout();
      const exName = cur?.exercises?.[exIdx]?.name || '该动作';
      removeExerciseFromActive(exIdx);
      ctx?.showToast?.(`已移除「${exName}」`);
      renderWorkoutOverlay(container, ctx, { force: true });
    });
  });

  // Add set
  container.querySelectorAll('[data-action="add-set"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const exIdx = Number(btn.getAttribute('data-ex-idx'));
      addSet(exIdx);
      renderWorkoutOverlay(container, ctx, { force: true });
    });
  });

  // Remove specific set
  container.querySelectorAll('[data-action="remove-set"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const exIdx = Number(btn.getAttribute('data-ex-idx'));
      const setIdx = Number(btn.getAttribute('data-set-idx'));
      removeSet(exIdx, setIdx);
      renderWorkoutOverlay(container, ctx, { force: true });
    });
  });

  // Manual rest timer start from exercise footer
  container.querySelectorAll('[data-action="manual-rest"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sec = Number(btn.getAttribute('data-rest-sec')) || 90;
      const exName = btn.getAttribute('data-ex-name') || '';
      startRestTimer(sec, exName);
    });
  });

  // Tap ghost previous metric to auto-fill weight & reps in-place
  container.querySelectorAll('[data-action="fill-ghost"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const exIdx = Number(btn.getAttribute('data-ex-idx'));
      const setIdx = Number(btn.getAttribute('data-set-idx'));
      const cur = getActiveWorkout();
      const ex = cur?.exercises?.[exIdx];
      const ghost = ex?.prevSets?.[setIdx] || ex?.prevSets?.[ex.prevSets.length - 1];
      if (!ghost) return;

      updateSet(exIdx, setIdx, { weight: ghost.weight, reps: ghost.reps });

      const row = btn.closest('.set-row');
      if (row) {
        const wInput = row.querySelector('input[data-field="weight"]');
        const rInput = row.querySelector('input[data-field="reps"]');
        if (wInput) wInput.value = ghost.weight;
        if (rInput) rInput.value = ghost.reps;
      }
      syncLiveStatsDOM(container, getActiveWorkout());
      playCheckTick();
      ctx?.showToast?.(`已填入上次记录 ${ghost.weight > 0 ? `${ghost.weight}kg × ${ghost.reps}` : ghost.reps}`);
    });
  });

  // Numeric inputs: update store quietly without re-rendering DOM
  container.querySelectorAll('.set-input').forEach((input) => {
    const handleNumericChange = () => {
      const exIdx = Number(input.getAttribute('data-ex-idx'));
      const setIdx = Number(input.getAttribute('data-set-idx'));
      const field = input.getAttribute('data-field');
      const raw = input.value.trim();
      const val = raw === '' ? 0 : Math.max(0, Number(raw));
      if (!Number.isFinite(val)) return;

      updateSet(exIdx, setIdx, field === 'weight' ? { weight: val } : { reps: val });
      syncLiveStatsDOM(container, getActiveWorkout());
    };

    input.addEventListener('input', handleNumericChange);
    input.addEventListener('change', handleNumericChange);
  });

  // Tactile check-off button: toggle completion, play tick/PR fanfare, trigger rest timer
  container.querySelectorAll('[data-action="toggle-set"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const exIdx = Number(btn.getAttribute('data-ex-idx'));
      const setIdx = Number(btn.getAttribute('data-set-idx'));

      // Flush current DOM input values in that row before toggling just in case
      const row = btn.closest('.set-row');
      if (row) {
        const wVal = Number(row.querySelector('input[data-field="weight"]')?.value || 0);
        const rVal = Number(row.querySelector('input[data-field="reps"]')?.value || 0);
        if (Number.isFinite(wVal) && Number.isFinite(rVal)) {
          updateSet(exIdx, setIdx, { weight: Math.max(0, wVal), reps: Math.max(0, rVal) });
        }
      }

      const res = toggleSetComplete(exIdx, setIdx);
      const cur = getActiveWorkout();
      const ex = cur?.exercises?.[exIdx];
      const set = ex?.sets?.[setIdx];

      if (res.completed) {
        if (res.isPR && ex && set) {
          playPRFanfare();
          ctx?.showToast?.(
            `新纪录 PR · ${ex.name} ${set.weight}kg × ${set.reps}（1RM ${res.est1RM}kg）`,
            'pr'
          );
        } else {
          playCheckTick();
        }
        if (res.restSec > 0) startRestTimer(res.restSec, ex?.name || '');
        else cancelRestTimer();
      }

      renderWorkoutOverlay(container, ctx, { force: true });
    });
  });
}
