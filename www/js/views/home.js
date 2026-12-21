/* صفحه‌ی اصلی */
import { icon } from '../ui/icons.js';
import { ring, taskRow, emptyState } from '../ui/components.js';
import { esc, fa, faTime } from '../core/util.js';
import { fmtDate, todayISO, WEEKDAYS, weekdayIdx, jParts, MONTHS } from '../core/jalali.js';
import { state } from '../core/store.js';
import { agendaOn, dayStats, nextReminder, overdueNotes, isLive } from '../core/agenda.js';

const greet = (h) => (h < 5 ? 'شب‌بخیر' : h < 11 ? 'صبح‌بخیر' : h < 14 ? 'ظهر‌بخیر' : h < 18 ? 'عصر‌بخیر' : h < 21 ? 'غروب‌بخیر' : 'شب‌بخیر');
const QUOTES = ['هر کار کوچک، قدمی به سوی هدف بزرگ', 'امروز را با یک کار ساده شروع کن', 'نظم یعنی آزادی بیشتر', 'کم‌کم و پیوسته، راهی طولانی را می‌رود'];

export function clockText() {
  const d = new Date();
  return fa(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
}

function until(ms) {
  const diff = Math.max(0, ms - Date.now());
  const m = Math.round(diff / 60000);
  if (m < 1) return 'کمتر از یک دقیقه دیگر';
  if (m < 60) return `${fa(m)} دقیقه دیگر`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${fa(h)} ساعت${m % 60 ? ' و ' + fa(m % 60) + ' دقیقه' : ''} دیگر`;
  return `${fa(Math.floor(h / 24))} روز دیگر`;
}

export const home = {
  render() {
    const today = todayISO();
    const occs = agendaOn(state.notes, today);
    const st = dayStats(occs);
    const now = new Date();
    const next = nextReminder(state.notes);
    const overdue = overdueNotes(state.notes, today);
    const name = state.settings.name?.trim();
    const wd = WEEKDAYS[weekdayIdx(today)];
    const j = jParts(today);
    const quote = QUOTES[(j.jd + j.jm) % QUOTES.length];
    const nextTime = next ? new Date(next.at) : null;
    const sameDay = nextTime && nextTime.toDateString() === now.toDateString();
    const tomorrow = nextTime && new Date(now.getTime() + 864e5).toDateString() === nextTime.toDateString();

    return `<section class="home view-in">
      <header class="topbar">
        <button class="icon-btn glass-btn" data-act="menu" aria-label="منو">${icon('menu')}</button>
        <div class="top-title"><img src="icons/icon.svg" alt="" width="26" height="26"/><span>دفترچه</span></div>
        <button class="icon-btn glass-btn" data-act="search" aria-label="جست‌وجو">${icon('search')}</button>
      </header>

      <div class="hero">
        <div class="hero-text">
          <div class="eyebrow">${greet(now.getHours())}</div>
          <h1><span class="crown-i">${icon('crown')}</span>سلام${name ? '، ' + esc(name) : ' دوست من'}</h1>
          <div class="datebox"><b>${wd}</b><span>${fa(j.jd)} ${MONTHS[j.jm - 1]} ${fa(j.jy)}</span></div>
          <div class="clock" id="clock">${clockText()}</div>
        </div>
        <div class="hero-art" aria-hidden="true"><div class="orb"></div><div class="orbit"><i></i><i></i><i></i></div>${icon('quill')}</div>
      </div>

      <div class="hero-row">
        <div class="glass ring-card">
          ${ring({ pct: st.pct, size: 128, stroke: 11, sub: 'پیشرفت امروز' })}
          <ul class="counts">
            <li><i class="dot ok"></i><b>${fa(st.done)}</b><span>انجام شده</span></li>
            <li><i class="dot left"></i><b>${fa(st.left)}</b><span>باقی‌مانده</span></li>
          </ul>
        </div>
        <button class="glass next-card" data-act="${next ? 'edit-next' : 'new-reminder'}" data-note="${next?.noteId || ''}" data-date="${next?.occDate || ''}">
          <span class="nx-top">${icon('bell')}<em>یادآور بعدی</em></span>
          ${
            next
              ? `<b class="nx-title">${esc(next.title)}</b>
                 <span class="nx-time">${icon('clock')}${faTime(String(nextTime.getHours()).padStart(2, '0') + ':' + String(nextTime.getMinutes()).padStart(2, '0'))}<i>·</i>${sameDay ? 'امروز' : tomorrow ? 'فردا' : fmtDate(next.occDate, { year: false })}</span>
                 <small>${until(next.at)}</small>`
              : `<b class="nx-title dim">یادآوری ثبت نشده</b><small>برای افزودن یادآور بزنید</small>`
          }
        </button>
      </div>

      ${
        overdue.length
          ? `<div class="banner" data-act="overdue">
              <span class="bn-ic">${icon('swap')}</span>
              <div><b>${fa(overdue.length)} کار عقب‌افتاده</b><small>برای انتقال به امروز بزنید</small></div>${icon('chevL', 'dim')}
            </div>`
          : ''
      }

      <section class="paper today">
        <i class="ribbon"></i>
        <div class="paper-head">
          <h2>برنامه‌های امروز</h2>
          <button class="icon-btn sm ink" data-act="today-menu" aria-label="گزینه‌ها">${icon('more')}</button>
        </div>
        ${
          occs.length
            ? `<ul class="tlist">${occs.map((o) => taskRow(o)).join('')}</ul>`
            : emptyState({ ic: 'quill', title: 'امروز برنامه‌ای ندارید', text: quote })
        }
        <form class="inline-add" data-form="quick-today">
          <span>${icon('plus')}</span>
          <input name="t" placeholder="کار تازه… (با اینتر اضافه می‌شود)" autocomplete="off" maxlength="120" />
        </form>
        <a class="see-all" href="#/notebook/all">${icon('arrowL')}مشاهده همه یادداشت‌ها</a>
        <div class="paper-quill" aria-hidden="true">${icon('quill')}</div>
      </section>
    </section>`;
  },

  mount(root) {
    const clk = root.querySelector('#clock');
    const t = setInterval(() => {
      if (clk) clk.textContent = clockText();
    }, 10000);
    return () => clearInterval(t);
  },
};
