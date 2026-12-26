/* منو، جست‌وجو، یادداشت سریع و حالت تمرکز */
import { openWidgets, openBackup } from './sheets.js';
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
    ['quick', 'یادداشت سریع', 'bolt', 'ثبت فوری یک فکر'],
    ['search', 'جست‌وجو', 'search', 'در همه‌ی یادداشت‌ها'],
    ['widgets', 'ویجت‌ها', 'widget', 'کارها و هوا روی صفحه‌ی اصلی'],
    ['#/reminders', 'یادآورها', 'bell', ''],
    ['#/history', 'تاریخچه', 'check', 'کارهای انجام‌شده و حذف‌شده'],
    ['backup', 'پشتیبان‌گیری', 'download', 'پشتیبان و بازیابی از فایل'],
    ['#/trash', 'سطل زباله', 'trash', ''],
    ['#/settings', 'تنظیمات', 'settings', ''],
    ...(isNative ? [['test', 'آزمایش اعلان یادآور', 'bell', 'پس از ۵ ثانیه نمایش می‌دهد']] : []),
  ];
  return openLayer({
    kind: 'drawer',
    html: `<div class="dr-head"><img src="icons/logo.png" width="64" height="64" alt=""/><div><b>دفترچه</b><small>همه‌چیز فقط روی دستگاه شما</small></div></div>
      <nav class="dr-nav">${items
        .map(([go, t, ic, sub]) => `<button class="dr-item" data-go="${go}"><span class="dr-ic">${icon(ic)}</span><div><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</div></button>`)
        .join('')}
        ${canInstall ? `<button class="dr-item" data-go="install"><span class="dr-ic">${icon('phone')}</span><div><b>نصب برنامه</b><small>افزودن به صفحه‌ی اصلی</small></div></button>` : ''}
      </nav>
      <div class="dr-foot"><button class="btn ghost sm" data-go="theme">${icon(state.settings.theme === 'ice' ? 'moon' : 'sun')}تغییر تم</button></div>`,
    onMount: (l) =>
      l.el.addEventListener('click', (e) => {
        const go = e.target.closest('[data-go]')?.dataset.go;
        if (!go) return;
        l.close();
        setTimeout(() => {
          if (go.startsWith('#')) location.hash = go;
          else if (go === 'quick') openQuick();
          else if (go === 'search') openSearch();
          else if (go === 'test') testNative().then(() => toast('تا ۵ ثانیه‌ی دیگر اعلان می‌آید'));
          else if (go === 'theme') onTheme();
          else if (go === 'widgets') openWidgets();
          else if (go === 'backup') openBackup();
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
          if (n.deleted || n.kind === 'memo') continue;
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
                return `<article class="sr-item" data-note="${n.id}" style="--nc:${n.color || nb?.color || '#2f7df6'}"><i class="ncard-bar"></i>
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
