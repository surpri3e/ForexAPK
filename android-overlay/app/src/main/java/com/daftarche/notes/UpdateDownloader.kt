package com.daftarche.notes

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/**
 * دانلود APK نسخه‌ی جدید، مستقل از صفحه‌ی برنامه:
 *  - با بیرون رفتن از صفحه قطع نمی‌شود؛ پیشرفت در اعلان دیده می‌شود؛
 *  - پایان دانلود با اعلان «آماده‌ی نصب» خبر داده می‌شود و فایل دانلودشده می‌ماند؛
 *  - نصب با یک لمس روی اعلان (یا از داخل برنامه) انجام می‌شود.
 */
object UpdateDownloader {
    private const val PREFS = "daftarche_dl"
    private const val CH = "updates"
    private const val NID = 7101

    @Volatile private var running = false
    @Volatile private var pct = 0
    @Volatile var onEvent: ((String, Int) -> Unit)? = null   // ("progress"|"done"|"fail", pct)

    private fun sp(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    private fun dir(c: Context) = File(c.cacheDir, "updates").apply { mkdirs() }
    private fun fileOf(c: Context): File? {
        val p = sp(c).getString("file", "") ?: ""
        return if (p.isNotEmpty() && File(p).isFile) File(p) else null
    }

    fun status(c: Context): JSONObject {
        val o = JSONObject()
        val f = fileOf(c)
        val done = sp(c).getBoolean("done", false) && f != null
        o.put("state", if (running) "running" else if (done) "done" else "idle")
        o.put("pct", if (running) pct else if (done) 100 else 0)
        o.put("tag", sp(c).getString("tag", ""))
        o.put("size", if (done) f!!.length() else 0L)
        return o
    }

    private fun ensureChannel(c: Context) {
        if (Build.VERSION.SDK_INT >= 26) {
            val nm = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (nm.getNotificationChannel(CH) == null) {
                val ch = NotificationChannel(CH, "به‌روزرسانی برنامه", NotificationManager.IMPORTANCE_DEFAULT)
                ch.description = "دانلود و نصب نسخه‌ی تازه‌ی دفترچه"
                nm.createNotificationChannel(ch)
            }
        }
    }

    private fun notify(c: Context, n: android.app.Notification) {
        try { NotificationManagerCompat.from(c).notify(NID, n) } catch (e: SecurityException) { } catch (e: Exception) { }
    }

    private fun progressNote(c: Context, p: Int, text: String): android.app.Notification =
        NotificationCompat.Builder(c, CH)
            .setSmallIcon(R.drawable.ic_stat_notify)
            .setContentTitle("دانلود دفترچه")
            .setContentText(text)
            .setProgress(100, p, false)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()

    private fun installIntent(c: Context, f: File): Intent {
        val uri = FileProvider.getUriForFile(c, c.packageName + ".fileprovider", f)
        return Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        }
    }

    private fun readyNote(c: Context, f: File, tag: String): android.app.Notification {
        val pi = PendingIntent.getActivity(c, 7102, installIntent(c, f), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        return NotificationCompat.Builder(c, CH)
            .setSmallIcon(R.drawable.ic_stat_notify)
            .setContentTitle("نسخه‌ی تازه‌ی دفترچه آماده‌ی نصب است")
            .setContentText("برای نصب بزنید؛ اطلاعات شما حفظ می‌شود")
            .setContentIntent(pi)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .build()
    }

    /** شروع دانلود (اگر همین نسخه قبلاً کامل دانلود شده باشد، دوباره دانلود نمی‌شود) */
    fun start(c: Context, url: String, tag: String) {
        val app = c.applicationContext
        if (running) return
        val old = fileOf(app)
        if (old != null && sp(app).getBoolean("done", false) && sp(app).getString("tag", "") == tag) {
            onEvent?.invoke("done", 100)
            return
        }
        running = true
        pct = 0
        sp(app).edit().putBoolean("done", false).putString("tag", tag).putString("file", "").apply()
        ensureChannel(app)
        Thread {
            var con: HttpURLConnection? = null
            try {
                val d = dir(app)
                d.listFiles()?.forEach { it.delete() }
                val part = File(d, "daftarche-$tag.apk.part")
                val fin = File(d, "daftarche-$tag.apk")
                con = URL(url).openConnection() as HttpURLConnection
                con.connectTimeout = 15000
                con.readTimeout = 30000
                con.setRequestProperty("User-Agent", "Daftarche-App")
                if (con.responseCode !in 200..299) throw Exception("http " + con.responseCode)
                val total = con.contentLength.toLong()
                var got = 0L
                var last = -1
                notify(app, progressNote(app, 0, "در حال دانلود…"))
                con.inputStream.use { ins ->
                    part.outputStream().use { out ->
                        val buf = ByteArray(32 * 1024)
                        while (true) {
                            val n = ins.read(buf)
                            if (n < 0) break
                            out.write(buf, 0, n)
                            got += n
                            if (total > 0) {
                                val p = (got * 100 / total).toInt()
                                if (p != last) {
                                    last = p
                                    pct = p
                                    onEvent?.invoke("progress", p)
                                    if (p % 3 == 0) notify(app, progressNote(app, p, "$p٪".let { Fmt.fa(it) }))
                                }
                            }
                        }
                    }
                }
                if (total > 0 && part.length() != total) throw Exception("incomplete")
                if (!part.renameTo(fin)) throw Exception("rename")
                sp(app).edit().putBoolean("done", true).putString("file", fin.absolutePath).apply()
                running = false
                pct = 100
                notify(app, readyNote(app, fin, tag))
                onEvent?.invoke("done", 100)
            } catch (e: Exception) {
                running = false
                sp(app).edit().putBoolean("done", false).putString("file", "").apply()
                try { dir(app).listFiles()?.forEach { it.delete() } } catch (x: Exception) { }
                notify(
                    app,
                    NotificationCompat.Builder(app, CH)
                        .setSmallIcon(R.drawable.ic_stat_notify)
                        .setContentTitle("دانلود دفترچه ناموفق بود")
                        .setContentText("اتصال اینترنت را بررسی کنید و دوباره تلاش کنید")
                        .setAutoCancel(true)
                        .build()
                )
                onEvent?.invoke("fail", 0)
            } finally {
                con?.disconnect()
            }
        }.start()
    }

    /** باز کردن نصب‌کننده‌ی سیستم برای فایل دانلودشده */
    fun install(c: Context): Boolean {
        val f = fileOf(c) ?: return false
        return try {
            c.startActivity(installIntent(c, f))
            try { NotificationManagerCompat.from(c).cancel(NID) } catch (e: Exception) { }
            true
        } catch (e: Exception) {
            false
        }
    }
}
