package com.daftarche.notes

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import android.widget.RemoteViewsService

class SmallWidget : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) = WidgetUpdater.updateSome(c, m, ids, "small")
}

class MediumWidget : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) = WidgetUpdater.updateSome(c, m, ids, "medium")
}

class LargeWidget : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) = WidgetUpdater.updateSome(c, m, ids, "large")
}

class MemoWidget : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) = WidgetUpdater.updateSome(c, m, ids, "memo")
}

/** فهرست کارتی یادداشت‌ها، یا خطوط متن یک یادداشت بازشده */
class MemoListService : RemoteViewsService() {
    override fun onGetViewFactory(intent: Intent): RemoteViewsService.RemoteViewsFactory = Factory(applicationContext)

    private class Factory(private val c: Context) : RemoteViewsService.RemoteViewsFactory {
        private var memos: List<Memo> = emptyList()
        private var lines: List<String> = emptyList()
        private var detail = false
        private var hide = false

        override fun onCreate() {}
        override fun onDataSetChanged() {
            hide = Store.hidden(c)
            val open = if (hide) null else Store.findMemo(c, Store.memoOpen(c))
            detail = open != null
            lines = open?.body?.split("\n")?.map { it.trim() }?.filter { it.isNotEmpty() } ?: emptyList()
            memos = if (detail) emptyList() else Store.memos(c)
        }
        override fun onDestroy() {}
        override fun getCount(): Int = if (detail) lines.size else memos.size
        override fun getViewAt(position: Int): RemoteViews {
            if (detail) {
                val lv = RemoteViews(c.packageName, R.layout.widget_line)
                lv.setTextViewText(R.id.l_text, Fmt.fa(lines.getOrElse(position) { "" }))
                return lv
            }
            val m = memos[position]
            val v = RemoteViews(c.packageName, R.layout.widget_memo_row)
            v.setTextViewText(R.id.m_title, if (hide) "• • • • • •" else m.label)
            v.setInt(R.id.m_bar, "setBackgroundColor", if (m.color.isEmpty()) 0xFF35A9E8.toInt() else WidgetUpdater.parseColor(m.color))
            v.setViewVisibility(R.id.m_pin, if (m.pinned && !hide) android.view.View.VISIBLE else android.view.View.GONE)
            v.setOnClickFillInIntent(R.id.m_root, Intent().putExtra("id", m.id).putExtra("hidden", hide))
            return v
        }
        override fun getLoadingView(): RemoteViews? = null
        override fun getViewTypeCount(): Int = 2
        override fun getItemId(position: Int): Long = position.toLong()
        override fun hasStableIds(): Boolean = false
    }
}

class WidgetListService : RemoteViewsService() {
    override fun onGetViewFactory(intent: Intent): RemoteViewsService.RemoteViewsFactory = Factory(applicationContext)

    private class Factory(private val c: Context) : RemoteViewsService.RemoteViewsFactory {
        private var items: List<Item> = emptyList()
        private var lines: List<String> = emptyList()
        private var detail = false
        private var hide = false
        private var delMode = false

        override fun onCreate() {}
        override fun onDataSetChanged() {
            hide = Store.hidden(c)
            delMode = !hide && Store.delMode(c)
            val ok = if (hide) "" else Store.openKey(c)
            val it = if (ok.isEmpty()) null else Store.find(c, ok)
            detail = it != null
            if (it != null) {
                lines = it.body.split("\n").map { l -> l.trim() }.filter { l -> l.isNotEmpty() } + it.ck
                items = emptyList()
            } else {
                lines = emptyList()
                items = Store.widgetItems(c)
            }
        }
        override fun onDestroy() {}
        override fun getCount(): Int = if (detail) lines.size else items.size
        override fun getViewAt(position: Int): RemoteViews {
            if (detail) {
                val lv = RemoteViews(c.packageName, R.layout.widget_line)
                lv.setTextViewText(R.id.l_text, Fmt.fa(lines.getOrElse(position) { "" }))
                return lv
            }
            val it = items[position]
            val v = RemoteViews(c.packageName, R.layout.widget_row)
            if (hide) {
                v.setImageViewResource(R.id.r_check, R.drawable.ic_check_off)
                v.setInt(R.id.r_root, "setBackgroundResource", R.drawable.widget_card)
                v.setTextViewText(R.id.r_title, "• • • • • • •".substring(0, 6 + (it.title.length % 4) * 2))
                v.setTextColor(R.id.r_title, 0xFF8FB3C8.toInt())
                v.setViewVisibility(R.id.r_time, android.view.View.GONE)
                v.setViewVisibility(R.id.r_note, android.view.View.GONE)
                v.setViewVisibility(R.id.r_flag, android.view.View.GONE)
                v.setInt(R.id.r_bar, "setBackgroundColor", 0xFFBDEBFF.toInt())
                v.setOnClickFillInIntent(R.id.r_root, Intent().putExtra("key", "").putExtra("hidden", true))
                return v
            }
            v.setImageViewResource(R.id.r_check, if (delMode) R.drawable.ic_trash_on else if (it.done) R.drawable.ic_check_on else R.drawable.ic_check_off)
            // کارت: حالت حذف = قرمز، تکرارشونده = رنگی و متمایز، ساده = شیشه‌ای
            v.setInt(R.id.r_root, "setBackgroundResource", if (delMode) R.drawable.widget_card_del else if (it.routine && !it.done) R.drawable.widget_card_routine else R.drawable.widget_card)
            v.setTextViewText(R.id.r_title, WidgetUpdater.title(it))
            v.setTextColor(R.id.r_title, if (it.done) 0xFF8FB3C8.toInt() else 0xFF183B55.toInt())
            val clock = if (it.start.isEmpty()) "" else Fmt.faHm(it.start) + (if (it.end.isEmpty()) "" else " – " + Fmt.faHm(it.end))
            val base = if (it.date.isEmpty()) "بدون تاریخ" else if (Store.range(c) == "week" && it.date != Store.todayIso()) (Fmt.dayName(it.date) + (if (clock.isEmpty()) "" else " · $clock")) else clock
            val repName = when (it.rep) { "daily" -> "هر روز"; "weekly" -> "هر هفته"; "monthly" -> "هر ماه"; else -> "" }
            val time = if (repName.isEmpty()) base else "↻ $repName" + (if (base.isEmpty()) "" else " · $base")
            v.setTextViewText(R.id.r_time, time)
            v.setViewVisibility(R.id.r_time, if (time.isEmpty()) android.view.View.GONE else android.view.View.VISIBLE)
            v.setInt(R.id.r_bar, "setBackgroundColor", WidgetUpdater.parseColor(it.color))
            v.setViewVisibility(R.id.r_flag, if (it.pri == "urgent") android.view.View.VISIBLE else android.view.View.GONE)
            v.setOnClickFillInIntent(R.id.r_root, Intent().putExtra("key", it.key).putExtra("del", delMode))
            val hasNote = !delMode && (it.body.isNotEmpty() || it.ck.isNotEmpty())
            v.setViewVisibility(R.id.r_note, if (hasNote) android.view.View.VISIBLE else android.view.View.GONE)
            if (hasNote) v.setOnClickFillInIntent(R.id.r_note, Intent().putExtra("key", it.key).putExtra("open", true))
            return v
        }
        override fun getLoadingView(): RemoteViews? = null
        override fun getViewTypeCount(): Int = 2
        override fun getItemId(position: Int): Long = position.toLong()
        override fun hasStableIds(): Boolean = false
    }
}
