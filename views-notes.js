/* Notes & Ideas + Personal Journal */
import {
  S, esc, icon, uid, todayKey, ymd, addDays, parseYmd, fmtDate, fmtTime, relDay,
  openModal, closeModal, confirmDialog, toast, save, hooks, validateForm, formData,
  field, emptyState, UI, journalFor
} from './core.js';

/* --------------------------------- notes --------------------------------- */
function noteFiltered() {
  const q = UI.noteQuery.toLowerCase();
  return S.notes
    .filter((n) => (UI.noteCategory === 'all' || n.category === UI.noteCategory))
    .filter((n) => !q || [n.title, n.body, (n.tags || []).join(' '), n.category].join(' ').toLowerCase().includes(q))
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.updatedAt || 0) - (a.updatedAt || 0));
}

function noteCards() {
  const list = noteFiltered();
  if (!list.length) {
    return emptyState({
      iconName: 'notes',
      title: UI.noteQuery ? 'No notes match that' : 'No notes yet',
      body: UI.noteQuery ? 'Try a different word, or clear the search.' : 'Ideas, references, half-thoughts — keep them here so your head stays clear.',
      action: `<button class="btn btn-primary btn-sm" data-act="note-new">${icon('plus', 15)} New note</button>`
    });
  }
  return `<div class="grid grid-2-sm" style="grid-template-columns:repeat(auto-fill,minmax(200px,1fr))">
    ${list.map((n) => `<button class="note-card" data-act="note-edit" data-id="${esc(n.id)}">
      <div class="row-between">
        <span class="nc-title truncate">${esc(n.title || 'Untitled')}</span>
        ${n.pinned ? `<span style="color:var(--accent)">${icon('pin', 14)}</span>` : ''}
      </div>
      <div class="nc-body">${esc(n.body || 'Empty note')}</div>
      <div class="nc-foot">
        <span>${esc(n.category || 'Unfiled')}</span><span class="dot-sep"></span>
        <span>${esc(fmtDate(ymd(new Date(n.updatedAt || n.createdAt || Date.now()))))}</span>
        ${(n.tags || []).slice(0, 2).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}
      </div>
    </button>`).join('')}
  </div>`;
}

export function renderNotes() {
  const cats = ['all'].concat(S.settings.categories.note || []);
  const html = `
    <div class="page-head">
      <div class="row-between">
        <div><h1 class="h1">Notes &amp; Ideas</h1><p>${S.notes.length} note${S.notes.length === 1 ? '' : 's'} · ${S.notes.filter((n) => n.pinned).length} pinned</p></div>
        <button class="btn btn-primary btn-sm" data-act="note-new">${icon('plus', 15)} New</button>
      </div>
    </div>
    <div class="search-input-wrap" style="margin-bottom:10px">
      ${icon('search', 16)}
      <input type="search" id="noteSearch" placeholder="Search notes" aria-label="Search notes" value="${esc(UI.noteQuery)}" />
    </div>
    <div class="chip-row" style="margin-bottom:12px">
      ${cats.map((c) => `<button class="chip ${UI.noteCategory === c ? 'active' : ''}" data-act="note-cat" data-cat="${esc(c)}">${esc(c === 'all' ? 'All' : c)}</button>`).join('')}
    </div>
    <div id="noteList">${noteCards()}</div>`;
  return {
    html,
    mount(root) {
      const input = root.querySelector('#noteSearch');
      const box = root.querySelector('#noteList');
      input.addEventListener('input', () => { UI.noteQuery = input.value; box.innerHTML = noteCards(); });
    }
  };
}

export function openNoteModal(id) {
  const n = id ? S.notes.find((x) => x.id === id) : null;
  const cats = S.settings.categories.note || [];
  openModal({
    title: n ? 'Edit note' : 'New note',
    wide: true,
    body: `<form id="noteForm" data-form="note">
      <input type="hidden" name="id" value="${esc(n ? n.id : '')}" />
      <div class="field"><label>Title</label><input type="text" name="title" value="${esc(n ? n.title : '')}" placeholder="Untitled" data-autosave autocomplete="off" /></div>
      <div class="field"><label>Note</label><textarea name="body" data-autosave placeholder="Write freely…" style="min-height:190px">${esc(n ? n.body : '')}</textarea></div>
      <div class="field-row">
        <div class="field"><label>Category</label><select name="category" data-autosave>${cats.map((c) => `<option value="${esc(c)}" ${n && n.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
        <div class="field"><label>Tags</label><input type="text" name="tags" value="${esc(n ? (n.tags || []).join(', ') : '')}" placeholder="comma, separated" data-autosave /></div>
      </div>
      <div class="row-between mt-2">
        <span class="xs muted" id="noteSavedHint">${n ? 'Changes save automatically' : 'A new note is created as you type'}</span>
        <button type="button" class="btn btn-sm btn-ghost" data-act="note-pin" data-id="${esc(n ? n.id : '')}" aria-pressed="${n && n.pinned ? 'true' : 'false'}">${icon('pin', 14)} ${n && n.pinned ? 'Pinned' : 'Pin'}</button>
      </div>
    </form>`,
    footer: `${n ? `<button class="btn btn-danger" data-act="note-delete" data-id="${esc(n.id)}">${icon('trash', 15)}</button>` : ''}
      <button class="btn btn-primary" data-act="note-save">Done</button>`,
    onOpen(root) {
      const form = root.querySelector('#noteForm');
      let timer = null;
      const persist = () => {
        const d = formData(form);
        const tags = String(d.tags || '').split(',').map((s) => s.trim()).filter(Boolean);
        if (d.id) {
          const note = S.notes.find((x) => x.id === d.id);
          if (note) { note.title = d.title; note.body = d.body; note.category = d.category; note.tags = tags; note.updatedAt = Date.now(); }
        } else if (String(d.title || d.body).trim()) {
          const created = { id: uid('note'), title: d.title || (d.body || '').split('\n')[0].slice(0, 70) || 'Untitled', body: d.body, category: d.category, tags, pinned: false, createdAt: Date.now(), updatedAt: Date.now() };
          S.notes.unshift(created);
          form.querySelector('input[name="id"]').value = created.id;
          const pinBtn = form.querySelector('[data-act="note-pin"]');
          if (pinBtn) pinBtn.dataset.id = created.id;
        } else return;
        save();
        const hint = root.querySelector('#noteSavedHint');
        if (hint) { hint.textContent = 'Saved'; setTimeout(() => { hint.textContent = 'Changes save automatically'; }, 1200); }
      };
      form.addEventListener('input', (e) => {
        if (!e.target.matches('[data-autosave]')) return;
        clearTimeout(timer);
        timer = setTimeout(persist, 650);
      });
      form.addEventListener('submit', (e) => e.preventDefault());
    }
  });
}

export const actions = {
  'note-new': () => openNoteModal(null),
  'note-edit': (el) => openNoteModal(el.dataset.id),
  'note-cat': (el) => { UI.noteCategory = el.dataset.cat; hooks.render(); },
  'note-save': () => {
    const form = document.querySelector('#noteForm');
    if (!form) { closeModal(); return; }
    const d = formData(form);
    const tags = String(d.tags || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (d.id) {
      const n = S.notes.find((x) => x.id === d.id);
      if (n) { n.title = d.title || 'Untitled'; n.body = d.body; n.category = d.category; n.tags = tags; n.updatedAt = Date.now(); }
    } else if (String(d.title || d.body).trim()) {
      S.notes.unshift({ id: uid('note'), title: d.title || (d.body || '').split('\n')[0].slice(0, 70) || 'Untitled', body: d.body, category: d.category, tags, pinned: false, createdAt: Date.now(), updatedAt: Date.now() });
    }
    save(); closeModal(); hooks.render(); toast('Note saved');
  },
  'note-pin': (el) => {
    const id = el.dataset.id;
    const n = S.notes.find((x) => x.id === id);
    if (!n) { toast('Start writing first — the note is saved automatically'); return; }
    n.pinned = !n.pinned;
    el.setAttribute('aria-pressed', String(n.pinned));
    el.innerHTML = `${icon('pin', 14)} ${n.pinned ? 'Pinned' : 'Pin'}`;
    save();
  },
  'note-delete': (el) => {
    const id = el.dataset.id;
    const n = S.notes.find((x) => x.id === id);
    confirmDialog({
      title: 'Delete note?',
      body: `"${n ? n.title : 'This note'}" will be removed permanently.`,
      confirmLabel: 'Delete',
      onConfirm: () => { S.notes = S.notes.filter((x) => x.id !== id); save(); closeModal(); hooks.render(); toast('Note deleted'); }
    });
  }
};

export const forms = {};

/* -------------------------------- journal -------------------------------- */
const MOODS = [
  { emoji: '😄', label: 'Great' },
  { emoji: '🙂', label: 'Good' },
  { emoji: '😐', label: 'Okay' },
  { emoji: '😕', label: 'Low' },
  { emoji: '😔', label: 'Rough' }
];

const PROMPTS = [
  { key: 'well', label: 'What went well today?' },
  { key: 'learn', label: 'What did I learn?' },
  { key: 'improve', label: 'What could I improve tomorrow?' },
  { key: 'grateful', label: 'What am I grateful for?' }
];

function journalEntry(key) { return journalFor(key); }

function entryList() {
  const q = (UI.noteQuery || '').toLowerCase();
  const rows = S.journal
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .filter((j) => !q || [j.date, j.body, j.well, j.learn, j.improve, j.grateful].join(' ').toLowerCase().includes(q))
    .slice(0, 30);
  if (!rows.length) return '';
  return `<div class="section-label">Past entries</div>
  <div class="card" style="padding:6px">${rows.map((j) => {
    const preview = (j.body || j.well || j.learn || j.grateful || j.improve || '').replace(/\s+/g, ' ').slice(0, 90);
    return `<div class="list-item">
      <div style="width:40px;flex:none;text-align:center;font-size:19px">${esc(j.mood || '·')}</div>
      <div class="li-main" data-act="journal-open" data-date="${esc(j.date)}" role="button" tabindex="0">
        <div class="li-title">${esc(relDay(j.date))} <span class="xs muted" style="font-weight:400">${esc(fmtDate(j.date, { medium: true }))}</span></div>
        <div class="li-sub"><span class="truncate">${esc(preview || 'Empty entry')}</span></div>
      </div>
      <button class="icon-btn" data-act="journal-delete" data-date="${esc(j.date)}" aria-label="Delete entry">${icon('trash', 16)}</button>
    </div>`;
  }).join('')}</div>`;
}

export function renderJournal() {
  const key = UI.journalDate;
  const e = journalEntry(key) || { mood: '', well: '', learn: '', improve: '', grateful: '', body: '' };
  const isToday = key === todayKey();

  const html = `
    <div class="page-head">
      <div class="row-between">
        <div><h1 class="h1">Journal</h1><p>${S.journal.length} entr${S.journal.length === 1 ? 'y' : 'ies'} · private to this device</p></div>
      </div>
    </div>
    <div class="card" style="margin-bottom:12px">
      <div class="row-between" style="margin-bottom:12px">
        <button class="icon-btn" data-act="journal-prev" aria-label="Previous day">${icon('left', 18)}</button>
        <div style="text-align:center">
          <div class="strong" style="font-size:15px">${esc(relDay(key) === 'Today' ? 'Today' : fmtDate(key, { medium: true }))}</div>
          <div class="xs muted">${esc(isToday ? fmtDate(key, { long: true }) : relDay(key))}</div>
        </div>
        <button class="icon-btn" data-act="journal-next" aria-label="Next day" ${isToday ? 'disabled style="opacity:.3"' : ''}>${icon('right', 18)}</button>
      </div>
      <div class="field">
        <label>Mood</label>
        <div class="mood-row">
          ${MOODS.map((m) => `<button class="mood-btn ${e.mood === m.emoji ? 'active' : ''}" data-act="journal-mood" data-mood="${m.emoji}" aria-label="${m.label}" title="${m.label}">${m.emoji}</button>`).join('')}
        </div>
      </div>
      <form id="journalForm" data-form="journal">
        <input type="hidden" name="date" value="${esc(key)}" />
        <input type="hidden" name="mood" value="${esc(e.mood || '')}" />
        ${PROMPTS.map((p) => `<div class="field"><label>${esc(p.label)}</label>
          <textarea name="${p.key}" data-autosave placeholder="…" style="min-height:64px">${esc(e[p.key] || '')}</textarea></div>`).join('')}
        <div class="field"><label>Anything else</label>
          <textarea name="body" data-autosave placeholder="Free write. No one else reads this." style="min-height:130px">${esc(e.body || '')}</textarea></div>
        <div class="row-between">
          <span class="xs muted" id="journalHint">Saved automatically as you write</span>
          <button class="btn btn-primary btn-sm" type="submit">${icon('check', 14)} Save entry</button>
        </div>
      </form>
    </div>
    <div class="search-input-wrap" style="margin-bottom:6px">
      ${icon('search', 16)}
      <input type="search" id="journalSearch" placeholder="Search your journal" aria-label="Search journal entries" />
    </div>
    <div id="journalList">${entryList()}</div>`;
  return {
    html,
    mount(root) {
      const form = root.querySelector('#journalForm');
      let timer = null;
      const persist = () => {
        const d = formData(form);
        upsertJournal(d);
        const hint = root.querySelector('#journalHint');
        if (hint) { hint.textContent = 'Saved'; setTimeout(() => { hint.textContent = 'Saved automatically as you write'; }, 1200); }
      };
      form.addEventListener('input', (ev) => {
        if (!ev.target.matches('[data-autosave]')) return;
        clearTimeout(timer);
        timer = setTimeout(persist, 700);
      });
      form.addEventListener('submit', (ev) => { ev.preventDefault(); persist(); toast('Entry saved'); });
      const search = root.querySelector('#journalSearch');
      const list = root.querySelector('#journalList');
      search.addEventListener('input', () => { UI.noteQuery = search.value; list.innerHTML = entryList(); });
    }
  };
}

function upsertJournal(d) {
  let entry = S.journal.find((j) => j.date === d.date);
  const payload = {
    date: d.date,
    mood: d.mood || '',
    well: d.well || '',
    learn: d.learn || '',
    improve: d.improve || '',
    grateful: d.grateful || '',
    body: d.body || ''
  };
  const empty = !payload.mood && !payload.well && !payload.learn && !payload.improve && !payload.grateful && !payload.body.trim();
  if (entry) {
    Object.assign(entry, payload, { updatedAt: Date.now() });
    if (empty) S.journal = S.journal.filter((j) => j.date !== d.date);
  } else if (!empty) {
    S.journal.unshift({ id: uid('jr'), ...payload, updatedAt: Date.now(), createdAt: Date.now() });
  }
  save();
}

Object.assign(actions, {
  'journal-prev': () => { UI.journalDate = ymd(addDays(parseYmd(UI.journalDate), -1)); hooks.render(); },
  'journal-next': () => { UI.journalDate = ymd(addDays(parseYmd(UI.journalDate), 1)); if (UI.journalDate > todayKey()) UI.journalDate = todayKey(); hooks.render(); },
  'journal-open': (el) => { UI.journalDate = el.dataset.date; hooks.render(); },
  'journal-mood': (el) => {
    const form = document.querySelector('#journalForm');
    const mood = el.dataset.mood;
    const current = form.querySelector('input[name="mood"]').value;
    form.querySelector('input[name="mood"]').value = current === mood ? '' : mood;
    const d = formData(form);
    upsertJournal(d);
    hooks.render();
  },
  'journal-delete': (el) => {
    const date = el.dataset.date;
    confirmDialog({
      title: 'Delete this entry?',
      body: `Your entry for ${fmtDate(date, { medium: true })} will be removed permanently.`,
      confirmLabel: 'Delete',
      onConfirm: () => { S.journal = S.journal.filter((j) => j.date !== date); save(); hooks.render(); toast('Entry deleted'); }
    });
  }
});

Object.assign(forms, {});
