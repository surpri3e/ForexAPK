/* نرخ ارز: کاشی‌های قیمت ارز، طلا، ارز دیجیتال و بازار جهانی (از سرور فارکس‌وب) */
import { icon } from '../ui/icons.js';
import { fa, esc } from '../core/util.js';

const API = 'https://forexweb.onrender.com';
const KEY = 'dfr_rates_v1';
const TABS = [['fx', 'ارز و طلا'], ['cr', 'کریپتو'], ['fo', 'بازار جهانی']];

const int = (n) => Math.round(n).toLocaleString('en-US');
const toman = (n) => (Math.abs(n) >= 1e6 ? { p: int(n / 1000), u: 'هزار تومان' } : { p: int(n), u: 'تومان' });
const usd = (n) => {
  if (n >= 10) return int(n);
  if (n >= 1) return n.toFixed(2);
  const d = Math.min(10, Math.max(4, 3 - Math.floor(Math.log10(n))));
  return n.toFixed(d).replace(/0+$/, '').replace(/\.$/, '');
};
const dec = (n, d) => Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const chg = (c) => (c == null ? '' : `<i class="${c < 0 ? 'pd' : 'pu'}" dir="ltr">${c > 0 ? '+' : c < 0 ? '−' : ''}${Math.abs(c).toFixed(2)}%</i>`);

const tile = (kind, code, name, price, unit, c) => `<div class="rt-t">
  <div class="rt-th"><img class="rt-f" src="${API}/api/rates/flag/${esc(code)}?k=${kind}" alt="" width="34" height="34" loading="lazy" onerror="this.style.visibility='hidden'"/><span class="rt-tn"><b>${esc(name)}</b><small dir="ltr">${esc(String(code).slice(0, 6))}</small></span></div>
  <div class="rt-tc">${chg(c)}<em>${unit}</em></div>
  <div class="rt-tp"><b dir="ltr" style="--n:${Math.max(4, String(price).length)}">${price}</b></div></div>`;
const grid = (t, tiles) => (tiles ? `<h4 class="rt-h">${t}</h4><div class="rt-g">${tiles}</div>` : '');

function fxTiles(D) {
  const f = (D.fiat || []).map((x) => { const t = toman(x.price); return tile(x.code === 'USDT' ? 'crypto' : 'fiat', x.code, x.name, t.p, t.u, x.chg); }).join('');
  const g = (D.gold || []).map((x) => {
    const c = { ons: 'XAU', coin: 'COIN', silver: 'XAG', gram18: 'G18', mesghal: 'MSG' }[x.key] || 'G18';
    const usdU = x.unit === 'دلار';
    const t = toman(x.price);
    return tile('gold', c, x.key === 'silver' ? 'نقره' : x.name, usdU ? usd(x.price) : t.p, usdU ? 'دلار' : t.u, x.chg);
  }).join('');
  return grid('ارز', f) + grid('طلا و سکه', g);
}
function coinTiles(D) {
  const rows = ((D.cryptoAll && D.cryptoAll.length ? D.cryptoAll : D.crypto) || []).map((c) => ({ ...c }));
  if (D.usdt) {
    const i = rows.findIndex((r) => r.sym === 'USDT');
    if (i >= 0) rows[i].toman = D.usdt.price; else rows.unshift({ sym: 'USDT', name: 'تتر', usd: null, toman: D.usdt.price, chg: D.usdt.chg });
  }
  return grid('ارز دیجیتال', rows.map((x) => {
    const t = x.usd == null || (x.sym === 'USDT' && x.toman);
    const tm = t ? toman(x.toman) : null;
    return tile('crypto', x.sym, x.name, t ? tm.p : '$' + usd(x.usd), t ? tm.u : 'دلار', x.chg);
  }).join(''));
}
function foTiles(F) {
  return (F.groups || []).map((g) => grid(g.name, (F.items || []).filter((x) => x.g === g.k).map((x) => {
    const kind = x.g === 'fx' ? 'fiat' : x.g === 'gold' ? 'gold' : 'crypto';
    const unit = x.g === 's' || x.g === 'gold' || x.key === 'WTI' || x.key === 'BRENT' ? 'دلار' : x.g === 'fx' ? '' : 'واحد';
    return tile(kind, x.code, x.name, dec(x.price, x.dec), unit, x.chg);
  }).join(''))).join('');
}

const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch { return {}; } };
const save = (o) => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* */ } };
async function get(path) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 20000);
  try { const r = await fetch(API + path, { cache: 'no-store', signal: ac.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); }
}

export const ratesView = {
  render() {
    return `<section class="rtv view-in">
      <header class="topbar"><a class="icon-btn" href="#/home" aria-label="بازگشت">${icon('arrowR')}</a><h1 class="page-title">نرخ ارز</h1><button class="icon-btn" id="rtRef" aria-label="بروزرسانی">${icon('reset')}</button></header>
      <div class="rt-tabs" id="rtTabs">${TABS.map(([k, n]) => `<button data-t="${k}">${n}</button>`).join('')}</div>
      <p class="rt-stamp" id="rtS">در حال دریافت قیمت‌ها…</p>
      <div id="rtB" class="rt-body"></div>
    </section>`;
  },
  mount(root) {
    const $ = (s) => root.querySelector(s);
    const st = load();
    let tab = st.tab || 'fx', D = st.D || null, F = st.F || null, busy = false, dead = false;
    const paint = () => {
      root.querySelectorAll('#rtTabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
      const d = tab === 'fo' ? F : D;
      $('#rtB').innerHTML = !d ? '' : tab === 'fx' ? fxTiles(d) : tab === 'cr' ? coinTiles(d) : foTiles(d);
      const s = d && d.stamp;
      if (s) $('#rtS').innerHTML = `<bdi>${esc(s.date || '')}</bdi> · <bdi dir="ltr">${esc(s.time || '')}</bdi>${d.stale ? ' · چند دقیقه قدیمی' : ''}`;
    };
    const refresh = async () => {
      if (busy) return; busy = true;
      const fo = tab === 'fo';
      if (!(fo ? F : D)) $('#rtS').textContent = 'در حال دریافت قیمت‌ها…';
      try {
        const j = await get(fo ? '/api/forex' : '/api/rates');
        if (fo) F = j; else D = j;
        save({ tab, D, F });
      } catch { if (!(fo ? F : D)) $('#rtS').textContent = 'الان قیمت‌ها در دسترس نیست؛ چند دقیقه بعد دوباره امتحان کن.'; else $('#rtS').textContent += ' · بروزرسانی نشد'; }
      busy = false; if (!dead) paint();
    };
    root.querySelectorAll('#rtTabs button').forEach((b) => (b.onclick = () => { tab = b.dataset.t; save({ tab, D, F }); paint(); if (!(tab === 'fo' ? F : D)) refresh(); else refresh(); }));
    $('#rtRef').onclick = refresh;
    paint(); refresh();
    const iv = setInterval(() => { if (!document.hidden) refresh(); }, 60000);
    return () => { dead = true; clearInterval(iv); };
  },
};
