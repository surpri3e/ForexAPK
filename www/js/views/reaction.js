/* آزمایشگاه: ری‌اکشن — صفحه‌ی مستقل (reaction/index.html) داخل دفترچه؛
 * پخش ویدیو + دوربین جلو با حذف پس‌زمینه‌ی زنده (MediaPipe Selfie Segmentation) + ضبط MP4/WebM.
 * ذخیره در گالری از طریق پلاگین بومی (saveMedia) انجام می‌شود. */
import { icon } from '../ui/icons.js';
import { isNative, saveMediaNative } from '../core/native.js';
import { toast } from '../ui/layers.js';

export const reactionView = {
  render() {
    return `<section class="rxv view-in">
      <header class="topbar"><a class="icon-btn" href="#/home" aria-label="بازگشت">${icon("arrowR")}</a><h1 class="page-title">ری‌اکشن</h1><span class="icon-btn ghost-i"></span></header>
      <iframe class="rx-frame" src="reaction/index.html" allow="camera; microphone; autoplay; fullscreen" title="ری‌اکشن"></iframe>
    </section>`;
  },
  mount() {
    const onMsg = async (e) => {
      const d = e.data; if (!d || d.type !== 'rx-save' || !d.file) return;
      const reply = (m) => { try { e.source.postMessage({ type: 'rx-saved', ...m }, '*'); } catch { /* */ } };
      if (!isNative) { const a = document.createElement('a'); a.href = URL.createObjectURL(d.file); a.download = d.name; document.body.appendChild(a); a.click(); a.remove(); reply({ ok: true, path: 'پوشه‌ی دانلودها' }); return; }
      const b64 = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.readAsDataURL(d.file); });
      const r = await saveMediaNative(d.name, b64, d.file.type || 'video/mp4');
      reply({ ok: !!(r && r.path), path: r && r.path });
      toast(r && r.path ? 'ذخیره شد: ' + r.path : 'ذخیره‌ی ویدیو ممکن نشد');
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  },
};
