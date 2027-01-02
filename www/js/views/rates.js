/* نرخ ارز: کاشی‌های ارز، طلا و ارز دیجیتال.
   منبع: tgju.org (ارز و طلا) و نوبیتکس/والکس (ارز دیجیتال و تتر)؛ همه‌ی دریافت‌ها را خود برنامه‌ی اندروید مستقیم انجام می‌دهد
   و به هیچ سایت یا سرور دیگری وابسته نیست (با اینترنت ملی هم کار می‌کند). تنظیمات برای ویجت هم اعمال می‌شود. */
import { icon } from '../ui/icons.js';
import { fa, esc } from '../core/util.js';
import { state, setSettings } from '../core/store.js';
import { isNative, ratesFetch, ratesData, ratesSetCfg, pinWidget } from '../core/native.js';
import { toast } from '../ui/layers.js';

const CAT = [
  ['usd', 'دلار', 'fiat'], ['eur', 'یورو', 'fiat'], ['gbp', 'پوند', 'fiat'], ['aed', 'درهم امارات', 'fiat'], ['try', 'لیر ترکیه', 'fiat'], ['cad', 'دلار کانادا', 'fiat'],
  ['chf', 'فرانک سوئیس', 'fiat'], ['cny', 'یوان چین', 'fiat'], ['iqd', 'دینار عراق', 'fiat'], ['afn', 'افغانی', 'fiat'], ['rub', 'روبل', 'fiat'], ['inr', 'روپیه هند', 'fiat'],
  ['coin', 'سکه امامی', 'gold'], ['mesghal', 'مثقال طلا', 'gold'], ['gram18', 'طلای ۱۸ عیار', 'gold'], ['ons', 'انس طلا', 'gold'],
  ['usdt', 'تتر', 'crypto'], ['btc', 'بیت‌کوین', 'crypto'], ['eth', 'اتریوم', 'crypto'], ['bnb', 'بایننس کوین', 'crypto'], ['sol', 'سولانا', 'crypto'], ['xrp', 'ریپل', 'crypto'],
  ['trx', 'ترون', 'crypto'], ['doge', 'دوج‌کوین', 'crypto'], ['ada', 'کاردانو', 'crypto'], ['ltc', 'لایت‌کوین', 'crypto'], ['ton', 'تون‌کوین', 'crypto'], ['shib', 'شیبا', 'crypto'],
  ['avax', 'آوالانچ', 'crypto'], ['link', 'چین‌لینک', 'crypto'], ['dot', 'پولکادات', 'crypto'],
];
const GRP = [['fiat', 'ارز'], ['gold', 'طلا و سکه'], ['crypto', 'ارز دیجیتال']];
const TABS = [['fx', 'ارز و طلا'], ['cr', 'ارز دیجیتال']];
const COUNTS = [2, 4, 6, 8];
const EVERY = [[0, 'دستی'], [5, '۵ دقیقه'], [10, '۱۰ دقیقه'], [15, '۱۵ دقیقه'], [30, '۳۰ دقیقه'], [60, '۱ ساعت'], [180, '۳ ساعت']];
const DEF = { items: ['usd', 'eur', 'coin', 'gram18', 'btc', 'usdt', 'ons', 'gbp'], count: 6, every: 15, chg: true, full: false };
const KEY = 'dfr_rates_v2';

const cfgOf = () => ({ ...DEF, ...(state.settings.ratesCfg || {}) });
const grp3 = (n) => Math.round(n).toLocaleString('en-US');
const fmt = (o, full) => {
  const p = o.price;
  if (o.unit === 'دلار') return [p >= 10 ? grp3(p) : p.toFixed(2), 'دلار'];
  if (!full && p >= 1e6) return [grp3(p / 1000), 'هزار تومان'];
  return [grp3(p), 'تومان'];
};
const chg = (c) => (c == null ? '' : `<i class="${c < 0 ? 'pd' : 'pu'}" dir="ltr">${c > 0 ? '+' : c < 0 ? '−' : ''}${Math.abs(c).toFixed(2)}%</i>`);

const loadCache = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
const saveCache = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* */ } };
const parse = (r) => { try { const d = JSON.parse(r?.json || ''); return d && Array.isArray(d.items) ? d : null; } catch { return null; } };

export const ratesView = {
  render() {
    return `<section class="rtv view-in">
      <header class="topbar"><a class="icon-btn" href="#/home" aria-label="بازگشت">${icon('arrowR')}</a><h1 class="page-title">نرخ ارز</h1><button class="icon-btn" id="rtCfgB" aria-label="تنظیمات نرخ ارز">${icon('settings')}</button></header>
      <div class="rt-tabs" id="rtTabs">${TABS.map(([k, n]) => `<button data-t="${k}">${n}</button>`).join('')}</div>
      <div class="rt-bar"><p class="rt-stamp" id="rtS">در حال دریافت قیمت‌ها…</p><button class="rt-ref" id="rtRef">${icon('reset')}<span>بروزرسانی</span></button></div>
      <div id="rtCfg" class="rt-cfg" hidden></div>
      <div id="rtB" class="rt-body"></div>
    </section>`;
  },
  mount(root) {
    const $ = (s) => root.querySelector(s);
    let tab = 'fx', D = parse({ json: JSON.stringify(loadCache()) }), busy = false, dead = false, open = false;
    const byId = () => Object.fromEntries((D?.items || []).map((x) => [x.id, x]));
    const tile = (o, sel, full) => {
      const [p, u] = fmt(o, full);
      return `<div class="rt-t${sel ? ' sel' : ''}"><div class="rt-th"><span class="rt-tn"><b>${esc(o.name)}</b><small>${o.grp === 'fiat' ? 'ارز' : o.grp === 'gold' ? 'طلا' : 'دیجیتال'}</small></span></div>
        <div class="rt-tc">${chg(o.chg)}<em>${u}</em></div><div class="rt-tp"><b dir="ltr" style="--n:${Math.max(4, p.length)}">${fa(p)}</b></div></div>`;
    };
    const paintCfg = () => {
      const c = cfgOf();
      $('#rtCfg').hidden = !open;
      if (!open) return;
      const chip = (on, attr, txt) => `<button class="rt-chip${on ? ' on' : ''}" ${attr}>${txt}</button>`;
      $('#rtCfg').innerHTML = `
        <h3>ویجت و نمایش</h3>
        <div class="rt-set"><b>تعداد کاشی در ویجت</b><div class="rt-chips">${COUNTS.map((n) => chip(c.count === n, `data-cnt="${n}"`, fa(n))).join('')}</div></div>
        <div class="rt-set"><b>بروزرسانی خودکار ویجت</b><div class="rt-chips">${EVERY.map(([m, n]) => chip(c.every === m, `data-ev="${m}"`, n)).join('')}</div><small>${c.every ? 'کم‌مصرف و بدون بیدار کردن گوشی' : 'فقط با دکمه‌ی ⟳ روی ویجت یا «بروزرسانی»'}</small></div>
        <div class="rt-set"><b>درصد تغییر روی کاشی‌ها</b><div class="rt-chips">${chip(c.chg, 'data-chg="1"', 'نمایش')}${chip(!c.chg, 'data-chg="0"', 'مخفی')}</div></div>
        <div class="rt-set"><b>واحد قیمت‌ها</b><div class="rt-chips">${chip(!c.full, 'data-full="0"', 'هزار تومان (خلاصه)')}${chip(c.full, 'data-full="1"', 'تومان کامل')}</div></div>
        ${GRP.map(([g, gn]) => `<div class="rt-set"><b>${gn}</b><div class="rt-chips">${CAT.filter((x) => x[2] === g).map((x) => { const i = c.items.indexOf(x[0]); return chip(i > -1, `data-pk="${x[0]}"`, (i > -1 ? fa(i + 1) + '· ' : '') + x[1]); }).join('')}</div></div>`).join('')}
        <small>ارزها به ترتیب انتخاب در ویجت نمایش داده می‌شوند (عدد کنار نام = جایگاه). فقط ${fa(c.count)} مورد اول دیده می‌شود.</small>
        ${isNative ? '<button class="btn primary" id="rtAdd" style="margin-top:10px;width:100%">افزودن ویجت نرخ ارز به صفحه‌ی اصلی</button>' : '<small>ویجت فقط در نسخه‌ی اندروید کار می‌کند.</small>'}`;
    };
    const paint = () => {
      const c = cfgOf();
      root.querySelectorAll('#rtTabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
      const m = byId();
      const html = !D ? '' : GRP.filter(([g]) => (tab === 'fx' ? g !== 'crypto' : g === 'crypto')).map(([g, gn]) => {
        const t = CAT.filter((x) => x[2] === g && m[x[0]]).map((x) => tile(m[x[0]], c.items.slice(0, c.count).includes(x[0]), c.full)).join('');
        return t ? `<h4 class="rt-h">${gn}</h4><div class="rt-g">${t}</div>` : '';
      }).join('');
      $('#rtB').innerHTML = html || (D ? '<p class="rt-stamp">داده‌ای برای نمایش نیست.</p>' : '');
      if (D?.ts) {
        const d = new Date(D.ts), hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        $('#rtS').innerHTML = `آخرین بروزرسانی <bdi dir="ltr">${fa(hm)}</bdi> · منبع: <bdi dir="ltr">${esc(D.src || "")}</bdi>`;
      } else if (!isNative) $('#rtS').textContent = 'دریافت قیمت فقط در برنامه‌ی اندروید انجام می‌شود.';
    };
    const refresh = async (manual) => {
      if (busy || !isNative) return;
      busy = true;
      if (manual) $('#rtS').textContent = 'در حال دریافت از tgju و نوبیتکس…';
      const r = await ratesFetch();
      const d = parse(r);
      if (d) { D = d; saveCache(d); }
      if (!r?.ok && manual) toast(d ? 'بعضی منابع جواب ندادند؛ آخرین قیمت‌ها نمایش داده شد' : 'دریافت نشد؛ اتصال اینترنت/شبکه‌ی ملی را بررسی کن', { kind: 'error' });
      busy = false;
      if (!dead) paint();
    };
    const apply = async (patch) => {
      const c = { ...cfgOf(), ...patch };
      await setSettings({ ratesCfg: c });
      await ratesSetCfg(c);
      paintCfg(); paint();
    };
    root.addEventListener('click', (e) => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.id === 'rtCfgB') { open = !open; paintCfg(); return; }
      if (t.id === 'rtRef') { refresh(true); return; }
      if (t.id === 'rtAdd') { pinWidget('rates').then((r) => toast(r?.ok ? 'پنجره‌ی افزودن ویجت باز شد؛ تأیید کنید' : 'روی صفحه‌ی اصلی لمس طولانی ▸ ویجت‌ها ▸ دفترچه', { ms: 4000 })); return; }
      if (t.dataset.t) { tab = t.dataset.t; paint(); return; }
      if (t.dataset.cnt) apply({ count: +t.dataset.cnt });
      else if (t.dataset.ev != null) apply({ every: +t.dataset.ev });
      else if (t.dataset.chg != null) apply({ chg: t.dataset.chg === '1' });
      else if (t.dataset.full != null) apply({ full: t.dataset.full === '1' });
      else if (t.dataset.pk) {
        const c = cfgOf(), id = t.dataset.pk, i = c.items.indexOf(id);
        apply({ items: i > -1 ? c.items.filter((x) => x !== id) : [...c.items, id] });
      }
    });
    paint();
    if (isNative) {
      ratesSetCfg(cfgOf());
      ratesData().then((r) => { const d = parse(r); if (d && (!D || d.ts > (D.ts || 0))) { D = d; saveCache(d); paint(); } });
      refresh(false);
    }
    const iv = setInterval(() => { if (!document.hidden) refresh(false); }, 60000);
    return () => { dead = true; clearInterval(iv); };
  },
};
