package com.daftarche.notes

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class WidgetActionReceiver : BroadcastReceiver() {
    companion object {
        const val ACTION_TOGGLE = "com.daftarche.notes.TOGGLE"
        const val ACTION_RANGE = "com.daftarche.notes.RANGE"
        const val ACTION_REFRESH = "com.daftarche.notes.REFRESH"
    }

    override fun onReceive(c: Context, i: Intent) {
        if (i.getStringExtra("operation") == "preview") {
            val preview = Intent(c, NotePreviewActivity::class.java).apply {
                putExtra("title", i.getStringExtra("title") ?: "یادداشت")
                putExtra("body", i.getStringExtra("body") ?: "")
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
            }
            c.startActivity(preview)
            return
        }
        when (i.action) {
            ACTION_TOGGLE -> {
                val key = i.getStringExtra("key") ?: return
                Store.setDone(c, key, !Store.isDone(c, key))
                WidgetUpdater.updateAll(c)
            }
            ACTION_RANGE -> {
                Store.setRange(c, if (Store.range(c) == "week") "today" else "week")
                WidgetUpdater.updateAll(c)
            }
            ACTION_REFRESH -> {
                Scheduler.scheduleMidnight(c)
                WidgetUpdater.updateAll(c)
            }
        }
    }
}
