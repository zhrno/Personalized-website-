/* Productivity Analytics + Weekly Reports + Settings */
import {
  S, esc, icon, uid, todayKey, ymd, addDays, parseYmd, fmtDate, fmtTime, relDay, money,
  monthKey, monthTotals, monthBudget, goalProgress, sum, pct, clamp, startOfWeek,
  svgBars, svgLine, svgDonut, PALETTE, openModal, closeModal, confirmDialog, toast, save,
  hooks, validateForm, formData, field, emptyState, download, defaultState, replaceState,
  taskDueKey, taskIsOverdue, habitRate, DAYS_SHORT, MONTHS_SHORT, UI
} from './core.js';

/* ------------------------------- analytics ------------------------------- */
function rangeStats(days) {
  const end = new Date();
  const start = addDays(end, -(days - 1));
  const startKey = ymd(start);
  const today = todayKey();

  const completed = S.tasks.filter((t) => t.completedAt && ymd(new Date(t.completedAt)) >= startKey);
  const created = S.tasks.filter((t) => t.createdAt && ymd(new Date(t.createdAt)) >= startKey);
  const stillOpen = S.tasks.filter((t) => !t.completed && taskDueKey(t) && taskDueKey(t) >= startKey && taskDueKey(t) <= today);
  const denom = completed.length + stillOpen.length;

  let logs = 0;
  S.habits.forEach((h) => Object.keys(h.log).forEach((k) => { if (k >= startKey && k <= today) logs++; }));
  const possible = S.habits.length * days;
  const activeGoals = S.goals.filter((g) => !g.completed);
  const goalAvg = activeGoals.length ? Math.round(sum(activeGoals, (g) => goalProgress(g)) / activeGoals.length) : 0;
  const income = sum(S.transactions.filter((t) => t.type === 'income' && t.date >= startKey), (t) => t.amount);
  const spend = sum(S.transactions.filter((t) => t.type === 'expense' && t.date >= startKey), (t) => t.amount);

  return { days, startKey, completed, created, stillOpen, denom, rate: denom ? Math.round((completed.length / denom) * 100) : 0, logs, possible, consistency: possible ? Math.round((logs / possible) * 100) : 0, goalAvg, activeGoals, income, spend };
}

function dailySeries(days) {
  return Array.from({ length: days }, (_, i) => {
    const d = addDays(new Date(), -(days - 1 - i));
    const k = ymd(d);
    return { label: DAYS_SHORT[d.getDay()].slice(0, 1), value: S.tasks.filter((t) => t.completedAt && ymd(new Date(t.completedAt)) === k).length };
  });
}

function habitSeries(days) {
  return Array.from({ length: days }, (_, i) => {
    const d = addDays(new Date(), -(days - 1 - i));
    const k = ymd(d);
    const done = S.habits.filter((h) => h.log[k]).length;
    return { label: i % 3 === 0 ? String(d.getDate()) : '', value: S.habits.length ? Math.round((done / S.habits.length) * 100) : 0 };
  });
}

export function renderAnalytics() {
  const days = UI.analyticsDays || 30;
  const st = rangeStats(days);
  const daily = dailySeries(7);
  const habit = habitSeries(14);

  const habitRows = S.habits.map((h) => ({ h, r: habitRate(h, days) })).sort((a, b) => b.r.pct - a.r.pct);

  const html = `
    <div class="page-head">
      <div class="row-between">
        <div><h1 class="h1">Analytics</h1><p>Every number here is calculated from your own records</p></div>
      </div>
    </div>
    <div class="segmented" style="margin-bottom:14px">
      ${[[7, 'Last 7 days'], [30, 'Last 30 days'], [90, 'Last 90 days']].map(([v, l]) => `<button data-act="ana-range" data-days="${v}" class="${days === v ? 'active' : ''}">${l}</button>`).join('')}
    </div>

    <div class="card" style="margin-bottom:12px">
      <div class="stat-grid">
        <div class="stat"><b>${st.completed.length}</b><span>Tasks completed</span></div>
        <div class="stat"><b>${st.rate}%</b><span>Completion rate</span></div>
        <div class="stat"><b>${st.consistency}%</b><span>Habit consistency</span></div>
        <div class="stat"><b>${st.goalAvg}%</b><span>Avg goal progress</span></div>
      </div>
      <div class="divider"></div>
      <div class="stack-sm xs muted" style="line-height:1.6">
        <div><b class="strong" style="color:var(--text)">Completion rate</b> = tasks completed in the period ÷ (those completed + tasks still open that were due in the period). ${st.completed.length} ÷ ${st.denom} = ${st.rate}%.</div>
        <div><b class="strong" style="color:var(--text)">Habit consistency</b> = habit days logged ÷ (habits × days). ${st.logs} ÷ ${st.possible || 0} = ${st.consistency}%.</div>
        <div><b class="strong" style="color:var(--text)">Goal progress</b> = average of milestones completed across your active goals.</div>
      </div>
    </div>

    <div class="card" style="margin-bottom:12px">
      <div class="card-head"><h3>${icon('analytics', 15)} Tasks completed per day</h3><span class="xs muted">last 7 days</span></div>
      ${svgBars(daily, { height: 132, label: 'Tasks completed per day' })}
    </div>

    ${S.habits.length ? `<div class="card" style="margin-bottom:12px">
      <div class="card-head"><h3>${icon('habits', 15)} Habit consistency</h3><span class="xs muted">% of habits done each day</span></div>
      ${svgLine(habit, { height: 116, label: 'Habit consistency over 14 days' })}
    </div>` : ''}

    <div class="card" style="margin-bottom:12px">
      <div class="card-head"><h3>${icon('target', 15)} Habits, last ${days} days</h3></div>
      ${habitRows.length ? `<div class="stack-sm">${habitRows.map(({ h, r }) => `
        <div class="row" style="gap:10px">
          <span class="grow small truncate">${esc(h.name)}</span>
          <div class="bar thin" style="width:96px"><i style="width:${r.pct}%"></i></div>
          <span class="xs muted mono" style="width:62px;text-align:right">${r.done}/${r.days}</span>
        </div>`).join('')}</div>` : `<p class="xs muted">No habits yet — add one to see consistency here.</p>`}
    </div>

    <div class="card">
      <div class="card-head"><h3>${icon('growth', 15)} Money in this period</h3></div>
      <div class="stat-grid">
        <div class="stat"><b style="color:var(--success)">${esc(money(st.income))}</b><span>Income</span></div>
        <div class="stat"><b>${esc(money(st.spend))}</b><span>Expenses</span></div>
        <div class="stat"><b>${esc(money(st.income - st.spend))}</b><span>Net</span></div>
      </div>
    </div>

    <p class="xs muted center mt-4">No scores, no streaks you did not earn. If the data is thin, the numbers will look thin — that is the point.</p>`;
  return { html, mount() { } };
}

/* ----------------------------- weekly reports ---------------------------- */
function weekBounds(offset) {
  const fd = S.settings.firstDay ?? 1;
  const ws = startOfWeek(new Date(), fd);
  const start = addDays(ws, -7 * offset);
  return { start, end: addDays(start, 6), startKey: ymd(start), endKey: ymd(addDays(start, 6)) };
}

function reportFor(offset) {
  const b = weekBounds(offset);
  const completed = S.tasks.filter((t) => t.completedAt && ymd(new Date(t.completedAt)) >= b.startKey && ymd(new Date(t.completedAt)) <= b.endKey);
  const dueInWeek = S.tasks.filter((t) => taskDueKey(t) && taskDueKey(t) >= b.startKey && taskDueKey(t) <= b.endKey);
  const unfinished = dueInWeek.filter((t) => !t.completed);
  const habits = S.habits.map((h) => {
    let done = 0;
    for (let i = 0; i < 7; i++) { if (h.log[ymd(addDays(b.start, i))]) done++; }
    return { name: h.name, done, pct: Math.round((done / 7) * 100) };
  });
  const goals = S.goals.filter((g) => !g.completed).map((g) => ({ title: g.title, progress: goalProgress(g) }));
  const attention = [];
  S.tasks.filter(taskIsOverdue).slice(0, 5).forEach((t) => attention.push(`Overdue: ${t.title} (${fmtDate(taskDueKey(t))})`));
  habits.filter((h) => h.pct < 40).slice(0, 4).forEach((h) => attention.push(`Habit slipping: ${h.name} (${h.pct}% this week)`));
  S.events.filter((e) => e.date >= todayKey() && e.date <= ymd(addDays(new Date(), 7))).slice(0, 4)
    .forEach((e) => attention.push(`Coming up: ${e.title} on ${fmtDate(e.date, { medium: true })}`));
  const mk = monthKey(b.start);
  const mt = monthTotals(mk);
  return { b, completed, unfinished, habits, goals, attention, mt, mk };
}

function reportHTML(r, offset) {
  const label = offset === 0 ? 'This week' : offset === 1 ? 'Last week' : `${offset} weeks ago`;
  return `
    <div class="card pad-lg" style="margin-bottom:12px">
      <div class="row-between" style="margin-bottom:4px">
        <h2 class="h2">${esc(label)}</h2>
        <span class="xs muted">${esc(fmtDate(r.b.startKey, { medium: true }))} – ${esc(fmtDate(r.b.endKey, { medium: true }))}</span>
      </div>
      <div class="stat-grid mt-3">
        <div class="stat"><b>${r.completed.length}</b><span>Completed</span></div>
        <div class="stat"><b>${r.unfinished.length}</b><span>Unfinished</span></div>
        <div class="stat"><b>${r.habits.length ? Math.round(sum(r.habits, (h) => h.pct) / r.habits.length) : 0}%</b><span>Habit average</span></div>
      </div>
    </div>

    <div class="card" style="margin-bottom:12px">
      <div class="card-head"><h3>${icon('check', 15)} What you accomplished</h3></div>
      ${r.completed.length ? `<ul class="stack-sm">${r.completed.slice(0, 12).map((t) => `<li class="row" style="gap:9px;align-items:flex-start"><span style="color:var(--success);flex:none;margin-top:2px">${icon('check', 14)}</span><span class="small">${esc(t.title)}</span></li>`).join('')}</ul>` : '<p class="xs muted">No tasks were completed in this week.</p>'}
    </div>

    <div class="card" style="margin-bottom:12px">
      <div class="card-head"><h3>${icon('habits', 15)} Habits maintained</h3></div>
      ${r.habits.length ? `<div class="stack-sm">${r.habits.map((h) => `<div class="row" style="gap:10px"><span class="grow small truncate">${esc(h.name)}</span><div class="bar thin" style="width:88px"><i style="width:${h.pct}%"></i></div><span class="xs muted mono" style="width:34px;text-align:right">${h.done}/7</span></div>`).join('')}</div>` : '<p class="xs muted">No habits tracked yet.</p>'}
    </div>

    <div class="card" style="margin-bottom:12px">
      <div class="card-head"><h3>${icon('inbox', 15)} Still unfinished</h3></div>
      ${r.unfinished.length ? `<ul class="stack-sm">${r.unfinished.slice(0, 10).map((t) => `<li class="small row" style="gap:8px"><span class="badge badge-${esc(t.priority || 'medium')}">${esc(t.priority || 'medium')}</span><span>${esc(t.title)}</span></li>`).join('')}</ul>` : '<p class="xs muted">Nothing was left undone from this week.</p>'}
    </div>

    <div class="card" style="margin-bottom:12px">
      <div class="card-head"><h3>${icon('goals', 15)} Where you made progress</h3></div>
      ${r.goals.length ? `<div class="stack-sm">${r.goals.map((g) => `<div class="row" style="gap:10px"><span class="grow small truncate">${esc(g.title)}</span><span class="xs muted mono">${g.progress}%</span></div>`).join('')}</div>
        <p class="xs muted mt-2">These are current milestone totals, not this week's change.</p>` : '<p class="xs muted">No active goals.</p>'}
    </div>

    <div class="card" style="margin-bottom:12px">
      <div class="card-head"><h3>${icon('alert', 15)} What needs attention</h3></div>
      ${r.attention.length ? `<ul class="stack-sm">${r.attention.map((a) => `<li class="small">${esc(a)}</li>`).join('')}</ul>` : '<p class="xs muted">Nothing flagged. Keep the pace.</p>'}
      <div class="divider"></div>
      <div class="kv"><span>Money in ${esc(MONTHS_SHORT[Number(r.mk.split('-')[1]) - 1])}</span><b>${esc(money(r.mt.income - r.mt.expense))} net</b></div>
    </div>`;
}

export function renderReports() {
  const offset = UI.reportWeek ?? 0;
  const r = reportFor(offset);
  const html = `
    <div class="page-head">
      <div class="row-between">
        <div><h1 class="h1">Weekly Reports</h1><p>Generated from your real records, not estimates</p></div>
        <button class="btn btn-ghost btn-sm" data-act="report-export">${icon('download', 15)} Export</button>
      </div>
    </div>
    <div class="chip-row" style="margin-bottom:14px">
      ${Array.from({ length: 8 }, (_, i) => i).map((i) => `<button class="chip ${offset === i ? 'active' : ''}" data-act="report-week" data-offset="${i}">${i === 0 ? 'This week' : i === 1 ? 'Last week' : `${i} weeks ago`}</button>`).join('')}
    </div>
    ${reportHTML(r, offset)}
    <button class="btn btn-ghost btn-block mt-3" data-act="report-print">${icon('reports', 15)} Print or save as PDF</button>`;
  return { html, mount() { } };
}

/* -------------------------------- settings ------------------------------- */
function categoryEditor(type, label) {
  const list = S.settings.categories[type] || [];
  return `<div class="card" style="margin-bottom:12px">
    <div class="card-head"><h3>${esc(label)}</h3><button class="card-link" data-act="cat-add" data-type="${type}">${icon('plus', 13)} Add</button></div>
    <div class="row wrap" style="gap:7px">
      ${list.length ? list.map((c) => `<span class="chip" style="padding-right:6px">${esc(c)}
        <button data-act="cat-remove" data-type="${type}" data-cat="${esc(c)}" aria-label="Remove ${esc(c)}" style="display:inline-flex;color:var(--muted);margin-left:2px">${icon('x', 12)}</button>
      </span>`).join('') : '<span class="xs muted">No categories yet.</span>'}
    </div>
  </div>`;
}

export function renderSettings() {
  const s = S.settings;
  const avatar = S.profile.avatar;
  const cats = [
    ['task', 'Task categories'],
    ['habit', 'Habit categories'],
    ['expense', 'Expense categories'],
    ['income', 'Income categories'],
    ['note', 'Note categories'],
    ['goal', 'Goal categories']
  ];
  const html = `
    <div class="page-head"><h1 class="h1">Settings</h1><p>Everything about this app lives on this device</p></div>

    <div class="card" style="margin-bottom:12px">
      <div class="row" style="gap:14px">
        <div class="drawer-avatar" style="width:56px;height:56px;font-size:20px;${avatar ? `background-image:url('${avatar}')` : ''}">${avatar ? '' : esc((S.profile.name || 'Y').slice(0, 1).toUpperCase())}</div>
        <div class="grow">
          <div class="field" style="margin:0">
            <label>Display name</label>
            <input type="text" data-change="profile-name" value="${esc(S.profile.name)}" placeholder="Your name" />
          </div>
        </div>
      </div>
      <div class="row wrap mt-3" style="gap:8px">
        <label class="btn btn-ghost btn-sm" style="cursor:pointer">${icon('upload', 14)} Change photo
          <input type="file" accept="image/*" id="avatarInput" style="display:none" />
        </label>
        ${avatar ? `<button class="btn btn-ghost btn-sm" data-act="avatar-clear">Remove photo</button>` : ''}
      </div>
      <p class="xs muted mt-2">The photo is stored only in this browser. Nothing is uploaded anywhere.</p>
    </div>

    <div class="card" style="margin-bottom:12px">
      <div class="card-head"><h3>${icon('monitor', 15)} Appearance</h3></div>
      <div class="segmented" style="margin-bottom:14px">
        ${[['light', 'Light', 'sun'], ['dark', 'Dark', 'moon'], ['system', 'System', 'monitor']].map(([v, l, ic]) => `<button data-act="theme-set" data-theme="${v}" class="${s.theme === v ? 'active' : ''}">${icon(ic, 14)} ${l}</button>`).join('')}
      </div>
      <div class="field" style="margin-bottom:0">
        <label>Accent colour</label>
        <div class="row wrap" style="gap:10px">
          ${[['blue', '#3b6ea5'], ['teal', '#2f7d75'], ['plum', '#7a5a8c'], ['amber', '#a8763e'], ['green', '#4a7c59'], ['rose', '#a4576a']].map(([v, c]) => `
            <button data-act="accent-set" data-accent="${v}" aria-label="${v}" style="width:30px;height:30px;border-radius:50%;background:${c};box-shadow:${s.accent === v ? '0 0 0 2px var(--surface), 0 0 0 4px ' + c : 'none'}"></button>`).join('')}
        </div>
      </div>
    </div>

    <div class="card" style="margin-bottom:12px">
      <div class="card-head"><h3>${icon('calendar', 15)} Dates &amp; time</h3></div>
      <div class="field">
        <label>Date format</label>
        <select data-change="date-format">
          ${[['dd/mm/yyyy', '31/12/2026'], ['mm/dd/yyyy', '12/31/2026'], ['yyyy-mm-dd', '2026-12-31'], ['d mmm yyyy', '31 Dec 2026']].map(([v, l]) => `<option value="${v}" ${s.dateFormat === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label>Time format</label>
        <select data-change="time-format">
          <option value="24h" ${s.timeFormat === '24h' ? 'selected' : ''}>24-hour (21:30)</option>
          <option value="12h" ${s.timeFormat === '12h' ? 'selected' : ''}>12-hour (9:30 PM)</option>
        </select>
      </div>
      <div class="field" style="margin-bottom:0">
        <label>First day of the week</label>
        <select data-change="first-day">
          ${DAYS_SHORT.map((d, i) => `<option value="${i}" ${Number(s.firstDay) === i ? 'selected' : ''}>${d}</option>`).join('')}
        </select>
      </div>
    </div>

    <div class="card" style="margin-bottom:12px">
      <div class="card-head"><h3>${icon('bell', 15)} Notifications</h3></div>
      <div class="switch">
        <div><div class="switch-label">Device notifications</div><div class="switch-sub">${('Notification' in window) ? (Notification.permission === 'granted' ? 'Allowed by your browser' : Notification.permission === 'denied' ? 'Blocked in browser settings' : 'Not yet allowed') : 'Not supported in this browser'}</div></div>
        <button class="toggle" data-act="notif-toggle" aria-checked="${s.notifications.enabled && ('Notification' in window) && Notification.permission === 'granted'}" aria-label="Device notifications"></button>
      </div>
      <div class="switch">
        <div><div class="switch-label">Task reminders</div><div class="switch-sub">Tasks with a reminder time</div></div>
        <button class="toggle" data-act="notif-kind" data-kind="tasks" aria-checked="${s.notifications.tasks}" aria-label="Task reminders"></button>
      </div>
      <div class="switch">
        <div><div class="switch-label">Event reminders</div><div class="switch-sub">Events with a reminder time</div></div>
        <button class="toggle" data-act="notif-kind" data-kind="events" aria-checked="${s.notifications.events}" aria-label="Event reminders"></button>
      </div>
      <p class="xs muted mt-3">Alerts fire while the app is open. There is no server, so nothing can be pushed to a closed app — the Reminders page always shows what is due.</p>
    </div>

    <div class="card" style="margin-bottom:12px">
      <div class="card-head"><h3>${icon('wallet', 15)} Default monthly budget</h3></div>
      <div class="field" style="margin-bottom:0">
        <input type="number" min="0" step="1" data-change="default-budget" value="${esc(s.budget || '')}" placeholder="0" inputmode="decimal" aria-label="Default monthly budget" />
        <div class="hint">Used for any month without its own budget. Set budgets per month in Finance.</div>
      </div>
    </div>

    <div class="section-label">Categories</div>
    ${cats.map(([t, l]) => categoryEditor(t, l)).join('')}

    <div class="section-label">Your data</div>
    <div class="card" style="margin-bottom:12px">
      <div class="stack-sm">
        <button class="btn btn-ghost btn-block" data-act="export-data">${icon('download', 15)} Export everything (JSON)</button>
        <label class="btn btn-ghost btn-block" style="cursor:pointer">${icon('upload', 15)} Import a backup
          <input type="file" accept="application/json,.json" id="importInput" style="display:none" />
        </label>
        <button class="btn btn-ghost btn-block" data-act="install-app">${icon('download', 15)} Install app on this device</button>
      </div>
      <div class="divider"></div>
      <div class="kv"><span>Storage</span><b>This browser (IndexedDB)</b></div>
      <div class="kv"><span>Records</span><b>${S.tasks.length + S.habits.length + S.events.length + S.notes.length + S.journal.length + S.transactions.length + S.goals.length} items</b></div>
      <div class="kv"><span>Last saved</span><b>${S.meta.lastSaved ? esc(fmtStamp(S.meta.lastSaved)) : 'Not yet'}</b></div>
      <p class="xs muted mt-3">A backup file is the only way to move your data to another device or recover it after clearing browser data. Export one regularly.</p>
    </div>

    <div class="danger-zone" style="margin-bottom:12px">
      <div class="h3" style="margin-bottom:6px">Danger zone</div>
      <p class="xs muted" style="margin-bottom:12px">These actions cannot be undone.</p>
      <div class="stack-sm">
        <button class="btn btn-ghost btn-block" data-act="clear-sample">${icon('trash', 15)} Remove sample data</button>
        <button class="btn btn-danger btn-block" data-act="reset-all">${icon('trash', 15)} Erase everything</button>
      </div>
    </div>

    <p class="xs muted center mt-4">Personal Life OS · One Space. Your Entire Life.<br />Local-first · no account · no tracking · works offline</p>`;
  return {
    html,
    mount(root) {
      const av = root.querySelector('#avatarInput');
      if (av) av.addEventListener('change', (e) => handleAvatar(e.target.files[0]));
      const imp = root.querySelector('#importInput');
      if (imp) imp.addEventListener('change', (e) => handleImport(e.target.files[0]));
    }
  };
}

function fmtStamp(ts) {
  const d = new Date(ts);
  return `${fmtDate(ymd(d), { medium: true })} · ${fmtTime(String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'))}`;
}

function handleAvatar(file) {
  if (!file) return;
  if (!file.type.startsWith('image/')) { toast('Please choose an image file'); return; }
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const size = 160;
      const canvas = document.createElement('canvas');
      canvas.width = size; canvas.height = size;
      const ctx = canvas.getContext('2d');
      const side = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
      S.profile.avatar = canvas.toDataURL('image/jpeg', 0.85);
      save(); hooks.render(); toast('Photo updated');
    };
    img.onerror = () => toast('That image could not be read');
    img.src = reader.result;
  };
  reader.onerror = () => toast('That file could not be read');
  reader.readAsDataURL(file);
}

function handleImport(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result));
      if (!data || typeof data !== 'object' || !('tasks' in data || 'settings' in data)) throw new Error('bad shape');
      confirmDialog({
        title: 'Replace all data?',
        body: 'Importing a backup replaces everything currently in this app on this device. Export your current data first if you are not sure.',
        confirmLabel: 'Import and replace',
        onConfirm: () => {
          replaceState(data);
          toast('Backup restored');
          hooks.render();
        }
      });
    } catch (e) {
      toast('That file is not a valid Life OS backup');
    }
  };
  reader.readAsText(file);
}

function exportAll() {
  const payload = JSON.stringify(S, null, 2);
  download(`lifeos-backup-${todayKey()}.json`, payload);
  toast('Backup downloaded');
}

function exportReportText() {
  const offset = UI.reportWeek ?? 0;
  const r = reportFor(offset);
  const lines = [];
  lines.push('PERSONAL LIFE OS — WEEKLY REPORT');
  lines.push(`${fmtDate(r.b.startKey, { medium: true })} to ${fmtDate(r.b.endKey, { medium: true })}`);
  lines.push('');
  lines.push('WHAT I ACCOMPLISHED');
  r.completed.length ? r.completed.forEach((t) => lines.push(`- ${t.title}`)) : lines.push('- Nothing completed');
  lines.push('');
  lines.push('HABITS MAINTAINED');
  r.habits.length ? r.habits.forEach((h) => lines.push(`- ${h.name}: ${h.done}/7 days (${h.pct}%)`)) : lines.push('- No habits tracked');
  lines.push('');
  lines.push('STILL UNFINISHED');
  r.unfinished.length ? r.unfinished.forEach((t) => lines.push(`- ${t.title} (${t.priority || 'medium'})`)) : lines.push('- Nothing');
  lines.push('');
  lines.push('GOAL PROGRESS');
  r.goals.length ? r.goals.forEach((g) => lines.push(`- ${g.title}: ${g.progress}%`)) : lines.push('- No active goals');
  lines.push('');
  lines.push('NEEDS ATTENTION');
  r.attention.length ? r.attention.forEach((a) => lines.push(`- ${a}`)) : lines.push('- Nothing flagged');
  lines.push('');
  lines.push(`MONEY (${r.mk}): income ${money(r.mt.income)}, expenses ${money(r.mt.expense)}, net ${money(r.mt.income - r.mt.expense)}`);
  download(`lifeos-weekly-${r.b.startKey}.txt`, lines.join('\n'), 'text/plain');
  toast('Report downloaded');
}

export const actions = {
  'ana-range': (el) => { UI.analyticsDays = Number(el.dataset.days); hooks.render(); },
  'report-week': (el) => { UI.reportWeek = Number(el.dataset.offset); hooks.render(); },
  'report-export': () => exportReportText(),
  'report-print': () => window.print(),
  'theme-set': (el) => { S.settings.theme = el.dataset.theme; save(); hooks.applyTheme(); hooks.render(); },
  'accent-set': (el) => { S.settings.accent = el.dataset.accent; save(); hooks.applyTheme(); hooks.render(); },
  'notif-toggle': async () => {
    if (!('Notification' in window)) { toast('This browser does not support notifications'); return; }
    if (Notification.permission === 'granted') {
      S.settings.notifications.enabled = !S.settings.notifications.enabled;
      save(); hooks.render();
      toast(S.settings.notifications.enabled ? 'Notifications on' : 'Notifications off');
      return;
    }
    if (Notification.permission === 'denied') { toast('Blocked in browser settings — allow notifications for this site'); return; }
    const res = await Notification.requestPermission();
    if (res === 'granted') { S.settings.notifications.enabled = true; save(); hooks.render(); toast('Notifications enabled'); }
    else { toast('Permission not granted'); hooks.render(); }
  },
  'notif-kind': (el) => {
    const k = el.dataset.kind;
    S.settings.notifications[k] = !S.settings.notifications[k];
    el.setAttribute('aria-checked', String(S.settings.notifications[k]));
    save();
  },
  'cat-add': (el) => {
    const type = el.dataset.type;
    openModal({
      title: 'Add category',
      body: `<form id="catForm" data-form="cat">
        <input type="hidden" name="type" value="${esc(type)}" />
        ${field('Category name', `<input type="text" name="name" required placeholder="e.g. Subscriptions" autocomplete="off" />`)}
      </form>`,
      footer: `<button class="btn btn-ghost" data-act="close-modal">Cancel</button><button class="btn btn-primary" data-act="cat-save">Add</button>`
    });
  },
  'cat-save': () => {
    const form = document.querySelector('#catForm');
    if (!form || !validateForm(form)) return;
    const d = formData(form);
    const list = S.settings.categories[d.type] || (S.settings.categories[d.type] = []);
    if (list.some((c) => c.toLowerCase() === d.name.toLowerCase())) { toast('That category already exists'); return; }
    list.push(d.name);
    save(); closeModal(); hooks.render(); toast('Category added');
  },
  'cat-remove': (el) => {
    const type = el.dataset.type, cat = el.dataset.cat;
    const inUse = (type === 'task' && S.tasks.some((t) => t.category === cat))
      || (type === 'habit' && S.habits.some((h) => h.category === cat))
      || (type === 'expense' || type === 'income') && S.transactions.some((t) => t.category === cat)
      || (type === 'note' && S.notes.some((n) => n.category === cat))
      || (type === 'goal' && S.goals.some((g) => g.category === cat));
    confirmDialog({
      title: 'Remove category?',
      body: inUse ? `"${cat}" is used by existing records. They keep the name, but you cannot pick it again.` : `"${cat}" will be removed from the list.`,
      confirmLabel: 'Remove',
      onConfirm: () => {
        S.settings.categories[type] = (S.settings.categories[type] || []).filter((c) => c !== cat);
        save(); hooks.render(); toast('Category removed');
      }
    });
  },
  'avatar-clear': () => { S.profile.avatar = null; save(); hooks.render(); toast('Photo removed'); },
  'export-data': () => exportAll(),
  'clear-sample': () => {
    confirmDialog({
      title: 'Remove sample data?',
      body: 'This deletes the example records that were added by the sample loader. Anything you created yourself stays.',
      confirmLabel: 'Remove samples',
      onConfirm: async () => {
        const { clearSample } = await import('./sample.js');
        clearSample();
        toast('Sample data removed');
        hooks.render();
      }
    });
  },
  'reset-all': () => {
    confirmDialog({
      title: 'Erase everything?',
      body: 'All tasks, habits, events, notes, journal entries, transactions and goals will be permanently deleted from this device. This cannot be undone. Export a backup first if you might want it back.',
      confirmLabel: 'Erase all data',
      onConfirm: async () => {
        const fresh = defaultState();
        fresh.settings.onboarded = true;
        replaceState(fresh);
        toast('Everything erased');
        location.hash = '#/home';
        hooks.render();
      }
    });
  },
  'install-app': () => {
    if (window.__deferredInstall) {
      window.__deferredInstall.prompt();
      window.__deferredInstall.userChoice.then(() => { window.__deferredInstall = null; });
    } else {
      openModal({
        title: 'Install on your phone',
        body: `<div class="stack-sm small" style="line-height:1.6">
          <p><b>Android (Chrome):</b> tap the ⋮ menu, then “Add to Home screen” or “Install app”.</p>
          <p><b>iPhone (Safari):</b> tap Share, then “Add to Home Screen”.</p>
          <p class="muted">If your browser does not offer it, the site may already be installed, or it is being viewed in a private window.</p>
        </div>`,
        footer: `<button class="btn btn-primary" data-act="close-modal">Got it</button>`
      });
    }
  }
};

export const changes = {
  'profile-name': (el) => { S.profile.name = el.value.trim() || 'You'; save(); hooks.render(); },
  'date-format': (el) => { S.settings.dateFormat = el.value; save(); hooks.render(); },
  'time-format': (el) => { S.settings.timeFormat = el.value; save(); hooks.render(); },
  'first-day': (el) => { S.settings.firstDay = Number(el.value); save(); hooks.render(); },
  'default-budget': (el) => { S.settings.budget = Number(el.value) || 0; save(); }
};

export const forms = {};
