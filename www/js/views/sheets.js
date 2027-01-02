/* برگه‌های کمکی: انتخاب صدا، هواشناسی، دسترسی‌ها و افزودن ویجت */
import { openLayer, toast, confirmDialog, closeAllLayers } from '../ui/layers.js';
import { icon } from '../ui/icons.js';
import { switchEl } from '../ui/components.js';
import { esc, fa, normFa, downloadBlob } from '../core/util.js';
import { fmtDate, todayISO } from '../core/jalali.js';
import { prayerCity, prayerToday, nextPrayer, leftText, PRAYER_NAMES, hm } from '../core/prayer.js';
import { state, setSettings, exportData, importData, validateBackup, summarizeBackup } from '../core/store.js';
import { checkUpdate, sizeText } from '../core/update.js';
import { SOUNDS, playSound, soundName } from '../core/sounds.js';
import { CITIES, cityById, WX, cachedWeather, loadWeather, chooseCity, EVERY, everyMin } from '../core/weather.js';
import {
  isNative, nativeStatus, requestNativePermissions, openExactAlarmSettings, openNotificationSettings,
  openFullScreenSettings, openAutostart, pinWidget, setWidgetPrefs, saveFileNative, apkDownload, apkStatus, apkInstall, onUpdateProgress, onUpdateState, webApply, webReload,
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
      ${item('auto', 'rocket', 'شروع خودکار و اجرا در پس‌زمینه', 'برای اینکه سیستم یادآورها را نبندد (اگر گوشی شما این گزینه را دارد)', !!state.settings.autoDone, 'باز کردن', true)}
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
        else if (k === 'auto') {
          await openAutostart();
          await setSettings({ autoDone: true }); // این مجوز قابل تشخیص نیست؛ پس از رفتن به تنظیمات، انجام‌شده ثبت می‌شود
        }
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
  ['weekwx', 'هوا و تقویم', '۴×۵ · ساعت، تاریخ‌ها، اوقات شرعی و هوا'],
  ['memo', 'یادداشت', '۴×۳ · کارت‌های جدا، باز شدن با لمس، ویرایش و حذف'],
  ['sleep', 'خاموشی', '۴×۲ · تایمر با ‎−۵ و ‎+۵، شروع و توقف'],
  ['sleepround', 'خاموشی دایره‌ای', '۲×۲ · دایره‌ی زمان با یک لمس'],
  ['rates', 'نرخ ارز', '۴×۳ · کاشی‌های ارز، طلا و ارز دیجیتال؛ تعداد و زمان بروزرسانی قابل تنظیم'],
  ['sleepfull', 'خاموشی کامل', '۴×۳ · زمان‌های آماده و گزینه‌ها'],
];

export function pushWidgetPrefs() {
  return setWidgetPrefs({ range: state.settings.widgetRange || 'today', weatherEvery: everyMin(), glass: state.settings.widgetGlass ?? 95 });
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
        const glass = state.settings.widgetGlass ?? 95;
        body.innerHTML = `<div class="pk-top"><h3>ویجت‌ها</h3></div>
          <div class="wd-set"><b>شفافیت پس‌زمینه‌ی ویجت <span class="wd-val">${fa(100 - glass)}٪</span></b><input type="range" class="wd-range" min="0" max="20" step="5" value="${100 - glass}"/><small>برای خوانایی، حداکثر ۲۰٪ مجاز است</small></div>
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
  const subs = [];
  return openLayer({
    kind: 'sheet',
    cls: 'picker up-sheet',
    html: '<div class="grab"></div><div class="up-body"></div>',
    onClose: () => subs.splice(0).forEach((h) => h.remove()),
    onMount: (l) => {
      const body = l.el.querySelector('.up-body');
      let info = null;
      const show = (html) => (body.innerHTML = `<div class="pk-top"><h3>به‌روزرسانی برنامه</h3></div>${html}`);
      const bar = (label, p = 0) => `<p class="hint up-p">${label} ${fa(p)}٪</p><div class="up-bar"><i style="width:${p}%"></i></div>`;
      const setPct = (label, p) => {
        const t = body.querySelector('.up-p');
        if (t) t.textContent = `${label} ${fa(p)}٪`;
        const b = body.querySelector('.up-bar i');
        if (b) b.style.width = p + '%';
      };
      const sz = () => fa(sizeText(info?.apkSize || 0));
      const apkBtn = () => (info?.apkUrl ? `<button class="btn ghost" data-u="apk">نصب کامل (${sz()})</button>` : '');
      const unsub = () => subs.splice(0).forEach((h) => h.remove());

      /* ----- نسخه‌ی کامل: دانلود در پس‌زمینه ----- */
      const showDownloading = (pct = 0) => {
        unsub();
        show(`<p><b>در حال دانلود نسخه‌ی تازه</b><br><small>حجم: ${sz()}</small></p>${bar('دانلود', pct)}
          <p class="hint">می‌توانید از این صفحه یا برنامه خارج شوید؛ دانلود ادامه می‌یابد و پس از پایان با یک اعلان خبر می‌دهیم تا نصب کنید.</p>`);
        subs.push(onUpdateProgress((p) => setPct('دانلود', p)));
        subs.push(onUpdateState((kind) => {
          if (kind === 'done') showReady();
          else if (kind === 'fail') showFail();
        }));
      };
      const showReady = () => {
        unsub();
        show(`<p><b>دانلود کامل شد</b><br><small>حجم: ${sz()}</small></p>
          <button class="btn primary" data-u="install">نصب روی نسخه‌ی فعلی</button>
          <p class="hint">اطلاعات و تنظیمات شما حفظ می‌شود. اگر اعلان را از دست دادید، همین‌جا دوباره می‌توانید نصب کنید.</p>`);
      };
      const showFail = () => {
        unsub();
        show('<p class="hint">دانلود قطع شد. اینترنت را بررسی کنید و دوباره تلاش کنید.</p><button class="btn primary" data-u="apk">تلاش دوباره</button>');
      };

      const run = async () => {
        unsub();
        show('<p class="hint">در حال بررسی…</p>');
        try {
          info = await checkUpdate();
        } catch {
          show('<p class="hint">اتصال به اینترنت لازم است. دوباره تلاش کنید.</p><button class="btn primary" data-u="check">بررسی دوباره</button>');
          return;
        }
        await setSettings({ updChecked: Date.now() });
        if (!info.hasNew) {
          show(`<p class="hint">نسخه‌ی شما آخرین نسخه است</p><button class="btn ghost" data-u="check">بررسی دوباره</button>`);
          return;
        }
        const notes = info.notes ? `<pre class="up-notes">${esc(info.notes)}</pre>` : '';
        if (info.kind === 'web') {
          show(`<p><b>نسخه‌ی جدید آماده است</b><br><small>به‌روزرسانی سبک · فقط ${fa(sizeText(info.bytes || 1024))} دانلود می‌شود</small></p>${notes}
            <button class="btn primary" data-u="web">بروزرسانی</button>
            <p class="hint">برنامه نیازی به نصب دوباره ندارد و اطلاعات شما حفظ می‌شود.</p>`);
          return;
        }
        // نسخه‌ی کامل: اگر قبلاً (یا هم‌اکنون) برای همین نسخه دانلود شده، همان را نشان بده
        const st = await apkStatus();
        if (st?.tag === info.tag && st.state === 'running') return showDownloading(st.pct || 0);
        if (st?.tag === info.tag && st.state === 'done') return showReady();
        show(`<p><b>نسخه‌ی جدید آماده است</b><br><small>این نسخه قابلیت‌های تازه‌ی سیستمی دارد (مثل ویجت‌ها) و باید کامل نصب شود</small></p>${notes}
          <div class="up-size"><span>حجم دانلود</span><b>${sz()}</b></div>
          <button class="btn primary" data-u="apk">دانلود (${sz()})</button>
          <p class="hint">دانلود در پس‌زمینه انجام می‌شود و با اعلان خبر می‌دهیم. روی نسخه‌ی فعلی نصب می‌شود و اطلاعات شما حفظ می‌شود.</p>`);
      };
      const doApk = async () => {
        showDownloading(0);
        try {
          await apkDownload(info.apkUrl, info.tag);
        } catch {
          showFail();
        }
      };
      const doInstall = async () => {
        try {
          await apkInstall();
          show('<p class="hint">پنجره‌ی نصب باز شد. «به‌روزرسانی» را بزنید.</p><button class="btn ghost" data-u="install">باز کردن دوباره</button>');
        } catch (err) {
          const m = String(err?.message || err);
          show(m.includes('need_permission')
            ? '<p class="hint">اجازه‌ی «نصب برنامه‌های ناشناس» را برای دفترچه روشن کنید و برگردید، سپس دوباره بزنید.</p><button class="btn primary" data-u="install">دوباره</button>'
            : '<p class="hint">فایل دانلودشده پیدا نشد. دوباره دانلود کنید.</p><button class="btn primary" data-u="apk">دانلود دوباره</button>');
        }
      };
      const doWeb = async () => {
        unsub();
        show(bar('در حال دریافت…', 0));
        subs.push(onUpdateProgress((p) => setPct('در حال دریافت…', p)));
        try {
          await webApply();
          unsub();
          show('<p class="hint">آماده شد؛ برنامه دوباره باز می‌شود…</p>');
          setTimeout(() => webReload().catch(() => {}), 350);
        } catch {
          unsub();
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
        else if (u === 'install') doInstall();
      });
    },
  });
}


/* ---------- پشتیبان‌گیری و بازیابی ---------- */
const stamp = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;
};

export async function makeBackup() {
  const data = exportData();
  const name = `Daftarche-backup-${stamp()}.json`;
  const text = JSON.stringify(data);
  if (isNative) {
    const r = await saveFileNative(name, text);
    if (r?.path) {
      await setSettings({ lastBackup: Date.now() });
      toast(`ذخیره شد: ${r.path}`, { ms: 6000 });
      return r.path;
    }
    toast('ذخیره‌ی فایل انجام نشد', { kind: 'error' });
    return '';
  }
  downloadBlob(name, text);
  await setSettings({ lastBackup: Date.now() });
  toast('فایل پشتیبان دانلود شد');
  return name;
}

export function openBackup() {
  const sm = summarizeBackup(exportData());
  const last = state.settings.lastBackup;
  return openLayer({
    kind: 'sheet',
    cls: 'picker bk-sheet',
    html: `<div class="grab"></div><div class="pk-top"><h3>پشتیبان‌گیری و بازیابی</h3></div>
      <div class="bk-sum">
        <span><b>${fa(sm.tasks + sm.undated)}</b>کار</span><span><b>${fa(sm.memos)}</b>یادداشت</span><span><b>${fa(sm.notebooks)}</b>دفترچه</span><span><b>${fa(sm.history)}</b>تاریخچه</span>
      </div>
      <p class="hint">${last ? `آخرین پشتیبان: ${fa(fmtDate(new Date(last).toISOString().slice(0, 10), { weekday: false }))}` : 'هنوز پشتیبانی نگرفته‌اید.'}</p>
      <button class="btn primary big" data-bk="save">${icon('download')}گرفتن پشتیبان</button>
      <p class="hint">${isNative ? 'فایل در پوشه‌ی «دانلودها ← Daftarche» ذخیره می‌شود و با حذف برنامه پاک نمی‌شود.' : 'فایل روی دستگاه شما دانلود می‌شود.'} پیش از حذف یا نصب دوباره‌ی برنامه حتماً پشتیبان بگیرید.</p>
      <button class="btn big" data-bk="restore">${icon('upload')}بازیابی از فایل پشتیبان</button>
      <input type="file" class="bk-file" hidden />`,
    onMount: (l) => {
      const input = l.el.querySelector('.bk-file');
      input.addEventListener('change', async () => {
        const f = input.files?.[0];
        input.value = '';
        if (!f) return;
        let data;
        try {
          data = JSON.parse(await f.text());
        } catch {
          data = null;
        }
        if (!validateBackup(data)) {
          toast('این فایل، پشتیبان دفترچه نیست', { kind: 'error' });
          return;
        }
        l.close();
        setTimeout(() => openRestorePreview(data), 350);
      });
      l.el.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-bk]')?.dataset.bk;
        if (b === 'save') {
          await makeBackup();
          l.close();
        } else if (b === 'restore') input.click();
      });
    },
  });
}

function openRestorePreview(data) {
  const sm = summarizeBackup(data);
  const live = (data.notes || []).filter((n) => n && !n.deleted);
  const nbName = Object.fromEntries((data.notebooks || []).map((n) => [n.id, n.name]));
  const items = live
    .slice()
    .sort((a, b) => (a.kind === 'memo') - (b.kind === 'memo') || String(b.date || '').localeCompare(String(a.date || '')))
    .map((n) => `<li><i class="${n.kind === 'memo' ? 'memo' : n.date ? 'task' : 'und'}"></i><b>${esc(n.title || 'بدون عنوان')}</b><small>${n.kind === 'memo' ? 'یادداشت' : n.date ? fmtDate(n.date, { weekday: false }) : 'بدون تاریخ'}${nbName[n.notebookId] ? ' · ' + esc(nbName[n.notebookId]) : ''}</small></li>`)
    .join('');
  const when = sm.when ? new Date(sm.when) : null;
  return openLayer({
    kind: 'sheet',
    cls: 'picker bk-sheet',
    html: `<div class="grab"></div><div class="pk-top"><h3>محتوای فایل پشتیبان</h3></div>
      ${when && !isNaN(when) ? `<p class="hint">گرفته‌شده در ${fa(fmtDate(when.toISOString().slice(0, 10), { weekday: false }))}، ساعت ${fa(String(when.getHours()).padStart(2, '0') + ':' + String(when.getMinutes()).padStart(2, '0'))}</p>` : ''}
      <div class="bk-sum" style="grid-template-columns:repeat(3,1fr)">
        <span><b>${fa(sm.tasks)}</b>کار تاریخ‌دار</span><span><b>${fa(sm.undated)}</b>بدون تاریخ</span><span><b>${fa(sm.memos)}</b>یادداشت</span>
        <span><b>${fa(sm.notebooks)}</b>دفترچه</span><span><b>${fa(sm.routines)}</b>تکرارشونده</span><span><b>${fa(sm.history)}</b>تاریخچه</span>
      </div>
      ${items ? `<ul class="bk-list">${items}</ul>` : '<p class="hint">این فایل کار یا یادداشتی ندارد.</p>'}
      <div class="bk-acts">
        <button class="btn primary big" data-rs="merge">افزودن به اطلاعات فعلی</button>
        <button class="btn danger" data-rs="replace">جایگزینی همه‌ی اطلاعات فعلی</button>
      </div>
      <p class="hint">«افزودن»، موارد تکراری را دوباره نمی‌سازد و چیزی از اطلاعات فعلی را پاک نمی‌کند.</p>`,
    onMount: (l) =>
      l.el.addEventListener('click', async (e) => {
        const m = e.target.closest('[data-rs]')?.dataset.rs;
        if (!m) return;
        if (m === 'replace' && !(await confirmDialog({ title: 'جایگزینی همه‌ی اطلاعات؟', text: 'اطلاعات فعلی این برنامه با محتوای فایل عوض می‌شود.', ok: 'جایگزین کن', danger: true }))) return;
        try {
          const r = await importData(data, { merge: m === 'merge' });
          closeAllLayers();
          toast(r.notes + r.notebooks === 0 ? 'همه‌ی موارد فایل از قبل در برنامه بود' : `بازیابی شد: ${fa(r.notes)} مورد و ${fa(r.notebooks)} دفترچه`, { ms: 5000 });
        } catch (err) {
          toast(err.message || 'بازیابی انجام نشد', { kind: 'error' });
        }
      }),
  });
}


/* ---------- اوقات شرعی ---------- */
export function openPrayer() {
  if (!prayerCity()) {
    toast('ابتدا شهر را انتخاب کنید');
    return openWeather(() => {});
  }
  let timer = 0;
  return openLayer({
    kind: 'sheet',
    cls: 'picker pr-sheet',
    html: '<div class="grab"></div><div class="pr-body"></div>',
    onClose: () => clearInterval(timer),
    onMount: (l) => {
      const body = l.el.querySelector('.pr-body');
      const draw = () => {
        const pt = prayerToday();
        if (!pt) return;
        const now = new Date();
        const cur = now.getHours() * 60 + now.getMinutes();
        const nx = nextPrayer(now);
        const order = [0, 1, 2, 3, 4, 5, 6];
        body.innerHTML = `<div class="pk-top"><h3>اوقات شرعی</h3><button class="btn ghost sm" data-q="city">تغییر شهر</button></div>
          <p class="hint">${esc(pt.city.name)} · ${esc(pt.city.province)} — ${fa(fmtDate(todayISO(), { year: false }))}</p>
          <div class="pr-next"><small>تا ${nx.name}</small><b>${fa(hm(nx.at))}</b><span>${leftText(nx.left)} مانده</span></div>
          <ul class="pr-list">${order.map((i) => {
            const m = pt.day[i];
            const cls = i === nx.i && !nx.tomorrow ? 'next' : m < cur ? 'past' : '';
            return `<li class="${cls} ${i === 3 || i === 5 ? 'sub-t' : ''}"><span>${PRAYER_NAMES[i]}</span><b>${fa(hm(m))}</b></li>`;
          }).join('')}</ul>
          <div class="srow pr-wsw"><div><b>نمایش در ویجت</b><small>ردیف اوقات شرعی و شمارش معکوس در ویجت هوا و تقویم</small></div>${switchEl(state.settings.prayerWidget !== false, 'data-q="pw"')}</div>
          <p class="hint">محاسبه روی دستگاه و بدون اینترنت، با روش مؤسسه‌ی ژئوفیزیک دانشگاه تهران (مذهب جعفری). نیمه‌شب شرعی میانه‌ی غروب تا اذان صبح است. شهر همان شهر هواشناسی است.</p>`;
      };
      draw();
      timer = setInterval(draw, 30000);
      l.el.addEventListener('click', (e) => {
        const pw = e.target.closest('[data-q="pw"]');
        if (pw) {
          const on = state.settings.prayerWidget === false;
          pw.classList.toggle('on', on);
          pw.setAttribute('aria-checked', String(on));
          setSettings({ prayerWidget: on });
          toast(on ? 'اوقات شرعی روی ویجت نمایش داده می‌شود' : 'اوقات شرعی از ویجت برداشته شد', { kind: 'info' });
          return;
        }
        if (e.target.closest('[data-q="city"]')) {
          l.close();
          setTimeout(() => openWeather(() => {}), 250);
        }
      });
    },
  });
}
