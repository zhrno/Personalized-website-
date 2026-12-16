/* =========================================================================
   Personal Life OS — application shell
   Router, drawer, quick actions, global search, notifications, PWA wiring.
   ========================================================================= */
import {
  S, $, $$, esc, icon, initState, applyTheme, save, hooks, ACTIONS, FORMS, toast,
  openModal, closeModal, fmtDate, fmtTime, todayKey, ymd, relDay, money, taskDueKey,
  greeting, initials, UI, runConfirm
} from './core.js';

import { renderHome, actions as homeActions, forms as homeForms } from './views-home.js';
import { renderTasks, actions as taskActions, forms as taskForms, openTaskModal } from './views-tasks.js';
import { renderHabits, actions as habitActions, forms as habitForms } from './views-habits.js';
import {
  renderCalendar, renderReminders, actions as planActions, forms as planForms,
  collectReminders, openEventModal
} from './views-plan.js';
import { renderNotes, renderJournal, actions as noteActions, forms as noteForms, openNoteModal } from './views-notes.js';
import { renderFinance, renderGoals, renderGrowth, actions as growActions, forms as growForms, changes as growChanges, openGoalModal } from './views-grow.js';
import { renderAnalytics, renderReports, renderSettings, actions as insightActions, forms as insightForms, changes as insightChanges } from './views-insight.js';

/* ------------------------------- registries ------------------------------ */
Object.assign(ACTIONS, homeActions, taskActions, habitActions, planActions, noteActions, growActions, insightActions);
Object.assign(FORMS, homeForms, taskForms, habitForms, planForms, noteForms, growForms, insightForms);
const CHANGES = Object.assign({}, growChanges, insightChanges);

const FORM_ACTIONS = {
  task: 'task-save', habit: 'habit-save', event: 'event-save', reminder: 'reminder-save',
  tx: 'tx-save', budget: 'budget-save', savings: 'savings-save', goal: 'goal-save',
  milestone: 'milestone-save', learn: 'learn-save', ach: 'ach-save', reading: 'reading-save',
  cat: 'cat-save', note: 'note-save'
};

/* --------------------------------- routes -------------------------------- */
const NAV = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'tasks', label: 'My Tasks', icon: 'tasks' },
  { id: 'habits', label: 'Habit Tracker', icon: 'habits' },
  { id: 'calendar', label: 'Calendar & Planner', icon: 'calendar' },
  { id: 'finance', label: 'Finance Manager', icon: 'finance' },
  { id: 'notes', label: 'Notes & Ideas', icon: 'notes' },
  { id: 'journal', label: 'Personal Journal', icon: 'journal' },
  { id: 'goals', label: 'Goals & Milestones', icon: 'goals' },
  { id: 'growth', label: 'Personal Growth', icon: 'growth' },
  { id: 'analytics', label: 'Productivity Analytics', icon: 'analytics' },
  { id: 'reports', label: 'Weekly Reports', icon: 'reports' },
  { id: 'reminders', label: 'Reminders', icon: 'bell' },
  { id: 'settings', label: 'Settings', icon: 'settings' }
];

const ROUTES = {
  home: { title: 'Home', render: renderHome },
  tasks: { title: 'My Tasks', render: renderTasks },
  habits: { title: 'Habit Tracker', render: renderHabits },
  calendar: { title: 'Calendar & Planner', render: renderCalendar },
  finance: { title: 'Finance Manager', render: renderFinance },
  notes: { title: 'Notes & Ideas', render: renderNotes },
  journal: { title: 'Personal Journal', render: renderJournal },
  goals: { title: 'Goals & Milestones', render: renderGoals },
  growth: { title: 'Personal Growth', render: renderGrowth },
  analytics: { title: 'Productivity Analytics', render: renderAnalytics },
  reports: { title: 'Weekly Reports', render: renderReports },
  reminders: { title: 'Reminders', render: renderReminders },
  settings: { title: 'Settings', render: renderSettings }
};

function currentRoute() {
  const raw = (location.hash || '').replace(/^#\/?/, '').split('?')[0].trim();
  return ROUTES[raw] ? raw : 'home';
}

let lastRoute = null;

function render() {
  const route = currentRoute();
  const def = ROUTES[route];
  const view = $('#view');
  const out = def.render();
  view.innerHTML = out.html;
  if (out.mount) {
    try { out.mount(view); } catch (e) { console.error('mount failed', e); }
  }
  document.title = `${def.title} · Personal Life OS`;
  $('#topbarTitle').textContent = def.title;
  updateAvatar();
  renderDrawer(route);
  if (route !== lastRoute) {
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
    lastRoute = route;
  }
}

function updateAvatar() {
  const btn = $('#topAvatar');
  if (!btn) return;
  if (S.profile.avatar) {
    btn.textContent = '';
    btn.style.backgroundImage = `url('${S.profile.avatar}')`;
  } else {
    btn.style.backgroundImage = 'none';
    btn.textContent = initials(S.profile.name);
  }
}

function renderDrawer(activeRoute) {
  const inner = $('#drawerInner');
  const avatar = S.profile.avatar;
  inner.innerHTML = `
    <button class="icon-btn drawer-close" data-act="close-drawer" aria-label="Close menu">${icon('x', 20)}</button>
    <div class="drawer-head">
      <div class="drawer-avatar" style="${avatar ? `background-image:url('${avatar}')` : ''}">${avatar ? '' : esc(initials(S.profile.name))}</div>
      <div class="grow">
        <div class="drawer-name">${esc(S.profile.name || 'You')}</div>
        <div class="drawer-greet">${esc(greeting())}. ${esc(S.tasks.filter((t) => !t.completed && taskDueKey(t) === todayKey()).length)} due today.</div>
      </div>
    </div>
    <div class="row" style="gap:6px;padding:0 6px 12px">
      <button class="btn btn-ghost btn-sm grow" data-act="open-search">${icon('search', 14)} Search</button>
      <button class="btn btn-ghost btn-sm" data-act="goto" data-route="settings" aria-label="Settings">${icon('settings', 15)}</button>
    </div>
    <nav class="drawer-nav">
      ${NAV.map((n) => `<button class="nav-item ${n.id === activeRoute ? 'active' : ''}" data-act="goto" data-route="${n.id}" ${n.id === activeRoute ? 'aria-current="page"' : ''}>
        ${icon(n.icon, 18)}<span>${esc(n.label)}</span>
      </button>`).join('')}
    </nav>
    <div class="nav-sep"></div>
    <div class="drawer-foot">
      <div>Personal Life OS · v1.0</div>
      <div style="margin-top:2px">Stored on this device only</div>
    </div>`;
}

/* --------------------------------- drawer -------------------------------- */
function openDrawer() {
  const d = $('#drawer'), o = $('#drawerOverlay');
  d.classList.add('open'); o.classList.add('open');
  d.setAttribute('aria-hidden', 'false');
  o.setAttribute('aria-hidden', 'false');
  document.body.classList.add('no-scroll');
  const btn = document.querySelector('[data-act="open-drawer"]');
  if (btn) btn.setAttribute('aria-expanded', 'true');
}
function closeDrawer() {
  const d = $('#drawer'), o = $('#drawerOverlay');
  d.classList.remove('open'); o.classList.remove('open');
  d.setAttribute('aria-hidden', 'true');
  o.setAttribute('aria-hidden', 'true');
  if (!$('#modalRoot').classList.contains('open')) document.body.classList.remove('no-scroll');
  const btn = document.querySelector('[data-act="open-drawer"]');
  if (btn) btn.setAttribute('aria-expanded', 'false');
}

/* ----------------------------------- fab --------------------------------- */
function toggleFab() {
  const existing = $('#fabMenu');
  const fab = $('#fab');
  if (existing) { existing.remove(); fab.classList.remove('open'); fab.setAttribute('aria-expanded', 'false'); return; }
  const menu = document.createElement('div');
  menu.className = 'fab-menu';
  menu.id = 'fabMenu';
  menu.setAttribute('role', 'menu');
  menu.innerHTML = `
    ${[['task-new', 'Create a task', 'tasks'], ['note-new', 'Add a note', 'notes'], ['tx-new', 'Add an expense', 'finance'], ['habit-new', 'Create a habit', 'habits'], ['event-new', 'Add a calendar event', 'calendar'], ['fab-journal', 'Write a journal entry', 'journal']]
      .map(([act, label, ic]) => `<button data-act="${act}" role="menuitem">${icon(ic, 17)} ${label}</button>`).join('')}`;
  document.body.appendChild(menu);
  fab.classList.add('open');
  fab.setAttribute('aria-expanded', 'true');
}
function closeFab() {
  const m = $('#fabMenu');
  if (m) m.remove();
  const fab = $('#fab');
  if (fab) { fab.classList.remove('open'); fab.setAttribute('aria-expanded', 'false'); }
}

/* -------------------------------- search --------------------------------- */
function searchResults(q) {
  const query = q.trim().toLowerCase();
  if (!query) return `<p class="xs muted center" style="padding:22px 0">Search tasks, notes, journal entries, goals, habits, events and transactions.</p>`;
  const hit = (s) => String(s || '').toLowerCase().includes(query);
  const groups = [];

  const tasks = S.tasks.filter((t) => hit(t.title) || hit(t.notes) || hit((t.tags || []).join(' '))).slice(0, 5);
  if (tasks.length) groups.push({ label: 'Tasks', items: tasks.map((t) => ({ kind: 'task', id: t.id, title: t.title, sub: [t.category, taskDueKey(t) ? relDay(taskDueKey(t)) : 'No date', t.completed ? 'Completed' : ''].filter(Boolean).join(' · ') })) });

  const notes = S.notes.filter((n) => hit(n.title) || hit(n.body)).slice(0, 5);
  if (notes.length) groups.push({ label: 'Notes', items: notes.map((n) => ({ kind: 'note', id: n.id, title: n.title || 'Untitled', sub: n.category || 'Note' })) });

  const journal = S.journal.filter((j) => hit(j.body) || hit(j.well) || hit(j.learn) || hit(j.improve) || hit(j.grateful)).slice(0, 4);
  if (journal.length) groups.push({ label: 'Journal', items: journal.map((j) => ({ kind: 'journal', date: j.date, title: fmtDate(j.date, { medium: true }), sub: (j.body || j.well || '').slice(0, 60) || 'Entry' })) });

  const goals = S.goals.filter((g) => hit(g.title) || hit(g.description)).slice(0, 4);
  if (goals.length) groups.push({ label: 'Goals', items: goals.map((g) => ({ kind: 'goal', id: g.id, title: g.title, sub: g.category || 'Goal' })) });

  const habits = S.habits.filter((h) => hit(h.name)).slice(0, 4);
  if (habits.length) groups.push({ label: 'Habits', items: habits.map((h) => ({ kind: 'habit', id: h.id, title: h.name, sub: h.category || 'Habit' })) });

  const events = S.events.filter((e) => hit(e.title) || hit(e.notes)).slice(0, 4);
  if (events.length) groups.push({ label: 'Events', items: events.map((e) => ({ kind: 'event', id: e.id, title: e.title, sub: fmtDate(e.date, { medium: true }) })) });

  const txs = S.transactions.filter((t) => hit(t.note) || hit(t.category)).slice(0, 4);
  if (txs.length) groups.push({ label: 'Transactions', items: txs.map((t) => ({ kind: 'tx', id: t.id, title: `${t.note || t.category} · ${money(t.amount)}`, sub: fmtDate(t.date, { medium: true }) })) });

  if (!groups.length) return `<p class="xs muted center" style="padding:22px 0">Nothing matched “${esc(q)}”.</p>`;

  return groups.map((g) => `<div class="result-group"><h4>${esc(g.label)}</h4>
    ${g.items.map((it) => `<button class="list-item" data-act="search-open" data-kind="${it.kind}" data-id="${esc(it.id || '')}" data-date="${esc(it.date || '')}">
      <div class="li-main"><div class="li-title">${esc(it.title)}</div>${it.sub ? `<div class="li-sub"><span>${esc(it.sub)}</span></div>` : ''}</div>
      ${icon('arrow', 15)}
    </button>`).join('')}</div>`).join('');
}

function openSearch() {
  openModal({
    title: 'Search',
    hideHead: true,
    body: `<div class="search-input-wrap" style="margin:12px 0 2px">
        ${icon('search', 16)}
        <input id="gSearch" type="search" placeholder="Search everything" aria-label="Search everything" autocomplete="off" />
      </div>
      <div id="gResults" style="margin-top:6px;max-height:56dvh;overflow-y:auto"></div>`,
    onOpen(root) {
      const input = root.querySelector('#gSearch');
      const box = root.querySelector('#gResults');
      box.innerHTML = searchResults('');
      input.addEventListener('input', () => { box.innerHTML = searchResults(input.value); });
      setTimeout(() => input.focus(), 80);
    }
  });
}

Object.assign(ACTIONS, {
  'goto': (el) => { closeDrawer(); closeFab(); closeModal(); location.hash = '#/' + el.dataset.route; },
  'goto-journal': (el) => { UI.journalDate = el.dataset.date; location.hash = '#/journal'; },
  'open-drawer': () => openDrawer(),
  'close-drawer': () => closeDrawer(),
  'open-fab': () => toggleFab(),
  'open-search': () => { closeDrawer(); openSearch(); },
  'close-modal': () => closeModal(),
  'confirm-yes': () => runConfirm(),
  'fab-journal': () => {
    closeFab();
    UI.journalDate = todayKey();
    location.hash = '#/journal';
  },
  'search-open': (el) => {
    const kind = el.dataset.kind, id = el.dataset.id, date = el.dataset.date;
    closeModal();
    if (kind === 'task') openTaskModal(id);
    else if (kind === 'note') openNoteModal(id);
    else if (kind === 'event') openEventModal(id);
    else if (kind === 'goal') openGoalModal(id);
    else if (kind === 'journal') { UI.journalDate = date; location.hash = '#/journal'; }
    else if (kind === 'habit') location.hash = '#/habits';
    else if (kind === 'tx') { location.hash = '#/finance'; }
  }
});

/* ------------------------------- events ---------------------------------- */
function wire() {
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    // close fab menu on outside click
    if (!e.target.closest('#fabMenu') && !e.target.closest('#fab')) closeFab();
    if (!el) return;
    const fn = ACTIONS[el.dataset.act];
    if (!fn) { console.warn('no action for', el.dataset.act); return; }
    e.preventDefault();
    try { fn(el, e); } catch (err) { console.error(err); toast('Something went wrong — please try again'); }
  });

  document.addEventListener('submit', (e) => {
    const form = e.target.closest('[data-form]');
    if (!form) return;
    e.preventDefault();
    const name = form.dataset.form;
    if (FORMS[name]) {
      const data = {};
      new FormData(form).forEach((v, k) => { data[k] = typeof v === 'string' ? v.trim() : v; });
      try { FORMS[name](data, form); } catch (err) { console.error(err); toast('Could not save — please try again'); }
    } else if (FORM_ACTIONS[name]) {
      const fn = ACTIONS[FORM_ACTIONS[name]];
      if (fn) fn(form, e);
    }
  });

  document.addEventListener('change', (e) => {
    const el = e.target.closest('[data-change]');
    if (!el) return;
    const fn = CHANGES[el.dataset.change];
    if (fn) { try { fn(el, e); } catch (err) { console.error(err); } }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if ($('#modalRoot').classList.contains('open')) closeModal();
      else if ($('#drawer').classList.contains('open')) closeDrawer();
      closeFab();
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearch();
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role="button"][data-act]')) {
      e.preventDefault();
      const fn = ACTIONS[e.target.dataset.act];
      if (fn) fn(e.target, e);
    }
  });

  window.addEventListener('hashchange', () => { closeDrawer(); render(); });

  // swipe to open / close the drawer
  let sx = 0, sy = 0, tracking = false;
  document.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) { tracking = false; return; }
    sx = e.touches[0].clientX; sy = e.touches[0].clientY; tracking = true;
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (!tracking) return;
    tracking = false;
    const t = e.changedTouches[0];
    const dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) < 60 || Math.abs(dy) > 55) return;
    const open = $('#drawer').classList.contains('open');
    if (open && dx < 0) closeDrawer();
    else if (!open && dx > 0 && sx < 30) openDrawer();
  }, { passive: true });

  // topbar border on scroll
  window.addEventListener('scroll', () => {
    const tb = $('#topbar');
    if (tb) tb.classList.toggle('scrolled', window.scrollY > 4);
  }, { passive: true });

  // online / offline
  const setOnline = () => {
    const bar = $('#offlineBar');
    if (!bar) return;
    bar.classList.toggle('show', !navigator.onLine);
  };
  window.addEventListener('online', setOnline);
  window.addEventListener('offline', setOnline);
  setOnline();

  // live clock
  setInterval(() => {
    $$('[data-live-time]').forEach((el) => {
      const d = new Date();
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      el.textContent = S.settings.timeFormat === '12h'
        ? `${(d.getHours() % 12 || 12)}:${mm} ${d.getHours() >= 12 ? 'PM' : 'AM'}`
        : `${hh}:${mm}`;
    });
  }, 1000);

  // notifications
  const checkNotifications = () => {
    if (!('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;
    if (!S.settings.notifications.enabled) return;
    const now = Date.now();
    S.meta.notified = S.meta.notified || {};
    collectReminders().forEach((r) => {
      if (r.done) return;
      const t = new Date(r.at).getTime();
      if (isNaN(t)) return;
      if (t > now || now - t > 5 * 60 * 1000) return;
      if (S.meta.notified[r.id]) return;
      if ((r.kind === 'Task' || r.kind === 'Task due') && !S.settings.notifications.tasks) return;
      if (r.kind === 'Event' && !S.settings.notifications.events) return;
      S.meta.notified[r.id] = now;
      try {
        new Notification('Life OS · ' + r.kind, { body: r.title, icon: 'icons/icon-192.png', tag: r.id });
      } catch (err) { /* notifications can fail silently on some platforms */ }
      save();
    });
  };
  setInterval(checkNotifications, 60000);
  setTimeout(checkNotifications, 4000);

  // PWA install prompt
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    window.__deferredInstall = e;
  });

  // keep other tabs in sync
  window.addEventListener('storage', (e) => {
    if (e.key === 'lifeos:state' && e.newValue) { location.reload(); }
  });
}

/* --------------------------------- pwa ----------------------------------- */
function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  const register = () => {
    navigator.serviceWorker.register('sw.js').catch((err) => console.warn('SW registration failed', err));
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}

/* --------------------------------- boot ---------------------------------- */
async function boot() {
  try {
    await initState();
    hooks.render = render;
    hooks.applyTheme = applyTheme;
    applyTheme();
    wire();
    if (!location.hash) history.replaceState(null, '', '#/home');
    render();
    registerSW();
    if (!S.settings.onboarded) { S.settings.onboarded = true; save(); }
  } catch (err) {
    console.error(err);
    const view = $('#view');
    if (view) {
      view.innerHTML = `<div class="empty" style="margin-top:40px">
        <b>The app could not start</b>
        <p>${esc(err && err.message ? err.message : 'Unknown error')}</p>
        <div class="mt-3"><button class="btn btn-primary btn-sm" onclick="location.reload()">Reload</button></div>
      </div>`;
    }
  }
}

boot();
