package com.daftarche.notes

import android.Manifest
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.app.NotificationManager
import android.content.ContentValues
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.provider.Settings
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import java.io.File

/** پل بین برنامه‌ی وب (JavaScript) و قابلیت‌های بومی اندروید: ویجت، اعلان، آلارم، ذخیره‌ی فایل */
@CapacitorPlugin(
    name = "Daftarche",
    permissions = [Permission(strings = [Manifest.permission.POST_NOTIFICATIONS], alias = "notifications")]
)
class DaftarchePlugin : Plugin() {

    private fun statusObj(): JSObject {
        val o = JSObject()
        o.put("notifications", Notifier.enabled(context))
        o.put("exactAlarms", Scheduler.canExact(context))
        o.put("sdk", Build.VERSION.SDK_INT)
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        o.put("fullScreen", if (Build.VERSION.SDK_INT >= 34) nm.canUseFullScreenIntent() else true)
        o.put("manufacturer", Build.MANUFACTURER ?: "")
        return o
    }

    @PluginMethod
    fun status(call: PluginCall) {
        call.resolve(statusObj())
    }

    @PluginMethod
    fun askPermissions(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "permCallback")
        } else {
            call.resolve(statusObj())
        }
    }

    @PermissionCallback
    private fun permCallback(call: PluginCall) {
        Scheduler.scheduleAll(context)
        call.resolve(statusObj())
    }

    /** اعلان آزمایشی ۵ ثانیه بعد، برای اطمینان از کارکرد یادآورها */
    @PluginMethod
    fun testNotification(call: PluginCall) {
        val at = System.currentTimeMillis() + 5000
        Scheduler.scheduleOne(
            context,
            Reminder(key = "test|$at", noteId = "", occ = "", at = at, title = "آزمایش یادآور", text = "اگر این پیام را می‌بینید، یادآورها درست کار می‌کنند ✓", repeat = "none", last = false)
        )
        call.resolve(statusObj())
    }

    @PluginMethod
    fun openExactAlarmSettings(call: PluginCall) {
        try {
            if (Build.VERSION.SDK_INT >= 31) {
                val i = Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + context.packageName))
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(i)
            }
            call.resolve()
        } catch (e: Exception) {
            call.reject(e.message)
        }
    }

    private fun launch(call: PluginCall, i: Intent) {
        try {
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(i)
            call.resolve()
        } catch (e: Exception) {
            call.reject(e.message ?: "cannot open")
        }
    }

    @PluginMethod
    fun openFullScreenSettings(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= 34) {
            launch(call, Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + context.packageName)))
        } else {
            call.resolve()
        }
    }

    @PluginMethod
    fun openAppSettings(call: PluginCall) {
        launch(call, Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + context.packageName)))
    }

    /** صفحه‌ی «شروع خودکار» در شیائومی/ردمی/پوکو؛ در غیر این صورت تنظیمات برنامه */
    @PluginMethod
    fun openAutostart(call: PluginCall) {
        val i = Intent().setComponent(ComponentName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"))
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        try {
            context.startActivity(i)
            call.resolve()
        } catch (e: Exception) {
            launch(call, Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + context.packageName)))
        }
    }

    /** افزودن ویجت به صفحه‌ی اصلی از داخل برنامه */
    @PluginMethod
    fun pinWidget(call: PluginCall) {
        val cls = when (call.getString("kind")) {
            "medium" -> MediumWidget::class.java
            "large" -> LargeWidget::class.java
            "weather" -> WeatherWidget::class.java
            "weekwx" -> WeatherWeekWidget::class.java
            else -> SmallWidget::class.java
        }
        val mgr = AppWidgetManager.getInstance(context)
        var ok = false
        if (Build.VERSION.SDK_INT >= 26 && mgr.isRequestPinAppWidgetSupported) {
            ok = mgr.requestPinAppWidget(ComponentName(context, cls), null, null)
        }
        val o = JSObject()
        o.put("ok", ok)
        call.resolve(o)
    }

    /** شهر انتخاب‌شده برای هوا؛ داده در پس‌زمینه دریافت و ویجت به‌روز می‌شود */
    @PluginMethod
    fun setWeatherCity(call: PluginCall) {
        val name = call.getString("name")
        val lat = call.getDouble("lat")
        val lon = call.getDouble("lon")
        if (name == null || lat == null || lon == null) {
            call.reject("bad city")
            return
        }
        Weather.setCity(context, name, lat, lon)
        Weather.renderAll(context)
        Weather.refreshAsync(context, true)
        call.resolve()
    }

    /** نسخه‌ی نصب‌شده */
    @PluginMethod
    fun appVersion(call: PluginCall) {
        val o = JSObject()
        try {
            val i = context.packageManager.getPackageInfo(context.packageName, 0)
            o.put("name", i.versionName ?: "")
            o.put("code", if (Build.VERSION.SDK_INT >= 28) i.longVersionCode else i.versionCode.toLong())
        } catch (e: Exception) {
            o.put("name", ""); o.put("code", 0)
        }
        o.put("web", WebUpdater.webBuild(context))
        o.put("native", WebUpdater.nativeHash(context))
        call.resolve(o)
    }

    /** بررسی نسخه‌ی تازه: kind = none | web (به‌روزرسانی سبک) | apk (نصب کامل) */
    @PluginMethod
    fun webCheck(call: PluginCall) {
        Thread {
            try {
                val r = WebUpdater.check(context)
                val o = JSObject(r.toString())
                call.resolve(o)
            } catch (e: Exception) {
                call.reject("check failed: " + (e.message ?: ""))
            }
        }.start()
    }

    /** دانلود فقط فایل‌های تغییرکرده و آماده‌سازی نسخه‌ی تازه‌ی وب */
    @PluginMethod
    fun webApply(call: PluginCall) {
        Thread {
            try {
                var last = -1
                val b = WebUpdater.apply(context) { pct ->
                    if (pct != last) {
                        last = pct
                        val e = JSObject(); e.put("pct", pct)
                        notifyListeners("updateProgress", e)
                    }
                }
                val o = JSObject(); o.put("build", b)
                call.resolve(o)
            } catch (e: Exception) {
                call.reject("apply failed: " + (e.message ?: ""))
            }
        }.start()
    }

    /** بارگذاری دوباره‌ی صفحه از نسخه‌ی تازه */
    @PluginMethod
    fun webReload(call: PluginCall) {
        val dir = WebUpdater.activeDir(context)
        if (dir.isEmpty()) { call.reject("no bundle"); return }
        activity.runOnUiThread {
            try { bridge.setServerBasePath(dir) } catch (e: Exception) { }
        }
        call.resolve()
    }

    /** نسخه‌ی وب با موفقیت بالا آمد (جلوی بازگشت خودکار را می‌گیرد) */
    @PluginMethod
    fun webOk(call: PluginCall) {
        WebUpdater.confirm(context)
        call.resolve()
    }

    /** دانلود APK نسخه‌ی جدید و باز کردن نصب‌کننده‌ی سیستم */
    @PluginMethod
    fun installApk(call: PluginCall) {
        val url = call.getString("url")
        if (url == null || !url.startsWith("https://")) {
            call.reject("bad url")
            return
        }
        if (Build.VERSION.SDK_INT >= 26 && !context.packageManager.canRequestPackageInstalls()) {
            try {
                val i = Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, android.net.Uri.parse("package:" + context.packageName))
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(i)
            } catch (e: Exception) { }
            call.reject("need_permission")
            return
        }
        Thread {
            try {
                val dir = java.io.File(context.cacheDir, "updates")
                dir.mkdirs()
                dir.listFiles()?.forEach { it.delete() }
                val f = java.io.File(dir, "daftarche-update.apk")
                val con = java.net.URL(url).openConnection() as java.net.HttpURLConnection
                con.connectTimeout = 15000
                con.readTimeout = 30000
                val total = con.contentLength.toLong()
                var done = 0L
                var last = -1
                con.inputStream.use { ins ->
                    f.outputStream().use { out ->
                        val buf = ByteArray(32 * 1024)
                        while (true) {
                            val n = ins.read(buf)
                            if (n < 0) break
                            out.write(buf, 0, n)
                            done += n
                            if (total > 0) {
                                val pct = (done * 100 / total).toInt()
                                if (pct != last) {
                                    last = pct
                                    val e = JSObject(); e.put("pct", pct)
                                    notifyListeners("updateProgress", e)
                                }
                            }
                        }
                    }
                }
                val uri = androidx.core.content.FileProvider.getUriForFile(context, context.packageName + ".fileprovider", f)
                val i = Intent(Intent.ACTION_VIEW)
                i.setDataAndType(uri, "application/vnd.android.package-archive")
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(i)
                call.resolve()
            } catch (e: Exception) {
                call.reject("download failed: " + (e.message ?: ""))
            }
        }.start()
    }

    /** فاصله‌ی نوار وضعیت و ناوبری (به پیکسل CSS) برای تمام‌صفحه کردن برنامه */
    @PluginMethod
    fun getInsets(call: PluginCall) {
        val a = activity as? MainActivity
        val o = JSObject()
        o.put("top", (a?.insetTop ?: 0f).toDouble())
        o.put("bottom", (a?.insetBottom ?: 0f).toDouble())
        call.resolve(o)
    }

    /** داده‌ی هوا (که خود برنامه گرفته) را برای ویجت‌ها ذخیره می‌کند */
    @PluginMethod
    fun setWeatherData(call: PluginCall) {
        val json = call.getString("json")
        if (json == null || !Weather.setData(context, json)) {
            call.reject("bad data")
            return
        }
        call.resolve()
    }

    /** تنظیمات ویجت‌ها: بازه‌ی کارها (today/week) و بازه‌ی به‌روزرسانی هوا (دقیقه، ۰ = دستی) */
    @PluginMethod
    fun setWidgetPrefs(call: PluginCall) {
        call.getString("range")?.let { Store.setRange(context, it) }
        call.getInt("glass")?.let { Store.setGlass(context, it) }
        call.getInt("weatherEvery")?.let { Weather.setEvery(context, it) }
        WidgetUpdater.updateAll(context)
        call.resolve()
    }

    @PluginMethod
    fun openNotificationSettings(call: PluginCall) {
        try {
            val i = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
            i.putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(i)
            call.resolve()
        } catch (e: Exception) {
            call.reject(e.message)
        }
    }

    /** دریافت داده‌های برنامه، زمان‌بندی یادآورها و به‌روزرسانی ویجت‌ها */
    @PluginMethod
    fun sync(call: PluginCall) {
        val snap = call.getString("snapshot")
        if (snap == null) {
            call.reject("snapshot missing")
            return
        }
        Store.saveSnapshot(context, snap)
        Scheduler.scheduleAll(context)
        WidgetUpdater.updateAll(context)
        call.resolve(statusObj())
    }

    /** تغییرات انجام‌شده روی ویجت/اعلان (تیک زدن کارها) که باید در دیتابیس برنامه اعمال شود */
    @PluginMethod
    fun pullOps(call: PluginCall) {
        val o = JSObject()
        o.put("ops", Store.pullOps(context))
        call.resolve(o)
    }

    @PluginMethod
    fun setBars(call: PluginCall) {
        val color = call.getString("color") ?: "#07050D"
        val light = call.getBoolean("light", false) ?: false
        activity.runOnUiThread { (activity as? MainActivity)?.setBars(color, light) }
        call.resolve()
    }

    /** ذخیره‌ی فایل پشتیبان در پوشه‌ی «دانلودها/Daftarche» */
    @PluginMethod
    fun saveFile(call: PluginCall) {
        val name = call.getString("name") ?: "daftarche-backup.json"
        val data = call.getString("data") ?: ""
        val mime = call.getString("mime") ?: "application/json"
        try {
            val shown: String
            if (Build.VERSION.SDK_INT >= 29) {
                val values = ContentValues()
                values.put(MediaStore.Downloads.DISPLAY_NAME, name)
                values.put(MediaStore.Downloads.MIME_TYPE, mime)
                values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Daftarche")
                values.put(MediaStore.Downloads.IS_PENDING, 1)
                val resolver = context.contentResolver
                val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                if (uri == null) {
                    call.reject("cannot create file")
                    return
                }
                resolver.openOutputStream(uri)?.use { it.write(data.toByteArray(Charsets.UTF_8)) }
                values.clear()
                values.put(MediaStore.Downloads.IS_PENDING, 0)
                resolver.update(uri, values, null, null)
                shown = "Download/Daftarche/$name"
            } else {
                val dir = context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: context.filesDir
                val f = File(dir, name)
                f.writeText(data, Charsets.UTF_8)
                shown = f.absolutePath
            }
            val o = JSObject()
            o.put("path", shown)
            call.resolve(o)
        } catch (e: Exception) {
            call.reject(e.message ?: "save failed")
        }
    }
}
