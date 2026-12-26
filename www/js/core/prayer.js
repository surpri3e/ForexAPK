/* اوقات شرعی (روش مؤسسه‌ی ژئوفیزیک دانشگاه تهران، مذهب جعفری) بدون نیاز به اینترنت
   صبح ۱۷٫۷°، مغرب ۴٫۵°، نیمه‌شب شرعی = میانه‌ی غروب خورشید تا اذان صبح */
import { state } from './store.js';
import { cityById } from './weather.js';
import { addDays, todayISO } from './jalali.js';
import { fa } from './util.js';
import { prayerHours, prayerDay } from './prayer-calc.js';

export { prayerHours, prayerDay };


export const PRAYER_NAMES = ['اذان صبح', 'طلوع', 'اذان ظهر', 'غروب', 'اذان مغرب', 'اذان عشا', 'نیمه‌شب'];
export const hm = (m) => (m < 0 ? '—' : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);

export const prayerCity = () => cityById(state.settings.weatherCity);

/** اوقات امروز شهر انتخاب‌شده، یا null اگر شهر انتخاب نشده */
export function prayerToday(iso = todayISO()) {
  const c = prayerCity();
  return c ? { city: c, day: prayerDay(iso, c.lat, c.lon) } : null;
}

/** برای ویجت: اوقات چند روز آینده در قالب {تاریخ: [..]} */
export function prayerSnapshot(days = 45) {
  const c = prayerCity();
  if (!c) return null;
  const t0 = todayISO();
  const out = {};
  for (let i = -1; i < days; i++) {
    const d = addDays(t0, i);
    out[d] = prayerDay(d, c.lat, c.lon);
  }
  return { city: c.name, days: out };
}

/** اذان یا زمان بعدی از میان صبح، طلوع، ظهر، مغرب، نیمه‌شب */
export function nextPrayer(now = new Date()) {
  const c = prayerCity();
  if (!c) return null;
  const iso = todayISO();
  const idx = [0, 1, 2, 4, 6];
  const cur = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  const today = prayerDay(iso, c.lat, c.lon);
  for (const i of idx) if (today[i] > cur) return { i, name: PRAYER_NAMES[i], at: today[i], left: today[i] - cur };
  const tom = prayerDay(addDays(iso, 1), c.lat, c.lon);
  return { i: 0, name: PRAYER_NAMES[0], at: tom[0], left: tom[0] + 1440 - cur, tomorrow: true };
}

export const leftText = (m) => {
  const t = Math.max(0, Math.round(m));
  const h = Math.floor(t / 60), mm = t % 60;
  return fa(h ? `${h} ساعت${mm ? ' و ' + mm + ' دقیقه' : ''}` : `${mm} دقیقه`);
};
