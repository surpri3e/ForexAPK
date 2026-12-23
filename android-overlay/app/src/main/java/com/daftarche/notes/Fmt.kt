package com.daftarche.notes

import android.icu.text.SimpleDateFormat
import android.icu.util.ULocale
import java.util.Calendar
import java.util.Date
import java.util.Locale

/** قالب‌بندی فارسی: ارقام فارسی، تاریخ شمسی (با ICU خود اندروید)، ساعت */
object Fmt {
    fun fa(s: String): String {
        val sb = StringBuilder()
        for (ch in s) sb.append(if (ch in '0'..'9') ('۰' + (ch - '0')) else ch)
        return sb.toString()
    }

    private fun persian(pattern: String, ms: Long): String {
        return try {
            fa(SimpleDateFormat(pattern, ULocale("fa_IR@calendar=persian")).format(Date(ms)))
        } catch (e: Throwable) {
            fa(java.text.SimpleDateFormat(pattern, Locale.US).format(Date(ms)))
        }
    }

    fun dayMonth(ms: Long): String = persian("d MMMM", ms)
    fun weekday(ms: Long): String = persian("EEEE", ms)

    private val DAYS = arrayOf("یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه")

    /** نام روز هفته از رشته‌ی yyyy-MM-dd */
    fun dayName(iso: String): String = try {
        val p = iso.split("-")
        val c = Calendar.getInstance()
        c.set(p[0].toInt(), p[1].toInt() - 1, p[2].toInt(), 12, 0, 0)
        DAYS[c.get(Calendar.DAY_OF_WEEK) - 1]
    } catch (e: Exception) { "" }

    fun hm(ms: Long): String {
        val c = Calendar.getInstance()
        c.timeInMillis = ms
        return fa(String.format(Locale.US, "%02d:%02d", c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE)))
    }

    fun faHm(hhmm: String): String = fa(hhmm)
}
