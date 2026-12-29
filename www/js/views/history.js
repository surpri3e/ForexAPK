/* تاریخچه: هر کاری که انجام یا حذف کرده‌اید، با روز و ساعت */
import { icon } from '../ui/icons.js';
import { emptyState } from '../ui/components.js';
import { confirmDialog, toast } from '../ui/layers.js';
import { esc, fa } from '../core/util.js';
import { relDate, todayISO, dateToISO, addDays } from '../core/jalali.js';
import { state, clearLog } from '../core/store.js';
import { REPEATS } from '../core/agenda.js';

let filter = 'all'; // all | done | del

const timeOf = (t) => {
  const d = new Date(t);
  return fa(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
};

export const historyView = {
  render() {
    const log = state.log || [];
    const today = todayISO();
    const weekFrom = addDays(today, -6);
    const dayOf = (e) => dateToISO(new Date(e.t));
    const doneAll = log.filter((e) => e.k === 'done');
    const delAll = log.filter((e) => e.k === 'del');
    const doneToday = doneAll.filter((e) => dayOf(e) === today).length;
    const doneWeek = doneAll.filter((e) => dayOf(e) >= weekFrom).length;
    const list = (filter === 'all' ? log : log.filter((e) => e.k === filter)).slice().sort((a, b) => b.t - a.t);

    const groups = [];
    for (const e of list) {
      const d = dayOf(e);
      const g = groups[groups.length - 1];
      if (g && g.d === d) g.items.push(e);
      else groups.push({ d, items: [e] });
    }

    const row = (e) => `<li class="hrow ${e.k}">
      <span class="h-ic">${icon(e.k === 'done' ? 'check' : 'trash')}</span>
      <div class="h-main"><b>${esc(e.title || 'بدون عنوان')}</b>
        <span>${e.k === 'done' ? 'انجام شد' : 'حذف شد'}${e.date && e.k === 'done' ? `<i>·</i>برای ${esc(relDate(e.date))}` : ''}${e.rep && e.rep !== 'none' ? `<i>·</i><em class="h-rep">${icon('repeat')}${REPEATS[e.rep] || ''}</em>` : ''}</span></div>
      <time>${timeOf(e.t)}</time></li>`;

    return `<section class="histv view-in">
      <header class="topbar"><a class="icon-btn" href="#/settings" aria-label="بازگشت">${icon('arrowR')}</a><h1 class="page-title">تاریخچه</h1>${log.length ? `<button class="icon-btn" data-hist="clear" aria-label="پاک کردن تاریخچه">${icon('trash')}</button>` : '<span class="icon-btn ghost-i"></span>'}</header>
      <div class="kpis">
        <div class="glass kpi"><span class="k-ic">${icon('check')}</span><b>${fa(doneToday)}</b><small>انجام‌شده‌ی امروز</small></div>
        <div class="glass kpi"><span class="k-ic gd">${icon('flame')}</span><b>${fa(doneWeek)}</b><small>این هفته</small></div>
        <div class="glass kpi"><span class="k-ic fl">${icon('trash')}</span><b>${fa(delAll.length)}</b><small>حذف‌شده</small></div>
      </div>
      <div class="tabs">${[['all', `همه (${fa(log.length)})`], ['done', `انجام‌شده (${fa(doneAll.length)})`], ['del', `حذف‌شده (${fa(delAll.length)})`]]
        .map(([v, n]) => `<button class="${filter === v ? 'on' : ''}" data-hist="f" data-v="${v}">${n}</button>`).join('')}</div>
      ${groups.length
        ? groups.map((g) => `<h3 class="s-sec h-day">${esc(relDate(g.d))}<small>${fa(g.items.length)} مورد</small></h3><ul class="hlist glass">${g.items.map(row).join('')}</ul>`).join('')
        : emptyState({ ic: 'check', img: 'stacked_books', title: 'هنوز چیزی ثبت نشده', text: 'هر کاری را که تیک بزنید یا حذف کنید، اینجا می‌ماند.' })}
      <p class="hint-top">تاریخچه همراه پشتیبان ذخیره می‌شود و حداکثر ۱٬۵۰۰ مورد آخر نگه داشته می‌شود.</p>
    </section>`;
  },

  mount(el, rerender) {
    const h = async (e) => {
      const b = e.target.closest('[data-hist]');
      if (!b) return;
      if (b.dataset.hist === 'f') {
        filter = b.dataset.v;
        rerender();
      } else if (b.dataset.hist === 'clear') {
        if (await confirmDialog({ title: 'پاک کردن تاریخچه؟', text: 'فقط فهرست تاریخچه پاک می‌شود؛ کارها و یادداشت‌ها دست‌نخورده می‌مانند.', ok: 'پاک کن', danger: true })) {
          await clearLog();
          toast('تاریخچه پاک شد');
          rerender();
        }
      }
    };
    el.addEventListener('click', h);
    return () => el.removeEventListener('click', h);
  },
};
