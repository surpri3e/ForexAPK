/* یادداشت‌های ساده: فقط عنوان و متن، بدون تاریخ و یادآور */
import { icon } from '../ui/icons.js';
import { emptyState } from '../ui/components.js';
import { openLayer, toast } from '../ui/layers.js';
import { esc, fa, normFa } from '../core/util.js';
import { relDate } from '../core/jalali.js';
import { state, newNote, saveNote, mutateNote, trashNote, getNote, NOTE_COLORS } from '../core/store.js';

export const isMemo = (n) => n.kind === 'memo';
export const memoState = { q: '' };

const memos = () =>
  state.notes
    .filter((n) => isMemo(n) && !n.deleted)
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.updatedAt || 0) - (a.updatedAt || 0));

const day = (ms) => {
  const d = new Date(ms);
  return relDate(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
};

export const memosView = {
  render() {
    const q = normFa(memoState.q.trim());
    const list = memos().filter((n) => !q || normFa(n.title).includes(q) || normFa(n.body).includes(q));
    const card = (n) => `<article class="memo ${n.color ? 'tint' : ''}" data-act="memo-open" data-id="${n.id}" style="--mc:${n.color || 'transparent'}">
        ${n.pinned ? `<span class="memo-pin">${icon('pin')}</span>` : ''}
        ${n.title ? `<h3>${esc(n.title)}</h3>` : ''}
        <p>${esc(n.body.slice(0, 220))}</p>
        <small>${day(n.updatedAt || n.createdAt)}</small></article>`;
    const left = [], right = [];
    list.forEach((n, i) => (i % 2 ? right : left).push(card(n)));
    return `<section class="memov view-in">
      <header class="topbar">
        <button class="icon-btn glass-btn" data-act="menu" aria-label="منو">${icon('menu')}</button>
        <h1 class="page-title">یادداشت‌ها</h1>
        <button class="icon-btn glass-btn" data-act="memo-new" aria-label="یادداشت جدید">${icon('plus')}</button>
      </header>
      <div class="memo-search">${icon('search')}<input id="memo-q" placeholder="جست‌وجو در یادداشت‌ها" value="${esc(memoState.q)}" autocomplete="off"/></div>
      ${list.length ? `<div class="memo-cols"><div>${left.join('')}</div><div>${right.join('')}</div></div>` : emptyState({ ic: 'edit', title: q ? 'چیزی پیدا نشد' : 'هنوز یادداشتی ندارید', text: q ? '' : 'با دکمه‌ی + هر چیزی را سریع بنویسید؛ بدون تاریخ و یادآور' })}
    </section>`;
  },
  mount(root, rerender) {
    const inp = root.querySelector('#memo-q');
    let t;
    inp?.addEventListener('input', () => {
      memoState.q = inp.value;
      clearTimeout(t);
      t = setTimeout(() => {
        rerender();
        const i = document.querySelector('#memo-q');
        i?.focus();
        i?.setSelectionRange(i.value.length, i.value.length);
      }, 220);
    });
  },
};

/** ویرایشگر یادداشت ساده */
export function openMemo(id) {
  const existing = id ? getNote(id) : null;
  const draft = existing ? { ...existing } : newNote({ kind: 'memo', date: '', notebookId: '', reminder: { on: false, time: '', daysBefore: 0 } });
  let dirty = false;
  return openLayer({
    kind: 'sheet',
    cls: 'memo-ed',
    html: `<div class="grab"></div>
      <div class="me-top"><button class="icon-btn ${draft.pinned ? 'on' : ''}" data-m="pin" aria-label="سنجاق">${icon('pin')}</button>
        <span class="grow"></span>
        ${existing ? `<button class="icon-btn danger-i" data-m="del" aria-label="حذف">${icon('trash')}</button>` : ''}
        <button class="btn primary sm" data-m="save">ذخیره</button></div>
      <input class="me-title" placeholder="عنوان (اختیاری)" maxlength="80" value="${esc(draft.title)}"/>
      <textarea class="me-body" placeholder="بنویسید…" rows="8">${esc(draft.body)}</textarea>
      <div class="me-colors">${NOTE_COLORS.map((c) => `<button class="mc ${draft.color === c.v ? 'on' : ''}" data-color="${c.v}" style="--c:${c.v || 'transparent'}" aria-label="${c.n}"></button>`).join('')}</div>`,
    onMount: (l) => {
      const el = l.el;
      const t = el.querySelector('.me-title');
      const b = el.querySelector('.me-body');
      setTimeout(() => (existing ? null : b.focus()), 280);
      t.addEventListener('input', () => ((draft.title = t.value), (dirty = true)));
      b.addEventListener('input', () => ((draft.body = b.value), (dirty = true)));
      const finish = async () => {
        if (!draft.title.trim() && !draft.body.trim()) {
          if (existing) await trashNote(existing.id);
          return;
        }
        draft.updatedAt = Date.now();
        await saveNote(draft);
      };
      el.addEventListener('click', async (e) => {
        const m = e.target.closest('[data-m]')?.dataset.m;
        const c = e.target.closest('[data-color]');
        if (c) {
          draft.color = c.dataset.color;
          dirty = true;
          el.querySelectorAll('.mc').forEach((x) => x.classList.toggle('on', x === c));
        } else if (m === 'pin') {
          draft.pinned = !draft.pinned;
          dirty = true;
          e.target.closest('[data-m]').classList.toggle('on', draft.pinned);
        } else if (m === 'save') {
          await finish();
          dirty = false;
          l.close();
        } else if (m === 'del') {
          await trashNote(existing.id);
          dirty = false;
          l.close();
          toast('به سطل زباله رفت');
        }
      });
      l.onClose = () => {
        if (dirty) finish();
      };
    },
  });
}
