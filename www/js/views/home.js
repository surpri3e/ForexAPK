/* صفحه‌ی اصلی — «کارها»: ساده و تمیز، شبیه برنامه‌های یادداشت گوشی */
import { icon } from '../ui/icons.js';
import { taskRow, emptyState } from '../ui/components.js';
import { fa, esc } from '../core/util.js';
import { fmtDate, todayISO, addDays, WEEKDAYS, weekdayIdx, jParts, MONTHS } from '../core/jalali.js';
import { state } from '../core/store.js';
import { weatherChipHtml } from './sheets.js';
import { dayInfo, gregText } from '../core/holidays.js';
import { nextPrayer, leftText, hm } from '../core/prayer.js';
import { loadWeather } from '../core/weather.js';
import { isMemo } from './memos.js';
import { IMG } from '../ui/art.js';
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

    const nImportant = open.filter((o) => o.note.priority === 'urgent' || o.note.priority === 'important').length;
    const recent = state.notes
      .filter((n) => isMemo(n) && !n.deleted)
      .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.updatedAt || 0) - (a.updatedAt || 0))
      .slice(0, 4);
    const di = dayInfo(today);
    const now = new Date();
    const nowM = now.getHours() * 60 + now.getMinutes();
    const toM = (t) => (t ? +t.slice(0, 2) * 60 + +t.slice(3, 5) : -1);
    const nextTask = open.find((o) => o.note.start && toM(o.note.start) >= nowM) || open[0];
    const pr = state.settings.weatherCity ? nextPrayer(now) : null;
    const occasion = di.holidays[0] || di.events[0] || '';
    const sumTitle = !occs.length ? 'برای امروز برنامه‌ای ندارید' : !open.length ? 'همه‌ی کارهای امروز انجام شد' : `${fa(open.length)} کار باقی مانده`;
    const sumSub = open.length && nextTask ? `${nextTask.note.start ? 'بعدی' : 'اولین'}: ${esc(nextTask.note.title || 'بدون عنوان')}${nextTask.note.start ? ' · ' + fa(nextTask.note.start) : ''}` : occs.length ? '' : 'با نوار پایین چیزی اضافه کنید';

    return `<section class="home simple view-in">
      <header class="h-top hero">
        <img class="hero-img" src="${IMG('desk_lamp')}" alt="" decoding="async" />
        <div class="h-acts">
          <button class="icon-btn glassy" data-act="search" aria-label="جست‌وجو">${icon('search')}</button>
          <button class="icon-btn glassy" data-act="menu" aria-label="منو">${icon('menu')}</button>
        </div>
        <div class="h-date">
          <small class="h-hi">سلام، امروز را شروع کنیم</small>
          <h1>${WEEKDAYS[weekdayIdx(today)]}، ${fa(j.jd)} ${MONTHS[j.jm - 1]}</h1>
          <p>${gregText(today)} · ${fa(di.hijriText || '')}</p>
          ${occasion ? `<p class="h-occ ${di.holidays.length ? 'hol' : ''}">${esc(occasion)}</p>` : ''}
        </div>
        <button class="hero-new" data-act="new">${icon('edit')}<span>یادداشت جدید</span></button>
      </header>

      <div class="today">
        <div class="td-main">
          <div class="td-ring" style="--p:${occs.length ? st.pct : 0}"><b>${occs.length ? `${fa(st.done)}<i>/</i>${fa(occs.length)}` : '—'}</b></div>
          <div class="td-txt"><b>${sumTitle}</b>${sumSub ? `<small>${sumSub}</small>` : ''}</div>
        </div>
        <div class="td-foot">
          ${pr ? `<button class="td-chip" data-act="prayer">${icon('moon')}<span>${pr.name} <b>${fa(hm(pr.at))}</b></span><small>${leftText(pr.left)} دیگر</small></button>` : ''}
          <div class="wx-slot">${weatherChipHtml()}</div>
        </div>
      </div>

      <div class="stats" aria-label="خلاصه‌ی امروز">
        <div class="stat st-ok"><i>${icon('check')}</i><span><b>${fa(st.done)}</b><small>کارهای انجام‌شده</small></span></div>
        <div class="stat st-wait"><i>${icon('clock')}</i><span><b>${fa(open.length)}</b><small>در انتظار</small></span></div>
        <div class="stat st-hot"><i>${icon('alert')}</i><span><b>${fa(nImportant)}</b><small>مهم و فوری</small></span></div>
        <div class="stat st-free"><i>${icon('list')}</i><span><b>${fa(undated.length)}</b><small>بدون تاریخ</small></span></div>
      </div>

      <form class="quick-add" data-form="quick-today" data-day="0" data-time="">
        <span class="qa-plus">${icon('plus')}</span>
        <input name="t" placeholder="کار تازه…" autocomplete="off" maxlength="120" enterkeyhint="done" />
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
        occs.length
          ? `${open.length ? `<h3 class="s-sec">امروز<em>${fa(open.length)}</em></h3><ul class="tlist flat">${open.map((o) => taskRow(o)).join('')}</ul>` : ''}
             ${done.length ? `<h3 class="s-sec">انجام‌شده<em>${fa(done.length)}</em></h3><ul class="tlist flat">${done.map((o) => taskRow(o)).join('')}</ul>` : ''}`
          : emptyState({ ic: 'quill', img: 'fountain_pen', title: 'امروز کاری ندارید', text: 'اولین کار را در کادر بالا بنویسید' })
      }

      ${
        recent.length
          ? `<h3 class="s-sec">یادداشت‌های اخیر<em>${fa(recent.length)}</em></h3>
             <div class="recent">${recent.map((n) => `<article class="rc-note" data-act="memo-open" data-id="${n.id}" style="--mc:${n.color || 'var(--accent)'}">${n.pinned ? `<span class="rc-pin">${icon('pin')}</span>` : ''}<b>${esc(n.title || n.body.slice(0, 40) || 'بدون عنوان')}</b><p>${esc(n.title ? n.body.slice(0, 70) : n.body.slice(40, 110))}</p></article>`).join('')}</div>`
          : ''
      }

      ${
        undated.length
          ? `<h3 class="s-sec">بدون تاریخ<em>${fa(undated.length)}</em></h3>
             <ul class="tlist flat">${undated.map((o) => taskRow(o)).join('')}</ul>`
          : ''
      }

      ${
        upcoming.length
          ? `<h3 class="s-sec">پیش رو<em>${fa(upcoming.length)}</em></h3>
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
