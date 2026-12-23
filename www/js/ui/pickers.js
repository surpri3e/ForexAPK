/* انتخابگر تاریخ شمسی و ساعت (کاملاً فارسی) */
import { dayInfo } from '../core/holidays.js';
import { openLayer } from './layers.js';
import { icon } from './icons.js';
import { fa, esc } from '../core/util.js';
import { MONTHS, WD_SHORT, pad, jParts, isoFromJ, monthLenJ, todayISO, weekdayIdx, fmtDate, addDays } from '../core/jalali.js';

/** ساخت شبکه‌ی ماه شمسی؛ marks: { iso: ['#hex', ...] } */
export function monthGrid(jy, jm, { selected = '', marks = {}, bells = {}, today = todayISO(), act = 'pick-day' } = {}) {
  const len = monthLenJ(jy, jm);
  const first = isoFromJ(jy, jm, 1);
  const lead = weekdayIdx(first);
  let cells = '';
  for (let i = 0; i < lead; i++) cells += '<i class="cal-cell void"></i>';
  for (let d = 1; d <= len; d++) {
    const iso = isoFromJ(jy, jm, d);
    const wd = (lead + d - 1) % 7;
    const dots = (marks[iso] || []).slice(0, 3).map((c) => `<s style="background:${c}"></s>`).join('');
    const di = dayInfo(iso);
    cells += `<button type="button" class="cal-cell ${iso === today ? 'today' : ''} ${iso === selected ? 'sel' : ''} ${wd === 6 ? 'fri' : ''} ${di.holiday ? 'hol' : ''} ${di.events.length ? 'evt' : ''} ${marks[iso] ? 'has' : ''}" data-iso="${iso}" data-act="${act}">
      <span class="cd">${fa(d)}</span><span class="cg">${di.greg.d}</span>${bells[iso] ? `<em class="cbell">${icon('bell')}</em>` : ''}<span class="cdots">${dots}</span></button>`;
  }
  return `<div class="cal-week">${WD_SHORT.map((w, i) => `<span class="${i === 6 ? 'fri' : ''}">${w}</span>`).join('')}</div><div class="cal-grid">${cells}</div>`;
}

export function shiftMonth(jy, jm, n) {
  let m = jm - 1 + n;
  return { jy: jy + Math.floor(m / 12), jm: (((m % 12) + 12) % 12) + 1 };
}

/** انتخاب تاریخ → iso | '' (پاک کردن) | undefined (انصراف) */
export function pickDate({ value = '', title = 'انتخاب تاریخ', clearable = false, min = '' } = {}) {
  return new Promise((resolve) => {
    let result;
    const today = todayISO();
    let cur = jParts(value || today);
    let sel = value;
    const render = (layer) => {
      layer.el.querySelector('.pk-body').innerHTML = `
        <div class="pk-head">
          <button class="icon-btn" data-nav="1" aria-label="ماه بعد">${icon('chevL')}</button>
          <div class="pk-title"><b>${MONTHS[cur.jm - 1]}</b><span>${fa(cur.jy)}</span></div>
          <button class="icon-btn" data-nav="-1" aria-label="ماه قبل">${icon('chevR')}</button>
        </div>
        ${monthGrid(cur.jy, cur.jm, { selected: sel, today, act: 'pk-day' })}
        <div class="pk-sel">${sel ? esc(fmtDate(sel)) : 'تاریخی انتخاب نشده'}</div>`;
    };
    openLayer({
      kind: 'sheet',
      cls: 'picker',
      html: `<div class="grab"></div><div class="pk-top"><h3>${esc(title)}</h3></div><div class="pk-body"></div>
        <div class="pk-actions">
          <button class="btn ghost" data-q="today">امروز</button>
          <button class="btn ghost" data-q="tomorrow">فردا</button>
          ${clearable ? '<button class="btn ghost" data-q="clear">بدون تاریخ</button>' : ''}
          <button class="btn primary grow" data-q="ok">تأیید</button>
        </div>`,
      onMount: (l) => {
        render(l);
        l.el.addEventListener('click', (e) => {
          const nav = e.target.closest('[data-nav]');
          if (nav) {
            cur = { ...cur, ...shiftMonth(cur.jy, cur.jm, +nav.dataset.nav) };
            return render(l);
          }
          const day = e.target.closest('[data-act="pk-day"]');
          if (day) {
            if (min && day.dataset.iso < min) return;
            sel = day.dataset.iso;
            return render(l);
          }
          const q = e.target.closest('[data-q]')?.dataset.q;
          if (!q) return;
          if (q === 'today' || q === 'tomorrow') {
            sel = q === 'today' ? today : addDays(today, 1);
            cur = jParts(sel);
            return render(l);
          }
          if (q === 'clear') result = '';
          if (q === 'ok') result = sel || undefined;
          l.close();
        });
        let sx = 0;
        const body = l.el.querySelector('.pk-body');
        body.addEventListener('touchstart', (e) => (sx = e.touches[0].clientX), { passive: true });
        body.addEventListener('touchend', (e) => {
          const dx = e.changedTouches[0].clientX - sx;
          if (Math.abs(dx) > 60) {
            cur = { ...cur, ...shiftMonth(cur.jy, cur.jm, dx > 0 ? -1 : 1) };
            render(l);
          }
        });
      },
      onClose: () => resolve(result),
    });
  });
}

/* ---------- ساعت: دو چرخ اسکرول ---------- */
const ITEM = 46;

function wheel(name, count, value, step = 1) {
  const items = [];
  for (let i = 0; i < count; i += step) items.push(i);
  return `<div class="wheel" data-wheel="${name}"><div class="wheel-pad"></div>${items
    .map((v) => `<div class="wheel-i" data-v="${v}">${fa(pad(v))}</div>`)
    .join('')}<div class="wheel-pad"></div></div>`;
}

/** انتخاب ساعت → 'HH:MM' | '' (پاک کردن) | undefined (انصراف) */
export function pickTime({ value = '', title = 'انتخاب ساعت', clearable = false } = {}) {
  return new Promise((resolve) => {
    let result;
    const base = value || (() => { const d = new Date(); d.setMinutes(Math.ceil((d.getMinutes() + 1) / 5) * 5); return `${pad(d.getHours() % 24)}:${pad(d.getMinutes() % 60)}`; })();
    let [h, m] = base.split(':').map(Number);
    openLayer({
      kind: 'sheet',
      cls: 'picker',
      html: `<div class="grab"></div><div class="pk-top"><h3>${esc(title)}</h3></div>
        <div class="tp"><div class="tp-band"></div>
          ${wheel('m', 60, m)}<div class="tp-colon">:</div>${wheel('h', 24, h)}
        </div>
        <div class="tp-quick">${['06:00', '08:00', '12:00', '15:00', '18:00', '21:00'].map((t) => `<button class="chip" data-t="${t}">${fa(t)}</button>`).join('')}</div>
        <div class="pk-actions">
          ${clearable ? '<button class="btn ghost" data-q="clear">بدون ساعت</button>' : ''}
          <button class="btn primary grow" data-q="ok">تأیید</button>
        </div>`,
      onMount: (l) => {
        const wh = l.el.querySelector('[data-wheel="h"]');
        const wm = l.el.querySelector('[data-wheel="m"]');
        const setScroll = (w, v, smooth) => w.scrollTo({ top: v * ITEM, behavior: smooth ? 'smooth' : 'auto' });
        const mark = () => {
          [[wh, h], [wm, m]].forEach(([w, v]) => w.querySelectorAll('.wheel-i').forEach((it) => it.classList.toggle('on', +it.dataset.v === v)));
        };
        requestAnimationFrame(() => {
          setScroll(wh, h);
          setScroll(wm, m);
          mark();
        });
        const attach = (w, set) => {
          let t;
          w.addEventListener('scroll', () => {
            const v = Math.round(w.scrollTop / ITEM);
            const val = Math.max(0, Math.min(w === wh ? 23 : 59, v));
            set(val);
            mark();
            clearTimeout(t);
            t = setTimeout(() => setScroll(w, val, true), 140);
          });
          w.addEventListener('click', (e) => {
            const it = e.target.closest('.wheel-i');
            if (it) {
              set(+it.dataset.v);
              setScroll(w, +it.dataset.v, true);
              mark();
            }
          });
        };
        attach(wh, (v) => (h = v));
        attach(wm, (v) => (m = v));
        l.el.addEventListener('click', (e) => {
          const t = e.target.closest('[data-t]');
          if (t) {
            [h, m] = t.dataset.t.split(':').map(Number);
            setScroll(wh, h, true);
            setScroll(wm, m, true);
            return mark();
          }
          const q = e.target.closest('[data-q]')?.dataset.q;
          if (!q) return;
          if (q === 'clear') result = '';
          if (q === 'ok') result = `${pad(h)}:${pad(m)}`;
          l.close();
        });
      },
      onClose: () => resolve(result),
    });
  });
}
