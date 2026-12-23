import { state } from '../core/store.js';
import { agendaOn, isDone } from '../core/agenda.js';
import { todayISO, fmtDate, jParts, MONTHS, WEEKDAYS, weekdayIdx } from '../core/jalali.js';
import { fa, esc } from '../core/util.js';
import { icon } from '../ui/icons.js';

const activeNotes = () => state.notes.filter(n => !n.deleted && !n.archived);
const dateLabel = iso => { try { const p=jParts(iso); return `${fa(p.jd)} ${MONTHS[p.jm-1]} ${fa(p.jy)}`; } catch { return iso || ''; } };

export const commandCenter = {
  render() {
    const today=todayISO();
    const tasks=agendaOn(state.notes,today);
    const done=tasks.filter(o=>isDone(o.note,o.date)).length;
    const open=tasks.length-done;
    const notes=activeNotes();
    const pinned=notes.filter(n=>n.pinned).slice(0,3);
    const upcoming=notes.filter(n=>n.reminder?.on).sort((a,b)=>(a.reminder.time||'').localeCompare(b.reminder.time||'')).slice(0,3);
    const pct=tasks.length?Math.round(done*100/tasks.length):0;
    return `<section class="life-view view-in">
      <header class="life-head"><span class="life-kicker">مرکز فرماندهی</span><h1>روزت را در دست بگیر</h1><p>${WEEKDAYS[weekdayIdx(today)]}، ${dateLabel(today)}</p></header>
      <div class="life-score glass"><div><small>پیشرفت امروز</small><strong>${fa(pct)}٪</strong><span>${fa(done)} از ${fa(tasks.length)} کار انجام شده</span></div><div class="life-ring" style="--pct:${pct}%"><b>${fa(pct)}٪</b></div></div>
      <div class="life-kpis"><article class="glass"><small>باقی‌مانده</small><b>${fa(open)}</b><span>کار امروز</span></article><article class="glass"><small>یادداشت‌ها</small><b>${fa(notes.length)}</b><span>ذخیره‌شده روی گوشی</span></article><article class="glass"><small>نشان‌شده</small><b>${fa(pinned.length)}</b><span>یادداشت مهم</span></article></div>
      <div class="life-section"><h2>یادداشت‌های مهم</h2>${pinned.length?pinned.map(n=>`<a class="life-item glass" href="#/notes"><span class="life-dot"></span><div><b>${esc(n.title||'بدون عنوان')}</b><small>${esc((n.body||'').slice(0,90))}</small></div>${icon('chevL')}</a>`).join(''):'<p class="life-muted">هنوز یادداشتی را نشان‌دار نکرده‌اید.</p>'}</div>
      <div class="life-section"><h2>یادآورهای ثبت‌شده</h2>${upcoming.length?upcoming.map(n=>`<a class="life-item glass" href="#/reminders"><span class="life-dot cyan"></span><div><b>${esc(n.title||'یادآور')}</b><small>${esc(n.reminder.time||'زمان مشخص نشده')}</small></div>${icon('chevL')}</a>`).join(''):'<p class="life-muted">یادآوری فعالی ثبت نشده است.</p>'}</div>
      <div class="life-note"><b>حریم خصوصی</b><p>اطلاعات این داشبورد از داده‌های محلی دفترچه خوانده می‌شود و برای نمایش آن‌ها نیازی به ارسال یادداشت‌ها به سرور نیست.</p></div>
      <a class="life-link" href="#/timeline">رفتن به خط زمان زندگی ${icon('arrow-left')}</a>
    </section>`;
  }
};

export const lifeTimeline = {
  render() {
    const items=activeNotes().slice().sort((a,b)=>(b.updatedAt||b.createdAt||0)-(a.updatedAt||a.createdAt||0)).slice(0,100);
    const groups=new Map();
    for(const n of items){const iso=n.date||todayISO();if(!groups.has(iso))groups.set(iso,[]);groups.get(iso).push(n);}
    const days=[...groups.entries()].sort((a,b)=>b[0].localeCompare(a[0]));
    return `<section class="life-view view-in">
      <header class="life-head"><span class="life-kicker">تاریخچه شخصی</span><h1>خط زمان زندگی</h1><p>یادداشت‌ها و برنامه‌هایی که در دفترچه ثبت کرده‌ای.</p></header>
      <div class="life-note"><b>نمایش بر پایه داده‌های موجود</b><p>این نسخه، رویدادهای ثبت‌شده در یادداشت‌ها را نمایش می‌دهد؛ ثبت خودکار مکان یا فعالیت سنسورها هنوز فعال نشده است.</p></div>
      ${days.length?days.map(([iso,rows])=>`<section class="life-day"><h2>${dateLabel(iso)}</h2><div class="life-track">${rows.map(n=>`<article class="life-event glass"><span class="life-dot"></span><div><b>${esc(n.title||'یادداشت بدون عنوان')}</b>${n.body?`<p>${esc(n.body.slice(0,220))}${n.body.length>220?'…':''}</p>`:''}<small>${n.updatedAt? 'آخرین تغییر: '+fa(new Date(n.updatedAt).toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit'})):''}</small></div></article>`).join('')}</div></section>`).join(''):'<div class="glass life-empty">هنوز رویدادی ثبت نشده است. با ساخت یادداشت یا کار، خط زمانت شکل می‌گیرد.</div>'}
    </section>`;
  }
};
