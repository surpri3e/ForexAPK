package com.daftarche.notes

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.RemoteViews
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/** دمای لحظه‌ای از Open-Meteo (رایگان، بدون کلید). فقط وقتی داده کهنه باشد و ویجت/برنامه نیاز داشته باشد دریافت می‌شود تا باتری کم مصرف شود. */
object Weather {
    private const val PREFS = "daftarche"
    private const val STALE_MS = 30L * 60 * 1000

    class Now(val name: String, val temp: Int, val code: Int, val min: Int, val max: Int, val ts: Long)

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

    fun cached(c: Context): Now? {
        val name = sp(c).getString("w_name", null) ?: return null
        val raw = sp(c).getString("w_json", null) ?: return null
        return try {
            val o = JSONObject(raw)
            Now(name, o.getInt("t"), o.getInt("c"), o.getInt("mn"), o.getInt("mx"), o.getLong("ts"))
        } catch (e: Exception) {
            null
        }
    }

    fun isStale(c: Context): Boolean {
        val n = cached(c) ?: return true
        return System.currentTimeMillis() - n.ts > STALE_MS
    }

    /** دریافت همزمان؛ فقط در ترد پس‌زمینه صدا بزنید */
    fun fetch(c: Context): Boolean {
        val lat = sp(c).getString("w_lat", null) ?: return false
        val lon = sp(c).getString("w_lon", null) ?: return false
        var con: HttpURLConnection? = null
        return try {
            val u = "https://api.open-meteo.com/v1/forecast?latitude=$lat&longitude=$lon" +
                "&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1"
            con = URL(u).openConnection() as HttpURLConnection
            con.connectTimeout = 8000
            con.readTimeout = 8000
            val body = con.inputStream.bufferedReader().use { it.readText() }
            val o = JSONObject(body)
            val cur = o.getJSONObject("current")
            val daily = o.getJSONObject("daily")
            val out = JSONObject()
            out.put("t", Math.round(cur.getDouble("temperature_2m")).toInt())
            out.put("c", cur.getInt("weather_code"))
            out.put("mn", Math.round(daily.getJSONArray("temperature_2m_min").getDouble(0)).toInt())
            out.put("mx", Math.round(daily.getJSONArray("temperature_2m_max").getDouble(0)).toInt())
            out.put("ts", System.currentTimeMillis())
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

    fun emoji(code: Int): String = when (code) {
        0, 1 -> "☀️"
        2 -> "⛅"
        3 -> "☁️"
        45, 48 -> "🌫️"
        51, 53, 55, 56, 57 -> "🌦️"
        61, 63, 65, 66, 67, 80, 81, 82 -> "🌧️"
        71, 73, 75, 77, 85, 86 -> "❄️"
        95, 96, 99 -> "⛈️"
        else -> "🌡️"
    }

    private fun deg(n: Int): String = Fmt.fa(n.toString()).replace("-", "−") + "°"

    fun render(c: Context, mgr: AppWidgetManager, ids: IntArray) {
        val n = cached(c)
        val open = PendingIntent.getActivity(
            c, 9101,
            Intent(c, MainActivity::class.java).apply {
                action = Intent.ACTION_VIEW
                data = Uri.parse("daftarche://weather")
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            },
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        for (id in ids) {
            val v = RemoteViews(c.packageName, R.layout.widget_weather)
            if (n == null) {
                v.setTextViewText(R.id.wx_city, if (hasCity(c)) "در حال دریافت…" else "شهر انتخاب نشده")
                v.setTextViewText(R.id.wx_temp, "—")
                v.setTextViewText(R.id.wx_cond, if (hasCity(c)) "" else "برای انتخاب شهر بزنید")
                v.setTextViewText(R.id.wx_range, "")
            } else {
                v.setTextViewText(R.id.wx_city, n.name)
                v.setTextViewText(R.id.wx_temp, deg(n.temp))
                v.setTextViewText(R.id.wx_cond, emoji(n.code) + " " + text(n.code))
                v.setTextViewText(R.id.wx_range, "↓ " + deg(n.min) + "   ↑ " + deg(n.max))
            }
            v.setOnClickPendingIntent(R.id.wx_root, open)
            mgr.updateAppWidget(id, v)
        }
    }

    fun renderAll(c: Context) {
        val mgr = AppWidgetManager.getInstance(c)
        val ids = mgr.getAppWidgetIds(ComponentName(c, WeatherWidget::class.java))
        if (ids.isNotEmpty()) render(c, mgr, ids)
    }

    /** دریافت در پس‌زمینه (در صورت کهنه‌بودن) و سپس به‌روزرسانی ویجت */
    fun refreshAsync(c: Context, force: Boolean, done: (() -> Unit)? = null) {
        Thread {
            try {
                if (hasCity(c) && (force || isStale(c))) fetch(c)
                renderAll(c)
            } finally {
                done?.invoke()
            }
        }.start()
    }
}

class WeatherWidget : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) {
        Weather.render(c, m, ids)
        val pr = goAsync()
        Weather.refreshAsync(c, false) { pr.finish() }
    }
}
