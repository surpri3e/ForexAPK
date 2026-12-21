/* تقویم شمسی */
import { icon } from '../ui/icons.js';
import { monthGrid, shiftMonth } from '../ui/pickers.js';
import { taskRow, emptyState } from '../ui/components.js';
import { fa } from '../core/util.js';
import { MONTHS, jParts, isoFromJ, monthLenJ, todayISO, fmtDate, relDate } from '../core/jalali.js';
import { state } from '../core/store.js';
import { agendaRange, agendaOn, dayStats } from '../core/agenda.js';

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
      const c = o.note.color || state.notebooks.find((n) => n.id === o.note.notebookId)?.color || '#8b5cf6';
      (marks[o.date] = marks[o.date] || []).includes(c) || marks[o.date].push(c);
      if (o.note.reminder?.on) bells[o.date] = true;
    }
    const occs = agendaOn(state.notes, sel);
    const st = dayStats(occs);
    const monthCount = Object.keys(marks).length;
    return `<section class="calv view-in">
      <header class="topbar">
        <button class="icon-btn glass-btn" data-act="menu" aria-label="منو">${icon('menu')}</button>
        <h1 class="page-title">تقویم</h1>
        <button class="icon-btn glass-btn" data-act="cal-today" aria-label="امروز">${icon('calendar')}</button>
      </header>
      <div class="glass cal-card">
        <div class="cal-head">
          <button class="icon-btn" data-act="cal-nav" data-n="1" aria-label="ماه بعد">${icon('chevL')}</button>
          <div class="cal-title"><b>${MONTHS[jm - 1]}</b><span>${fa(jy)}</span><small>${fa(monthCount)} روز دارای برنامه</small></div>
          <button class="icon-btn" data-act="cal-nav" data-n="-1" aria-label="ماه قبل">${icon('chevR')}</button>
        </div>
        <div id="cal-grid">${monthGrid(jy, jm, { selected: sel, marks, bells, act: 'pick-day' })}</div>
        <div class="legend"><span><i class="ld"></i>روز دارای یادداشت</span><span>${icon('bell')}یادآور</span></div>
      </div>
      <section class="paper day-panel">
        <i class="ribbon"></i>
        <div class="paper-head">
          <div><h2>${esc2(relDate(sel))}</h2><small class="sub">${fmtDate(sel)}${st.total ? ` · ${fa(st.done)} از ${fa(st.total)} انجام شد` : ''}</small></div>
          <button class="btn primary sm" data-act="new-on-day" data-date="${sel}">${icon('plus')}یادداشت</button>
        </div>
        ${occs.length ? `<ul class="tlist">${occs.map((o) => taskRow(o)).join('')}</ul>` : emptyState({ ic: 'calendar', title: 'برنامه‌ای برای این روز نیست', text: 'با دکمه‌ی «یادداشت» چیزی اضافه کنید' })}
      </section>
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
