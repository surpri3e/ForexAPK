/* به‌روزرسانی داخل برنامه: آخرین نسخه را از GitHub Releases می‌خواند */
import { appVersion } from './native.js';

export const REPO = 'surpri3e/forexapk';

/** {current, latest, hasNew, url, name, notes} یا null اگر بررسی نشد */
export async function checkUpdate() {
  const v = await appVersion();
  const current = v?.code || 0;
  const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
  if (!r.ok) throw new Error('http ' + r.status);
  const j = await r.json();
  const latest = parseInt(String(j.tag_name || '').split('.').pop(), 10) || 0;
  const apk = (j.assets || []).find((a) => /\.apk$/i.test(a.name));
  return { current, name: v?.name || '', latest, hasNew: !!apk && latest > current, url: apk?.browser_download_url || '', notes: (j.body || '').trim(), tag: j.tag_name };
}
