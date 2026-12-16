/* Finance Manager + Goals & Milestones + Personal Growth */
import {
  S, esc, icon, uid, todayKey, ymd, addDays, parseYmd, fmtDate, fmtTime, relDay, money,
  monthKey, monthBudget, monthTotals, expenseByCategory, goalProgress, sum, pct, clamp,
  svgDonut, svgBars, PALETTE, openModal, closeModal, confirmDialog, toast, save, hooks,
  validateForm, formData, field, emptyState, UI, MONTHS, MONTHS_SHORT
} from './core.js';

/* -------------------------------- finance -------------------------------- */
function shiftMonth(mk, n) {
  const [y, m] = mk.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return monthKey(d);
}

function last6Months(mk) {
  return Array.from({ length: 6 }, (_, i) => shiftMonth(mk, i - 5));
}

function txRow(t) {
  const income = t.type === 'income';
  return `<div class="list-item">
    <span style="width:34px;height:34px;border-radius:10px;flex:none;display:grid;place-items:center;background:${income ? 'var(--success-soft)' : 'var(--surface-3)'};color:${income ? 'var(--success)' : 'var(--muted)'}">
      ${icon(income ? 'download' : 'upload', 16)}
    </span>
    <div class="li-main" data-act="tx-edit" data-id="${esc(t.id)}" role="button" tabindex="0">
      <div class="li-title">${esc(t.note || t.category || (income ? 'Income' : 'Expense'))}</div>
      <div class="li-sub"><span>${esc(t.category)}</span><span class="dot-sep"></span><span>${esc(fmtDate(t.date, { medium: true }))}</span></div>
    </div>
    <div style="text-align:right;flex:none">
      <div class="strong mono" style="color:${income ? 'var(--success)' : 'var(--text)'}">${income ? '+' : '−'}${esc(money(t.amount))}</div>
    </div>
  </div>`;
}

export function renderFinance() {
  const mk = UI.financeMonth;
  const totals = monthTotals(mk);
  const budget = monthBudget(mk);
  const usedPct = budget ? Math.round((totals.expense / budget) * 100) : 0;
  const cats = expenseByCategory(mk);
  const trend = last6Months(mk).map((m) => ({
    label: MONTHS_SHORT[Number(m.split('-')[1]) - 1],
    value: Math.round(monthTotals(m).expense),
    color: m === mk ? 'var(--accent)' : 'var(--border-strong)'
  }));
  const recent = totals.rows.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 12);
  const [yy, mm] = mk.split('-').map(Number);

  const html = `
    <div class="page-head">
      <div class="row-between">
        <div><h1 class="h1">Finance</h1><p>Private ledger — nothing leaves this device</p></div>
        <button class="btn btn-primary btn-sm" data-act="tx-new">${icon('plus', 15)} Add</button>
      </div>
    </div>

    <div class="row-between" style="margin-bottom:12px">
      <button class="icon-btn" data-act="fin-prev" aria-label="Previous month">${icon('left', 18)}</button>
      <div class="cal-title">${esc(MONTHS[mm - 1])} ${yy}</div>
      <button class="icon-btn" data-act="fin-next" aria-label="Next month">${icon('right', 18)}</button>
    </div>

    <div class="card" style="margin-bottom:12px">
      <div class="stat-grid">
        <div class="stat"><b style="color:var(--success)">${esc(money(totals.income))}</b><span>Income</span></div>
        <div class="stat"><b>${esc(money(totals.expense))}</b><span>Expenses</span></div>
        <div class="stat"><b style="color:${totals.balance < 0 ? 'var(--danger)' : 'var(--text)'}">${esc(money(totals.balance))}</b><span>Balance</span></div>
      </div>
      <div class="divider"></div>
      <div class="row-between" style="margin-bottom:8px">
        <span class="small muted">Budget ${budget ? `· ${esc(money(budget))}` : '· not set'}</span>
        <button class="card-link" data-act="budget-edit">${icon('edit', 13)} ${budget ? 'Change' : 'Set budget'}</button>
      </div>
      ${budget ? `
        <div class="bar thick"><i class="${usedPct > 100 ? 'danger' : usedPct > 80 ? 'warn' : 'ok'}" style="width:${clamp(usedPct, 0, 100)}%"></i></div>
        <div class="row-between xs muted mt-2">
          <span>${usedPct}% used</span>
          <span>${usedPct > 100 ? esc(money(totals.expense - budget)) + ' over' : esc(money(budget - totals.expense)) + ' left'}</span>
        </div>` : `<p class="xs muted">Set a monthly budget to track how much of it you have used.</p>`}
    </div>

    ${cats.length ? `<div class="card" style="margin-bottom:12px">
      <div class="card-head"><h3>${icon('analytics', 15)} Spending by category</h3><span class="xs muted">${esc(MONTHS_SHORT[mm - 1])}</span></div>
      <div class="row" style="gap:18px;align-items:center">
        ${svgDonut(cats.map((c, i) => ({ ...c, color: PALETTE[i % PALETTE.length] })), { size: 128, thickness: 15, center: money(totals.expense) })}
        <div class="grow stack-sm">
          ${cats.slice(0, 5).map((c, i) => `<div class="row-between small">
            <span class="row" style="gap:7px"><i style="width:8px;height:8px;border-radius:3px;background:${PALETTE[i % PALETTE.length]};display:inline-block"></i>${esc(c.label)}</span>
            <span class="muted mono">${esc(money(c.value))}</span>
          </div>`).join('')}
        </div>
      </div>
      ${cats.length > 5 ? `<div class="legend">${cats.slice(5).map((c, i) => `<span><i style="background:${PALETTE[(i + 5) % PALETTE.length]}"></i>${esc(c.label)} ${esc(money(c.value))}</span>`).join('')}</div>` : ''}
    </div>` : ''}

    <div class="card" style="margin-bottom:12px">
      <div class="card-head"><h3>${icon('growth', 15)} Expenses, last 6 months</h3></div>
      ${svgBars(trend, { height: 130, label: 'Monthly expenses' })}
      <p class="xs muted" style="margin-top:6px">Bars show total recorded expenses per month. Months with no entries show zero.</p>
    </div>

    <div class="card" style="margin-bottom:12px">
      <div class="card-head"><h3>${icon('wallet', 15)} Transactions</h3><span class="xs muted">${totals.count} this month</span></div>
      ${recent.length ? `<div class="list">${recent.map(txRow).join('')}</div>` : emptyState({ iconName: 'wallet', title: 'No transactions yet', body: 'Add your income and expenses to see where the month goes.', action: `<button class="btn btn-primary btn-sm" data-act="tx-new">${icon('plus', 15)} Add transaction</button>` })}
      ${totals.count > recent.length ? `<button class="btn btn-ghost btn-sm btn-block mt-3" data-act="tx-all">See all ${totals.count}</button>` : ''}
    </div>

    <div class="card">
      <div class="card-head"><h3>${icon('goals', 15)} Savings goals</h3><button class="card-link" data-act="savings-new">${icon('plus', 13)} Add</button></div>
      ${S.savings.length ? `<div class="stack">${S.savings.map((g) => {
        const p = pct(Number(g.saved) || 0, Number(g.target) || 1);
        return `<div>
          <div class="row-between small" style="margin-bottom:6px">
            <span class="truncate" data-act="savings-edit" data-id="${esc(g.id)}" role="button" tabindex="0" style="font-weight:520">${esc(g.name)}</span>
            <span class="muted mono">${esc(money(g.saved || 0))} / ${esc(money(g.target))}</span>
          </div>
          <div class="bar thin"><i class="${p >= 100 ? 'ok' : ''}" style="width:${clamp(p, 0, 100)}%"></i></div>
          ${g.date ? `<div class="xs muted mt-1">Target ${esc(fmtDate(g.date, { medium: true }))}</div>` : ''}
        </div>`;
      }).join('')}</div>` : `<p class="xs muted">No savings goals yet. Add one to keep an eye on what you are setting aside.</p>`}
    </div>

    <p class="xs muted center mt-4">This is a manual ledger. It does not connect to your bank and never moves money.</p>`;

  return { html, mount() { } };
}

function openTxModal(id) {
  const t = id ? S.transactions.find((x) => x.id === id) : null;
  const inc = S.settings.categories.income || [];
  const exp = S.settings.categories.expense || [];
  openModal({
    title: t ? 'Edit transaction' : 'Add transaction',
    body: `<form id="txForm" data-form="tx">
      <input type="hidden" name="id" value="${esc(t ? t.id : '')}" />
      ${field('Type', `<select name="type">
        <option value="expense" ${t && t.type === 'expense' ? 'selected' : ''}>Expense</option>
        <option value="income" ${t && t.type === 'income' ? 'selected' : ''}>Income</option>
      </select>`)}
      ${field('Amount (₹)', `<input type="number" name="amount" step="0.01" min="0" required value="${esc(t ? t.amount : '')}" placeholder="0" inputmode="decimal" />`)}
      ${field('Category', `<select name="category">
        <optgroup label="Expense">${exp.map((c) => `<option value="${esc(c)}" ${t && t.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</optgroup>
        <optgroup label="Income">${inc.map((c) => `<option value="${esc(c)}" ${t && t.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</optgroup>
      </select>`)}
      ${field('Note', `<input type="text" name="note" value="${esc(t ? t.note || '' : '')}" placeholder="What was it for?" />`)}
      ${field('Date', `<input type="date" name="date" required value="${esc(t ? t.date : todayKey())}" />`)}
    </form>`,
    footer: `${t ? `<button class="btn btn-danger" data-act="tx-delete" data-id="${esc(t.id)}">${icon('trash', 15)}</button>` : ''}
      <button class="btn btn-ghost" data-act="close-modal">Cancel</button>
      <button class="btn btn-primary" data-act="tx-save">${t ? 'Save' : 'Add'}</button>`
  });
}

export const actions = {
  'tx-new': () => openTxModal(null),
  'tx-edit': (el) => openTxModal(el.dataset.id),
  'tx-save': () => {
    const form = document.querySelector('#txForm');
    if (!form || !validateForm(form)) return;
    const d = formData(form);
    const amount = Math.round(Number(d.amount) * 100) / 100;
    const payload = { type: d.type, amount, category: d.category, note: d.note || '', date: d.date };
    if (d.id) {
      const t = S.transactions.find((x) => x.id === d.id);
      if (t) Object.assign(t, payload);
      toast('Transaction updated');
    } else {
      S.transactions.unshift({ id: uid('tx'), ...payload, createdAt: Date.now() });
      toast('Transaction added');
    }
    save(); closeModal(); hooks.render();
  },
  'tx-delete': (el) => {
    const id = el.dataset.id;
    confirmDialog({
      title: 'Delete transaction?',
      body: 'This entry will be removed from your ledger.',
      confirmLabel: 'Delete',
      onConfirm: () => { S.transactions = S.transactions.filter((x) => x.id !== id); save(); closeModal(); hooks.render(); toast('Transaction deleted'); }
    });
  },
  'tx-all': () => {
    const rows = monthTotals(UI.financeMonth).rows.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    openModal({
      title: `All transactions · ${UI.financeMonth}`,
      wide: true,
      body: `<div class="list">${rows.map(txRow).join('')}</div>`
    });
  },
  'fin-prev': () => { UI.financeMonth = shiftMonth(UI.financeMonth, -1); hooks.render(); },
  'fin-next': () => { UI.financeMonth = shiftMonth(UI.financeMonth, 1); hooks.render(); },
  'budget-edit': () => {
    const mk = UI.financeMonth;
    const current = S.settings.monthlyBudgets[mk] ?? S.settings.budget ?? '';
    openModal({
      title: 'Monthly budget',
      body: `<form id="budgetForm" data-form="budget">
        <input type="hidden" name="month" value="${esc(mk)}" />
        ${field(`Budget for ${mk} (₹)`, `<input type="number" name="amount" min="0" step="1" value="${esc(current)}" placeholder="0" inputmode="decimal" />`, { hint: 'Set 0 to remove the budget for this month.' })}
        ${field('Default for every month (₹)', `<input type="number" name="defaultAmount" min="0" step="1" value="${esc(S.settings.budget || '')}" placeholder="0" inputmode="decimal" />`, { hint: 'Used for any month without its own budget.' })}
      </form>`,
      footer: `<button class="btn btn-ghost" data-act="close-modal">Cancel</button>
        <button class="btn btn-primary" data-act="budget-save">Save budget</button>`
    });
  },
  'budget-save': () => {
    const form = document.querySelector('#budgetForm');
    if (!form || !validateForm(form)) return;
    const d = formData(form);
    const amt = Number(d.amount) || 0;
    if (amt > 0) S.settings.monthlyBudgets[d.month] = amt;
    else delete S.settings.monthlyBudgets[d.month];
    S.settings.budget = Number(d.defaultAmount) || 0;
    save(); closeModal(); hooks.render(); toast('Budget saved');
  },
  'savings-new': () => openSavingsModal(null),
  'savings-edit': (el) => openSavingsModal(el.dataset.id)
};

function openSavingsModal(id) {
  const g = id ? S.savings.find((x) => x.id === id) : null;
  openModal({
    title: g ? 'Edit savings goal' : 'New savings goal',
    body: `<form id="savingsForm" data-form="savings">
      <input type="hidden" name="id" value="${esc(g ? g.id : '')}" />
      ${field('Name', `<input type="text" name="name" required value="${esc(g ? g.name : '')}" placeholder="e.g. Emergency fund" />`)}
      <div class="field-row">
        ${field('Target (₹)', `<input type="number" name="target" min="0" step="1" required value="${esc(g ? g.target : '')}" inputmode="decimal" />`)}
        ${field('Saved so far (₹)', `<input type="number" name="saved" min="0" step="1" value="${esc(g ? g.saved || 0 : 0)}" inputmode="decimal" />`)}
      </div>
      ${field('Target date', `<input type="date" name="date" value="${esc(g ? g.date || '' : '')}" />`)}
    </form>`,
    footer: `${g ? `<button class="btn btn-danger" data-act="savings-delete" data-id="${esc(g.id)}">${icon('trash', 15)}</button>` : ''}
      <button class="btn btn-ghost" data-act="close-modal">Cancel</button>
      <button class="btn btn-primary" data-act="savings-save">Save</button>`
  });
}

Object.assign(actions, {
  'savings-save': () => {
    const form = document.querySelector('#savingsForm');
    if (!form || !validateForm(form)) return;
    const d = formData(form);
    const payload = { name: d.name, target: Number(d.target) || 0, saved: Number(d.saved) || 0, date: d.date || '' };
    if (d.id) {
      const g = S.savings.find((x) => x.id === d.id);
      if (g) Object.assign(g, payload);
    } else {
      S.savings.push({ id: uid('sav'), ...payload });
    }
    save(); closeModal(); hooks.render(); toast('Savings goal saved');
  },
  'savings-delete': (el) => {
    const id = el.dataset.id;
    confirmDialog({
      title: 'Delete savings goal?',
      body: 'This goal will be removed.',
      confirmLabel: 'Delete',
      onConfirm: () => { S.savings = S.savings.filter((x) => x.id !== id); save(); closeModal(); hooks.render(); }
    });
  }
});

/* --------------------------------- goals --------------------------------- */
function goalCard(g) {
  const p = goalProgress(g);
  const done = (g.milestones || []).filter((m) => m.done).length;
  return `<section class="card">
    <div class="row-between" style="align-items:flex-start">
      <div class="grow">
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <span class="li-title" style="font-weight:600;font-size:15.5px">${esc(g.title)}</span>
          ${g.completed ? '<span class="badge badge-ok">Completed</span>' : ''}
        </div>
        <div class="li-sub">
          <span class="badge badge-${esc(g.priority || 'medium')}">${esc(g.priority || 'medium')}</span>
          ${g.category ? `<span>${esc(g.category)}</span>` : ''}
          ${g.targetDate ? `<span class="dot-sep"></span><span>${esc(fmtDate(g.targetDate, { medium: true }))}</span>` : ''}
        </div>
      </div>
      <button class="icon-btn" style="width:32px;height:32px" data-act="goal-edit" data-id="${esc(g.id)}" aria-label="Edit goal">${icon('more', 17)}</button>
    </div>
    ${g.description ? `<p class="small muted mt-2" style="line-height:1.55">${esc(g.description)}</p>` : ''}
    <div class="row-between xs muted" style="margin:12px 0 6px"><span>${done} of ${(g.milestones || []).length} milestones</span><span class="mono">${p}%</span></div>
    <div class="bar"><i class="${g.completed ? 'ok' : ''}" style="width:${p}%"></i></div>
    ${(g.milestones || []).length ? `<div class="mt-3 stack-sm">${g.milestones.map((m) => `
      <div class="row" style="gap:10px">
        <button class="check square" data-act="milestone-toggle" data-goal="${esc(g.id)}" data-id="${esc(m.id)}" aria-checked="${!!m.done}" aria-label="${esc(m.title)}">${icon('check', 12)}</button>
        <span class="small ${m.done ? 'muted' : ''}" style="${m.done ? 'text-decoration:line-through' : ''}">${esc(m.title)}</span>
      </div>`).join('')}</div>` : ''}
    <button class="btn btn-ghost btn-sm mt-3" data-act="milestone-new" data-goal="${esc(g.id)}">${icon('plus', 14)} Add milestone</button>
  </section>`;
}

export function renderGoals() {
  const active = S.goals.filter((g) => !g.completed);
  const done = S.goals.filter((g) => g.completed);
  const list = UI.goalFilter === 'active' ? active : UI.goalFilter === 'completed' ? done : S.goals;
  const avg = active.length ? Math.round(sum(active, (g) => goalProgress(g)) / active.length) : 0;

  const html = `
    <div class="page-head">
      <div class="row-between">
        <div><h1 class="h1">Goals</h1><p>${active.length} active · average progress ${avg}%</p></div>
        <button class="btn btn-primary btn-sm" data-act="goal-new">${icon('plus', 15)} New</button>
      </div>
    </div>
    <div class="segmented" style="margin-bottom:14px">
      ${[['active', 'Active'], ['completed', 'Completed'], ['all', 'All']].map(([v, l]) => `<button data-act="goal-filter" data-filter="${v}" class="${UI.goalFilter === v ? 'active' : ''}">${l}</button>`).join('')}
    </div>
    ${list.length ? `<div class="stack">${list.map(goalCard).join('')}</div>` : emptyState({
      iconName: 'goals',
      title: UI.goalFilter === 'completed' ? 'Nothing completed yet' : 'No goals yet',
      body: 'A goal with milestones is easier to finish than a wish. Break one into small steps.',
      action: `<button class="btn btn-primary btn-sm" data-act="goal-new">${icon('plus', 15)} Create a goal</button>`
    })}`;
  return { html, mount() { } };
}

export function openGoalModal(id) {
  const g = id ? S.goals.find((x) => x.id === id) : null;
  const cats = S.settings.categories.goal || [];
  openModal({
    title: g ? 'Edit goal' : 'New goal',
    wide: true,
    body: `<form id="goalForm" data-form="goal">
      <input type="hidden" name="id" value="${esc(g ? g.id : '')}" />
      ${field('Goal', `<input type="text" name="title" required value="${esc(g ? g.title : '')}" placeholder="e.g. Run 10 km without stopping" />`)}
      ${field('Why it matters', `<textarea name="description" placeholder="Optional">${esc(g ? g.description || '' : '')}</textarea>`)}
      <div class="field-row">
        ${field('Category', `<select name="category">${cats.map((c) => `<option value="${esc(c)}" ${g && g.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>`)}
        ${field('Priority', `<select name="priority">${['low', 'medium', 'high', 'urgent'].map((p) => `<option value="${p}" ${g && g.priority === p ? 'selected' : ''}>${p[0].toUpperCase() + p.slice(1)}</option>`).join('')}</select>`)}
      </div>
      ${field('Target date', `<input type="date" name="targetDate" value="${esc(g ? g.targetDate || '' : '')}" />`)}
      <div class="switch" style="border:0;padding:0">
        <div><div class="switch-label">Completed</div><div class="switch-sub">Mark this goal as finished</div></div>
        <button type="button" class="toggle" data-act="goal-completed-toggle" aria-checked="${g && g.completed ? 'true' : 'false'}" aria-label="Completed"></button>
      </div>
      <input type="hidden" name="completed" value="${g && g.completed ? '1' : ''}" />
    </form>`,
    footer: `${g ? `<button class="btn btn-danger" data-act="goal-delete" data-id="${esc(g.id)}">${icon('trash', 15)}</button>` : ''}
      <button class="btn btn-ghost" data-act="close-modal">Cancel</button>
      <button class="btn btn-primary" data-act="goal-save">${g ? 'Save' : 'Create goal'}</button>`
  });
}

Object.assign(actions, {
  'goal-new': () => openGoalModal(null),
  'goal-edit': (el) => openGoalModal(el.dataset.id),
  'goal-filter': (el) => { UI.goalFilter = el.dataset.filter; hooks.render(); },
  'goal-completed-toggle': (el) => {
    const on = el.getAttribute('aria-checked') === 'true';
    el.setAttribute('aria-checked', String(!on));
    const form = document.querySelector('#goalForm');
    if (form) form.querySelector('input[name="completed"]').value = on ? '' : '1';
  },
  'goal-save': () => {
    const form = document.querySelector('#goalForm');
    if (!form || !validateForm(form)) return;
    const d = formData(form);
    const payload = {
      title: d.title, description: d.description || '', category: d.category,
      priority: d.priority, targetDate: d.targetDate || '', completed: d.completed === '1'
    };
    if (d.id) {
      const g = S.goals.find((x) => x.id === d.id);
      if (g) Object.assign(g, payload);
      toast('Goal updated');
    } else {
      S.goals.unshift({ id: uid('goal'), ...payload, milestones: [], createdAt: Date.now() });
      toast('Goal created');
    }
    save(); closeModal(); hooks.render();
  },
  'goal-delete': (el) => {
    const id = el.dataset.id;
    const g = S.goals.find((x) => x.id === id);
    confirmDialog({
      title: 'Delete goal?',
      body: `"${g ? g.title : 'This goal'}" and its milestones will be removed.`,
      confirmLabel: 'Delete',
      onConfirm: () => { S.goals = S.goals.filter((x) => x.id !== id); save(); closeModal(); hooks.render(); toast('Goal deleted'); }
    });
  },
  'milestone-new': (el) => {
    const goalId = el.dataset.goal;
    openModal({
      title: 'Add milestone',
      body: `<form id="milestoneForm" data-form="milestone">
        <input type="hidden" name="goal" value="${esc(goalId)}" />
        ${field('Milestone', `<input type="text" name="title" required placeholder="e.g. Run 5 km" autocomplete="off" />`)}
      </form>`,
      footer: `<button class="btn btn-ghost" data-act="close-modal">Cancel</button>
        <button class="btn btn-primary" data-act="milestone-save">Add</button>`
    });
  },
  'milestone-save': () => {
    const form = document.querySelector('#milestoneForm');
    if (!form || !validateForm(form)) return;
    const d = formData(form);
    const g = S.goals.find((x) => x.id === d.goal);
    if (!g) return;
    g.milestones = g.milestones || [];
    g.milestones.push({ id: uid('ms'), title: d.title, done: false });
    save(); closeModal(); hooks.render(); toast('Milestone added');
  },
  'milestone-toggle': (el) => {
    const g = S.goals.find((x) => x.id === el.dataset.goal);
    if (!g) return;
    const m = (g.milestones || []).find((x) => x.id === el.dataset.id);
    if (!m) return;
    m.done = !m.done;
    if (g.milestones.every((x) => x.done) && g.milestones.length) { g.completed = true; toast('All milestones done — goal completed'); }
    save(); hooks.render();
  }
});

/* --------------------------------- growth -------------------------------- */
function learningRow(l) {
  const p = clamp(Number(l.progress) || 0, 0, 100);
  return `<div class="card" style="padding:14px">
    <div class="row-between">
      <div class="grow">
        <div class="li-title" style="font-weight:560">${esc(l.title)}</div>
        <div class="li-sub"><span>${esc(l.type)}</span>${l.status === 'done' ? '<span class="dot-sep"></span><span class="badge badge-ok">Finished</span>' : ''}</div>
      </div>
      <button class="icon-btn" style="width:32px;height:32px" data-act="learn-edit" data-id="${esc(l.id)}" aria-label="Edit">${icon('more', 17)}</button>
    </div>
    <div class="row mt-3" style="gap:12px">
      <input type="range" min="0" max="100" step="5" value="${p}" data-change="learn-progress" data-id="${esc(l.id)}" aria-label="Progress for ${esc(l.title)}" style="flex:1;accent-color:var(--accent)" />
      <span class="small mono muted" style="width:38px;text-align:right">${p}%</span>
    </div>
    ${l.notes ? `<p class="xs muted mt-2">${esc(l.notes)}</p>` : ''}
  </div>`;
}

export function renderGrowth() {
  const tab = UI.growthTab;
  const books = S.learning.filter((l) => l.type === 'book' && l.status === 'done').length;
  const readingTarget = Number(S.readingGoal.target) || 0;
  const readingPct = readingTarget ? clamp(Math.round((books / readingTarget) * 100), 0, 999) : 0;

  const tabs = [['learning', 'Learning'], ['achievements', 'Achievements'], ['reading', 'Reading'], ['reflections', 'Reflections']];

  let body = '';
  if (tab === 'learning') {
    body = S.learning.length
      ? `<div class="stack">${S.learning.map(learningRow).join('')}</div>`
      : emptyState({ iconName: 'book', title: 'Nothing in progress', body: 'Track a book, course or skill here and keep the percentage honest.', action: `<button class="btn btn-primary btn-sm" data-act="learn-new">${icon('plus', 15)} Add something</button>` });
  }
  if (tab === 'achievements') {
    body = S.achievements.length
      ? `<div class="card" style="padding:6px">${S.achievements.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')).map((a) => `
          <div class="list-item">
            <span style="color:var(--accent);flex:none;margin-top:2px">${icon('star', 17)}</span>
            <div class="li-main"><div class="li-title">${esc(a.title)}</div>
            <div class="li-sub"><span>${esc(fmtDate(a.date, { medium: true }))}</span>${a.note ? `<span class="dot-sep"></span><span>${esc(a.note)}</span>` : ''}</div></div>
            <button class="icon-btn" data-act="ach-delete" data-id="${esc(a.id)}" aria-label="Delete achievement">${icon('trash', 16)}</button>
          </div>`).join('')}</div>`
      : emptyState({ iconName: 'star', title: 'No achievements logged', body: 'Write down the things you finished. Future you will want the reminder.', action: `<button class="btn btn-primary btn-sm" data-act="ach-new">${icon('plus', 15)} Add achievement</button>` });
  }
  if (tab === 'reading') {
    body = `<div class="card">
      <div class="card-head"><h3>${icon('book', 15)} Reading goal ${S.readingGoal.year}</h3><button class="card-link" data-act="reading-goal-edit">${icon('edit', 13)} Edit</button></div>
      <div class="stat-grid" style="margin-bottom:14px">
        <div class="stat"><b>${books}</b><span>Books finished</span></div>
        <div class="stat"><b>${readingTarget || '—'}</b><span>Target</span></div>
        <div class="stat"><b>${readingTarget ? readingPct + '%' : '—'}</b><span>Of goal</span></div>
      </div>
      <div class="bar thick"><i class="${readingPct >= 100 ? 'ok' : ''}" style="width:${clamp(readingPct, 0, 100)}%"></i></div>
      <p class="xs muted mt-2">Books are counted from Learning items with type “book” and status “finished”.</p>
    </div>
    ${S.learning.filter((l) => l.type === 'book').length ? `<div class="stack mt-3">${S.learning.filter((l) => l.type === 'book').map(learningRow).join('')}</div>` : ''}`;
  }
  if (tab === 'reflections') {
    const entries = S.journal.slice().sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 10);
    body = entries.length
      ? `<div class="card" style="padding:6px">${entries.map((j) => `
          <div class="list-item">
            <span style="width:34px;flex:none;text-align:center;font-size:18px">${esc(j.mood || '·')}</span>
            <div class="li-main" data-act="goto-journal" data-date="${esc(j.date)}" role="button" tabindex="0">
              <div class="li-title">${esc(fmtDate(j.date, { medium: true }))}</div>
              <div class="li-sub"><span class="truncate">${esc((j.learn || j.well || j.body || 'No words yet').slice(0, 90))}</span></div>
            </div>
          </div>`).join('')}</div>`
      : emptyState({ iconName: 'journal', title: 'No reflections yet', body: 'Your journal entries show up here as your personal improvement history.', action: `<button class="btn btn-ghost btn-sm" data-act="goto" data-route="journal">Open journal</button>` });
  }

  const html = `
    <div class="page-head">
      <div class="row-between">
        <div><h1 class="h1">Personal Growth</h1><p>${S.learning.length} learning item${S.learning.length === 1 ? '' : 's'} · ${books} book${books === 1 ? '' : 's'} finished</p></div>
        ${tab === 'learning' ? `<button class="btn btn-primary btn-sm" data-act="learn-new">${icon('plus', 15)} Add</button>` : tab === 'achievements' ? `<button class="btn btn-primary btn-sm" data-act="ach-new">${icon('plus', 15)} Add</button>` : ''}
      </div>
    </div>
    <div class="chip-row" style="margin-bottom:14px">
      ${tabs.map(([v, l]) => `<button class="chip ${tab === v ? 'active' : ''}" data-act="growth-tab" data-tab="${v}">${l}</button>`).join('')}
    </div>
    ${body}`;
  return { html, mount() { } };
}

Object.assign(actions, {
  'growth-tab': (el) => { UI.growthTab = el.dataset.tab; hooks.render(); },
  'learn-new': () => openLearnModal(null),
  'learn-edit': (el) => openLearnModal(el.dataset.id),
  'learn-save': () => {
    const form = document.querySelector('#learnForm');
    if (!form || !validateForm(form)) return;
    const d = formData(form);
    const payload = { title: d.title, type: d.type, progress: clamp(Number(d.progress) || 0, 0, 100), status: d.status, notes: d.notes || '' };
    if (payload.status === 'done') payload.progress = 100;
    if (d.id) {
      const l = S.learning.find((x) => x.id === d.id);
      if (l) Object.assign(l, payload);
    } else {
      S.learning.unshift({ id: uid('lrn'), ...payload, createdAt: Date.now() });
    }
    save(); closeModal(); hooks.render(); toast('Saved');
  },
  'learn-delete': (el) => {
    const id = el.dataset.id;
    confirmDialog({
      title: 'Delete item?',
      body: 'This learning item will be removed.',
      confirmLabel: 'Delete',
      onConfirm: () => { S.learning = S.learning.filter((x) => x.id !== id); save(); closeModal(); hooks.render(); }
    });
  },
  'ach-new': () => {
    openModal({
      title: 'Add achievement',
      body: `<form id="achForm" data-form="ach">
        ${field('What did you achieve?', `<input type="text" name="title" required placeholder="e.g. Finished first 10 km run" />`)}
        ${field('Date', `<input type="date" name="date" required value="${todayKey()}" />`)}
        ${field('Note', `<input type="text" name="note" placeholder="Optional" />`)}
      </form>`,
      footer: `<button class="btn btn-ghost" data-act="close-modal">Cancel</button><button class="btn btn-primary" data-act="ach-save">Add</button>`
    });
  },
  'ach-save': () => {
    const form = document.querySelector('#achForm');
    if (!form || !validateForm(form)) return;
    const d = formData(form);
    S.achievements.push({ id: uid('ach'), title: d.title, date: d.date, note: d.note || '' });
    save(); closeModal(); hooks.render(); toast('Achievement logged');
  },
  'ach-delete': (el) => {
    const id = el.dataset.id;
    confirmDialog({
      title: 'Delete achievement?', body: 'This entry will be removed.', confirmLabel: 'Delete',
      onConfirm: () => { S.achievements = S.achievements.filter((x) => x.id !== id); save(); hooks.render(); }
    });
  },
  'reading-goal-edit': () => {
    openModal({
      title: 'Reading goal',
      body: `<form id="readingForm" data-form="reading">
        ${field('Year', `<input type="number" name="year" min="2000" max="2100" step="1" value="${esc(S.readingGoal.year)}" />`)}
        ${field('Books to read', `<input type="number" name="target" min="0" step="1" value="${esc(S.readingGoal.target)}" />`)}
      </form>`,
      footer: `<button class="btn btn-ghost" data-act="close-modal">Cancel</button><button class="btn btn-primary" data-act="reading-save">Save</button>`
    });
  },
  'reading-save': () => {
    const form = document.querySelector('#readingForm');
    if (!form || !validateForm(form)) return;
    const d = formData(form);
    S.readingGoal = { year: Number(d.year) || new Date().getFullYear(), target: Number(d.target) || 0 };
    save(); closeModal(); hooks.render(); toast('Reading goal saved');
  },
  'goto-journal': (el) => {
    UI.journalDate = el.dataset.date;
    location.hash = '#/journal';
    hooks.render();
  }
});

function openLearnModal(id) {
  const l = id ? S.learning.find((x) => x.id === id) : null;
  openModal({
    title: l ? 'Edit learning item' : 'New learning item',
    body: `<form id="learnForm" data-form="learn">
      <input type="hidden" name="id" value="${esc(l ? l.id : '')}" />
      ${field('Title', `<input type="text" name="title" required value="${esc(l ? l.title : '')}" placeholder="e.g. Deep Work, Spanish A1, React" />`)}
      <div class="field-row">
        ${field('Type', `<select name="type">${['book', 'course', 'skill', 'other'].map((t) => `<option value="${t}" ${l && l.type === t ? 'selected' : ''}>${t[0].toUpperCase() + t.slice(1)}</option>`).join('')}</select>`)}
        ${field('Status', `<select name="status">${[['active', 'In progress'], ['done', 'Finished']].map(([v, t]) => `<option value="${v}" ${l && l.status === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}
      </div>
      ${field('Progress (%)', `<input type="number" name="progress" min="0" max="100" step="5" value="${esc(l ? l.progress || 0 : 0)}" />`)}
      ${field('Notes', `<textarea name="notes" placeholder="Optional">${esc(l ? l.notes || '' : '')}</textarea>`)}
    </form>`,
    footer: `${l ? `<button class="btn btn-danger" data-act="learn-delete" data-id="${esc(l.id)}">${icon('trash', 15)}</button>` : ''}
      <button class="btn btn-ghost" data-act="close-modal">Cancel</button>
      <button class="btn btn-primary" data-act="learn-save">Save</button>`
  });
}

export const forms = {};

export const changes = {
  'learn-progress': (el) => {
    const l = S.learning.find((x) => x.id === el.dataset.id);
    if (!l) return;
    l.progress = Number(el.value) || 0;
    if (l.progress >= 100) { l.progress = 100; l.status = 'done'; }
    else if (l.status === 'done' && l.progress < 100) l.status = 'active';
    save();
    const label = el.parentElement.querySelector('span');
    if (label) label.textContent = l.progress + '%';
    if (l.progress === 100) hooks.render();
  }
};
