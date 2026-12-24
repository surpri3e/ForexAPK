// مانیفست به‌روزرسانی سبک: فهرست فایل‌های www با هش SHA-1 و اندازه.
// استفاده: node scripts/make-web-manifest.mjs <build> <commit-sha> <خروجی.json>
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { nativeHash } from './native-hash.mjs';

const [build, sha, outFile] = process.argv.slice(2);
const files = {};
(function walk(d) {
  for (const n of readdirSync(d).sort()) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p);
    else if (n !== '.DS_Store') {
      const b = readFileSync(p);
      files[relative('www', p).split('\\').join('/')] = [createHash('sha1').update(b).digest('hex'), b.length];
    }
  }
})('www');

const rawOk = process.env.RAW_OK !== 'false';
writeFileSync(outFile, JSON.stringify({ build: Number(build), sha, native: nativeHash(), rawOk, files }));
console.log(`مانیفست: ${Object.keys(files).length} فایل، build=${build}، native=${nativeHash()}، rawOk=${rawOk}`);
