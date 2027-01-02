/* خاموشی: تایمر خواب. پایان زمان → توقف پخش (پادکست، موسیقی، ویدیو)، بستن برنامه‌های پس‌زمینه و باز شدن دفترچه. */
import { icon } from '../ui/icons.js';
import { switchEl } from '../ui/components.js';
import { fa } from '../core/util.js';
import { state, setSettings } from '../core/store.js';
import { isNative, sleepState, sleepStart, sleepCancel, killApps, openOverlaySettings, openStorageSettings, openAccessibilitySettings, sleepSetOpts, addSleepTile } from '../core/native.js';
import { toast } from '../ui/layers.js';

const PRESETS = [5, 10, 20, 30, 40, 50, 60, 90];
const R = 96, C = 2 * Math.PI * R;

const fmt = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  const p = (n) => String(n).padStart(2, '0');
  return fa(h ? `${h}:${p(m)}:${p(x)}` : `${p(m)}:${p(x)}`);
};

export const sleepView = {
  render() {
    const o = state.settings.sleepOpts || { pause: true, kill: true, open: false, lock: true };
    return `<section class="slv view-in">
      <header class="topbar"><a class="icon-btn" href="#/home" aria-label="بازگشت">${icon('arrowR')}</a><h1 class="page-title">خاموشی</h1><span class="icon-btn ghost-i"></span></header>
      <div class="sl-hero">
        <svg class="sl-ring" viewBox="0 0 220 220" aria-hidden="true">
          <defs><linearGradient id="slg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#76CEFA"/><stop offset="1" stop-color="#35A9E8"/></linearGradient></defs>
          <circle cx="110" cy="110" r="${R}" class="sl-trk"/>
          <circle id="slArc" cx="110" cy="110" r="${R}" class="sl-arc" stroke-dasharray="${C}" stroke-dashoffset="${C}" transform="rotate(-90 110 110)"/>
        </svg>
        <div class="sl-mid"><div id="slTime" class="sl-time">${fa('00:00')}</div><div id="slSub" class="sl-sub">زمان را انتخاب کن</div></div>
      </div>
      <div id="slSet">
        <button id="slLast" class="sl-last"><span>شروع با آخرین زمان</span><b id="slLastV"></b></button>
        <div class="sl-chips">${PRESETS.map((m) => `<button class="sl-chip" data-m="${m}">${fa(m)}<small>دقیقه</small></button>`).join('')}</div>
        <div class="sl-custom"><input id="slMin" type="number" inputmode="numeric" min="1" max="720" placeholder="دقیقه‌ی دلخواه"/><button id="slGo" class="btn primary">شروع خاموشی</button></div>
      </div>
      <div id="slRun" hidden>
        <div class="sl-row"><button id="slPlus" class="btn">${fa(5)} دقیقه بیشتر</button><button id="slStop" class="btn danger">لغو</button></div>
      </div>
      <div class="sl-card">
        <h3>وقتی زمان تمام شد</h3>
        <label class="sl-opt"><span><b>توقف پخش</b><small>پادکست، موسیقی و ویدیوی برنامه‌های دیگر (مثل تلگرام) متوقف می‌شود.</small></span>${switchEl(o.pause, 'data-o="pause"')}</label>
        <label class="sl-opt"><span><b>بستن همه‌ی برنامه‌ها</b><small>همه‌ی برنامه‌های باز، حتی خود دفترچه، بسته می‌شوند. نیاز به دسترسی‌پذیری دارد.</small></span>${switchEl(o.kill, 'data-o="kill"')}</label>
        <label class="sl-opt"><span><b>قفل صفحه</b><small>بعد از بستن، صفحه خودکار قفل می‌شود.</small></span>${switchEl(o.lock, 'data-o="lock"')}</label>
        <label class="sl-opt"><span><b>باز شدن دفترچه</b><small>فقط وقتی «بستن همه» خاموش باشد و صفحه روشن باشد.</small></span>${switchEl(o.open, 'data-o="open"')}</label>
      </div>
      <div class="sl-card" id="slPerm" hidden>
        <h3>دسترسی‌ها</h3>
        <div class="sl-opt" id="slA11y"><span><b>دسترسی‌پذیری (بستن همه)</b><small>در تنظیمات، «دفترچه · خاموشی» را روشن کن. این سرویس فقط بعد از پایان تایمر کار می‌کند و چیزی از صفحه نمی‌خواند.</small></span><button id="slAc" class="btn sm">روشن کردن</button></div>
        <div class="sl-opt" id="slOvRow"><span><b>نمایش روی سایر برنامه‌ها</b><small>برای باز شدن خودکار دفترچه لازم است.</small></span><button id="slOv" class="btn sm">اجازه</button></div>
      </div>
      <div class="sl-card" id="slQs" hidden>
        <h3>دسترسی سریع</h3>
        <div class="sl-opt"><span><b>کاشی تنظیمات سریع</b><small>دایره‌ی «خاموشی» کنار وای‌فای و بلوتوث؛ یک لمس، شروع با آخرین زمان.</small></span><button id="slTile" class="btn sm">افزودن</button></div>
        <p class="sl-note">ویجت خاموشی (مستطیلی و دایره‌ای) را هم از فهرست ویجت‌های گوشی به صفحهٔ اصلی اضافه کن.</p>
      </div>
      <div class="sl-card">
        <h3>افزایش سرعت</h3>
        <div class="sl-row"><button id="slKill" class="btn">بستن برنامه‌ها همین حالا</button><button id="slCache" class="btn">حافظه‌ی پنهان</button></div>
        <p class="sl-note">اندروید اجازه نمی‌دهد برنامه‌ای حافظه‌ی پنهان برنامه‌های دیگر را پاک کند؛ دکمه‌ی «حافظه‌ی پنهان» تنظیمات ذخیره‌سازی گوشی را باز می‌کند. بسته شدن برنامه‌ها هم برای برنامه‌هایی که الان در حال پخش‌اند، بعد از توقف پخش اثر می‌کند.</p>
      </div>
      <p class="sl-note" id="slLog" hidden></p>
      ${isNative ? '' : '<p class="sl-note">در مرورگر فقط شمارش‌معکوس کار می‌کند؛ توقف پخش و بستن برنامه‌ها در برنامه‌ی اندروید انجام می‌شود.</p>'}
    </section>`;
  },
  mount(root) {
    const $ = (s) => root.querySelector(s);
    const sec = root.querySelector('.slv');
    let endAt = 0, total = 0, tick = null;
    let sel = +state.settings.sleepSel || 30;
    const showSel = () => { $('#slLastV').textContent = fa(sel) + ' دقیقه'; };
    const opts = () => ({ ...{ pause: true, kill: true, open: false, lock: true }, ...(state.settings.sleepOpts || {}) });
    const paint = () => {
      const left = endAt - Date.now();
      const on = endAt > 0 && left > 0;
      $('#slSet').hidden = on; $('#slRun').hidden = !on;
      $('#slTime').textContent = on ? fmt(left) : fa('00:00');
      $('#slSub').textContent = on ? 'تا خاموشی' : 'زمان را انتخاب کن';
      $('#slArc').style.strokeDashoffset = on ? String(C * (1 - Math.min(1, left / (total || left)))) : String(C);
      sec.classList.toggle('sl-on', on); document.documentElement.classList.toggle('calm', on);
      if (endAt && left <= 0) { endAt = 0; clearInterval(tick); tick = null; $('#slSub').textContent = 'خاموشی انجام شد'; paint2(); }
    };
    const paint2 = () => { document.documentElement.classList.remove('calm'); $('#slSet').hidden = false; $('#slRun').hidden = true; sec.classList.remove('sl-on'); };
    let lastSync = 0;
    const run = () => { clearInterval(tick); tick = setInterval(() => { if (document.hidden) return; paint(); if (isNative && Date.now() - lastSync > 2500) { lastSync = Date.now(); refresh(); } }, 1000); paint(); document.documentElement.classList.add('calm'); };
    const start = async (min) => {
      min = Math.round(+min);
      if (!(min >= 1 && min <= 720)) { toast('زمان را بین ۱ تا ۷۲۰ دقیقه بزن', { kind: 'error' }); return; }
      endAt = Date.now() + min * 60000; total = min * 60000;
      sel = min; showSel(); setSettings({ sleepSel: min });
      if (isNative) {
        const r = await sleepStart({ endAt, total, minutes: min, ...opts() });
        if (!r) { endAt = 0; toast('تایمر شروع نشد', { kind: 'error' }); return; }
      }
      toast(`خاموشی تا ${fa(min)} دقیقه‌ی دیگر`);
      run();
    };
    root.querySelectorAll('.sl-chip').forEach((b) => (b.onclick = () => start(b.dataset.m)));
    $('#slGo').onclick = () => start($('#slMin').value);
    $('#slPlus').onclick = async () => {
      endAt += 5 * 60000; total += 5 * 60000;
      sel = Math.round(total / 60000); showSel(); setSettings({ sleepSel: sel });
      if (isNative) await sleepStart({ endAt, total, minutes: sel, ...opts() });
      paint();
    };
    $('#slStop').onclick = async () => { endAt = 0; if (isNative) await sleepCancel(); paint(); toast('خاموشی لغو شد'); };
    root.querySelectorAll('[data-o]').forEach((b) => (b.onclick = async () => {
      const on = !b.classList.contains('on');
      b.classList.toggle('on', on); b.setAttribute('aria-checked', on);
      await setSettings({ sleepOpts: { ...opts(), [b.dataset.o]: on } });
      if (isNative) { if (endAt) await sleepStart({ endAt, total, ...opts() }); else await sleepSetOpts(opts()); }
      refresh();
    }));
    $('#slLast').onclick = () => start(sel);
    $('#slTile').onclick = async () => { const r = await addSleepTile(); toast(r?.result === 'unsupported' ? 'در تنظیمات سریع، ویرایش را بزن و «خاموشی» را بکشان' : 'درخواست ارسال شد'); };
    $('#slKill').onclick = async () => {
      if (!isNative) { toast('فقط در برنامه‌ی اندروید'); return; }
      toast('در حال بستن برنامه‌ها…'); const r = await killApps(); toast(`${fa(r?.count || 0)} برنامه بسته شد`);
    };
    $('#slCache').onclick = () => (isNative ? openStorageSettings() : toast('فقط در برنامه‌ی اندروید'));
    $('#slOv').onclick = () => openOverlaySettings();
    $('#slAc').onclick = () => openAccessibilitySettings();
    const refresh = async () => {
      if (!isNative) return;
      const s = await sleepState();
      $('#slQs').hidden = false;
      if (s.sel) { sel = s.sel; showSel(); }
      if (!(s.endAt > Date.now()) && endAt) { endAt = 0; paint(); }
      else if (s.endAt > Date.now() && endAt && Math.abs(s.endAt - endAt) > 1500) { endAt = s.endAt; total = s.total || total; paint(); }
      sleepSetOpts(opts());
      const o = opts();
      if (s.log) { $('#slLog').hidden = false; $('#slLog').textContent = 'گزارش آخرین اجرا: ' + s.log; }
      $('#slA11y').hidden = !!s.a11y || !(o.kill || o.lock);
      $('#slOvRow').hidden = !!s.overlay || !o.open || o.kill;
      $('#slPerm').hidden = $('#slA11y').hidden && $('#slOvRow').hidden;
      if (s.endAt > Date.now() && !endAt) { endAt = s.endAt; total = Math.max(total, endAt - Date.now()); run(); }
    };
    showSel();
    refresh();
    const vis = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(tick); document.documentElement.classList.remove('calm'); document.removeEventListener('visibilitychange', vis); };
  },
};
