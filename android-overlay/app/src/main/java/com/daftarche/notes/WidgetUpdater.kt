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
        val items = Store.today(c)
        val done = items.count { it.done }
        val pct = if (items.isEmpty()) 0 else Math.round(done * 100f / items.size)
        return Day(items, done, pct, Store.nextReminder(c))
    }

    fun updateAll(c: Context) {
        val mgr = AppWidgetManager.getInstance(c)
        val day = load(c)
        for (id in mgr.getAppWidgetIds(ComponentName(c, SmallWidget::class.java))) mgr.updateAppWidget(id, small(c, day))
        for (id in mgr.getAppWidgetIds(ComponentName(c, MediumWidget::class.java))) mgr.updateAppWidget(id, medium(c, day))
        val big = mgr.getAppWidgetIds(ComponentName(c, LargeWidget::class.java))
        for (id in big) mgr.updateAppWidget(id, large(c, day, id))
        if (big.isNotEmpty()) mgr.notifyAppWidgetViewDataChanged(big, R.id.w_list)
        Weather.renderAll(c)
    }

    fun updateSome(c: Context, mgr: AppWidgetManager, ids: IntArray, kind: String) {
        val day = load(c)
        for (id in ids) {
            when (kind) {
                "small" -> mgr.updateAppWidget(id, small(c, day))
                "medium" -> mgr.updateAppWidget(id, medium(c, day))
                else -> {
                    mgr.updateAppWidget(id, large(c, day, id))
                    mgr.notifyAppWidgetViewDataChanged(id, R.id.w_list)
                }
            }
        }
    }

    /* ---------- کوچک: تاریخ، یادآور بعدی، تعداد باقی‌مانده ---------- */
    private fun small(c: Context, d: Day): RemoteViews {
        val v = RemoteViews(c.packageName, R.layout.widget_small)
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
        val left = d.items.size - d.done
        v.setTextViewText(R.id.w_left, if (d.items.isEmpty()) "برنامه‌ای نیست" else if (left == 0) "همه انجام شد ✓" else Fmt.fa("$left کار باقی‌مانده"))
        v.setOnClickPendingIntent(R.id.root, openApp(c, "home", 1))
        return v
    }

    /* ---------- متوسط: سه برنامه‌ی بعدی ---------- */
    private fun medium(c: Context, d: Day): RemoteViews {
        val v = RemoteViews(c.packageName, R.layout.widget_medium)
        val now = System.currentTimeMillis()
        v.setTextViewText(R.id.w_date, Fmt.dayMonth(now))
        v.setTextViewText(R.id.w_weekday, Fmt.weekday(now))
        v.setTextViewText(R.id.w_pct, Fmt.fa("${d.pct}٪"))
        v.setProgressBar(R.id.w_progress, 100, d.pct, false)
        v.setOnClickPendingIntent(R.id.w_head, openApp(c, "home", 2))
        v.setOnClickPendingIntent(R.id.w_add, openApp(c, "new", 3))

        // ابتدا کارهای انجام‌نشده، سپس انجام‌شده‌ها
        val ordered = d.items.filter { !it.done } + d.items.filter { it.done }
        val rows = arrayOf(
            intArrayOf(R.id.w_r1, R.id.w_ck1, R.id.w_t1, R.id.w_tm1),
            intArrayOf(R.id.w_r2, R.id.w_ck2, R.id.w_t2, R.id.w_tm2),
            intArrayOf(R.id.w_r3, R.id.w_ck3, R.id.w_t3, R.id.w_tm3),
        )
        for (k in rows.indices) {
            val r = rows[k]
            val it = ordered.getOrNull(k)
            if (it == null) {
                v.setViewVisibility(r[0], android.view.View.GONE)
                continue
            }
            v.setViewVisibility(r[0], android.view.View.VISIBLE)
            v.setImageViewResource(r[1], if (it.done) R.drawable.ic_check_on else R.drawable.ic_check_off)
            v.setTextViewText(r[2], title(it))
            v.setTextColor(r[2], if (it.done) Color.parseColor("#8B7FAE") else Color.WHITE)
            v.setTextViewText(r[3], if (it.start.isEmpty()) "" else Fmt.faHm(it.start))
            v.setOnClickPendingIntent(r[0], toggle(c, it.key))
        }
        v.setViewVisibility(R.id.w_empty, if (d.items.isEmpty()) android.view.View.VISIBLE else android.view.View.GONE)
        return v
    }

    /* ---------- بزرگ: برنامه‌ی کامل روز با چک‌لیست ---------- */
    private fun large(c: Context, d: Day, widgetId: Int): RemoteViews {
        val v = RemoteViews(c.packageName, R.layout.widget_large)
        val now = System.currentTimeMillis()
        v.setTextViewText(R.id.w_date, Fmt.dayMonth(now))
        v.setTextViewText(R.id.w_weekday, Fmt.weekday(now))
        v.setTextViewText(R.id.w_pct, Fmt.fa("${d.pct}٪"))
        v.setTextViewText(R.id.w_count, Fmt.fa("${d.done} از ${d.items.size} انجام شد"))
        v.setProgressBar(R.id.w_progress, 100, d.pct, false)
        v.setOnClickPendingIntent(R.id.w_head, openApp(c, "home", 4))
        v.setOnClickPendingIntent(R.id.w_add, openApp(c, "new", 5))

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
        Color.parseColor("#A855F7")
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
