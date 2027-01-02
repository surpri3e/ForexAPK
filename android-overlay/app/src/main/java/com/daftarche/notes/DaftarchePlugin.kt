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
            Reminder(key = "test|$at", noteId = "", occ = "", at = at, title = "آزمایش یادآور", text = "اگر این پیام را می‌بینید، یادآورها درست کار می‌کنند", repeat = "none", last = false)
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

    /** صفحه‌ی «شروع خودکار / اجرا در پس‌زمینه» در گوشی‌هایی که دارند؛ در غیر این صورت تنظیمات برنامه */
    @PluginMethod
    fun openAutostart(call: PluginCall) {
        val targets = listOf(
            "com.miui.securitycenter" to "com.miui.permcenter.autostart.AutoStartManagementActivity",
            "com.huawei.systemmanager" to "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity",
            "com.coloros.safecenter" to "com.coloros.safecenter.permission.startup.StartupAppListActivity",
            "com.oppo.safe" to "com.oppo.safe.permission.startup.StartupAppListActivity",
            "com.vivo.permissionmanager" to "com.vivo.permissionmanager.activity.BgStartUpManagerActivity",
            "com.samsung.android.lool" to "com.samsung.android.sm.ui.battery.BatteryActivity",
        )
        for ((pkg, cls) in targets) {
            try {
                val i = Intent().setComponent(ComponentName(pkg, cls)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(i)
                call.resolve()
                return
            } catch (e: Exception) { }
        }
        launch(call, Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + context.packageName)))
    }

    /** افزودن ویجت به صفحه‌ی اصلی از داخل برنامه */
    @PluginMethod
    fun pinWidget(call: PluginCall) {
        val cls = when (call.getString("kind")) {
            "medium" -> MediumWidget::class.java
            "large" -> LargeWidget::class.java
            "weather" -> WeatherWidget::class.java
            "weekwx" -> WeatherWeekWidget::class.java
            "memo" -> MemoWidget::class.java
            "sleep" -> SleepWidget::class.java
            "sleepround" -> SleepRoundWidget::class.java
            "sleepfull" -> SleepFullWidget::class.java
            "rates" -> RatesWidget::class.java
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

    override fun load() {
        UpdateDownloader.onEvent = { kind, pct ->
            try {
                val e = JSObject(); e.put("pct", pct); e.put("kind", kind)
                notifyListeners(if (kind == "progress") "updateProgress" else "updateState", e)
            } catch (x: Exception) { }
        }
    }

    override fun handleOnDestroy() {
        UpdateDownloader.onEvent = null
    }

    /** شروع دانلود APK در پس‌زمینه (با اعلان). بیرون رفتن از صفحه آن را قطع نمی‌کند. */
    @PluginMethod
    fun apkDownload(call: PluginCall) {
        val url = call.getString("url")
        if (url == null || !url.startsWith("https://")) {
            call.reject("bad url")
            return
        }
        UpdateDownloader.start(context, url, call.getString("tag") ?: "")
        call.resolve(JSObject(UpdateDownloader.status(context).toString()))
    }

    @PluginMethod
    fun apkStatus(call: PluginCall) {
        call.resolve(JSObject(UpdateDownloader.status(context).toString()))
    }

    /** نصب فایل دانلودشده (روی نسخه‌ی قبلی؛ اطلاعات حفظ می‌شود) */
    @PluginMethod
    fun apkInstall(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= 26 && !context.packageManager.canRequestPackageInstalls()) {
            try {
                val i = Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, android.net.Uri.parse("package:" + context.packageName))
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(i)
            } catch (e: Exception) { }
            call.reject("need_permission")
            return
        }
        if (UpdateDownloader.install(context)) call.resolve() else call.reject("no file")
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

    /** تنظیمات نرخ ارز (ارزهای ویجت، تعداد کاشی، بازه‌ی به‌روزرسانی ...) */
    @PluginMethod
    fun ratesSetCfg(call: PluginCall) {
        val json = call.getString("json")
        if (json == null) { call.reject("bad"); return }
        try { Rates.setCfg(context, json) } catch (e: Exception) { call.reject("bad"); return }
        call.resolve()
    }

    /** دریافت مستقیم قیمت‌ها از tgju و نوبیتکس و والکس؛ خروجی: داده‌ی ذخیره‌شده */
    @PluginMethod
    fun ratesFetch(call: PluginCall) {
        Thread {
            val ok = try { Rates.fetch(context) } catch (e: Exception) { false }
            try { Rates.renderAll(context) } catch (e: Exception) { }
            val o = JSObject()
            o.put("ok", ok)
            o.put("json", Rates.cachedJson(context))
            call.resolve(o)
        }.start()
    }

    @PluginMethod
    fun ratesData(call: PluginCall) {
        val o = JSObject()
        o.put("json", Rates.cachedJson(context))
        call.resolve(o)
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
        val color = call.getString("color") ?: "#F7FCFF"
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

    /** ذخیره‌ی ویدیوی ضبط‌شده (base64) در «Movies/Daftarche» تا در گالری دیده شود */
    @PluginMethod
    fun saveMedia(call: PluginCall) {
        val name = call.getString("name") ?: "reaction.mp4"
        val b64 = call.getString("data") ?: ""
        val mime = call.getString("mime") ?: "video/mp4"
        try {
            val bytes = android.util.Base64.decode(b64, android.util.Base64.DEFAULT)
            val shown: String
            if (Build.VERSION.SDK_INT >= 29) {
                val values = ContentValues()
                values.put(MediaStore.Video.Media.DISPLAY_NAME, name)
                values.put(MediaStore.Video.Media.MIME_TYPE, mime)
                values.put(MediaStore.Video.Media.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/Daftarche")
                values.put(MediaStore.Video.Media.IS_PENDING, 1)
                val resolver = context.contentResolver
                val uri = resolver.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, values)
                if (uri == null) {
                    call.reject("cannot create file")
                    return
                }
                resolver.openOutputStream(uri)?.use { it.write(bytes) }
                values.clear()
                values.put(MediaStore.Video.Media.IS_PENDING, 0)
                resolver.update(uri, values, null, null)
                shown = "Movies/Daftarche/$name"
            } else {
                val dir = context.getExternalFilesDir(Environment.DIRECTORY_MOVIES) ?: context.filesDir
                val f = File(dir, name)
                f.writeBytes(bytes)
                shown = f.absolutePath
            }
            val o = JSObject()
            o.put("path", shown)
            call.resolve(o)
        } catch (e: Exception) {
            call.reject(e.message ?: "save failed")
        }
    }

    // ---------- خاموشی (تایمر خواب) ----------
    private fun sleepObj(): JSObject {
        val o = JSObject()
        val t = SleepTimer.endAt(context)
        val (pa, ki, op) = SleepTimer.opts(context)
        o.put("endAt", t); o.put("active", t > 0)
        o.put("pause", pa); o.put("kill", ki); o.put("open", op)
        o.put("overlay", SleepTimer.canOverlay(context))
        o.put("sel", SleepTimer.sel(context)); o.put("total", SleepTimer.total(context)); o.put("a11y", SleepAccessibility.enabled(context)); o.put("log", SleepTimer.log(context)); o.put("lock", SleepTimer.lock(context))
        o.put("exactAlarms", Scheduler.canExact(context))
        o.put("notifications", Notifier.enabled(context))
        return o
    }

    @PluginMethod
    fun sleepState(call: PluginCall) { call.resolve(sleepObj()) }

    @PluginMethod
    fun sleepStart(call: PluginCall) {
        val endAt = call.getLong("endAt") ?: 0L
        if (endAt <= System.currentTimeMillis()) { call.reject("bad time"); return }
        SleepTimer.start(context, endAt, call.getBoolean("pause", true) ?: true, call.getBoolean("kill", true) ?: true, call.getBoolean("open", true) ?: true, call.getBoolean("lock", false) ?: false, call.getInt("minutes") ?: 0, call.getLong("total") ?: 0L)
        call.resolve(sleepObj())
    }

    @PluginMethod
    fun sleepSetOpts(call: PluginCall) {
        SleepTimer.setOpts(context, call.getBoolean("pause", true) ?: true, call.getBoolean("kill", true) ?: true, call.getBoolean("open", false) ?: false, call.getBoolean("lock", true) ?: true)
        call.resolve()
    }

    /** درخواست افزودن کاشی «خاموشی» به تنظیمات سریع (اندروید ۱۳+) */
    @PluginMethod
    fun addSleepTile(call: PluginCall) {
        val o = JSObject()
        if (Build.VERSION.SDK_INT < 33) { o.put("result", "unsupported"); call.resolve(o); return }
        try {
            val sb = context.getSystemService(android.app.StatusBarManager::class.java)
            sb.requestAddTileService(
                ComponentName(context, SleepTileService::class.java), "خاموشی",
                android.graphics.drawable.Icon.createWithResource(context, R.drawable.ic_sleep_tile),
                context.mainExecutor
            ) { r -> o.put("result", r); call.resolve(o) }
        } catch (e: Exception) { o.put("result", "error"); call.resolve(o) }
    }

    @PluginMethod
    fun sleepCancel(call: PluginCall) { SleepTimer.cancel(context); call.resolve(sleepObj()) }

    /** بستن برنامه‌های پس‌زمینه همین حالا (بدون تایمر) */
    @PluginMethod
    fun killApps(call: PluginCall) {
        Thread {
            val n = SleepTimer.killOthers(context)
            try { Thread.sleep(1500) } catch (e: Exception) { }
            SleepTimer.killOthers(context)
            val o = JSObject(); o.put("count", n)
            call.resolve(o)
        }.start()
    }

    @PluginMethod
    fun openOverlaySettings(call: PluginCall) {
        launch(call, Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + context.packageName)))
    }

    @PluginMethod
    fun openAccessibilitySettings(call: PluginCall) {
        launch(call, Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
    }

    @PluginMethod
    fun openStorageSettings(call: PluginCall) {
        launch(call, Intent(Settings.ACTION_INTERNAL_STORAGE_SETTINGS))
    }
}
