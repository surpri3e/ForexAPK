/* ساخت «تصویر لحظه‌ای» داده‌ها برای ویجت‌ها و زمان‌بندی بومی اندروید + اعمال تغییرات ویجت */
import { state, getNote, saveNote, getNotebook, newNote, logEvent } from './store.js';
import { agendaRange, fireTimes, isDone, subProgress, setDone, isLive } from './agenda.js';
import { addDays, todayISO, jParts, MONTHS, WEEKDAYS, weekdayIdx } from './jalali.js';
import { dayInfo, gregText, HIJRI_MONTHS } from './holidays.js';
import { fa, debounce } from './util.js';
import { isNative, syncNative, pullOps } from './native.js';
import { prayerSnapshot } from './prayer.js';

export function buildSnapshot() {
  const today = todayISO();
  const notes = state.notes;
  const dated = agendaRange(notes, addDays(today, -1), addDays(today, 45));
  /* کارهای بدون تاریخ هم در ویجت دیده می‌شوند (تاریخ خالی) */
  const undated = notes.filter((n) => isLive(n) && !n.date).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 40).map((n) => ({ note: n, date: '' }));
  const agenda = [...dated, ...undated].map(({ note: n, date }) => {
    const sp = subProgress(n, date);
    return {
      k: `${n.id}@${date}`,
      id: n.id,
      date,
      start: n.start || '',
      end: n.end || '',
      title: n.title || 'بدون عنوان',
      done: isDone(n, date),
      pri: n.priority || 'normal',
      rp: n.repeat?.type || 'none',
      color: n.color || getNotebook(n.notebookId)?.color || '#2f7df6',
      sub: sp,
      body: (n.body || '').slice(0, 1500),
      ck: (n.checklist || []).slice(0, 40).map((c) => ({ t: c.text, d: !!n.occ?.[date]?.items?.[c.id] })),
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
  const GM = ['ژانویه', 'فوریه', 'مارس', 'آوریل', 'مه', 'ژوئن', 'ژوئیه', 'اوت', 'سپتامبر', 'اکتبر', 'نوامبر', 'دسامبر'];
  const p2 = (n) => String(n).padStart(2, '0');
  const cal = [];
  for (let i = -1; i <= 30; i++) {
    const d = addDays(today, i);
    const j = jParts(d);
    const di = dayInfo(d);
    cal.push({ d, w: WEEKDAYS[weekdayIdx(d)], j: `${fa(j.jd)} ${MONTHS[j.jm - 1]} ${fa(j.jy)}`, g: gregText(d), h: fa(di.hijriText), sn: fa(`${j.jy}/${p2(j.jm)}/${p2(j.jd)}`), sm: MONTHS[j.jm - 1], si: fa(j.jm), gn: fa(d.replaceAll('-', '/')), gm: GM[+d.slice(5, 7) - 1], gi: fa(+d.slice(5, 7)), hn: di.hijri ? fa(`${di.hijri.y}/${p2(di.hijri.m)}/${p2(di.hijri.d)}`) : '', hm: di.hijri ? HIJRI_MONTHS[di.hijri.m - 1] : '', hi: di.hijri ? fa(di.hijri.m) : '', hol: di.holidays.join('، '), ev: di.events.join('، '), off: di.off });
  }
  const memos = state.notes
    .filter((n) => n.kind === 'memo' && !n.deleted)
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0))
    .slice(0, 40)
    .map((n) => ({ id: n.id, t: n.title || '', b: (n.body || '').slice(0, 3000), c: n.color || '', p: n.pinned ? 1 : 0 }));
  return { v: 1, generatedAt: Date.now(), agenda, reminders, memos, cal, prayer: state.settings.prayerWidget === false ? null : prayerSnapshot(45) };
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
    if (op.add) {
      const t = String(op.title || '').trim();
      if (!t) continue;
      const nn = newNote({ title: t, date: op.date || '', start: op.date ? op.time || '' : '' });
      if (op.date && op.rep && op.rep !== 'none') nn.repeat = { type: op.rep, until: '' };
      if (op.date && op.time) nn.reminder = { on: true, time: op.time, daysBefore: 0 };
      await saveNote(nn, { silent: true });
      n++;
      continue;
    }
    if (op.madd || op.medit || op.mdel || op.mpin) {
      if (op.madd) {
        const title = String(op.title || '').trim(), body = String(op.body || '').trim();
        if (!title && !body) continue;
        const nn = newNote({ kind: 'memo', title, body, date: '', notebookId: '', reminder: { on: false, time: '', daysBefore: 0 } });
        if (op.id) nn.id = String(op.id);
        await saveNote(nn, { silent: true });
        n++;
        continue;
      }
      const m = getNote(String(op.id || ''));
      if (!m || m.kind !== 'memo') continue;
      if (op.mdel) {
        m.deleted = true;
        m.deletedAt = Date.now();
      } else if (op.mpin) m.pinned = !!op.pin;
      else {
        m.title = String(op.title || '').trim();
        m.body = String(op.body || '').trim();
        m.updatedAt = Date.now();
      }
      await saveNote(m, { silent: true });
      n++;
      continue;
    }
    const [id, date = ''] = String(op.k).split('@');
    const note = getNote(id);
    if (!note) continue;
    if (op.del) {
      if (!note.deleted) logEvent('del', note);
      note.deleted = true;
      note.deletedAt = Date.now();
      await saveNote(note, { silent: true });
      n++;
      continue;
    }
    if (op.edit) {
      const t = String(op.title || '').trim();
      if (t) note.title = t;
      if ('date' in op) {
        note.date = op.date || '';
        if (!note.date) note.repeat = { type: 'none', until: '' };
      }
      if ('rep' in op) note.repeat = note.date && op.rep && op.rep !== 'none' ? { type: op.rep, until: note.repeat?.until || '' } : { type: 'none', until: '' };
      if ('time' in op) {
        note.start = note.date ? op.time || '' : '';
        note.reminder = { ...(note.reminder || { daysBefore: 0 }), on: !!(note.date && op.time), time: note.date ? op.time || '' : '' };
      }
      await saveNote(note, { silent: true });
      n++;
      continue;
    }
    setDone(note, date, !!op.done);
    logEvent(op.done ? 'done' : 'undone', note, date);
    await saveNote(note, { silent: true });
    n++;
  }
  return n;
}
