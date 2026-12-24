/* برگه‌های کمکی: انتخاب صدا، هواشناسی، دسترسی‌ها و افزودن ویجت */
import { openLayer, toast } from '../ui/layers.js';
import { icon } from '../ui/icons.js';
import { esc, fa, normFa } from '../core/util.js';
import { state, setSettings } from '../core/store.js';
import { checkUpdate, sizeText } from '../core/update.js';
import { SOUNDS, playSound, soundName } from '../core/sounds.js';
import { CITIES, cityById, WX, cachedWeather, loadWeather, chooseCity, EVERY, everyMin } from '../core/weather.js';
import {
  isNative, nativeStatus, requestNativePermissions, openExactAlarmSettings, openNotificationSettings,
  openFullScreenSettings, openAutostart, pinWidget, setWidgetPrefs, installApk, onUpdateProgress, webApply, webReload,
} from '../core/native.js';

/* ---------- انتخاب صدا ---------- */
export function pickSound({ value = '', title = 'صدای یادآور', allowInherit = false } = {}) {
  return new Promise((resolve) => {
    let result;
    const list = () =>
      [...(allowInherit ? [['', 'همان صدای پیش‌فرض برنامه']] : []), ...SOUNDS]
        .map(
          ([id, n]) => `<button class="snd ${id === value ? 'on' : ''}" data-id="${id}">
            <span class="snd-ic">${icon(id === 'silent' ? 'bellOff' : 'volume')}</span><b>${n}</b>
            <span class="snd-ck">${icon('check')}</span></button>`
        )
        .join('');
    openLayer({
      kind: 'sheet',
      cls: 'picker',
      html: `<div class="grab"></div><div class="pk-top"><h3>${esc(title)}</h3></div>
        <div class="snd-list">${list()}</div>
        <div class="pk-actions"><button class="btn primary grow" data-q="ok">تأیید</button></div>`,
      onMount: (l) => {
        l.el.addEventListener('click', (e) => {
          const b = e.target.closest('.snd');
          if (b) {
            value = b.dataset.id;
            l.el.querySelectorAll('.snd').forEach((x) => x.classList.toggle('on', x === b));
            playSound(value || state.settings.sound);
          } else if (e.target.closest('[data-q="ok"]')) {
            result = value;
            l.close();
          }
        });
      },
      onClose: () => resolve(result),
    });
  });
}

/* ---------- هواشناسی ---------- */
const wxIcon = (code) => icon({ clear: 'sun', partly: 'partly', cloud: 'cloud', fog: 'fog', rain: 'rain', snow: 'snow', storm: 'storm' }[WX(code).k] || 'cloud', 'wx');
const deg = (n) => `${fa(String(n)).replace('-', '−')}°`;
const DAYS = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'];

export function weatherChipHtml() {
  const city = cityById(state.settings.weatherCity);
  const w = cachedWeather();
  if (!city) return `<button class="wx-chip" data-act="weather">${icon('cloud')}<span>انتخاب شهر برای دمای هوا</span></button>`;
  if (!w) return `<button class="wx-chip" data-act="weather">${icon('cloud')}<span>${esc(city.name)}</span></button>`;
  return `<button class="wx-chip" data-act="weather">${wxIcon(w.code)}<b>${deg(w.temp)}</b><span>${esc(city.name)} · ${WX(w.code).t}</span></button>`;
}

export function openWeather(onChange) {
  return openLayer({
    kind: 'sheet',
    cls: 'wx-sheet',
    html: '<div class="grab"></div><div class="wx-body"></div>',
    onMount: (l) => {
      const body = l.el.querySelector('.wx-body');
      const showCities = () => {
        body.innerHTML = `<div class="pk-top"><h3>انتخاب شهر</h3></div>
          <input class="field" id="wx-q" placeholder="جست‌وجوی شهر یا استان…" autocomplete="off"/>
          <div class="city-list"></div>`;
        const listEl = body.querySelector('.city-list');
        const draw = (q = '') => {
          const n = normFa(q);
          const items = CITIES.filter((c) => !n || normFa(c.name).includes(n) || normFa(c.province).includes(n));
          listEl.innerHTML = items.length
            ? items.map((c) => `<button class="city ${c.id === state.settings.weatherCity ? 'on' : ''}" data-id="${c.id}"><b>${c.name}</b><small>${c.province}</small></button>`).join('')
            : '<p class="hint">شهری پیدا نشد</p>';
        };
        draw();
        body.querySelector('#wx-q').addEventListener('input', (e) => draw(e.target.value));
        listEl.addEventListener('click', async (e) => {
          const b = e.target.closest('.city');
          if (!b) return;
          await chooseCity(b.dataset.id);
          onChange?.();
          showWeather();
        });
      };
      const showWeather = async () => {
        const city = cityById(state.settings.weatherCity);
        if (!city) return showCities();
        const draw = (w, loading) => {
          body.innerHTML = `<div class="wx-top"><div><small>${esc(city.province)}</small><h3>${esc(city.name)}</h3></div>
              <div style="display:flex;gap:6px"><button class="btn ghost sm" data-q="refresh">تازه‌سازی</button><button class="btn ghost sm" data-q="city">تغییر شهر</button></div></div>
            ${
              w
                ? `<div class="wx-now">${wxIcon(w.code)}<div><b>${deg(w.temp)}</b><span>${WX(w.code).t}</span></div></div>
                   <div class="wx-grid"><div><small>احساس</small><b>${deg(w.feels)}</b></div><div><small>رطوبت</small><b>${fa(w.hum)}٪</b></div><div><small>باد</small><b>${fa(w.wind)} km/h</b></div></div>
                   <div class="wx-days">${w.days.slice(1).map((d) => `<div><small>${DAYS[new Date(d.date + 'T12:00:00').getDay()]}</small>${wxIcon(d.code)}<b>${deg(d.max)}</b><small>${deg(d.min)}</small></div>`).join('')}</div>`
                : `<p class="hint">${loading ? 'در حال دریافت…' : 'اتصال اینترنت لازم است.'}</p>`
            }
            ${isNative ? '<p class="hint">برای ویجت هوا: منو ▸ ویجت‌ها</p>' : ''}`;
        };
        draw(cachedWeather(), true);
        const w = await loadWeather({ force: false });
        if (!l.closed) draw(w, false);
        onChange?.();
      };
      body.addEventListener('click', (e) => {
        if (e.target.closest('[data-q="city"]')) showCities();
        else if (e.target.closest('[data-q="refresh"]')) { loadWeather({ force: true }).then(() => { if (!l.closed) showWeather(); }); }
      });
      showWeather();
    },
  });
}

/* ---------- دسترسی‌ها ---------- */
export async function openPermissions() {
  let st = await nativeStatus();
  const man = String(st.manufacturer || '').toLowerCase();
  const xiaomi = /xiaomi|redmi|poco/.test(man);
  const item = (key, ic, t, sub, ok, btn, optional) => `<div class="perm ${ok ? 'ok' : ''}">
      <span class="perm-ic">${icon(ic)}</span>
      <div><b>${t}${optional ? '<em>اختیاری</em>' : ''}</b><small>${sub}</small></div>
      ${ok ? `<span class="perm-ok">${icon('check')}</span>` : `<button class="btn sm primary" data-p="${key}">${btn}</button>`}</div>`;
  const html = () => `<div class="grab"></div><div class="pk-top"><h3>دسترسی‌های برنامه</h3></div>
    <p class="hint" style="margin:0 4px 10px">برای اینکه یادآورها دقیق و به‌موقع برسند، این موارد را فعال کنید. دفترچه مکان شما را نمی‌خواهد و در پس‌زمینه کار اضافه‌ای انجام نمی‌دهد.</p>
    <div class="perm-list">
      ${item('notif', 'bell', 'اعلان‌ها', 'نمایش یادآور بالای صفحه', st.notifications, 'اجازه', false)}
      ${item('exact', 'clock', 'آلارم دقیق', 'رسیدن یادآور سر ساعت مشخص', st.exactAlarms, 'فعال‌سازی', false)}
      ${item('full', 'lock', 'پنجره‌ی یادآور روی قفل‌صفحه', 'نمایش پنجره‌ی بازشو وقتی گوشی قفل است', st.fullScreen !== false, 'فعال‌سازی', false)}
      ${xiaomi ? item('auto', 'rocket', 'شروع خودکار (شیائومی)', 'برای اینکه سیستم یادآورها را نبندد', false, 'باز کردن', true) : ''}
    </div>
    <div class="pk-actions"><button class="btn primary grow" data-q="done">تمام</button></div>`;
  return openLayer({
    kind: 'sheet',
    cls: 'picker',
    html: `<div class="perm-wrap">${html()}</div>`,
    onMount: (l) => {
      const wrap = l.el.querySelector('.perm-wrap');
      const refresh = async () => {
        st = await nativeStatus();
        if (!l.closed) wrap.innerHTML = html();
      };
      const onVis = () => !document.hidden && refresh();
      document.addEventListener('visibilitychange', onVis);
      l.el.addEventListener('click', async (e) => {
        if (e.target.closest('[data-q="done"]')) return l.close();
        const b = e.target.closest('[data-p]');
        if (!b) return;
        const k = b.dataset.p;
        if (k === 'notif') {
          await requestNativePermissions();
          st = await nativeStatus();
          if (!st.notifications) await openNotificationSettings();
        } else if (k === 'exact') await openExactAlarmSettings();
        else if (k === 'full') await openFullScreenSettings();
        else if (k === 'auto') await openAutostart();
        refresh();
      });
      l.onClose = () => document.removeEventListener('visibilitychange', onVis);
    },
  });
}

/* ---------- افزودن ویجت به صفحه‌ی اصلی ---------- */
export async function addWidget(kind) {
  const r = await pinWidget(kind);
  if (r?.ok) toast('پنجره‌ی افزودن ویجت باز شد؛ تأیید کنید');
  else toast('روی صفحه‌ی اصلی لمس طولانی ▸ ویجت‌ها ▸ دفترچه', { ms: 4200 });
}

export { soundName, setSettings };

/* ---------- ویجت‌ها ---------- */
const WIDGETS = [
  ['small', 'کوچک', '۲×۲ · تاریخ و یادآور بعدی'],
  ['medium', 'متوسط', '۴×۲ · کارها در دو ستون'],
  ['large', 'بزرگ', '۴×۴ · همه‌ی کارها، قابل ورق‌زدن'],
  ['weather', 'هوا', '۲×۲ · دمای لحظه‌ای'],
  ['weekwx', 'هوا و تقویم', '۴×۳ · هوا، ساعت، تاریخ و مناسبت روز'],
];

export function pushWidgetPrefs() {
  return setWidgetPrefs({ range: state.settings.widgetRange || 'today', weatherEvery: everyMin(), glass: state.settings.widgetGlass ?? 85 });
}

export function openWidgets() {
  return openLayer({
    kind: 'sheet',
    cls: 'picker wd-sheet',
    html: '<div class="grab"></div><div class="wd-body"></div>',
    onMount: (l) => {
      const body = l.el.querySelector('.wd-body');
      const draw = () => {
        const range = state.settings.widgetRange || 'today';
        const ev = everyMin();
        const glass = state.settings.widgetGlass ?? 85;
        body.innerHTML = `<div class="pk-top"><h3>ویجت‌ها</h3></div>
          <div class="wd-set"><b>شفافیت پس‌زمینه‌ی ویجت <span class="wd-val">${fa(100 - glass)}٪</span></b><input type="range" class="wd-range" min="0" max="100" step="5" value="${100 - glass}"/><small>هرچه بیشتر، تصویر پشت ویجت (والپیپر) بیشتر دیده می‌شود</small></div>
          <div class="wd-set"><b>کارها در ویجت</b><div class="chips">${[['today', 'فقط امروز'], ['week', '۷ روز آینده']].map(([k, n]) => `<button class="chip ${range === k ? 'on' : ''}" data-range="${k}">${n}</button>`).join('')}</div></div>
          <div class="wd-set"><b>به‌روزرسانی هوا</b><div class="chips">${EVERY.map(([m, n]) => `<button class="chip ${ev === m ? 'on' : ''}" data-ev="${m}">${n}</button>`).join('')}</div>
            <small>${ev ? 'به‌روزرسانی کم‌مصرف و بدون بیدار کردن گوشی' : 'فقط وقتی دکمه‌ی ⟳ یا «تازه‌سازی» را بزنید'}</small></div>
          <div class="wd-list">${WIDGETS.map(([k, n, sub]) => `<div class="wd-card"><img src="img/wp_${k}.png" alt="" loading="lazy"/><div><b>${n}</b><small>${sub}</small></div>${isNative ? `<button class="btn sm primary" data-add="${k}">افزودن</button>` : ''}</div>`).join('')}</div>
          ${isNative ? '' : '<p class="hint">ویجت فقط در نسخه‌ی اندروید برنامه کار می‌کند.</p>'}`;
      };
      draw();
      l.el.addEventListener('input', (e) => {
        const r = e.target.closest('.wd-range');
        if (!r) return;
        l.el.querySelector('.wd-val').textContent = fa(+r.value) + '٪';
      });
      l.el.addEventListener('change', async (e) => {
        const r = e.target.closest('.wd-range');
        if (!r) return;
        await setSettings({ widgetGlass: 100 - +r.value });
        await pushWidgetPrefs();
      });
      l.el.addEventListener('click', async (e) => {
        const r = e.target.closest('[data-range]');
        const v = e.target.closest('[data-ev]');
        const a = e.target.closest('[data-add]');
        if (r) { await setSettings({ widgetRange: r.dataset.range }); await pushWidgetPrefs(); draw(); }
        else if (v) { await setSettings({ weatherEvery: +v.dataset.ev }); await pushWidgetPrefs(); draw(); }
        else if (a) addWidget(a.dataset.add);
      });
    },
  });
}

/* ---------- به‌روزرسانی برنامه ---------- */
export function openUpdate() {
  return openLayer({
    kind: 'sheet',
    cls: 'picker up-sheet',
    html: '<div class="grab"></div><div class="up-body"></div>',
    onMount: (l) => {
      const body = l.el.querySelector('.up-body');
      let info = null;
      const show = (html) => (body.innerHTML = `<div class="pk-top"><h3>به‌روزرسانی برنامه</h3></div>${html}`);
      const progress = (label) => {
        show(`<p class="hint up-p">${label} ۰٪</p><div class="up-bar"><i></i></div>`);
        onUpdateProgress((p) => {
          const t = body.querySelector('.up-p');
          if (t) t.textContent = `${label} ${fa(p)}٪`;
          const b = body.querySelector('.up-bar i');
          if (b) b.style.width = p + '%';
        });
      };
      const apkBtn = () => (info?.apkUrl ? `<button class="btn ghost" data-u="apk">نصب کامل (${fa(sizeText(info.apkSize || 0))})</button>` : '');
      const run = async () => {
        show('<p class="hint">در حال بررسی…</p>');
        try {
          info = await checkUpdate();
        } catch {
          show('<p class="hint">اتصال به اینترنت لازم است. دوباره تلاش کنید.</p><button class="btn primary" data-u="check">بررسی دوباره</button>');
          return;
        }
        await setSettings({ updChecked: Date.now() });
        if (!info.hasNew) {
          show(`<p class="hint">نسخه‌ی شما آخرین نسخه است ✓</p><button class="btn ghost" data-u="check">بررسی دوباره</button>`);
          return;
        }
        const notes = info.notes ? `<pre class="up-notes">${esc(info.notes)}</pre>` : '';
        if (info.kind === 'web') {
          show(`<p><b>نسخه‌ی جدید آماده است</b><br><small>به‌روزرسانی سبک · فقط ${fa(sizeText(info.bytes || 1024))} دانلود می‌شود</small></p>${notes}
            <button class="btn primary" data-u="web">بروزرسانی</button>
            <p class="hint">برنامه نیازی به نصب دوباره ندارد و اطلاعات شما حفظ می‌شود.</p>`);
        } else {
          show(`<p><b>نسخه‌ی جدید آماده است</b><br><small>این نسخه قابلیت‌های تازه‌ی سیستمی دارد (مثل ویجت‌ها) و باید کامل نصب شود</small></p>${notes}
            <button class="btn primary" data-u="apk">دانلود و نصب (${fa(sizeText(info.apkSize || 0))})</button>
            <p class="hint">روی نسخه‌ی فعلی نصب می‌شود و اطلاعات شما حفظ می‌شود.</p>`);
        }
      };
      const doApk = async () => {
        progress('در حال دانلود…');
        try {
          await installApk(info.apkUrl);
          show('<p class="hint">پنجره‌ی نصب باز شد. «به‌روزرسانی» را بزنید.</p>');
        } catch (err) {
          const m = String(err?.message || err);
          show(m.includes('need_permission')
            ? '<p class="hint">اجازه‌ی «نصب برنامه‌های ناشناس» را برای دفترچه روشن کنید و برگردید، سپس دوباره بزنید.</p><button class="btn primary" data-u="apk">دوباره</button>'
            : '<p class="hint">دانلود انجام نشد. دوباره تلاش کنید.</p><button class="btn primary" data-u="apk">تلاش دوباره</button>');
        }
      };
      const doWeb = async () => {
        progress('در حال دریافت…');
        try {
          await webApply();
          show('<p class="hint">آماده شد؛ برنامه دوباره باز می‌شود…</p>');
          setTimeout(() => webReload().catch(() => {}), 350);
        } catch {
          show(`<p class="hint">به‌روزرسانی سبک انجام نشد. می‌توانید دوباره تلاش کنید یا نسخه‌ی کامل را روی برنامه‌ی فعلی نصب کنید.</p>
            <button class="btn primary" data-u="web">تلاش دوباره</button>${apkBtn()}`);
        }
      };
      run();
      l.el.addEventListener('click', (e) => {
        const u = e.target.closest('[data-u]')?.dataset.u;
        if (u === 'check') run();
        else if (u === 'web' && info) doWeb();
        else if (u === 'apk' && info) doApk();
      });
    },
  });
}
