/* پل ارتباط با اندروید (Capacitor + Kotlin). در مرورگر همه‌ی توابع بی‌اثر و ایمن‌اند. */

const cap = window.Capacitor;
export const isNative = !!(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
// بدون باندلر، window.Capacitor فقط از پل بومی می‌آید و registerPlugin ندارد؛ پلاگین‌ها از cap.Plugins در دسترس‌اند.
const getPlugin = (name) => (isNative ? (typeof cap.registerPlugin === 'function' ? cap.registerPlugin(name) : cap.Plugins?.[name]) : null);
const plug = getPlugin('Daftarche');

const safe = async (fn, fallback) => {
  try {
    return await fn();
  } catch (e) {
    console.warn('[native]', e);
    return fallback;
  }
};

export const nativeStatus = () => safe(() => plug.status(), { notifications: false, exactAlarms: false });
export const requestNativePermissions = () => safe(() => plug.askPermissions(), null);
export const testNative = () => (plug ? safe(() => plug.testNotification(), null) : null);
export const setWeatherCity = (name, lat, lon) => (plug ? safe(() => plug.setWeatherCity({ name, lat, lon }), null) : null);
export const setWeatherData = (json) => (plug ? safe(() => plug.setWeatherData({ json }), null) : null);
export const setWidgetPrefs = (p) => (plug ? safe(() => plug.setWidgetPrefs(p), null) : null);
export const ratesSetCfg = (cfg) => (plug ? safe(() => plug.ratesSetCfg({ json: JSON.stringify(cfg) }), null) : null);
export const ratesFetch = () => (plug ? safe(() => plug.ratesFetch(), null) : Promise.resolve(null));
export const ratesData = () => (plug ? safe(() => plug.ratesData(), null) : Promise.resolve(null));
export const pinWidget = (kind) => (plug ? safe(() => plug.pinWidget({ kind }), { ok: false }) : Promise.resolve({ ok: false }));
export const openFullScreenSettings = () => safe(() => plug.openFullScreenSettings(), null);
export const openAutostart = () => safe(() => plug.openAutostart(), null);
export const openAppSettings = () => safe(() => plug.openAppSettings(), null);
export const openExactAlarmSettings = () => safe(() => plug.openExactAlarmSettings(), null);
export const openNotificationSettings = () => safe(() => plug.openNotificationSettings(), null);
export const syncNative = (snapshot) => (plug ? safe(() => plug.sync({ snapshot: JSON.stringify(snapshot) }), null) : null);
export const pullOps = async () => {
  if (!plug) return [];
  const r = await safe(() => plug.pullOps(), { ops: '[]' });
  try {
    return JSON.parse(r?.ops || '[]');
  } catch {
    return [];
  }
};
export const getInsets = () => (plug ? safe(() => plug.getInsets(), null) : null);
export const appVersion = () => (plug ? safe(() => plug.appVersion(), null) : Promise.resolve(null));
/** دانلود APK در پس‌زمینه (با اعلان)؛ خروج از صفحه آن را قطع نمی‌کند */
export const apkDownload = (url, tag) => plug.apkDownload({ url, tag });
export const apkStatus = () => (plug ? safe(() => plug.apkStatus(), { state: 'idle', pct: 0, tag: '', size: 0 }) : Promise.resolve({ state: 'idle', pct: 0, tag: '', size: 0 }));
export const apkInstall = () => plug.apkInstall();
/** به‌روزرسانی سبک: فقط فایل‌های وبِ تغییرکرده */
export const webCheck = () => plug.webCheck();
export const webApply = () => plug.webApply();
export const webReload = () => plug.webReload();
export const webOk = () => (plug ? safe(() => plug.webOk(), null) : null);
/** شنونده‌ی پیشرفت؛ شیء {remove()} برمی‌گرداند (در Capacitor 7 یک Promise است) */
const listen = (ev, fn) => {
  const h = plug?.addListener?.(ev, fn);
  return { remove: () => Promise.resolve(h).then((x) => x?.remove?.()).catch(() => {}) };
};
export const onUpdateProgress = (fn) => listen('updateProgress', (e) => fn(e.pct));
export const onUpdateState = (fn) => listen('updateState', (e) => fn(e.kind, e.pct));
export const setBars = (hex, lightIcons) => (plug ? safe(() => plug.setBars({ color: hex, light: lightIcons }), null) : null);
/** ذخیره‌ی فایل در پوشه‌ی «دانلودها» (در وب‌ویو اندروید دانلود Blob کار نمی‌کند) */
export const saveFileNative = (name, text, mime = 'application/json') => (plug ? safe(() => plug.saveFile({ name, data: text, mime }), null) : null);

export const saveMediaNative = (name, b64, mime = 'video/mp4') => (plug ? safe(() => plug.saveMedia({ name, data: b64, mime }), null) : null);

// پلاگین را داخل شیء ساده می‌پیچیم تا await روی پروکسی مشکل نسازد
export async function appPlugin() {
  const p = getPlugin('App');
  if (!p) return null;
  return {
    addListener: (ev, fn) => p.addListener?.(ev, fn),
    getLaunchUrl: () => (p.getLaunchUrl ? p.getLaunchUrl() : Promise.resolve(null)),
  };
}

/* خاموشی: تایمر خواب (توقف پخش + بستن برنامه‌ها) */
const none = { endAt: 0, active: false, pause: true, kill: true, open: true, overlay: false };
export const sleepState = () => (plug ? safe(() => plug.sleepState(), none) : Promise.resolve(none));
export const sleepStart = (o) => (plug ? safe(() => plug.sleepStart(o), null) : Promise.resolve(null));
export const sleepCancel = () => (plug ? safe(() => plug.sleepCancel(), none) : Promise.resolve(none));
export const killApps = () => (plug ? safe(() => plug.killApps(), { count: 0 }) : Promise.resolve({ count: 0 }));
export const openOverlaySettings = () => safe(() => plug.openOverlaySettings(), null);
export const openStorageSettings = () => safe(() => plug.openStorageSettings(), null);
export const openAccessibilitySettings = () => safe(() => plug.openAccessibilitySettings(), null);
export const sleepSetOpts = (o) => (plug ? safe(() => plug.sleepSetOpts(o), null) : Promise.resolve(null));
export const addSleepTile = () => (plug ? safe(() => plug.addSleepTile(), { result: 'error' }) : Promise.resolve({ result: 'unsupported' }));
