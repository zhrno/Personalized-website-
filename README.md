# Personal Life OS

**One Space. Your Entire Life.**

A private, offline-first personal life management app: tasks, habits, calendar, finance, notes, journal, goals, growth, analytics, weekly reports, reminders — all in one installable web app.

No account. No server. No tracking. Every record is stored in your own browser (IndexedDB) on your own device.

---

## What is in the box

```
index.html              app shell
styles.css              design system (light / dark / system, 6 accents)
manifest.webmanifest    PWA manifest (installable, app shortcuts)
sw.js                   service worker (offline app shell)
icons/                  app icons (192, 512, maskable, apple-touch)
js/core.js              state, IndexedDB storage, utilities, charts, icons
js/app.js               router, drawer, quick actions, global search, notifications
js/views-home.js        dashboard (8 reorderable widgets)
js/views-tasks.js       tasks
js/views-habits.js      habit tracker
js/views-plan.js        calendar & planner + reminders
js/views-notes.js       notes & ideas + journal
js/views-grow.js        finance + goals + personal growth
js/views-insight.js     analytics + weekly reports + settings
js/sample.js            clearly-labelled demo data (load / clear from the UI)
netlify.toml            static hosting config
```

There is no build step and no dependencies. The files run exactly as they are.

---

## Deploy it (pick one)

**Option A — Netlify Drop (fastest, no terminal)**

1. Go to <https://app.netlify.com/drop>
2. Drag the **`lifeos` folder** (or this zip) onto the page.
3. Done — you get a live `*.netlify.app` URL. Rename the site in *Site configuration*.

**Option B — deploy into the project already created for you**

The Netlify project `personal-life-os-ybz1` exists in your team but has no files yet. From inside this folder:

```bash
npx netlify-cli login
npx netlify-cli link --site personal-life-os-ybz1
npx netlify-cli deploy --prod --dir .
```

Your URL will be `https://personal-life-os-ybz1.netlify.app`.

**Option C — any static host**

Upload the folder to Netlify, Vercel, Cloudflare Pages, GitHub Pages or any web server. Nothing else is required. (If you host it in a subfolder, keep all files together — the app uses relative paths.)

---

## Install it on Android

1. Open the site in **Chrome**.
2. Tap the **⋮** menu → **Add to Home screen** / **Install app**.
3. It opens full-screen, with its own icon, and works with no internet.

On iPhone use Safari → Share → *Add to Home Screen*.

---

## How your data works

- Everything lives in **IndexedDB** in this browser, on this device. Nothing is uploaded anywhere.
- **Clearing browser data, uninstalling the browser, or a private/incognito window will lose your data.**
- So: **Settings → Your data → Export everything (JSON)** regularly. That file is your backup and the only way to move to another device. Import it back with *Import a backup*.
- Sample data is always labelled *“Sample data”* on the dashboard and can be removed with *Settings → Remove sample data*. Anything you created yourself stays.

### Notifications

Reminders and device notifications work **while the app is open** (tab or installed window). Because there is no server, nothing can be pushed to a closed app — the Reminders page always lists what is due. The app never claims otherwise.

---

## Feature map

| Area | What it does |
| --- | --- |
| Home | Greeting, live clock, progress ring, top-3 priorities, upcoming events & deadlines, habit checklist, goals, quick note, daily thought, finance snapshot. Reorder or hide any widget. |
| Tasks | Create / edit / delete, 4 priorities, due date + time, categories, tags, recurrence (daily / weekly / monthly), reminders, search, 5 views, quick complete. |
| Habits | Custom habits, chosen days, one-tap logging, tap any past day in the month grid, streaks, best streak, 7- and 30-day rates, heatmap. |
| Calendar | Month / week / day views, events with times and notes, tasks with due dates appear automatically, day timeline. |
| Finance | Income & expenses, categories, per-month and default budgets, spending donut, 6-month trend, savings goals, edit/delete. Manual ledger only — no bank connection. |
| Notes | Fast notes with autosave, categories, tags, pinning, search. |
| Journal | One entry per day, mood, four prompts, free writing, autosave, searchable history. |
| Goals | Goals with milestones, progress bars, categories, priorities, target dates, completion. |
| Growth | Learning tracker with progress, books finished, reading goal, achievements, reflections. |
| Analytics | 7 / 30 / 90-day ranges, completion rate, habit consistency, goal progress — each with the formula written out. No invented scores. |
| Reports | Auto-generated weekly report: accomplished, habits maintained, unfinished, goal progress, what needs attention, money. Export as text or print to PDF. |
| Reminders | Task, event and custom reminders in one list, browser notification permission, honest limits. |
| Settings | Name, photo, theme, accent, date/time format, first day of week, notification prefs, all category lists, default budget, export / import, erase. |

---

## Shortcuts

- **Ctrl / ⌘ + K** — search everything
- **Esc** — close dialog, drawer or quick actions
- Swipe from the left edge to open the menu; swipe left to close it

---

## Notes for future changes

- State shape lives in `defaultState()` in `js/core.js`; `migrate()` fills in anything missing, so old backups keep working.
- A new page is: a `render…()` function returning `{ html, mount }`, an entry in `ROUTES` and `NAV` in `js/app.js`, and an icon in `ICON_PATHS`.
- Bump `VERSION` in `sw.js` when you change cached files, or users keep the old copy.
