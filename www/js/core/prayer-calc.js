/* محاسبه‌ی خالص اوقات شرعی (روش مؤسسه‌ی ژئوفیزیک دانشگاه تهران، جعفری): صبح ۱۷٫۷°، مغرب ۴٫۵°، نیمه‌شب = میانه‌ی غروب تا صبح */
const R = Math.PI / 180;
const sin = (d) => Math.sin(d * R);
const cos = (d) => Math.cos(d * R);
const arcsin = (x) => Math.asin(x) / R;
const arccos = (x) => Math.acos(x) / R;
const atan2 = (y, x) => Math.atan2(y, x) / R;
const fix = (a, b) => a - b * Math.floor(a / b);

const FAJR = 17.7, MAGHRIB = 4.5, ISHA = 14, RISE = 0.833;

const julian = (y, m, d) => {
  if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
};

function sunPos(jd) {
  const D = jd - 2451545.0;
  const g = fix(357.529 + 0.98560028 * D, 360);
  const q = fix(280.459 + 0.98564736 * D, 360);
  const L = fix(q + 1.915 * sin(g) + 0.02 * sin(2 * g), 360);
  const e = 23.439 - 0.00000036 * D;
  const RA = atan2(cos(e) * sin(L), cos(L)) / 15;
  return { decl: arcsin(sin(e) * sin(L)), eqt: q / 15 - fix(RA, 24) };
}

/** ساعت‌ها (اعشاری، به وقت محلی) برای یک روز: {fajr, sunrise, dhuhr, sunset, maghrib, isha, midnight} */
export function prayerHours(iso, lat, lon, tz) {
  const [y, m, d] = iso.split('-').map(Number);
  const jd = julian(y, m, d) - lon / (15 * 24);
  const midDay = (t) => fix(12 - sunPos(jd + t).eqt, 24);
  const angleTime = (angle, t, ccw) => {
    const decl = sunPos(jd + t).decl;
    const noon = midDay(t);
    const v = arccos((-sin(angle) - sin(decl) * sin(lat)) / (cos(decl) * cos(lat))) / 15;
    return noon + (ccw ? -v : v);
  };
  let T = { fajr: 5, sunrise: 6, dhuhr: 12, sunset: 18, maghrib: 18, isha: 18 };
  for (let i = 0; i < 2; i++) {
    const p = (k) => T[k] / 24;
    T = {
      fajr: angleTime(FAJR, p('fajr'), true),
      sunrise: angleTime(RISE, p('sunrise'), true),
      dhuhr: midDay(p('dhuhr')),
      sunset: angleTime(RISE, p('sunset'), false),
      maghrib: angleTime(MAGHRIB, p('maghrib'), false),
      isha: angleTime(ISHA, p('isha'), false),
    };
  }
  const shift = tz - lon / 15;
  for (const k in T) T[k] += shift;
  T.midnight = T.sunset + fix(T.fajr - T.sunset, 24) / 2;
  return T;
}

const mins = (h) => (Number.isFinite(h) ? Math.floor(fix(h, 24) * 60 + 0.5) % 1440 : -1);
const tzOf = (iso) => -new Date(`${iso}T12:00:00`).getTimezoneOffset() / 60;

/** دقیقه‌ی روز برای: [صبح، طلوع، ظهر، غروب، مغرب، عشا، نیمه‌شب] */
export function prayerDay(iso, lat, lon) {
  const T = prayerHours(iso, lat, lon, tzOf(iso));
  return [T.fajr, T.sunrise, T.dhuhr, T.sunset, T.maghrib, T.isha, T.midnight].map(mins);
}

