/**
 * KINETIC · 律动 — Plans, Custom Routine Builder, Exercise Encyclopedia & Preferences View
 */

import {
  getState,
  getStreakStats,
  getPersonalRecords,
  getPreviousExercisePerformance,
  saveCustomTemplate,
  deleteTemplate,
  updateSettings,
  exportDataJSON,
  importDataJSON,
  resetDemoData,
  clearAllData,
  getTodayDateKey,
} from '../core/store.js';
import {
  MUSCLE_GROUPS,
  MUSCLE_GROUP_MAP,
  EQUIPMENT_TYPES,
  EXERCISES,
  EXERCISE_MAP,
} from '../data/exercises.js';
import { icon } from '../assets/icons.js';
import { parseSnapshot } from '../core/backup.js';

// ── Module-scoped UI state ──────────────────────────────────────────────────

let activeSubTab = 'plans'; // 'plans' | 'exercises' | 'settings'
let exerciseSearch = '';
let exerciseMuscle = 'all';
let exerciseEquipment = 'all';
let confirmDeleteTemplateId = null;

// ── Helpers ─────────────────────────────────────────────────────────────────

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDateShortCN(dateKey) {
  if (!dateKey || typeof dateKey !== 'string') return '';
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return escapeHtml(dateKey);
  return `${parts[1]}月${parts[2]}日`;
}

function getAccentTagClass(accent) {
  if (accent === 'sage') return 'tag--sage';
  if (accent === 'ochre') return 'tag--ochre';
  return 'tag--vermilion';
}

function getExerciseUnitLabel(type) {
  if (type === 'timed') return '秒';
  if (type === 'cardio') return '分钟';
  return '次';
}

function filterExercisesList() {
  const q = exerciseSearch.trim().toLowerCase();
  return EXERCISES.filter((ex) => {
    if (exerciseMuscle !== 'all' && ex.muscle !== exerciseMuscle) {
      return false;
    }
    if (exerciseEquipment !== 'all' && ex.equipment !== exerciseEquipment) {
      return false;
    }
    if (!q) return true;
    const muscleLabel = (MUSCLE_GROUP_MAP[ex.muscle]?.label || '').toLowerCase();
    const muscleEn = (MUSCLE_GROUP_MAP[ex.muscle]?.enLabel || '').toLowerCase();
    return (
      ex.name.toLowerCase().includes(q)
      || ex.enName.toLowerCase().includes(q)
      || ex.equipment.toLowerCase().includes(q)
      || ex.cue.toLowerCase().includes(q)
      || muscleLabel.includes(q)
      || muscleEn.includes(q)
    );
  });
}

function resolveModalRoot(arg) {
  if (arg && typeof arg.closest === 'function') {
    return arg.closest('.modal-sheet') || arg;
  }
  return document.querySelector('.modal-sheet') || document;
}

// ── Routine Builder Modal ───────────────────────────────────────────────────

function openRoutineBuilderModal(ctx, editingTemplate = null) {
  if (typeof ctx.openModal !== 'function') return;

  const isEdit = Boolean(editingTemplate);
  const draft = {
    id: editingTemplate?.id || null,
    name: editingTemplate?.name || '',
    subtitle: editingTemplate?.subtitle || '',
    focus: editingTemplate?.focus || '自定义力量',
    accent: editingTemplate?.accent || 'vermilion',
    exercises: editingTemplate
      ? (editingTemplate.exercises || []).map((item) => ({
          exerciseId: item.exerciseId,
          targetSets: Number(item.targetSets) || 3,
          targetReps: Number(item.targetReps) || 10,
          targetWeight: Number(item.targetWeight) || 0,
          restSec: Number(item.restSec ?? 90),
        }))
      : [
          { exerciseId: 'barbell-bench-press', targetSets: 4, targetReps: 8, targetWeight: 60, restSec: 90 },
          { exerciseId: 'lat-pulldown', targetSets: 4, targetReps: 10, targetWeight: 45, restSec: 90 },
          { exerciseId: 'goblet-squat', targetSets: 3, targetReps: 12, targetWeight: 20, restSec: 90 },
        ],
  };

  let pickerMuscle = 'all';

  const renderPickerOptions = (muscleId) => {
    const list = muscleId === 'all'
      ? EXERCISES
      : EXERCISES.filter((e) => e.muscle === muscleId);
    return list.map((ex) => {
      const mLabel = MUSCLE_GROUP_MAP[ex.muscle]?.label || '';
      return `<option value="${escapeHtml(ex.id)}">${escapeHtml(ex.name)} · ${escapeHtml(mLabel)} (${escapeHtml(ex.equipment)})</option>`;
    }).join('');
  };

  const renderDraftRows = () => {
    if (draft.exercises.length === 0) {
      return `
        <div class="card--subtle" style="text-align:center;padding:var(--space-5);font-size:var(--text-xs);color:var(--ink-tertiary)">
          尚未添加动作，请从上方动作库中选择并加入计划。
        </div>
      `;
    }

    return `
      <div style="display:grid;grid-template-columns:1fr 64px 64px 72px 34px;gap:8px;padding:0 12px;font-size:11px;font-weight:600;color:var(--ink-tertiary)">
        <span>动作与组间休</span>
        <span style="text-align:center">组数</span>
        <span style="text-align:center">次/秒</span>
        <span class="hide-xs" style="text-align:center">负重 kg</span>
        <span></span>
      </div>
      ${draft.exercises.map((item, idx) => {
        const meta = EXERCISE_MAP[item.exerciseId];
        if (!meta) return '';
        const unit = getExerciseUnitLabel(meta.type);
        return `
          <div class="routine-builder-row" data-draft-idx="${idx}">
            <div style="min-width:0">
              <div style="font-size:var(--text-sm);font-weight:600;color:var(--ink-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(meta.name)}</div>
              <div class="row row--sm" style="gap:6px;margin-top:4px;font-size:11px;color:var(--ink-tertiary)">
                <span>${escapeHtml(MUSCLE_GROUP_MAP[meta.muscle]?.label || '')}</span>
                <span>·</span>
                <label class="row row--sm" style="gap:4px">
                  <span>间歇</span>
                  <input type="number" min="0" max="600" step="15" value="${item.restSec}" data-field="restSec" data-idx="${idx}"
                    class="input input--num" style="width:54px;height:24px;padding:0 4px;font-size:11px;border-radius:var(--radius-xs)" aria-label="组间休息秒数" />
                  <span>秒</span>
                </label>
              </div>
            </div>
            <input type="number" min="1" max="20" step="1" value="${item.targetSets}" data-field="targetSets" data-idx="${idx}"
              class="input input--num" style="height:34px;padding:0 4px;font-size:var(--text-xs)" aria-label="目标组数" />
            <input type="number" min="1" max="600" step="1" value="${item.targetReps}" data-field="targetReps" data-idx="${idx}"
              class="input input--num" style="height:34px;padding:0 4px;font-size:var(--text-xs)" title="单位：${unit}" aria-label="目标${unit}" />
            <input type="number" min="0" max="500" step="0.01" value="${item.targetWeight}" data-field="targetWeight" data-idx="${idx}"
              class="input input--num hide-xs" style="height:34px;padding:0 4px;font-size:var(--text-xs)" aria-label="目标负重公斤" />
            <button type="button" class="btn btn--ghost btn--icon btn--sm" data-remove-idx="${idx}" aria-label="移除动作" title="移除">
              ${icon('x', 15)}
            </button>
          </div>
        `;
      }).join('')}
    `;
  };

  const accentOptions = [
    { id: 'vermilion', label: '朱砂红', color: 'var(--accent)' },
    { id: 'sage', label: '松柏绿', color: 'var(--sage)' },
    { id: 'ochre', label: '暖赭石', color: 'var(--ochre)' },
  ];

  const bodyHTML = `
    <div class="routine-builder" data-builder-root>
      <div style="display:grid;grid-template-columns:1fr;gap:var(--space-3)">
        <div class="field-group">
          <label class="field-label" for="rb-name">计划名称</label>
          <input id="rb-name" type="text" class="input" maxlength="32" value="${escapeHtml(draft.name)}" placeholder="例如：上肢推力塑形 / 周末核心效率局" />
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--space-3)">
          <div class="field-group">
            <label class="field-label" for="rb-focus">分化标签</label>
            <input id="rb-focus" type="text" class="input" maxlength="16" value="${escapeHtml(draft.focus)}" placeholder="例如：力量分化 / 居家徒手" />
          </div>
          <div class="field-group">
            <label class="field-label">主题强调色</label>
            <div class="row row--sm" style="height:42px">
              ${accentOptions.map((a) => `
                <button type="button" class="pill${draft.accent === a.id ? ' is-active' : ''}" data-rb-accent="${a.id}" style="height:32px;padding:0 11px">
                  <span style="width:8px;height:8px;border-radius:999px;background:${a.color}"></span>
                  <span>${a.label}</span>
                </button>
              `).join('')}
            </div>
          </div>
        </div>
        <div class="field-group">
          <label class="field-label" for="rb-subtitle">计划简介</label>
          <input id="rb-subtitle" type="text" class="input" maxlength="60" value="${escapeHtml(draft.subtitle)}" placeholder="简短记录本套计划的目标或场景（选填）" />
        </div>
      </div>

      <div class="divider" style="margin:var(--space-2) 0"></div>

      <div class="stack stack--sm">
        <span class="field-label">从动作库添加动作</span>
        <div style="display:grid;grid-template-columns:116px 1fr auto;gap:8px;align-items:center">
          <select id="rb-muscle-filter" class="select" style="height:38px;padding:0 10px;font-size:var(--text-xs)" aria-label="按部位筛选动作">
            <option value="all">全部部位</option>
            ${MUSCLE_GROUPS.map((m) => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.label)}</option>`).join('')}
          </select>
          <select id="rb-exercise-select" class="select" style="height:38px;padding:0 10px;font-size:var(--text-xs)" aria-label="选择动作">
            ${renderPickerOptions('all')}
          </select>
          <button type="button" class="btn btn--secondary btn--sm" data-rb-add style="height:38px">
            ${icon('plus', 15)}
            <span>加入</span>
          </button>
        </div>
      </div>

      <div class="stack stack--sm" data-rb-list>
        ${renderDraftRows()}
      </div>
    </div>
  `;

  const footerHTML = `
    <button type="button" class="btn btn--ghost" data-rb-cancel>取消</button>
    <button type="button" class="btn btn--primary" data-rb-save>
      ${icon('check', 16)}
      <span>${isEdit ? '保存修改' : '保存自定义计划'}</span>
    </button>
  `;

  ctx.openModal({
    title: isEdit ? '编辑训练计划' : '新建自定义计划',
    subtitle: '自由组合动作与目标组次，随时一键开启训练',
    size: 'wide',
    bodyHTML,
    footerHTML,
    onBind(rootArg) {
      const sheet = resolveModalRoot(rootArg);
      const nameInput = sheet.querySelector('#rb-name');
      const focusInput = sheet.querySelector('#rb-focus');
      const subInput = sheet.querySelector('#rb-subtitle');
      const muscleSelect = sheet.querySelector('#rb-muscle-filter');
      const exerciseSelect = sheet.querySelector('#rb-exercise-select');
      const listEl = sheet.querySelector('[data-rb-list]');

      function syncListDOM() {
        if (listEl) listEl.innerHTML = renderDraftRows();
      }

      if (muscleSelect && exerciseSelect) {
        muscleSelect.addEventListener('change', () => {
          pickerMuscle = muscleSelect.value;
          exerciseSelect.innerHTML = renderPickerOptions(pickerMuscle);
        });
      }

      sheet.addEventListener('click', (e) => {
        const accentBtn = e.target.closest('[data-rb-accent]');
        if (accentBtn) {
          draft.accent = accentBtn.dataset.rbAccent;
          sheet.querySelectorAll('[data-rb-accent]').forEach((b) => {
            b.classList.toggle('is-active', b.dataset.rbAccent === draft.accent);
          });
          return;
        }

        if (e.target.closest('[data-rb-add]')) {
          const exId = exerciseSelect?.value;
          const meta = EXERCISE_MAP[exId];
          if (!meta) return;
          draft.exercises.push({
            exerciseId: meta.id,
            targetSets: meta.defaultSets || 3,
            targetReps: meta.defaultReps || 10,
            targetWeight: meta.defaultWeight || 0,
            restSec: meta.type === 'strength' ? 90 : 45,
          });
          syncListDOM();
          return;
        }

        const rmBtn = e.target.closest('[data-remove-idx]');
        if (rmBtn) {
          const idx = Number(rmBtn.dataset.removeIdx);
          if (idx >= 0 && idx < draft.exercises.length) {
            draft.exercises.splice(idx, 1);
            syncListDOM();
          }
          return;
        }

        if (e.target.closest('[data-rb-cancel]')) {
          ctx.closeModal();
          return;
        }

        if (e.target.closest('[data-rb-save]')) {
          const cleanName = (nameInput?.value || '').trim();
          if (!cleanName) {
            if (typeof ctx.showToast === 'function') {
              ctx.showToast('请输入计划名称', 'ochre');
            }
            nameInput?.focus();
            return;
          }
          if (draft.exercises.length === 0) {
            if (typeof ctx.showToast === 'function') {
              ctx.showToast('请至少添加一个训练动作', 'ochre');
            }
            return;
          }

          for (const input of listEl.querySelectorAll('input[data-field]')) {
            input.required = true;
            if (!input.reportValidity()) return;
          }
          const estimatedMin = Math.max(
            10,
            Math.round(
              draft.exercises.reduce((acc, item) => acc + item.targetSets * (1.2 + (item.restSec ?? 60) / 60), 4)
            )
          );

          saveCustomTemplate({
            id: draft.id || undefined,
            name: cleanName,
            subtitle: (subInput?.value || '').trim() || '根据个人节律定制的专属训练计划',
            focus: (focusInput?.value || '').trim() || '自定义',
            accent: draft.accent,
            estimatedMin,
            isDefault: Boolean(editingTemplate?.isDefault),
            exercises: draft.exercises,
          });

          ctx.closeModal();
          if (typeof ctx.showToast === 'function') {
            ctx.showToast(isEdit ? `已更新计划「${cleanName}」` : `已创建自定义计划「${cleanName}」`, 'success');
          }
          if (typeof ctx.refresh === 'function') {
            ctx.refresh();
          }
        }
      });

      if (listEl) {
        listEl.addEventListener('input', (e) => {
          const input = e.target.closest('input[data-field][data-idx]');
          if (!input) return;
          const idx = Number(input.dataset.idx);
          const field = input.dataset.field;
          const val = Number(input.value);
          if (draft.exercises[idx] && Number.isFinite(val) && val >= 0) {
            draft.exercises[idx][field] = val;
          }
        });
      }
    },
  });
}

// ── Sub-tab 1: Plans Markup ─────────────────────────────────────────────────

function buildPlansTabHTML(templates) {
  const cardsHTML = templates.map((tpl) => {
    const accent = tpl.accent || 'vermilion';
    const isCustom = !tpl.isDefault || Boolean(tpl.isCustom);
    const isConfirming = confirmDeleteTemplateId === tpl.id;
    const previewList = (tpl.exercises || []).slice(0, 5);
    const remaining = Math.max(0, (tpl.exercises || []).length - previewList.length);

    const previewHTML = previewList.map((item) => {
      const meta = EXERCISE_MAP[item.exerciseId];
      if (!meta) return '';
      const unit = getExerciseUnitLabel(meta.type);
      const spec = item.targetWeight > 0
        ? `${item.targetSets}×${item.targetReps} · ${item.targetWeight}kg`
        : `${item.targetSets}×${item.targetReps}${unit}`;
      return `
        <li class="row-between" style="font-size:var(--text-xs);padding:4px 0;border-bottom:1px dashed var(--border-subtle)">
          <span style="color:var(--ink-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(meta.name)}</span>
          <span class="mono text-tertiary" style="flex-shrink:0">${escapeHtml(spec)}</span>
        </li>
      `;
    }).join('');

    const customActionsHTML = isCustom
      ? (isConfirming
          ? `
            <div class="row row--sm">
              <button type="button" class="btn btn--danger btn--sm" data-action="confirm-delete-tpl" data-tpl-id="${escapeHtml(tpl.id)}">确认删</button>
              <button type="button" class="btn btn--ghost btn--sm" data-action="cancel-delete-tpl">取消</button>
            </div>
          `
          : `
            <div class="row row--sm" style="gap:4px">
              <button type="button" class="btn btn--ghost btn--icon btn--sm" data-action="edit-tpl" data-tpl-id="${escapeHtml(tpl.id)}" title="编辑计划" aria-label="编辑计划">
                ${icon('edit', 14)}
              </button>
              <button type="button" class="btn btn--ghost btn--icon btn--sm" data-action="ask-delete-tpl" data-tpl-id="${escapeHtml(tpl.id)}" title="删除计划" aria-label="删除计划">
                ${icon('trash', 14)}
              </button>
            </div>
          `)
      : '';

    return `
      <article class="template-card" data-accent="${escapeHtml(accent)}">
        <div>
          <div class="row-between" style="margin-bottom:var(--space-2)">
            <div class="row row--sm" style="gap:6px">
              <span class="tag ${getAccentTagClass(accent)}">${escapeHtml(tpl.focus || '训练分化')}</span>
              ${isCustom ? '<span class="tag tag--neutral">自定义</span>' : ''}
            </div>
            ${customActionsHTML}
          </div>

          <div class="template-card-accent"></div>
          <h3 class="template-card-title">${escapeHtml(tpl.name)}</h3>
          <p class="template-card-sub">${escapeHtml(tpl.subtitle || '')}</p>

          <ul style="margin-top:var(--space-3)">
            ${previewHTML}
          </ul>
          ${remaining > 0 ? `<div class="text-tertiary" style="font-size:11px;margin-top:6px">以及另外 ${remaining} 项动作</div>` : ''}
        </div>

        <div class="template-card-meta">
          <span class="row row--sm mono" style="gap:6px">
            ${icon('clock', 14)}
            <span>约 ${Number(tpl.estimatedMin) || 30} 分钟 · ${(tpl.exercises || []).length} 动作</span>
          </span>
          <button type="button" class="btn btn--primary btn--sm" data-action="start-template" data-tpl-id="${escapeHtml(tpl.id)}">
            ${icon('play', 14)}
            <span>开始训练</span>
          </button>
        </div>
      </article>
    `;
  }).join('');

  return `
    <section class="view-section">
      <div class="section-header" style="align-items:center;flex-wrap:wrap">
        <div>
          <h2 class="section-title">训练计划库</h2>
          <span class="section-meta">共 ${templates.length} 套科学分化与个人定制计划</span>
        </div>
        <button type="button" class="btn btn--primary btn--sm" data-action="open-routine-builder">
          ${icon('plus', 15)}
          <span>新建自定义计划</span>
        </button>
      </div>

      <div class="template-grid">
        ${cardsHTML}
      </div>
    </section>
  `;
}

// ── Sub-tab 2: Exercise Encyclopedia Markup ─────────────────────────────────

function buildExerciseCardsHTML(filtered, prByExId) {
  if (filtered.length === 0) {
    return `
      <div class="empty-state card" style="grid-column:1 / -1">
        <div class="empty-state-icon">${icon('search', 22)}</div>
        <div style="font-weight:600;color:var(--ink-primary)">未找到匹配动作</div>
        <p class="text-secondary" style="font-size:var(--text-xs)">试试更换中英文关键词，或清除部位与器械筛选条件。</p>
        <button type="button" class="btn btn--secondary btn--sm" data-action="reset-ex-filters">清除全部筛选</button>
      </div>
    `;
  }

  return filtered.map((ex) => {
    const muscleLabel = MUSCLE_GROUP_MAP[ex.muscle]?.label || ex.muscle;
    const pr = prByExId.get(ex.id);
    const prev = getPreviousExercisePerformance(ex.id);
    const unit = getExerciseUnitLabel(ex.type);

    const historyBadges = [];
    if (pr) {
      historyBadges.push(
        `<span class="tag tag--ochre mono">${icon('trophy', 11)} PR ${pr.bestWeight}kg×${pr.reps} · 1RM ${pr.est1RM}kg</span>`
      );
    }
    if (prev) {
      historyBadges.push(
        `<span class="tag tag--neutral mono">上次 ${escapeHtml(prev.summaryText)} (${escapeHtml(formatDateShortCN(prev.date))})</span>`
      );
    }

    const defaultSpec = ex.defaultWeight > 0
      ? `建议 ${ex.defaultSets} 组 × ${ex.defaultReps} 次 · ${ex.defaultWeight}kg`
      : `建议 ${ex.defaultSets} 组 × ${ex.defaultReps} ${unit}`;

    return `
      <article class="exercise-item">
        <div class="stack stack--sm" style="gap:8px">
          <div class="row-between" style="align-items:flex-start">
            <div style="min-width:0">
              <div class="exercise-item-name">${escapeHtml(ex.name)}</div>
              <div class="exercise-item-en">${escapeHtml(ex.enName)}</div>
            </div>
            <div class="row row--sm" style="gap:5px;flex-shrink:0">
              <span class="tag tag--sage">${escapeHtml(muscleLabel)}</span>
              <span class="tag tag--neutral">${escapeHtml(ex.equipment)}</span>
            </div>
          </div>

          <p class="exercise-item-cue">${escapeHtml(ex.cue)}</p>

          ${historyBadges.length > 0 ? `<div class="row-wrap" style="gap:6px">${historyBadges.join('')}</div>` : ''}
        </div>

        <div class="row-between" style="padding-top:var(--space-3);border-top:1px solid var(--border-subtle)">
          <span class="mono text-tertiary" style="font-size:11px">${escapeHtml(defaultSpec)}</span>
          <button type="button" class="btn btn--secondary btn--sm" data-action="start-single-exercise" data-ex-id="${escapeHtml(ex.id)}">
            ${icon('play', 13)}
            <span>单动作开练</span>
          </button>
        </div>
      </article>
    `;
  }).join('');
}

function buildExercisesTabHTML(prByExId) {
  const filtered = filterExercisesList();
  const hasActiveFilter = exerciseSearch.trim() !== '' || exerciseMuscle !== 'all' || exerciseEquipment !== 'all';

  return `
    <section class="view-section">
      <div class="filter-bar">
        <div class="row row--sm">
          <div class="input-wrap" style="flex:1">
            ${icon('search', 16)}
            <input type="search" class="input" data-ex-search value="${escapeHtml(exerciseSearch)}"
              placeholder="搜索中文名、英文名或动作要点（如：卧推 / Squat / 哑铃）…" aria-label="搜索动作" />
          </div>
          ${hasActiveFilter ? `
            <button type="button" class="btn btn--ghost btn--sm" data-action="reset-ex-filters" data-reset-btn>重置</button>
          ` : ''}
        </div>

        <div class="chip-rail" role="group" aria-label="按目标肌群筛选">
          <button type="button" class="pill${exerciseMuscle === 'all' ? ' is-active' : ''}" data-filter-muscle="all">全部部位</button>
          ${MUSCLE_GROUPS.map((m) => `
            <button type="button" class="pill${exerciseMuscle === m.id ? ' is-active' : ''}" data-filter-muscle="${escapeHtml(m.id)}">${escapeHtml(m.label)}</button>
          `).join('')}
        </div>

        <div class="chip-rail" role="group" aria-label="按器械类型筛选">
          <button type="button" class="pill${exerciseEquipment === 'all' ? ' is-active' : ''}" data-filter-equipment="all">全部器械</button>
          ${EQUIPMENT_TYPES.map((eq) => `
            <button type="button" class="pill${exerciseEquipment === eq ? ' is-active' : ''}" data-filter-equipment="${escapeHtml(eq)}">${escapeHtml(eq)}</button>
          `).join('')}
        </div>

        <div class="row-between">
          <span class="section-meta" data-ex-count>显示 <strong class="mono">${filtered.length}</strong> / ${EXERCISES.length} 项标准动作</span>
          ${exerciseMuscle !== 'all' ? `<span class="tag tag--sage">已聚焦：${escapeHtml(MUSCLE_GROUP_MAP[exerciseMuscle]?.label || exerciseMuscle)}</span>` : ''}
        </div>
      </div>

      <div class="exercise-grid" data-ex-grid>
        ${buildExerciseCardsHTML(filtered, prByExId)}
      </div>
    </section>
  `;
}

// ── Sub-tab 3: Preferences & Data Management Markup ─────────────────────────

function buildSettingsTabHTML(state, streak) {
  const { settings, workouts = [], templates = [] } = state;
  const currentGoal = Math.min(7, Math.max(2, Number(settings.weeklyGoal) || 4));
  const isDark = settings.theme === 'dark';
  const soundOn = settings.soundEnabled !== false;

  return `
    <section class="view-section">
      <div class="settings-panel">
        <!-- Group 1: Identity & Rhythm Goal -->
        <div class="settings-group">
          <div class="settings-row">
            <div>
              <div class="settings-row-title">个人称呼</div>
              <div class="settings-row-desc">显示在「今日」首页问候语与分享战报卡片中</div>
            </div>
            <div class="row row--sm" style="width:min(100%, 260px)">
              <input type="text" class="input" data-setting-username maxlength="24"
                value="${escapeHtml(settings.userName || '林屿')}" placeholder="输入你的昵称" style="height:38px" aria-label="个人称呼" />
              <button type="button" class="btn btn--secondary btn--sm" data-action="save-username" style="height:38px">保存</button>
            </div>
          </div>

          <div class="settings-row">
            <div>
              <div class="settings-row-title">每周训练目标</div>
              <div class="settings-row-desc">
                实时联动「今日」周节律环 · 本周已完成 <span class="mono" style="font-weight:600;color:var(--ink-primary)">${streak.weeklyCompleted} / ${currentGoal}</span> 天（${streak.weeklyProgressPct}%）
              </div>
            </div>
            <div class="goal-stepper" role="group" aria-label="每周训练目标天数">
              <button type="button" class="btn btn--ghost btn--icon btn--sm" data-action="goal-dec" ${currentGoal <= 2 ? 'disabled' : ''} aria-label="减少一天">
                ${icon('minus', 15)}
              </button>
              <span class="goal-stepper-val">${currentGoal} 天/周</span>
              <button type="button" class="btn btn--ghost btn--icon btn--sm" data-action="goal-inc" ${currentGoal >= 7 ? 'disabled' : ''} aria-label="增加一天">
                ${icon('plus', 15)}
              </button>
            </div>
          </div>
        </div>

        <!-- Group 2: Appearance & Audio -->
        <div class="settings-group">
          <div class="settings-row">
            <div>
              <div class="settings-row-title">外观主题</div>
              <div class="settings-row-desc">切换暖白石膏浅色画廊或黑曜哑光深色模式</div>
            </div>
            <div class="segmented" role="tablist" aria-label="外观主题选择">
              <button type="button" class="${!isDark ? 'is-active' : ''}" data-action="set-theme" data-theme-val="light" aria-selected="${!isDark}">
                ${icon('sun', 14)}
                <span>暖白石膏 Light</span>
              </button>
              <button type="button" class="${isDark ? 'is-active' : ''}" data-action="set-theme" data-theme-val="dark" aria-selected="${isDark}">
                ${icon('moon', 14)}
                <span>黑曜哑光 Dark</span>
              </button>
            </div>
          </div>

          <div class="settings-row">
            <div>
              <div class="settings-row-title">打卡与计时轻音效</div>
              <div class="settings-row-desc">完成组勾选、PR 突破与组间倒计时结束时的柔和声音反馈</div>
            </div>
            <button type="button" class="btn ${soundOn ? 'btn--sage' : 'btn--secondary'} btn--sm" data-action="toggle-sound" aria-pressed="${soundOn}">
              ${icon(soundOn ? 'volume' : 'volumeOff', 15)}
              <span>${soundOn ? '已开启' : '已静音'}</span>
            </button>
          </div>
        </div>

        <!-- Group 3: Local-First Data Management -->
        <div class="settings-group">
          <div class="settings-row" style="background:var(--bg-canvas)">
            <div>
              <div class="settings-row-title">本地数据主权与备份</div>
              <div class="settings-row-desc">
                所有数据仅存于当前浏览器本地 · 当前已保存 <span class="mono">${workouts.length}</span> 次训练记录与 <span class="mono">${templates.length}</span> 套计划
              </div>
            </div>
            <span class="tag tag--sage">Local-First</span>
          </div>

          <div class="settings-row">
            <div>
              <div class="settings-row-title">导出 JSON 备份</div>
              <div class="settings-row-desc">将全部训练日志、自定义计划、签到与偏好打包为 JSON 文件下载</div>
            </div>
            <button type="button" class="btn btn--secondary btn--sm" data-action="export-json">
              ${icon('download', 14)}
              <span>导出 JSON 备份</span>
            </button>
          </div>

          <div class="settings-row">
            <div>
              <div class="settings-row-title">导入 JSON 备份</div>
              <div class="settings-row-desc">确认恢复后，备份将替换本机记录、计划和设置</div>
            </div>
            <div>
              <input type="file" accept=".json,application/json" data-import-file class="sr-only" />
              <button type="button" class="btn btn--secondary btn--sm" data-action="trigger-import-json">
                ${icon('upload', 14)}
                <span>导入 JSON 备份</span>
              </button>
            </div>
          </div>

          <div class="settings-row">
            <div>
              <div class="settings-row-title">恢复丰富示例数据</div>
              <div class="settings-row-desc">注入 12 周渐进训练、PR 纪录与主动休整示例数据，完整体验图表与图谱</div>
            </div>
            <button type="button" class="btn btn--ochre btn--sm" data-action="ask-reset-demo">
              ${icon('refresh', 14)}
              <span>恢复丰富示例数据</span>
            </button>
          </div>

          <div class="settings-row">
            <div>
              <div class="settings-row-title">清空全部数据</div>
              <div class="settings-row-desc">移除所有历史训练、签到与成就进度，从一张白纸重新开始</div>
            </div>
            <button type="button" class="btn btn--danger btn--sm" data-action="ask-clear-all">
              ${icon('trash', 14)}
              <span>清空全部数据</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  `;
}

// ── Main Exported Renderer ──────────────────────────────────────────────────

export function renderLibraryView(container, ctx, options = {}) {
  if (!container) return;

  // Respect navigation options (e.g. from Muscle Recovery Map -> library exercises filtered by muscle)
  if (options && typeof options === 'object') {
    if (options.subTab && ['plans', 'exercises', 'settings'].includes(options.subTab)) {
      activeSubTab = options.subTab;
    }
    if (options.muscle && (options.muscle === 'all' || MUSCLE_GROUP_MAP[options.muscle])) {
      exerciseMuscle = options.muscle;
      exerciseEquipment = 'all';
      exerciseSearch = '';
      if (!options.subTab) {
        activeSubTab = 'exercises';
      }
    }
  }

  const state = getState();
  const streak = getStreakStats();
  const templates = state.templates || [];
  const allPRs = getPersonalRecords();
  const prByExId = new Map(allPRs.map((p) => [p.exerciseId, p]));

  const subtitleByTab = {
    plans: '精选科学分化与自由定制，让每一次出发都有清晰路径。',
    exercises: `${EXERCISES.length} 项标准动作百科，含动作要点、器械分类与个人最佳记录。`,
    settings: '自定义每周节律目标、视觉主题与本地 JSON 数据备份。',
  };

  let bodyContentHTML = '';
  if (activeSubTab === 'plans') {
    bodyContentHTML = buildPlansTabHTML(templates);
  } else if (activeSubTab === 'exercises') {
    bodyContentHTML = buildExercisesTabHTML(prByExId);
  } else {
    bodyContentHTML = buildSettingsTabHTML(state, streak);
  }

  container.innerHTML = `
    <div class="view-root">
      <header class="view-header">
        <div class="view-header-copy">
          <span class="eyebrow">PLANS &amp; ENCYCLOPEDIA · 体系与偏好</span>
          <h1 class="view-title">计划与动作库</h1>
          <p class="view-subtitle">${escapeHtml(subtitleByTab[activeSubTab] || '')}</p>
        </div>
        <div class="view-header-actions">
          <div class="segmented" role="tablist" aria-label="计划与动作库子视图">
            <button type="button" class="${activeSubTab === 'plans' ? 'is-active' : ''}" data-subtab="plans" aria-selected="${activeSubTab === 'plans'}">训练计划</button>
            <button type="button" class="${activeSubTab === 'exercises' ? 'is-active' : ''}" data-subtab="exercises" aria-selected="${activeSubTab === 'exercises'}">动作百科</button>
            <button type="button" class="${activeSubTab === 'settings' ? 'is-active' : ''}" data-subtab="settings" aria-selected="${activeSubTab === 'settings'}">偏好设置</button>
          </div>
        </div>
      </header>

      ${bodyContentHTML}
    </div>
  `;

  // ── Bind Events (scoped strictly to newly rendered .view-root) ────────────

  const rootEl = container.querySelector('.view-root');
  if (!rootEl) return;

  // Scroll active muscle chip gently into view when navigated from anatomy map
  if (activeSubTab === 'exercises' && exerciseMuscle !== 'all') {
    const activeChip = rootEl.querySelector(`[data-filter-muscle="${exerciseMuscle}"]`);
    if (activeChip && typeof activeChip.scrollIntoView === 'function') {
      activeChip.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }

  // Live search inside Exercises tab (updates grid & count only — never disrupts IME/focus!)
  const searchInput = rootEl.querySelector('[data-ex-search]');
  const exGridEl = rootEl.querySelector('[data-ex-grid]');
  const exCountEl = rootEl.querySelector('[data-ex-count]');

  if (searchInput && exGridEl) {
    searchInput.addEventListener('input', () => {
      exerciseSearch = searchInput.value;
      const filtered = filterExercisesList();
      exGridEl.innerHTML = buildExerciseCardsHTML(filtered, prByExId);
      if (exCountEl) {
        exCountEl.innerHTML = `显示 <strong class="mono">${filtered.length}</strong> / ${EXERCISES.length} 项标准动作`;
      }
    });
  }

  // Settings: username input save on blur / Enter
  const userNameInput = rootEl.querySelector('[data-setting-username]');
  function commitUserName() {
    if (!userNameInput) return;
    const nextName = userNameInput.value.trim();
    const prevName = getState().settings?.userName || '';
    if (!nextName) {
      userNameInput.value = prevName;
      return;
    }
    if (nextName === prevName) return;
    updateSettings({ userName: nextName });
    if (typeof ctx.showToast === 'function') {
      ctx.showToast(`称呼已更新为「${nextName}」`, 'success');
    }
    if (typeof ctx.refresh === 'function') ctx.refresh();
  }

  if (userNameInput) {
    userNameInput.addEventListener('blur', commitUserName);
    userNameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        userNameInput.blur();
      }
    });
  }

  // Settings: JSON file import
  const fileInput = rootEl.querySelector('[data-import-file]');
  if (fileInput) {
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      fileInput.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        const preview = parseSnapshot(text);
        if (!rootEl.isConnected) return;
        ctx.openModal({
          title: '恢复训练备份？',
          subtitle: `备份包含 ${preview.workouts.length} 次训练和 ${preview.templates.length} 套计划`,
          bodyHTML: '<p>将替换本机的训练历史、进行中的训练、计划、签到和设置。此操作不可撤销。</p>',
          footerHTML: '<button class="btn btn--ghost" data-confirm-cancel>取消</button><button class="btn btn--primary" data-confirm-ok>确认恢复</button>',
          onBind(sheet, { close }) {
            sheet.querySelector('[data-confirm-cancel]').onclick = close;
            sheet.querySelector('[data-confirm-ok]').onclick = () => {
              const res = importDataJSON(text);
              if (!res.ok) return ctx.showToast(res.error, 'error');
              close();
              ctx.showToast(`已恢复 ${res.workoutsCount} 次训练与 ${res.templatesCount} 套计划`, 'success');
            };
          },
        });
      } catch {
        ctx.showToast('无法读取备份，请检查文件及版本。原记录未修改。', 'error');
      }
    });
  }

  // Delegated click handler on .view-root
  rootEl.addEventListener('click', (e) => {
    // Segmented sub-tab switch
    const subTabBtn = e.target.closest('[data-subtab]');
    if (subTabBtn) {
      const nextTab = subTabBtn.dataset.subtab;
      if (nextTab && nextTab !== activeSubTab) {
        activeSubTab = nextTab;
        confirmDeleteTemplateId = null;
        renderLibraryView(container, ctx);
      }
      return;
    }

    // Exercise muscle filter chip
    const muscleChip = e.target.closest('[data-filter-muscle]');
    if (muscleChip) {
      exerciseMuscle = muscleChip.dataset.filterMuscle || 'all';
      renderLibraryView(container, ctx);
      return;
    }

    // Exercise equipment filter pill
    const equipChip = e.target.closest('[data-filter-equipment]');
    if (equipChip) {
      exerciseEquipment = equipChip.dataset.filterEquipment || 'all';
      renderLibraryView(container, ctx);
      return;
    }

    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.action;

    // Plans actions
    if (action === 'open-routine-builder') {
      openRoutineBuilderModal(ctx, null);
      return;
    }

    if (action === 'start-template') {
      const tplId = actionEl.dataset.tplId;
      if (tplId && typeof ctx.startWorkout === 'function') {
        ctx.startWorkout(tplId);
      }
      return;
    }

    if (action === 'edit-tpl') {
      const tplId = actionEl.dataset.tplId;
      const tpl = templates.find((t) => t.id === tplId);
      if (tpl) openRoutineBuilderModal(ctx, tpl);
      return;
    }

    if (action === 'ask-delete-tpl') {
      confirmDeleteTemplateId = actionEl.dataset.tplId || null;
      renderLibraryView(container, ctx);
      return;
    }

    if (action === 'cancel-delete-tpl') {
      confirmDeleteTemplateId = null;
      renderLibraryView(container, ctx);
      return;
    }

    if (action === 'confirm-delete-tpl') {
      const tplId = actionEl.dataset.tplId;
      if (tplId && deleteTemplate(tplId)) {
        confirmDeleteTemplateId = null;
        if (typeof ctx.showToast === 'function') {
          ctx.showToast('已删除自定义计划', 'default');
        }
        if (typeof ctx.refresh === 'function') {
          ctx.refresh();
        } else {
          renderLibraryView(container, ctx);
        }
      }
      return;
    }

    // Exercises actions
    if (action === 'reset-ex-filters') {
      exerciseSearch = '';
      exerciseMuscle = 'all';
      exerciseEquipment = 'all';
      renderLibraryView(container, ctx);
      return;
    }

    if (action === 'start-single-exercise') {
      const exId = actionEl.dataset.exId;
      const meta = EXERCISE_MAP[exId];
      if (!meta || typeof ctx.startWorkout !== 'function') return;
      ctx.startWorkout({
        name: `${meta.name} · 单动作专项`,
        subtitle: `${MUSCLE_GROUP_MAP[meta.muscle]?.label || ''}专项强化`,
        focus: MUSCLE_GROUP_MAP[meta.muscle]?.label || '专项训练',
        accent: 'vermilion',
        exercises: [
          {
            exerciseId: meta.id,
            targetSets: meta.defaultSets || 3,
            targetReps: meta.defaultReps || 10,
            targetWeight: meta.defaultWeight || 0,
            restSec: meta.type === 'strength' ? 90 : 45,
          },
        ],
      });
      return;
    }

    // Settings actions
    if (action === 'save-username') {
      commitUserName();
      return;
    }

    if (action === 'goal-dec' || action === 'goal-inc') {
      const cur = Math.min(7, Math.max(2, Number(getState().settings?.weeklyGoal) || 4));
      const next = action === 'goal-dec' ? Math.max(2, cur - 1) : Math.min(7, cur + 1);
      if (next !== cur) {
        updateSettings({ weeklyGoal: next });
        if (typeof ctx.showToast === 'function') {
          ctx.showToast(`每周目标已调整为 ${next} 天/周`, 'success');
        }
        if (typeof ctx.refresh === 'function') {
          ctx.refresh();
        } else {
          renderLibraryView(container, ctx);
        }
      }
      return;
    }

    if (action === 'set-theme') {
      const nextTheme = actionEl.dataset.themeVal === 'dark' ? 'dark' : 'light';
      updateSettings({ theme: nextTheme });
      if (typeof ctx.applyTheme === 'function') {
        ctx.applyTheme(nextTheme);
      }
      if (typeof ctx.showToast === 'function') {
        ctx.showToast(nextTheme === 'dark' ? '已切换至黑曜哑光 Dark 模式' : '已切换至暖白石膏 Light 模式', 'default');
      }
      renderLibraryView(container, ctx);
      return;
    }

    if (action === 'toggle-sound') {
      const nextSound = !(getState().settings?.soundEnabled !== false);
      updateSettings({ soundEnabled: nextSound });
      if (typeof ctx.showToast === 'function') {
        ctx.showToast(nextSound ? '已开启打卡与计时轻音效' : '已关闭轻音效（静音模式）', 'default');
      }
      renderLibraryView(container, ctx);
      return;
    }

    if (action === 'export-json') {
      try {
        const json = exportDataJSON();
        const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `kinetic-backup-${getTodayDateKey()}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        if (typeof ctx.showToast === 'function') {
          ctx.showToast('备份文件已导出下载', 'success');
        }
      } catch (err) {
        if (typeof ctx.showToast === 'function') {
          ctx.showToast(`导出失败：${err.message}`, 'ochre');
        }
      }
      return;
    }

    if (action === 'trigger-import-json') {
      fileInput?.click();
      return;
    }

    if (action === 'ask-reset-demo') {
      if (typeof ctx.openModal !== 'function') {
        resetDemoData();
        ctx.refresh?.();
        return;
      }
      ctx.openModal({
        title: '恢复丰富示例数据',
        subtitle: '将用 12 周完整示例数据替换当前记录',
        bodyHTML: `
          <p class="text-secondary" style="font-size:var(--text-sm);line-height:1.6">
            恢复后将载入过去 12 周的渐进力量训练、主动休整日、PR 纪录与成就进度，方便完整体验热力图、肌群图谱与趋势图表。你当前的本地数据将被覆盖。
          </p>
        `,
        footerHTML: `
          <button type="button" class="btn btn--ghost" data-confirm-cancel>取消</button>
          <button type="button" class="btn btn--primary" data-confirm-ok>确认恢复示例数据</button>
        `,
        onBind(rootArg) {
          const sheet = resolveModalRoot(rootArg);
          sheet.addEventListener('click', (ev) => {
            if (ev.target.closest('[data-confirm-cancel]')) {
              ctx.closeModal();
            } else if (ev.target.closest('[data-confirm-ok]')) {
              if (!resetDemoData()) return ctx.showToast('恢复失败，已保留原记录', 'error');
              ctx.closeModal();
              ctx.showToast?.('已恢复 12 周完整示例数据', 'success');
              ctx.refresh?.();
            }
          });
        },
      });
      return;
    }

    if (action === 'ask-clear-all') {
      if (typeof ctx.openModal !== 'function') {
        clearAllData();
        ctx.refresh?.();
        return;
      }
      ctx.openModal({
        title: '清空全部训练数据',
        subtitle: '此操作不可撤销，建议先导出 JSON 备份',
        bodyHTML: `
          <p class="text-secondary" style="font-size:var(--text-sm);line-height:1.6">
            确定要清空所有历史训练记录、每日签到与成就进度吗？内置的 6 套科学训练计划与你的外观设置将会保留。
          </p>
        `,
        footerHTML: `
          <button type="button" class="btn btn--ghost" data-confirm-cancel>先等等</button>
          <button type="button" class="btn btn--danger" data-confirm-ok>确认清空全部数据</button>
        `,
        onBind(rootArg) {
          const sheet = resolveModalRoot(rootArg);
          sheet.addEventListener('click', (ev) => {
            if (ev.target.closest('[data-confirm-cancel]')) {
              ctx.closeModal();
            } else if (ev.target.closest('[data-confirm-ok]')) {
              if (!clearAllData()) return ctx.showToast('清空失败，已保留原记录', 'error');
              ctx.closeModal();
              ctx.showToast?.('已清空全部训练记录，随时重新启程', 'default');
              ctx.refresh?.();
            }
          });
        },
      });
    }
  });
}
