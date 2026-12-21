# دفترچه 📓

دفترچه‌ی یادداشت و برنامه‌ریز شخصی، کاملاً فارسی (راست‌به‌چپ)، با تقویم شمسی، چند دفترچه‌ی مستقل، یادآور، ویجت‌های اندروید و بدون حساب کاربری یا سرور. داده‌ها فقط روی گوشی (IndexedDB) ذخیره می‌شوند.

## اجرای نسخه‌ی وب
```bash
npm install
npm run font        # کپی فونت وزیرمتن
npm run precache    # ساخت فهرست کش آفلاین
npm run web         # http://localhost:8080
```
(یا `python3 -m http.server --directory www`). نسخه‌ی وب PWA است و آفلاین کار می‌کند، اما یادآورها فقط وقتی برنامه باز است هشدار می‌دهند؛ برای یادآور واقعی و ویجت از اپ اندروید استفاده کنید.

## ساخت APK (روش پیشنهادی: گیت‌هاب اکشن)
۱. کلید امضا بسازید (فقط یک‌بار): `bash scripts/make-keystore.sh` (روی کامپیوتر یا Termux/Codespaces؛ JDK لازم است).
۲. در گیت‌هاب: Settings ▸ Secrets and variables ▸ Actions، این چهار Secret را بسازید:
`ANDROID_KEYSTORE_BASE64`، `ANDROID_KS_PASS`، `ANDROID_KEY_ALIAS`، `ANDROID_KEY_PASS`.
۳. به تب Actions بروید ▸ «ساخت اپ اندروید» ▸ Run workflow. پس از چند دقیقه APK در Artifacts است.
۴. با زدن تگ (`git tag v1.0.0 && git push --tags`) APK به‌صورت Release هم منتشر می‌شود.

### ساخت محلی
```bash
npm install && npm run font && npm run precache
npx cap add android && npx cap sync android && node scripts/patch-android.mjs
export DAFTARCHE_KEYSTORE=$PWD/daftarche-release.jks DAFTARCHE_KS_PASS=... DAFTARCHE_KEY_ALIAS=daftarche DAFTARCHE_KEY_PASS=...
export DAFTARCHE_VERSION_CODE=2 DAFTARCHE_VERSION_NAME=1.0.1
cd android && ./gradlew assembleRelease
```
خروجی: `android/app/build/outputs/apk/release/`.

## آپدیت اپ
- همیشه با **همان keystore** امضا کنید و `versionCode` را زیاد کنید (در CI خودکار از شماره‌ی اجرا می‌آید). آن‌وقت APK جدید روی نسخه‌ی قبل نصب می‌شود و داده‌ها حفظ می‌مانند.
- از فایل keystore و رمزش چند نسخه‌ی پشتیبان امن نگه دارید؛ با گم‌شدنش آپدیت روی نسخه‌ی نصب‌شده ممکن نیست.
- بدون Secretها، APK با کلید debug ساخته می‌شود که برای آپدیت‌های بلندمدت مناسب نیست.

## نصب ویجت
روی صفحه‌ی اصلی گوشی لمس طولانی ▸ Widgets ▸ «دفترچه» ▸ کوچک (۲×۲)، متوسط (۴×۲) یا بزرگ (۴×۴). تیک‌زدن کارها روی ویجت مستقیماً در دفترچه اعمال می‌شود.

## یادآور و باتری
در اولین اجرا اجازه‌ی اعلان و «آلارم دقیق» را بدهید. در گوشی‌های شیائومی/سامسونگ/هواوی بهینه‌سازی باتری را برای دفترچه روی «بدون محدودیت» بگذارید تا یادآورها حتی با بسته‌بودن اپ به‌موقع برسند.

## محدودیت‌ها
- ویجت‌ها برنامه‌ی حداکثر ۴۵ روز آینده را نشان می‌دهند و از فونت سیستم استفاده می‌کنند.
- تعطیلات رسمی ایران هنوز در تقویم نیست.
- کدهای Kotlin در CI کامپایل می‌شوند؛ اگر اولین ساخت خطا داد، لاگ را بفرستید تا رفع شود.

## ساختار
`www/` برنامه‌ی وب (ES modules)، `android-overlay/` کدهای بومی (اعلان، آلارم، ویجت)، `scripts/` ابزارهای ساخت، `.github/workflows/` ساخت خودکار.
