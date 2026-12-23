// پس از `npx cap add android` اجرا می‌شود (چندبار اجرا هم بی‌خطر است).
// کارها: کپی کدهای Kotlin و منابع، فعال‌سازی Kotlin، امضای release، نسخه، تم Splash.
import { readFileSync, writeFileSync, existsSync, cpSync, rmSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const A = 'android';
if (!existsSync(A)) { console.error('پوشه‌ی android وجود ندارد. ابتدا: npx cap add android'); process.exit(1); }
const warn = (m) => console.warn('⚠️  ' + m);
const read = (p) => readFileSync(p, 'utf8');
const MAIN = join(A, 'app/src/main');

// 1) overlay
cpSync('android-overlay/app/src/main', MAIN, { recursive: true });
// نام نمایشی برنامه در منابع تولیدشده‌ی کَپَسیتور، فقط «دفترچه» باشد.
const stringsPath = join(MAIN, 'res/values/strings.xml');
if (existsSync(stringsPath)) {
  let strings = read(stringsPath);
  for (const key of ['app_name', 'title_activity_main']) {
    const value = '<string name="' + key + '">دفترچه</string>';
    const pattern = new RegExp('<string\\s+name="' + key + '"[^>]*>[\\s\\S]*?<\\/string>');
    if (pattern.test(strings)) strings = strings.replace(pattern, value);
    else strings = strings.replace('</resources>', '    ' + value + '\\n</resources>');
  }
  writeFileSync(stringsPath, strings);
} else {
  warn('strings.xml پیدا نشد؛ نام نمایشی برنامه را بررسی کنید.');
}
const javaDir = join(MAIN, 'java/com/daftarche/notes');
for (const f of ['MainActivity.java']) rmSync(join(javaDir, f), { force: true });
// آیکن/اسپلش پیش‌فرض قالب
for (const d of readdirSync(join(MAIN, 'res'))) {
  if (d.startsWith('drawable')) {
    for (const f of readdirSync(join(MAIN, 'res', d))) if (/^splash\.png$/.test(f)) rmSync(join(MAIN, 'res', d, f), { force: true });
  }
  if (d.startsWith('mipmap') && !d.endsWith('anydpi-v26')) {
    for (const f of ['ic_launcher_foreground.png']) { /* نگه می‌داریم؛ مال ماست */ }
  }
}
// ic_launcher.xml قالب (adaptive قدیمی) را ما با نسخه‌ی خودمان جایگزین کرده‌ایم (anydpi-v26)
rmSync(join(MAIN, 'res/drawable-v24/ic_launcher_foreground.xml'), { force: true });
rmSync(join(MAIN, 'res/drawable/ic_launcher_background.xml'), { force: true });

// 2) build.gradle ریشه: Kotlin
let rootG = read(join(A, 'build.gradle'));
if (!rootG.includes('kotlin-gradle-plugin')) {
  rootG = rootG.replace(/(classpath ['"]com\.android\.tools\.build:gradle:[^'"]+['"])/, `$1\n        classpath 'org.jetbrains.kotlin:kotlin-gradle-plugin:2.0.21'`);
  if (!rootG.includes('kotlin-gradle-plugin')) warn('نتوانستم classpath کاتلین را به android/build.gradle اضافه کنم.');
  writeFileSync(join(A, 'build.gradle'), rootG);
}

// 3) app/build.gradle
const appPath = join(A, 'app/build.gradle');
let g = read(appPath);
if (!g.includes("kotlin-android")) {
  g = g.replace(/apply plugin: ['"]com\.android\.application['"]/, `apply plugin: 'com.android.application'\napply plugin: 'kotlin-android'`);
  if (!g.includes('kotlin-android')) warn('apply plugin کاتلین اضافه نشد.');
}
// jvmTarget کاتلین باید با جاوای پروژه یکی باشد. capacitor.build.gradle (قالب کاپاسیتور) جاوا را تعیین می‌کند.
let jv = '21';
const cbg = join(A, 'app/capacitor.build.gradle');
if (existsSync(cbg)) jv = (read(cbg).match(/sourceCompatibility JavaVersion\.VERSION_(\d+)/) || [])[1] || jv;
g = g.replace(/kotlinOptions\s*\{[^}]*\}/g, '');
g = g.replace(/android \{/, `android {\n    kotlinOptions { jvmTarget = '${jv}' }`);
// نسخه
g = g.replace(/versionCode\s+\d+/, `versionCode Integer.parseInt(System.getenv('DAFTARCHE_VERSION_CODE') ?: '1')`);
g = g.replace(/versionName\s+"[^"]*"/, `versionName System.getenv('DAFTARCHE_VERSION_NAME') ?: '1.0.0'`);
// امضا
if (!g.includes('DAFTARCHE_KEYSTORE')) {
  const signing = `
    signingConfigs {
        release {
            def ks = System.getenv('DAFTARCHE_KEYSTORE')
            if (ks && file(ks).exists()) {
                storeFile file(ks)
                storePassword System.getenv('DAFTARCHE_KS_PASS')
                keyAlias System.getenv('DAFTARCHE_KEY_ALIAS')
                keyPassword System.getenv('DAFTARCHE_KEY_PASS')
            }
        }
    }
`;
  g = g.replace(/\n\s*buildTypes \{/, `${signing}\n    buildTypes {`);
  g = g.replace(/buildTypes \{\s*release \{/, `buildTypes {\n        release {\n            signingConfig System.getenv('DAFTARCHE_KEYSTORE') ? signingConfigs.release : signingConfigs.debug`);
  if (!g.includes('signingConfigs.release')) warn('بلاک امضا اعمال نشد؛ build.gradle را دستی بررسی کنید.');
}
if (!/core-splashscreen/.test(g)) g = g.replace(/dependencies \{/, `dependencies {\n    implementation "androidx.core:core-splashscreen:1.0.1"\n    implementation "androidx.core:core-ktx:1.15.0"`);
if (!/minSdkVersion/.test(g)) warn('minSdk پیدا نشد');
writeFileSync(appPath, g);

// 4) تم Splash
const stylesPath = join(MAIN, 'res/values/styles.xml');
if (existsSync(stylesPath)) {
  let s = read(stylesPath);
  if (!s.includes('windowSplashScreenBackground')) {
    s = s.replace(/(<style name="AppTheme\.NoActionBarLaunch"[^>]*>)[\s\S]*?(<\/style>)/,
      `<style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="windowSplashScreenBackground">#070B1B</item>
        <item name="windowSplashScreenAnimatedIcon">@mipmap/ic_launcher_foreground</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
        <item name="android:windowBackground">@drawable/splash</item>
    </style>`);
    if (!s.includes('windowSplashScreenBackground')) warn('styles.xml تغییر نکرد.');
    writeFileSync(stylesPath, s);
  }
}
// رنگ نوار وضعیت/ناوبری و پس‌زمینه
const colorsPath = join(MAIN, 'res/values/styles.xml');
console.log('✅ اندروید آماده شد (jvmTarget=' + jv + ')');
