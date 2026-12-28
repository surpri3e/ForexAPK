/* وضعیت برنامه در حافظه + ذخیره‌ی خودکار در IndexedDB */
import { dbGetAll, dbPut, dbPutMany, dbDel, dbClear, metaGet, metaSet, persistStorage } from './db.js';
import { uid } from './util.js';
import { todayISO } from './jalali.js';

export const DEFAULT_SETTINGS = {
  name: '',
  theme: 'violet',
  intro: true,
  focusMin: 25,
  breakMin: 5,
  seeded: false,
  autoBackup: true,
  sound: 'default',
  weatherCity: '',
  prayerWidget: true,
  focusLog: {},
};

export const state = { notebooks: [], notes: [], settings: { ...DEFAULT_SETTINGS }, log: [], ready: false };

/* ---------- تاریخچه‌ی کارها (انجام شد / حذف شد) ---------- */
const LOG_MAX = 1500;
let logTimer = 0;
const saveLog = () => {
  clearTimeout(logTimer);
  logTimer = setTimeout(() => metaSet('log', state.log).catch(() => {}), 300);
};
/** kind: 'done' | 'undone' | 'del'. «undone» آخرین «done» همان کار را برمی‌دارد. */
export function logEvent(kind, note, date = '') {
  if (!note) return;
  if (kind === 'undone') {
    for (let i = state.log.length - 1; i >= 0; i--) {
      const e = state.log[i];
      if (e.k === 'done' && e.id === note.id && (e.date || '') === (date || '')) { state.log.splice(i, 1); break; }
    }
  } else {
    state.log.push({ t: Date.now(), k: kind, id: note.id, title: note.title || (note.kind === 'memo' ? 'یادداشت' : 'بدون عنوان'), date: date || '', kind: note.kind || 'task', rep: note.repeat?.type || 'none' });
    if (state.log.length > LOG_MAX) state.log.splice(0, state.log.length - LOG_MAX);
  }
  saveLog();
}
export async function clearLog() {
  state.log = [];
  await metaSet('log', []);
  emit('log');
}

const listeners = new Set();
export const onChange = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export function emit(type = 'notes') {
  listeners.forEach((fn) => {
    try {
      fn(type);
    } catch (e) {
      console.error(e);
    }
  });
}

export const NB_COLORS = ['#2f7df6', '#f59e0b', '#06b6d4', '#ec4899', '#10b981', '#f43f5e', '#3b82f6', '#e6b85c'];
export const NB_ICONS = [
  'bookmark', 'briefcase', 'cap', 'bulb', 'rocket', 'heart', 'home', 'dumbbell',
  'wallet', 'plane', 'music', 'code', 'leaf', 'coffee', 'camera', 'gift', 'globe', 'star',
];
export const NB_COVERS = {
  leather: 'چرم',
  royal: 'بنفش سلطنتی',
  noir: 'مشکی طلاکوب',
  emerald: 'زمرد',
  ruby: 'یاقوت',
  ocean: 'اقیانوس',
};
export const NOTE_COLORS = [
  { v: '', n: 'بدون رنگ' },
  { v: '#4f9bff', n: 'آبی روشن' },
  { v: '#f59e0b', n: 'کهربایی' },
  { v: '#10b981', n: 'زمرد' },
  { v: '#06b6d4', n: 'فیروزه‌ای' },
  { v: '#f43f5e', n: 'یاقوتی' },
  { v: '#3b82f6', n: 'آبی' },
  { v: '#ec4899', n: 'صورتی' },
];

export function newNotebook(p = {}) {
  return {
    id: uid(),
    name: 'دفترچه جدید',
    color: NB_COLORS[0],
    icon: 'bookmark',
    cover: 'leather',
    order: state.notebooks.length,
    createdAt: Date.now(),
    ...p,
  };
}

export function newNote(p = {}) {
  const now = Date.now();
  return {
    id: uid(),
    notebookId: state.notebooks[0]?.id || '',
    title: '',
    body: '',
    date: todayISO(),
    start: '',
    end: '',
    priority: 'normal',
    color: '',
    checklist: [],
    reminder: { on: false, time: '', daysBefore: 0 },
    sound: '',
    repeat: { type: 'none', until: '' },
    occ: {},
    pinned: false,
    archived: false,
    deleted: false,
    deletedAt: 0,
    createdAt: now,
    updatedAt: now,
    ...p,
  };
}

/* ---------- بارگذاری ---------- */
export async function load() {
  persistStorage();
  const [notebooks, notes, settings] = await Promise.all([dbGetAll('notebooks'), dbGetAll('notes'), metaGet('settings', null)]);
  state.notebooks = notebooks.sort((a, b) => a.order - b.order);
  state.notes = notes;
  state.settings = { ...DEFAULT_SETTINGS, ...(settings || {}) };
  state.log = (await metaGet('log', [])) || [];
  if (!['violet', 'aurora', 'ice', 'deep', 'noir'].includes(state.settings.theme)) state.settings.theme = 'violet';
  if (!state.settings.themeV3) { state.settings.themeV3 = true; state.settings.theme = 'violet'; metaSet('settings', state.settings); }
  // یادداشت راهنمای قدیمی دیگر نمایش داده نمی‌شود
  const old = state.notes.filter((n) => n.title === 'با دفترچه آشنا شوید ✦' && !n.deleted);
  if (old.length) { old.forEach((n) => ((n.deleted = true), (n.deletedAt = 1))); dbPutMany('notes', old); }
  // بخش آرشیو حذف شده است؛ یادداشت‌های آرشیوشده به فهرست عادی برمی‌گردند
  const revive = state.notes.filter((n) => n.archived);
  if (revive.length) {
    revive.forEach((n) => (n.archived = false));
    await dbPutMany('notes', revive);
  }
  if (!state.settings.seeded && !notebooks.length && !notes.length) await seed();
  await purgeOldTrash();
  state.ready = true;
}

async function seed() {
  const defs = [
    ['شخصی', '#2f7df6', 'bookmark', 'leather'],
    ['کاری', '#f59e0b', 'briefcase', 'noir'],
    ['درسی', '#06b6d4', 'cap', 'ocean'],
    ['ایده‌ها', '#ec4899', 'bulb', 'ruby'],
    ['برنامه‌های آینده', '#10b981', 'rocket', 'emerald'],
  ];
  state.notebooks = defs.map(([name, color, icon, cover], i) => newNotebook({ name, color, icon, cover, order: i }));
  await dbPutMany('notebooks', state.notebooks);
  state.notes = [];
  state.settings.seeded = true;
  await metaSet('settings', state.settings);
}

/* ---------- تنظیمات ---------- */
export async function setSettings(patch) {
  Object.assign(state.settings, patch);
  await metaSet('settings', state.settings);
  emit('settings');
}

/* ---------- یادداشت‌ها ---------- */
export const getNote = (id) => state.notes.find((n) => n.id === id);
export const getNotebook = (id) => state.notebooks.find((n) => n.id === id);

export async function saveNote(note, { silent = false } = {}) {
  note.updatedAt = Date.now();
  const i = state.notes.findIndex((n) => n.id === note.id);
  if (i >= 0) state.notes[i] = note;
  else state.notes.push(note);
  await dbPut('notes', note);
  if (!silent) emit('notes');
  else emit('notes-silent');
  return note;
}

export async function mutateNote(id, fn) {
  const n = getNote(id);
  if (!n) return null;
  fn(n);
  return saveNote(n);
}

export const trashNote = (id) =>
  mutateNote(id, (n) => {
    if (!n.deleted) logEvent('del', n);
    n.deleted = true;
    n.deletedAt = Date.now();
    n.pinned = false;
  });
export const restoreNote = (id) =>
  mutateNote(id, (n) => {
    n.deleted = false;
    n.deletedAt = 0;
    if (!getNotebook(n.notebookId)) n.notebookId = state.notebooks[0]?.id || '';
  });
export const archiveNote = (id, v = true) => mutateNote(id, (n) => ((n.archived = v), v && (n.pinned = false)));
export const pinNote = (id) => mutateNote(id, (n) => (n.pinned = !n.pinned));

export async function purgeNote(id) {
  state.notes = state.notes.filter((n) => n.id !== id);
  await dbDel('notes', id);
  emit('notes');
}

export async function emptyTrash() {
  const ids = state.notes.filter((n) => n.deleted).map((n) => n.id);
  state.notes = state.notes.filter((n) => !n.deleted);
  await Promise.all(ids.map((id) => dbDel('notes', id)));
  emit('notes');
}

async function purgeOldTrash() {
  const limit = Date.now() - 30 * 864e5;
  const old = state.notes.filter((n) => n.deleted && n.deletedAt && n.deletedAt < limit);
  if (!old.length) return;
  state.notes = state.notes.filter((n) => !old.includes(n));
  await Promise.all(old.map((n) => dbDel('notes', n.id)));
}

/** انتقال کارهای انجام‌نشده به تاریخ دیگر */
export async function moveNotesTo(ids, iso) {
  const changed = [];
  for (const id of ids) {
    const n = getNote(id);
    if (!n) continue;
    n.occ = {};
    n.date = iso;
    n.updatedAt = Date.now();
    changed.push(n);
  }
  await dbPutMany('notes', changed);
  emit('notes');
  return changed.length;
}

/* ---------- دفترچه‌ها ---------- */
export async function saveNotebook(nb) {
  const i = state.notebooks.findIndex((n) => n.id === nb.id);
  if (i >= 0) state.notebooks[i] = nb;
  else state.notebooks.push(nb);
  await dbPut('notebooks', nb);
  emit('notebooks');
  return nb;
}

export async function deleteNotebook(id) {
  if (state.notebooks.length <= 1) return false;
  const rest = state.notebooks.filter((n) => n.id !== id);
  const moved = state.notes.filter((n) => n.notebookId === id && !n.deleted);
  moved.forEach((n) => ((n.deleted = true), (n.deletedAt = Date.now()), (n.notebookId = rest[0].id)));
  state.notebooks = rest;
  await dbPutMany('notes', moved);
  await dbDel('notebooks', id);
  emit('notebooks');
  return true;
}

/* ---------- پشتیبان‌گیری ---------- */
export function exportData() {
  return {
    app: 'daftarche',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: state.settings,
    notebooks: state.notebooks,
    notes: state.notes,
    log: state.log,
  };
}

/** خلاصه‌ی محتوای یک فایل پشتیبان، برای نمایش پیش از بازیابی */
export function summarizeBackup(data) {
  const notes = data.notes || [];
  const live = notes.filter((n) => !n.deleted);
  return {
    when: data.exportedAt || '',
    notebooks: (data.notebooks || []).length,
    tasks: live.filter((n) => n.kind !== 'memo' && n.date).length,
    undated: live.filter((n) => n.kind !== 'memo' && !n.date).length,
    memos: live.filter((n) => n.kind === 'memo').length,
    routines: live.filter((n) => n.repeat && n.repeat.type && n.repeat.type !== 'none').length,
    trash: notes.length - live.length,
    history: (data.log || []).length,
  };
}

export function validateBackup(data) {
  return data && data.app === 'daftarche' && Array.isArray(data.notebooks) && Array.isArray(data.notes);
}

export async function importData(data, { merge = false } = {}) {
  if (!validateBackup(data)) throw new Error('فایل پشتیبان معتبر نیست');
  if (!merge) {
    await Promise.all([dbClear('notebooks'), dbClear('notes')]);
    state.notebooks = [];
    state.notes = [];
  }
  const nbIds = new Set(state.notebooks.map((n) => n.id));
  const noteIds = new Set(state.notes.map((n) => n.id));
  const nbs = data.notebooks.filter((n) => n && n.id && !nbIds.has(n.id));
  const nts = data.notes.filter((n) => n && n.id && !noteIds.has(n.id));
  state.notebooks.push(...nbs);
  state.notes.push(...nts.map((n) => ({ ...newNote(), ...n })));
  state.notebooks.sort((a, b) => (a.order || 0) - (b.order || 0));
  if (!state.notebooks.length) {
    state.notebooks.push(newNotebook({ name: 'شخصی' }));
    await dbPut('notebooks', state.notebooks[0]);
  }
  await dbPutMany('notebooks', nbs);
  await dbPutMany('notes', state.notes);
  if (Array.isArray(data.log)) {
    const have = new Set(merge ? state.log.map((e) => e.t + e.id + e.k) : []);
    const add = data.log.filter((e) => e && e.t && !have.has(e.t + e.id + e.k));
    state.log = (merge ? [...state.log, ...add] : add).sort((a, b) => a.t - b.t).slice(-LOG_MAX);
    await metaSet('log', state.log);
  } else if (!merge) {
    state.log = [];
    await metaSet('log', []);
  }
  if (!merge && data.settings) {
    state.settings = { ...DEFAULT_SETTINGS, ...data.settings, seeded: true };
    await metaSet('settings', state.settings);
  }
  emit('all');
  return { notebooks: nbs.length, notes: nts.length };
}

export async function wipeAll() {
  await Promise.all([dbClear('notebooks'), dbClear('notes'), dbClear('meta')]);
  state.log = [];
  state.notebooks = [];
  state.notes = [];
  state.settings = { ...DEFAULT_SETTINGS };
  emit('all');
}

/* پشتیبان محلی (در همان IndexedDB، تا ۷ نسخه‌ی آخر) */
export async function listBackups() {
  return (await dbGetAll('backups')).sort((a, b) => b.createdAt - a.createdAt);
}
export async function createLocalBackup(kind = 'manual') {
  const snap = { id: uid(), kind, createdAt: Date.now(), data: exportData() };
  await dbPut('backups', snap);
  const all = await listBackups();
  for (const old of all.slice(7)) await dbDel('backups', old.id);
  await metaSet('lastBackupAt', snap.createdAt);
  return snap;
}
export const deleteLocalBackup = (id) => dbDel('backups', id);

export async function autoBackupIfNeeded() {
  if (!state.settings.autoBackup || !state.notes.length) return;
  const last = await metaGet('lastBackupAt', 0);
  if (Date.now() - last > 20 * 3600e3) await createLocalBackup('auto');
}

export { metaGet, metaSet };
