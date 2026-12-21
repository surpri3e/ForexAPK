/* منو، جست‌وجو، یادداشت سریع و حالت تمرکز */
import { openLayer, toast, closeAllLayers } from '../ui/layers.js';
import { icon } from '../ui/icons.js';
import { ring } from '../ui/components.js';
import { esc, fa, normFa, vibrate } from '../core/util.js';
import { todayISO, addDays, relDate, fmtDate } from '../core/jalali.js';
import { state, newNote, saveNote, getNote, setSettings, getNotebook } from '../core/store.js';
import { agendaOn, isDone, setDone, isLive } from '../core/agenda.js';
import { chime } from '../core/reminders.js';
import { isNative, testNative } from '../core/native.js';
import { openEditor } from './editor.js';

/* ---------- منوی کناری ---------- */
export function openMenu({ canInstall, onTheme, onInstall }) {
  const items = [
    ['focus', 'حالت تمرکز', 'focus', 'تمرکز عمیق روی یک کار'],
    ['quick', 'یادداشت سریع', 'bolt', 'ثبت فوری یک فکر'],
    ['search', 'جست‌وجو', 'search', 'در همه‌ی یادداشت‌ها'],
    ['#/stats', 'آمار و پیشرفت', 'chart', 'هفتگی و ماهانه'],
    ['#/archive', 'آرشیو', 'archive', ''],
    ['#/trash', 'سطل زباله', 'trash', ''],
    ['#/settings', 'تنظیمات و پشتیبان‌گیری', 'settings', ''],
    ...(isNative ? [['test', 'آزمایش اعلان یادآور', 'bell', 'پس از ۵ ثانیه نمایش می‌دهد']] : []),
  ];
  return openLayer({
    kind: 'drawer',
    html: `<div class="dr-head"><img src="icons/icon.svg" width="64" height="64" alt=""/><div><b>دفترچه</b><small>همه‌چیز فقط روی دستگاه شما</small></div></div>
      <nav class="dr-nav">${items
        .map(([go, t, ic, sub]) => `<button class="dr-item" data-go="${go}"><span class="dr-ic">${icon(ic)}</span><div><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</div></button>`)
        .join('')}
        ${canInstall ? `<button class="dr-item" data-go="install"><span class="dr-ic">${icon('phone')}</span><div><b>نصب برنامه</b><small>افزودن به صفحه‌ی اصلی</small></div></button>` : ''}
      </nav>
      <div class="dr-foot"><button class="btn ghost sm" data-go="theme">${icon(state.settings.theme === 'paper' ? 'moon' : 'sun')}تغییر تم</button></div>`,
    onMount: (l) =>
      l.el.addEventListener('click', (e) => {
        const go = e.target.closest('[data-go]')?.dataset.go;
        if (!go) return;
        l.close();
        setTimeout(() => {
          if (go.startsWith('#')) location.hash = go;
          else if (go === 'focus') openFocus();
          else if (go === 'quick') openQuick();
          else if (go === 'search') openSearch();
          else if (go === 'test') testNative().then(() => toast('تا ۵ ثانیه‌ی دیگر اعلان می‌آید'));
          else if (go === 'theme') onTheme();
          else if (go === 'install') onInstall();
        }, 120);
      }),
  });
}

/* ---------- یادداشت سریع ---------- */
export function openQuick() {
  let when = 'today';
  let nbId = state.notebooks[0]?.id;
  return openLayer({
    kind: 'sheet',
    cls: 'quick',
    html: `<div class="grab"></div><div class="pk-top"><h3>یادداشت سریع</h3></div>
      <textarea class="paper-area qn" rows="3" placeholder="چه چیزی به ذهنتان رسید؟ (خط اول، عنوان می‌شود)"></textarea>
      <div class="chips" id="q-when">
        <button class="chip on" data-w="today">امروز</button><button class="chip" data-w="tomorrow">فردا</button><button class="chip" data-w="none">بدون تاریخ</button>
      </div>
      <div class="chips scroll" id="q-nb">${state.notebooks.map((nb, i) => `<button class="chip nbchip ${i === 0 ? 'on' : ''}" data-nb="${nb.id}" style="--c:${nb.color}">${icon(nb.icon)}${esc(nb.name)}</button>`).join('')}</div>
      <div class="pk-actions"><button class="btn ghost" data-q="more">جزئیات بیشتر</button><button class="btn primary grow" data-q="ok">${icon('check')}ذخیره</button></div>`,
    onMount: (l) => {
      const ta = l.el.querySelector('.qn');
      setTimeout(() => ta.focus(), 350);
      const build = () => {
        const lines = ta.value.trim().split('\n');
        const title = (lines.shift() || '').slice(0, 100);
        return newNote({
          title,
          body: lines.join('\n').trim(),
          notebookId: nbId,
          date: when === 'today' ? todayISO() : when === 'tomorrow' ? addDays(todayISO(), 1) : '',
        });
      };
      ta.addEventListener('keydown', (e) => (e.ctrlKey || e.metaKey) && e.key === 'Enter' && l.el.querySelector('[data-q="ok"]').click());
      l.el.addEventListener('click', async (e) => {
        const w = e.target.closest('[data-w]');
        if (w) {
          when = w.dataset.w;
          l.el.querySelectorAll('#q-when .chip').forEach((c) => c.classList.toggle('on', c === w));
        }
        const nb = e.target.closest('[data-nb]');
        if (nb) {
          nbId = nb.dataset.nb;
          l.el.querySelectorAll('#q-nb .chip').forEach((c) => c.classList.toggle('on', c === nb));
        }
        const q = e.target.closest('[data-q]')?.dataset.q;
        if (q === 'ok') {
          if (!ta.value.trim()) return toast('چیزی بنویسید', { kind: 'error' });
          await saveNote(build());
          toast('یادداشت سریع ذخیره شد');
          l.close();
        }
        if (q === 'more') {
          const n = build();
          l.close();
          setTimeout(() => openEditor({ date: n.date, notebookId: nbId, noDraft: true, preset: n }), 200);
        }
      });
    },
  });
}

/* ---------- جست‌وجو ---------- */
export function openSearch() {
  const hl = (text, q) => {
    const t = esc(text);
    if (!q) return t;
    const i = normFa(text).indexOf(q);
    if (i < 0 || normFa(text).length !== text.length) return t;
    return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
  };
  return openLayer({
    kind: 'full',
    cls: 'searchl',
    html: `<div class="sr-bar"><button class="icon-btn" data-act="close" aria-label="بستن">${icon('arrowR')}</button>
        <div class="sr-field">${icon('search')}<input id="sr-in" placeholder="جست‌وجو در یادداشت‌ها…" autocomplete="off" /></div></div>
      <div class="sr-res" id="sr-res"></div>`,
    onMount: (l) => {
      const input = l.el.querySelector('#sr-in');
      const res = l.el.querySelector('#sr-res');
      setTimeout(() => input.focus(), 300);
      const run = () => {
        const q = normFa(input.value.trim());
        if (!q) {
          res.innerHTML = `<div class="empty"><div class="empty-ic">${icon('search')}</div><h4>جست‌وجوی سریع</h4><p>عنوان، متن یا کارهای زیرمجموعه را جست‌وجو کنید</p></div>`;
          return;
        }
        const out = [];
        for (const n of state.notes) {
          if (n.deleted) continue;
          const tt = normFa(n.title).includes(q);
          const bb = normFa(n.body).includes(q);
          const cc = n.checklist?.find((c) => normFa(c.text).includes(q));
          if (tt || bb || cc) out.push({ n, score: (tt ? 3 : 0) + (bb ? 1 : 0) + (cc ? 1 : 0) + (n.pinned ? 0.5 : 0), snip: cc && !tt && !bb ? cc.text : n.body });
        }
        out.sort((a, b) => b.score - a.score || (b.n.updatedAt || 0) - (a.n.updatedAt || 0));
        res.innerHTML = out.length
          ? `<p class="sr-count">${fa(out.length)} نتیجه</p>` +
            out
              .slice(0, 60)
              .map(({ n, snip }) => {
                const nb = getNotebook(n.notebookId);
                const i = Math.max(0, normFa(snip || '').indexOf(q) - 20);
                const sn = (snip || '').slice(i, i + 90);
                return `<article class="sr-item" data-note="${n.id}" style="--nc:${n.color || nb?.color || '#8b5cf6'}"><i class="ncard-bar"></i>
                  <h4>${hl(n.title || 'بدون عنوان', q)}${n.archived ? '<em>آرشیو</em>' : ''}</h4>
                  ${sn ? `<p>${hl(sn, q)}</p>` : ''}
                  <div class="tr-meta">${n.date ? `<span class="mt">${icon('calendar')}${relDate(n.date)}</span>` : ''}${nb ? `<span class="mt nbtag" style="--c:${nb.color}">${esc(nb.name)}</span>` : ''}</div></article>`;
              })
              .join('')
          : `<div class="empty"><div class="empty-ic">${icon('search')}</div><h4>نتیجه‌ای پیدا نشد</h4><p>عبارت دیگری را امتحان کنید</p></div>`;
      };
      run();
      input.addEventListener('input', run);
      l.el.addEventListener('click', (e) => {
        if (e.target.closest('[data-act="close"]')) return l.close();
        const it = e.target.closest('.sr-item');
        if (it) {
          const id = it.dataset.note;
          l.close();
          setTimeout(() => openEditor({ id }), 200);
        }
      });
    },
  });
}

/* ---------- حالت تمرکز ---------- */
export function openFocus(preset = {}) {
  const today = todayISO();
  const tasks = agendaOn(state.notes, today).filter((o) => !isDone(o.note, o.date));
  let sel = preset.noteId ? `${preset.noteId}@${preset.date || today}` : tasks[0] ? `${tasks[0].note.id}@${tasks[0].date}` : '';
  let mode = 'focus';
  let total = state.settings.focusMin * 60;
  let remain = total;
  let running = false;
  let endAt = 0;
  let timer;
  let elapsedLogged = 0;
  let wake;
  const logElapsed = () => {
    if (mode !== 'focus') return;
    const done = Math.floor((total - remain) / 60) - elapsedLogged;
    if (done > 0) {
      const log = { ...(state.settings.focusLog || {}) };
      log[today] = (log[today] || 0) + done;
      elapsedLogged += done;
      setSettings({ focusLog: log });
    }
  };
  const label = () => (mode === 'focus' ? 'تمرکز' : 'استراحت');
  const mmss = (s) => fa(`${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`);

  return openLayer({
    kind: 'full',
    cls: 'focusl',
    html: `<div class="fc-bar"><button class="icon-btn" data-act="close" aria-label="بستن">${icon('x')}</button><h3>حالت تمرکز</h3><span style="width:44px"></span></div>
      <div class="fc-body">
        <div class="fc-modes"><button data-m="focus" class="on">تمرکز</button><button data-m="break">استراحت</button></div>
        <div class="fc-ring" id="fc-ring"></div>
        <div class="fc-task" id="fc-task"></div>
        <div class="fc-ctrl">
          <button class="icon-btn lg" data-fc="reset" aria-label="از اول">${icon('reset')}</button>
          <button class="fc-play" data-fc="toggle" aria-label="شروع">${icon('play')}</button>
          <button class="icon-btn lg" data-fc="minus" aria-label="کم کردن ۵ دقیقه">${icon('chevD')}</button>
        </div>
        <div class="fc-hint">با دکمه‌ی پایین می‌توانید مدت را ۵ دقیقه کم کنید</div>
      </div>`,
    onClose: () => {
      clearInterval(timer);
      logElapsed();
      wake?.release?.();
    },
    onMount: (l) => {
      const q = (s) => l.el.querySelector(s);
      const paint = () => {
        const pct = ((total - remain) / total) * 100;
        q('#fc-ring').innerHTML = ring({ pct, size: 260, stroke: 14, center: `<b class="fc-time">${mmss(remain)}</b>`, sub: label(), cls: mode === 'break' ? 'brk' : '' });
        q('[data-fc="toggle"]').innerHTML = icon(running ? 'pause' : 'play');
        l.el.classList.toggle('running', running);
        l.el.querySelectorAll('[data-m]').forEach((b) => b.classList.toggle('on', b.dataset.m === mode));
      };
      const paintTask = () => {
        q('#fc-task').innerHTML = tasks.length
          ? `<div class="chips scroll">${tasks.map((o) => `<button class="chip ${sel === `${o.note.id}@${o.date}` ? 'on' : ''}" data-t="${o.note.id}@${o.date}">${esc(o.note.title || 'بدون عنوان')}</button>`).join('')}</div>`
          : '<div class="fc-free">کاری برای امروز ندارید؛ فقط تمرکز کنید</div>';
      };
      const tickFn = () => {
        remain = Math.max(0, Math.round((endAt - Date.now()) / 1000));
        if (remain <= 0) return finish();
        paint();
      };
      const finish = () => {
        clearInterval(timer);
        running = false;
        remain = 0;
        logElapsed();
        chime();
        vibrate([200, 100, 200, 100, 300]);
        paint();
        const isFocus = mode === 'focus';
        q('.fc-body').insertAdjacentHTML('beforeend', `<div class="fc-done glass"><b>${isFocus ? 'جلسه‌ی تمرکز تمام شد ✦' : 'استراحت تمام شد'}</b>
          <div class="dlg-actions">${isFocus && sel ? '<button class="btn primary" data-fc="markdone">کار انجام شد</button>' : ''}<button class="btn ${isFocus && sel ? '' : 'primary'}" data-fc="next">${isFocus ? 'شروع استراحت' : 'دور تازه'}</button></div></div>`);
      };
      const setMode = (m) => {
        mode = m;
        total = (m === 'focus' ? state.settings.focusMin : state.settings.breakMin) * 60;
        remain = total;
        running = false;
        elapsedLogged = 0;
        clearInterval(timer);
        q('.fc-done')?.remove();
        paint();
      };
      paint();
      paintTask();
      l.el.addEventListener('click', async (e) => {
        if (e.target.closest('[data-act="close"]')) return l.close();
        const m = e.target.closest('[data-m]');
        if (m) return setMode(m.dataset.m);
        const t = e.target.closest('[data-t]');
        if (t) {
          sel = t.dataset.t;
          return paintTask();
        }
        const fc = e.target.closest('[data-fc]')?.dataset.fc;
        if (!fc) return;
        if (fc === 'toggle') {
          if (remain <= 0) return;
          running = !running;
          if (running) {
            endAt = Date.now() + remain * 1000;
            timer = setInterval(tickFn, 250);
            try { wake = await navigator.wakeLock?.request('screen'); } catch {}
          } else {
            clearInterval(timer);
            logElapsed();
          }
          paint();
        }
        if (fc === 'reset') setMode(mode);
        if (fc === 'minus' && !running) {
          total = Math.max(300, total - 300);
          remain = total;
          paint();
        }
        if (fc === 'next') setMode(mode === 'focus' ? 'break' : 'focus');
        if (fc === 'markdone' && sel) {
          const [id, date] = sel.split('@');
          const n = getNote(id);
          if (n) {
            setDone(n, date, true);
            await saveNote(n);
            toast('کار انجام‌شده ثبت شد');
          }
          const i = tasks.findIndex((o) => o.note.id === id);
          if (i >= 0) tasks.splice(i, 1);
          sel = tasks[0] ? `${tasks[0].note.id}@${tasks[0].date}` : '';
          paintTask();
          q('.fc-done')?.remove();
        }
      });
    },
  });
}
