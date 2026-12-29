/**
 * KINETIC · 律动 — App Shell, Hash/State Router, Overlay, Modal & Toast Manager
 */

import * as store from './core/store.js';
import { icon, renderBrandMark } from './assets/icons.js';
import { renderTodayView } from './views/today.js';
import {
  renderWorkoutLauncherView,
  renderWorkoutOverlay,
  cleanupWorkoutTimers,
} from './views/workout.js';
import { renderInsightsView } from './views/insights.js';
import { renderLibraryView } from './views/library.js';
import { openShareCardModal } from './components/share-card.js';

const NAV_ITEMS = [
  { id: 'today', label: '今日', icon: 'calendar' },
  { id: 'workout', label: '训练', icon: 'dumbbell' },
  { id: 'insights', label: '洞察', icon: 'chart' },
  { id: 'library', label: '计划', icon: 'library' },
];

const VALID_TABS = new Set(NAV_ITEMS.map((item) => item.id));

let currentTab = 'today';
let currentTabOptions = {};
let isWorkoutOpen = false;
let isModalOpen = false;
let pendingViewRefresh = false;
let scheduledRefresh = false;
let renderVersion = 0;
let resumeTimerId = null;
let previousFocusEl = null;
let activeEscHandler = null;

// Cached shell DOM references
let rootEl = null;
let sidebarNavEl = null;
let sidebarFooterEl = null;
let mobileDockEl = null;
let resumeBarRoot = null;
let viewRoot = null;
let overlayRoot = null;
let modalRoot = null;
let toastRoot = null;

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatElapsedClock(startedAt) {
  const startMs = new Date(startedAt).getTime();
  const diffSec = Number.isFinite(startMs)
    ? Math.max(0, Math.floor((Date.now() - startMs) / 1000))
    : 0;
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
}

function getActiveWorkoutProgress(active) {
  if (!active || !Array.isArray(active.exercises)) {
    return { completedSets: 0, totalSets: 0 };
  }
  let completedSets = 0;
  let totalSets = 0;
  for (const ex of active.exercises) {
    const sets = ex.sets || [];
    totalSets += sets.length;
    for (const s of sets) {
      if (s.completed) completedSets += 1;
    }
  }
  return { completedSets, totalSets };
}

function isTypingInContainer(container) {
  if (!container) return false;
  const active = document.activeElement;
  if (!active || !container.contains(active)) return false;
  const tag = active.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    active.isContentEditable === true
  );
}

function updateBodyScrollLock() {
  if (isModalOpen || isWorkoutOpen) {
    document.body.style.overflow = 'hidden';
  } else {
    document.body.style.overflow = '';
  }
}

function applyTheme(theme) {
  let resolved = theme;
  if (resolved === 'system' || (resolved !== 'dark' && resolved !== 'light')) {
    const prefersDark =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    resolved = resolved === 'dark' ? 'dark' : resolved === 'light' ? 'light' : prefersDark ? 'dark' : 'light';
  }

  document.documentElement.setAttribute('data-theme', resolved);

  const meta = document.getElementById('theme-color-meta');
  if (meta) {
    meta.setAttribute('content', resolved === 'dark' ? '#111110' : '#F5F3EE');
  }

  renderSidebarFooter();
}

function showToast(msg, variant = 'default') {
  if (!toastRoot || !msg) return;

  const variantClassMap = {
    success: 'toast--success',
    sage: 'toast--sage',
    pr: 'toast--pr',
    accent: 'toast--accent',
    ochre: 'toast--ochre',
    danger: 'toast--accent',
    error: 'toast--accent',
  };

  const iconNameMap = {
    success: 'check',
    sage: 'check',
    pr: 'trophy',
    accent: 'sparkles',
    ochre: 'leaf',
    danger: 'x',
    error: 'x',
  };

  const toastEl = document.createElement('div');
  const modClass = variantClassMap[variant] || '';
  toastEl.className = modClass ? `toast ${modClass}` : 'toast';
  toastEl.setAttribute('role', 'status');

  const iconSpan = document.createElement('span');
  iconSpan.style.display = 'inline-flex';
  iconSpan.innerHTML = icon(iconNameMap[variant] || 'sparkles', 16);

  const textSpan = document.createElement('span');
  textSpan.textContent = String(msg);

  toastEl.appendChild(iconSpan);
  toastEl.appendChild(textSpan);

  // Keep toast stack crisp (max 3 simultaneously)
  while (toastRoot.children.length >= 3) {
    toastRoot.firstElementChild?.remove();
  }

  toastRoot.appendChild(toastEl);

  const dismiss = () => {
    if (!toastEl.isConnected) return;
    toastEl.style.transition = 'opacity 180ms ease, transform 180ms ease';
    toastEl.style.opacity = '0';
    toastEl.style.transform = 'translateY(-8px) scale(0.96)';
    window.setTimeout(() => {
      toastEl.remove();
    }, 190);
  };

  const duration = variant === 'pr' ? 4200 : 3000;
  window.setTimeout(dismiss, duration);
}

function closeModal() {
  if (!modalRoot) return;

  if (activeEscHandler) {
    document.removeEventListener('keydown', activeEscHandler);
    activeEscHandler = null;
  }

  modalRoot.innerHTML = '';
  isModalOpen = false;
  updateBodyScrollLock();

  const targetToRestore = previousFocusEl;
  previousFocusEl = null;
  if (targetToRestore && typeof targetToRestore.focus === 'function' && targetToRestore.isConnected) {
    try {
      targetToRestore.focus({ preventScroll: true });
    } catch {
      // Ignore focus restoration errors
    }
  }

  if (pendingViewRefresh && !isWorkoutOpen) {
    pendingViewRefresh = false;
    renderCurrentView({ preserveScroll: true });
  }
}

function openModal({
  title = '',
  subtitle = '',
  bodyHTML = '',
  footerHTML = '',
  size = 'default',
  onBind = null,
} = {}) {
  if (!modalRoot) return;

  // Preserve original trigger focus if replacing an already-open modal
  toastRoot.replaceChildren();
  if (!isModalOpen) {
    previousFocusEl = document.activeElement;
  }
  if (activeEscHandler) {
    document.removeEventListener('keydown', activeEscHandler);
    activeEscHandler = null;
  }

  const wideClass = size === 'wide' || size === 'lg' ? ' modal-sheet--wide' : '';
  const titleId = 'kinetic-modal-title';

  modalRoot.innerHTML = `
    <div class="modal-backdrop" data-modal-backdrop>
      <div
        class="modal-sheet${wideClass}"
        role="dialog"
        aria-modal="true"
        ${title ? `aria-labelledby="${titleId}"` : 'aria-label="弹窗"'}
        tabindex="-1"
      >
        ${
          title || subtitle
            ? `<div class="modal-header">
                <div style="min-width: 0;">
                  ${title ? `<h2 class="modal-title" id="${titleId}">${escapeHtml(title)}</h2>` : ''}
                  ${
                    subtitle
                      ? `<p class="text-secondary" style="font-size: var(--text-xs); margin-top: 3px;">${escapeHtml(subtitle)}</p>`
                      : ''
                  }
                </div>
                <button type="button" class="btn btn--ghost btn--icon btn--sm" data-modal-close aria-label="关闭弹窗">
                  ${icon('x', 18)}
                </button>
              </div>`
            : `<div style="position: absolute; top: 14px; right: 14px; z-index: 2;">
                <button type="button" class="btn btn--ghost btn--icon btn--sm" data-modal-close aria-label="关闭弹窗">
                  ${icon('x', 18)}
                </button>
              </div>`
        }
        <div class="modal-body">${bodyHTML}</div>
        ${footerHTML ? `<div class="modal-footer">${footerHTML}</div>` : ''}
      </div>
    </div>
  `;

  isModalOpen = true;
  updateBodyScrollLock();

  const backdropEl = modalRoot.querySelector('[data-modal-backdrop]');
  const sheetEl = modalRoot.querySelector('.modal-sheet');
  const bodyEl = modalRoot.querySelector('.modal-body');
  const footerEl = modalRoot.querySelector('.modal-footer');

  backdropEl?.addEventListener('click', (e) => {
    if (e.target === backdropEl) {
      closeModal();
    }
  });

  sheetEl?.addEventListener('click', (e) => {
    const closeTrigger = e.target.closest('[data-modal-close]');
    if (closeTrigger) {
      closeModal();
    }
  });

  activeEscHandler = (e) => {
    if (e.key === 'Escape' && isModalOpen) {
      e.preventDefault();
      closeModal();
    }
  };
  document.addEventListener('keydown', activeEscHandler);

  if (typeof onBind === 'function' && sheetEl) {
    try {
      onBind(sheetEl, { close: closeModal, backdropEl, bodyEl, footerEl });
    } catch (err) {
      console.error('[kinetic/modal] onBind error:', err);
    }
  }

  // Focus hygiene: if onBind didn't focus an element inside modal, focus first autofocus or modal sheet
  if (sheetEl && !sheetEl.contains(document.activeElement)) {
    const autoFocusEl = sheetEl.querySelector('[autofocus]');
    try {
      (autoFocusEl || sheetEl).focus({ preventScroll: true });
    } catch {
      // Ignore focus errors
    }
  }
}

function stopResumeBarTimer() {
  if (resumeTimerId !== null) {
    window.clearInterval(resumeTimerId);
    resumeTimerId = null;
  }
}

function renderResumeBar() {
  if (!resumeBarRoot) return;
  const active = store.getActiveWorkout();

  if (!active || isWorkoutOpen) {
    stopResumeBarTimer();
    resumeBarRoot.innerHTML = '';
    return;
  }

  const { completedSets, totalSets } = getActiveWorkoutProgress(active);
  const elapsed = formatElapsedClock(active.startedAt);

  resumeBarRoot.innerHTML = `
    <div class="floating-resume-bar" role="region" aria-label="进行中的训练">
      <div class="row" style="min-width: 0; gap: 12px;">
        <span style="width: 10px; height: 10px; border-radius: 9999px; background: var(--accent); flex-shrink: 0; box-shadow: 0 0 0 4px var(--accent-soft);"></span>
        <div style="min-width: 0;">
          <div style="font-size: var(--text-sm); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
            正在训练 · ${escapeHtml(active.name || '自由训练')}
          </div>
          <div class="mono" style="font-size: var(--text-xs); opacity: 0.78; margin-top: 1px;">
            <span data-resume-clock>${elapsed}</span> · 已完成 ${completedSets}/${totalSets} 组
          </div>
        </div>
      </div>
      <button type="button" class="btn btn--primary btn--sm btn--pill" data-resume-open>
        ${icon('play', 14)}
        <span>继续训练</span>
      </button>
    </div>
  `;

  resumeBarRoot.querySelector('[data-resume-open]')?.addEventListener('click', () => {
    openWorkoutOverlay();
  });

  stopResumeBarTimer();
  resumeTimerId = window.setInterval(() => {
    const currentActive = store.getActiveWorkout();
    const clockEl = resumeBarRoot?.querySelector('[data-resume-clock]');
    if (!currentActive || isWorkoutOpen || !clockEl) {
      stopResumeBarTimer();
      return;
    }
    clockEl.textContent = formatElapsedClock(currentActive.startedAt);
  }, 1000);
}

function syncNavActiveState() {
  const hasActiveWorkout = Boolean(store.getActiveWorkout());

  if (sidebarNavEl) {
    sidebarNavEl.querySelectorAll('.nav-item').forEach((btn) => {
      const tab = btn.getAttribute('data-nav-tab');
      const isActive = tab === currentTab;
      btn.classList.toggle('is-active', isActive);
      if (isActive) {
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.removeAttribute('aria-current');
      }

      if (tab === 'workout') {
        let badge = btn.querySelector('.nav-badge');
        if (hasActiveWorkout && !badge) {
          badge = document.createElement('span');
          badge.className = 'nav-badge';
          badge.textContent = '进行中';
          btn.appendChild(badge);
        } else if (!hasActiveWorkout && badge) {
          badge.remove();
        }
      }
    });
  }

  if (mobileDockEl) {
    mobileDockEl.querySelectorAll('.nav-item').forEach((btn) => {
      const tab = btn.getAttribute('data-nav-tab');
      const isActive = tab === currentTab;
      btn.classList.toggle('is-active', isActive);
      if (isActive) {
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.removeAttribute('aria-current');
      }
    });
  }
}

function renderSidebarFooter() {
  if (!sidebarFooterEl) return;

  const stats = store.getStreakStats();
  const currentTheme = document.documentElement.getAttribute('data-theme') || store.getState().settings.theme || 'light';
  const isDark = currentTheme === 'dark';

  sidebarFooterEl.innerHTML = `
    <button
      type="button"
      class="streak-banner${stats.momentumStatus === 'resting' ? ' streak-banner--resting' : ''}"
      data-footer-streak
      style="width: 100%; padding: 10px 12px; text-align: left; cursor: pointer;"
      title="查看节奏洞察"
    >
      <div class="row" style="gap: 10px; min-width: 0;">
        <span class="streak-icon-badge" style="width: 30px; height: 30px;">
          ${icon(stats.momentumStatus === 'resting' ? 'leaf' : 'flame', 15)}
        </span>
        <div style="min-width: 0;">
          <div class="mono" style="font-size: var(--text-sm); font-weight: 700; line-height: 1.2;">
            ${stats.currentStreak} 天节律
          </div>
          <div style="font-size: 11px; color: var(--ink-tertiary); margin-top: 2px;">
            本周 ${stats.weeklyCompleted}/${stats.weeklyGoal} 次${stats.shieldAvailable ? ' · 守护就绪' : ''}
          </div>
        </div>
      </div>
    </button>
    <button
      type="button"
      class="btn btn--ghost btn--sm"
      data-theme-toggle
      style="width: 100%; justify-content: flex-start; padding: 0 12px; height: 36px;"
      aria-label="切换浅色或深色主题"
    >
      ${icon(isDark ? 'sun' : 'moon', 16)}
      <span>${isDark ? '切换暖白浅色' : '切换黑曜深色'}</span>
    </button>
  `;

  sidebarFooterEl.querySelector('[data-footer-streak]')?.addEventListener('click', () => {
    navigate('insights');
  });

  sidebarFooterEl.querySelector('[data-theme-toggle]')?.addEventListener('click', () => {
    const next = isDark ? 'light' : 'dark';
    store.updateSettings({ theme: next });
    applyTheme(next);
    showToast(next === 'dark' ? '已切换至黑曜深色模式' : '已切换至暖白石膏模式', 'default');
  });
}

function renderCurrentView({ preserveScroll = false } = {}) {
  if (!viewRoot) return;
  renderVersion += 1;
  const savedScrollY = preserveScroll ? window.scrollY : 0;

  // Replay subtle entrance animation on tab change, skip on silent in-place refresh
  if (!preserveScroll) {
    viewRoot.classList.remove('view-root');
    void viewRoot.offsetWidth;
    viewRoot.classList.add('view-root');
  }

  viewRoot.innerHTML = '';

  const navOpts = currentTabOptions || {};
  currentTabOptions = {};

  try {
    if (currentTab === 'today') {
      renderTodayView(viewRoot, ctx);
    } else if (currentTab === 'workout') {
      renderWorkoutLauncherView(viewRoot, ctx);
    } else if (currentTab === 'insights') {
      renderInsightsView(viewRoot, ctx);
    } else if (currentTab === 'library') {
      renderLibraryView(viewRoot, ctx, navOpts);
    } else {
      renderTodayView(viewRoot, ctx);
    }
  } catch (err) {
    console.error(`[kinetic/app] Failed to render tab "${currentTab}":`, err);
    viewRoot.innerHTML = `
      <div class="card empty-state">
        <div class="empty-state-icon">${icon('sparkles', 22)}</div>
        <h2 class="section-title">视图加载遇到一点小状况</h2>
        <p class="text-secondary" style="font-size: var(--text-sm);">${escapeHtml(err?.message || '请稍后重试')}</p>
        <button type="button" class="btn btn--primary btn--sm" data-retry-render>重新加载</button>
      </div>
    `;
    viewRoot.querySelector('[data-retry-render]')?.addEventListener('click', () => {
      renderCurrentView();
    });
  }

  if (preserveScroll) {
    window.scrollTo(0, savedScrollY);
  } else {
    window.scrollTo(0, 0);
  }
}

function openWorkoutOverlay() {
  if (!overlayRoot) return false;
  const active = store.getActiveWorkout();
  if (!active) return false;

  isWorkoutOpen = true;
  toastRoot.replaceChildren();
  stopResumeBarTimer();
  if (resumeBarRoot) resumeBarRoot.innerHTML = '';

  cleanupWorkoutTimers();
  overlayRoot.className = '';
  overlayRoot.innerHTML = '';
  overlayRoot.hidden = false;

  try {
    renderWorkoutOverlay(overlayRoot, ctx);
    // Ensure full-screen overlay class is present whether view wraps itself or relies on container
    if (!overlayRoot.firstElementChild?.classList?.contains('workout-overlay')) {
      overlayRoot.classList.add('workout-overlay');
    }
  } catch (err) {
    console.error('[kinetic/app] Failed to render workout overlay:', err);
    isWorkoutOpen = false;
    overlayRoot.hidden = true;
    showToast('无法打开训练面板，请重试', 'error');
    return false;
  }

  syncNavActiveState();
  updateBodyScrollLock();
  return true;
}

function closeWorkoutOverlay({ silent = false } = {}) {
  isWorkoutOpen = false;
  cleanupWorkoutTimers();

  if (overlayRoot) {
    overlayRoot.innerHTML = '';
    overlayRoot.className = '';
    overlayRoot.hidden = true;
  }

  updateBodyScrollLock();
  syncNavActiveState();
  renderResumeBar();
  renderSidebarFooter();

  if (!silent && !isModalOpen) {
    pendingViewRefresh = false;
    renderCurrentView({ preserveScroll: true });
  } else if (pendingViewRefresh && !isModalOpen) {
    pendingViewRefresh = false;
    renderCurrentView({ preserveScroll: true });
  }
}

function startWorkout(templateIdOrCustom) {
  const current = store.getActiveWorkout();
  if (!current) {
    const active = store.startWorkout(templateIdOrCustom);
    openWorkoutOverlay();
    return active;
  }
  openModal({
    title: '已有进行中的训练',
    subtitle: current.name,
    bodyHTML: '<p>开始新训练将丢弃当前未保存的组次。</p>',
    footerHTML: '<button class="btn btn--ghost" data-resume-current>继续原训练</button><button class="btn btn--danger" data-replace-current>放弃并新建</button>',
    onBind(sheet, { close }) {
      sheet.querySelector('[data-resume-current]').onclick = () => {
        close();
        openWorkoutOverlay();
      };
      sheet.querySelector('[data-replace-current]').onclick = () => {
        close();
        store.startWorkout(templateIdOrCustom, { replace: true });
        openWorkoutOverlay();
      };
    },
  });
  return current;
}

function openShareCard(record) {
  if (!record) return;
  openShareCardModal(record, ctx);
}

function updateHashSafely(tab) {
  try {
    const targetHash = `#${tab}`;
    if (window.location.hash !== targetHash) {
      if (window.history && typeof window.history.replaceState === 'function') {
        window.history.replaceState(null, '', targetHash);
      } else {
        window.location.hash = targetHash;
      }
    }
  } catch {
    // Sandboxed iframe / srcdoc environments may block history updates; ignore safely
  }
}

function navigate(tab, opts = {}) {
  const nextTab = VALID_TABS.has(tab) ? tab : 'today';
  currentTab = nextTab;
  currentTabOptions = opts && typeof opts === 'object' ? { ...opts } : {};

  if (isModalOpen) {
    closeModal();
  }

  if (isWorkoutOpen && nextTab !== 'workout') {
    closeWorkoutOverlay({ silent: true });
  }

  updateHashSafely(nextTab);
  syncNavActiveState();
  renderResumeBar();
  renderSidebarFooter();
  pendingViewRefresh = false;
  renderCurrentView({ preserveScroll: false });

  // Clicking 训练 tab while a session is already running opens the live overlay right away
  if (nextTab === 'workout' && store.getActiveWorkout() && !opts?.launcherOnly) {
    openWorkoutOverlay();
  }
}

function refresh() {
  const state = store.getState();
  applyTheme(state.settings.theme);
  syncNavActiveState();
  renderResumeBar();
  renderSidebarFooter();

  if (isWorkoutOpen) {
    if (!store.getActiveWorkout()) {
      closeWorkoutOverlay();
    } else if (!isTypingInContainer(overlayRoot)) {
      openWorkoutOverlay();
    }
    return;
  }

  if (!isTypingInContainer(viewRoot) && !isTypingInContainer(modalRoot)) {
    pendingViewRefresh = false;
    renderCurrentView({ preserveScroll: true });
  } else {
    pendingViewRefresh = true;
  }
}

const ctx = {
  navigate,
  showToast,
  openModal,
  closeModal,
  startWorkout,
  openWorkoutOverlay,
  closeWorkoutOverlay,
  openShareCard,
  applyTheme,
  refresh,
};

function renderStorageStatus() {
  const status = rootEl.querySelector('#storage-status');
  const message = store.getSaveError();
  if (status.textContent !== message) status.textContent = message;
  status.hidden = !message;
}

function handleStoreChange(nextState) {
  renderStorageStatus();
  // Always keep theme and chrome synced
  const currentDomTheme = document.documentElement.getAttribute('data-theme');
  if (nextState?.settings?.theme && nextState.settings.theme !== currentDomTheme) {
    applyTheme(nextState.settings.theme);
  } else {
    renderSidebarFooter();
  }

  syncNavActiveState();

  // If the active workout just ended or was cancelled while overlay was open, close overlay cleanly
  if (isWorkoutOpen && !nextState?.activeWorkout) {
    closeWorkoutOverlay({ silent: true });
    if (!isModalOpen) {
      pendingViewRefresh = false;
      renderCurrentView({ preserveScroll: true });
    } else {
      pendingViewRefresh = true;
    }
    return;
  }

  renderResumeBar();

  // Never clobber active workout DOM or active text inputs during live typing
  if (isWorkoutOpen) {
    pendingViewRefresh = true;
    return;
  }

  if (isTypingInContainer(viewRoot) || isTypingInContainer(modalRoot) || isModalOpen) {
    pendingViewRefresh = true;
    return;
  }

  if (scheduledRefresh) return;
  scheduledRefresh = true;
  const queuedVersion = renderVersion;
  queueMicrotask(() => {
    scheduledRefresh = false;
    if (renderVersion !== queuedVersion) return;
    if (isWorkoutOpen || isModalOpen || isTypingInContainer(viewRoot)) {
      pendingViewRefresh = true;
      return;
    }
    pendingViewRefresh = false;
    renderCurrentView({ preserveScroll: true });
  });
}

function buildShellDOM(mountEl) {
  const sidebarNavHTML = NAV_ITEMS.map(
    (item) => `
      <button type="button" class="nav-item" data-nav-tab="${item.id}">
        ${icon(item.icon, 19)}
        <span>${item.label}</span>
      </button>
    `
  ).join('');

  const mobileDockHTML = NAV_ITEMS.map(
    (item) => `
      <button type="button" class="nav-item" data-nav-tab="${item.id}">
        ${icon(item.icon, 20)}
        <span>${item.label}</span>
      </button>
    `
  ).join('');

  mountEl.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar-rail" aria-label="主导航">
        <button type="button" class="brand-block" data-brand-home style="text-align: left;">
          <span class="brand-mark">${renderBrandMark(20)}</span>
          <div>
            <div class="brand-title">KINETIC · 律动</div>
            <div class="brand-sub">以节奏代替意志力</div>
          </div>
        </button>
        <nav class="sidebar-nav" id="sidebar-nav" aria-label="页面导航">
          ${sidebarNavHTML}
        </nav>
        <div class="sidebar-footer" id="sidebar-footer"></div>
      </aside>

      <main class="main-canvas" id="main-canvas">
        <div id="storage-status" role="alert" hidden></div>
        <div id="resume-bar-root"></div>
        <div id="view-root" class="view-root"></div>
      </main>

      <nav class="mobile-dock" id="mobile-dock" aria-label="底部导航">
        ${mobileDockHTML}
      </nav>
    </div>

    <div id="workout-overlay-root" hidden></div>
    <div id="modal-root"></div>
    <div id="toast-root" class="toast-container" role="status" aria-live="polite" aria-atomic="false"></div>
  `;

  sidebarNavEl = mountEl.querySelector('#sidebar-nav');
  sidebarFooterEl = mountEl.querySelector('#sidebar-footer');
  mobileDockEl = mountEl.querySelector('#mobile-dock');
  resumeBarRoot = mountEl.querySelector('#resume-bar-root');
  viewRoot = mountEl.querySelector('#view-root');
  overlayRoot = mountEl.querySelector('#workout-overlay-root');
  modalRoot = mountEl.querySelector('#modal-root');
  toastRoot = mountEl.querySelector('#toast-root');

  mountEl.querySelector('[data-brand-home]')?.addEventListener('click', () => {
    navigate('today');
  });

  const handleNavClick = (e) => {
    const btn = e.target.closest('[data-nav-tab]');
    if (!btn) return;
    const tab = btn.getAttribute('data-nav-tab');
    if (tab) navigate(tab);
  };

  sidebarNavEl?.addEventListener('click', handleNavClick);
  mobileDockEl?.addEventListener('click', handleNavClick);
}

function readInitialTabFromHash() {
  try {
    const raw = (window.location.hash || '').replace(/^#\/?/, '').trim();
    if (VALID_TABS.has(raw)) return raw;
  } catch {
    // Ignore hash read errors
  }
  return 'today';
}

export function initApp() {
  rootEl = document.getElementById('app');
  if (!rootEl) return;

  const initialState = store.getState();
  applyTheme(initialState.settings.theme);

  buildShellDOM(rootEl);
  renderStorageStatus();

  currentTab = readInitialTabFromHash();
  syncNavActiveState();
  renderSidebarFooter();
  renderResumeBar();
  renderCurrentView({ preserveScroll: false });

  store.subscribe(handleStoreChange);

  window.addEventListener('hashchange', () => {
    const hashTab = readInitialTabFromHash();
    if (hashTab !== currentTab) {
      navigate(hashTab);
    }
  });

  window.addEventListener('beforeunload', () => {
    stopResumeBarTimer();
    cleanupWorkoutTimers();
  });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp, { once: true });
  } else {
    initApp();
  }
}
