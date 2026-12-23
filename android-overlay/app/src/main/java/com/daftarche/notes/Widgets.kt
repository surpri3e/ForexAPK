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

class WidgetListService : RemoteViewsService() {
    override fun onGetViewFactory(intent: Intent): RemoteViewsService.RemoteViewsFactory = Factory(applicationContext)

    private class Factory(private val c: Context) : RemoteViewsService.RemoteViewsFactory {
        private var items: List<Item> = emptyList()

        override fun onCreate() {}
        override fun onDataSetChanged() {
            items = Store.widgetItems(c)
        }
        override fun onDestroy() {}
        override fun getCount(): Int = items.size
        override fun getViewAt(position: Int): RemoteViews {
            val it = items[position]
            val v = RemoteViews(c.packageName, R.layout.widget_row)
            v.setImageViewResource(R.id.r_check, if (it.done) R.drawable.ic_check_on else R.drawable.ic_check_off)
            v.setTextViewText(R.id.r_title, WidgetUpdater.title(it))
            v.setViewVisibility(R.id.r_note, if (it.body.isNotBlank()) android.view.View.VISIBLE else android.view.View.GONE)
            if (it.body.isNotBlank()) {
                v.setOnClickFillInIntent(R.id.r_note, Intent()
                    .putExtra("operation", "preview")
                    .putExtra("title", it.title)
                    .putExtra("body", it.body))
            }
            v.setTextColor(R.id.r_title, if (it.done) 0xFF8FA4C4.toInt() else 0xFF0B2545.toInt())
            val clock = if (it.start.isEmpty()) "" else Fmt.faHm(it.start) + (if (it.end.isEmpty()) "" else " – " + Fmt.faHm(it.end))
            val time = if (Store.range(c) == "week" && it.date != Store.todayIso()) (Fmt.dayName(it.date) + (if (clock.isEmpty()) "" else " · $clock")) else clock
            v.setTextViewText(R.id.r_time, time)
            v.setViewVisibility(R.id.r_time, if (time.isEmpty()) android.view.View.GONE else android.view.View.VISIBLE)
            v.setInt(R.id.r_bar, "setBackgroundColor", WidgetUpdater.parseColor(it.color))
            v.setViewVisibility(R.id.r_flag, if (it.pri == "urgent") android.view.View.VISIBLE else android.view.View.GONE)
            v.setOnClickFillInIntent(R.id.r_root, Intent().putExtra("key", it.key))
            return v
        }
        override fun getLoadingView(): RemoteViews? = null
        override fun getViewTypeCount(): Int = 1
        override fun getItemId(position: Int): Long = position.toLong()
        override fun hasStableIds(): Boolean = false
    }
}
