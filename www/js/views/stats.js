/* آمار هفتگی، ماهانه و کلی */
import { icon } from '../ui/icons.js';
import { ring } from '../ui/components.js';
import { fa, faPct, esc } from '../core/util.js';
import { todayISO, addDays, jParts, isoFromJ, monthLenJ, MONTHS, WD_SHORT, weekdayIdx, diffDays } from '../core/jalali.js';
import { state, getNotebook } from '../core/store.js';
import { agendaRange, isDone, dayStats, PRIORITIES, isLive } from '../core/agenda.js';

export const statsState = { tab: 'week' };
const TABS = [['week', 'هفته جاری'], ['month', 'ماه جاری'], ['all', 'کل']];

function rangeFor(tab, today) {
  if (tab === 'week') {
    const start = addDays(today, -weekdayIdx(today));
    return { from: start, to: addDays(start, 6), unit: 'day' };
  }
  if (tab === 'month') {
    const j = jParts(today);
    return { from: isoFromJ(j.jy, j.jm, 1), to: isoFromJ(j.jy, j.jm, monthLenJ(j.jy, j.jm)), unit: 'day' };
  }
  const dates = state.notes.filter((n) => isLive(n) && n.date).map((n) => n.date).sort();
  const first = dates[0] && diffDays(today, dates[0]) < 800 ? dates[0] : addDays(today, -180);
  return { from: first < today ? first : today, to: today, unit: 'month' };
}

export function computeStats(tab = 'week') {
  const today = todayISO();
  const { from, to, unit } = rangeFor(tab, today);
  const upto = to > today ? today : to;
  const occs = agendaRange(state.notes, from, upto);
  const all = dayStats(occs);
  const byDay = {};
  occs.forEach((o) => (byDay[o.date] = (byDay[o.date] || []).concat(o)));

  let series = [];
  if (unit === 'day') {
    for (let d = from; d <= to; d = addDays(d, 1)) {
      const s = dayStats(byDay[d] || []);
      series.push({ iso: d, label: tab === 'week' ? WD_SHORT[weekdayIdx(d)] : fa(jParts(d).jd), ...s, future: d > today });
    }
  } else {
    const groups = {};
    occs.forEach((o) => {
      const j = jParts(o.date);
      const k = `${j.jy}-${String(j.jm).padStart(2, '0')}`;
      (groups[k] = groups[k] || []).push(o);
    });
    series = Object.keys(groups).sort().slice(-8).map((k) => {
      const [jy, jm] = k.split('-').map(Number);
      return { iso: k, label: MONTHS[jm - 1], ...dayStats(groups[k]) };
    });
  }

  const prio = Object.keys(PRIORITIES).map((p) => ({ p, ...dayStats(occs.filter((o) => (o.note.priority || 'normal') === p)) }));
  const nbs = state.notebooks.map((nb) => ({ nb, ...dayStats(occs.filter((o) => o.note.notebookId === nb.id)) })).filter((x) => x.total);

  // رکورد پیاپی: روزهایی که همه‌ی کارها انجام شده
  const recent = agendaRange(state.notes, addDays(today, -400), today);
  const rd = {};
  recent.forEach((o) => (rd[o.date] = (rd[o.date] || []).concat(o)));
  let streak = 0;
  for (let d = today; ; d = addDays(d, -1)) {
    const occ = rd[d] || [];
    const s = dayStats(occ);
    if (!s.total) {
      if (d === today) continue;
      break;
    }
    if (s.done === s.total) streak++;
    else if (d === today) continue;
    else break;
    if (streak > 400) break;
  }
  const bestDay = series.filter((s) => s.total).sort((a, b) => b.pct - a.pct || b.total - a.total)[0];
  const log = state.settings.focusLog || {};
  const focusMin = Object.entries(log).filter(([d]) => d >= from && d <= to).reduce((s, [, v]) => s + v, 0);
  return { all, series, prio, nbs, streak, bestDay, focusMin, from, to, tab };
}

function message(s) {
  if (!s.all.total) return 'هنوز داده‌ای برای نمایش نیست؛ چند کار اضافه کنید';
  if (s.all.pct >= 90) return 'عالیه! عملکردتان درخشان است';
  if (s.all.pct >= 70) return 'خیلی خوب پیش می‌روید؛ ادامه بدهید';
  if (s.all.pct >= 40) return 'در مسیر درستید؛ کمی دیگر تلاش کنید';
  return 'شروعی ساده کافی است؛ امروز یک کار را تمام کنید';
}

function chart(s) {
  const W = 320, H = 150, pad = 18, n = s.series.length;
  if (!n) return '';
  const bw = Math.min(26, (W - pad * 2) / n - 6);
  const step = (W - pad * 2) / n;
  const bars = s.series
    .map((x, i) => {
      const cx = W - pad - step * (i + 0.5); // راست به چپ
      const h = x.total ? Math.max(5, (x.pct / 100) * (H - 40)) : 3;
      const y = H - 22 - h;
      const lab = n > 12 ? (i % 3 === 0 ? x.label : '') : x.label;
      return `<g class="bar ${x.future ? 'fut' : ''} ${x.total && x.pct === 100 ? 'full' : ''}" style="--i:${i}">
        <rect x="${cx - bw / 2}" y="${H - 22 - (H - 40)}" width="${bw}" height="${H - 40}" rx="${bw / 2}" class="bar-bg"/>
        <rect x="${cx - bw / 2}" y="${y}" width="${bw}" height="${h}" rx="${bw / 2}" class="bar-fg"/>
        <text x="${cx}" y="${H - 6}" text-anchor="middle">${lab}</text></g>`;
    })
    .join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="نمودار درصد انجام کارها"><defs><linearGradient id="bg1" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#6d28d9"/><stop offset="1" stop-color="#c084fc"/></linearGradient></defs>${bars}</svg>`;
}

export const statsView = {
  render() {
    const s = computeStats(statsState.tab);
    const pbar = (label, x, color) =>
      `<div class="pb"><div class="pb-t"><span>${label}</span><b>${x.total ? `${fa(x.done)} از ${fa(x.total)}` : '—'}</b></div><div class="pb-bar"><i style="width:${x.pct}%;--c:${color}"></i></div></div>`;
    const pc = { urgent: '#f43f5e', important: '#f59e0b', normal: '#8b5cf6' };
    return `<section class="statv view-in">
      <header class="topbar">
        <button class="icon-btn glass-btn" data-act="menu" aria-label="منو">${icon('menu')}</button>
        <h1 class="page-title">آمار و گزارش‌ها</h1>
        <span class="icon-btn ghost-i">${icon('chart')}</span>
      </header>
      <div class="tabs">${TABS.map(([v, l]) => `<button class="${statsState.tab === v ? 'on' : ''}" data-act="stat-tab" data-v="${v}">${l}</button>`).join('')}</div>
      <div class="glass stat-hero">
        ${ring({ pct: s.all.pct, size: 132, stroke: 12 })}
        <ul class="counts">
          <li><i class="dot ok"></i><b>${fa(s.all.done)}</b><span>انجام شده</span></li>
          <li><i class="dot left"></i><b>${fa(s.all.left)}</b><span>باقی‌مانده</span></li>
          <li><i class="dot gold"></i><b>${fa(s.all.total)}</b><span>کل کارها</span></li>
        </ul>
      </div>
      <div class="kpis">
        <div class="glass kpi"><span class="k-ic fl">${icon('flame')}</span><b>${fa(s.streak)}</b><small>روز پیاپی موفق</small></div>
        <div class="glass kpi"><span class="k-ic">${icon('focus')}</span><b>${fa(s.focusMin)}</b><small>دقیقه تمرکز</small></div>
        <div class="glass kpi"><span class="k-ic gd">${icon('star')}</span><b>${s.bestDay ? faPct(s.bestDay.pct) : '—'}</b><small>بهترین ${statsState.tab === 'all' ? 'ماه' : 'روز'}</small></div>
      </div>
      <div class="glass chart-card"><h3>روند انجام کارها</h3>${chart(s)}</div>
      <div class="glass"><h3>بر اساس اولویت</h3>${s.prio.map((x) => pbar(PRIORITIES[x.p].label, x, pc[x.p])).join('')}</div>
      ${s.nbs.length ? `<div class="glass"><h3>بر اساس دفترچه</h3>${s.nbs.map((x) => pbar(esc(x.nb.name), x, x.nb.color)).join('')}</div>` : ''}
      <div class="cheer">${icon('crown')}<span>${message(s)}</span></div>
    </section>`;
  },
};
