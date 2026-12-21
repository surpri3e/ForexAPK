// کپی فونت وزیرمتن از پکیج npm به www/fonts
import { copyFileSync, mkdirSync, existsSync } from 'node:fs';
const src = 'node_modules/vazirmatn/fonts/webfonts';
const dst = 'www/fonts';
mkdirSync(dst, { recursive: true });
for (const w of ['Light', 'Regular', 'Medium', 'SemiBold', 'Bold', 'ExtraBold']) {
  const f = `Vazirmatn-${w}.woff2`;
  if (!existsSync(`${src}/${f}`)) {
    console.error('فونت پیدا نشد:', f, '— ابتدا npm install را اجرا کنید.');
    process.exit(1);
  }
  copyFileSync(`${src}/${f}`, `${dst}/${f}`);
}
console.log('فونت وزیرمتن آماده شد.');
