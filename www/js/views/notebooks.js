/* دفترچه‌ها: فهرست جلدها، فهرست یادداشت‌های هر دفترچه، ویرایش دفترچه */
import { icon } from '../ui/icons.js';
import { notebookCover, noteCard, emptyState } from '../ui/components.js';
import { openLayer, confirmDialog, toast } from '../ui/layers.js';
import { esc, fa } from '../core/util.js';
import { todayISO, relDate, addDays } from '../core/jalali.js';
import { state, getNotebook, newNotebook, saveNotebook, deleteNotebook, NB_COLORS, NB_ICONS, NB_COVERS } from '../core/store.js';
import { isLive, occursOn, isDone } from '../core/agenda.js';

export const nbFilter = { v: 'all' };
const FILTERS = [['all', 'همه'], ['today', 'امروز'], ['upcoming', 'پیش‌رو'], ['nodate', 'بدون تاریخ'], ['done', 'انجام‌شده'], ['pinned', 'سنجاق‌شده']];

export const notebooksView = {
  render() {
    const live = state.notes.filter(isLive);
    const counts = {};
    live.forEach((n) => (counts[n.notebookId] = (counts[n.notebookId] || 0) + 1));
    return `<section class="nbv view-in">
      <header class="topbar">
        <button class="icon-btn glass-btn" data-act="menu" aria-label="منو">${icon('menu')}</button>
        <h1 class="page-title">دفترچه‌ها</h1>
        <button class="icon-btn glass-btn" data-act="search" aria-label="جست‌وجو">${icon('search')}</button>
      </header>
      <a class="glass all-card" href="#/notebook/all">
        <span class="ac-ic">${icon('list')}</span>
        <div><b>همه یادداشت‌ها</b><small>${fa(live.length)} یادداشت در ${fa(state.notebooks.length)} دفترچه</small></div>${icon('chevL', 'dim')}
      </a>
      <div class="shelf">
        ${state.notebooks.map((nb) => notebookCover(nb, { count: counts[nb.id] || 0 })).join('')}
        <button class="cover cv-new" data-act="new-nb"><div class="cv-emblem">${icon('plus')}</div><div class="cv-title">دفترچه جدید</div></button>
      </div>
    </section>`;
  },
};

/* ---------- گروه‌بندی یادداشت‌ها بر اساس زمان ---------- */
function anchor(n, today) {
  if (!n.date) return '';
  if (!n.repeat || n.repeat.type === 'none') return n.date;
  for (let i = 0, d = today; i < 400; i++, d = addDays(d, 1)) if (occursOn(n, d)) return d;
  return n.date;
}

export function groupNotes(notes, today = todayISO()) {
  const pinned = [], todayG = [], upcoming = [], nodate = [], past = [];
  for (const n of notes) {
    const a = anchor(n, today);
    const item = { n, a };
    if (n.pinned) pinned.push(item);
    else if (!a) nodate.push(item);
    else if (a === today) todayG.push(item);
    else if (a > today) upcoming.push(item);
    else past.push(item);
  }
  const byTime = (x, y) => x.a.localeCompare(y.a) || (x.n.start || '99').localeCompare(y.n.start || '99');
  pinned.sort(byTime); todayG.sort(byTime); upcoming.sort(byTime);
  past.sort((x, y) => y.a.localeCompare(x.a) || (x.n.start || '').localeCompare(y.n.start || ''));
  nodate.sort((x, y) => y.n.createdAt - x.n.createdAt);
  return [['سنجاق‌شده', pinned, 'pin'], ['امروز', todayG, 'sparkle'], ['پیش‌رو', upcoming, 'calendar'], ['بدون تاریخ', nodate, 'bookmark'], ['گذشته', past, 'clock']].filter((g) => g[1].length);
}

export const notebookDetail = {
  render(id) {
    const all = id === 'all';
    const nb = all ? null : getNotebook(id);
    if (!all && !nb) return `<section class="view-in">${emptyState({ title: 'این دفترچه پیدا نشد', action: '<a class="btn primary" href="#/notebooks">بازگشت</a>' })}</section>`;
    const today = todayISO();
    let notes = state.notes.filter((n) => isLive(n) && (all || n.notebookId === id));
    const total = notes.length;
    const f = nbFilter.v;
    if (f === 'today') notes = notes.filter((n) => occursOn(n, today));
    else if (f === 'upcoming') notes = notes.filter((n) => n.date && (anchor(n, today) > today));
    else if (f === 'nodate') notes = notes.filter((n) => !n.date);
    else if (f === 'done') notes = notes.filter((n) => n.date && isDone(n, n.date));
    else if (f === 'pinned') notes = notes.filter((n) => n.pinned);
    const groups = groupNotes(notes, today);
    return `<section class="nbd view-in" ${nb ? `style="--nb:${nb.color}"` : ''}>
      <header class="topbar">
        <a class="icon-btn glass-btn" href="#/notebooks" aria-label="بازگشت">${icon('arrowR')}</a>
        <h1 class="page-title">${nb ? esc(nb.name) : 'همه یادداشت‌ها'}</h1>
        ${nb ? `<button class="icon-btn glass-btn" data-act="edit-nb" data-nb="${nb.id}" aria-label="ویرایش دفترچه">${icon('edit')}</button>` : `<button class="icon-btn glass-btn" data-act="search" aria-label="جست‌وجو">${icon('search')}</button>`}
      </header>
      <div class="chips scroll filt">${FILTERS.map(([v, l]) => `<button class="chip ${f === v ? 'on' : ''}" data-act="nb-filter" data-v="${v}">${l}</button>`).join('')}</div>
      ${
        groups.length
          ? groups
              .map(
                ([title, items, ic]) => `<div class="grp"><h3>${icon(ic)}${title}<em>${fa(items.length)}</em></h3>
            ${items.map(({ n, a }) => noteCard(n, a && a !== today ? relDate(a, today) : a ? 'امروز' : '')).join('')}</div>`
              )
              .join('')
          : emptyState({
              ic: 'quill',
              title: total ? 'موردی با این فیلتر نیست' : 'هنوز یادداشتی ندارید',
              text: total ? '' : 'اولین یادداشت این دفترچه را بنویسید',
              action: total ? '' : `<button class="btn primary" data-act="new-in-nb" data-nb="${nb?.id || ''}">${icon('plus')}یادداشت جدید</button>`,
            })
      }
    </section>`;
  },
};

/* ---------- ویرایش / ساخت دفترچه ---------- */
export function openNotebookEditor(id) {
  const existing = id ? getNotebook(id) : null;
  const d = existing ? { ...existing } : newNotebook({ color: NB_COLORS[state.notebooks.length % NB_COLORS.length] });
  const preview = () => notebookCover(d).replace('data-act="open-nb"', '');
  const body = () => `
    <div class="nbe-prev" id="nbe-prev">${preview()}</div>
    <div class="ed-sec"><label>نام</label><input class="field" name="name" value="${esc(d.name)}" maxlength="40" placeholder="نام دفترچه" autocomplete="off"/></div>
    <div class="ed-sec"><label>رنگ</label><div class="swatches">${NB_COLORS.map((c) => `<button type="button" class="sw-c ${c === d.color ? 'on' : ''}" data-color="${c}" style="--c:${c}"></button>`).join('')}</div></div>
    <div class="ed-sec"><label>آیکون</label><div class="icon-grid">${NB_ICONS.map((i) => `<button type="button" class="ig ${i === d.icon ? 'on' : ''}" data-icon="${i}">${icon(i)}</button>`).join('')}</div></div>
    <div class="ed-sec"><label>جلد</label><div class="chips scroll">${Object.entries(NB_COVERS).map(([k, l]) => `<button type="button" class="chip ${k === d.cover ? 'on' : ''}" data-cover="${k}">${l}</button>`).join('')}</div></div>`;
  openLayer({
    kind: 'sheet',
    cls: 'nbe',
    html: `<div class="grab"></div><div class="pk-top"><h3>${existing ? 'ویرایش دفترچه' : 'دفترچه جدید'}</h3></div>
      <div class="nbe-scroll" id="nbe-body">${body()}</div>
      <div class="pk-actions">${existing && state.notebooks.length > 1 ? '<button class="btn ghost danger-t" data-q="del">حذف</button>' : ''}<button class="btn primary grow" data-q="ok">${existing ? 'ذخیره' : 'ساخت دفترچه'}</button></div>`,
    onMount: (l) => {
      const nameEl = () => l.el.querySelector('[name="name"]');
      const refresh = () => {
        d.name = nameEl().value;
        l.el.querySelector('#nbe-body').innerHTML = body();
        nameEl().addEventListener('input', live);
      };
      const live = () => {
        d.name = nameEl().value;
        l.el.querySelector('#nbe-prev').innerHTML = preview();
      };
      nameEl().addEventListener('input', live);
      l.el.addEventListener('click', async (e) => {
        const c = e.target.closest('[data-color],[data-icon],[data-cover]');
        if (c) {
          if (c.dataset.color) d.color = c.dataset.color;
          if (c.dataset.icon) d.icon = c.dataset.icon;
          if (c.dataset.cover) d.cover = c.dataset.cover;
          return refresh();
        }
        const q = e.target.closest('[data-q]')?.dataset.q;
        if (q === 'ok') {
          d.name = nameEl().value.trim();
          if (!d.name) return toast('نام دفترچه را بنویسید', { kind: 'error' });
          await saveNotebook(d);
          toast(existing ? 'دفترچه ذخیره شد' : 'دفترچه ساخته شد');
          l.close();
        }
        if (q === 'del') {
          if (!(await confirmDialog({ title: `حذف «${d.name}»؟`, text: 'یادداشت‌های این دفترچه به سطل زباله می‌روند و تا ۳۰ روز قابل بازیابی‌اند.', ok: 'حذف دفترچه', danger: true }))) return;
          await deleteNotebook(d.id);
          l.close();
          location.hash = '#/notebooks';
          toast('دفترچه حذف شد');
        }
      });
    },
  });
}
