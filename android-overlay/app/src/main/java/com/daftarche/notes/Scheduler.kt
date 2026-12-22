package com.daftarche.notes

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import java.util.Calendar

/** زمان‌بندی بومی یادآورها با AlarmManager (حتی وقتی برنامه بسته است یا گوشی ریستارت شده) */
object Scheduler {
    const val ACTION_REMINDER = "com.daftarche.notes.REMINDER"
    private const val PREFS = "daftarche"
    private const val K_KEYS = "alarm_keys"

    private fun am(c: Context) = c.getSystemService(Context.ALARM_SERVICE) as AlarmManager

    fun canExact(c: Context): Boolean = Build.VERSION.SDK_INT < 31 || am(c).canScheduleExactAlarms()

    private fun baseIntent(c: Context, key: String): Intent =
        Intent(c, AlarmReceiver::class.java).apply {
            action = ACTION_REMINDER
            data = Uri.parse("daftarche://alarm/" + Uri.encode(key))
        }

    fun scheduleOne(c: Context, r: Reminder) {
        val i = baseIntent(c, r.key).apply {
            putExtra("key", r.key)
            putExtra("noteId", r.noteId)
            putExtra("occ", r.occ)
            putExtra("at", r.at)
            putExtra("title", r.title)
            putExtra("text", r.text)
            putExtra("repeat", r.repeat)
            putExtra("last", r.last)
            putExtra("sound", r.sound)
        }
        val pi = PendingIntent.getBroadcast(c, r.key.hashCode(), i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val mgr = am(c)
        try {
            if (canExact(c)) mgr.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, r.at, pi)
            else mgr.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, r.at, pi)
        } catch (e: SecurityException) {
            mgr.set(AlarmManager.RTC_WAKEUP, r.at, pi)
        }
    }

    fun cancelAll(c: Context) {
        val sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val keys = sp.getStringSet(K_KEYS, emptySet()) ?: emptySet()
        for (k in keys) {
            val pi = PendingIntent.getBroadcast(c, k.hashCode(), baseIntent(c, k), PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE)
            if (pi != null) {
                am(c).cancel(pi)
                pi.cancel()
            }
        }
        sp.edit().remove(K_KEYS).apply()
    }

    fun scheduleAll(c: Context) {
        cancelAll(c)
        val now = System.currentTimeMillis()
        val keys = HashSet<String>()
        for (r in Store.reminders(c)) {
            if (r.at <= now) continue
            scheduleOne(c, r)
            keys.add(r.key)
        }
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putStringSet(K_KEYS, keys).apply()
        scheduleMidnight(c)
    }

    /** هر نیمه‌شب ویجت‌ها برای روز جدید به‌روز می‌شوند */
    fun scheduleMidnight(c: Context) {
        val cal = Calendar.getInstance()
        cal.add(Calendar.DAY_OF_YEAR, 1)
        cal.set(Calendar.HOUR_OF_DAY, 0)
        cal.set(Calendar.MINUTE, 1)
        cal.set(Calendar.SECOND, 0)
        cal.set(Calendar.MILLISECOND, 0)
        val i = Intent(c, WidgetActionReceiver::class.java).apply {
            action = WidgetActionReceiver.ACTION_REFRESH
            data = Uri.parse("daftarche://refresh")
        }
        val pi = PendingIntent.getBroadcast(c, 7001, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        try {
            am(c).setAndAllowWhileIdle(AlarmManager.RTC, cal.timeInMillis, pi)
        } catch (e: SecurityException) {
            am(c).set(AlarmManager.RTC, cal.timeInMillis, pi)
        }
    }

    /** زمان بعدی برای یادآور تکرارشونده (ماهانه بر پایه‌ی تقویم شمسی) */
    fun nextAt(at: Long, repeat: String): Long {
        return when (repeat) {
            "daily" -> at + 24L * 3600 * 1000
            "weekly" -> at + 7L * 24 * 3600 * 1000
            "monthly" -> try {
                val cal = android.icu.util.Calendar.getInstance(android.icu.util.ULocale("fa_IR@calendar=persian"))
                cal.timeInMillis = at
                cal.add(android.icu.util.Calendar.MONTH, 1)
                cal.timeInMillis
            } catch (e: Throwable) {
                at + 30L * 24 * 3600 * 1000
            }
            else -> 0L
        }
    }
}
