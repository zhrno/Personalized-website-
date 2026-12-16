/* Clearly-labelled sample data so the app can be explored before real use. */
import { S, uid, ymd, addDays, todayKey, monthKey, save } from './core.js';

export function loadSample() {
  const base = new Date();
  const k = (n) => ymd(addDays(base, n));
  const mk = monthKey();
  const dayInMonth = (d) => `${mk}-${String(d).padStart(2, '0')}`;
  const mkFlag = { sample: true };

  const tasks = [
    { title: 'Review the quarterly budget', notes: 'Check the three biggest expense categories and adjust the food budget.', due: k(0) + 'T18:00', priority: 'high', category: 'Work', recurrence: 'none', tags: ['finance'] },
    { title: 'Book the dentist appointment', notes: '', due: k(0) + 'T11:00', priority: 'urgent', category: 'Health', recurrence: 'none', tags: [] },
    { title: 'Read 20 pages of Deep Work', notes: 'Chapter 3 onwards.', due: k(0), priority: 'medium', category: 'Learning', recurrence: 'daily', tags: ['reading'] },
    { title: 'Call the electricity board about the bill', notes: 'Reference number is in the notes app.', due: k(-2), priority: 'high', category: 'Home', recurrence: 'none', tags: [] },
    { title: 'Prepare slides for Monday review', notes: 'Keep it to six slides.', due: k(2) + 'T16:30', priority: 'medium', category: 'Work', recurrence: 'none', tags: ['work'] },
    { title: 'Weekly grocery run', notes: '', due: k(1) + 'T09:30', priority: 'low', category: 'Errands', recurrence: 'weekly', tags: [] },
    { title: 'Back up laptop to the external drive', notes: '', due: k(-1), priority: 'low', category: 'Home', recurrence: 'monthly', tags: [] }
  ].map((t, i) => ({ id: uid('task'), notes: '', tags: [], reminderAt: '', completed: false, completedAt: null, createdAt: Date.now() - i * 3600000, ...t, ...mkFlag }));

  const doneTask = { id: uid('task'), title: 'Send the signed agreement', notes: '', due: k(-1), priority: 'medium', category: 'Work', recurrence: 'none', tags: [], reminderAt: '', completed: true, completedAt: Date.now() - 86400000, createdAt: Date.now() - 3 * 86400000, ...mkFlag };

  const habits = [
    { name: 'Read 20 pages', category: 'Learning', days: [], gaps: [3, 9] },
    { name: 'Drink 2.5 L water', category: 'Health', days: [], gaps: [6] },
    { name: '20 minute walk', category: 'Health', days: [1, 2, 3, 4, 5, 6], gaps: [1, 2, 5] }
  ].map((h) => {
    const log = {};
    for (let i = 0; i < 14; i++) if (!h.gaps.includes(i)) log[k(-i)] = true;
    return { id: uid('habit'), name: h.name, category: h.category, days: h.days, log, createdAt: Date.now() - 14 * 86400000, ...mkFlag };
  });

  const events = [
    { title: 'Team standup', date: k(0), start: '10:00', end: '10:30', notes: 'Daily sync', reminderAt: '' },
    { title: 'Dinner with family', date: k(1), start: '20:00', end: '', notes: 'Book a table for four', reminderAt: '' },
    { title: 'Doctor appointment', date: k(4), start: '11:15', end: '12:00', notes: 'Bring the last blood report', reminderAt: '' }
  ].map((e, i) => ({ id: uid('ev'), createdAt: Date.now() - i * 3600000, ...e, ...mkFlag }));

  const transactions = [
    { type: 'income', amount: 62000, category: 'Salary', note: 'Monthly salary', date: dayInMonth(1) },
    { type: 'expense', amount: 1250, category: 'Food', note: 'Groceries', date: dayInMonth(3) },
    { type: 'expense', amount: 320, category: 'Transport', note: 'Metro card top-up', date: dayInMonth(4) },
    { type: 'expense', amount: 2400, category: 'Bills', note: 'Electricity bill', date: dayInMonth(6) },
    { type: 'expense', amount: 899, category: 'Entertainment', note: 'Streaming subscription', date: dayInMonth(7) },
    { type: 'expense', amount: 1650, category: 'Health', note: 'Pharmacy', date: dayInMonth(9) },
    { type: 'expense', amount: 4200, category: 'Shopping', note: 'Running shoes', date: dayInMonth(11) },
    { type: 'income', amount: 8000, category: 'Freelance', note: 'Design retainer', date: dayInMonth(12) }
  ].map((t) => ({ id: uid('tx'), createdAt: Date.now(), ...t, ...mkFlag }));

  const notes = [
    { title: 'Books to read next', body: '1. Deep Work\n2. The Almanack of Naval Ravikant\n3. Sapiens (re-read)', category: 'Ideas', tags: ['reading'], pinned: true },
    { title: 'Flat hunting checklist', body: 'Water pressure, natural light, distance to metro, parking, society maintenance cost.', category: 'Reference', tags: ['home'], pinned: false },
    { title: 'A thought about mornings', body: 'The first hour decides the tone. Protect it: no phone until the day is planned.', category: 'Personal', tags: [], pinned: false }
  ].map((n, i) => ({ id: uid('note'), createdAt: Date.now() - i * 86400000, updatedAt: Date.now() - i * 86400000, ...n, ...mkFlag }));

  const journal = [
    { date: k(-1), mood: '🙂', well: 'Finished the report a day early.', learn: 'Starting before I feel ready works better than waiting.', improve: 'Sleep by 23:00.', grateful: 'A quiet evening and a good book.', body: '' },
    { date: k(-3), mood: '😐', well: 'Showed up for the walk even though it rained.', learn: 'Momentum is easier to keep than to start.', improve: 'Plan tomorrow before dinner, not at midnight.', grateful: 'My sister called out of nowhere.', body: 'Slow day. Not every day has to be a good one to count.' }
  ].map((j) => ({ id: uid('jr'), createdAt: Date.now(), updatedAt: Date.now(), ...j, ...mkFlag }));

  const goals = [
    {
      title: 'Run 10 km without stopping', description: 'Build up slowly: 3 km, 5 km, 8 km, 10 km.', category: 'Fitness', priority: 'high', targetDate: k(60),
      milestones: [
        { id: uid('ms'), title: 'Run 3 km', done: true },
        { id: uid('ms'), title: 'Run 5 km', done: true },
        { id: uid('ms'), title: 'Run 8 km', done: false },
        { id: uid('ms'), title: 'Run 10 km', done: false }
      ]
    },
    {
      title: 'Build a 6 month emergency fund', description: 'Move a fixed amount on the first of every month.', category: 'Financial', priority: 'high', targetDate: k(180),
      milestones: [
        { id: uid('ms'), title: 'Save first ₹50,000', done: true },
        { id: uid('ms'), title: 'Save ₹1,00,000', done: false },
        { id: uid('ms'), title: 'Reach 6 months of expenses', done: false }
      ]
    }
  ].map((g, i) => ({ id: uid('goal'), completed: false, createdAt: Date.now() - i * 86400000, ...g, ...mkFlag }));

  const learning = [
    { title: 'Deep Work', type: 'book', progress: 45, status: 'active', notes: 'Halfway through. The scheduling chapter is the useful one.' },
    { title: 'Spanish A1', type: 'course', progress: 20, status: 'active', notes: 'Two lessons a week on the commute.' },
    { title: 'The Almanack of Naval Ravikant', type: 'book', progress: 100, status: 'done', notes: '' }
  ].map((l) => ({ id: uid('lrn'), createdAt: Date.now(), ...l, ...mkFlag }));

  const achievements = [
    { title: 'Ran 5 km without stopping', date: k(-12), note: 'Two months after starting.' }
  ].map((a) => ({ id: uid('ach'), ...a, ...mkFlag }));

  const reminders = [
    { title: 'Renew the bike insurance', at: k(3) + 'T10:00', note: 'Policy number is in the notes app.', done: false }
  ].map((r) => ({ id: uid('rem'), createdAt: Date.now(), ...r, ...mkFlag }));

  const savings = [
    { name: 'Emergency fund', target: 300000, saved: 85000, date: k(180) }
  ].map((s) => ({ id: uid('sav'), ...s, ...mkFlag }));

  S.tasks = S.tasks.concat(tasks, [doneTask]);
  S.habits = S.habits.concat(habits);
  S.events = S.events.concat(events);
  S.transactions = S.transactions.concat(transactions);
  S.notes = S.notes.concat(notes);
  S.journal = S.journal.concat(journal);
  S.goals = S.goals.concat(goals);
  S.learning = S.learning.concat(learning);
  S.achievements = S.achievements.concat(achievements);
  S.reminders = S.reminders.concat(reminders);
  S.savings = S.savings.concat(savings);
  S.settings.sample = true;
  save();
}

export function clearSample() {
  const keep = (x) => !x.sample;
  S.tasks = S.tasks.filter(keep);
  S.habits = S.habits.filter(keep);
  S.events = S.events.filter(keep);
  S.transactions = S.transactions.filter(keep);
  S.notes = S.notes.filter(keep);
  S.journal = S.journal.filter(keep);
  S.goals = S.goals.filter(keep);
  S.learning = S.learning.filter(keep);
  S.achievements = S.achievements.filter(keep);
  S.reminders = S.reminders.filter(keep);
  S.savings = S.savings.filter(keep);
  S.settings.sample = false;
  save();
}
