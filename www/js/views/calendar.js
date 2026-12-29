/* تقویم شمسی */
import { deco } from '../ui/art.js';
import { icon } from '../ui/icons.js';
import { monthGrid, shiftMonth } from '../ui/pickers.js';
import { taskRow, emptyState } from '../ui/components.js';
import { fa } from '../core/util.js';
import { MONTHS, jParts, isoFromJ, monthLenJ, todayISO, fmtDate, relDate, addDays } from '../core/jalali.js';
import { state } from '../core/store.js';
import { dayInfo, gregText, gregMonthRange } from '../core/holidays.js';
import { WEEKDAYS, weekdayIdx } from '../core/jalali.js';
import { agendaRange, agendaOn, dayStats } from '../core/agenda.js';
import { prayerCity, prayerDay, hm } from '../core/prayer.js';

const PR = [[0, 'اذان صبح'], [1, 'طلوع'], [2, 'اذان ظهر'], [4, 'اذان مغرب'], [6, 'نیمه‌شب']];
function dayPrayer(iso) {
  const c = prayerCity();
  if (!c) return '';
  const t = prayerDay(iso, c.lat, c.lon);
  return `<div class="day-pray">${PR.map(([i, n]) => `<div><small>${n}</small><b>${fa(hm(t[i]))}</b></div>`).join('')}</div><p class="pray-city">اوقات شرعی به افق ${esc2(c.name)}</p>`;
}

function dayBlock(iso) {
  const di = dayInfo(iso);
  const j = jParts(iso);
  const chips = [...di.holidays.map((h) => `<span class="dchip hol">${esc2(h)}</span>`), ...di.events.map((h) => `<span class="dchip">${esc2(h)}</span>`)];
  if (di.fri && !di.holidays.length) chips.unshift('<span class="dchip hol">جمعه · تعطیل</span>');
  else if (di.fri) chips.unshift('<span class="dchip hol">جمعه</span>');
  if (!chips.length) chips.push('<span class="dchip">روز عادی</span>');
  return `<div class="day-dates"><div><small>شمسی</small>${fa(j.jd)} ${MONTHS[j.jm - 1]} ${fa(j.jy)}</div><div><small>میلادی</small>${gregText(iso)}</div><div><small>قمری</small>${fa(di.hijriText || '—')}</div></div>${dayPrayer(iso)}<div class="day-chips">${chips.join('')}</div>`;
}

/** فهرست مناسبت‌های یک ماه (شمسی، میلادی، قمری) */
function monthEvents(from, to) {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const di = dayInfo(d);
    const items = [...di.holidays.map((t) => ({ t, hol: true })), ...di.events.map((t) => ({ t, hol: false }))];
    if (items.length) out.push({ d, j: jParts(d), items });
  }
  return out;
}

export const calState = { jy: 0, jm: 0, sel: '' };

function init() {
  if (!calState.jy) {
    const t = jParts(todayISO());
    Object.assign(calState, { jy: t.jy, jm: t.jm, sel: todayISO() });
  }
}

export function calNav(n) {
  init();
  Object.assign(calState, shiftMonth(calState.jy, calState.jm, n));
}
export function calToday() {
  const t = jParts(todayISO());
  Object.assign(calState, { jy: t.jy, jm: t.jm, sel: todayISO() });
}

export const calendar = {
  render() {
    init();
    const { jy, jm, sel } = calState;
    const from = isoFromJ(jy, jm, 1);
    const to = isoFromJ(jy, jm, monthLenJ(jy, jm));
    const marks = {};
    const bells = {};
    for (const o of agendaRange(state.notes, from, to)) {
      const c = o.note.color || state.notebooks.find((n) => n.id === o.note.notebookId)?.color || '#2f7df6';
      (marks[o.date] = marks[o.date] || []).includes(c) || marks[o.date].push(c);
      if (o.note.reminder?.on) bells[o.date] = true;
    }
    const occs = agendaOn(state.notes, sel);
    const st = dayStats(occs);
    const monthCount = Object.keys(marks).length;
    return `<section class="calv view-in">
      <header class="topbar">
        ${deco('desk_lamp', 'deco-top')}
        <h1 class="page-title">تقویم</h1>
        <button class="icon-btn" data-act="cal-today" aria-label="امروز">${icon('calendar')}</button>
        <button class="icon-btn" data-act="menu" aria-label="منو">${icon('menu')}</button>
      </header>
      <div class="glass cal-card">
        <div class="cal-head">
          <button class="icon-btn" data-act="cal-nav" data-n="1" aria-label="ماه بعد">${icon('chevL')}</button>
          <div class="cal-title"><button class="jump" data-act="cal-jump" aria-label="پرش به ماه"><b>${MONTHS[jm - 1]} <span>${fa(jy)}</span></b></button><div class="cal-sub"><span>${gregMonthRange(from, to)}</span></div><small>${fa(monthCount)} روز دارای برنامه</small></div>
          <button class="icon-btn" data-act="cal-nav" data-n="-1" aria-label="ماه قبل">${icon('chevR')}</button>
        </div>
        <div id="cal-grid">${monthGrid(jy, jm, { selected: sel, marks, bells, act: 'pick-day' })}</div>
        <div class="legend"><span><i class="ld"></i>برنامه</span><span>${icon('bell')}یادآور</span><span style="color:#e5484d">● تعطیل</span><span>عدد کوچک = میلادی</span></div>
      </div>
      <section class="paper day-panel">
        <div class="paper-head">
          <div><h2>${esc2(relDate(sel))}</h2>${st.total ? `<small class="sub">${fa(st.done)} از ${fa(st.total)} انجام شد</small>` : ''}</div>
        </div>
        ${dayBlock(sel)}
        ${occs.length ? `<ul class="tlist">${occs.map((o) => taskRow(o)).join('')}</ul>` : emptyState({ ic: 'calendar', img: 'desk_lamp', title: 'برنامه‌ای برای این روز نیست', text: 'با دکمه‌ی + چیزی اضافه کنید' })}
      </section>
      ${(() => {
        const ev = monthEvents(from, to);
        if (!ev.length) return '';
        return `<section class="glass mev"><h3>مناسبت‌های ${MONTHS[jm - 1]}</h3>${ev
          .map((e) => `<button class="mev-row ${e.d === sel ? 'on' : ''}" data-act="pick-day" data-iso="${e.d}"><b>${fa(e.j.jd)}</b><span>${e.items.map((i) => `<i class="${i.hol ? 'hol' : ''}">${esc2(i.t)}</i>`).join('')}</span></button>`)
          .join('')}</section>`;
      })()}
    </section>`;
  },

  mount(root, rerender) {
    let sx = 0;
    const card = root.querySelector('.cal-card');
    card.addEventListener('touchstart', (e) => (sx = e.touches[0].clientX), { passive: true });
    card.addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 70) {
        calNav(dx > 0 ? -1 : 1);
        rerender();
      }
    });
  },
};

const esc2 = (s) => String(s).replace(/[<>&]/g, '');

/** پرش به ماه و سال دلخواه */
import { openLayer } from '../ui/layers.js';
export function jumpMonth() {
  init();
  return new Promise((resolve) => {
    let { jy, jm } = calState;
    openLayer({
      kind: 'sheet',
      cls: 'picker',
      html: '<div class="grab"></div><div class="pk-top"><h3>رفتن به ماه</h3></div><div class="jm-body"></div>',
      onMount: (l) => {
        const body = l.el.querySelector('.jm-body');
        const draw = () => {
          body.innerHTML = `<div class="jm-year"><button class="icon-btn" data-y="1">${icon('chevL')}</button><b>${fa(jy)}</b><button class="icon-btn" data-y="-1">${icon('chevR')}</button></div>
            <div class="jm-grid">${MONTHS.map((n, i) => `<button class="chip ${i + 1 === jm ? 'on' : ''}" data-m="${i + 1}">${n}</button>`).join('')}</div>`;
        };
        draw();
        l.el.addEventListener('click', (e) => {
          const y = e.target.closest('[data-y]');
          const m = e.target.closest('[data-m]');
          if (y) { jy += +y.dataset.y; draw(); }
          else if (m) { Object.assign(calState, { jy, jm: +m.dataset.m }); l.close(); }
        });
      },
      onClose: () => resolve(),
    });
  });
}
