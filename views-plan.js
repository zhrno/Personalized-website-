/* Calendar & planner + Reminders */
import {
  S, esc, icon, uid, todayKey, ymd, addDays, parseYmd, fmtDate, fmtTime, relDay,
  daysInMonth, monthKey, DAYS, DAYS_SHORT, MONTHS, taskDueKey, taskIsOverdue, sortTasks,
  openModal, closeModal, confirmDialog, toast, save, hooks, validateForm, formData,
  field, emptyState, UI, TASK_PRIORITY
} from './core.js';

/* ------------------------------- calendar -------------------------------- */
function eventsFor(k) { return S.events.filter((e) => e.date === k).sort((a, b) => (a.start || '99') < (b.start || '99') ? -1 : 1); }
function tasksFor(k) { return sortTasks(S.tasks.filter((t) => taskDueKey(t) === k)); }

function monthGrid() {
  const y = UI.calMonth.getFullYear(), m = UI.calMonth.getMonth();
  const first = new Date(y, m, 1);
  const fd = S.settings.firstDay ?? 1;
  const lead = (first.getDay() - fd + 7) % 7;
  const total = daysInMonth(y, m);
  const today = todayKey();
  const cells = [];
  for (let i = 0; i < lead; i++) {
    const d = new Date(y, m, -lead + i + 1);
    cells.push({ date: d, out: true });
  }
  for (let d = 1; d <= total; d++) cells.push({ date: new Date(y, m, d), out: false });
  while (cells.length % 7 !== 0) {
    const last = cells[cells.length - 1].date;
    cells.push({ date: addDays(last, 1), out: true });
  }
  const dow = Array.from({ length: 7 }, (_, i) => DAYS_SHORT[(fd + i) % 7]);
  return `<div class="cal-grid" style="margin-bottom:6px">${dow.map((d) => `<div class="cal-dow">${d}</div>`).join('')}</div>
  <div class="cal-grid">${cells.map((c) => {
    const k = ymd(c.date);
    const ev = eventsFor(k).length;
    const tk = tasksFor(k).filter((t) => !t.completed).length;
    const dots = Math.min(ev + tk, 3);
    return `<button class="cal-cell ${c.out ? 'out' : ''} ${k === today ? 'today' : ''} ${k === UI.calSel ? 'sel' : ''}" data-act="cal-select" data-date="${k}" aria-label="${esc(fmtDate(k, { long: true }))}">
      <span>${c.date.getDate()}</span>
      ${dots ? `<span class="cal-dots">${Array.from({ length: dots }, () => '<i></i>').join('')}</span>` : ''}
    </button>`;
  }).join('')}</div>`;
}

function weekView() {
  const start = new Date(UI.calSel ? parseYmd(UI.calSel) : new Date());
  const fd = S.settings.firstDay ?? 1;
  const ws = addDays(start, -((start.getDay() - fd + 7) % 7));
  const today = todayKey();
  const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  return `<div class="week-strip">
    ${days.map((d) => {
      const k = ymd(d);
      const count = eventsFor(k).length + tasksFor(k).filter((t) => !t.completed).length;
      return `<button class="week-day ${k === today ? 'today' : ''} ${k === UI.calSel ? 'sel' : ''}" data-act="cal-select" data-date="${k}">
        <div class="wd-dow">${DAYS_SHORT[d.getDay()].slice(0, 2)}</div>
        <div class="wd-num">${d.getDate()}</div>
        <div class="wd-dot" style="${count ? '' : 'opacity:0'}"></div>
      </button>`;
    }).join('')}
  </div>
  ${days.map((d) => {
    const k = ymd(d);
    const evs = eventsFor(k), tks = tasksFor(k);
    if (!evs.length && !tks.length) return '';
    return `<div style="margin-bottom:14px">
      <div class="section-label" style="margin-top:6px">${esc(relDay(k))} · ${esc(fmtDate(k, { medium: true }))}</div>
      <div class="card" style="padding:8px">
        ${evs.map((e) => `<div class="list-item"><div style="width:52px;flex:none" class="xs muted mono">${esc(e.start ? fmtTime(e.start) : 'All day')}</div>
          <div class="li-main" data-act="event-edit" data-id="${esc(e.id)}" role="button" tabindex="0"><div class="li-title">${esc(e.title)}</div>
          <div class="li-sub">${e.end ? `<span>until ${esc(fmtTime(e.end))}</span>` : '<span>Event</span>'}</div></div></div>`).join('')}
        ${tks.map((t) => `<div class="list-item ${t.completed ? 'done' : ''}">
          <button class="check" data-act="task-toggle" data-id="${esc(t.id)}" aria-checked="${!!t.completed}">${icon('check', 13)}</button>
          <div class="li-main" data-act="task-edit" data-id="${esc(t.id)}" role="button" tabindex="0"><div class="li-title">${esc(t.title)}</div>
          <div class="li-sub"><span class="badge badge-${esc(t.priority || 'medium')}">${esc((TASK_PRIORITY[t.priority] || TASK_PRIORITY.medium).label)}</span><span>Task</span></div></div>
        </div>`).join('')}
      </div></div>`;
  }).join('') || emptyState({ iconName: 'calendar', title: 'A clear week', body: 'No events or task deadlines in this week.' })}`;
}

function dayAgenda(k) {
  const evs = eventsFor(k);
  const tks = tasksFor(k);
  const items = evs.map((e) => ({ type: 'event', time: e.start || '', data: e }))
    .concat(tks.map((t) => ({ type: 'task', time: t.due && String(t.due).length > 10 ? String(t.due).slice(11, 16) : '23:59', data: t })))
    .sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));

  return `<section class="card">
    <div class="card-head">
      <h3>${icon('clock', 15)} ${esc(relDay(k) === 'Today' || relDay(k) === 'Tomorrow' || relDay(k) === 'Yesterday' ? relDay(k) : fmtDate(k, { medium: true }))}</h3>
      <button class="card-link" data-act="event-new" data-date="${k}">${icon('plus', 13)} Event</button>
    </div>
    ${items.length ? `<div class="timeline">${items.map((it) => {
      if (it.type === 'event') {
        const e = it.data;
        return `<div class="tl-item"><div class="tl-time">${esc(e.start ? fmtTime(e.start) + (e.end ? ' – ' + fmtTime(e.end) : '') : 'All day')}</div>
          <div class="li-title mt-1" data-act="event-edit" data-id="${esc(e.id)}" role="button" tabindex="0" style="cursor:pointer">${esc(e.title)}</div>
          ${e.notes ? `<div class="xs muted mt-1">${esc(e.notes)}</div>` : ''}</div>`;
      }
      const t = it.data;
      return `<div class="tl-item ${t.completed ? 'past' : ''}">
        <div class="tl-time">${esc(it.time === '23:59' ? 'No time set' : fmtTime(it.time))}</div>
        <div class="row mt-1" style="gap:8px">
          <button class="check square" data-act="task-toggle" data-id="${esc(t.id)}" aria-checked="${!!t.completed}" aria-label="Toggle ${esc(t.title)}">${icon('check', 12)}</button>
          <span class="${t.completed ? 'muted' : ''}" data-act="task-edit" data-id="${esc(t.id)}" role="button" tabindex="0" style="font-size:14px;${t.completed ? 'text-decoration:line-through' : ''}">${esc(t.title)}</span>
        </div>
      </div>`;
    }).join('')}</div>` : emptyState({ iconName: 'inbox', title: 'Nothing on this day', body: 'Add an event, or set a task due date to see it here.', action: `<button class="btn btn-ghost btn-sm" data-act="event-new" data-date="${k}">${icon('plus', 14)} Add event</button>` })}
  </section>`;
}

export function renderCalendar() {
  const y = UI.calMonth.getFullYear(), m = UI.calMonth.getMonth();
  const title = `${MONTHS[m]} ${y}`;
  const html = `
    <div class="page-head">
      <div class="row-between">
        <div><h1 class="h1">Calendar</h1><p>Events, deadlines and your daily plan</p></div>
        <button class="btn btn-primary btn-sm" data-act="event-new">${icon('plus', 15)} Event</button>
      </div>
    </div>
    <div class="segmented" style="margin-bottom:14px">
      ${[['month', 'Month'], ['week', 'Week'], ['day', 'Day']].map(([v, l]) => `<button data-act="cal-mode" data-mode="${v}" class="${UI.calMode === v ? 'active' : ''}">${l}</button>`).join('')}
    </div>
    ${UI.calMode === 'month' ? `
      <div class="card" style="margin-bottom:12px">
        <div class="cal-head">
          <button class="icon-btn" data-act="cal-prev" aria-label="Previous month">${icon('left', 18)}</button>
          <div class="cal-title">${esc(title)}</div>
          <button class="icon-btn" data-act="cal-next" aria-label="Next month">${icon('right', 18)}</button>
        </div>
        ${monthGrid()}
        <button class="btn btn-ghost btn-sm btn-block mt-3" data-act="cal-today">Jump to today</button>
      </div>
      ${dayAgenda(UI.calSel)}
    ` : ''}
    ${UI.calMode === 'week' ? `<div class="card" style="margin-bottom:12px">
        <div class="cal-head">
          <button class="icon-btn" data-act="cal-prev" aria-label="Previous week">${icon('left', 18)}</button>
          <div class="cal-title">Week of ${esc(fmtDate(ymd(addDays(parseYmd(UI.calSel), -((parseYmd(UI.calSel).getDay() - (S.settings.firstDay ?? 1) + 7) % 7))), { medium: true }))}</div>
          <button class="icon-btn" data-act="cal-next" aria-label="Next week">${icon('right', 18)}</button>
        </div>
      </div>${weekView()}` : ''}
    ${UI.calMode === 'day' ? `
      <div class="card" style="margin-bottom:12px">
        <div class="cal-head">
          <button class="icon-btn" data-act="cal-prev" aria-label="Previous day">${icon('left', 18)}</button>
          <div class="cal-title">${esc(fmtDate(UI.calSel, { long: true }))}</div>
          <button class="icon-btn" data-act="cal-next" aria-label="Next day">${icon('right', 18)}</button>
        </div>
      </div>
      ${dayAgenda(UI.calSel)}` : ''}
    <p class="xs muted center mt-4">Tasks with a due date appear on the calendar automatically.</p>`;
  return { html, mount() { } };
}

export function openEventModal(id, date) {
  const e = id ? S.events.find((x) => x.id === id) : null;
  openModal({
    title: e ? 'Edit event' : 'New event',
    body: `<form id="eventForm" data-form="event">
      <input type="hidden" name="id" value="${esc(e ? e.id : '')}" />
      ${field('Title', `<input type="text" name="title" required value="${esc(e ? e.title : '')}" placeholder="e.g. Dentist, Deep work block" autocomplete="off" />`)}
      ${field('Date', `<input type="date" name="date" required value="${esc(e ? e.date : (date || UI.calSel || todayKey()))}" />`)}
      <div class="field-row">
        ${field('Start', `<input type="time" name="start" value="${esc(e ? e.start || '' : '')}" />`)}
        ${field('End', `<input type="time" name="end" value="${esc(e ? e.end || '' : '')}" />`)}
      </div>
      ${field('Notes', `<textarea name="notes" placeholder="Location, agenda, anything useful">${esc(e ? e.notes || '' : '')}</textarea>`)}
      ${field('Reminder', `<input type="datetime-local" name="reminderAt" value="${esc(e && e.reminderAt ? e.reminderAt : '')}" />`, { hint: 'Optional. Appears in Reminders.' })}
    </form>`,
    footer: `${e ? `<button class="btn btn-danger" data-act="event-delete" data-id="${esc(e.id)}">${icon('trash', 15)}</button>` : ''}
      <button class="btn btn-ghost" data-act="close-modal">Cancel</button>
      <button class="btn btn-primary" data-act="event-save">${e ? 'Save changes' : 'Add event'}</button>`
  });
}

export const actions = {
  'cal-mode': (el) => { UI.calMode = el.dataset.mode; hooks.render(); },
  'cal-select': (el) => { UI.calSel = el.dataset.date; UI.calMonth = new Date(parseYmd(el.dataset.date).getFullYear(), parseYmd(el.dataset.date).getMonth(), 1); hooks.render(); },
  'cal-prev': () => {
    if (UI.calMode === 'month') UI.calMonth = new Date(UI.calMonth.getFullYear(), UI.calMonth.getMonth() - 1, 1);
    else if (UI.calMode === 'week') UI.calSel = ymd(addDays(parseYmd(UI.calSel), -7));
    else UI.calSel = ymd(addDays(parseYmd(UI.calSel), -1));
    hooks.render();
  },
  'cal-next': () => {
    if (UI.calMode === 'month') UI.calMonth = new Date(UI.calMonth.getFullYear(), UI.calMonth.getMonth() + 1, 1);
    else if (UI.calMode === 'week') UI.calSel = ymd(addDays(parseYmd(UI.calSel), 7));
    else UI.calSel = ymd(addDays(parseYmd(UI.calSel), 1));
    hooks.render();
  },
  'cal-today': () => { UI.calSel = todayKey(); UI.calMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1); hooks.render(); },
  'event-new': (el) => openEventModal(null, el.dataset.date),
  'event-edit': (el) => openEventModal(el.dataset.id),
  'event-save': () => {
    const form = document.querySelector('#eventForm');
    if (!form || !validateForm(form)) return;
    const d = formData(form);
    const payload = { title: d.title, date: d.date, start: d.start || '', end: d.end || '', notes: d.notes || '', reminderAt: d.reminderAt || '' };
    if (d.id) {
      const e = S.events.find((x) => x.id === d.id);
      if (e) Object.assign(e, payload);
      toast('Event updated');
    } else {
      S.events.push({ id: uid('ev'), ...payload, createdAt: Date.now() });
      toast('Event added');
    }
    save(); closeModal(); hooks.render();
  },
  'event-delete': (el) => {
    const id = el.dataset.id;
    const e = S.events.find((x) => x.id === id);
    if (!e) return;
    confirmDialog({
      title: 'Delete event?',
      body: `"${e.title}" will be removed from your calendar.`,
      confirmLabel: 'Delete',
      onConfirm: () => { S.events = S.events.filter((x) => x.id !== id); save(); closeModal(); hooks.render(); toast('Event deleted'); }
    });
  }
};

export const forms = {};

/* ------------------------------- reminders ------------------------------- */
export function collectReminders() {
  const out = [];
  S.tasks.forEach((t) => {
    if (t.completed) return;
    if (t.reminderAt) out.push({ id: 'task:' + t.id, kind: 'Task', title: t.title, at: t.reminderAt, done: false, refId: t.id, route: 'tasks' });
    else if (t.due) {
      const at = String(t.due).length > 10 ? t.due : t.due + 'T09:00';
      out.push({ id: 'taskdue:' + t.id, kind: 'Task due', title: t.title, at, done: false, refId: t.id, route: 'tasks', derived: true });
    }
  });
  S.events.forEach((e) => {
    if (e.reminderAt) out.push({ id: 'event:' + e.id, kind: 'Event', title: e.title, at: e.reminderAt, done: false, refId: e.id, route: 'calendar' });
  });
  S.reminders.forEach((r) => {
    out.push({ id: 'rem:' + r.id, kind: 'Custom', title: r.title, at: r.at, done: !!r.done, note: r.note || '', refId: r.id, route: 'reminders' });
  });
  return out.sort((a, b) => String(a.at).localeCompare(String(b.at)));
}

export function renderReminders() {
  const all = collectReminders();
  const now = new Date();
  const upcoming = all.filter((r) => !r.done && new Date(r.at) >= now).slice(0, 20);
  const dueNow = all.filter((r) => !r.done && new Date(r.at) < now).slice(-10).reverse();
  const done = all.filter((r) => r.done).slice(-10).reverse();
  const perm = ('Notification' in window) ? Notification.permission : 'unsupported';

  const row = (r) => `<div class="list-item">
    ${r.kind === 'Custom'
      ? `<button class="check" data-act="reminder-toggle" data-id="${esc(r.refId)}" aria-checked="${r.done}" aria-label="Mark done">${icon('check', 13)}</button>`
      : `<span style="width:22px;flex:none;display:grid;place-items:center;color:var(--muted)">${icon(r.kind === 'Event' ? 'calendar' : 'tasks', 15)}</span>`}
    <div class="li-main" data-act="goto" data-route="${esc(r.route)}" role="button" tabindex="0">
      <div class="li-title ${r.done ? 'muted' : ''}">${esc(r.title)}</div>
      <div class="li-sub">
        <span>${esc(r.kind)}</span><span class="dot-sep"></span>
        <span>${esc(fmtDate(String(r.at).slice(0, 10), { medium: true }))} · ${esc(fmtTime(String(r.at).slice(11, 16)))}</span>
        ${r.derived ? '<span>· from due date</span>' : ''}
      </div>
    </div>
    ${r.kind === 'Custom' ? `<button class="icon-btn" data-act="reminder-edit" data-id="${esc(r.refId)}" aria-label="Edit reminder">${icon('more', 17)}</button>` : ''}
  </div>`;

  const html = `
    <div class="page-head">
      <div class="row-between">
        <div><h1 class="h1">Reminders</h1><p>${all.filter((r) => !r.done).length} pending across your whole space</p></div>
        <button class="btn btn-primary btn-sm" data-act="reminder-new">${icon('plus', 15)} New</button>
      </div>
    </div>
    ${perm !== 'granted' ? `<div class="warn-box" style="margin-bottom:12px">${icon('bell', 16)}<div>
      <b>Device notifications are ${perm === 'denied' ? 'blocked' : 'not enabled'}.</b>
      ${perm === 'denied' ? 'Your browser is blocking them — enable notifications for this site in your browser settings. Everything still works inside the app.' : 'Allow notifications to get alerts while the app is open. They cannot be guaranteed when the app is closed, because this app has no server.'}
      ${perm === 'default' ? '<div class="mt-2"><button class="btn btn-sm btn-ghost" data-act="request-notifications">Allow notifications</button></div>' : ''}
    </div></div>` : `<div class="insight" style="margin-bottom:12px">${icon('bell', 16)}<div>Notifications are on. Alerts appear while this app is open in a tab or installed window.</div></div>`}
    ${dueNow.length ? `<div class="section-label">Due now</div><div class="card" style="padding:6px">${dueNow.map(row).join('')}</div>` : ''}
    <div class="section-label">Upcoming</div>
    ${upcoming.length ? `<div class="card" style="padding:6px">${upcoming.map(row).join('')}</div>` : emptyState({ iconName: 'bell', title: 'No reminders ahead', body: 'Set a reminder on a task or event, or add a standalone one.' })}
    ${done.length ? `<div class="section-label">Recently done</div><div class="card" style="padding:6px">${done.map(row).join('')}</div>` : ''}
    <p class="xs muted center mt-4">Reminders come from tasks, events and anything you add here.</p>`;
  return { html, mount() { } };
}

function openReminderModal(id) {
  const r = id ? S.reminders.find((x) => x.id === id) : null;
  openModal({
    title: r ? 'Edit reminder' : 'New reminder',
    body: `<form id="reminderForm" data-form="reminder">
      <input type="hidden" name="id" value="${esc(r ? r.id : '')}" />
      ${field('What to remember', `<input type="text" name="title" required value="${esc(r ? r.title : '')}" placeholder="e.g. Call the bank" autocomplete="off" />`)}
      ${field('When', `<input type="datetime-local" name="at" required value="${esc(r ? r.at : '')}" />`)}
      ${field('Note', `<textarea name="note" placeholder="Optional detail">${esc(r ? r.note || '' : '')}</textarea>`)}
    </form>`,
    footer: `${r ? `<button class="btn btn-danger" data-act="reminder-delete" data-id="${esc(r.id)}">${icon('trash', 15)}</button>` : ''}
      <button class="btn btn-ghost" data-act="close-modal">Cancel</button>
      <button class="btn btn-primary" data-act="reminder-save">${r ? 'Save' : 'Add reminder'}</button>`
  });
}

Object.assign(actions, {
  'reminder-new': () => openReminderModal(null),
  'reminder-edit': (el) => openReminderModal(el.dataset.id),
  'reminder-save': () => {
    const form = document.querySelector('#reminderForm');
    if (!form || !validateForm(form)) return;
    const d = formData(form);
    if (d.id) {
      const r = S.reminders.find((x) => x.id === d.id);
      if (r) { r.title = d.title; r.at = d.at; r.note = d.note || ''; }
      toast('Reminder updated');
    } else {
      S.reminders.push({ id: uid('rem'), title: d.title, at: d.at, note: d.note || '', done: false, createdAt: Date.now() });
      toast('Reminder added');
    }
    save(); closeModal(); hooks.render();
  },
  'reminder-toggle': (el) => {
    const r = S.reminders.find((x) => x.id === el.dataset.id);
    if (!r) return;
    r.done = !r.done;
    save(); hooks.render();
  },
  'reminder-delete': (el) => {
    const id = el.dataset.id;
    confirmDialog({
      title: 'Delete reminder?',
      body: 'This reminder will be removed.',
      confirmLabel: 'Delete',
      onConfirm: () => { S.reminders = S.reminders.filter((x) => x.id !== id); save(); closeModal(); hooks.render(); toast('Reminder deleted'); }
    });
  },
  'request-notifications': async () => {
    if (!('Notification' in window)) { toast('This browser has no notification support'); return; }
    const res = await Notification.requestPermission();
    if (res === 'granted') {
      S.settings.notifications.enabled = true;
      save();
      toast('Notifications enabled');
      hooks.render();
    } else {
      toast('Permission not granted — reminders still show inside the app');
      hooks.render();
    }
  }
});
