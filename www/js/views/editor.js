/* ویرایشگر یادداشت — برگه‌ی تمام‌صفحه با ذخیره‌ی خودکار */
import { openLayer, confirmDialog, toast } from '../ui/layers.js';
import { pickSound } from './sheets.js';
import { soundName } from '../core/sounds.js';
import { icon } from '../ui/icons.js';
import { pickDate, pickTime } from '../ui/pickers.js';
import { switchEl, segmented } from '../ui/components.js';
import { esc, faTime, uid, debounce, timeToMin, minToTime } from '../core/util.js';
import { fmtDate, todayISO, addDays, relDate, localMs } from '../core/jalali.js';
import { state, newNote, getNote, saveNote, trashNote, restoreNote, archiveNote, NOTE_COLORS, metaGet, metaSet } from '../core/store.js';
import { setItem, REPEATS, PRIORITIES } from '../core/agenda.js';

const nextHour = () => `${String((new Date().getHours() + 1) % 24).padStart(2, '0')}:00`;
const clone = (o) => JSON.parse(JSON.stringify(o));
const OFFSETS = [[0, 'همان روز'], [1, 'یک روز قبل'], [2, 'دو روز قبل'], [7, 'یک هفته قبل']];
const REL = [[0, 'سر وقت'], [5, '۵ دقیقه قبل'], [15, '۱۵ دقیقه قبل'], [30, '۳۰ دقیقه قبل'], [60, 'یک ساعت قبل']];

export async function openEditor(opts = {}) {
  const existing = opts.id ? getNote(opts.id) : null;
  let draft;
  let isNew = !existing;
  if (existing) draft = clone(existing);
  else {
    draft = newNote({
      date: opts.date === '' ? '' : opts.date || todayISO(),
      notebookId: opts.notebookId || state.notebooks[0]?.id || '',
      start: opts.start || '',
    });
    if (opts.preset) draft = { ...draft, title: opts.preset.title || '', body: opts.preset.body || '' };
    if (opts.reminder) draft.reminder = { on: true, time: opts.start || '', daysBefore: 0 };
    if (!opts.noDraft) {
      const saved = await metaGet('draft', null);
      if (saved && (saved.title || saved.body || saved.checklist?.length)) {
        draft = { ...draft, ...saved, id: draft.id, date: opts.date !== undefined ? draft.date : saved.date };
        setTimeout(() => toast('پیش‌نویس قبلی بازیابی شد', { action: { label: 'شروع تازه', fn: () => { metaSet('draft', null); layerRef?.close(); openEditor({ ...opts, noDraft: true }); } } }), 500);
      }
    }
  }
  const occDate = opts.occDate || draft.date || todayISO();
  let layerRef;
  let dirty = false;
  let remTouched = !isNew;
  let savedFlash;
  let closedBySave = false;
  let closedByAction = false;

  const autosave = debounce(async () => {
    if (isNew) {
      metaSet('draft', { ...draft });
      return;
    }
    if (!validDraft(true)) return;
    await saveNote(clone(draft), { silent: true });
    flash();
  }, 650);
  const touch = () => {
    dirty = true;
    autosave();
  };
  function flash() {
    const el = layerRef?.el.querySelector('.ed-saved');
    if (!el) return;
    el.classList.add('show');
    clearTimeout(savedFlash);
    savedFlash = setTimeout(() => el.classList.remove('show'), 1400);
  }
  const validDraft = (silentCheck = false) => {
    if (!draft.title.trim() && !draft.body.trim() && !draft.checklist.length) {
      if (!silentCheck) toast('عنوان یا متن یادداشت را بنویسید', { kind: 'error' });
      return false;
    }
    if (draft.start && draft.end && timeToMin(draft.end) < timeToMin(draft.start)) {
      if (!silentCheck) toast('ساعت پایان باید بعد از ساعت شروع باشد', { kind: 'error' });
      return false;
    }
    return true;
  };

  /* ---------- بخش‌ها ---------- */
  const secNotebook = () =>
    `<div class="chips scroll">${state.notebooks
      .map((nb) => `<button type="button" class="chip nbchip ${nb.id === draft.notebookId ? 'on' : ''}" data-nb="${nb.id}" style="--c:${nb.color}">${icon(nb.icon)}${esc(nb.name)}</button>`)
      .join('')}</div>`;

  const secWhen = () => {
    const t = todayISO();
    return `<div class="when">
      <div class="chips">
        <button type="button" class="chip ${draft.date === t ? 'on' : ''}" data-d="today">امروز</button>
        <button type="button" class="chip ${draft.date === addDays(t, 1) ? 'on' : ''}" data-d="tomorrow">فردا</button>
        <button type="button" class="chip ${!draft.date ? 'on' : ''}" data-d="none">بدون تاریخ</button>
      </div>
      <button type="button" class="field-btn" data-pick="date">${icon('calendar')}<span>${draft.date ? esc(fmtDate(draft.date)) : 'انتخاب تاریخ'}</span>${icon('chevL', 'dim')}</button>
      <div class="row2">
        <button type="button" class="field-btn" data-pick="start">${icon('clock')}<span>${draft.start ? 'شروع ' + faTime(draft.start) : 'ساعت شروع'}</span></button>
        <button type="button" class="field-btn" data-pick="end">${icon('clock')}<span>${draft.end ? 'پایان ' + faTime(draft.end) : 'ساعت پایان'}</span></button>
      </div></div>`;
  };

  const secPrio = () =>
    segmented('priority', Object.entries(PRIORITIES).reverse().map(([k, v]) => [k, v.label]), draft.priority);

  const secColor = () =>
    `<div class="swatches">${NOTE_COLORS.map((c) => `<button type="button" class="sw-c ${c.v === draft.color ? 'on' : ''} ${c.v ? '' : 'none'}" data-color="${c.v}" aria-label="${c.n}" style="${c.v ? `--c:${c.v}` : ''}"></button>`).join('')}</div>`;

  const secCheck = () => {
    const st = !isNew && draft.date ? draft.occ?.[occDate]?.items || {} : null;
    return `${draft.checklist
      .map(
        (c, i) => `<div class="ck-row" data-i="${i}">
        ${st ? `<button type="button" class="chk sm ${st[c.id] ? 'on' : ''}" data-ck="${c.id}"><svg viewBox="0 0 24 24"><path d="m5.5 12.5 4.3 4.3L18.7 7.8"/></svg></button>` : '<i class="ck-dot"></i>'}
        <input class="ck-in" value="${esc(c.text)}" placeholder="کار زیرمجموعه…" maxlength="140" />
        <button type="button" class="icon-btn sm" data-ckdel="${i}" aria-label="حذف">${icon('x')}</button></div>`
      )
      .join('')}
      <button type="button" class="add-row" data-ckadd="1">${icon('plus')}افزودن کار زیرمجموعه</button>`;
  };

  const reminderText = () => {
    if (!draft.reminder.on || !draft.date) return '';
    const time = draft.reminder.time || draft.start || '09:00';
    const d = addDays(draft.date, -(draft.reminder.daysBefore || 0));
    const past = localMs(d, time) < Date.now() && (!draft.repeat || draft.repeat.type === 'none');
    return `${past ? 'این زمان گذشته است · ' : 'اعلان می‌آید: '}${relDate(d)}، ساعت ${faTime(time)}`;
  };

  const secReminder = () => {
    const on = draft.reminder.on && !!draft.date;
    return `<div class="card-row">
        <div class="cr-t"><span class="cr-ic">${icon('bell')}</span><div><b>یادآور</b><small>${draft.date ? 'اعلان در زمان مشخص‌شده' : 'برای یادآور، تاریخ لازم است'}</small></div></div>
        ${switchEl(on, `data-sw="reminder" ${draft.date ? '' : 'disabled'}`)}
      </div>
      ${on ? `<div class="sub-card">
        <button type="button" class="field-btn" data-pick="rtime">${icon('clock')}<span>ساعت یادآور: ${faTime(draft.reminder.time || draft.start || '09:00')}</span></button>
        ${draft.start ? `<div class="chips scroll">${REL.map(([m, l]) => `<button type="button" class="chip" data-rel="${m}">${l}</button>`).join('')}</div>` : ''}
        <div class="chips scroll">${OFFSETS.map(([d, l]) => `<button type="button" class="chip ${d === (draft.reminder.daysBefore || 0) ? 'on' : ''}" data-back="${d}">${l}</button>`).join('')}</div>
        <button type="button" class="field-btn" data-pick="rsound">${icon('volume')}<span>صدا: ${draft.sound ? soundName(draft.sound) : 'پیش‌فرض (' + soundName(state.settings.sound) + ')'}</span></button>
        <div class="hint">${reminderText()}</div></div>` : ''}`;
  };

  const secRepeat = () => {
    const t = draft.repeat?.type || 'none';
    return `${segmented('repeat', Object.entries(REPEATS), draft.date ? t : 'none')}
      ${t !== 'none' && draft.date ? `<button type="button" class="field-btn" data-pick="until">${icon('repeat')}<span>${draft.repeat.until ? 'تا ' + esc(fmtDate(draft.repeat.until)) : 'بدون تاریخ پایان'}</span>${draft.repeat.until ? `<i class="x-clear" data-clear-until="1">${icon('x')}</i>` : ''}</button>` : ''}`;
  };

  const header = () => `<div class="ed-bar">
      <button class="icon-btn" data-act="close" aria-label="بستن">${icon('x')}</button>
      <h3>${isNew ? 'یادداشت جدید' : 'ویرایش یادداشت'}</h3>
      <span class="ed-saved">ذخیره شد ✓</span>
      <button class="icon-btn ${draft.pinned ? 'gold' : ''}" data-act="pin" aria-label="سنجاق">${icon('pin')}</button>
    </div>`;

  const html = `<div class="ed" style="--nc:${draft.color || '#8b5cf6'}">
    ${header()}
    <div class="ed-scroll">
      <input class="ed-title" name="title" placeholder="عنوان یادداشت" value="${esc(draft.title)}" maxlength="120" autocomplete="off" />
      <div class="ed-sec"><label>دفترچه</label><div id="s-nb">${secNotebook()}</div></div>
      <div class="ed-sec"><label>زمان</label><div id="s-when">${secWhen()}</div></div>
      <div class="ed-sec"><label>اولویت</label><div id="s-prio">${secPrio()}</div></div>
      <div class="ed-sec"><label>رنگ</label><div id="s-color">${secColor()}</div></div>
      <div class="ed-sec paperwrap"><label>یادداشت</label><textarea class="ed-body paper-area" name="body" placeholder="هر چه در ذهن دارید اینجا بنویسید…" rows="5">${esc(draft.body)}</textarea></div>
      <div class="ed-sec"><label>کارهای زیرمجموعه</label><div id="s-check">${secCheck()}</div></div>
      <div class="ed-sec glass-sec"><div id="s-rem">${secReminder()}</div></div>
      <div class="ed-sec"><label>تکرار</label><div id="s-rep">${secRepeat()}</div></div>
      ${!isNew ? `<div class="ed-extra"><button class="btn ghost" data-act="archive">${icon('archive')}${existing?.archived ? 'خروج از آرشیو' : 'آرشیو'}</button><button class="btn ghost danger-t" data-act="delete">${icon('trash')}حذف</button></div>` : ''}
    </div>
    <div class="ed-foot"><button class="btn primary big" data-act="save">${icon('check')}${isNew ? 'ذخیره یادداشت' : 'تمام'}</button></div>
  </div>`;

  layerRef = await openLayer({
    kind: 'full',
    cls: 'editor',
    html,
    dismissable: true,
    onClose: () => {
      autosave.cancel();
      if (isNew) {
        const empty = !draft.title.trim() && !draft.body.trim() && !draft.checklist.length;
        metaSet('draft', empty ? null : { ...draft });
        if (!empty && !closedBySave) toast('پیش‌نویس ذخیره شد', { kind: 'info' });
      } else if (dirty && validDraft(true) && !closedByAction) saveNote(clone(draft));
    },
    onMount: (l) => bind(l),
  });

  function bind(l) {
    const el = l.el;
    const $ = (s) => el.querySelector(s);
    const setHTML = (id, h) => ($(id).innerHTML = h);
    const accent = () => $('.ed').style.setProperty('--nc', draft.color || state.notebooks.find((n) => n.id === draft.notebookId)?.color || '#8b5cf6');
    accent();
    const titleEl = $('.ed-title');
    const bodyEl = $('.ed-body');
    const grow = () => {
      bodyEl.style.height = 'auto';
      bodyEl.style.height = Math.max(150, bodyEl.scrollHeight + 2) + 'px';
    };
    setTimeout(grow, 60);
    if (isNew && !opts.noFocus) setTimeout(() => titleEl.focus(), 380);

    titleEl.addEventListener('input', () => ((draft.title = titleEl.value), touch()));
    bodyEl.addEventListener('input', () => ((draft.body = bodyEl.value), grow(), touch()));

    el.addEventListener('input', (e) => {
      const row = e.target.closest('.ck-row');
      if (row && e.target.classList.contains('ck-in')) {
        draft.checklist[+row.dataset.i].text = e.target.value;
        touch();
      }
    });
    el.addEventListener('keydown', (e) => {
      if (e.target.classList.contains('ck-in') && e.key === 'Enter') {
        e.preventDefault();
        addItem(+e.target.closest('.ck-row').dataset.i + 1);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') save();
    });

    const addItem = (at = draft.checklist.length) => {
      draft.checklist.splice(at, 0, { id: uid(), text: '' });
      setHTML('#s-check', secCheck());
      el.querySelectorAll('.ck-in')[at]?.focus();
      touch();
    };

    const refreshTimes = () => {
      setHTML('#s-when', secWhen());
      setHTML('#s-rem', secReminder());
      setHTML('#s-rep', secRepeat());
      setHTML('#s-check', secCheck());
      touch();
    };

    const save = async () => {
      titleEl.blur();
      if (!validDraft()) return;
      draft.title = draft.title.trim();
      autosave.cancel();
      if (isNew) {
        await saveNote(clone(draft));
        await metaSet('draft', null);
        closedBySave = true;
        toast('یادداشت ذخیره شد');
      } else {
        await saveNote(clone(draft));
        closedByAction = true;
      }
      l.close();
    };

    el.addEventListener('click', async (e) => {
      const t = e.target;
      const act = t.closest('[data-act]')?.dataset.act;
      if (act === 'close') return l.close();
      if (act === 'save') return save();
      if (act === 'pin') {
        draft.pinned = !draft.pinned;
        t.closest('[data-act]').classList.toggle('gold', draft.pinned);
        return touch();
      }
      if (act === 'archive') {
        closedByAction = true;
        await archiveNote(draft.id, !existing.archived);
        toast(existing.archived ? 'از آرشیو درآمد' : 'به آرشیو رفت');
        return l.close();
      }
      if (act === 'delete') {
        if (!(await confirmDialog({ title: 'حذف یادداشت؟', text: 'یادداشت به سطل زباله می‌رود و تا ۳۰ روز قابل بازیابی است.', ok: 'حذف', danger: true }))) return;
        closedByAction = true;
        await trashNote(draft.id);
        toast('به سطل زباله رفت', { action: { label: 'بازگردانی', fn: () => restoreNote(draft.id) } });
        return l.close();
      }

      const nb = t.closest('[data-nb]');
      if (nb) {
        draft.notebookId = nb.dataset.nb;
        setHTML('#s-nb', secNotebook());
        accent();
        return touch();
      }
      const dq = t.closest('[data-d]')?.dataset.d;
      if (dq) {
        draft.date = dq === 'today' ? todayISO() : dq === 'tomorrow' ? addDays(todayISO(), 1) : '';
        if (!draft.date) {
          draft.reminder.on = false;
          draft.repeat = { type: 'none', until: '' };
        }
        return refreshTimes();
      }
      const pk = t.closest('[data-pick]')?.dataset.pick;
      if (pk && !t.closest('[data-clear-until]')) {
        if (pk === 'date') {
          const v = await pickDate({ value: draft.date, title: 'تاریخ یادداشت', clearable: true });
          if (v === undefined) return;
          draft.date = v;
          if (!v) {
            draft.reminder.on = false;
            draft.repeat = { type: 'none', until: '' };
          }
          return refreshTimes();
        }
        if (pk === 'start' || pk === 'end') {
          const v = await pickTime({ value: draft[pk], title: pk === 'start' ? 'ساعت شروع' : 'ساعت پایان', clearable: true });
          if (v === undefined) return;
          draft[pk] = v;
          if (pk === 'start' && v && draft.end && timeToMin(draft.end) < timeToMin(v)) draft.end = '';
          if (pk === 'start' && v && draft.reminder.on && !draft.reminder.time) draft.reminder.time = v;
          // یادداشت تازه با ساعت مشخص: یادآور به‌طور پیش‌فرض روشن می‌شود
          if (pk === 'start' && v && !remTouched && draft.date) {
            draft.reminder.on = true;
            draft.reminder.time = v;
          }
          return refreshTimes();
        }
        if (pk === 'rtime') {
          const v = await pickTime({ value: draft.reminder.time || draft.start || '', title: 'ساعت یادآور' });
          if (v === undefined) return;
          draft.reminder.time = v;
          return refreshTimes();
        }
        if (pk === 'rsound') {
          const v = await pickSound({ value: draft.sound || '', title: 'صدای این یادآور', allowInherit: true });
          if (v === undefined) return;
          draft.sound = v;
          return refreshTimes();
        }
        if (pk === 'until') {
          const v = await pickDate({ value: draft.repeat.until || draft.date, title: 'پایان تکرار', clearable: true, min: draft.date });
          if (v === undefined) return;
          draft.repeat.until = v;
          return refreshTimes();
        }
      }
      if (t.closest('[data-clear-until]')) {
        draft.repeat.until = '';
        return refreshTimes();
      }
      const seg = t.closest('.seg button');
      if (seg) {
        const name = seg.parentElement.dataset.seg;
        if (name === 'priority') {
          draft.priority = seg.dataset.v;
          setHTML('#s-prio', secPrio());
        } else if (name === 'repeat') {
          if (!draft.date) return toast('برای تکرار، ابتدا تاریخ انتخاب کنید', { kind: 'error' });
          draft.repeat = { type: seg.dataset.v, until: seg.dataset.v === 'none' ? '' : draft.repeat.until };
          setHTML('#s-rep', secRepeat());
        }
        return touch();
      }
      const col = t.closest('[data-color]');
      if (col) {
        draft.color = col.dataset.color;
        setHTML('#s-color', secColor());
        accent();
        return touch();
      }
      const sw = t.closest('[data-sw="reminder"]');
      if (sw) {
        if (!draft.date) return;
        remTouched = true;
        draft.reminder.on = !draft.reminder.on;
        if (draft.reminder.on && !draft.reminder.time) draft.reminder.time = draft.start || nextHour();
        setHTML('#s-rem', secReminder());
        return touch();
      }
      const rel = t.closest('[data-rel]');
      if (rel) {
        draft.reminder.time = minToTime(timeToMin(draft.start) - +rel.dataset.rel);
        draft.reminder.daysBefore = 0;
        setHTML('#s-rem', secReminder());
        return touch();
      }
      const back = t.closest('[data-back]');
      if (back) {
        draft.reminder.daysBefore = +back.dataset.back;
        setHTML('#s-rem', secReminder());
        return touch();
      }
      const ckadd = t.closest('[data-ckadd]');
      if (ckadd) return addItem();
      const ckdel = t.closest('[data-ckdel]');
      if (ckdel) {
        draft.checklist.splice(+ckdel.dataset.ckdel, 1);
        setHTML('#s-check', secCheck());
        return touch();
      }
      const ck = t.closest('[data-ck]');
      if (ck) {
        const cur = !!draft.occ?.[occDate]?.items?.[ck.dataset.ck];
        setItem(draft, occDate, ck.dataset.ck, !cur);
        setHTML('#s-check', secCheck());
        return touch();
      }
    });
  }
}
