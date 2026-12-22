package com.daftarche.notes

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class AlarmReceiver : BroadcastReceiver() {
    companion object {
        const val ACTION_SNOOZE = "com.daftarche.notes.SNOOZE"
        const val ACTION_DONE = "com.daftarche.notes.DONE"

        fun fromIntent(i: Intent): Reminder? {
            val key = i.getStringExtra("key") ?: return null
            return Reminder(
                key = key,
                noteId = i.getStringExtra("noteId") ?: "",
                occ = i.getStringExtra("occ") ?: "",
                at = i.getLongExtra("at", 0L),
                title = i.getStringExtra("title") ?: "یادآور",
                text = i.getStringExtra("text") ?: "",
                repeat = i.getStringExtra("repeat") ?: "none",
                last = i.getBooleanExtra("last", false),
                sound = i.getStringExtra("sound") ?: "",
            )
        }

        fun snooze(c: Context, r: Reminder, notifId: Int) {
            Notifier.cancel(c, notifId)
            val at = System.currentTimeMillis() + 10L * 60 * 1000
            Scheduler.scheduleOne(c, r.copy(key = "snooze|" + r.noteId + "|" + at, at = at, repeat = "none", last = false))
        }

        fun done(c: Context, r: Reminder, notifId: Int) {
            Notifier.cancel(c, notifId)
            if (r.occ.isNotEmpty()) {
                Store.setDone(c, r.noteId + "@" + r.occ, true)
                WidgetUpdater.updateAll(c)
            }
        }
    }

    override fun onReceive(c: Context, i: Intent) {
        val r = fromIntent(i) ?: return
        when (i.action) {
            Scheduler.ACTION_REMINDER -> {
                Notifier.show(c, r)
                // تکرار: وقتی آخرین یادآور فهرست رسید، نوبت بعدی خودکار زمان‌بندی می‌شود
                if (r.last && r.repeat != "none") {
                    val next = Scheduler.nextAt(r.at, r.repeat)
                    if (next > System.currentTimeMillis()) {
                        val occNext = if (r.occ.isEmpty()) "" else shiftOcc(r)
                        val nr = r.copy(key = r.noteId + "|roll|" + next, at = next, occ = occNext)
                        Store.appendReminder(c, nr)
                        Scheduler.scheduleOne(c, nr)
                    }
                }
            }
            ACTION_SNOOZE -> snooze(c, r, i.getIntExtra("notifId", r.key.hashCode()))
            ACTION_DONE -> done(c, r, i.getIntExtra("notifId", r.key.hashCode()))
        }
    }

    private fun shiftOcc(r: Reminder): String {
        val next = Scheduler.nextAt(r.at, r.repeat)
        val diffDays = Math.round((next - r.at) / 86400000.0).toInt()
        return try {
            val f = java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US)
            val d = f.parse(r.occ) ?: return ""
            val cal = java.util.Calendar.getInstance()
            cal.time = d
            cal.add(java.util.Calendar.DAY_OF_YEAR, diffDays)
            f.format(cal.time)
        } catch (e: Exception) {
            ""
        }
    }
}
