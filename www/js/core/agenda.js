/* منطق برنامه: رخدادهای تکرارشونده، وضعیت انجام، آمار روزانه */
import { addDays, diffDays, jParts, monthLenJ, todayISO, localMs } from './jalali.js';

export const PRIORITIES = {
  urgent: { rank: 0, label: 'فوری' },
  important: { rank: 1, label: 'مهم' },
  normal: { rank: 2, label: 'عادی' },
};

export const REPEATS = { none: 'بدون تکرار', daily: 'روزانه', weekly: 'هفتگی', monthly: 'ماهانه' };

/** آیا یادداشت در این روز رخ می‌دهد؟ */
export function occursOn(note, iso) {
  if (!note.date || iso < note.date) return false;
  const r = note.repeat?.type || 'none';
  if (r === 'none') return iso === note.date;
  if (note.repeat.until && iso > note.repeat.until) return false;
  if (r === 'daily') return true;
  if (r === 'weekly') return diffDays(iso, note.date) % 7 === 0;
  if (r === 'monthly') {
    const a = jParts(note.date);
    const b = jParts(iso);
    return b.jd === Math.min(a.jd, monthLenJ(b.jy, b.jm));
  }
  return false;
}

export const isLive = (n) => !n.deleted && !n.archived && n.kind !== 'memo';
/** کار تکرارشونده (روزانه، هفتگی، ماهانه): همیشه بالای کارهای ساده می‌آید */
export const isRoutine = (n) => !!n.repeat && !!n.repeat.type && n.repeat.type !== 'none';

const cmpOcc = (a, b) =>
  a.date.localeCompare(b.date) ||
  (isRoutine(b.note) ? 1 : 0) - (isRoutine(a.note) ? 1 : 0) ||
  (a.note.start || '99:99').localeCompare(b.note.start || '99:99') ||
  PRIORITIES[a.note.priority || 'normal'].rank - PRIORITIES[b.note.priority || 'normal'].rank ||
  (a.note.createdAt || 0) - (b.note.createdAt || 0);

/** همه‌ی رخدادها در بازه (شامل تکرارها) */
export function agendaRange(notes, from, to) {
  const out = [];
  for (const n of notes) {
    if (!isLive(n) || !n.date) continue;
    if (!n.repeat || n.repeat.type === 'none') {
      if (n.date >= from && n.date <= to) out.push({ note: n, date: n.date });
      continue;
    }
    const start = n.date > from ? n.date : from;
    const end = n.repeat.until && n.repeat.until < to ? n.repeat.until : to;
    for (let d = start; d <= end; d = addDays(d, 1)) if (occursOn(n, d)) out.push({ note: n, date: d });
  }
  return out.sort(cmpOcc);
}

export const agendaOn = (notes, iso) => agendaRange(notes, iso, iso);

/* ---------- وضعیت هر رخداد ---------- */
export const occState = (note, iso) => note.occ?.[iso] || { done: false, items: {} };
export const isDone = (note, iso) => !!note.occ?.[iso]?.done;

export function subProgress(note, iso) {
  const total = note.checklist?.length || 0;
  const st = occState(note, iso);
  const done = total ? note.checklist.filter((c) => st.items?.[c.id]).length : 0;
  return { total, done };
}

/** تغییر وضعیت انجام‌شدن (روی یک نسخه از یادداشت؛ تغییر را در خود شیء اعمال می‌کند) */
export function setDone(note, iso, value) {
  note.occ = note.occ || {};
  const st = (note.occ[iso] = note.occ[iso] || { done: false, items: {} });
  st.done = value;
  st.items = st.items || {};
  if (note.checklist?.length) note.checklist.forEach((c) => (st.items[c.id] = value));
  pruneOcc(note);
  return note;
}

export function setItem(note, iso, itemId, value) {
  note.occ = note.occ || {};
  const st = (note.occ[iso] = note.occ[iso] || { done: false, items: {} });
  st.items = st.items || {};
  st.items[itemId] = value;
  st.done = note.checklist.length > 0 && note.checklist.every((c) => st.items[c.id]);
  return note;
}

function pruneOcc(note) {
  if (!note.occ) return;
  for (const k of Object.keys(note.occ)) {
    const s = note.occ[k];
    if (!s.done && !Object.values(s.items || {}).some(Boolean)) delete note.occ[k];
  }
}

export function dayStats(occs) {
  const total = occs.length;
  const done = occs.filter((o) => isDone(o.note, o.date)).length;
  return { total, done, left: total - done, pct: total ? Math.round((done / total) * 100) : 0 };
}

/** کارهای عقب‌افتاده: بدون تکرار، تاریخ گذشته، انجام‌نشده */
export function overdueNotes(notes, today = todayISO()) {
  return notes.filter(
    (n) => isLive(n) && n.date && n.date < today && (!n.repeat || n.repeat.type === 'none') && !isDone(n, n.date)
  );
}

/* ---------- یادآورها ---------- */

/** زمان‌های فعال‌شدن یادآورها بعد از لحظه‌ی after */
export function fireTimes(notes, afterMs, horizonDays = 45) {
  const res = [];
  const afterISO = todayFrom(afterMs);
  for (const n of notes) {
    if (!isLive(n) || !n.date || !n.reminder?.on) continue;
    const back = n.reminder.daysBefore || 0;
    const time = n.reminder.time || n.start || '09:00';
    const from = addDays(afterISO, back - 1);
    const to = addDays(afterISO, horizonDays + back);
    for (const o of agendaRange([n], from, to)) {
      if (isDone(n, o.date)) continue;
      const fireDate = addDays(o.date, -back);
      const at = localMs(fireDate, time);
      if (at <= afterMs) continue;
      res.push({
        key: `${n.id}|${o.date}`,
        noteId: n.id,
        occDate: o.date,
        at,
        title: n.title || 'یادداشت بدون عنوان',
        repeat: n.repeat?.type || 'none',
        priority: n.priority || 'normal',
      });
    }
  }
  return res.sort((a, b) => a.at - b.at);
}

function todayFrom(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function nextReminder(notes, now = Date.now()) {
  return fireTimes(notes, now, 60)[0] || null;
}
