/* =========================================================================
   Personal Life OS — core
   State, IndexedDB persistence, utilities, UI primitives, charts, icons.
   ========================================================================= */

/* ---------------------------------- utils -------------------------------- */
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
export const uid = (p = 'id') => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);
export const pad2 = (n) => String(n).padStart(2, '0');
export const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
export const sum = (arr, f = (x) => x) => arr.reduce((a, b) => a + (Number(f(b)) || 0), 0);
export const uniq = (arr) => Array.from(new Set(arr));

export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function ymd(d = new Date()) {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}
export function parseYmd(s) {
  const p = String(s || '').split('-').map(Number);
  return new Date(p[0] || 1970, (p[1] || 1) - 1, p[2] || 1);
}
export const todayKey = () => ymd(new Date());
export function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
export function startOfDay(d = new Date()) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
export function startOfWeek(d = new Date(), firstDay = 1) {
  const x = startOfDay(d);
  const diff = (x.getDay() - firstDay + 7) % 7;
  return addDays(x, -diff);
}
export function daysInMonth(y, m) { return new Date(y, m + 1, 0).getDate(); }
export function monthKey(d = new Date()) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1); }
export function diffDays(a, b) { return Math.round((startOfDay(b) - startOfDay(a)) / 86400000); }

export function fmtDate(key, opts = {}) {
  if (!key) return '—';
  const d = key instanceof Date ? key : parseYmd(String(key).slice(0, 10));
  if (isNaN(d.getTime())) return '—';
  const dd = pad2(d.getDate()), mm = pad2(d.getMonth() + 1), yyyy = d.getFullYear();
  const f = (S.settings && S.settings.dateFormat) || 'dd/mm/yyyy';
  if (opts.long) return `${DAYS_SHORT[d.getDay()]}, ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${yyyy}`;
  if (opts.medium) return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${yyyy}`;
  if (opts.short) return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
  if (f === 'mm/dd/yyyy') return `${mm}/${dd}/${yyyy}`;
  if (f === 'yyyy-mm-dd') return `${yyyy}-${mm}-${dd}`;
  if (f === 'd mmm yyyy') return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${yyyy}`;
  return `${dd}/${mm}/${yyyy}`;
}

export function fmtTime(hm) {
  if (!hm) return '';
  const [H, M] = String(hm).split(':').map(Number);
  if (isNaN(H)) return '';
  const tf = (S.settings && S.settings.timeFormat) || '24h';
  if (tf === '24h') return pad2(H) + ':' + pad2(M || 0);
  const ap = H >= 12 ? 'PM' : 'AM';
  return `${H % 12 || 12}:${pad2(M || 0)} ${ap}`;
}

export function fmtStamp(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return `${fmtDate(d)} · ${fmtTime(pad2(d.getHours()) + ':' + pad2(d.getMinutes()))}`;
}

export function relDay(key) {
  const t = todayKey();
  if (key === t) return 'Today';
  if (key === ymd(addDays(new Date(), 1))) return 'Tomorrow';
  if (key === ymd(addDays(new Date(), -1))) return 'Yesterday';
  return fmtDate(key, { short: true });
}

export const money = (n) => '₹' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: Math.abs(Number(n)) % 1 ? 2 : 0 }).format(Number(n) || 0);
export const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);

/* --------------------------------- storage ------------------------------- */
const DB_NAME = 'lifeos-db';
const STORE = 'kv';
let _db = null;

function openDB() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('no-idb'));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('blocked'));
  });
}

export async function idbGet(key) {
  try {
    _db = _db || (await openDB());
    return await new Promise((resolve, reject) => {
      const tx = _db.transaction(STORE, 'readonly');
      const r = tx.objectStore(STORE).get(key);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  } catch (e) {
    const raw = localStorage.getItem('lifeos:' + key);
    return raw ? JSON.parse(raw) : undefined;
  }
}

export async function idbSet(key, value) {
  try {
    _db = _db || (await openDB());
    await new Promise((resolve, reject) => {
      const tx = _db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    return true;
  } catch (e) {
    try { localStorage.setItem('lifeos:' + key, JSON.stringify(value)); return true; }
    catch (e2) { toast('Could not save — storage may be full'); return false; }
  }
}

export async function idbDel(key) {
  try {
    _db = _db || (await openDB());
    await new Promise((resolve) => {
      const tx = _db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(key);
      tx.oncomplete = resolve; tx.onerror = resolve;
    });
  } catch (e) { localStorage.removeItem('lifeos:' + key); }
}

/* ---------------------------------- state -------------------------------- */
export function defaultState() {
  return {
    version: 1,
    profile: { name: 'Tharun', avatar: null },
    settings: {
      theme: 'system',
      accent: 'blue',
      dateFormat: 'dd/mm/yyyy',
      timeFormat: '24h',
      firstDay: 1,
      notifications: { enabled: false, tasks: true, events: true, habits: true },
      dashboardHidden: [],
      dashboardOrder: [],
      categories: {
        task: ['Personal', 'Work', 'Health', 'Learning', 'Home', 'Errands'],
        habit: ['Health', 'Mind', 'Learning', 'Routine'],
        income: ['Salary', 'Freelance', 'Other'],
        expense: ['Food', 'Transport', 'Bills', 'Shopping', 'Health', 'Entertainment', 'Other'],
        note: ['Ideas', 'Reference', 'Personal'],
        goal: ['Personal', 'Financial', 'Learning', 'Fitness', 'Career']
      },
      budget: 0,
      monthlyBudgets: {},
      onboarded: false,
      sample: false
    },
    tasks: [],
    habits: [],
    events: [],
    transactions: [],
    notes: [],
    journal: [],
    goals: [],
    savings: [],
    learning: [],
    achievements: [],
    reminders: [],
    readingGoal: { year: new Date().getFullYear(), target: 12 },
    meta: { createdAt: Date.now(), lastSaved: null }
  };
}

export let S = defaultState();

export function migrate(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;
  const out = { ...base, ...raw };
  out.profile = { ...base.profile, ...(raw.profile || {}) };
  out.settings = { ...base.settings, ...(raw.settings || {}) };
  out.settings.notifications = { ...base.settings.notifications, ...((raw.settings || {}).notifications || {}) };
  out.settings.categories = { ...base.settings.categories, ...((raw.settings || {}).categories || {}) };
  out.settings.monthlyBudgets = { ...((raw.settings || {}).monthlyBudgets || {}) };
  out.readingGoal = { ...base.readingGoal, ...(raw.readingGoal || {}) };
  out.meta = { ...base.meta, ...(raw.meta || {}) };
  ['tasks', 'habits', 'events', 'transactions', 'notes', 'journal', 'goals', 'savings', 'learning', 'achievements', 'reminders']
    .forEach((k) => { if (!Array.isArray(out[k])) out[k] = []; });
  if (!Array.isArray(out.settings.dashboardHidden)) out.settings.dashboardHidden = [];
  // habit logs must exist
  out.habits = out.habits.map((h) => ({ ...h, log: h.log && typeof h.log === 'object' ? h.log : {} }));
  return out;
}

export async function initState() {
  const saved = await idbGet('state');
  S = migrate(saved);
  applyTheme();
  return S;
}

let saveTimer = null;
let savedPill = null;
export function save({ silent = true } = {}) {
  S.meta.lastSaved = Date.now();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    await idbSet('state', S);
    if (!silent) return;
    showSaved();
  }, 180);
}

function showSaved() {
  if (!savedPill) {
    savedPill = document.createElement('div');
    savedPill.className = 'saved-pill';
    savedPill.textContent = 'Saved';
    document.body.appendChild(savedPill);
  }
  savedPill.classList.add('show');
  clearTimeout(showSaved._t);
  showSaved._t = setTimeout(() => savedPill.classList.remove('show'), 1100);
}

export function replaceState(next) { S = migrate(next); save(); }

/* ------------------------------- registries ------------------------------ */
export const ACTIONS = {};
export const FORMS = {};
export const hooks = { render: () => { }, afterRender: () => { } };

/* --------------------------------- theme --------------------------------- */
export function applyTheme() {
  const t = (S.settings && S.settings.theme) || 'system';
  const dark = t === 'dark' || (t === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.accent = (S.settings && S.settings.accent) || 'blue';
  const meta = document.querySelector('meta[name="theme-color"]:not([media])');
  if (meta) meta.setAttribute('content', dark ? '#111112' : '#f7f7f5');
}
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if ((S.settings && S.settings.theme) === 'system') applyTheme();
});

/* --------------------------------- icons --------------------------------- */
const ICON_PATHS = {
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  home: '<path d="M4 11l8-7 8 7v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M9.5 21v-6h5v6"/>',
  tasks: '<rect x="4" y="4" width="16" height="16" rx="3.2"/><path d="M8.4 12.2l2.5 2.5 4.7-4.9"/>',
  habits: '<path d="M4 10a6 6 0 0 1 6-6h8"/><path d="M15 1.6L18.6 4 15 6.4"/><path d="M20 14a6 6 0 0 1-6 6H6"/><path d="M9 22.4L5.4 20 9 17.6"/>',
  calendar: '<rect x="3.4" y="5" width="17.2" height="15.4" rx="3.2"/><path d="M3.4 10h17.2M8 3v4M16 3v4"/>',
  finance: '<rect x="3.4" y="6" width="17.2" height="12.6" rx="3"/><path d="M3.4 10.2h17.2"/><circle cx="16.4" cy="14.6" r="1.1"/>',
  notes: '<path d="M6.2 3.4h6.6l4.9 4.9v11.3a1.6 1.6 0 0 1-1.6 1.6H6.2a1.6 1.6 0 0 1-1.6-1.6V5a1.6 1.6 0 0 1 1.6-1.6z"/><path d="M12.8 3.4v5h5M8.2 13h7M8.2 16.4h4.6"/>',
  journal: '<path d="M6 3.2h11.2a1.8 1.8 0 0 1 1.8 1.8v15.8H8a2 2 0 0 1-2-2z"/><path d="M8 3.2v17.6"/>',
  goals: '<circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="4.2"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/>',
  growth: '<path d="M4 16.4l5.6-5.6 3.6 3.6L20 7.6"/><path d="M14.6 7.6H20V13"/>',
  analytics: '<path d="M5 20V10.4M12 20V4.2M19 20v-6.6"/>',
  reports: '<rect x="5" y="4.4" width="14" height="16.2" rx="2.6"/><path d="M8.8 4.4V3.2h6.4v1.2"/><path d="M8.6 10.2h6.8M8.6 13.6h6.8M8.6 17h4"/>',
  bell: '<path d="M6.6 9.6a5.4 5.4 0 0 1 10.8 0c0 4 1.4 5.4 1.4 5.4H5.2s1.4-1.4 1.4-5.4z"/><path d="M10 18.4a2 2 0 0 0 4 0"/>',
  settings: '<path d="M4 8.4h9.2M18 8.4h2M4 15.6h4M12.8 15.6H20"/><circle cx="15.6" cy="8.4" r="2.2"/><circle cx="10.4" cy="15.6" r="2.2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.6"/><path d="M16 16l4.2 4.2"/>',
  left: '<path d="M14.4 5.6L8 12l6.4 6.4"/>',
  right: '<path d="M9.6 5.6L16 12l-6.4 6.4"/>',
  trash: '<path d="M4.6 7h14.8M9.6 7V4.8h4.8V7M6.6 7l.8 12.2A1.6 1.6 0 0 0 9 20.6h6a1.6 1.6 0 0 0 1.6-1.4L17.4 7"/>',
  edit: '<path d="M4.6 19.4h3.8l9.6-9.6-3.8-3.8-9.6 9.6z"/><path d="M14.2 5.6l3.8 3.8"/>',
  check: '<path d="M5 12.6l4.6 4.6L19 6.6"/>',
  pin: '<path d="M9.4 4h5.2l-.9 4.8 3.4 3.4H6.9l3.4-3.4z"/><path d="M12 12.2V20"/>',
  flame: '<path d="M12 20.6a5.8 5.8 0 0 0 5.8-5.8C17.8 10.3 12 3.4 12 3.4S6.2 10.3 6.2 14.8A5.8 5.8 0 0 0 12 20.6z"/>',
  clock: '<circle cx="12" cy="12" r="8.2"/><path d="M12 7.4V12l3.1 2"/>',
  alert: '<path d="M12 4.4l8.4 15H3.6z"/><path d="M12 10v3.8M12 16.8h.01"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.6v2M12 19.4v2M2.6 12h2M19.4 12h2M5.6 5.6l1.5 1.5M16.9 16.9l1.5 1.5M18.4 5.6l-1.5 1.5M7.1 16.9l-1.5 1.5"/>',
  moon: '<path d="M20.2 14.6A8.6 8.6 0 0 1 9.4 3.8a8.6 8.6 0 1 0 10.8 10.8z"/>',
  monitor: '<rect x="3.4" y="5" width="17.2" height="11.4" rx="2.2"/><path d="M9 20h6M12 16.4V20"/>',
  download: '<path d="M12 4v10M8 10.4l4 4 4-4"/><path d="M5 19.6h14"/>',
  upload: '<path d="M12 20V10M8 13.6l4-4 4 4"/><path d="M5 4.4h14"/>',
  user: '<circle cx="12" cy="8.4" r="3.6"/><path d="M5 20.2c1.3-3.5 3.9-5.1 7-5.1s5.7 1.6 7 5.1"/>',
  star: '<path d="M12 4l2.5 5.2 5.6.8-4.1 4 1 5.6-5-2.8-5 2.8 1-5.6-4.1-4 5.6-.8z"/>',
  filter: '<path d="M4 6h16l-6.2 7.2v5.4l-3.6 1.8v-7.2z"/>',
  sparkle: '<path d="M12 3.2l1.9 5.3 5.3 1.9-5.3 1.9L12 17.6l-1.9-5.3L4.8 10.4l5.3-1.9z"/><path d="M18.6 16.4l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7z"/>',
  book: '<path d="M4 5.2A2.2 2.2 0 0 1 6.2 3H19v16.4H6.2A2.2 2.2 0 0 0 4 21.6z"/><path d="M4 5.2v16.4"/>',
  arrow: '<path d="M5 12h13.4M13 6.4l5.4 5.6-5.4 5.6"/>',
  more: '<circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/>',
  target: '<circle cx="12" cy="12" r="8.4"/><path d="M12 3.6v3M12 17.4v3M3.6 12h3M17.4 12h3"/>',
  inbox: '<path d="M4 13.6l2.6-7.2A2 2 0 0 1 8.5 5h7a2 2 0 0 1 1.9 1.4l2.6 7.2v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M4 13.6h4l1.2 2.2h5.6L16 13.6h4"/>',
  repeat: '<path d="M4.6 10.4a5.4 5.4 0 0 1 5.4-5.4h9"/><path d="M16.4 2.6L19.4 5l-3 2.4"/><path d="M19.4 13.6a5.4 5.4 0 0 1-5.4 5.4h-9"/><path d="M7.6 21.4L4.6 19l3-2.4"/>',
  wallet: '<rect x="3.4" y="6.2" width="17.2" height="12.4" rx="3"/><path d="M3.4 10.4h17.2"/><path d="M15.6 14.6h2"/>'
};

export function icon(name, size = 20, extra = '') {
  const p = ICON_PATHS[name] || ICON_PATHS.inbox;
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" width="${size}" height="${size}" aria-hidden="true" ${extra}>${p}</svg>`;
}

/* --------------------------------- toast --------------------------------- */
export function toast(msg, ms = 2200) {
  const root = $('#toastRoot');
  if (!root) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  root.appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, ms);
}

/* --------------------------------- modal --------------------------------- */
let lastFocus = null;
export function openModal({ title, body, footer = '', wide = false, onOpen = null, hideHead = false }) {
  const root = $('#modalRoot');
  lastFocus = document.activeElement;
  root.innerHTML = `
    <div class="modal-scrim" data-act="close-modal"></div>
    <div class="sheet ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title || 'Dialog')}">
      <div class="grabber"></div>
      ${hideHead ? '' : `<div class="sheet-head"><h2>${esc(title || '')}</h2>
        <button class="icon-btn" data-act="close-modal" aria-label="Close dialog">${icon('x', 20)}</button></div>`}
      <div class="sheet-body">${body}</div>
      ${footer ? `<div class="sheet-foot">${footer}</div>` : ''}
    </div>`;
  root.classList.add('open');
  document.body.classList.add('no-scroll');
  if (onOpen) onOpen(root);
  const first = root.querySelector('input:not([type=hidden]), textarea, select');
  if (first && window.innerWidth >= 700) setTimeout(() => first.focus(), 60);
}

export function closeModal() {
  const root = $('#modalRoot');
  root.classList.remove('open');
  root.innerHTML = '';
  if (!document.querySelector('.drawer.open')) document.body.classList.remove('no-scroll');
  if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) { } }
}

let confirmCb = null;
export function confirmDialog({ title = 'Are you sure?', body = '', confirmLabel = 'Confirm', danger = true, onConfirm }) {
  confirmCb = onConfirm;
  openModal({
    title,
    body: `<p class="small muted" style="line-height:1.6">${esc(body)}</p>`,
    footer: `<button class="btn btn-ghost" data-act="close-modal">Cancel</button>
             <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-act="confirm-yes">${esc(confirmLabel)}</button>`
  });
}
export function runConfirm() {
  const cb = confirmCb; confirmCb = null;
  closeModal();
  if (cb) cb();
}

/* ------------------------------- validation ------------------------------ */
export function validateForm(form) {
  let ok = true;
  $$('.field', form).forEach((f) => f.classList.remove('invalid'));
  $$('input, textarea, select', form).forEach((el) => {
    const field = el.closest('.field');
    const val = String(el.value ?? '').trim();
    if (el.hasAttribute('required') && !val) {
      if (field) { field.classList.add('invalid'); const e = field.querySelector('.err'); if (e) e.textContent = el.dataset.msg || 'This field is required'; }
      ok = false;
    }
    if (el.type === 'number' && val !== '') {
      const n = Number(val);
      if (isNaN(n) || n < 0) {
        if (field) { field.classList.add('invalid'); const e = field.querySelector('.err'); if (e) e.textContent = 'Enter a valid amount (0 or more)'; }
        ok = false;
      }
    }
    if (el.dataset.min && val !== '' && Number(val) < Number(el.dataset.min)) {
      if (field) { field.classList.add('invalid'); const e = field.querySelector('.err'); if (e) e.textContent = 'Must be at least ' + el.dataset.min; }
      ok = false;
    }
  });
  if (!ok) toast('Please check the highlighted fields');
  return ok;
}

export function formData(form) {
  const out = {};
  new FormData(form).forEach((v, k) => { out[k] = typeof v === 'string' ? v.trim() : v; });
  return out;
}

export function field(label, inner, { hint = '', err = 'This field is required' } = {}) {
  return `<div class="field"><label>${esc(label)}</label>${inner}<div class="err">${esc(err)}</div>${hint ? `<div class="hint">${esc(hint)}</div>` : ''}</div>`;
}

export function emptyState({ iconName = 'inbox', title = 'Nothing here yet', body = '', action = '' }) {
  return `<div class="empty">${icon(iconName, 28)}<b>${esc(title)}</b><p>${esc(body)}</p>${action ? `<div class="mt-3">${action}</div>` : ''}</div>`;
}

/* --------------------------------- charts -------------------------------- */
export const PALETTE = ['#3b6ea5', '#4a7c59', '#a8763e', '#7a5a8c', '#2f7d75', '#a4576a', '#6b7280', '#8a6a3a'];

export function svgBars(items, { height = 132, showValues = true, label = 'Bar chart' } = {}) {
  const W = 300, H = height, top = 14, bottom = H - 34;
  const n = Math.max(items.length, 1);
  const slot = W / n;
  const bw = Math.min(slot * 0.6, 30);
  const max = Math.max(...items.map((d) => Number(d.value) || 0), 1);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(label)}">`;
  items.forEach((d, i) => {
    const v = Number(d.value) || 0;
    const h = (v / max) * (bottom - top);
    const x = slot * i + (slot - bw) / 2;
    const y = bottom - h;
    s += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(h, 2).toFixed(1)}" rx="4" fill="${d.color || 'var(--accent)'}" opacity="${v ? 0.9 : 0.25}"/>`;
    if (showValues && v) s += `<text x="${(x + bw / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" style="fill:var(--text);font-weight:600">${esc(String(d.value))}</text>`;
    s += `<text x="${(x + bw / 2).toFixed(1)}" y="${H - 12}" text-anchor="middle">${esc(d.label)}</text>`;
  });
  s += `<line x1="0" y1="${bottom}" x2="${W}" y2="${bottom}" stroke="var(--border)" stroke-width="1"/></svg>`;
  return s;
}

export function svgDonut(items, { size = 132, thickness = 15, center = '', label = 'Donut chart' } = {}) {
  const total = sum(items, (d) => d.value);
  const r = (size - thickness) / 2;
  const c = size / 2;
  const circ = 2 * Math.PI * r;
  let off = 0;
  let s = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${esc(label)}"><g transform="rotate(-90 ${c} ${c})">`;
  if (!total) {
    s += `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="var(--surface-3)" stroke-width="${thickness}"/>`;
  } else {
    items.forEach((d, i) => {
      const v = Number(d.value) || 0;
      if (!v) return;
      const len = circ * (v / total);
      s += `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${d.color || PALETTE[i % PALETTE.length]}" stroke-width="${thickness}" stroke-dasharray="${len.toFixed(2)} ${(circ - len).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}"/>`;
      off += len;
    });
  }
  s += `</g>`;
  if (center) s += `<text x="${c}" y="${c + 5}" text-anchor="middle" style="fill:var(--text);font-weight:660;font-size:14px">${esc(center)}</text>`;
  s += `</svg>`;
  return s;
}

export function svgLine(points, { height = 110, label = 'Trend chart', fill = true } = {}) {
  const W = 300, H = height, top = 12, bottom = H - 26, left = 6, right = W - 6;
  const n = points.length;
  const max = Math.max(...points.map((p) => Number(p.value) || 0), 1);
  const step = n > 1 ? (right - left) / (n - 1) : 0;
  const xy = points.map((p, i) => [left + step * i, bottom - ((Number(p.value) || 0) / max) * (bottom - top)]);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(label)}">`;
  s += `<line x1="0" y1="${bottom}" x2="${W}" y2="${bottom}" stroke="var(--border)" stroke-width="1"/>`;
  if (xy.length > 1) {
    const d = xy.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    if (fill) s += `<path d="${d} L${xy[xy.length - 1][0].toFixed(1)} ${bottom} L${xy[0][0].toFixed(1)} ${bottom} Z" fill="var(--accent)" opacity="0.1"/>`;
    s += `<path d="${d}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  xy.forEach((p, i) => {
    s += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.6" fill="var(--accent)"/>`;
    const lbl = points[i].label;
    if (lbl) s += `<text x="${p[0].toFixed(1)}" y="${H - 8}" text-anchor="middle">${esc(lbl)}</text>`;
  });
  s += `</svg>`;
  return s;
}

export function progressRing(done, total, { size = 66, thickness = 7, label = 'done' } = {}) {
  const p = total > 0 ? clamp(done / total, 0, 1) : 0;
  const r = (size - thickness) / 2;
  const c = size / 2;
  const circ = 2 * Math.PI * r;
  return `<div class="ring" style="width:${size}px;height:${size}px">
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="var(--surface-3)" stroke-width="${thickness}"/>
      <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="var(--accent)" stroke-width="${thickness}"
        stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${(circ * (1 - p)).toFixed(1)}" stroke-linecap="round"/>
    </svg>
    <div class="ring-label"><b>${Math.round(p * 100)}%</b><span>${esc(label)}</span></div>
  </div>`;
}

/* ------------------------------ derived data ----------------------------- */
export const TASK_PRIORITY = { urgent: { label: 'Urgent', rank: 0 }, high: { label: 'High', rank: 1 }, medium: { label: 'Medium', rank: 2 }, low: { label: 'Low', rank: 3 } };

export function taskDueKey(t) { return t.due ? String(t.due).slice(0, 10) : ''; }
export function taskIsOverdue(t) {
  if (t.completed || !t.due) return false;
  const d = new Date(t.due);
  if (String(t.due).length <= 10) return taskDueKey(t) < todayKey();
  return d.getTime() < Date.now();
}
export function sortTasks(list) {
  return list.slice().sort((a, b) => {
    if (!!a.completed !== !!b.completed) return a.completed ? 1 : -1;
    const ra = (TASK_PRIORITY[a.priority] || TASK_PRIORITY.medium).rank;
    const rb = (TASK_PRIORITY[b.priority] || TASK_PRIORITY.medium).rank;
    if (a.due && b.due && a.due !== b.due) return a.due < b.due ? -1 : 1;
    if (a.due && !b.due) return -1;
    if (!a.due && b.due) return 1;
    if (ra !== rb) return ra - rb;
    return (a.createdAt || 0) - (b.createdAt || 0);
  });
}

export function habitStreak(h) {
  let streak = 0;
  let d = new Date();
  if (!h.log[ymd(d)]) d = addDays(d, -1);
  for (let i = 0; i < 730; i++) {
    const k = ymd(d);
    if (h.log[k]) { streak++; d = addDays(d, -1); } else break;
  }
  return streak;
}
export function habitLongestStreak(h) {
  const keys = Object.keys(h.log).filter((k) => h.log[k]).sort();
  let best = 0, cur = 0, prev = null;
  keys.forEach((k) => {
    if (prev && diffDays(parseYmd(prev), parseYmd(k)) === 1) cur++; else cur = 1;
    best = Math.max(best, cur);
    prev = k;
  });
  return best;
}
export function habitDoneOn(h, key) { return !!h.log[key]; }
export function habitRate(h, days = 30, endKey = todayKey()) {
  let done = 0;
  const end = parseYmd(endKey);
  for (let i = 0; i < days; i++) { if (h.log[ymd(addDays(end, -i))]) done++; }
  return { done, days, pct: pct(done, days) };
}
export function habitsDoneToday() { return S.habits.filter((h) => h.log[todayKey()]).length; }

export function tasksDueOn(key) {
  return S.tasks.filter((t) => taskDueKey(t) === key);
}
export function eventsOn(key) {
  return S.events.filter((e) => e.date === key).sort((a, b) => (a.start || '99') < (b.start || '99') ? -1 : 1);
}
export function goalProgress(g) {
  if (!g.milestones || !g.milestones.length) return g.completed ? 100 : 0;
  return pct(g.milestones.filter((m) => m.done).length, g.milestones.length);
}

export function monthBudget(mKey) {
  const override = S.settings.monthlyBudgets && S.settings.monthlyBudgets[mKey];
  if (override != null && override !== '') return Number(override);
  return Number(S.settings.budget) || 0;
}
export function monthTotals(mKey) {
  const rows = S.transactions.filter((t) => String(t.date).slice(0, 7) === mKey);
  const income = sum(rows.filter((t) => t.type === 'income'), (t) => t.amount);
  const expense = sum(rows.filter((t) => t.type === 'expense'), (t) => t.amount);
  return { income, expense, balance: income - expense, count: rows.length, rows };
}
export function expenseByCategory(mKey) {
  const rows = S.transactions.filter((t) => t.type === 'expense' && String(t.date).slice(0, 7) === mKey);
  const map = new Map();
  rows.forEach((t) => map.set(t.category || 'Other', (map.get(t.category || 'Other') || 0) + Number(t.amount || 0)));
  return Array.from(map.entries()).sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value }));
}

export function journalFor(key) { return S.journal.find((j) => j.date === key) || null; }

/* ------------------------------ small helpers ---------------------------- */
export function download(filename, content, mime = 'application/json') {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Still up';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  if (h < 21) return 'Good evening';
  return 'Good night';
}

export function initials(name) {
  return String(name || 'You').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'Y';
}

export const UI = {
  taskView: 'today',
  taskQuery: '',
  taskCategory: 'all',
  calMode: 'month',
  calMonth: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  calSel: todayKey(),
  journalDate: todayKey(),
  noteQuery: '',
  noteCategory: 'all',
  financeMonth: monthKey(),
  financeTab: 'overview',
  goalFilter: 'active',
  reportWeek: null,
  growthTab: 'learning',
  searchQuery: ''
};
