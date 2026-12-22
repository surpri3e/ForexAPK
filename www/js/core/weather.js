/* هواشناسی لحظه‌ای با Open-Meteo (رایگان و بدون کلید). شهر دستی انتخاب می‌شود تا نیازی به دسترسی مکان نباشد. */
import { state, setSettings } from './store.js';
import { setWeatherCity } from './native.js';

/** [شناسه، نام شهر، استان، عرض، طول] */
export const CITIES = [
  ['tehran', 'تهران', 'تهران', 35.69, 51.39], ['karaj', 'کرج', 'البرز', 35.84, 50.94],
  ['mashhad', 'مشهد', 'خراسان رضوی', 36.3, 59.6], ['isfahan', 'اصفهان', 'اصفهان', 32.65, 51.67],
  ['shiraz', 'شیراز', 'فارس', 29.59, 52.58], ['tabriz', 'تبریز', 'آذربایجان شرقی', 38.08, 46.29],
  ['ahvaz', 'اهواز', 'خوزستان', 31.32, 48.67], ['qom', 'قم', 'قم', 34.64, 50.88],
  ['kermanshah', 'کرمانشاه', 'کرمانشاه', 34.31, 47.07], ['urmia', 'ارومیه', 'آذربایجان غربی', 37.55, 45.08],
  ['rasht', 'رشت', 'گیلان', 37.28, 49.58], ['zahedan', 'زاهدان', 'سیستان و بلوچستان', 29.5, 60.86],
  ['kerman', 'کرمان', 'کرمان', 30.28, 57.08], ['hamedan', 'همدان', 'همدان', 34.8, 48.51],
  ['yazd', 'یزد', 'یزد', 31.9, 54.37], ['ardabil', 'اردبیل', 'اردبیل', 38.25, 48.3],
  ['bandarabbas', 'بندرعباس', 'هرمزگان', 27.18, 56.27], ['arak', 'اراک', 'مرکزی', 34.09, 49.69],
  ['zanjan', 'زنجان', 'زنجان', 36.68, 48.48], ['sanandaj', 'سنندج', 'کردستان', 35.31, 46.99],
  ['qazvin', 'قزوین', 'قزوین', 36.27, 50.0], ['khorramabad', 'خرم‌آباد', 'لرستان', 33.49, 48.35],
  ['gorgan', 'گرگان', 'گلستان', 36.84, 54.44], ['sari', 'ساری', 'مازندران', 36.57, 53.06],
  ['bushehr', 'بوشهر', 'بوشهر', 28.92, 50.84], ['birjand', 'بیرجند', 'خراسان جنوبی', 32.87, 59.22],
  ['bojnurd', 'بجنورد', 'خراسان شمالی', 37.47, 57.33], ['ilam', 'ایلام', 'ایلام', 33.64, 46.42],
  ['shahrekord', 'شهرکرد', 'چهارمحال و بختیاری', 32.33, 50.86], ['yasuj', 'یاسوج', 'کهگیلویه و بویراحمد', 30.67, 51.59],
  ['semnan', 'سمنان', 'سمنان', 35.58, 53.39],
  ['kish', 'کیش', 'هرمزگان', 26.54, 54.02], ['qeshm', 'قشم', 'هرمزگان', 26.96, 56.27], ['lar', 'لار', 'فارس', 27.68, 54.34],
  ['chabahar', 'چابهار', 'سیستان و بلوچستان', 25.29, 60.64], ['zabol', 'زابل', 'سیستان و بلوچستان', 31.03, 61.5],
  ['iranshahr', 'ایرانشهر', 'سیستان و بلوچستان', 27.2, 60.68], ['abadan', 'آبادان', 'خوزستان', 30.34, 48.3],
  ['dezful', 'دزفول', 'خوزستان', 32.38, 48.4], ['behbahan', 'بهبهان', 'خوزستان', 30.6, 50.24],
  ['mahshahr', 'ماهشهر', 'خوزستان', 30.56, 49.2], ['kashan', 'کاشان', 'اصفهان', 33.98, 51.44],
  ['najafabad', 'نجف‌آباد', 'اصفهان', 32.63, 51.37], ['marvdasht', 'مرودشت', 'فارس', 29.87, 52.8],
  ['jahrom', 'جهرم', 'فارس', 28.5, 53.56], ['sirjan', 'سیرجان', 'کرمان', 29.45, 55.68],
  ['rafsanjan', 'رفسنجان', 'کرمان', 30.41, 55.99], ['bam', 'بم', 'کرمان', 29.11, 58.36],
  ['sabzevar', 'سبزوار', 'خراسان رضوی', 36.21, 57.68], ['neyshabur', 'نیشابور', 'خراسان رضوی', 36.21, 58.8],
  ['anzali', 'بندر انزلی', 'گیلان', 37.47, 49.46], ['lahijan', 'لاهیجان', 'گیلان', 37.2, 50.0],
  ['ramsar', 'رامسر', 'مازندران', 36.9, 50.66], ['amol', 'آمل', 'مازندران', 36.47, 52.35],
  ['babolsar', 'بابلسر', 'مازندران', 36.7, 52.65], ['gonbad', 'گنبد کاووس', 'گلستان', 37.25, 55.17],
  ['shahroud', 'شاهرود', 'سمنان', 36.42, 54.98], ['khoy', 'خوی', 'آذربایجان غربی', 38.55, 44.95],
  ['maragheh', 'مراغه', 'آذربایجان شرقی', 37.39, 46.24], ['saqqez', 'سقز', 'کردستان', 36.25, 46.27],
  ['borujerd', 'بروجرد', 'لرستان', 33.9, 48.76], ['malayer', 'ملایر', 'همدان', 34.3, 48.82],
  ['varamin', 'ورامین', 'تهران', 35.33, 51.65], ['masjedsoleyman', 'مسجدسلیمان', 'خوزستان', 31.94, 49.3],
].map(([id, name, province, lat, lon]) => ({ id, name, province, lat, lon }));

export const cityById = (id) => CITIES.find((c) => c.id === id);

const KEY = 'dft-weather';
const TTL = 20 * 60 * 1000;

export const WX = (code) => {
  if (code === 0 || code === 1) return { t: code === 0 ? 'آفتابی' : 'عمدتاً صاف', k: 'clear' };
  if (code === 2) return { t: 'نیمه‌ابری', k: 'partly' };
  if (code === 3) return { t: 'ابری', k: 'cloud' };
  if (code === 45 || code === 48) return { t: 'مه‌آلود', k: 'fog' };
  if ([51, 53, 55, 56, 57].includes(code)) return { t: 'نم‌نم باران', k: 'rain' };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { t: 'بارانی', k: 'rain' };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { t: 'برفی', k: 'snow' };
  if ([95, 96, 99].includes(code)) return { t: 'رعدوبرق', k: 'storm' };
  return { t: '—', k: 'cloud' };
};

const readCache = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || 'null');
  } catch {
    return null;
  }
};

export const cachedWeather = () => {
  const c = readCache();
  return c && c.id === state.settings.weatherCity ? c : null;
};

/** دریافت وضعیت هوای شهر انتخابی؛ در صورت تازه‌بودن کش، از شبکه نمی‌گیرد (صرفه‌جویی در باتری و اینترنت) */
export async function loadWeather({ force = false } = {}) {
  const city = cityById(state.settings.weatherCity);
  if (!city) return null;
  const c = cachedWeather();
  if (c && !force && Date.now() - c.ts < TTL) return c;
  try {
    const u =
      `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}` +
      `&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=4`;
    const r = await fetch(u);
    if (!r.ok) throw new Error('http ' + r.status);
    const j = await r.json();
    const out = {
      id: city.id,
      ts: Date.now(),
      temp: Math.round(j.current.temperature_2m),
      feels: Math.round(j.current.apparent_temperature),
      hum: Math.round(j.current.relative_humidity_2m),
      wind: Math.round(j.current.wind_speed_10m),
      code: j.current.weather_code,
      days: j.daily.time.map((d, i) => ({
        date: d,
        code: j.daily.weather_code[i],
        min: Math.round(j.daily.temperature_2m_min[i]),
        max: Math.round(j.daily.temperature_2m_max[i]),
      })),
    };
    localStorage.setItem(KEY, JSON.stringify(out));
    return out;
  } catch {
    return c; // آفلاین: آخرین داده‌ی ذخیره‌شده
  }
}

export async function chooseCity(id) {
  const c = cityById(id);
  if (!c) return;
  await setSettings({ weatherCity: id });
  localStorage.removeItem(KEY);
  setWeatherCity(c.name, c.lat, c.lon);
}
