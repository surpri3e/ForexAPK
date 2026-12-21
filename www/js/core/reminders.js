/* موتور یادآور نسخه‌ی وب/PWA. در اندروید، زمان‌بندی را سیستم بومی (AlarmManager) انجام می‌دهد. */
import { state, metaGet, metaSet } from './store.js';
import { fireTimes } from './agenda.js';
import { isNative, nativeStatus, requestNativePermissions } from './native.js';
import { toast } from '../ui/layers.js';
import { fa, vibrate } from './util.js';

let timer;
const fired = new Set();

export async function permissionState() {
  if (isNative) {
    const s = await nativeStatus();
    return { mode: 'native', granted: !!s.notifications, exact: s.exactAlarms !== false, supported: true };
  }
  if (!('Notification' in window)) return { mode: 'web', granted: false, supported: false, denied: false };
  return { mode: 'web', granted: Notification.permission === 'granted', denied: Notification.permission === 'denied', supported: true };
}

export async function requestPermission() {
  if (isNative) {
    await requestNativePermissions();
    return permissionState();
  }
  if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
  return permissionState();
}

export function chime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const t = ctx.currentTime;
    [660, 880].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + i * 0.18);
      g.gain.exponentialRampToValueAtTime(0.18, t + i * 0.18 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.18 + 0.5);
      o.connect(g).connect(ctx.destination);
      o.start(t + i * 0.18);
      o.stop(t + i * 0.18 + 0.55);
    });
    setTimeout(() => ctx.close(), 1500);
  } catch {}
}

async function show(f) {
  const d = new Date(f.at);
  const hm = fa(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
  const title = `یادآور: ${f.title}`;
  const body = `ساعت ${hm}`;
  if ('Notification' in window && Notification.permission === 'granted') {
    const opts = { body, tag: f.key, lang: 'fa', dir: 'rtl', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { noteId: f.noteId } };
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) await reg.showNotification(title, opts);
      else new Notification(title, opts);
    } catch {}
  }
  if (document.visibilityState === 'visible') {
    toast(title, { kind: 'bell', ms: 7000 });
    chime();
  }
  vibrate([120, 60, 120]);
}

async function tick() {
  const now = Date.now();
  let last = await metaGet('lastTick', now);
  last = Math.max(last, now - 24 * 3600e3);
  const due = fireTimes(state.notes, last, 2).filter((f) => f.at <= now && !fired.has(f.key + f.at));
  if (due.length > 3) {
    toast(`${fa(due.length)} یادآور در غیاب شما زمانش رسیده بود`, { kind: 'bell', ms: 6000 });
    due.forEach((f) => fired.add(f.key + f.at));
  } else for (const f of due) (fired.add(f.key + f.at), await show(f));
  await metaSet('lastTick', now);
}

export function startWebReminders() {
  if (isNative) return;
  clearInterval(timer);
  tick();
  timer = setInterval(tick, 15000);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && tick());
}
