/* Home — personal dashboard */
import {
  S, esc, icon, todayKey, ymd, addDays, fmtDate, fmtTime, relDay, money,
  tasksDueOn, sortTasks, taskIsOverdue, taskDueKey, goalProgress,
  monthTotals, monthBudget, monthKey, pct, clamp, progressRing,
  emptyState, openModal, confirmDialog, toast, save, uid, hooks, TASK_PRIORITY
} from './core.js';

const THOUGHTS = [
  { text: 'Simplicity is a prerequisite for reliability.', by: 'Edsger W. Dijkstra' },
  { text: 'The best way to predict the future is to invent it.', by: 'Alan Kay' },
  { text: 'You do not rise to the level of your goals. You fall to the level of your systems.', by: 'James Clear' },
  { text: 'Amateurs sit and wait for inspiration; the rest of us just get up and go to work.', by: 'Stephen King' },
  { text: 'A calm surface hides a lot of small, steady work. Do the small work.' },
  { text: 'The day is not too short. The list is too long. Cut it.' },
  { text: 'One honest hour beats a whole day of pretending to be busy.' },
  { text: 'Finish one thing before you start the next. Momentum lives in finished things.' },
  { text: 'What you do every day matters more than what you do once in a while.' },
  { text: 'Leave tomorrow a note, not a mess.' },
  { text: 'Slow is smooth. Smooth is fast.' },
  { text: 'Protect the first hour. The rest of the day tends to follow it.' },
  { text: 'Small, boring, repeated. That is what most progress looks like from inside.' },
  { text: 'If it is not written down, it is a wish.' },
  { text: 'Rest is part of the plan, not a break from it.' },
  { text: 'The best time to review is before you decide, not after.' },
  { text: 'Say no to one thing today and see how much room appears.' },
  { text: 'Measure honestly, or the numbers will flatter you.' },
  { text: 'Do the hardest thing while your attention is still whole.' },
  { text: 'Perfection is achieved not when there is nothing more to add, but when there is nothing left to take away.', by: 'Antoine de Saint-Exupéry' },
  { text: 'You cannot edit a blank page. Start badly if you must.' },
  { text: 'Money is quieter when it is tracked.' },
  { text: 'A habit is a decision you only have to make once.' },
  { text: 'Look at the week, not the day, when you feel behind.' }
];

const WIDGETS = [
  { id: 'overview', label: "Today's Overview" },
  { id: 'priorities', label: "Today's Priorities" },
  { id: 'events', label: 'Upcoming events & deadlines' },
  { id: 'habits', label: 'Habit progress' },
  { id: 'goals', label: 'Personal goals' },
  { id: 'quicknote', label: 'Quick note' },
  { id: 'inspiration', label: 'Daily thought' },
  { id: 'finance', label: 'Financial snapshot' }
];
const DEFAULT_ORDER = WIDGETS.map((w) => w.id);

function dashboardOrder() {
  const saved = (S.settings.dashboardOrder || []).filter((id) => DEFAULT_ORDER.includes(id));
  return saved.concat(DEFAULT_ORDER.filter((id) => !saved.includes(id)));
}

function thoughtOfDay() {
  const start = new Date(new Date().getFullYear(), 0, 0);
  const day = Math.floor((new Date() - start) / 86400000);
  return THOUGHTS[day % THOUGHTS.length];
}

function priorityTasks() {
  const t = todayKey();
  const open = S.tasks.filter((x) => !x.completed);
  const todayOrLate = open.filter((x) => taskDueKey(x) === t || taskIsOverdue(x));
  const rest = sortTasks(open.filter((x) => !todayOrLate.includes(x)));
  return sortTasks(todayOrLate).concat(rest).slice(0, 3);
}

function upcomingItems() {
  const t = todayKey();
  const horizon = ymd(addDays(new Date(), 14));
  const evs = S.events
    .filter((e) => e.date >= t && e.date <= horizon)
    .map((e) => ({ kind: 'event', title: e.title, date: e.date, time: e.start || '', id: e.id }));
  const deadlines = S.tasks
    .filter((x) => !x.completed && taskDueKey(x) && taskDueKey(x) >= t && taskDueKey(x) <= horizon)
    .map((x) => ({ kind: 'task', title: x.title, date: taskDueKey(x), time: x.due && String(x.due).length > 10 ? String(x.due).slice(11, 16) : '', id: x.id }));
  return evs.concat(deadlines)
    .sort((a, b) => (a.date + (a.time || '99:99')).localeCompare(b.date + (b.time || '99:99')))
    .slice(0, 5);
}

function widget(id, title, iconName, body, route, linkText) {
  return `<section class="card" data-widget="${id}">
    <div class="card-head">
      <h3>${icon(iconName, 15)} ${esc(title)}</h3>
      ${route ? `<button class="card-link" data-act="goto" data-route="${route}">${esc(linkText || 'View all')} ${icon('right', 13)}</button>` : ''}
    </div>
    ${body}
  </section>`;
}

export function renderHome() {
  const hidden = new Set(S.settings.dashboardHidden || []);
  const show = (id) => !hidden.has(id);
  const t = todayKey();
  const name = (S.profile.name || 'there').split(' ')[0];

  const dueToday = tasksDueOn(t);
  const doneToday = dueToday.filter((x) => x.completed).length;
  const openToday = dueToday.filter((x) => !x.completed).length;
  const overdueCount = S.tasks.filter(taskIsOverdue).length;
  const scheduledHabits = S.habits.filter((h) => !(h.days || []).length || (h.days || []).includes(new Date().getDay()));
  const habitsDone = scheduledHabits.filter((h) => h.log[t]).length;
  const totalItems = dueToday.length + scheduledHabits.length;
  const doneItems = doneToday + habitsDone;

  const mt = monthTotals(monthKey());
  const budget = monthBudget(monthKey());
  const budgetLeft = budget - mt.expense;
  const budgetPct = budget ? clamp(Math.round((mt.expense / budget) * 100), 0, 999) : 0;

  const onboard = S.tasks.length === 0 && S.habits.length === 0 && S.events.length === 0 && S.notes.length === 0;

  const head = `<section class="greet">
    <h1 class="h1">${esc(greetingText())}, ${esc(name)}.</h1>
    <p class="greet-sub">${esc(subLine())}</p>
    <div class="greet-meta">
      <span>${icon('calendar', 13)}</span>
      <span>${esc(fmtDate(t, { long: true }))}</span>
      <span class="dot-sep"></span>
      <span class="mono" data-live-time>${esc(fmtTime(nowHM()))}</span>
    </div>
    ${S.settings.sample ? `<div class="mt-3"><span class="sample-flag">${icon('sparkle', 12)} Sample data — replace it with your own</span></div>` : ''}
  </section>`;

  const onboardCard = onboard ? `<section class="card pad-lg" style="margin-bottom:12px">
      <h2 class="h2" style="margin-bottom:6px">Start with one thing</h2>
      <p class="small muted" style="line-height:1.6;margin-bottom:14px">This is your private space — everything is stored on this device only. Add a task or a habit to begin, or explore with sample data you can clear at any time.</p>
      <div class="row wrap" style="gap:8px">
        <button class="btn btn-primary btn-sm" data-act="task-new">${icon('plus', 15)} Add a task</button>
        <button class="btn btn-ghost btn-sm" data-act="habit-new">${icon('habits', 15)} Add a habit</button>
        <button class="btn btn-ghost btn-sm" data-act="load-sample">Load sample data</button>
      </div>
    </section>` : '';

  const W = {};

  W.overview = widget('overview', "Today's Overview", 'analytics', `
      <div class="row" style="gap:18px;align-items:center">
        ${progressRing(doneItems, totalItems, { size: 74, label: 'today' })}
        <div class="grow">
          <div class="stat-grid">
            <div class="stat"><b>${doneToday}<span class="muted" style="font-size:13px;font-weight:500">/${dueToday.length}</span></b><span>Done</span></div>
            <div class="stat"><b>${openToday}</b><span>Remaining</span></div>
            <div class="stat"><b>${habitsDone}<span class="muted" style="font-size:13px;font-weight:500">/${scheduledHabits.length}</span></b><span>Habits</span></div>
          </div>
        </div>
      </div>
      ${overdueCount ? `<button class="warn-box mt-3" data-act="goto" data-route="tasks" style="width:100%;text-align:left;border:0">${icon('alert', 15)}<span>${overdueCount} task${overdueCount > 1 ? 's' : ''} overdue — review them</span></button>` : ''}
    `, 'tasks', 'Tasks');

  const prios = priorityTasks();
  W.priorities = widget('priorities', "Today's Priorities", 'target', prios.length ? `
      <div class="list">${prios.map((x) => `
        <div class="list-item">
          <button class="check" data-act="task-toggle" data-id="${esc(x.id)}" aria-checked="false" aria-label="Complete ${esc(x.title)}">${icon('check', 13)}</button>
          <div class="li-main" data-act="task-edit" data-id="${esc(x.id)}" role="button" tabindex="0">
            <div class="li-title">${esc(x.title)}</div>
            <div class="li-sub">
              <span class="badge badge-${esc(x.priority || 'medium')}">${esc((TASK_PRIORITY[x.priority] || TASK_PRIORITY.medium).label)}</span>
              ${x.due ? `<span style="${taskIsOverdue(x) ? 'color:var(--danger)' : ''}">${esc(relDay(taskDueKey(x)))}${String(x.due).length > 10 ? ' · ' + esc(fmtTime(String(x.due).slice(11, 16))) : ''}${taskIsOverdue(x) ? ' · overdue' : ''}</span>` : '<span>No date</span>'}
            </div>
          </div>
        </div>`).join('')}</div>
    ` : emptyState({ iconName: 'check', title: 'Nothing pressing', body: 'Add a task and it will show up here as one of your three priorities.' }), 'tasks', 'All tasks');

  const items = upcomingItems();
  W.events = widget('events', 'Upcoming', 'calendar', items.length ? `
      <div class="list">${items.map((x) => `
        <div class="list-item">
          <div style="width:52px;flex:none;text-align:center">
            <div class="xs muted strong" style="text-transform:uppercase;letter-spacing:.05em">${esc(['Today', 'Tomorrow'].includes(relDay(x.date)) ? relDay(x.date) : fmtDate(x.date, { short: true }))}</div>
            <div class="small mono muted">${esc(x.time ? fmtTime(x.time) : '')}</div>
          </div>
          <div class="li-main">
            <div class="li-title">${esc(x.title)}</div>
            <div class="li-sub">${x.kind === 'event' ? '<span>Event</span>' : '<span>Task deadline</span>'}</div>
          </div>
        </div>`).join('')}</div>
    ` : emptyState({ iconName: 'calendar', title: 'Nothing coming up', body: 'Events and deadlines for the next two weeks appear here.' }), 'calendar', 'Calendar');

  if (S.habits.length) {
    W.habits = widget('habits', 'Habit Progress', 'habits', `
      <div class="stack-sm">${scheduledHabits.slice(0, 5).map((h) => {
        const on = !!h.log[t];
        return `<button class="row" data-act="habit-toggle" data-id="${esc(h.id)}" style="width:100%;padding:8px 4px;border-radius:12px;text-align:left">
          <span class="check" aria-checked="${on}" style="pointer-events:none">${icon('check', 13)}</span>
          <span class="grow small ${on ? 'muted' : ''}" style="font-weight:520">${esc(h.name)}</span>
          <span class="xs muted">${on ? 'Done' : 'Tap to log'}</span>
        </button>`;
      }).join('')}</div>
      ${scheduledHabits.length ? `<div class="mt-3"><div class="row-between xs muted" style="margin-bottom:6px"><span>${habitsDone} of ${scheduledHabits.length} today</span><span>${pct(habitsDone, scheduledHabits.length)}%</span></div><div class="bar"><i style="width:${pct(habitsDone, scheduledHabits.length)}%"></i></div></div>` : ''}
    `, 'habits', 'Habits');
  }

  const activeGoals = S.goals.filter((g) => !g.completed).slice(0, 3);
  if (activeGoals.length) {
    W.goals = widget('goals', 'Personal Goals', 'goals', `
      <div class="stack">${activeGoals.map((g) => {
        const p = goalProgress(g);
        return `<div>
          <div class="row-between small" style="margin-bottom:6px"><span class="truncate" style="font-weight:520">${esc(g.title)}</span><span class="muted mono">${p}%</span></div>
          <div class="bar thin"><i style="width:${p}%"></i></div>
        </div>`;
      }).join('')}</div>
    `, 'goals', 'All goals');
  }

  W.quicknote = widget('quicknote', 'Quick Note', 'notes', `
      <form data-form="quick-note">
        <textarea name="body" placeholder="Get it out of your head…" style="min-height:72px" aria-label="Quick note"></textarea>
        <div class="row-between mt-2">
          <span class="xs muted">Saves into Notes &amp; Ideas</span>
          <button class="btn btn-primary btn-sm" type="submit">${icon('check', 14)} Save note</button>
        </div>
      </form>
    `, 'notes', 'Notes');

  const th = thoughtOfDay();
  W.inspiration = `<section class="card" data-widget="inspiration">
      <div class="row" style="align-items:flex-start;gap:12px">
        <span style="color:var(--accent);flex:none">${icon('sparkle', 18)}</span>
        <div>
          <p style="font-size:14.5px;line-height:1.6;letter-spacing:-.005em">${esc(th.text)}</p>
          <p class="xs muted mt-2">${th.by ? '— ' + esc(th.by) : 'Daily thought'}</p>
        </div>
      </div>
    </section>`;

  W.finance = widget('finance', 'Financial Snapshot', 'wallet', `
      <div class="stat-grid" style="margin-bottom:12px">
        <div class="stat"><b>${esc(money(mt.expense))}</b><span>Spent this month</span></div>
        <div class="stat"><b>${budget ? esc(money(Math.max(budgetLeft, 0))) : '—'}</b><span>${budget ? 'Budget left' : 'No budget set'}</span></div>
      </div>
      ${budget ? `<div class="bar thick"><i class="${budgetPct > 100 ? 'danger' : budgetPct > 80 ? 'warn' : ''}" style="width:${clamp(budgetPct, 0, 100)}%"></i></div>
      <div class="row-between xs muted mt-2"><span>${budgetPct}% of ${esc(money(budget))} used</span>${budgetPct > 100 ? '<span style="color:var(--danger)">Over budget</span>' : ''}</div>`
      : `<button class="btn btn-ghost btn-sm btn-block" data-act="goto" data-route="finance">Set a monthly budget</button>`}
    `, 'finance', 'Finance');

  const body = dashboardOrder()
    .filter((id) => show(id) && W[id])
    .map((id) => W[id])
    .join('');

  const foot = `<div class="row-between mt-4" style="padding:0 2px">
    <button class="card-link" data-act="customise-dashboard">${icon('settings', 14)} Customise widgets</button>
    <span class="xs muted">${S.settings.sample ? 'Sample data' : 'All data on this device'}</span>
  </div>`;

  return { html: head + onboardCard + body + foot, mount() { } };
}

function greetingText() {
  const h = new Date().getHours();
  if (h < 5) return 'Still up';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  if (h < 21) return 'Good evening';
  return 'Good night';
}
function subLine() {
  const open = S.tasks.filter((x) => !x.completed && taskDueKey(x) === todayKey()).length;
  if (open === 0) return 'Nothing due today. Make today count anyway.';
  if (open === 1) return 'One task on the list today. Make it count.';
  return `${open} tasks on the list today. Make today count.`;
}
function nowHM() {
  const d = new Date();
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

export const actions = {
  'customise-dashboard': () => {
    const hidden = new Set(S.settings.dashboardHidden || []);
    const order = dashboardOrder();
    const rows = order.map((id, i) => {
      const w = WIDGETS.find((x) => x.id === id);
      return `<div class="switch">
        <div class="grow">
          <div class="switch-label">${esc(w ? w.label : id)}</div>
        </div>
        <div class="row" style="gap:2px;flex:none">
          <button class="icon-btn" style="width:32px;height:32px" data-act="widget-up" data-widget="${id}" aria-label="Move up" ${i === 0 ? 'disabled style="opacity:.25"' : ''}>${icon('left', 15)}</button>
          <button class="icon-btn" style="width:32px;height:32px" data-act="widget-down" data-widget="${id}" aria-label="Move down" ${i === order.length - 1 ? 'disabled style="opacity:.25"' : ''}>${icon('right', 15)}</button>
          <button class="toggle" data-act="widget-toggle" data-widget="${id}" aria-checked="${!hidden.has(id)}" aria-label="${esc(w ? w.label : id)}"></button>
        </div>
      </div>`;
    }).join('');
    openModal({
      title: 'Dashboard widgets',
      body: `<p class="small muted" style="margin-bottom:10px">Reorder with the arrows, hide with the switch. Fewer widgets, calmer day.</p>${rows}`,
      footer: `<button class="btn btn-primary" data-act="close-modal">Done</button>`
    });
  },
  'widget-toggle': (el) => {
    const id = el.dataset.widget;
    const hidden = new Set(S.settings.dashboardHidden || []);
    const on = el.getAttribute('aria-checked') === 'true';
    if (on) hidden.add(id); else hidden.delete(id);
    el.setAttribute('aria-checked', String(!on));
    S.settings.dashboardHidden = Array.from(hidden);
    save();
    hooks.render();
  },
  'widget-up': (el) => {
    const order = dashboardOrder();
    const i = order.indexOf(el.dataset.widget);
    if (i <= 0) return;
    order.splice(i - 1, 0, order.splice(i, 1)[0]);
    S.settings.dashboardOrder = order;
    save();
    hooks.render();
    actions['customise-dashboard']();
  },
  'widget-down': (el) => {
    const order = dashboardOrder();
    const i = order.indexOf(el.dataset.widget);
    if (i < 0 || i >= order.length - 1) return;
    order.splice(i + 1, 0, order.splice(i, 1)[0]);
    S.settings.dashboardOrder = order;
    save();
    hooks.render();
    actions['customise-dashboard']();
  },
  'load-sample': () => {
    confirmDialog({
      title: 'Load sample data?',
      body: 'This adds clearly-labelled example tasks, habits, events, notes and transactions so you can see how everything works. You can clear all of it from Settings at any time.',
      confirmLabel: 'Load samples',
      danger: false,
      onConfirm: async () => {
        const { loadSample } = await import('./sample.js');
        loadSample();
        toast('Sample data loaded');
        hooks.render();
      }
    });
  }
};

export const forms = {
  'quick-note': (data, form) => {
    const body = String(data.body || '').trim();
    if (!body) { toast('Write something first'); return; }
    const firstLine = body.split('\n')[0].slice(0, 70);
    S.notes.unshift({
      id: uid('note'),
      title: firstLine || 'Quick note',
      body,
      category: (S.settings.categories.note || [])[0] || 'Ideas',
      tags: [],
      pinned: false,
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    save();
    form.reset();
    toast('Saved to Notes');
    hooks.render();
  }
};
