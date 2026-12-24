// هش کدهای «بومی» برنامه (Kotlin، منابع اندروید، تنظیمات کاپاسیتور، وابستگی‌ها).
// اگر این هش بین دو نسخه تغییر نکند، به‌روزرسانی فقط فایل‌های وب را عوض می‌کند (سبک)؛
// اگر تغییر کند، نصب کامل APK لازم است.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

const SKIP = new Set(['android-overlay/app/src/main/res/values/native_hash.xml']);

function walk(dir, out = []) {
  for (const n of readdirSync(dir).sort()) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

export function nativeHash() {
  const h = createHash('sha1');
  const files = existsSync('android-overlay') ? walk('android-overlay') : [];
  for (const f of ['capacitor.config.json', 'capacitor.config.ts', 'scripts/patch-android.mjs']) if (existsSync(f)) files.push(f);
  for (const f of files) {
    const rel = relative('.', f).split('\\').join('/');
    if (SKIP.has(rel)) continue;
    h.update(rel + '\0');
    h.update(readFileSync(f));
    h.update('\0');
  }
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  h.update(JSON.stringify(pkg.dependencies || {}));
  return h.digest('hex').slice(0, 16);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(nativeHash());
