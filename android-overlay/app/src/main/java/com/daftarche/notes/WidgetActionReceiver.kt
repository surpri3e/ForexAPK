package com.daftarche.notes

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class WidgetActionReceiver : BroadcastReceiver() {
    companion object {
        const val ACTION_TOGGLE = "com.daftarche.notes.TOGGLE"
        const val ACTION_CLOSE = "com.daftarche.notes.CLOSE"
        const val ACTION_RANGE = "com.daftarche.notes.RANGE"
        const val ACTION_REFRESH = "com.daftarche.notes.REFRESH"
    }

    override fun onReceive(c: Context, i: Intent) {
        when (i.action) {
            ACTION_TOGGLE -> {
                val key = i.getStringExtra("key") ?: return
                if (i.getBooleanExtra("open", false)) {
                    Store.setOpenKey(c, key)
                    WidgetUpdater.updateAll(c)
                    return
                }
                Store.setDone(c, key, !Store.isDone(c, key))
                WidgetUpdater.updateAll(c)
            }
            ACTION_CLOSE -> {
                Store.setOpenKey(c, "")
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
