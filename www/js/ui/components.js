/* اجزای تکرارشونده‌ی رابط کاربری */
import { icon } from './icons.js';
import { esc, fa, faTime, faPct, hexA } from '../core/util.js';
import { isDone, isRoutine, subProgress, PRIORITIES, REPEATS } from '../core/agenda.js';
import { getNotebook } from '../core/store.js';
import { coverImage, IMG } from './art.js';

let ringSeq = 0;

/** حلقه‌ی پیشرفت با درخشش */
export function ring({ pct = 0, size = 160, stroke = 12, center = '', sub = '', cls = '' }) {
  const id = `rg${++ringSeq}`;
  const r = (size - stroke) / 2 - 2;
  const c = 2 * Math.PI * r;
  const off = c * (1 - Math.min(100, Math.max(0, pct)) / 100);
  return `<div class="ring ${cls}" style="--s:${size}px">
    <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">
      <defs>
        <linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7db8ff"/><stop offset=".55" stop-color="#2f7df6"/><stop offset="1" stop-color="#34d399"/></linearGradient>
        <filter id="${id}b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
      </defs>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--ring-track)" stroke-width="${stroke}"/>
      <circle class="ring-glow" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="url(#${id})" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}" filter="url(#${id}b)" transform="rotate(-90 ${size / 2} ${size / 2})" opacity=".8"/>
      <circle class="ring-arc" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="url(#${id})" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}" transform="rotate(-90 ${size / 2} ${size / 2})" style="--c:${c};--o:${off}"/>
    </svg>
    <div class="ring-c">${center || `<b>${faPct(pct)}</b>`}${sub ? `<small>${esc(sub)}</small>` : ''}</div>
  </div>`;
}

export const priorityIcon = (p) => (p === 'urgent' ? icon('alert') : p === 'important' ? icon('star') : '');

/** ردیف کار در کاغذ برنامه‌ی روز */
export function taskRow(o, { showDate = false, today } = {}) {
  const { note: n, date } = o;
  const done = isDone(n, date);
  const sp = subProgress(n, date);
  const nb = getNotebook(n.notebookId);
  const col = n.color || nb?.color || 'var(--accent-2)';
  const rt = isRoutine(n);
  const time = n.start ? `<time class="tr-time"><b>${faTime(n.start)}</b>${n.end ? `<small>${faTime(n.end)}</small>` : ''}</time>` : '';
  return `<li class="trow ${done ? 'done' : ''} ${rt ? 'routine' : ''} p-${n.priority || 'normal'}" style="--nc:${col}" data-note="${n.id}" data-date="${date}">
    <button class="chk ${done ? 'on' : ''}" data-act="toggle" aria-label="${done ? 'برگرداندن به انجام‌نشده' : 'انجام شد'}">
      <svg viewBox="0 0 24 24"><path d="m5.5 12.5 4.3 4.3L18.7 7.8"/></svg>
    </button>
    <div class="tr-main" data-act="edit">
      <div class="tr-title">${rt ? `<span class="rt-badge">${icon('repeat')}${REPEATS[n.repeat.type]}</span>` : ''}${n.pinned ? `<span class="pinmark">${icon('pin')}</span>` : ''}${esc(n.title || 'بدون عنوان')}</div>
      <div class="tr-meta">
        ${n.priority && n.priority !== 'normal' ? `<span class="mt pr-${n.priority}">${priorityIcon(n.priority)}${PRIORITIES[n.priority].label}</span>` : ''}
        ${n.reminder?.on ? `<span class="mt">${icon('bell')}</span>` : ''}
        ${sp.total ? `<span class="mt">${icon('list')}${fa(sp.done)}/${fa(sp.total)}</span>` : ''}
        ${showDate ? `<span class="mt">${esc(showDate)}</span>` : ''}
      </div>
    </div>
    ${time}
  </li>`;
}

export function emptyState({ ic = 'feather', img = '', title, text = '', action = '' }) {
  return `<div class="empty ${img ? 'has-img' : ''}">${img ? `<img class="empty-img" src="${IMG(img)}" alt="" loading="lazy" decoding="async" />` : ''}<div class="empty-ic">${icon(ic === 'feather' ? 'quill' : ic)}</div><h4>${esc(title)}</h4>${text ? `<p>${esc(text)}</p>` : ''}${action}</div>`;
}

export function sectionHead(title, right = '') {
  return `<div class="sec-head"><h3>${esc(title)}</h3>${right}</div>`;
}

export function switchEl(on, attrs = '') {
  return `<button type="button" class="sw ${on ? 'on' : ''}" role="switch" aria-checked="${on}" ${attrs}><i></i></button>`;
}

export function segmented(name, options, value) {
  return `<div class="seg" data-seg="${name}">${options
    .map(([v, l]) => `<button type="button" class="${v === value ? 'on' : ''}" data-v="${v}">${esc(l)}</button>`)
    .join('')}</div>`;
}

/** کارت یادداشت در فهرست دفترچه */
export function noteCard(n, dateLabel = '') {
  const nb = getNotebook(n.notebookId);
  const col = n.color || nb?.color || 'var(--accent-2)';
  const total = n.checklist?.length || 0;
  const doneN = total ? n.checklist.filter((c) => n.occ?.[n.date]?.items?.[c.id]).length : 0;
  const body = (n.body || '').trim().slice(0, 110);
  const time = n.start ? `${faTime(n.start)}${n.end ? ' – ' + faTime(n.end) : ''}` : '';
  return `<article class="ncard ${isDone(n, n.date) ? 'done' : ''}" style="--nc:${col}" data-note="${n.id}" data-date="${n.date || ''}" data-act="edit">
    <i class="ncard-bar"></i>
    <div class="ncard-top">
      <h4>${n.pinned ? `<span class="pinmark">${icon('pin')}</span>` : ''}${esc(n.title || 'بدون عنوان')}</h4>
      ${n.priority !== 'normal' ? `<span class="mt pr-${n.priority}">${priorityIcon(n.priority)}${PRIORITIES[n.priority].label}</span>` : ''}
    </div>
    ${body ? `<p>${esc(body)}${(n.body || '').length > 110 ? '…' : ''}</p>` : ''}
    <div class="tr-meta">
      ${dateLabel ? `<span class="mt">${icon('calendar')}${esc(dateLabel)}</span>` : ''}
      ${time ? `<span class="mt">${icon('clock')}${time}</span>` : ''}
      ${n.reminder?.on ? `<span class="mt">${icon('bell')}</span>` : ''}
      ${n.repeat?.type && n.repeat.type !== 'none' ? `<span class="mt">${icon('repeat')}${REPEATS[n.repeat.type]}</span>` : ''}
      ${total ? `<span class="mt">${icon('list')}${fa(doneN)}/${fa(total)}</span>` : ''}
      ${nb ? `<span class="mt nbtag" style="--c:${nb.color}">${esc(nb.name)}</span>` : ''}
    </div>
  </article>`;
}

export function notebookCover(nb, { count = 0, big = false } = {}) {
  return `<div class="cover cv-${nb.cover || 'leather'} ${big ? 'big' : ''}" style="--nb:${nb.color};--nbg:${hexA(nb.color, 0.35)}" data-nb="${nb.id}" data-act="open-nb">
    <img class="cv-img" src="${coverImage(nb)}" alt="" loading="lazy" decoding="async" />
    <i class="cv-spine"></i><i class="cv-band"></i>
    <div class="cv-emblem">${icon(nb.icon)}</div>
    <div class="cv-title">${esc(nb.name)}</div>
    <div class="cv-count">${fa(count)} یادداشت</div>
  </div>`;
}
