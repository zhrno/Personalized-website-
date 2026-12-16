/* Tasks — full task management */
import {
  S, esc, icon, uid, todayKey, ymd, addDays, parseYmd, fmtDate, fmtTime, relDay,
  sortTasks, taskIsOverdue, taskDueKey, TASK_PRIORITY, openModal, closeModal,
  confirmDialog, toast, save, hooks, UI, validateForm, formData, field, emptyState
} from './core.js';

const VIEWS = [
  { id: 'today', label: 'Today' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'all', label: 'All' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'completed', label: 'Completed' }
];

function matches(t, q) {
  if (!q) return true;
  const hay = [t.title, t.notes, t.category, (t.tags || []).join(' ')].join(' ').toLowerCase();
  return hay.includes(q.toLowerCase());
}

function inView(t) {
  const k = taskDueKey(t);
  const today = todayKey();
  switch (UI.taskView) {
    case 'today': return k === today || (t.completed && t.completedAt && ymd(new Date(t.completedAt)) === today);
    case 'upcoming': return !t.completed && k && k > today;
    case 'completed': return !!t.completed;
    case 'overdue': return taskIsOverdue(t);
    default: return true;
  }
}

function visibleTasks() {
  return sortTasks(S.tasks.filter((t) =>
    inView(t) &&
    (UI.taskCategory === 'all' || t.category === UI.taskCategory) &&
    matches(t, UI.taskQuery)
  ));
}

function taskRow(t) {
  const overdue = taskIsOverdue(t);
  const k = taskDueKey(t);
  const time = t.due && String(t.due).length > 10 ? fmtTime(String(t.due).slice(11, 16)) : '';
  return `<div class="list-item ${t.completed ? 'done' : ''}">
    <button class="check" data-act="task-toggle" data-id="${esc(t.id)}" aria-checked="${!!t.completed}" aria-label="${t.completed ? 'Mark incomplete' : 'Complete'}: ${esc(t.title)}">${icon('check', 13)}</button>
    <div class="li-main" data-act="task-edit" data-id="${esc(t.id)}" role="button" tabindex="0">
      <div class="li-title">${esc(t.title)}</div>
      <div class="li-sub">
        ${t.completed ? '<span class="badge badge-ok">Done</span>' : `<span class="badge badge-${esc(t.priority || 'medium')}">${esc((TASK_PRIORITY[t.priority] || TASK_PRIORITY.medium).label)}</span>`}
        ${k ? `<span style="${overdue ? 'color:var(--danger)' : ''}">${esc(relDay(k))}${time ? ' · ' + esc(time) : ''}${overdue ? ' · overdue' : ''}</span>` : '<span>No date</span>'}
        ${t.category ? `<span>· ${esc(t.category)}</span>` : ''}
        ${t.recurrence && t.recurrence !== 'none' ? `<span class="row" style="gap:3px">· ${icon('repeat', 11)} ${esc(t.recurrence)}</span>` : ''}
        ${(t.tags || []).length ? `<span>· ${esc((t.tags || []).join(', '))}</span>` : ''}
      </div>
    </div>
    <button class="icon-btn" data-act="task-edit" data-id="${esc(t.id)}" aria-label="Edit ${esc(t.title)}">${icon('more', 18)}</button>
  </div>`;
}

function listHTML() {
  const list = visibleTasks();
  if (!list.length) {
    const map = {
      today: ['Nothing due today', 'Tasks with today\'s date land here. Add one to get going.'],
      upcoming: ['Nothing scheduled ahead', 'Tasks with a future date will appear here.'],
      all: ['No tasks yet', 'Your first task is the hardest. Add it and the rest gets easier.'],
      overdue: ['Nothing overdue', 'You are on top of things. Keep it that way.'],
      completed: ['Nothing completed yet', 'Finished tasks collect here as proof of progress.']
    };
    const m = map[UI.taskView] || map.all;
    return emptyState({ iconName: 'tasks', title: m[0], body: m[1], action: `<button class="btn btn-primary btn-sm" data-act="task-new">${icon('plus', 15)} Add a task</button>` });
  }

  if (UI.taskView === 'upcoming' || UI.taskView === 'all') {
    const groups = new Map();
    list.forEach((t) => {
      const k = taskDueKey(t);
      const label = !k ? 'No date' : k === todayKey() ? 'Today' : k < todayKey() ? 'Overdue' : relDay(k);
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(t);
    });
    return Array.from(groups.entries()).map(([label, items]) =>
      `<div class="section-label" style="margin-top:16px">${esc(label)}</div><div class="list">${items.map(taskRow).join('')}</div>`
    ).join('');
  }
  return `<div class="list">${list.map(taskRow).join('')}</div>`;
}

export function renderTasks() {
  const cats = ['all'].concat(S.settings.categories.task || []);
  const html = `
    <div class="page-head">
      <div class="row-between">
        <div><h1 class="h1">My Tasks</h1><p>${S.tasks.filter((t) => !t.completed).length} open · ${S.tasks.filter((t) => t.completed).length} completed</p></div>
        <button class="btn btn-primary btn-sm" data-act="task-new">${icon('plus', 15)} New</button>
      </div>
    </div>
    <div class="segmented" style="margin-bottom:12px">
      ${VIEWS.map((v) => `<button data-act="task-view" data-view="${v.id}" class="${UI.taskView === v.id ? 'active' : ''}">${v.label}</button>`).join('')}
    </div>
    <div class="search-input-wrap" style="margin-bottom:10px">
      ${icon('search', 16)}
      <input type="search" id="taskSearch" placeholder="Search tasks, tags, notes" aria-label="Search tasks" value="${esc(UI.taskQuery)}" />
    </div>
    <div class="chip-row" style="margin-bottom:8px">
      ${cats.map((c) => `<button class="chip ${UI.taskCategory === c ? 'active' : ''}" data-act="task-cat" data-cat="${esc(c)}">${esc(c === 'all' ? 'All categories' : c)}</button>`).join('')}
    </div>
    <div id="taskList">${listHTML()}</div>`;

  return {
    html,
    mount(root) {
      const input = root.querySelector('#taskSearch');
      const box = root.querySelector('#taskList');
      input.addEventListener('input', () => {
        UI.taskQuery = input.value;
        box.innerHTML = listHTML();
      });
    }
  };
}

export function openTaskModal(id) {
  const t = id ? S.tasks.find((x) => x.id === id) : null;
  const due = t && t.due ? String(t.due) : '';
  const dueDate = due.slice(0, 10);
  const dueTime = due.length > 10 ? due.slice(11, 16) : '';
  const cats = S.settings.categories.task || [];

  openModal({
    title: t ? 'Edit task' : 'New task',
    wide: true,
    body: `<form id="taskForm" data-form="task">
      <input type="hidden" name="id" value="${esc(t ? t.id : '')}" />
      ${field('Title', `<input type="text" name="title" required value="${esc(t ? t.title : '')}" placeholder="What needs doing?" autocomplete="off" />`)}
      ${field('Description', `<textarea name="notes" placeholder="Any detail worth keeping (optional)">${esc(t ? t.notes || '' : '')}</textarea>`)}
      <div class="field-row">
        ${field('Due date', `<input type="date" name="dueDate" value="${esc(dueDate)}" />`)}
        ${field('Due time', `<input type="time" name="dueTime" value="${esc(dueTime)}" />`)}
      </div>
      <div class="field-row">
        ${field('Priority', `<select name="priority">
          ${Object.keys(TASK_PRIORITY).map((p) => `<option value="${p}" ${t && t.priority === p ? 'selected' : (!t && p === 'medium' ? 'selected' : '')}>${TASK_PRIORITY[p].label}</option>`).join('')}
        </select>`)}
        ${field('Category', `<select name="category">
          ${cats.map((c) => `<option value="${esc(c)}" ${t && t.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
        </select>`)}
      </div>
      <div class="field-row">
        ${field('Repeats', `<select name="recurrence">
          ${[['none', 'Does not repeat'], ['daily', 'Every day'], ['weekly', 'Every week'], ['monthly', 'Every month']].map(([v, l]) => `<option value="${v}" ${t && t.recurrence === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select>`)}
        ${field('Tags', `<input type="text" name="tags" value="${esc(t ? (t.tags || []).join(', ') : '')}" placeholder="comma, separated" />`)}
      </div>
      ${field('Reminder', `<input type="datetime-local" name="reminderAt" value="${esc(t && t.reminderAt ? t.reminderAt : '')}" />`, { hint: 'Optional. Shown in Reminders; notifications appear when the app is open and permission is granted.' })}
    </form>`,
    footer: `${t ? `<button class="btn btn-danger" data-act="task-delete" data-id="${esc(t.id)}">${icon('trash', 15)}</button>` : ''}
      <button class="btn btn-ghost" data-act="close-modal">Cancel</button>
      <button class="btn btn-primary" data-act="task-save">${t ? 'Save changes' : 'Add task'}</button>`
  });
}

function saveTask() {
  const form = document.querySelector('#taskForm');
  if (!form || !validateForm(form)) return;
  const d = formData(form);
  const id = d.id;
  const due = d.dueDate ? (d.dueTime ? `${d.dueDate}T${d.dueTime}` : d.dueDate) : '';
  const tags = String(d.tags || '').split(',').map((s) => s.trim()).filter(Boolean);
  const payload = {
    title: d.title,
    notes: d.notes || '',
    due: due || '',
    priority: d.priority || 'medium',
    category: d.category || '',
    recurrence: d.recurrence || 'none',
    tags,
    reminderAt: d.reminderAt || ''
  };
  if (id) {
    const t = S.tasks.find((x) => x.id === id);
    if (t) Object.assign(t, payload);
    toast('Task updated');
  } else {
    S.tasks.unshift({ id: uid('task'), ...payload, completed: false, completedAt: null, createdAt: Date.now() });
    if (!payload.due && UI.taskView !== 'all' && UI.taskView !== 'completed') UI.taskView = 'all';
    toast('Task added');
  }
  save();
  closeModal();
  hooks.render();
}

function nextOccurrence(t) {
  const base = t.due ? parseYmd(String(t.due).slice(0, 10)) : new Date();
  let next = new Date(base);
  if (t.recurrence === 'daily') next = addDays(base, 1);
  else if (t.recurrence === 'weekly') next = addDays(base, 7);
  else if (t.recurrence === 'monthly') {
    const d = new Date(base);
    const day = d.getDate();
    d.setMonth(d.getMonth() + 1);
    if (d.getDate() < day) d.setDate(0);
    next = d;
  }
  const time = t.due && String(t.due).length > 10 ? String(t.due).slice(11, 16) : '';
  const dueStr = ymd(next) + (time ? 'T' + time : '');
  return { ...t, id: uid('task'), completed: false, completedAt: null, createdAt: Date.now(), due: dueStr, reminderAt: '' };
}

export const actions = {
  'task-new': () => openTaskModal(null),
  'task-edit': (el) => openTaskModal(el.dataset.id),
  'task-save': () => saveTask(),
  'task-view': (el) => { UI.taskView = el.dataset.view; hooks.render(); },
  'task-cat': (el) => { UI.taskCategory = el.dataset.cat; hooks.render(); },
  'task-toggle': (el) => {
    const t = S.tasks.find((x) => x.id === el.dataset.id);
    if (!t) return;
    t.completed = !t.completed;
    t.completedAt = t.completed ? Date.now() : null;
    if (t.completed && t.recurrence && t.recurrence !== 'none') {
      S.tasks.unshift(nextOccurrence(t));
      toast('Done — next one scheduled');
    } else {
      toast(t.completed ? 'Task completed' : 'Task reopened');
    }
    save();
    hooks.render();
  },
  'task-delete': (el) => {
    const id = el.dataset.id;
    const t = S.tasks.find((x) => x.id === id);
    if (!t) return;
    confirmDialog({
      title: 'Delete task?',
      body: `"${t.title}" will be removed permanently from this device.`,
      confirmLabel: 'Delete',
      onConfirm: () => {
        S.tasks = S.tasks.filter((x) => x.id !== id);
        save(); hooks.render(); toast('Task deleted');
      }
    });
  }
};

export const forms = {};
