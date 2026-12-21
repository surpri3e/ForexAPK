/* مدیریت یادآورها */
import { icon } from '../ui/icons.js';
import { switchEl, emptyState } from '../ui/components.js';
import { esc, fa, faTime } from '../core/util.js';
import { relDate, localMs, addDays, todayISO } from '../core/jalali.js';
import { state, getNotebook } from '../core/store.js';
import { fireTimes, isLive, REPEATS } from '../core/agenda.js';
import { permissionState } from '../core/reminders.js';

export const remindersView = {
  async render() {
    const perm = await permissionState();
    const live = state.notes.filter(isLive);
    const times = fireTimes(live, Date.now(), 60);
    const nextOf = {};
    times.forEach((t) => !nextOf[t.noteId] && (nextOf[t.noteId] = t));
    const active = live.filter((n) => n.reminder?.on && n.date);
    const off = live.filter((n) => !n.reminder?.on && n.reminder?.time && n.date);
    const sorted = [...active].sort((a, b) => (nextOf[a.id]?.at ?? Infinity) - (nextOf[b.id]?.at ?? Infinity));

    const row = (n, on) => {
      const nx = nextOf[n.id];
      const time = n.reminder.time || n.start || '09:00';
      const when = nx
        ? `${relDate(addDays(nx.occDate, -(n.reminder.daysBefore || 0)))}، ${faTime(time)}`
        : on
        ? 'زمان این یادآور گذشته است'
        : `ساعت ${faTime(time)}`;
      const nb = getNotebook(n.notebookId);
      return `<li class="rrow ${on ? '' : 'off'}" data-note="${n.id}" style="--nc:${n.color || nb?.color || '#8b5cf6'}">
        <i class="rr-bar"></i>
        <div class="rr-main" data-act="edit">
          <b>${esc(n.title || 'بدون عنوان')}</b>
          <span>${icon('clock')}${when}${n.repeat?.type !== 'none' ? `<i>·</i>${icon('repeat')}${REPEATS[n.repeat.type]}` : ''}</span>
        </div>
        <div class="rr-acts">
          ${switchEl(on, 'data-act="rem-toggle"')}
          <button class="icon-btn sm" data-act="rem-del" aria-label="حذف یادآور">${icon('trash')}</button>
        </div>
      </li>`;
    };

    const permCard = !perm.supported
      ? `<div class="glass perm warn">${icon('alert')}<div><b>مرورگر شما از اعلان پشتیبانی نمی‌کند</b><small>یادآورها فقط داخل برنامه نمایش داده می‌شوند. برای اعلان واقعی، نسخه‌ی اندروید را نصب کنید.</small></div></div>`
      : perm.granted
      ? `<div class="glass perm ok">${icon('shield')}<div><b>اعلان‌ها فعال است</b><small>${perm.mode === 'native' ? (perm.exact ? 'یادآورها با زمان‌بندی دقیق اندروید اجرا می‌شوند.' : 'برای زمان‌بندی دقیق، دسترسی «آلارم و یادآور» را فعال کنید.') : 'در نسخه‌ی وب، اعلان فقط وقتی برنامه باز یا در پس‌زمینه است نمایش داده می‌شود. برای اعلان مطمئن، نسخه‌ی اندروید را نصب کنید.'}</small></div>${perm.mode === 'native' && !perm.exact ? '<button class="btn sm" data-act="exact-settings">تنظیم</button>' : ''}</div>`
      : `<div class="glass perm"><span class="pm-ic">${icon('bellOff')}</span><div><b>اعلان‌ها خاموش است</b><small>${perm.denied ? 'دسترسی اعلان در تنظیمات مرورگر یا دستگاه مسدود شده است.' : 'برای دریافت یادآور، اجازه‌ی اعلان را فعال کنید.'}</small></div>${perm.denied && perm.mode !== 'native' ? '' : '<button class="btn primary sm" data-act="perm">فعال‌سازی</button>'}</div>`;

    return `<section class="remv view-in">
      <header class="topbar">
        <button class="icon-btn glass-btn" data-act="menu" aria-label="منو">${icon('menu')}</button>
        <h1 class="page-title">یادآورها</h1>
        <button class="icon-btn glass-btn" data-act="new-reminder" aria-label="یادآور جدید">${icon('plus')}</button>
      </header>
      ${permCard}
      <h3 class="sec-t">${icon('bell')}فعال<em>${fa(sorted.length)}</em></h3>
      ${sorted.length ? `<ul class="rlist">${sorted.map((n) => row(n, true)).join('')}</ul>` : emptyState({ ic: 'bell', title: 'یادآور فعالی ندارید', text: 'برای هر یادداشت می‌توانید یک یادآور تنظیم کنید', action: `<button class="btn primary" data-act="new-reminder">${icon('plus')}یادآور جدید</button>` })}
      ${off.length ? `<h3 class="sec-t">${icon('bellOff')}خاموش<em>${fa(off.length)}</em></h3><ul class="rlist">${off.map((n) => row(n, false)).join('')}</ul>` : ''}
    </section>`;
  },
};
