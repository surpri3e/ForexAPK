package com.daftarche.notes

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.text.SpannableString
import android.text.Spanned
import android.text.style.StrikethroughSpan
import android.widget.RemoteViews

/** ساخت و به‌روزرسانی سه ویجت (کوچک، متوسط، بزرگ) از روی داده‌های محلی برنامه */
object WidgetUpdater {

    private class Day(val items: List<Item>, val done: Int, val pct: Int, val next: Reminder?)

    private fun load(c: Context): Day {
        val items = Store.widgetItems(c)
        val done = items.count { it.done }
        val pct = if (items.isEmpty()) 0 else Math.round(done * 100f / items.size)
        return Day(items, done, pct, Store.nextReminder(c))
    }

    fun updateAll(c: Context) {
        Weather.renderAll(c)
        val mgr = AppWidgetManager.getInstance(c)
        val day = load(c)
        for (id in mgr.getAppWidgetIds(ComponentName(c, SmallWidget::class.java))) mgr.updateAppWidget(id, small(c, day))
        val med = mgr.getAppWidgetIds(ComponentName(c, MediumWidget::class.java))
        for (id in med) mgr.updateAppWidget(id, tasks(c, day, id, false))
        if (med.isNotEmpty()) mgr.notifyAppWidgetViewDataChanged(med, R.id.w_list)
        val big = mgr.getAppWidgetIds(ComponentName(c, LargeWidget::class.java))
        for (id in big) mgr.updateAppWidget(id, tasks(c, day, id, true))
        if (big.isNotEmpty()) mgr.notifyAppWidgetViewDataChanged(big, R.id.w_list)
        val memoIds = mgr.getAppWidgetIds(ComponentName(c, MemoWidget::class.java))
        for (id in memoIds) mgr.updateAppWidget(id, memo(c, id))
        if (memoIds.isNotEmpty()) mgr.notifyAppWidgetViewDataChanged(memoIds, R.id.w_list)
        Weather.renderAll(c)
    }

    fun updateSome(c: Context, mgr: AppWidgetManager, ids: IntArray, kind: String) {
        val day = load(c)
        for (id in ids) {
            when (kind) {
                "small" -> mgr.updateAppWidget(id, small(c, day))
                "memo" -> {
                    mgr.updateAppWidget(id, memo(c, id))
                    mgr.notifyAppWidgetViewDataChanged(id, R.id.w_list)
                }
                else -> {
                    mgr.updateAppWidget(id, tasks(c, day, id, kind == "large"))
                    mgr.notifyAppWidgetViewDataChanged(id, R.id.w_list)
                }
            }
        }
    }

    /* ---------- کوچک: تاریخ، یادآور بعدی، تعداد باقی‌مانده ---------- */
    private fun small(c: Context, d: Day): RemoteViews {
        val v = RemoteViews(c.packageName, R.layout.widget_small)
        v.setInt(R.id.bgimg, "setImageAlpha", Store.glassAlpha(c))
        val now = System.currentTimeMillis()
        v.setTextViewText(R.id.w_date, Fmt.dayMonth(now))
        v.setTextViewText(R.id.w_weekday, Fmt.weekday(now))
        val n = d.next
        if (n != null) {
            v.setTextViewText(R.id.w_next_title, n.title)
            v.setTextViewText(R.id.w_next_time, Fmt.hm(n.at) + (if (sameDay(n.at, now)) "" else " · " + Fmt.dayMonth(n.at)))
        } else {
            v.setTextViewText(R.id.w_next_title, "یادآوری ثبت نشده")
            v.setTextViewText(R.id.w_next_time, "")
        }
        val td = Store.today(c)
        val left = td.count { !it.done }
        v.setTextViewText(R.id.w_left, if (td.isEmpty()) "برنامه‌ای نیست" else if (left == 0) "همه انجام شد ✓" else Fmt.fa("$left کار باقی‌مانده"))
        if (Store.hidden(c)) {
            v.setTextViewText(R.id.w_next_title, "• • • • • •")
            v.setTextViewText(R.id.w_left, "🔒 مخفی")
        }
        v.setOnClickPendingIntent(R.id.root, openApp(c, "home", 1))
        return v
    }

    /* ---------- متوسط و بزرگ: کارت‌های دو‌ستونه (امروز یا هفته) ---------- */
    private fun tasks(c: Context, d: Day, widgetId: Int, big: Boolean): RemoteViews {
        val hidden = Store.hidden(c)
        val ok = if (hidden) "" else Store.openKey(c)
        if (ok.isNotEmpty()) {
            val it = Store.find(c, ok)
            if (it != null) return detail(c, it, widgetId, big)
            Store.setOpenKey(c, "")
        }
        val v = RemoteViews(c.packageName, if (big) R.layout.widget_large else R.layout.widget_medium)
        v.setInt(R.id.bgimg, "setImageAlpha", Store.glassAlpha(c))
        val now = System.currentTimeMillis()
        val week = Store.range(c) == "week"
        v.setTextViewText(R.id.w_date, Fmt.dayMonth(now))
        v.setTextViewText(R.id.w_weekday, Fmt.weekday(now))
        v.setTextViewText(R.id.w_range, if (week) "هفته" else "امروز")
        v.setTextViewText(R.id.w_pct, Fmt.fa("${d.pct}٪"))
        v.setProgressBar(R.id.w_progress, 100, d.pct, false)
        v.setOnClickPendingIntent(R.id.w_head, openApp(c, "home", if (big) 4 else 2))
        v.setOnClickPendingIntent(R.id.w_add, quickAdd(c, if (big) 5 else 3))
        v.setOnClickPendingIntent(R.id.w_edit, quickEdit(c, if (big) 5 else 3))
        v.setOnClickPendingIntent(R.id.w_eye, hideToggle(c, if (big) 5 else 3))
        v.setImageViewResource(R.id.w_eye, if (hidden) R.drawable.ic_eye_off else R.drawable.ic_eye)
        val delMode = !hidden && Store.delMode(c)
        v.setOnClickPendingIntent(R.id.w_del, delToggle(c, if (big) 5 else 3))
        v.setImageViewResource(R.id.w_del, if (delMode) R.drawable.ic_trash_on else R.drawable.ic_trash)
        if (delMode) {
            v.setTextViewText(R.id.w_pct, "حذف سریع")
            v.setTextColor(R.id.w_pct, 0xFFFF7088.toInt())
        } else {
            v.setTextColor(R.id.w_pct, 0xFF4FD8C4.toInt())
        }
        v.setOnClickPendingIntent(R.id.w_range, rangeToggle(c, if (big) 7 else 6))

        val svc = Intent(c, WidgetListService::class.java).apply {
            putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId)
            data = Uri.parse("daftarche://widget/$widgetId")
        }
        v.setRemoteAdapter(R.id.w_list, svc)
        v.setEmptyView(R.id.w_list, R.id.w_empty)
        val tpl = Intent(c, WidgetActionReceiver::class.java).apply { action = WidgetActionReceiver.ACTION_TOGGLE }
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0)
        v.setPendingIntentTemplate(R.id.w_list, PendingIntent.getBroadcast(c, 9001, tpl, flags))
        return v
    }

    /* ---------- ویجت یادداشت: کارت‌های جدا (فقط عنوان) و نمای باز با ویرایش، سنجاق و حذف ---------- */
    private fun memo(c: Context, widgetId: Int): RemoteViews {
        val hidden = Store.hidden(c)
        val open = if (hidden) null else Store.findMemo(c, Store.memoOpen(c))
        if (!hidden && open == null && Store.memoOpen(c).isNotEmpty()) Store.setMemoOpen(c, "")
        val svc = Intent(c, MemoListService::class.java).apply {
            putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId)
            data = Uri.parse("daftarche://memos/$widgetId")
        }
        if (open != null) {
            val v = RemoteViews(c.packageName, R.layout.widget_memo_detail)
            v.setInt(R.id.bgimg, "setImageAlpha", Store.glassAlpha(c))
            v.setTextViewText(R.id.d_title, open.label)
            v.setImageViewResource(R.id.d_pin, if (open.pinned) R.drawable.ic_pin_on else R.drawable.ic_pin)
            val confirm = Store.memoConfirm(c) == open.id
            v.setViewVisibility(R.id.d_hint, if (confirm) android.view.View.VISIBLE else android.view.View.GONE)
            v.setImageViewResource(R.id.d_del, if (confirm) R.drawable.ic_trash_on else R.drawable.ic_trash)
            v.setOnClickPendingIntent(R.id.d_close, memoAction(c, WidgetActionReceiver.ACTION_MEMO_CLOSE, widgetId, ""))
            v.setOnClickPendingIntent(R.id.d_pin, memoAction(c, WidgetActionReceiver.ACTION_MEMO_PIN, widgetId, open.id))
            v.setOnClickPendingIntent(R.id.d_del, memoAction(c, WidgetActionReceiver.ACTION_MEMO_DEL, widgetId, open.id))
            v.setOnClickPendingIntent(R.id.d_edit, memoEditor(c, open.id, 100 + widgetId))
            v.setRemoteAdapter(R.id.w_list, svc)
            return v
        }
        val v = RemoteViews(c.packageName, R.layout.widget_memo)
        v.setInt(R.id.bgimg, "setImageAlpha", Store.glassAlpha(c))
        val n = Store.memos(c).size
        v.setTextViewText(R.id.m_count, if (hidden) "🔒 مخفی" else if (n == 0) "خالی" else Fmt.fa("$n یادداشت"))
        v.setImageViewResource(R.id.w_eye, if (hidden) R.drawable.ic_eye_off else R.drawable.ic_eye)
        v.setOnClickPendingIntent(R.id.w_eye, hideToggle(c, 20 + widgetId % 50))
        v.setOnClickPendingIntent(R.id.w_add, memoEditor(c, "", 200 + widgetId))
        v.setOnClickPendingIntent(R.id.w_head, openApp(c, "notes", 30 + widgetId % 50))
        v.setRemoteAdapter(R.id.w_list, svc)
        v.setEmptyView(R.id.w_list, R.id.w_empty)
        val tpl = Intent(c, WidgetActionReceiver::class.java).apply { action = WidgetActionReceiver.ACTION_MEMO_OPEN }
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0)
        v.setPendingIntentTemplate(R.id.w_list, PendingIntent.getBroadcast(c, 9002, tpl, flags))
        return v
    }

    private fun memoAction(c: Context, action: String, widgetId: Int, id: String): PendingIntent {
        val i = Intent(c, WidgetActionReceiver::class.java).apply {
            this.action = action
            data = Uri.parse("daftarche://memo/$action/$widgetId")
            putExtra("id", id)
        }
        return PendingIntent.getBroadcast(c, (action.hashCode() and 0xFFF) * 1000 + widgetId % 1000, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }

    private fun memoEditor(c: Context, id: String, code: Int): PendingIntent {
        val i = Intent(c, MemoActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_MULTIPLE_TASK
            putExtra("id", id)
            data = Uri.parse("daftarche://memoedit/$code")
        }
        return PendingIntent.getActivity(c, 8400 + code, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }

    private fun quickEdit(c: Context, code: Int): PendingIntent {
        val i = Intent(c, QuickAddActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_MULTIPLE_TASK
            putExtra("mode", "edit")
            data = Uri.parse("daftarche://edit/$code")
        }
        return PendingIntent.getActivity(c, 8300 + code, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }

    private fun delToggle(c: Context, code: Int): PendingIntent {
        val i = Intent(c, WidgetActionReceiver::class.java).apply {
            action = WidgetActionReceiver.ACTION_DELMODE
            data = Uri.parse("daftarche://delmode/$code")
        }
        return PendingIntent.getBroadcast(c, 9600 + code, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }

    private fun hideToggle(c: Context, code: Int): PendingIntent {
        val i = Intent(c, WidgetActionReceiver::class.java).apply {
            action = WidgetActionReceiver.ACTION_HIDE
            data = Uri.parse("daftarche://hide/$code")
        }
        return PendingIntent.getBroadcast(c, 9500 + code, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }

    private fun quickAdd(c: Context, code: Int): PendingIntent {
        val i = Intent(c, QuickAddActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_MULTIPLE_TASK
        }
        return PendingIntent.getActivity(c, 8200 + code, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }

    /** نمای تمام‌متن یک کار (یادداشت و چک‌لیست) داخل خود ویجت */
    private fun detail(c: Context, it: Item, widgetId: Int, big: Boolean): RemoteViews {
        val v = RemoteViews(c.packageName, if (big) R.layout.widget_detail_large else R.layout.widget_detail)
        v.setInt(R.id.bgimg, "setImageAlpha", Store.glassAlpha(c))
        v.setTextViewText(R.id.d_title, it.title)
        val close = Intent(c, WidgetActionReceiver::class.java).apply {
            action = WidgetActionReceiver.ACTION_CLOSE
            data = Uri.parse("daftarche://close/$widgetId")
        }
        v.setOnClickPendingIntent(R.id.d_close, PendingIntent.getBroadcast(c, 9300 + widgetId, close, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
        val svc = Intent(c, WidgetListService::class.java).apply {
            putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId)
            data = Uri.parse("daftarche://widget/$widgetId")
        }
        v.setRemoteAdapter(R.id.w_list, svc)
        return v
    }

    private fun rangeToggle(c: Context, code: Int): PendingIntent {
        val i = Intent(c, WidgetActionReceiver::class.java).apply {
            action = WidgetActionReceiver.ACTION_RANGE
            data = Uri.parse("daftarche://range/$code")
        }
        return PendingIntent.getBroadcast(c, 9100 + code, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }

    fun title(it: Item): CharSequence {
        val t = it.title + if (it.subTotal > 0) Fmt.fa("  ${it.subDone}/${it.subTotal}") else ""
        if (!it.done) return t
        val s = SpannableString(t)
        s.setSpan(StrikethroughSpan(), 0, t.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        return s
    }

    fun parseColor(hex: String): Int = try {
        Color.parseColor(hex)
    } catch (e: Exception) {
        Color.parseColor("#2F7DF6")
    }

    private fun sameDay(a: Long, b: Long): Boolean {
        val x = java.util.Calendar.getInstance().apply { timeInMillis = a }
        val y = java.util.Calendar.getInstance().apply { timeInMillis = b }
        return x.get(java.util.Calendar.YEAR) == y.get(java.util.Calendar.YEAR) && x.get(java.util.Calendar.DAY_OF_YEAR) == y.get(java.util.Calendar.DAY_OF_YEAR)
    }

    private fun openApp(c: Context, target: String, code: Int): PendingIntent {
        val i = Intent(c, MainActivity::class.java).apply {
            action = Intent.ACTION_VIEW
            data = Uri.parse("daftarche://$target")
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        return PendingIntent.getActivity(c, 8000 + code, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }

    private fun toggle(c: Context, key: String): PendingIntent {
        val i = Intent(c, WidgetActionReceiver::class.java).apply {
            action = WidgetActionReceiver.ACTION_TOGGLE
            data = Uri.parse("daftarche://toggle/" + Uri.encode(key))
            putExtra("key", key)
        }
        return PendingIntent.getBroadcast(c, key.hashCode(), i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }
}
