/* تنظیمات، آرشیو و سطل زباله */
import { icon } from '../ui/icons.js';
import { switchEl, emptyState } from '../ui/components.js';
import { esc, fa } from '../core/util.js';
import { fmtDate, relDate } from '../core/jalali.js';
import { state, getNotebook, listBackups } from '../core/store.js';
import { isNative } from '../core/native.js';
import { soundName } from '../core/sounds.js';
import { cityById } from '../core/weather.js';

export const APP_VERSION = '۱٫۰٫۰';

export const THEMES = [
  { id: 'night', n: 'شب بنفش', c: ['#07050d', '#8b5cf6', '#e6b85c'] },
  { id: 'noir', n: 'مشکی طلایی', c: ['#000000', '#e6b85c', '#8b5cf6'] },
  { id: 'paper', n: 'کاغذ روشن', c: ['#f6ecd9', '#6d28d9', '#b8862b'] },
  { id: 'ruby', n: 'یاقوت', c: ['#0d0508', '#f43f5e', '#e6b85c'] },
];

const fmtTime = (ms) => {
  const d = new Date(ms);
  return `${relDate(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)}، ${fa(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`)}`;
};

const group = (t, ic, body) => `<section class="sgroup"><h3>${icon(ic)}${t}</h3><div class="glass sbox">${body}</div></section>`;
const row = (t, sub, right) => `<div class="srow"><div><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</div>${right}</div>`;
const stepper = (key, v, min, max, step) => `<div class="stepper" data-key="${key}" data-min="${min}" data-max="${max}" data-step="${step}"><button data-d="-1" aria-label="کمتر">${icon('chevD')}</button><b>${fa(v)}</b><small>دقیقه</small><button data-d="1" aria-label="بیشتر">${icon('moveUp')}</button></div>`;

export const settingsView = {
  async render({ canInstall = false } = {}) {
    const s = state.settings;
    const backups = await listBackups();
    return `<section class="setv view-in">
      <header class="topbar">
        <button class="icon-btn glass-btn" data-act="menu" aria-label="منو">${icon('menu')}</button>
        <h1 class="page-title">تنظیمات</h1>
        <span class="icon-btn ghost-i">${icon('settings')}</span>
      </header>

      ${group('پروفایل', 'crown', `<label class="srow col"><b>نام شما</b><input class="field" id="set-name" value="${esc(s.name)}" placeholder="مثلاً: علی" maxlength="24" autocomplete="off"/></label>`)}

      ${group('ظاهر', 'palette', `<div class="themes">${THEMES.map((t) => `<button class="theme-tile ${s.theme === t.id ? 'on' : ''}" data-act="theme" data-v="${t.id}"><span class="tt-prev" style="background:linear-gradient(135deg,${t.c[0]} 0 50%,${t.c[1]} 50% 78%,${t.c[2]} 78%)"></span><b>${t.n}</b></button>`).join('')}</div>
        ${row('انیمیشن باز شدن دفترچه', 'هنگام ورود به برنامه', switchEl(s.intro, 'data-act="sw" data-key="intro"'))}`)}

      ${group('یادآور و صدا', 'bell', `
        ${row('صدای پیش‌فرض یادآور', 'برای هر کار می‌توانید جداگانه انتخاب کنید', `<button class="btn sm" data-act="pick-sound">${icon('volume')}${soundName(s.sound)}</button>`)}
        ${isNative ? row('دسترسی‌ها و باتری', 'اعلان، آلارم دقیق، قفل‌صفحه', `<button class="btn sm" data-act="perms">بررسی</button>`) : ''}
        ${isNative ? row('آزمایش اعلان', 'پس از ۵ ثانیه نمایش داده می‌شود', `<button class="btn sm" data-act="test-notif">آزمایش</button>`) : ''}`)}

      ${group('هواشناسی', 'cloud', row('شهر شما', cityById(s.weatherCity)?.name || 'انتخاب نشده', `<button class="btn sm" data-act="weather">${s.weatherCity ? 'تغییر' : 'انتخاب'}</button>`))}

      ${isNative ? group('ویجت‌ها', 'widget', [['small', 'کوچک', 'تاریخ و یادآور بعدی'], ['medium', 'متوسط', 'سه کار بعدی امروز'], ['large', 'بزرگ', 'فهرست کامل کارهای امروز'], ['weather', 'هوا', 'دمای لحظه‌ای شهر شما']].map(([k, n, sub]) => row(n, sub, `<button class="btn sm primary" data-act="pin-widget" data-kind="${k}">افزودن</button>`)).join('')) : ''}

      ${group('حالت تمرکز', 'focus', `${row('مدت تمرکز', '', stepper('focusMin', s.focusMin, 10, 90, 5))}${row('مدت استراحت', '', stepper('breakMin', s.breakMin, 3, 30, 1))}`)}

      ${group('پشتیبان‌گیری', 'download', `
        ${row('خروجی گرفتن', 'همه‌ی دفترچه‌ها و یادداشت‌ها در یک فایل', `<button class="btn sm" data-act="export">${icon('download')}خروجی</button>`)}
        ${row('بازیابی از فایل', 'فایل پشتیبان قبلی را وارد کنید', `<button class="btn sm" data-act="import">${icon('upload')}بازیابی</button>`)}
        <input type="file" id="import-file" accept=".json,application/json" hidden />
        ${row('پشتیبان خودکار روزانه', 'روی همین دستگاه نگه‌داری می‌شود', switchEl(s.autoBackup, 'data-act="sw" data-key="autoBackup"'))}
        <div class="srow"><div><b>نسخه‌های پشتیبان محلی</b><small>${fa(backups.length)} نسخه (حداکثر ۷ نسخه‌ی آخر)</small></div><button class="btn sm" data-act="mk-backup">${icon('plus')}ساخت نسخه</button></div>
        ${backups.length ? `<ul class="blist">${backups.map((b) => `<li data-id="${b.id}"><div><b>${fmtTime(b.createdAt)}</b><small>${b.kind === 'auto' ? 'خودکار' : 'دستی'} · ${fa(b.data.notes.length)} یادداشت</small></div><button class="btn sm" data-act="restore-backup">بازگردانی</button><button class="icon-btn sm" data-act="del-backup" aria-label="حذف نسخه">${icon('trash')}</button></li>`).join('')}</ul>` : ''}`)}

      ${group('بخش‌های دیگر', 'archive', `
        <a class="srow link" href="#/archive"><div><b>آرشیو</b><small>${fa(state.notes.filter((n) => n.archived && !n.deleted).length)} یادداشت</small></div>${icon('chevL', 'dim')}</a>
        <a class="srow link" href="#/trash"><div><b>سطل زباله</b><small>${fa(state.notes.filter((n) => n.deleted).length)} یادداشت · پاک‌سازی خودکار پس از ۳۰ روز</small></div>${icon('chevL', 'dim')}</a>
        ${canInstall ? row('نصب برنامه', 'افزودن به صفحه‌ی اصلی گوشی', `<button class="btn primary sm" data-act="install">نصب</button>`) : ''}`)}

      ${group('درباره', 'info', `
        ${row('دفترچه', `نسخه ${APP_VERSION}`, `<span class="ver-badge">${icon('shield')}آفلاین</span>`)}
        <p class="privacy">همه‌ی اطلاعات شما فقط روی همین دستگاه ذخیره می‌شود. هیچ حساب کاربری، سرور یا ارسال اطلاعاتی در کار نیست.</p>
        ${row('پاک‌سازی همه‌ی داده‌ها', 'همه‌ی یادداشت‌ها و دفترچه‌ها حذف می‌شود', `<button class="btn sm danger" data-act="wipe">${icon('trash')}پاک‌سازی</button>`)}`)}
    </section>`;
  },
};

/* ---------- آرشیو و سطل زباله ---------- */
function listRow(n, buttons) {
  const nb = getNotebook(n.notebookId);
  return `<li class="arow" data-note="${n.id}" style="--nc:${n.color || nb?.color || '#8b5cf6'}"><i class="rr-bar"></i>
    <div class="rr-main" data-act="${n.deleted ? 'noop' : 'edit'}"><b>${esc(n.title || 'بدون عنوان')}</b><span>${nb ? esc(nb.name) : ''}${n.date ? `<i>·</i>${fmtDate(n.date, { weekday: false })}` : ''}</span></div>
    <div class="rr-acts">${buttons}</div></li>`;
}

export const archiveView = {
  render() {
    const list = state.notes.filter((n) => n.archived && !n.deleted).sort((a, b) => b.updatedAt - a.updatedAt);
    return `<section class="arcv view-in">
      <header class="topbar"><a class="icon-btn glass-btn" href="#/settings" aria-label="بازگشت">${icon('arrowR')}</a><h1 class="page-title">آرشیو</h1><span class="icon-btn ghost-i">${icon('archive')}</span></header>
      ${list.length ? `<ul class="alist">${list.map((n) => listRow(n, `<button class="icon-btn sm" data-act="unarchive" aria-label="خروج از آرشیو">${icon('restore')}</button><button class="icon-btn sm" data-act="to-trash" aria-label="حذف">${icon('trash')}</button>`)).join('')}</ul>` : emptyState({ ic: 'archive', title: 'آرشیو خالی است', text: 'یادداشت‌هایی که دیگر لازم ندارید اما نمی‌خواهید حذف شوند، اینجا نگهداری می‌شوند' })}
    </section>`;
  },
};

export const trashView = {
  render() {
    const list = state.notes.filter((n) => n.deleted).sort((a, b) => b.deletedAt - a.deletedAt);
    return `<section class="arcv view-in">
      <header class="topbar"><a class="icon-btn glass-btn" href="#/settings" aria-label="بازگشت">${icon('arrowR')}</a><h1 class="page-title">سطل زباله</h1>${list.length ? `<button class="icon-btn glass-btn" data-act="empty-trash" aria-label="خالی کردن">${icon('trash')}</button>` : '<span class="icon-btn ghost-i"></span>'}</header>
      ${list.length ? `<p class="hint-top">یادداشت‌ها پس از ۳۰ روز به‌طور خودکار پاک می‌شوند.</p><ul class="alist">${list.map((n) => listRow(n, `<button class="icon-btn sm" data-act="restore" aria-label="بازگردانی">${icon('restore')}</button><button class="icon-btn sm danger-i" data-act="purge" aria-label="حذف همیشگی">${icon('x')}</button>`)).join('')}</ul>` : emptyState({ ic: 'trash', title: 'سطل زباله خالی است' })}
    </section>`;
  },
};
