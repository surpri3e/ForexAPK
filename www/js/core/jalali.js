/* تقویم شمسی — تبدیل دقیق جلالی ⇄ میلادی (الگوریتم جلالی استاندارد) */

const BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
const div = (a, b) => ~~(a / b);
const mod = (a, b) => a - ~~(a / b) * b;

function jalCal(jy, withoutLeap) {
  const bl = BREAKS.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = BREAKS[0];
  let jm, jump = 0, leap, n;
  if (jy < jp || jy >= BREAKS[bl - 1]) throw new Error('سال شمسی نامعتبر است');
  for (let i = 1; i < bl; i += 1) {
    jm = BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (withoutLeap) return { gy, march };
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}

function g2d(gy, gm, gd) {
  let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn) {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

function j2d(jy, jm, jd) {
  const r = jalCal(jy, true);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}

function d2j(jdn) {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy, false);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;
  let jm, jd;
  if (k >= 0) {
    if (k <= 185) {
      jm = 1 + div(k, 31);
      jd = mod(k, 31) + 1;
      return { jy, jm, jd };
    }
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  jm = 7 + div(k, 30);
  jd = mod(k, 30) + 1;
  return { jy, jm, jd };
}

export const toJalali = (gy, gm, gd) => d2j(g2d(gy, gm, gd));
export const toGregorian = (jy, jm, jd) => d2g(j2d(jy, jm, jd));
export const isLeapJ = (jy) => jalCal(jy, false).leap === 0;
export const monthLenJ = (jy, jm) => (jm <= 6 ? 31 : jm <= 11 ? 30 : isLeapJ(jy) ? 30 : 29);

/* ---------- کمکی‌های تاریخ با قالب ISO (میلادی) برای ذخیره‌سازی ---------- */
export const pad = (n) => String(n).padStart(2, '0');
export const isoOf = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
export function parseISO(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}
export const dateToISO = (d) => isoOf(d.getFullYear(), d.getMonth() + 1, d.getDate());
export const todayISO = () => dateToISO(new Date());
export function addDays(iso, n) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return dateToISO(d);
}
export const diffDays = (a, b) => Math.round((parseISO(a) - parseISO(b)) / 864e5);
/** ۰ = شنبه … ۶ = جمعه */
export const weekdayIdx = (iso) => (parseISO(iso).getDay() + 1) % 7;
export function jParts(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return toJalali(y, m, d);
}
export function isoFromJ(jy, jm, jd) {
  const g = toGregorian(jy, jm, jd);
  return isoOf(g.gy, g.gm, g.gd);
}
/** ISO از ساعت و تاریخ محلی → میلی‌ثانیه */
export function localMs(iso, hhmm = '00:00') {
  const [y, m, d] = iso.split('-').map(Number);
  const [h, mi] = hhmm.split(':').map(Number);
  return new Date(y, m - 1, d, h, mi, 0, 0).getTime();
}

export const MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
export const WEEKDAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
export const WD_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

const F = '۰۱۲۳۴۵۶۷۸۹';
const faN = (v) => String(v).replace(/\d/g, (d) => F[d]);

/** «یکشنبه ۲۹ آذر ۱۴۰۵» */
export function fmtDate(iso, { weekday = true, year = true } = {}) {
  const j = jParts(iso);
  const parts = [];
  if (weekday) parts.push(WEEKDAYS[weekdayIdx(iso)]);
  parts.push(`${faN(j.jd)} ${MONTHS[j.jm - 1]}`);
  if (year) parts.push(faN(j.jy));
  return parts.join(' ');
}

/** برچسب نسبی: امروز، فردا، دیروز یا تاریخ */
export function relDate(iso, today = todayISO()) {
  const d = diffDays(iso, today);
  if (d === 0) return 'امروز';
  if (d === 1) return 'فردا';
  if (d === -1) return 'دیروز';
  if (d === 2) return 'پس‌فردا';
  return fmtDate(iso, { weekday: d > -7 && d < 7, year: jParts(iso).jy !== jParts(today).jy });
}

/** افزودن ماه شمسی به یک تاریخ (برای تکرار ماهانه) */
export function addMonthsJ(iso, n) {
  const j = jParts(iso);
  let m = j.jm - 1 + n;
  const y = j.jy + Math.floor(m / 12);
  m = ((m % 12) + 12) % 12;
  const len = monthLenJ(y, m + 1);
  return isoFromJ(y, m + 1, Math.min(j.jd, len));
}
