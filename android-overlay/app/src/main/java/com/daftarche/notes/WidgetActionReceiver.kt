package com.daftarche.notes

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class WidgetActionReceiver : BroadcastReceiver() {
    companion object {
        const val ACTION_TOGGLE = "com.daftarche.notes.TOGGLE"
        const val ACTION_CLOSE = "com.daftarche.notes.CLOSE"
        const val ACTION_RANGE = "com.daftarche.notes.RANGE"
        const val ACTION_HIDE = "com.daftarche.notes.HIDE"
        const val ACTION_DELMODE = "com.daftarche.notes.DELMODE"
        const val ACTION_REFRESH = "com.daftarche.notes.REFRESH"
        const val ACTION_MEMO_OPEN = "com.daftarche.notes.MEMO_OPEN"
        const val ACTION_MEMO_CLOSE = "com.daftarche.notes.MEMO_CLOSE"
        const val ACTION_MEMO_DEL = "com.daftarche.notes.MEMO_DEL"
        const val ACTION_MEMO_PIN = "com.daftarche.notes.MEMO_PIN"
    }

    override fun onReceive(c: Context, i: Intent) {
        when (i.action) {
            ACTION_TOGGLE -> {
                if (Store.hidden(c)) return
                val key = i.getStringExtra("key") ?: return
                if (key.isEmpty()) return
                if (i.getBooleanExtra("del", false)) {
                    // حذف سریع (فقط وقتی حالت حذف روشن است)
                    if (Store.delMode(c)) {
                        Store.deleteTask(c, key)
                        Scheduler.scheduleAll(c)
                        WidgetUpdater.updateAll(c)
                    }
                    return
                }
                if (i.getBooleanExtra("open", false)) {
                    Store.setOpenKey(c, key)
                    WidgetUpdater.updateAll(c)
                    return
                }
                Store.setDone(c, key, !Store.isDone(c, key))
                WidgetUpdater.updateAll(c)
            }
            ACTION_MEMO_OPEN -> {
                if (Store.hidden(c)) return
                val id = i.getStringExtra("id") ?: return
                if (id.isEmpty()) return
                Store.setMemoOpen(c, id)
                WidgetUpdater.updateAll(c)
            }
            ACTION_MEMO_CLOSE -> {
                Store.setMemoOpen(c, "")
                WidgetUpdater.updateAll(c)
            }
            ACTION_MEMO_PIN -> {
                val id = i.getStringExtra("id") ?: return
                if (id.isEmpty()) return
                Store.pinMemo(c, id)
                WidgetUpdater.updateAll(c)
            }
            ACTION_MEMO_DEL -> {
                // حذف با دو لمس: لمس اول فقط هشدار می‌دهد
                val id = i.getStringExtra("id") ?: return
                if (id.isEmpty()) return
                if (Store.memoConfirm(c) == id) {
                    Store.deleteMemo(c, id)
                    Store.setMemoOpen(c, "")
                } else {
                    Store.setMemoConfirm(c, id)
                }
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
            ACTION_DELMODE -> {
                if (Store.hidden(c)) return
                Store.setDelMode(c, !Store.delMode(c))
                Store.setOpenKey(c, "")
                WidgetUpdater.updateAll(c)
            }
            ACTION_HIDE -> {
                Store.setHidden(c, !Store.hidden(c))
                if (Store.hidden(c)) Store.setDelMode(c, false)
                Store.setOpenKey(c, "")
                WidgetUpdater.updateAll(c)
            }
            ACTION_REFRESH -> {
                Scheduler.scheduleMidnight(c)
                WidgetUpdater.updateAll(c)
            }
        }
    }
}
