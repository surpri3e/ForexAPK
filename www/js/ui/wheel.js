/* نوار پایین چرخشی: آیتم‌ها روی یک چرخ افقی‌اند؛ چرخاندن یا لمس، آیتمِ وسط را انتخاب و صفحه را باز می‌کند. */
let track = null, raf = 0, settle = 0, lockUntil = 0, cur = '';

const items = () => [...track.querySelectorAll('.dk')];
const center = () => { const r = track.getBoundingClientRect(); return r.left + r.width / 2; };

function paint() {
  raf = 0;
  const c = center();
  let best = null, bd = 1e9;
  for (const el of items()) {
    const r = el.getBoundingClientRect();
    if (!r.width) return null;
    const dx = (r.left + r.width / 2 - c) / r.width;
    const d = Math.min(1.8, Math.abs(dx));
    el.style.setProperty('--d', d.toFixed(3));
    el.style.setProperty('--s', dx < 0 ? -1 : 1);
    if (d < bd) { bd = d; best = el; }
  }
  items().forEach((el) => el.classList.toggle('mid', el === best));
  return best;
}

function centerOn(el, smooth) {
  const r = el.getBoundingClientRect();
  const dx = r.left + r.width / 2 - center();
  lockUntil = Date.now() + (smooth ? 700 : 250);
  track.scrollBy({ left: dx, behavior: smooth ? 'smooth' : 'instant' });
}

export function mountWheel(root, onPick) {
  track = root.querySelector('.wh-track');
  if (!track) return;
  track.addEventListener('scroll', () => {
    if (!raf) raf = requestAnimationFrame(paint);
    clearTimeout(settle);
    settle = setTimeout(() => {
      if (Date.now() < lockUntil) return;
      const mid = paint();
      if (!mid) return;
      centerOn(mid, true);
      const tab = mid.dataset.tab;
      if (tab && tab !== cur) onPick(tab);
    }, 160);
  }, { passive: true });
  track.addEventListener('click', (e) => {
    const a = e.target.closest('.dk');
    if (a) centerOn(a, true);
  });
  requestAnimationFrame(() => { paint(); });
}

/** هنگام تغییر مسیر: چرخ را روی برگه‌ی فعال می‌گذارد */
export function syncWheel(tab) {
  if (!track) return;
  cur = tab || '';
  const el = track.querySelector(`.dk[data-tab="${tab}"]`);
  if (el) requestAnimationFrame(() => { centerOn(el, false); paint(); });
  else paint();
}
