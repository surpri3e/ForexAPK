/* تنظیمات، آرشیو و سطل زباله */
import { icon } from '../ui/icons.js';
import { switchEl, emptyState } from '../ui/components.js';
import { deco } from '../ui/art.js';
import { esc, fa } from '../core/util.js';
import { fmtDate, relDate } from '../core/jalali.js';
import { state, getNotebook } from '../core/store.js';
import { isNative } from '../core/native.js';
import { soundName } from '../core/sounds.js';
import { cityById } from '../core/weather.js';

export const APP_VERSION = '۱٫۹٫۶';

export const THEMES = [
  { id: 'frost', n: 'یخی', c: ['#f7fcff', '#35a9e8', '#bdebff'] },
  { id: 'aurora', n: 'لاجورد', c: ['#0a0f1e', '#4fd8c4', '#f2c057'] },
  { id: 'ice', n: 'سپید', c: ['#f1f3f9', '#1f4fd8', '#b7791f'] },
  { id: 'deep', n: 'گرافیت', c: ['#0d0f13', '#7fb0ff', '#f2c057'] },
  { id: 'noir', n: 'مشکی طلایی', c: ['#000000', '#efbe56', '#f8da9a'] },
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
        ${deco('inkwell', 'deco-top deco-sm')}
        <h1 class="page-title">تنظیمات</h1>
        <button class="icon-btn" data-act="menu" aria-label="منو">${icon('menu')}</button>
      </header>

      ${group('ظاهر', 'palette', `<div class="themes">${THEMES.map((t) => `<button class="theme-tile ${s.theme === t.id ? 'on' : ''}" data-act="theme" data-v="${t.id}"><span class="tt-prev" style="background:linear-gradient(135deg,${t.c[0]} 0 50%,${t.c[1]} 50% 78%,${t.c[2]} 78%)"></span><b>${t.n}</b></button>`).join('')}</div>
        ${row('انیمیشن ورود', 'نمایش لوگو هنگام باز شدن برنامه', switchEl(s.intro, 'data-act="sw" data-key="intro"'))}`)}

      ${group('یادآور و صدا', 'bell', `
        ${row('صدای پیش‌فرض یادآور', 'برای هر کار می‌توانید جداگانه انتخاب کنید', `<button class="btn sm" data-act="pick-sound">${icon('volume')}${soundName(s.sound)}</button>`)}
        ${isNative ? row('دسترسی‌ها و باتری', 'اعلان، آلارم دقیق، قفل‌صفحه', `<button class="btn sm" data-act="perms">بررسی</button>`) : ''}
        ${isNative ? row('آزمایش اعلان', 'پس از ۵ ثانیه نمایش داده می‌شود', `<button class="btn sm" data-act="test-notif">آزمایش</button>`) : ''}`)}

      ${group('هواشناسی و ویجت', 'cloud', `
        ${row('شهر شما', cityById(s.weatherCity)?.name || 'انتخاب نشده', `<button class="btn sm" data-act="weather">${s.weatherCity ? 'تغییر' : 'انتخاب'}</button>`)}
        ${row('اوقات شرعی', s.weatherCity ? 'اذان، طلوع و نیمه‌شب شرعی ' + cityById(s.weatherCity)?.name : 'ابتدا شهر را انتخاب کنید', `<button class="btn sm" data-act="prayer">نمایش</button>`)}
        ${row('اوقات شرعی روی ویجت', 'روشن یا خاموش‌کردن ردیف اذان در ویجت هوا و تقویم', switchEl(s.prayerWidget !== false, 'data-act="sw" data-key="prayerWidget"'))}
        ${row('ویجت‌ها', 'کارها، هوا و تقویم · بازه‌ی به‌روزرسانی هوا', `<button class="btn sm primary" data-act="widgets">مشاهده و افزودن</button>`)}`)}

      ${isNative ? group('به‌روزرسانی', 'cloud', row('نسخه‌ی برنامه', APP_VERSION, `<button class="btn sm primary" data-act="update">بررسی و نصب</button>`)) : ''}

      ${group('تقویم', 'calendar', row('تصحیح تاریخ قمری', 'اگر مناسبت‌های قمری یک روز جابه‌جا بود', `<div class="seg">${[[-1, '−۱'], [0, '۰'], [1, '+۱']].map(([v, n]) => `<button class="${(s.hijriShift || 0) === v ? 'on' : ''}" data-act="hijri" data-v="${v}">${n}</button>`).join('')}</div>`))}

      ${group('پشتیبان', 'archive', `
        ${row('پشتیبان‌گیری و بازیابی', s.lastBackup ? 'آخرین پشتیبان: ' + fmtTime(s.lastBackup) : 'پیش از حذف یا نصب دوباره‌ی برنامه پشتیبان بگیرید', `<button class="btn sm primary" data-act="backup">باز کردن</button>`)}
        ${canInstall ? row('نصب برنامه', 'افزودن به صفحه‌ی اصلی گوشی', `<button class="btn primary sm" data-act="install">نصب</button>`) : ''}`)}

      ${group('آزمایشگاه', 'play', row('ری‌اکشن ویدیو (آزمایشی)', 'ضبط چهره‌ی شما با حذف پس‌زمینه روی یک ویدیو', `<a class="btn sm primary" href="#/reaction">باز کردن</a>`))}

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
      <header class="topbar"><a class="icon-btn" href="#/settings" aria-label="بازگشت">${icon('arrowR')}</a><h1 class="page-title">سطل زباله</h1>${list.length ? `<button class="icon-btn" data-act="empty-trash" aria-label="خالی کردن">${icon('trash')}</button>` : '<span class="icon-btn ghost-i"></span>'}</header>
      ${list.length ? `<p class="hint-top">یادداشت‌ها پس از ۳۰ روز به‌طور خودکار پاک می‌شوند.</p><ul class="alist">${list.map((n) => listRow(n, `<button class="icon-btn sm" data-act="restore" aria-label="بازگردانی">${icon('restore')}</button><button class="icon-btn sm danger-i" data-act="purge" aria-label="حذف همیشگی">${icon('x')}</button>`)).join('')}</ul>` : emptyState({ ic: 'trash', img: 'bin', title: 'سطل زباله خالی است' })}
    </section>`;
  },
};
