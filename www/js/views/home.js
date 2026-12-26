/* صفحه‌ی اصلی — «کارها»: ساده و تمیز، شبیه برنامه‌های یادداشت گوشی */
import { icon } from '../ui/icons.js';
import { taskRow, emptyState } from '../ui/components.js';
import { fa, esc } from '../core/util.js';
import { fmtDate, todayISO, addDays, WEEKDAYS, weekdayIdx, jParts, MONTHS } from '../core/jalali.js';
import { state } from '../core/store.js';
import { weatherChipHtml } from './sheets.js';
import { loadWeather } from '../core/weather.js';
import { agendaOn, agendaRange, dayStats, overdueNotes, isDone, isLive, isRoutine } from '../core/agenda.js';

export function clockText() {
  const d = new Date();
  return fa(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
}

export const home = {
  render() {
    const today = todayISO();
    const occs = agendaOn(state.notes, today);
    const open = occs.filter((o) => !isDone(o.note, o.date));
    const done = occs.filter((o) => isDone(o.note, o.date));
    const st = dayStats(occs);
    const overdue = overdueNotes(state.notes, today);
    const j = jParts(today);
    /* هر کار تکرارشونده فقط یک‌بار در «پیش رو» می‌آید؛ روزانه‌ها که هر روز بالای فهرست‌اند، تکرار نمی‌شوند */
    const seenRt = new Set();
    const upcoming = agendaRange(state.notes, addDays(today, 1), addDays(today, 7))
      .filter((o) => !isDone(o.note, o.date))
      .filter((o) => {
        if (!isRoutine(o.note)) return true;
        if (o.note.repeat.type === 'daily' || seenRt.has(o.note.id)) return false;
        seenRt.add(o.note.id);
        return true;
      })
      .slice(0, 12);
    const undated = state.notes
      .filter((n) => isLive(n) && !n.date && !isDone(n, ''))
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      .slice(0, 30)
      .map((n) => ({ note: n, date: '' }));

    return `<section class="home simple view-in">
      <header class="topbar">
        <button class="icon-btn glass-btn" data-act="menu" aria-label="منو">${icon('menu')}</button>
        <span></span>
        <button class="icon-btn glass-btn" data-act="search" aria-label="جست‌وجو">${icon('search')}</button>
      </header>

      <div class="s-head">
        <h1>کارها</h1>
        <div class="s-date">${WEEKDAYS[weekdayIdx(today)]}، ${fa(j.jd)} ${MONTHS[j.jm - 1]}</div>
        <div class="wx-slot">${weatherChipHtml()}</div>
        ${
          occs.length
            ? `<div class="s-prog"><span>${fa(st.done)} از ${fa(occs.length)} انجام شد</span><i><b style="width:${st.pct}%"></b></i></div>`
            : ''
        }
      </div>

      <form class="quick-add" data-form="quick-today" data-day="0" data-time="">
        <input name="t" placeholder="کار تازه بنویسید…" autocomplete="off" maxlength="120" enterkeyhint="done" />
        <button type="button" class="qa-chip" data-act="qa-day">امروز</button>
        <button type="button" class="qa-chip" data-act="qa-time">${icon('clock')}<span>ساعت</span></button>
        <button type="submit" class="qa-go" aria-label="افزودن">${icon('check')}</button>
      </form>

      ${
        overdue.length
          ? `<div class="banner" data-act="overdue">
              <span class="bn-ic">${icon('swap')}</span>
              <div><b>${fa(overdue.length)} کار عقب‌افتاده</b><small>برای انتقال به امروز بزنید</small></div>${icon('chevL', 'dim')}
            </div>`
          : ''
      }

      ${
        open.length || done.length
          ? `<ul class="tlist flat">${[...open, ...done].map((o) => taskRow(o)).join('')}</ul>`
          : emptyState({ ic: 'quill', title: 'امروز کاری ندارید', text: 'اولین کار را بالا بنویسید' })
      }

      ${
        undated.length
          ? `<h3 class="s-sec">بدون تاریخ</h3>
             <ul class="tlist flat">${undated.map((o) => taskRow(o)).join('')}</ul>`
          : ''
      }

      ${
        upcoming.length
          ? `<h3 class="s-sec">پیش رو</h3>
             <ul class="tlist flat">${upcoming.map((o) => taskRow(o, { showDate: fmtDate(o.date, { year: false }) })).join('')}</ul>`
          : ''
      }
    </section>`;
  },

  mount(el) {
    let alive = true;
    if (state.settings.weatherCity) {
      loadWeather().then(() => {
        const slot = el.querySelector('.wx-slot');
        if (alive && slot) slot.innerHTML = weatherChipHtml();
      });
    }
    return () => {
      alive = false;
    };
  },
};
