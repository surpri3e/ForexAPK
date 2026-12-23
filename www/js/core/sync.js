/* ساخت «تصویر لحظه‌ای» داده‌ها برای ویجت‌ها و زمان‌بندی بومی اندروید + اعمال تغییرات ویجت */
import { state, getNote, saveNote, getNotebook, newNote } from './store.js';
import { agendaRange, fireTimes, isDone, subProgress, setDone } from './agenda.js';
import { addDays, todayISO } from './jalali.js';
import { fa, debounce } from './util.js';
import { isNative, syncNative, pullOps } from './native.js';

export function buildSnapshot() {
  const today = todayISO();
  // یادداشت راهنمای شروع فقط داخل برنامه دیده می‌شود و نباید به‌عنوان کار قابل تیک‌زدن در ویجت بیاید.
  const notes = state.notes.filter((n) => !n.widgetHidden && n.title?.trim() !== 'با دفترچه آشنا شوید ✦');
  const agenda = agendaRange(notes, addDays(today, -1), addDays(today, 45)).map(({ note: n, date }) => {
    const sp = subProgress(n, date);
    return {
      k: `${n.id}@${date}`,
      id: n.id,
      date,
      start: n.start || '',
      end: n.end || '',
      title: n.title || 'بدون عنوان',
      body: String(n.body || '').slice(0, 5000),
      done: isDone(n, date),
      pri: n.priority || 'normal',
      color: n.color || getNotebook(n.notebookId)?.color || '#2f7df6',
      sub: sp,
    };
  });
  const times = fireTimes(notes, Date.now(), 45).slice(0, 150);
  const lastOf = {};
  times.forEach((t) => (lastOf[t.noteId] = t.key));
  const reminders = times.map((t) => {
    const d = new Date(t.at);
    const hm = fa(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
    const nb = getNotebook(getNote(t.noteId)?.notebookId)?.name || '';
    return {
      key: `${t.key}|${t.at}`,
      noteId: t.noteId,
      occ: t.occDate,
      at: t.at,
      title: t.title,
      text: `${t.priority === 'urgent' ? 'فوری · ' : ''}ساعت ${hm}${nb ? ' · ' + nb : ''}`,
      repeat: t.repeat,
      sound: getNote(t.noteId)?.sound || state.settings.sound || 'default',
      last: t.repeat !== 'none' && lastOf[t.noteId] === t.key,
    };
  });
  return { v: 1, generatedAt: Date.now(), agenda, reminders };
}

export const pushSnapshot = debounce(() => {
  if (isNative) syncNative(buildSnapshot());
}, 350);

/** تغییراتی که کاربر روی ویجت انجام داده (تیک زدن) به دیتابیس برنامه منتقل می‌شود */
export async function applyWidgetOps() {
  if (!isNative) return 0;
  const ops = await pullOps();
  let n = 0;
  for (const op of ops) {
    if (op?.type === 'quickAdd') {
      const title = String(op.title || '').trim();
      const date = String(op.date || '');
      if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
      await saveNote(newNote({ title, date, priority: 'normal' }), { silent: true });
      n++;
      continue;
    }
    const [id, date] = String(op.k || '').split('@');
    const note = getNote(id);
    if (!note || !date) continue;
    setDone(note, date, !!op.done);
    await saveNote(note, { silent: true });
    n++;
  }
  return n;
}
