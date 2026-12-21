/* لایه‌ها (برگه‌ها، پنجره‌ها، منو) + دکمه‌ی برگشت گوشی + اعلان‌های کوتاه */
import { icon } from './icons.js';
import { esc } from '../core/util.js';

const root = () => document.getElementById('layers');
const stack = [];
let sentinel = false;
let busy = Promise.resolve();
let idSeq = 0;

/**
 * kind: 'sheet' (برگه از پایین) | 'full' (تمام‌صفحه) | 'drawer' (منوی کناری) | 'dialog' (پنجره‌ی وسط)
 */
export async function openLayer({ html, kind = 'sheet', cls = '', onMount, onClose, dismissable = true }) {
  await busy;
  const el = document.createElement('div');
  const id = ++idSeq;
  el.className = `layer ${kind} ${cls}`;
  el.dataset.layer = id;
  el.innerHTML = `<div class="scrim"></div><div class="panel" role="dialog" aria-modal="true">${html}</div>`;
  root().appendChild(el);
  const layer = { id, el, kind, onClose, dismissable, closed: false };
  layer.close = (result) => closeLayer(layer, result);
  stack.push(layer);
  if (!sentinel) {
    history.pushState({ daftarcheLayer: true }, '');
    sentinel = true;
  }
  el.querySelector('.scrim').addEventListener('click', () => dismissable && layer.close());
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('open')));
  onMount?.(layer);
  document.body.classList.add('has-layer');
  return layer;
}

export function closeLayer(layer, result) {
  if (layer.closed) return;
  layer.closed = true;
  const i = stack.indexOf(layer);
  if (i >= 0) stack.splice(i, 1);
  layer.el.classList.remove('open');
  layer.el.classList.add('closing');
  setTimeout(() => layer.el.remove(), 320);
  layer.onClose?.(result);
  if (!stack.length) {
    document.body.classList.remove('has-layer');
    if (sentinel) {
      sentinel = false;
      busy = new Promise((res) => {
        const done = () => {
          removeEventListener('popstate', done);
          res();
        };
        addEventListener('popstate', done);
        setTimeout(done, 400);
        skipPops++;
        history.back();
      });
    }
  }
}

let skipPops = 0;
addEventListener('popstate', () => {
  if (skipPops > 0) {
    skipPops--;
    return;
  }
  sentinel = false; // مرورگر ورودی نگهبان را برداشته است
  const top = stack[stack.length - 1];
  if (!top) return;
  if (top.dismissable) closeLayer(top);
  if (stack.length) {
    history.pushState({ daftarcheLayer: true }, '');
    sentinel = true;
  }
});

addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const top = stack[stack.length - 1];
    if (top?.dismissable) top.close();
  }
});

export const topLayer = () => stack[stack.length - 1];
export const hasLayer = () => stack.length > 0;
export function closeAllLayers() {
  [...stack].reverse().forEach((l) => l.close());
}

/* ---------- پنجره‌های پرسش فارسی ---------- */
export function confirmDialog({ title, text = '', ok = 'تأیید', cancel = 'انصراف', danger = false }) {
  return new Promise((resolve) => {
    let result = false;
    openLayer({
      kind: 'dialog',
      html: `<div class="dlg">
        <h3>${esc(title)}</h3>
        ${text ? `<p>${esc(text)}</p>` : ''}
        <div class="dlg-actions">
          <button class="btn ghost" data-r="0">${esc(cancel)}</button>
          <button class="btn ${danger ? 'danger' : 'primary'}" data-r="1">${esc(ok)}</button>
        </div></div>`,
      onMount: (l) =>
        l.el.addEventListener('click', (e) => {
          const b = e.target.closest('[data-r]');
          if (!b) return;
          result = b.dataset.r === '1';
          l.close();
        }),
      onClose: () => resolve(result),
    });
  });
}

export function promptDialog({ title, value = '', placeholder = '', ok = 'ذخیره' }) {
  return new Promise((resolve) => {
    let result = null;
    openLayer({
      kind: 'dialog',
      html: `<form class="dlg"><h3>${esc(title)}</h3>
        <input class="field" name="v" value="${esc(value)}" placeholder="${esc(placeholder)}" autocomplete="off" maxlength="60" />
        <div class="dlg-actions"><button type="button" class="btn ghost" data-r="0">انصراف</button><button class="btn primary">${esc(ok)}</button></div></form>`,
      onMount: (l) => {
        const f = l.el.querySelector('form');
        const inp = f.querySelector('input');
        setTimeout(() => inp.focus(), 120);
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          result = inp.value.trim();
          l.close();
        });
        f.querySelector('[data-r="0"]').addEventListener('click', () => l.close());
      },
      onClose: () => resolve(result),
    });
  });
}

/* ---------- اعلان کوتاه ---------- */
export function toast(text, { kind = 'info', action, ms = 3200 } = {}) {
  let host = document.getElementById('toasts');
  if (!host) {
    host = document.createElement('div');
    host.id = 'toasts';
    document.body.appendChild(host);
  }
  const t = document.createElement('div');
  t.className = `toast ${kind}`;
  t.innerHTML = `<span class="t-ic">${icon(kind === 'error' ? 'alert' : kind === 'bell' ? 'bell' : 'check')}</span><span class="t-tx">${esc(text)}</span>${action ? `<button class="t-act">${esc(action.label)}</button>` : ''}`;
  host.appendChild(t);
  requestAnimationFrame(() => t.classList.add('in'));
  const kill = () => {
    t.classList.remove('in');
    setTimeout(() => t.remove(), 300);
  };
  t.querySelector('.t-act')?.addEventListener('click', () => {
    action.fn();
    kill();
  });
  setTimeout(kill, ms);
  while (host.children.length > 3) host.firstChild.remove();
}
