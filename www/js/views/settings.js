/* تنظیمات، آرشیو و سطل زباله */
import { icon } from '../ui/icons.js';
import { switchEl, emptyState } from '../ui/components.js';
import { esc, fa } from '../core/util.js';
import { fmtDate, relDate } from '../core/jalali.js';
import { state, getNotebook } from '../core/store.js';
import { isNative } from '../core/native.js';
import { soundName } from '../core/sounds.js';
import { cityById, EVERY } from '../core/weather.js';

export const APP_VERSION = '۱٫۶٫۰';

export const THEMES = [
  { id: 'aurora', n: 'شفق نیمه‌شب', c: ['#0b1024', '#7655f7', '#35ddf5'] },
  { id: 'ice', n: 'یخی', c: ['#eef5ff', '#2f7df6', '#7dd3fc'] },
  { id: 'deep', n: 'شب یخی', c: ['#07101f', '#5aa9ff', '#a9d2ff'] },
  { id: 'noir', n: 'مشکی طلایی', c: ['#000000', '#e6b85c', '#f0c874'] },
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
    return `<section class="setv view-in">
      <header class="topbar">
        <button class="icon-btn glass-btn" data-act="menu" aria-label="منو">${icon('menu')}</button>
        <h1 class="page-title">تنظیمات</h1>
        <span class="icon-btn ghost-i">${icon('settings')}</span>
      </header>

      ${group('پروفایل', 'crown', `<label class="srow col"><b>نام شما</b><input class="field" id="set-name" value="${esc(s.name)}" placeholder="مثلاً: علی" maxlength="24" autocomplete="off"/></label>`)}

      ${group('ظاهر', 'palette', `<div class="themes">${THEMES.map((t) => `<button class="theme-tile ${s.theme === t.id ? 'on' : ''}" data-act="theme" data-v="${t.id}"><span class="tt-prev" style="background:linear-gradient(135deg,${t.c[0]} 0 50%,${t.c[1]} 50% 78%,${t.c[2]} 78%)"></span><b>${t.n}</b></button>`).join('')}</div>
        ${row('انیمیشن ورود', 'نمایش لوگو هنگام باز شدن برنامه', switchEl(s.intro, 'data-act="sw" data-key="intro"'))}`)}

      ${group('یادآور و صدا', 'bell', `
        ${row('صدای پیش‌فرض یادآور', 'برای هر کار می‌توانید جداگانه انتخاب کنید', `<button class="btn sm" data-act="pick-sound">${icon('volume')}${soundName(s.sound)}</button>`)}
        ${isNative ? row('دسترسی‌ها و باتری', 'اعلان، آلارم دقیق، قفل‌صفحه', `<button class="btn sm" data-act="perms">بررسی</button>`) : ''}
        ${isNative ? row('آزمایش اعلان', 'پس از ۵ ثانیه نمایش داده می‌شود', `<button class="btn sm" data-act="test-notif">آزمایش</button>`) : ''}`)}

      ${group('هواشناسی و ویجت', 'cloud', `
        ${row('شهر شما', cityById(s.weatherCity)?.name || 'انتخاب نشده', `<button class="btn sm" data-act="weather">${s.weatherCity ? 'تغییر' : 'انتخاب'}</button>`)}
        ${row('به‌روزرسانی هوا', (EVERY.find((e) => e[0] === (s.weatherEvery ?? 180)) || [0, ''])[1], `<button class="btn sm" data-act="widgets">تنظیم</button>`)}
        ${row('ویجت‌ها', 'کارها، هوا و هوای هفته', `<button class="btn sm primary" data-act="widgets">مشاهده و افزودن</button>`)}`)}

      ${isNative ? group('به‌روزرسانی', 'cloud', row('نسخه‌ی برنامه', APP_VERSION, `<button class="btn sm primary" data-act="update">بررسی و نصب</button>`)) : ''}

      ${group('تقویم', 'calendar', row('تصحیح تاریخ قمری', 'اگر مناسبت‌های قمری یک روز جابه‌جا بود', `<div class="seg">${[[-1, '−۱'], [0, '۰'], [1, '+۱']].map(([v, n]) => `<button class="${(s.hijriShift || 0) === v ? 'on' : ''}" data-act="hijri" data-v="${v}">${n}</button>`).join('')}</div>`))}

      ${group('پشتیبان و تاریخچه', 'archive', `
        ${row('پشتیبان‌گیری و بازیابی', s.lastBackup ? 'آخرین پشتیبان: ' + fmtTime(s.lastBackup) : 'پیش از حذف یا نصب دوباره‌ی برنامه پشتیبان بگیرید', `<button class="btn sm primary" data-act="backup">باز کردن</button>`)}
        <a class="srow link" href="#/history"><div><b>تاریخچه</b><small>${fa((state.log || []).length)} مورد · کارهای انجام‌شده و حذف‌شده</small></div>${icon('chevL', 'dim')}</a>`)}

      ${group('بیشتر', 'archive', `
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
  return `<li class="arow" data-note="${n.id}" style="--nc:${n.color || nb?.color || '#2f7df6'}"><i class="rr-bar"></i>
    <div class="rr-main" data-act="${n.deleted ? 'noop' : 'edit'}"><b>${esc(n.title || 'بدون عنوان')}</b><span>${nb ? esc(nb.name) : ''}${n.date ? `<i>·</i>${fmtDate(n.date, { weekday: false })}` : ''}</span></div>
    <div class="rr-acts">${buttons}</div></li>`;
}

export const trashView = {
  render() {
    const list = state.notes.filter((n) => n.deleted).sort((a, b) => b.deletedAt - a.deletedAt);
    return `<section class="arcv view-in">
      <header class="topbar"><a class="icon-btn glass-btn" href="#/settings" aria-label="بازگشت">${icon('arrowR')}</a><h1 class="page-title">سطل زباله</h1>${list.length ? `<button class="icon-btn glass-btn" data-act="empty-trash" aria-label="خالی کردن">${icon('trash')}</button>` : '<span class="icon-btn ghost-i"></span>'}</header>
      ${list.length ? `<p class="hint-top">یادداشت‌ها پس از ۳۰ روز به‌طور خودکار پاک می‌شوند.</p><ul class="alist">${list.map((n) => listRow(n, `<button class="icon-btn sm" data-act="restore" aria-label="بازگردانی">${icon('restore')}</button><button class="icon-btn sm danger-i" data-act="purge" aria-label="حذف همیشگی">${icon('x')}</button>`)).join('')}</ul>` : emptyState({ ic: 'trash', title: 'سطل زباله خالی است' })}
    </section>`;
  },
};
