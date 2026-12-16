/* Habit tracker */
import {
  S, esc, icon, uid, todayKey, ymd, addDays, parseYmd, fmtDate, daysInMonth, monthKey,
  DAYS_SHORT, habitStreak, habitLongestStreak, habitRate, pct, openModal, closeModal,
  confirmDialog, toast, save, hooks, validateForm, formData, field, emptyState
} from './core.js';

function scheduledToday(h) {
  const days = h.days || [];
  if (!days.length) return true;
  return days.includes(new Date().getDay());
}

function monthHeat(h) {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  const lead = (new Date(y, m, 1).getDay() - (S.settings.firstDay ?? 1) + 7) % 7;
  const today = todayKey();
  let cells = '';
  for (let i = 0; i < lead; i++) cells += '<i style="visibility:hidden"></i>';
  const n = daysInMonth(y, m);
  for (let d = 1; d <= n; d++) {
    const k = ymd(new Date(y, m, d));
    const on = !!h.log[k];
    const isToday = k === today;
    const future = k > today;
    cells += `<i class="${on ? 'on' : ''} ${isToday ? 'today' : ''}" data-act="habit-toggle-day" data-id="${esc(h.id)}" data-date="${k}" role="button" tabindex="-1" aria-label="${esc(fmtDate(k))}${on ? ' done' : ' not done'}" title="${esc(fmtDate(k))}" style="${future ? 'opacity:.3;' : ''}"></i>`;
  }
  return `<div class="heat" style="margin-top:10px">${cells}</div>`;
}

function habitCard(h) {
  const on = !!h.log[todayKey()];
  const streak = habitStreak(h);
  const best = habitLongestStreak(h);
  const rate = habitRate(h, 30);
  return `<section class="card">
    <div class="row" style="align-items:flex-start">
      <button class="check" data-act="habit-toggle" data-id="${esc(h.id)}" aria-checked="${on}" aria-label="Toggle ${esc(h.name)} for today">${icon('check', 13)}</button>
      <div class="grow">
        <div class="row-between">
          <div class="li-title" style="font-weight:570">${esc(h.name)}</div>
          <button class="icon-btn" style="width:32px;height:32px" data-act="habit-edit" data-id="${esc(h.id)}" aria-label="Edit ${esc(h.name)}">${icon('more', 17)}</button>
        </div>
        <div class="li-sub">
          ${h.category ? `<span>${esc(h.category)}</span><span class="dot-sep"></span>` : ''}
          <span>30 days: ${rate.pct}% (${rate.done}/${rate.days})</span>
        </div>
        <div class="row mt-2" style="gap:14px">
          <span class="row xs" style="gap:4px;color:${streak ? 'var(--warn)' : 'var(--muted)'}">${icon('flame', 13)} ${streak} day${streak === 1 ? '' : 's'}</span>
          <span class="xs muted">Best ${best}</span>
          <span class="xs muted">${on ? 'Done today' : 'Not yet today'}</span>
        </div>
      </div>
    </div>
    ${monthHeat(h)}
  </section>`;
}

export function renderHabits() {
  const today = todayKey();
  const scheduled = S.habits.filter(scheduledToday);
  const doneToday = scheduled.filter((h) => h.log[today]).length;

  const week = [];
  for (let i = 6; i >= 0; i--) {
    const d = addDays(new Date(), -i);
    const k = ymd(d);
    const done = S.habits.filter((h) => h.log[k]).length;
    week.push({ label: DAYS_SHORT[d.getDay()], value: done, color: k === today ? 'var(--accent)' : undefined });
  }

  const html = `
    <div class="page-head">
      <div class="row-between">
        <div><h1 class="h1">Habit Tracker</h1><p>${doneToday} of ${scheduled.length} done today</p></div>
        <button class="btn btn-primary btn-sm" data-act="habit-new">${icon('plus', 15)} New</button>
      </div>
    </div>
    ${S.habits.length ? `
      <div class="card" style="margin-bottom:12px">
        <div class="card-head"><h3>${icon('analytics', 15)} Last 7 days</h3><span class="xs muted">habits logged per day</span></div>
        ${week.some((w) => w.value) ? '' : '<p class="xs muted" style="margin-bottom:8px">No habits logged in the last week yet.</p>'}
        <div class="bar thick" style="margin-bottom:14px"><i style="width:${pct(doneToday, Math.max(scheduled.length, 1))}%"></i></div>
        <div class="row-between xs muted" style="margin-bottom:6px"><span>Today</span><span>${pct(doneToday, Math.max(scheduled.length, 1))}% of today's habits</span></div>
        <div class="stack-sm">${S.habits.map((h) => {
          const r = habitRate(h, 7);
          return `<div class="row" style="gap:10px">
            <span class="grow small truncate">${esc(h.name)}</span>
            <div class="bar thin" style="width:90px"><i style="width:${r.pct}%"></i></div>
            <span class="xs muted mono" style="width:34px;text-align:right">${r.done}/7</span>
          </div>`;
        }).join('')}</div>
      </div>
      <div class="stack">${S.habits.map(habitCard).join('')}</div>
    ` : emptyState({
      iconName: 'habits',
      title: 'No habits yet',
      body: 'Pick one small thing to repeat daily. Reading, water, a walk — the streak does the rest.',
      action: `<button class="btn btn-primary btn-sm" data-act="habit-new">${icon('plus', 15)} Create your first habit</button>`
    })}
    <p class="xs muted center mt-4">Tap any day in the grid to mark it done or undone.</p>`;

  return { html, mount() { } };
}

function openHabitModal(id) {
  const h = id ? S.habits.find((x) => x.id === id) : null;
  const days = h ? (h.days || []) : [];
  const cats = S.settings.categories.habit || [];
  openModal({
    title: h ? 'Edit habit' : 'New habit',
    body: `<form id="habitForm" data-form="habit">
      <input type="hidden" name="id" value="${esc(h ? h.id : '')}" />
      ${field('Habit name', `<input type="text" name="name" required value="${esc(h ? h.name : '')}" placeholder="e.g. Read 10 pages" autocomplete="off" />`)}
      ${field('Category', `<select name="category">${cats.map((c) => `<option value="${esc(c)}" ${h && h.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>`)}
      <div class="field">
        <label>Days</label>
        <div class="row wrap" style="gap:6px">
          ${DAYS_SHORT.map((d, i) => `<button type="button" class="chip ${days.includes(i) || (!days.length) ? 'active' : ''}" data-act="habit-day-toggle" data-day="${i}" aria-pressed="${days.includes(i) || !days.length}">${d}</button>`).join('')}
        </div>
        <div class="hint">Tap to choose the days this habit is scheduled. All days if none chosen.</div>
      </div>
      <input type="hidden" name="days" value="${esc(days.join(','))}" />
    </form>`,
    footer: `${h ? `<button class="btn btn-danger" data-act="habit-delete" data-id="${esc(h.id)}">${icon('trash', 15)}</button>` : ''}
      <button class="btn btn-ghost" data-act="close-modal">Cancel</button>
      <button class="btn btn-primary" data-act="habit-save">${h ? 'Save changes' : 'Create habit'}</button>`
  });
}

export const actions = {
  'habit-new': () => openHabitModal(null),
  'habit-edit': (el) => openHabitModal(el.dataset.id),
  'habit-day-toggle': (el) => {
    const form = document.querySelector('#habitForm');
    if (!form) return;
    const hidden = form.querySelector('input[name="days"]');
    const day = Number(el.dataset.day);
    let list = hidden.value ? hidden.value.split(',').filter(Boolean).map(Number) : [];
    // If nothing selected yet, treat the pre-highlighted all-days state as all days selected
    if (!list.length) list = [0, 1, 2, 3, 4, 5, 6];
    if (list.includes(day)) list = list.filter((d) => d !== day); else list.push(day);
    hidden.value = list.sort().join(',');
    form.querySelectorAll('[data-act="habit-day-toggle"]').forEach((b) => {
      const on = list.includes(Number(b.dataset.day));
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
  },
  'habit-save': () => {
    const form = document.querySelector('#habitForm');
    if (!form || !validateForm(form)) return;
    const d = formData(form);
    const days = d.days ? d.days.split(',').filter(Boolean).map(Number) : [];
    if (d.id) {
      const h = S.habits.find((x) => x.id === d.id);
      if (h) { h.name = d.name; h.category = d.category; h.days = days; }
      toast('Habit updated');
    } else {
      S.habits.push({ id: uid('habit'), name: d.name, category: d.category, days, log: {}, createdAt: Date.now() });
      toast('Habit created');
    }
    save(); closeModal(); hooks.render();
  },
  'habit-toggle': (el) => {
    const h = S.habits.find((x) => x.id === el.dataset.id);
    if (!h) return;
    const k = todayKey();
    if (h.log[k]) delete h.log[k]; else h.log[k] = true;
    save(); hooks.render();
    if (h.log[k]) toast(`Logged — ${habitStreak(h)} day streak`);
  },
  'habit-toggle-day': (el) => {
    const h = S.habits.find((x) => x.id === el.dataset.id);
    if (!h) return;
    const k = el.dataset.date;
    if (k > todayKey()) return;
    if (h.log[k]) delete h.log[k]; else h.log[k] = true;
    save(); hooks.render();
  },
  'habit-delete': (el) => {
    const id = el.dataset.id;
    const h = S.habits.find((x) => x.id === id);
    if (!h) return;
    confirmDialog({
      title: 'Delete habit?',
      body: `"${h.name}" and its whole history (${Object.keys(h.log).length} logged days) will be removed from this device.`,
      confirmLabel: 'Delete habit',
      onConfirm: () => {
        S.habits = S.habits.filter((x) => x.id !== id);
        save(); closeModal(); hooks.render(); toast('Habit deleted');
      }
    });
  }
};

export const forms = {};
