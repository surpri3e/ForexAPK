// فهرست فایل‌های پیش‌ذخیره‌ی Service Worker را از روی پوشه‌ی www می‌سازد
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';

const root = new URL('../www/', import.meta.url).pathname;
const skip = new Set(['sw.js', 'sabnevis/fonts/AppleEmoji.ttf']); // فونت ایموجی سنگین است؛ در صورت نیاز از شبکه/بسته می‌آید
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const files = walk(root).map((f) => './' + relative(root, f).replaceAll('\\', '/')).filter((f) => !skip.has(f.slice(2))).sort();
const list = ['./', ...files];
const swPath = join(root, 'sw.js');
let sw = readFileSync(swPath, 'utf8');
sw = sw.replace(/\/\/ PRECACHE-START[\s\S]*?\/\/ PRECACHE-END/, `// PRECACHE-START\nconst PRECACHE = ${JSON.stringify(list, null, 2)};\n// PRECACHE-END`);
// نسخه از روی محتوای فایل‌ها ساخته می‌شود (نه ساعت)، تا هر بار اجرا خروجی یکسان بدهد
const hh = createHash('sha1');
for (const f of files) { hh.update(f); hh.update(readFileSync(join(root, f))); }
const stamp = hh.digest('hex').slice(0, 8);
sw = sw.replace(/const VERSION = '[^']*';/, `const VERSION = 'dft-${stamp}';`);
writeFileSync(swPath, sw);
console.log(`Service Worker: ${list.length} فایل پیش‌ذخیره شد (نسخه ${stamp})`);
