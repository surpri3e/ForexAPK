/* نقطه‌ی شروع برنامه: مسیریابی، رویدادها و اتصال ماژول‌ها */
import { load, state, onChange, mutateNote, getNote, saveNote, trashNote, restoreNote, archiveNote, purgeNote, emptyTrash, moveNotesTo, setSettings, exportData, importData, createLocalBackup, deleteLocalBackup, listBackups, autoBackupIfNeeded, wipeAll, validateBackup, newNote } from './core/store.js';
import { isDone, setDone, overdueNotes, agendaOn } from './core/agenda.js';
import { todayISO, addDays } from './core/jalali.js';
import { fa, downloadBlob, vibrate } from './core/util.js';
import { isNative, setBars, appPlugin, testNative, requestNativePermissions, saveFileNative, openExactAlarmSettings } from './core/native.js';
import { pushSnapshot, applyWidgetOps } from './core/sync.js';
import { startWebReminders, requestPermission, permissionState } from './core/reminders.js';
import { icon } from './ui/icons.js';
import { openLayer, confirmDialog, toast, hasLayer } from './ui/layers.js';
import { home } from './views/home.js';
import { calendar, calNav, calToday, calState } from './views/calendar.js';
import { notebooksView, notebookDetail, nbFilter, openNotebookEditor } from './views/notebooks.js';
import { remindersView } from './views/reminders.js';
import { statsView, statsState } from './views/stats.js';
import { settingsView, archiveView, trashView, THEMES } from './views/settings.js';
import { openEditor } from './views/editor.js';
import { pickTime } from './ui/pickers.js';
import { pickSound, openWeather, openPermissions, addWidget } from './views/sheets.js';
import { openMenu, openQuick, openSearch, openFocus } from './views/overlays.js';

const $view = document.getElementById('view');
const ROUTES = {
  home: { v: home, tab: 'home' },
  calendar: { v: calendar, tab: 'calendar' },
  notebooks: { v: notebooksView, tab: 'notebooks' },
  notebook: { v: notebookDetail, tab: 'notebooks' },
  reminders: { v: remindersView, tab: 'reminders' },
  stats: { v: statsView, tab: 'stats' },
  settings: { v: settingsView, tab: 'settings' },
  archive: { v: archiveView, tab: 'settings' },
  trash: { v: trashView, tab: 'settings' },
};
const TABS = [['home', 'کارها', 'home'], ['calendar', 'تقویم', 'calendar'], null, ['notebooks', 'دفترچه‌ها', 'book'], ['reminders', 'یادآورها', 'bell']];
const RAIL = [['home', 'خانه', 'home'], ['calendar', 'تقویم', 'calendar'], ['notebooks', 'دفترچه‌ها', 'book'], ['reminders', 'یادآورها', 'bell'], ['stats', 'آمار', 'chart'], ['settings', 'تنظیمات', 'settings']];

let cleanup = null;
let curKey = '';
let installEvt = null;
let renderToken = 0;
let pendingRender = false;

const route = () => {
  const [name = 'home', param = ''] = location.hash.replace(/^#\/?/, '').split('/');
  return { name: ROUTES[name] ? name : 'home', param: decodeURIComponent(param) };
};

/* ---------- ظاهر ---------- */
function applyTheme() {
  const t = state.settings.theme;
  document.documentElement.dataset.theme = t;
  const c = { night: '#07050d', noir: '#000000', paper: '#f6ecd9', ruby: '#0d0508' }[t] || '#07050d';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', c);
  setBars(c, t !== 'paper');
}

function buildChrome() {
  document.getElementById('dock').innerHTML = `<div class="dock-in">${TABS.map((t) =>
    t
      ? `<a class="dk" data-tab="${t[0]}" href="#/${t[0]}">${icon(t[2])}<span>${t[1]}</span></a>`
      : `<button class="dk-fab" data-act="new" aria-label="یادداشت جدید"><span class="fab-halo"></span>${icon('plus')}</button>`
  ).join('')}</div>`;
  document.getElementById('rail').innerHTML = `<div class="rail-logo"><img src="icons/icon.svg" alt="" width="44" height="44"/></div>
    <button class="rail-new" data-act="new" aria-label="یادداشت جدید">${icon('plus')}</button>
    ${RAIL.map((t) => `<a class="rl" data-tab="${t[0]}" href="#/${t[0]}" title="${t[1]}">${icon(t[2])}<span>${t[1]}</span></a>`).join('')}
    <button class="rl" data-act="search" title="جست‌وجو">${icon('search')}<span>جست‌وجو</span></button>`;
}

async function render({ keepScroll = false } = {}) {
  const token = ++renderToken;
  const { name, param } = route();
  const def = ROUTES[name];
  const key = `${name}/${param}`;
  const sc = keepScroll && key === curKey ? $view.scrollTop : 0;
  const html = await def.v.render(param, { canInstall: !!installEvt });
  if (token !== renderToken) return;
  cleanup?.();
  cleanup = null;
  $view.innerHTML = html;
  $view.scrollTop = sc;
  curKey = key;
  document.querySelectorAll('[data-tab]').forEach((a) => a.classList.toggle('on', a.dataset.tab === def.tab));
  const c = def.v.mount?.($view, () => render({ keepScroll: true }));
  if (typeof c === 'function') cleanup = c;
  bindPage(name);
}

function bindPage(name) {
  if (name === 'settings') {
    const nm = document.getElementById('set-name');
    nm?.addEventListener('change', () => setSettings({ name: nm.value.trim() }));
    document.getElementById('import-file')?.addEventListener('change', onImportFile);
  }
}

const rerender = () => {
  const ae = document.activeElement;
  if (ae && $view.contains(ae) && /INPUT|TEXTAREA/.test(ae.tagName) && ae.value) {
    pendingRender = true;
    return;
  }
  render({ keepScroll: true });
};
$view.addEventListener('focusout', () => {
  if (pendingRender) {
    pendingRender = false;
    setTimeout(() => render({ keepScroll: true }), 50);
  }
});

/* ---------- عملیات ---------- */
const noteOf = (el) => {
  const r = el.closest('[data-note]');
  return r ? { id: r.dataset.note, date: r.dataset.date } : null;
};

async function toggleTask(row) {
  const { id, date } = noteOf(row);
  const note = getNote(id);
  if (!note) return;
  const v = !isDone(note, date);
  const chk = row.querySelector('.chk');
  chk?.classList.toggle('on', v);
  row.classList.toggle('done', v);
  vibrate(10);
  setDone(note, date, v);
  await new Promise((r) => setTimeout(r, v ? 260 : 60));
  await saveNote(note);
  if (v && date === todayISO()) {
    const occ = agendaOn(state.notes, date);
    if (occ.length && occ.every((o) => isDone(o.note, o.date))) toast('همه‌ی کارهای امروز انجام شد ✦', { ms: 4200 });
  }
}

async function exportBackup() {
  const name = `daftarche-backup-${todayISO()}.json`;
  const text = JSON.stringify(exportData(), null, 1);
  if (isNative) {
    const r = await saveFileNative(name, text);
    toast(r?.path ? `فایل در «${r.path}» ذخیره شد` : 'ذخیره‌ی فایل ناموفق بود', { kind: r?.path ? 'info' : 'error', ms: 5000 });
  } else {
    downloadBlob(name, text);
    toast('فایل پشتیبان آماده شد');
  }
}

async function onImportFile(e) {
  const f = e.target.files?.[0];
  e.target.value = '';
  if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (!validateBackup(data)) throw new Error();
    const mode = await chooseImportMode(data);
    if (!mode) return;
    const r = await importData(data, { merge: mode === 'merge' });
    toast(`بازیابی شد: ${fa(r.notes)} یادداشت`);
  } catch {
    toast('فایل پشتیبان معتبر نیست', { kind: 'error' });
  }
}

function chooseImportMode(data) {
  return new Promise((resolve) => {
    let r = null;
    openLayer({
      kind: 'dialog',
      html: `<div class="dlg"><h3>بازیابی پشتیبان</h3><p>این فایل شامل ${fa(data.notes.length)} یادداشت در ${fa(data.notebooks.length)} دفترچه است. چطور وارد شود؟</p>
      <div class="dlg-actions col"><button class="btn primary" data-r="merge">ادغام با اطلاعات فعلی</button><button class="btn danger" data-r="replace">جایگزینی همه‌ی اطلاعات</button><button class="btn ghost" data-r="">انصراف</button></div></div>`,
      onMount: (l) => l.el.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b) { r = b.dataset.r || null; l.close(); } }),
      onClose: () => resolve(r),
    });
  });
}

function todayMenu() {
  openLayer({
    kind: 'sheet',
    html: `<div class="grab"></div><div class="pk-top"><h3>برنامه‌ی امروز</h3></div>
      <div class="menu-list">
        <button data-m="tomorrow"><span class="dr-ic">${icon('swap')}</span><div><b>انتقال انجام‌نشده‌ها به فردا</b><small>کارهای باقی‌مانده‌ی امروز</small></div></button>
        <button data-m="focus"><span class="dr-ic">${icon('focus')}</span><div><b>حالت تمرکز</b><small>روی یک کار متمرکز شوید</small></div></button>
        <button data-m="calendar"><span class="dr-ic">${icon('calendar')}</span><div><b>دیدن تقویم</b></div></button>
      </div>`,
    onMount: (l) =>
      l.el.addEventListener('click', async (e) => {
        const m = e.target.closest('[data-m]')?.dataset.m;
        if (!m) return;
        l.close();
        if (m === 'tomorrow') {
          const today = todayISO();
          const ids = agendaOn(state.notes, today).filter((o) => !isDone(o.note, o.date) && (!o.note.repeat || o.note.repeat.type === 'none')).map((o) => o.note.id);
          if (!ids.length) return toast('کار انجام‌نشده‌ای برای انتقال نیست');
          await moveNotesTo(ids, addDays(today, 1));
          toast(`${fa(ids.length)} کار به فردا منتقل شد`);
        }
        if (m === 'focus') setTimeout(() => openFocus(), 150);
        if (m === 'calendar') location.hash = '#/calendar';
      }),
  });
}

async function moveOverdue() {
  const list = overdueNotes(state.notes);
  if (!list.length) return;
  if (await confirmDialog({ title: `انتقال ${fa(list.length)} کار عقب‌افتاده به امروز؟`, text: 'تاریخ این کارها به امروز تغییر می‌کند.', ok: 'انتقال به امروز' })) {
    await moveNotesTo(list.map((n) => n.id), todayISO());
    toast('کارها به امروز منتقل شد');
  }
}

const actions = {
  toggle: (el) => toggleTask(el.closest('.trow')),
  edit: (el) => {
    const n = noteOf(el);
    if (n) openEditor({ id: n.id, occDate: n.date || undefined });
  },
  new: () => openEditor({ date: route().name === 'calendar' ? calState.sel : undefined, notebookId: route().name === 'notebook' && route().param !== 'all' ? route().param : undefined }),
  'new-on-day': (el) => openEditor({ date: el.dataset.date }),
  'new-in-nb': (el) => openEditor({ notebookId: el.dataset.nb || undefined }),
  'new-reminder': () => openEditor({ reminder: true }),
  'edit-next': (el) => openEditor({ id: el.dataset.note, occDate: el.dataset.date }),
  'qa-day': (el) => {
    const f = el.closest('form');
    f.dataset.day = f.dataset.day === '0' ? '1' : '0';
    el.textContent = f.dataset.day === '0' ? 'امروز' : 'فردا';
    el.classList.toggle('on', f.dataset.day === '1');
  },
  'qa-time': async (el) => {
    const f = el.closest('form');
    const v = await pickTime({ value: f.dataset.time || '', title: 'ساعت کار (یادآور)', clearable: true });
    if (v === undefined) return;
    f.dataset.time = v || '';
    el.classList.toggle('on', !!v);
    el.querySelector('span').textContent = v ? fa(v) : 'ساعت';
    f.t.focus();
  },
  weather: () => openWeather(() => { if (route().name === 'settings') render({ keepScroll: true }); }),
  perms: () => openPermissions(),
  'pin-widget': (el) => addWidget(el.dataset.kind),
  'test-notif': () => testNative().then(() => toast('تا ۵ ثانیه‌ی دیگر اعلان می‌آید')),
  'pick-sound': async () => {
    const v = await pickSound({ value: state.settings.sound, title: 'صدای پیش‌فرض یادآور' });
    if (v === undefined) return;
    await setSettings({ sound: v || 'default' });
    pushSnapshot();
    render({ keepScroll: true });
  },
  menu: () => openMenu({ canInstall: !!installEvt, onTheme: cycleTheme, onInstall: install }),
  search: () => openSearch(),
  'open-nb': (el) => (location.hash = `#/notebook/${el.dataset.nb}`),
  'new-nb': () => openNotebookEditor(),
  'edit-nb': (el) => openNotebookEditor(el.dataset.nb),
  'nb-filter': (el) => ((nbFilter.v = el.dataset.v), render({ keepScroll: true })),
  'cal-nav': (el) => (calNav(+el.dataset.n), render()),
  'cal-today': () => (calToday(), render()),
  'pick-day': (el) => {
    calState.sel = el.dataset.iso;
    render({ keepScroll: true });
  },
  'stat-tab': (el) => ((statsState.tab = el.dataset.v), render({ keepScroll: true })),
  overdue: moveOverdue,
  'today-menu': todayMenu,
  'rem-toggle': (el) => mutateNote(noteOf(el).id, (n) => (n.reminder.on = !n.reminder.on)),
  'rem-del': async (el) => {
    const { id } = noteOf(el);
    mutateNote(id, (n) => (n.reminder = { on: false, time: '', daysBefore: 0 }));
    toast('یادآور حذف شد');
  },
  perm: async () => {
    const p = await requestPermission();
    toast(p.granted ? 'اعلان‌ها فعال شد' : 'اجازه‌ی اعلان داده نشد', { kind: p.granted ? 'info' : 'error' });
    render({ keepScroll: true });
  },
  'exact-settings': () => openExactAlarmSettings(),
  theme: (el) => setSettings({ theme: el.dataset.v }).then(applyTheme),
  sw: (el) => setSettings({ [el.dataset.key]: !state.settings[el.dataset.key] }).then(() => render({ keepScroll: true })),
  export: exportBackup,
  import: () => document.getElementById('import-file')?.click(),
  'mk-backup': async () => (await createLocalBackup('manual'), toast('نسخه‌ی پشتیبان ساخته شد'), render({ keepScroll: true })),
  'restore-backup': async (el) => {
    const id = el.closest('[data-id]').dataset.id;
    const b = (await listBackups()).find((x) => x.id === id);
    if (b && (await confirmDialog({ title: 'بازگردانی این نسخه؟', text: 'اطلاعات فعلی با این نسخه جایگزین می‌شود.', ok: 'بازگردانی', danger: true }))) {
      await importData(b.data);
      toast('نسخه‌ی پشتیبان بازگردانی شد');
    }
  },
  'del-backup': async (el) => (await deleteLocalBackup(el.closest('[data-id]').dataset.id), render({ keepScroll: true })),
  install,
  wipe: async () => {
    if (!(await confirmDialog({ title: 'پاک‌سازی همه‌ی داده‌ها؟', text: 'این کار قابل بازگشت نیست. پیشنهاد می‌شود اول خروجی بگیرید.', ok: 'ادامه', danger: true }))) return;
    if (!(await confirmDialog({ title: 'مطمئن هستید؟', text: 'همه‌ی یادداشت‌ها و دفترچه‌ها برای همیشه حذف می‌شود.', ok: 'بله، همه چیز پاک شود', danger: true }))) return;
    await wipeAll();
    location.hash = '#/home';
    location.reload();
  },
  unarchive: (el) => archiveNote(noteOf(el).id, false),
  'to-trash': (el) => trashNote(noteOf(el).id),
  restore: (el) => restoreNote(noteOf(el).id),
  purge: async (el) => (await confirmDialog({ title: 'حذف همیشگی؟', text: 'این یادداشت دیگر قابل بازیابی نیست.', ok: 'حذف', danger: true })) && purgeNote(noteOf(el).id),
  'empty-trash': async () => (await confirmDialog({ title: 'خالی کردن سطل زباله؟', text: 'همه‌ی یادداشت‌ها برای همیشه حذف می‌شوند.', ok: 'خالی کن', danger: true })) && emptyTrash(),
  noop: () => {},
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.closest('.layer')) return;
  const fn = actions[el.dataset.act];
  if (fn) {
    e.preventDefault();
    fn(el, e);
  }
});

$view.addEventListener('submit', async (e) => {
  const f = e.target.closest('[data-form="quick-today"]');
  if (!f) return;
  e.preventDefault();
  const t = f.t.value.trim();
  if (!t) return;
  f.t.value = '';
  const time = f.dataset.time || '';
  const date = f.dataset.day === '1' ? addDays(todayISO(), 1) : todayISO();
  await saveNote(newNote({ title: t, date, start: time, reminder: { on: !!time, time, daysBefore: 0 } }));
  f.dataset.time = '';
  f.dataset.day = '0';
  vibrate(8);
  setTimeout(() => $view.querySelector('.inline-add input')?.focus(), 80);
});

$view.addEventListener('click', (e) => {
  const st = e.target.closest('.stepper button');
  if (st) {
    const box = st.closest('.stepper');
    const v = Math.min(+box.dataset.max, Math.max(+box.dataset.min, state.settings[box.dataset.key] + +st.dataset.d * +box.dataset.step));
    setSettings({ [box.dataset.key]: v }).then(() => render({ keepScroll: true }));
  }
});

function cycleTheme() {
  const ids = THEMES.map((t) => t.id);
  const next = ids[(ids.indexOf(state.settings.theme) + 1) % ids.length];
  setSettings({ theme: next }).then(applyTheme);
}

async function install() {
  if (!installEvt) return toast('نصب از منوی مرورگر ممکن است: «افزودن به صفحه‌ی اصلی»');
  installEvt.prompt();
  await installEvt.userChoice;
  installEvt = null;
}

addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvt = e;
});

addEventListener('keydown', (e) => {
  if (hasLayer() || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
  if (e.key === 'n' || e.key === 'N') (e.preventDefault(), openEditor());
  if (e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) (e.preventDefault(), openSearch());
  if (e.key === 'q') (e.preventDefault(), openQuick());
});

/* ---------- میانبرها و لینک‌های عمیق ---------- */
function handleLaunch(raw) {
  if (!raw) return;
  let a = '';
  try {
    const u = new URL(raw, location.href);
    a = u.searchParams.get('action') || (u.protocol === 'daftarche:' ? u.hostname || u.pathname.replace(/\//g, '') : '');
  } catch {}
  setTimeout(() => {
    if (a === 'new') openEditor();
    else if (a === 'quick') openQuick();
    else if (a === 'focus') openFocus();
    else if (a === 'weather') openWeather(() => rerender());
    else if (a === 'calendar') location.hash = '#/calendar';
    else if (a === 'reminders') location.hash = '#/reminders';
  }, 500);
}

/* ---------- آغاز ---------- */
async function playIntro() {
  const el = document.getElementById('intro');
  if (!el) return;
  const skip = !state.settings.intro || sessionStorage.getItem('dft-intro') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (skip) return el.remove();
  sessionStorage.setItem('dft-intro', '1');
  el.classList.add('play');
  await new Promise((r) => setTimeout(r, 1900));
  el.classList.add('out');
  setTimeout(() => el.remove(), 700);
}

async function boot() {
  try {
    await load();
  } catch (e) {
    console.error(e);
    document.getElementById('intro')?.remove();
    $view.innerHTML = `<div class="empty" style="margin-top:30vh"><h4>ذخیره‌سازی در دسترس نیست</h4><p>${e.message || 'مرورگر اجازه‌ی ذخیره‌ی اطلاعات را نمی‌دهد. از حالت ناشناس خارج شوید.'}</p></div>`;
    return;
  }
  applyTheme();
  buildChrome();
  if (!location.hash) history.replaceState(null, '', '#/home');
  await render();
  document.body.classList.add('ready');
  playIntro();

  onChange((type) => {
    if (type === 'settings') return;
    rerender();
    pushSnapshot();
  });
  addEventListener('hashchange', () => render());

  startWebReminders();
  if (isNative && !state.settings.permsSeen) {
    setTimeout(async () => {
      await setSettings({ permsSeen: true });
      openPermissions();
    }, 1800);
  }
  pushSnapshot();
  autoBackupIfNeeded();

  let day = todayISO();
  setInterval(() => {
    if (!document.hidden && todayISO() !== day) {
      day = todayISO();
      render({ keepScroll: true });
      pushSnapshot();
    }
  }, 60000);

  const resume = async () => {
    if (await applyWidgetOps()) rerender();
    pushSnapshot();
  };
  document.addEventListener('visibilitychange', () => {
    document.documentElement.classList.toggle('is-hidden', document.visibilityState !== 'visible');
    if (document.visibilityState === 'visible') resume();
  });
  const App = await appPlugin();
  App?.addListener?.('appStateChange', (s) => s.isActive && resume());
  App?.addListener?.('appUrlOpen', (d) => handleLaunch(d.url));
  const launch = await Promise.resolve(App?.getLaunchUrl?.()).catch(() => null);
  handleLaunch(launch?.url || location.search);
  resume();

  if (!isNative && 'serviceWorker' in navigator && /^(https:|http:\/\/localhost)/.test(location.href.replace(/^http:\/\/127\.0\.0\.1/, 'http://localhost'))) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
    navigator.serviceWorker.addEventListener('message', (e) => {
      if (e.data?.type === 'open-note') openEditor({ id: e.data.id });
    });
  }

  setTimeout(async () => {
    if (!state.notes.some((n) => n.reminder?.on) || sessionStorage.getItem('dft-perm')) return;
    const p = await permissionState();
    if (!p.granted && p.supported && !p.denied) {
      sessionStorage.setItem('dft-perm', '1');
      toast('برای دریافت یادآور، اعلان‌ها را فعال کنید', { kind: 'bell', ms: 7000, action: { label: 'فعال‌سازی', fn: () => actions.perm() } });
    }
  }, 2500);
}

boot();
