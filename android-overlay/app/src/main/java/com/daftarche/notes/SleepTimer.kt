package com.daftarche.notes

import android.app.ActivityManager
import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.view.KeyEvent
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

/** تایمر خاموشی: پایان زمان → توقف پخش رسانه‌ی برنامه‌های دیگر، بستن برنامه‌های پس‌زمینه و (اختیاری) باز کردن دفترچه */
object SleepTimer {
    const val ACTION = "com.daftarche.notes.SLEEP_END"
    private const val PREFS = "daftarche"

    private fun am(c: Context) = c.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    private fun sp(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    private fun pi(c: Context, flags: Int = PendingIntent.FLAG_UPDATE_CURRENT): PendingIntent? {
        val i = Intent(c, SleepReceiver::class.java).apply {
            action = ACTION
            data = Uri.parse("daftarche://sleep-end")
        }
        return PendingIntent.getBroadcast(c, 7002, i, flags or PendingIntent.FLAG_IMMUTABLE)
    }

    fun sel(c: Context): Int = sp(c).getInt("sleep_sel", 30)
    fun setSel(c: Context, m: Int) { sp(c).edit().putInt("sleep_sel", m.coerceIn(5, 720)).apply() }
    fun total(c: Context): Long = sp(c).getLong("sleep_total", 0L)

    fun setOpts(c: Context, pause: Boolean, kill: Boolean, open: Boolean, lock: Boolean) {
        sp(c).edit().putBoolean("sleep_pause", pause).putBoolean("sleep_kill", kill).putBoolean("sleep_open", open).putBoolean("sleep_lock", lock).apply()
    }

    /** شروع با گزینه‌های ذخیره‌شده (برای ویجت و کاشی) */
    fun startMinutes(c: Context, min: Int) {
        val (pa, ki, op) = opts(c)
        start(c, System.currentTimeMillis() + min * 60_000L, pa, ki, op, lock(c), min, min * 60_000L)
    }

    /** افزودن دقیقه به تایمر فعال */
    fun extend(c: Context, min: Int) {
        val t = endAt(c)
        if (t <= 0) return
        val (pa, ki, op) = opts(c)
        val nt = total(c) + min * 60_000L
        start(c, t + min * 60_000L, pa, ki, op, lock(c), Math.round(nt / 60_000.0).toInt(), nt)
    }

    fun start(c: Context, endAt: Long, pause: Boolean, kill: Boolean, open: Boolean, lock: Boolean = false, minutes: Int = 0, totalMs: Long = 0L) {
        if (minutes > 0) setSel(c, minutes)
        sp(c).edit().putLong("sleep_total", if (totalMs > 0) totalMs else maxOf(0L, endAt - System.currentTimeMillis())).putBoolean("sleep_lock", lock).putLong("sleep_end", endAt).putBoolean("sleep_pause", pause)
            .putBoolean("sleep_kill", kill).putBoolean("sleep_open", open).apply()
        schedule(c, endAt)
        SleepUi.refreshAll(c)
    }

    private fun schedule(c: Context, endAt: Long) {
        val p = pi(c) ?: return
        try {
            if (Scheduler.canExact(c)) am(c).setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endAt, p)
            else am(c).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endAt, p)
        } catch (e: SecurityException) {
            am(c).set(AlarmManager.RTC_WAKEUP, endAt, p)
        }
    }

    fun cancel(c: Context) {
        pi(c, PendingIntent.FLAG_NO_CREATE)?.let { am(c).cancel(it); it.cancel() }
        sp(c).edit().remove("sleep_end").apply()
        SleepUi.refreshAll(c)
    }

    fun endAt(c: Context): Long {
        val t = sp(c).getLong("sleep_end", 0L)
        return if (t > System.currentTimeMillis()) t else 0L
    }

    fun opts(c: Context): Triple<Boolean, Boolean, Boolean> =
        Triple(sp(c).getBoolean("sleep_pause", true), sp(c).getBoolean("sleep_kill", true), sp(c).getBoolean("sleep_open", false))

    fun log(c: Context): String = sp(c).getString("sleep_log", "") ?: ""

    fun lock(c: Context): Boolean = sp(c).getBoolean("sleep_lock", true)

    /** پس از ریستارت گوشی تایمر فعال دوباره زمان‌بندی می‌شود */
    fun restore(c: Context) {
        val t = endAt(c)
        if (t > 0) schedule(c, t)
        SleepUi.refreshAll(c)
    }

    fun canOverlay(c: Context): Boolean = Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(c)

    /** توقف پخش: کلید رسانه + گرفتن فوکوس صدا (پخش‌کننده‌ها خودشان متوقف می‌شوند) */
    fun pauseMedia(c: Context): AudioFocusHolder? {
        val a = c.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        try {
            for (code in intArrayOf(KeyEvent.KEYCODE_MEDIA_PAUSE, KeyEvent.KEYCODE_MEDIA_STOP)) {
                a.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, code))
                a.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_UP, code))
            }
        } catch (e: Exception) { }
        return try {
            val listener = AudioManager.OnAudioFocusChangeListener { }
            if (Build.VERSION.SDK_INT >= 26) {
                val req = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                    .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
                    .setOnAudioFocusChangeListener(listener).build()
                a.requestAudioFocus(req)
                AudioFocusHolder(a, req, listener)
            } else {
                @Suppress("DEPRECATION") a.requestAudioFocus(listener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN)
                AudioFocusHolder(a, null, listener)
            }
        } catch (e: Exception) { null }
    }

    class AudioFocusHolder(val a: AudioManager, val req: AudioFocusRequest?, val l: AudioManager.OnAudioFocusChangeListener) {
        fun release() {
            // فوکوس را نگه می‌داریم تا پخش‌کننده‌ها «از دست رفتن دائمی» ببینند و خودشان از سر نگیرند
        }
    }

    /** بستن فرایندهای پس‌زمینه‌ی همه‌ی برنامه‌ها (مثل «افزایش سرعت»)؛ تعداد برنامه‌های هدف را برمی‌گرداند */
    fun killOthers(c: Context): Int {
        val pm = c.packageManager
        val act = c.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        val skip = HashSet<String>()
        skip.add(c.packageName); skip.add("android"); skip.add("com.android.systemui")
        try {
            pm.resolveActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), 0)?.activityInfo?.packageName?.let { skip.add(it) }
        } catch (e: Exception) { }
        val apps = try {
            pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0).map { it.activityInfo.packageName }.toSet()
        } catch (e: Exception) { emptySet() }
        var n = 0
        for (p in apps) {
            if (p in skip) continue
            val low = p.lowercase()
            if (low.contains("clock") || low.contains("alarm") || low.contains("deskclock")) continue // آلارم بیدارباش دست نخورد
            try { act.killBackgroundProcesses(p); n++ } catch (e: Exception) { }
        }
        return n
    }

    private fun saveLog(c: Context, t: String) {
        val f = java.text.SimpleDateFormat("HH:mm:ss", java.util.Locale.US).format(java.util.Date())
        sp(c).edit().putString("sleep_log", "$f  $t").apply()
    }

    /** اجرای کامل خاموشی (روی ترد پس‌زمینه صدا زده شود) */
    fun run(c: Context, pause: Boolean, kill: Boolean, open: Boolean, lock: Boolean): String {
        val log = StringBuilder()
        fun l(x: String) { log.append(x).append(" ← ") }
        var note = ""
        // «بستن» بدون توقف پخش بی‌معناست: برنامه‌ی در حال پخش سرویس پیش‌زمینه دارد و بسته نمی‌شود
        if (pause || kill) { pauseMedia(c); note = "پخش متوقف شد."; l("توقف پخش") }
        if (kill || lock) {
            if (kill) { MainActivity.closeUi(); Thread.sleep(2500); pauseMedia(c); killOthers(c); l("بستن پروسه‌ها ۱") }
            var svc = SleepAccessibility.inst
            var w = 0
            while (svc == null && w < 8 && SleepAccessibility.enabled(c)) { Thread.sleep(700); svc = SleepAccessibility.inst; w++ }
            l(if (svc != null) "دسترسی‌پذیری: وصل" else if (SleepAccessibility.enabled(c)) "دسترسی‌پذیری: روشن اما وصل نشد" else "دسترسی‌پذیری: خاموش")
            val pw = c.getSystemService(Context.POWER_SERVICE) as PowerManager
            val km = c.getSystemService(Context.KEYGUARD_SERVICE) as android.app.KeyguardManager
            if (svc == null) {
                note += " برای بستن همه‌ی برنامه‌ها «دسترسی‌پذیری» را روشن کن."
            } else if (!pw.isInteractive) {
                // صفحه خاموش است: روشنش نمی‌کنیم تا خواب خراب نشود
                l("صفحه خاموش بود؛ بدون روشن کردن")
                note += " صفحه خاموش بود؛ برای اینکه روشن نشود فقط پخش متوقف و پروسه‌های پس‌زمینه بسته شد."
            } else {
                var locked = km.isKeyguardLocked
                val secure = km.isDeviceSecure
                l("صفحه روشن بود")
                if (locked && !secure) {
                    // قفل ساده (فقط کشیدن): با یک صفحه‌ی شفاف قفل را برمی‌داریم
                    SleepDismissActivity.done = false
                    try {
                        svc.startActivity(Intent(c, SleepDismissActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION))
                    } catch (e: Exception) { }
                    for (i in 0 until 10) { Thread.sleep(400); if (!km.isKeyguardLocked) break }
                    locked = km.isKeyguardLocked
                    l(if (locked) "باز کردن قفل ساده نشد" else "قفل ساده برداشته شد")
                }
                l(if (secure) "قفل امن (رمز/اثرانگشت)" else "قفل ساده یا بدون قفل")
                l(if (locked) "قفل گوشی فعال" else "قفل باز")
                if (locked) {
                    note += " قفل گوشی فعال بود؛ اندروید اجازه‌ی باز کردن «برنامه‌های اخیر» را نمی‌دهد. فقط پروسه‌های پس‌زمینه بسته شد."
                } else if (kill) {
                    val ok = svc.closeAll(lock)
                    l(if (ok) "دکمه‌ی بستن همه زده شد" else "دکمه‌ی بستن همه پیدا نشد")
                    note += if (ok) " فرمان «بستن همه» زده شد." else " دکمه‌ی «بستن همه» پیدا نشد."
                } else if (Build.VERSION.SDK_INT >= 28) {
                    svc.performGlobalAction(android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_LOCK_SCREEN)
                }
                if (locked && lock && Build.VERSION.SDK_INT >= 28) svc.performGlobalAction(android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_LOCK_SCREEN)
            }
            if (kill) {
                // برنامه‌ای که بعد از توقف پخش از پیش‌زمینه افتاده، در دورهای بعد بسته می‌شود
                for (i in 0 until 3) { Thread.sleep(4000); pauseMedia(c); killOthers(c) }
                l("بستن پروسه‌ها ۲")
            }
        } else if (open) {
            l("باز کردن دفترچه"); saveLog(c, log.toString()); openNotebook(c, note)
            return note
        }
        saveLog(c, log.toString())
        notify(c, note)
        return note
    }

    private fun notify(c: Context, note: String) {
        try {
            Notifier.ensureChannel(c, "silent")
            val i = Intent(c, MainActivity::class.java).apply { action = Intent.ACTION_VIEW; data = Uri.parse("daftarche://sleep"); flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP }
            val open = PendingIntent.getActivity(c, 7003, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            val b = NotificationCompat.Builder(c, Notifier.channelId("silent"))
                .setSmallIcon(R.drawable.ic_stat_notify).setContentTitle("خاموشی انجام شد")
                .setContentText(note.trim()).setStyle(NotificationCompat.BigTextStyle().bigText(note.trim()))
                .setAutoCancel(true).setContentIntent(open).setPriority(NotificationCompat.PRIORITY_LOW)
            NotificationManagerCompat.from(c).notify(7004, b.build())
        } catch (e: SecurityException) { }
    }

    private fun openNotebook(c: Context, note: String) {
        val pw = c.getSystemService(Context.POWER_SERVICE) as PowerManager
        val i = Intent(c, MainActivity::class.java).apply {
            action = Intent.ACTION_VIEW
            data = Uri.parse("daftarche://sleep")
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        // صفحه‌ی خاموش را بیدار نمی‌کنیم تا خواب خراب نشود
        if (pw.isInteractive) {
            try { c.startActivity(i) } catch (e: Exception) { }
        }
        notify(c, note)
    }
}

class SleepReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        if (i.action != SleepTimer.ACTION) return
        val (pause, kill, open) = SleepTimer.opts(c)
        val ctx = c.applicationContext
        val pr = goAsync()
        // پردازنده تا پایان کار بیدار می‌ماند؛ وگرنه مراحل آخر بعداً (وقتی گوشی را باز می‌کنی) اجرا می‌شدند
        val wl = (ctx.getSystemService(Context.POWER_SERVICE) as PowerManager).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "daftarche:sleepRun")
        try { wl.acquire(90_000L) } catch (e: Exception) { }
        Thread {
            try {
                SleepTimer.run(ctx, pause, kill, open, SleepTimer.lock(ctx))
            } catch (e: Exception) {
            } finally {
                ctx.getSharedPreferences("daftarche", Context.MODE_PRIVATE).edit().remove("sleep_end").apply()
                SleepUi.refreshAll(ctx)
                try { if (wl.isHeld) wl.release() } catch (e: Exception) { }
                pr.finish()
                // اگر سرویس دسترسی‌پذیری روشن است سیستم پروسه را دوباره بالا می‌آورد؛ پس بی‌فایده می‌کشیمش
                if (kill && SleepAccessibility.inst == null) android.os.Process.killProcess(android.os.Process.myPid())
            }
        }.start()
    }
}
