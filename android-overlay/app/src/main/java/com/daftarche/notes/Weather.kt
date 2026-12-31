package com.daftarche.notes

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import android.widget.RemoteViews
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

/**
 * هوای لحظه‌ای و پیش‌بینی از Open-Meteo (رایگان، بدون کلید).
 * بازه‌ی به‌روزرسانی را کاربر تعیین می‌کند (۰ = فقط دستی). داده‌ها را خود برنامه هم می‌فرستد.
 */
object Weather {
    private const val PREFS = "daftarche"

    class Day(val date: String, val code: Int, val min: Int, val max: Int)
    class Data(val name: String, val temp: Int, val code: Int, val ts: Long, val days: List<Day>)

    private fun sp(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun setCity(c: Context, name: String, lat: Double, lon: Double) {
        sp(c).edit()
            .putString("w_name", name)
            .putString("w_lat", lat.toString())
            .putString("w_lon", lon.toString())
            .remove("w_json")
            .apply()
    }

    fun hasCity(c: Context): Boolean = sp(c).getString("w_name", null) != null

    /** بازه‌ی به‌روزرسانی به دقیقه؛ ۰ یعنی دستی */
    fun every(c: Context): Int = sp(c).getInt("w_every", 180)

    fun setEvery(c: Context, minutes: Int) {
        sp(c).edit().putInt("w_every", minutes).apply()
        schedule(c)
    }

    /** داده‌ای که برنامه‌ی وب دریافت کرده را برای ویجت ذخیره می‌کند */
    fun setData(c: Context, json: String): Boolean {
        return try {
            val o = JSONObject(json)
            o.getInt("t"); o.getJSONArray("days")
            sp(c).edit().putString("w_json", json).apply()
            renderAll(c)
            true
        } catch (e: Exception) {
            false
        }
    }

    fun cached(c: Context): Data? {
        val name = sp(c).getString("w_name", null) ?: return null
        val raw = sp(c).getString("w_json", null) ?: return null
        return try {
            val o = JSONObject(raw)
            val arr = o.getJSONArray("days")
            val days = ArrayList<Day>()
            for (i in 0 until arr.length()) {
                val d = arr.getJSONObject(i)
                days.add(Day(d.getString("d"), d.getInt("c"), d.getInt("mn"), d.getInt("mx")))
            }
            Data(name, o.getInt("t"), o.getInt("c"), o.optLong("ts", 0L), days)
        } catch (e: Exception) {
            null
        }
    }

    fun isStale(c: Context): Boolean {
        val n = cached(c) ?: return true
        val e = every(c)
        if (e <= 0) return false
        return System.currentTimeMillis() - n.ts > e * 60_000L
    }

    /** دریافت همزمان؛ فقط در ترد پس‌زمینه */
    fun fetch(c: Context): Boolean {
        val lat = sp(c).getString("w_lat", null) ?: return false
        val lon = sp(c).getString("w_lon", null) ?: return false
        var con: HttpURLConnection? = null
        return try {
            val u = "https://api.open-meteo.com/v1/forecast?latitude=$lat&longitude=$lon" +
                "&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=6"
            con = URL(u).openConnection() as HttpURLConnection
            con.connectTimeout = 8000
            con.readTimeout = 8000
            val body = con.inputStream.bufferedReader().use { it.readText() }
            val o = JSONObject(body)
            val cur = o.getJSONObject("current")
            val daily = o.getJSONObject("daily")
            val times = daily.getJSONArray("time")
            val days = JSONArray()
            for (i in 0 until times.length()) {
                val d = JSONObject()
                d.put("d", times.getString(i))
                d.put("c", daily.getJSONArray("weather_code").getInt(i))
                d.put("mn", Math.round(daily.getJSONArray("temperature_2m_min").getDouble(i)).toInt())
                d.put("mx", Math.round(daily.getJSONArray("temperature_2m_max").getDouble(i)).toInt())
                days.put(d)
            }
            val out = JSONObject()
            out.put("t", Math.round(cur.getDouble("temperature_2m")).toInt())
            out.put("c", cur.getInt("weather_code"))
            out.put("ts", System.currentTimeMillis())
            out.put("days", days)
            sp(c).edit().putString("w_json", out.toString()).apply()
            true
        } catch (e: Exception) {
            false
        } finally {
            con?.disconnect()
        }
    }

    fun text(code: Int): String = when (code) {
        0 -> "آفتابی"
        1 -> "عمدتاً صاف"
        2 -> "نیمه‌ابری"
        3 -> "ابری"
        45, 48 -> "مه‌آلود"
        51, 53, 55, 56, 57 -> "نم‌نم باران"
        61, 63, 65, 66, 67, 80, 81, 82 -> "بارانی"
        71, 73, 75, 77, 85, 86 -> "برفی"
        95, 96, 99 -> "رعدوبرق"
        else -> "—"
    }


    /** آیکون تصویری (به‌جای ایموجی؛ روی همه‌ی گوشی‌ها یکسان و بدون بریدگی) */
    fun icon(code: Int): Int = when (code) {
        0, 1 -> R.drawable.wx_sun
        2 -> R.drawable.wx_partly
        3, 45, 48 -> R.drawable.wx_cloud
        51, 53, 55, 56, 57 -> R.drawable.wx_drizzle
        61, 63, 65, 66, 67, 80, 81, 82 -> R.drawable.wx_rain
        71, 73, 75, 77, 85, 86 -> R.drawable.wx_snow
        95, 96, 99 -> R.drawable.wx_storm
        else -> R.drawable.wx_unknown
    }

    private fun bg(code: Int): Int = when (code) {
        0, 1 -> R.drawable.widget_bg_sunny
        2, 3, 45, 48 -> R.drawable.widget_bg_cloudy
        51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82 -> R.drawable.widget_bg_rain
        71, 73, 75, 77, 85, 86 -> R.drawable.widget_bg_snow
        95, 96, 99 -> R.drawable.widget_bg_storm
        else -> R.drawable.widget_bg_sunny
    }

    private fun deg(n: Int): String = Fmt.fa(n.toString()).replace("-", "−") + "°"

    private fun openApp(c: Context): PendingIntent = PendingIntent.getActivity(
        c, 9101,
        Intent(c, MainActivity::class.java).apply {
            action = Intent.ACTION_VIEW
            data = Uri.parse("daftarche://weather")
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        },
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

    private fun refreshIntent(c: Context): PendingIntent = PendingIntent.getBroadcast(
        c, 9102,
        Intent(c, WeatherReceiver::class.java).apply { action = WeatherReceiver.ACTION_REFRESH },
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

    private fun updText(c: Context, n: Data?): String {
        if (n == null || n.ts == 0L) return ""
        return "به‌روزرسانی " + Fmt.hm(n.ts)
    }

    private fun fill(c: Context, v: RemoteViews, n: Data?, withIcon: Boolean = false) {
        if (n == null) {
            v.setTextViewText(R.id.wx_city, if (hasCity(c)) "در حال دریافت…" else "شهر انتخاب نشده")
            v.setTextViewText(R.id.wx_temp, "—")
            v.setTextViewText(R.id.wx_cond, if (hasCity(c)) "برای دریافت ⟳ را بزنید" else "برای انتخاب شهر بزنید")
            v.setTextViewText(R.id.wx_upd, "")
            if (withIcon) v.setViewVisibility(R.id.wx_icon, android.view.View.GONE)
        } else {
            v.setTextViewText(R.id.wx_city, n.name)
            v.setTextViewText(R.id.wx_temp, deg(n.temp))
            v.setTextViewText(R.id.wx_cond, text(n.code))
            if (withIcon) v.setImageViewResource(R.id.wx_icon, icon(n.code))
            v.setTextViewText(R.id.wx_upd, updText(c, n))
            v.setImageViewResource(R.id.bgimg, bg(n.code))
        }
        v.setInt(R.id.bgimg, "setImageAlpha", Store.glassAlpha(c))
        v.setOnClickPendingIntent(R.id.wx_root, openApp(c))
        v.setOnClickPendingIntent(R.id.wx_refresh, refreshIntent(c))
    }

    fun render(c: Context, mgr: AppWidgetManager, ids: IntArray) {
        val n = cached(c)
        for (id in ids) {
            val v = RemoteViews(c.packageName, R.layout.widget_weather)
            fill(c, v, n)
            if (n != null) {
                val t = n.days.firstOrNull()
                v.setTextViewText(R.id.wx_range, if (t == null) "" else "↓ " + deg(t.min) + "   ↑ " + deg(t.max))
            } else v.setTextViewText(R.id.wx_range, "")
            mgr.updateAppWidget(id, v)
        }
    }

    private val NAMES = arrayOf(
        intArrayOf(R.id.d1_n, R.id.d1_e, R.id.d1_x, R.id.d1_m),
        intArrayOf(R.id.d2_n, R.id.d2_e, R.id.d2_x, R.id.d2_m),
        intArrayOf(R.id.d3_n, R.id.d3_e, R.id.d3_x, R.id.d3_m),
        intArrayOf(R.id.d4_n, R.id.d4_e, R.id.d4_x, R.id.d4_m),
        intArrayOf(R.id.d5_n, R.id.d5_e, R.id.d5_x, R.id.d5_m),
    )

    fun renderWeek(c: Context, mgr: AppWidgetManager, ids: IntArray) {
        val n = cached(c)
        for (id in ids) {
            val v = RemoteViews(c.packageName, R.layout.widget_weather_week)
            fill(c, v, n, true)
            for (k in NAMES.indices) {
                val r = NAMES[k]
                val d = n?.days?.getOrNull(k + 1)
                if (d == null) {
                    v.setTextViewText(r[0], ""); v.setViewVisibility(r[1], android.view.View.INVISIBLE); v.setTextViewText(r[2], ""); v.setTextViewText(r[3], "")
                } else {
                    v.setTextViewText(r[0], if (k == 0) "فردا" else Fmt.dayName(d.date))
                    v.setViewVisibility(r[1], android.view.View.VISIBLE)
                    v.setImageViewResource(r[1], icon(d.code))
                    v.setTextViewText(r[2], deg(d.max))
                    v.setTextViewText(r[3], deg(d.min))
                }
            }
            try { fillCal(c, v) } catch (e: Exception) { }
            try { mgr.updateAppWidget(id, v) } catch (e: Exception) { }
        }
        schedulePrayer(c)
    }

    private val GMONTHS = arrayOf("ژانویه", "فوریه", "مارس", "آوریل", "مه", "ژوئن", "ژوئیه", "اوت", "سپتامبر", "اکتبر", "نوامبر", "دسامبر")

    /** تاریخ میلادی با ماه فارسی و ارقام فارسی، مثل «۲۵ دسامبر ۲۰۲۶» */
    private fun gregFa(iso: String): String = try {
        val p = iso.split("-")
        Fmt.fa(p[2].toInt().toString()) + " " + GMONTHS[p[1].toInt() - 1] + " " + Fmt.fa(p[0])
    } catch (e: Exception) { "" }

    private fun fillCal(c: Context, v: RemoteViews) {
        val o = Store.calToday(c)
        val now = System.currentTimeMillis()
        v.setTextViewText(R.id.cal_wd, o?.optString("w")?.takeIf { it.isNotEmpty() } ?: Fmt.weekday(now))
        val jTxt = o?.optString("j")?.takeIf { it.isNotEmpty() } ?: Fmt.dayMonth(now)
        v.setTextViewText(R.id.cal_j, jTxt)
        val iso = o?.optString("d")?.takeIf { it.isNotEmpty() } ?: SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date(now))
        fun opt(k: String): String = o?.optString(k) ?: ""
        val gp = iso.split("-")
        val gNum = opt("gn").ifEmpty { Fmt.fa(iso.replace("-", "/")) }
        val gName = opt("gm").ifEmpty { try { GMONTHS[gp[1].toInt() - 1] } catch (e: Exception) { "" } }
        val gIdx = opt("gi").ifEmpty { try { Fmt.fa(gp[1].toInt().toString()) } catch (e: Exception) { "" } }
        v.setTextViewText(R.id.cal_sv, opt("sn").ifEmpty { "—" })
        v.setTextViewText(R.id.cal_sn, if (opt("sm").isEmpty()) "" else opt("sm") + " · ماه " + opt("si"))
        v.setTextViewText(R.id.cal_g, gNum)
        v.setTextViewText(R.id.cal_gn, if (gName.isEmpty()) "" else "$gName · ماه $gIdx")
        v.setTextViewText(R.id.cal_h, opt("hn").ifEmpty { o?.optString("h")?.takeIf { it.isNotEmpty() } ?: "—" })
        v.setTextViewText(R.id.cal_hn, if (opt("hm").isEmpty()) "" else opt("hm") + " · ماه " + opt("hi"))
        val hol = o?.optString("hol") ?: ""
        val ev = o?.optString("ev") ?: ""
        val off = o?.optBoolean("off") ?: false
        val txt = when {
            hol.isNotEmpty() -> "تعطیل · $hol" + (if (ev.isNotEmpty()) " · $ev" else "")
            off -> "جمعه · تعطیل" + (if (ev.isNotEmpty()) " · $ev" else "")
            ev.isNotEmpty() -> "$ev"
            else -> ""
        }
        v.setTextViewText(R.id.cal_ev, txt)
        v.setViewVisibility(R.id.cal_ev, if (txt.isEmpty()) android.view.View.GONE else android.view.View.VISIBLE)
        try { fillPrayer(c, v) } catch (e: Exception) { }
    }

    /* ---------- اوقات شرعی (مثل ویجت مرجع: صبح، طلوع، ظهر، مغرب، نیمه‌شب + شمارش معکوس) ---------- */
    private val PR_IDX = intArrayOf(0, 1, 2, 4, 6)
    private val PR_NAMES = arrayOf("اذان صبح", "طلوع", "اذان ظهر", "اذان مغرب", "نیمه‌شب")
    private val PR_IDS = arrayOf(
        intArrayOf(R.id.pr1_n, R.id.pr1_t), intArrayOf(R.id.pr2_n, R.id.pr2_t), intArrayOf(R.id.pr3_n, R.id.pr3_t),
        intArrayOf(R.id.pr4_n, R.id.pr4_t), intArrayOf(R.id.pr5_n, R.id.pr5_t),
    )

    private fun isoOf(cal: Calendar): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(cal.time)
    private fun hmText(m: Int): String = Fmt.fa(String.format(Locale.US, "%02d:%02d", m / 60, m % 60))

    private fun dayStart(cal: Calendar): Long {
        val d = cal.clone() as Calendar
        d.set(Calendar.HOUR_OF_DAY, 0); d.set(Calendar.MINUTE, 0); d.set(Calendar.SECOND, 0); d.set(Calendar.MILLISECOND, 0)
        return d.timeInMillis
    }

    /** اذان یا زمان بعدی: (اندیس در PR_NAMES، زمان به میلی‌ثانیه، مربوط به فردا؟) یا null اگر داده نیست */
    private fun nextPrayer(c: Context, nowMs: Long): Triple<Int, Long, Boolean>? {
        val cal = Calendar.getInstance().apply { timeInMillis = nowMs }
        val today = Store.prayerDay(c, isoOf(cal)) ?: return null
        val base = dayStart(cal)
        for (k in PR_IDX.indices) {
            val t = base + today[PR_IDX[k]] * 60_000L
            if (today[PR_IDX[k]] >= 0 && t > nowMs) return Triple(k, t, false)
        }
        val tc = cal.clone() as Calendar
        tc.add(Calendar.DAY_OF_YEAR, 1)
        val tom = Store.prayerDay(c, isoOf(tc)) ?: return null
        return Triple(0, dayStart(tc) + tom[0] * 60_000L, true)
    }

    private fun fillPrayer(c: Context, v: RemoteViews) {
        val gone = android.view.View.GONE
        val now = System.currentTimeMillis()
        val cal = Calendar.getInstance().apply { timeInMillis = now }
        val d = Store.prayerDay(c, isoOf(cal))
        val nx = nextPrayer(c, now)
        if (d == null || nx == null) {
            v.setViewVisibility(R.id.pr_line, gone); v.setViewVisibility(R.id.pr_row, gone); v.setViewVisibility(R.id.pr_cd_row, gone)
            return
        }
        v.setViewVisibility(R.id.pr_line, android.view.View.VISIBLE)
        v.setViewVisibility(R.id.pr_row, android.view.View.VISIBLE)
        v.setViewVisibility(R.id.pr_cd_row, android.view.View.VISIBLE)
        for (k in PR_IDS.indices) {
            val hi = nx.first == k && !nx.third
            v.setTextViewText(PR_IDS[k][0], PR_NAMES[k])
            v.setTextViewText(PR_IDS[k][1], hmText(d[PR_IDX[k]]))
            v.setTextColor(PR_IDS[k][0], if (hi) 0xFFBDEBFF.toInt() else 0xFFE6F6FF.toInt())
            v.setTextColor(PR_IDS[k][1], if (hi) 0xFFBDEBFF.toInt() else 0xFFFFFFFF.toInt())
        }
        val left = nx.second - now
        if (Build.VERSION.SDK_INT >= 24) {
            v.setTextViewText(R.id.cal_next, "تا " + PR_NAMES[nx.first])
            v.setViewVisibility(R.id.cal_cd, android.view.View.VISIBLE)
            v.setChronometer(R.id.cal_cd, SystemClock.elapsedRealtime() + left, null, true)
            v.setChronometerCountDown(R.id.cal_cd, true)
        } else {
            val mins = (left / 60_000L).toInt()
            v.setTextViewText(R.id.cal_next, Fmt.fa("${mins / 60} ساعت و ${mins % 60} دقیقه تا " + PR_NAMES[nx.first]))
            v.setViewVisibility(R.id.cal_cd, gone)
        }
    }

    private fun prayerTickIntent(c: Context): PendingIntent = PendingIntent.getBroadcast(
        c, 9104,
        Intent(c, WeatherReceiver::class.java).apply { action = WeatherReceiver.ACTION_TICK },
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

    /** یک آلارم سبک برای لحظه‌ی اذان بعدی یا نیمه‌شب (که تاریخ عوض می‌شود)، تا ویجت خودش تازه شود */
    fun schedulePrayer(c: Context) {
        try {
            val am = c.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val pi = prayerTickIntent(c)
            am.cancel(pi)
            if (!hasWidgets(c)) return
            val now = System.currentTimeMillis()
            val cal = Calendar.getInstance().apply { timeInMillis = now }
            val nextDay = cal.clone() as Calendar
            nextDay.add(Calendar.DAY_OF_YEAR, 1)
            var at = dayStart(nextDay) + 5_000L
            val nx = nextPrayer(c, now)
            if (nx != null && nx.second + 2_000L < at) at = nx.second + 2_000L
            if (Build.VERSION.SDK_INT >= 23) am.setAndAllowWhileIdle(AlarmManager.RTC, at, pi) else am.set(AlarmManager.RTC, at, pi)
        } catch (e: Exception) { }
    }

    fun renderAll(c: Context) {
        val mgr = AppWidgetManager.getInstance(c)
        val a = mgr.getAppWidgetIds(ComponentName(c, WeatherWidget::class.java))
        if (a.isNotEmpty()) render(c, mgr, a)
        val b = mgr.getAppWidgetIds(ComponentName(c, WeatherWeekWidget::class.java))
        if (b.isNotEmpty()) renderWeek(c, mgr, b)
    }

    private fun hasWidgets(c: Context): Boolean {
        val mgr = AppWidgetManager.getInstance(c)
        return mgr.getAppWidgetIds(ComponentName(c, WeatherWidget::class.java)).isNotEmpty() ||
            mgr.getAppWidgetIds(ComponentName(c, WeatherWeekWidget::class.java)).isNotEmpty()
    }

    /** دریافت در پس‌زمینه (اجباری یا در صورت کهنه‌بودن) و سپس به‌روزرسانی ویجت‌ها */
    fun refreshAsync(c: Context, force: Boolean, done: (() -> Unit)? = null) {
        Thread {
            try {
                if (hasCity(c) && (force || cached(c) == null || isStale(c))) fetch(c)
                renderAll(c)
            } finally {
                done?.invoke()
            }
        }.start()
    }

    private fun alarmIntent(c: Context): PendingIntent = PendingIntent.getBroadcast(
        c, 9103,
        Intent(c, WeatherReceiver::class.java).apply { action = WeatherReceiver.ACTION_ALARM },
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

    /** آلارم غیر‌دقیق و بدون بیدار کردن گوشی (کم‌مصرف). فقط وقتی ویجت هوا روی صفحه است و بازه دستی نیست */
    fun schedule(c: Context) {
        val am = c.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val pi = alarmIntent(c)
        am.cancel(pi)
        val e = every(c)
        if (e <= 0 || !hasCity(c) || !hasWidgets(c)) return
        am.set(AlarmManager.ELAPSED_REALTIME, SystemClock.elapsedRealtime() + e * 60_000L, pi)
    }
}

class WeatherReceiver : BroadcastReceiver() {
    companion object {
        const val ACTION_REFRESH = "com.daftarche.notes.WX_REFRESH"
        const val ACTION_ALARM = "com.daftarche.notes.WX_ALARM"
        const val ACTION_TICK = "com.daftarche.notes.PRAYER_TICK"
    }

    override fun onReceive(c: Context, i: Intent) {
        if (i.action == ACTION_TICK) {
            Weather.renderAll(c)
            Weather.schedulePrayer(c)
            return
        }
        val manual = i.action == ACTION_REFRESH
        val pr = goAsync()
        Weather.refreshAsync(c, true) {
            Weather.schedule(c)
            pr.finish()
        }
        if (manual) android.widget.Toast.makeText(c, "در حال دریافت هوا…", android.widget.Toast.LENGTH_SHORT).show()
    }
}

class WeatherWidget : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) {
        Weather.render(c, m, ids)
        Weather.schedule(c)
        val pr = goAsync()
        Weather.refreshAsync(c, false) { pr.finish() }
    }
}

class WeatherWeekWidget : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) {
        Weather.renderWeek(c, m, ids)
        Weather.schedule(c)
        val pr = goAsync()
        Weather.refreshAsync(c, false) { pr.finish() }
    }
}
