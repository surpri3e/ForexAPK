/* ابزارهای کوچک و مشترک */

const F = '۰۱۲۳۴۵۶۷۸۹';
/** اعداد لاتین → فارسی */
export const fa = (v) => String(v ?? '').replace(/\d/g, (d) => F[d]);
/** اعداد فارسی و عربی → لاتین */
export const unfa = (s) =>
  String(s ?? '')
    .replace(/[۰-۹]/g, (d) => F.indexOf(d))
    .replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 1632);
export const faTime = (t) => (t ? fa(t) : '');
export const faPct = (n) => `${fa(Math.round(n))}٪`;

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function debounce(fn, ms = 300) {
  let t;
  const d = (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
  d.flush = (...a) => {
    clearTimeout(t);
    fn(...a);
  };
  d.cancel = () => clearTimeout(t);
  return d;
}

export function hexA(hex, a = 1) {
  const h = (hex || '#2f7df6').replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** یکسان‌سازی متن فارسی برای جست‌وجو */
export function normFa(s) {
  return String(s ?? '')
    .toLowerCase()
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u064B-\u065F\u0670\u200c\u200d]/g, '')
    .replace(/ۀ|ة/g, 'ه')
    .replace(/[أإآ]/g, 'ا')
    .replace(/[۰-۹]/g, (d) => F.indexOf(d))
    .replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 1632);
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function timeToMin(t) {
  if (!t) return null;
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}
export const minToTime = (m) => {
  m = ((m % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

export const nowHM = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export function downloadBlob(name, text, type = 'application/json') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 1500);
}

export function vibrate(p = 12) {
  try {
    navigator.vibrate?.(p);
  } catch {}
}
