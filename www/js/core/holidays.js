/* مناسبت‌ها و تعطیلات رسمی ایران (شمسی ثابت + قمری محاسبه‌شده) */
import { jParts, parseISO, weekdayIdx, addDays } from './jalali.js';

export const HIJRI_MONTHS = ['محرم', 'صفر', 'ربیع‌الاول', 'ربیع‌الثانی', 'جمادی‌الاول', 'جمادی‌الثانی', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذی‌القعده', 'ذی‌الحجه'];

/* [ماه شمسی-روز]: تعطیل رسمی */
const J_HOLI = {
  '1-1': 'عید نوروز', '1-2': 'عید نوروز', '1-3': 'عید نوروز', '1-4': 'عید نوروز',
  '1-12': 'روز جمهوری اسلامی', '1-13': 'روز طبیعت (سیزده‌به‌در)',
  '3-14': 'رحلت امام خمینی', '3-15': 'قیام ۱۵ خرداد',
  '11-22': 'پیروزی انقلاب اسلامی', '12-29': 'ملی شدن صنعت نفت',
};
/* مناسبت‌های غیرتعطیل شمسی */
const J_EVENT = {
  '1-25': 'روز بزرگداشت عطار', '2-1': 'روز بزرگداشت سعدی', '2-12': 'روز معلم', '2-25': 'روز بزرگداشت فردوسی',
  '3-3': 'آزادسازی خرمشهر', '4-7': 'روز قوه قضائیه', '6-1': 'روز پزشک', '6-8': 'روز بزرگداشت شهریار',
  '7-1': 'آغاز هفته دفاع مقدس', '7-8': 'روز آتش‌نشانی', '8-13': 'روز دانش‌آموز', '9-16': 'روز دانشجو',
  '9-30': 'شب یلدا', '11-12': 'بازگشت امام خمینی', '12-5': 'روز مهندس', '12-15': 'روز درختکاری',
};
/* قمری: [ماه-روز] */
const H_HOLI = {
  '1-9': 'تاسوعای حسینی', '1-10': 'عاشورای حسینی', '2-20': 'اربعین حسینی', '2-28': 'رحلت پیامبر و شهادت امام حسن',
  '3-8': 'شهادت امام حسن عسکری', '3-17': 'میلاد پیامبر و امام صادق', '6-3': 'شهادت حضرت فاطمه',
  '7-13': 'ولادت امام علی', '7-27': 'مبعث پیامبر', '8-15': 'ولادت امام مهدی', '9-21': 'شهادت امام علی',
  '10-1': 'عید سعید فطر', '10-2': 'تعطیلی پس از فطر', '10-25': 'شهادت امام صادق',
  '12-10': 'عید سعید قربان', '12-18': 'عید غدیر خم',
};
const G_EVENT = { '1-1': 'سال نو میلادی', '2-14': 'ولنتاین', '3-8': 'روز جهانی زن', '12-25': 'کریسمس' };

let shift = 0; // اصلاح تاریخ قمری: ‎-۱ ‎۰ ‎+۱
export function setHijriShift(n) { shift = +n || 0; cache.clear(); }

const cache = new Map();
let fmt;
function hijriOf(iso) {
  try {
    fmt = fmt || new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });
    const d = parseISO(addDays(iso, shift));
    const u = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12));
    const p = Object.fromEntries(fmt.formatToParts(u).filter((x) => x.type !== 'literal').map((x) => [x.type, +x.value]));
    if (!p.day || !p.month) return null;
    return { y: p.year, m: p.month, d: p.day };
  } catch { return null; }
}

/** اطلاعات یک روز */
export function dayInfo(iso) {
  if (cache.has(iso)) return cache.get(iso);
  const j = jParts(iso);
  const [gy, gm, gd] = iso.split('-').map(Number);
  const wd = weekdayIdx(iso);
  const holidays = [];
  const events = [];
  const jk = `${j.jm}-${j.jd}`;
  if (J_HOLI[jk]) holidays.push(J_HOLI[jk]);
  if (J_EVENT[jk]) events.push(J_EVENT[jk]);
  if (G_EVENT[`${gm}-${gd}`]) events.push(G_EVENT[`${gm}-${gd}`]);
  const h = hijriOf(iso);
  if (h) {
    const k = `${h.m}-${h.d}`;
    if (H_HOLI[k]) holidays.push(H_HOLI[k]);
    // آخر صفر: شهادت امام رضا (روز بعد، اول ربیع‌الاول)
    if (h.m === 2 && h.d >= 29) {
      const nx = hijriOf(addDays(iso, 1 - shift));
      if (nx && nx.d === 1) holidays.push('شهادت امام رضا');
    }
    if (h.m === 9 && h.d === 15) events.push('ولادت امام حسن مجتبی');
    if (h.m === 3 && h.d === 1) { /* شروع ربیع‌الاول */ }
  }
  const fri = wd === 6;
  const info = {
    iso, fri, holidays, events,
    off: fri || holidays.length > 0,
    holiday: holidays.length > 0,
    hijri: h,
    hijriText: h ? `${h.d} ${HIJRI_MONTHS[h.m - 1]} ${h.y}` : '',
    greg: { y: gy, m: gm, d: gd },
  };
  cache.set(iso, info);
  return info;
}

const GM = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const gregText = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${GM[m - 1]} ${y}`; };
export const gregMonthRange = (from, to) => {
  const [y1, m1] = from.split('-').map(Number), [y2, m2] = to.split('-').map(Number);
  return m1 === m2 && y1 === y2 ? `${GM[m1 - 1]} ${y1}` : y1 === y2 ? `${GM[m1 - 1]} – ${GM[m2 - 1]} ${y1}` : `${GM[m1 - 1]} ${y1} – ${GM[m2 - 1]} ${y2}`;
};
