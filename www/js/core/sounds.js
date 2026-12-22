/* صداهای سبک یادآور: فایل‌های کوتاه برنامه (در اندروید برای هر صدا یک کانال اعلان ساخته می‌شود) */
import { chime } from './reminders.js';

export const SOUNDS = [
  ['default', 'پیش‌فرض'],
  ['drop', 'قطره'],
  ['bell', 'زنگوله'],
  ['piano', 'پیانو'],
  ['star', 'ستاره'],
  ['breeze', 'نسیم'],
  ['beep', 'بیپ'],
  ['silent', 'بی‌صدا'],
];

export const soundName = (id) => (SOUNDS.find(([v]) => v === id) || SOUNDS[0])[1];

let audio = null;
export function playSound(id) {
  try {
    audio?.pause();
    audio = null;
    if (!id || id === 'silent') return;
    if (id === 'default') return chime();
    audio = new Audio(`sounds/snd_${id}.wav`);
    audio.volume = 0.9;
    audio.play().catch(() => {});
  } catch {}
}
