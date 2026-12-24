/* به‌روزرسانی داخل برنامه (اندروید).
 * دو نوع:
 *  - web: فقط فایل‌های تغییرکرده‌ی وب دانلود می‌شود (چند کیلوبایت) و بدون نصب دوباره اعمال می‌شود؛
 *  - apk: وقتی کد بومی (ویجت‌ها، مجوزها و …) عوض شده، APK کامل روی نسخه‌ی قبلی نصب می‌شود (اطلاعات حفظ می‌شود). */
import { appVersion, webCheck } from './native.js';

export const REPO = 'surpri3e/ForexAPK';

/** {kind:'none'|'web'|'apk', hasNew, tag, notes, files, bytes, apkUrl, apkSize, name} */
export async function checkUpdate() {
  const v = await appVersion();
  const r = await webCheck();
  const kind = r?.kind || 'none';
  return {
    kind,
    hasNew: kind === 'web' || kind === 'apk',
    name: v?.name || '',
    tag: r?.tag || '',
    notes: String(r?.notes || '').trim(),
    files: r?.files || 0,
    bytes: r?.bytes || 0,
    apkUrl: r?.apkUrl || '',
    apkSize: r?.apkSize || 0,
    url: r?.apkUrl || '',
  };
}

export const sizeText = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' مگابایت' : Math.max(1, Math.round(b / 1024)) + ' کیلوبایت');
