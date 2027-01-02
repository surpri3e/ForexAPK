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
import android.os.SystemClock
import android.view.View
import android.widget.RemoteViews
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale

/**
 * نرخ ارز، طلا و ارز دیجیتال برای ویجت و صفحه‌ی «نرخ ارز».
 * منابع داخلی و معتبر (با اینترنت ملی هم کار می‌کنند): tgju.org برای ارز و طلا، نوبیتکس و والکس برای ارز دیجیتال و تتر.
 * دریافت مستقیم از گوشی انجام می‌شود؛ به هیچ سایت یا سرور دیگری وابسته نیست.
 */
object Rates {
    private const val PREFS = "daftarche"
    private const val UA = "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36"

    class Def(val id: String, val name: String, val grp: String, val keys: List<String>)

    val CATALOG: List<Def> = listOf(
        Def("usd", "دلار", "fiat", listOf("price_dollar_rl")), Def("eur", "یورو", "fiat", listOf("price_eur")),
        Def("gbp", "پوند", "fiat", listOf("price_gbp")), Def("aed", "درهم امارات", "fiat", listOf("price_aed")),
        Def("try", "لیر ترکیه", "fiat", listOf("price_try")), Def("cad", "دلار کانادا", "fiat", listOf("price_cad")),
        Def("chf", "فرانک سوئیس", "fiat", listOf("price_chf")), Def("cny", "یوان چین", "fiat", listOf("price_cny")),
        Def("iqd", "دینار عراق", "fiat", listOf("price_iqd")), Def("afn", "افغانی", "fiat", listOf("price_afn")),
        Def("rub", "روبل", "fiat", listOf("price_rub")), Def("inr", "روپیه هند", "fiat", listOf("price_inr")),
        Def("coin", "سکه امامی", "gold", listOf("sekee", "sekeb")), Def("mesghal", "مثقال طلا", "gold", listOf("mesghal")),
        Def("gram18", "طلای ۱۸ عیار", "gold", listOf("geram18")), Def("ons", "انس طلا", "gold", listOf("ons")),
        Def("usdt", "تتر", "crypto", listOf("usdt")), Def("btc", "بیت‌کوین", "crypto", listOf("btc")),
        Def("eth", "اتریوم", "crypto", listOf("eth")), Def("bnb", "بایننس کوین", "crypto", listOf("bnb")),
        Def("sol", "سولانا", "crypto", listOf("sol")), Def("xrp", "ریپل", "crypto", listOf("xrp")),
        Def("trx", "ترون", "crypto", listOf("trx")), Def("doge", "دوج‌کوین", "crypto", listOf("doge")),
        Def("ada", "کاردانو", "crypto", listOf("ada")), Def("ltc", "لایت‌کوین", "crypto", listOf("ltc")),
        Def("ton", "تون‌کوین", "crypto", listOf("ton")), Def("shib", "شیبا", "crypto", listOf("shib")),
        Def("avax", "آوالانچ", "crypto", listOf("avax")), Def("link", "چین‌لینک", "crypto", listOf("link")),
        Def("dot", "پولکادات", "crypto", listOf("dot"))
    )
    private const val DEFAULT_ITEMS = "usd,eur,coin,gram18,btc,usdt,ons,gbp"

    private val TGJU = listOf(
        "https://call2.tgju.org/ajax.json", "https://call1.tgju.org/ajax.json",
        "https://call3.tgju.org/ajax.json", "https://call4.tgju.org/ajax.json"
    )

    private fun sp(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    // ---------- تنظیمات ----------
    fun items(c: Context): List<String> {
        val s = sp(c).getString("rt_items", DEFAULT_ITEMS) ?: DEFAULT_ITEMS
        val ok = CATALOG.map { it.id }.toSet()
        return s.split(",").map { it.trim() }.filter { it in ok }
    }
    fun count(c: Context): Int = sp(c).getInt("rt_count", 6).coerceIn(2, 8)
    fun every(c: Context): Int = sp(c).getInt("rt_every", 15)
    fun showChg(c: Context): Boolean = sp(c).getBoolean("rt_chg", true)
    fun full(c: Context): Boolean = sp(c).getBoolean("rt_full", false)

    fun setCfg(c: Context, json: String) {
        val o = JSONObject(json)
        val e = sp(c).edit()
        if (o.has("items")) {
            val a = o.getJSONArray("items")
            val l = ArrayList<String>()
            for (i in 0 until a.length()) l.add(a.getString(i))
            e.putString("rt_items", l.joinToString(","))
        }
        if (o.has("count")) e.putInt("rt_count", o.getInt("count"))
        if (o.has("every")) e.putInt("rt_every", o.getInt("every"))
        if (o.has("chg")) e.putBoolean("rt_chg", o.getBoolean("chg"))
        if (o.has("full")) e.putBoolean("rt_full", o.getBoolean("full"))
        e.apply()
        renderAll(c)
        schedule(c)
    }

    // ---------- دریافت ----------
    private fun get(url: String, ms: Int = 7000): String {
        var con: HttpURLConnection? = null
        try {
            con = URL(url).openConnection() as HttpURLConnection
            con.connectTimeout = ms
            con.readTimeout = ms
            con.setRequestProperty("User-Agent", UA)
            con.setRequestProperty("Accept", "application/json,text/plain,*/*")
            if (con.responseCode !in 200..299) throw Exception("HTTP " + con.responseCode)
            return con.inputStream.bufferedReader().use { it.readText() }
        } finally {
            con?.disconnect()
        }
    }

    private fun num(s: String?): Double? {
        if (s == null) return null
        val t = s.replace(",", "").replace("٬", "").trim()
        return t.toDoubleOrNull()
    }

    private fun item(id: String, name: String, grp: String, price: Double, chg: Double?, unit: String): JSONObject {
        val o = JSONObject()
        o.put("id", id); o.put("name", name); o.put("grp", grp); o.put("price", price); o.put("unit", unit)
        if (chg != null) o.put("chg", chg)
        return o
    }

    private fun fromTgju(out: JSONArray): Boolean {
        var cur: JSONObject? = null
        for (u in TGJU) {
            try {
                val j = JSONObject(get(u, 6000))
                cur = j.optJSONObject("current") ?: j
                if (cur.length() > 0) break
            } catch (e: Exception) { cur = null }
        }
        if (cur == null) return false
        var n = 0
        for (d in CATALOG) {
            if (d.grp == "crypto") continue
            for (k in d.keys) {
                val o = cur.optJSONObject(k) ?: continue
                val p = num(o.opt("p")?.toString() ?: o.opt("price")?.toString())
                if (p == null || p <= 0) continue
                val dp = num(o.opt("dp")?.toString())
                val ch = if (dp == null) null else if (o.optString("dt").lowercase(Locale.US) == "low") -Math.abs(dp) else Math.abs(dp)
                val usdUnit = d.id == "ons"
                out.put(item(d.id, d.name, d.grp, if (usdUnit) p else p / 10.0, ch, if (usdUnit) "دلار" else "تومان"))
                n++
                break
            }
        }
        return n > 0
    }

    private fun fromNobitex(out: JSONArray): Boolean {
        val coins = CATALOG.filter { it.grp == "crypto" }.map { it.keys[0] }
        return try {
            val j = JSONObject(get("https://api.nobitex.ir/market/stats?srcCurrency=" + coins.joinToString(",") + "&dstCurrency=rls", 8000))
            val st = j.optJSONObject("stats") ?: return false
            var n = 0
            for (d in CATALOG) {
                if (d.grp != "crypto") continue
                val s = st.optJSONObject(d.keys[0] + "-rls") ?: continue
                val p = num(s.opt("latest")?.toString()) ?: continue
                if (p <= 0) continue
                out.put(item(d.id, d.name, "crypto", p / 10.0, num(s.opt("dayChange")?.toString()), "تومان"))
                n++
            }
            n > 0
        } catch (e: Exception) { false }
    }

    private fun usdtWallex(out: JSONArray) {
        for (i in 0 until out.length()) if (out.getJSONObject(i).getString("id") == "usdt") return
        try {
            val j = JSONObject(get("https://api.wallex.ir/v1/markets", 8000))
            val s = j.getJSONObject("result").getJSONObject("symbols").getJSONObject("USDTTMN").getJSONObject("stats")
            val p = num(s.opt("lastPrice")?.toString()) ?: return
            out.put(item("usdt", "تتر", "crypto", p, num(s.opt("24h_ch")?.toString()), "تومان"))
        } catch (e: Exception) { }
    }

    /** دریافت همزمان از همه‌ی منابع؛ فقط در ترد پس‌زمینه. منبعی که نیاید، قیمت قبلی‌اش را نگه می‌دارد. */
    fun fetch(c: Context): Boolean {
        val fresh = JSONArray()
        val a = fromTgju(fresh)
        val b = fromNobitex(fresh)
        usdtWallex(fresh)
        if (fresh.length() == 0) return false
        // ادغام با قیمت قبلی برای موارد دریافت‌نشده
        val seen = HashSet<String>()
        for (i in 0 until fresh.length()) seen.add(fresh.getJSONObject(i).getString("id"))
        val old = cachedItems(c)
        for (i in 0 until old.length()) {
            val o = old.getJSONObject(i)
            val keep = (o.getString("grp") == "crypto" && !b) || (o.getString("grp") != "crypto" && !a)
            if (keep && o.getString("id") !in seen) fresh.put(o)
        }
        val out = JSONObject()
        out.put("ts", System.currentTimeMillis())
        out.put("items", fresh)
        out.put("src", (if (a) "tgju.org" else "") + (if (a && b) " · " else "") + (if (b) "nobitex.ir" else ""))
        sp(c).edit().putString("rt_json", out.toString()).apply()
        return true
    }

    fun cachedJson(c: Context): String = sp(c).getString("rt_json", "") ?: ""

    private fun cachedItems(c: Context): JSONArray = try {
        JSONObject(cachedJson(c)).getJSONArray("items")
    } catch (e: Exception) { JSONArray() }

    private fun ts(c: Context): Long = try { JSONObject(cachedJson(c)).optLong("ts", 0L) } catch (e: Exception) { 0L }

    fun isStale(c: Context): Boolean {
        val e = every(c)
        if (e <= 0) return ts(c) == 0L
        return System.currentTimeMillis() - ts(c) > e * 60_000L
    }

    // ---------- نمایش ----------
    private fun group(n: Long): String = String.format(Locale.US, "%,d", n).replace(",", "٬")

    fun priceText(c: Context, p: Double, unit: String): Pair<String, String> {
        if (unit == "دلار") {
            val s = if (p >= 10) group(Math.round(p)) else String.format(Locale.US, "%.2f", p)
            return Pair(Fmt.fa(s), "دلار")
        }
        if (!full(c) && p >= 1_000_000) return Pair(Fmt.fa(group(Math.round(p / 1000.0))), "هزار تومان")
        if (p < 1000 && p != Math.floor(p)) return Pair(Fmt.fa(String.format(Locale.US, "%.1f", p)), "تومان")
        return Pair(Fmt.fa(group(Math.round(p))), "تومان")
    }

    private fun chgText(ch: Double): String {
        val sign = if (ch > 0) "+" else if (ch < 0) "−" else ""
        return Fmt.fa(sign + String.format(Locale.US, "%.2f", Math.abs(ch)) + "٪")
    }

    private val NAME = intArrayOf(R.id.rt_n0, R.id.rt_n1, R.id.rt_n2, R.id.rt_n3, R.id.rt_n4, R.id.rt_n5, R.id.rt_n6, R.id.rt_n7)
    private val PRICE = intArrayOf(R.id.rt_p0, R.id.rt_p1, R.id.rt_p2, R.id.rt_p3, R.id.rt_p4, R.id.rt_p5, R.id.rt_p6, R.id.rt_p7)
    private val CHG = intArrayOf(R.id.rt_g0, R.id.rt_g1, R.id.rt_g2, R.id.rt_g3, R.id.rt_g4, R.id.rt_g5, R.id.rt_g6, R.id.rt_g7)
    private val CELL = intArrayOf(R.id.rt_c0, R.id.rt_c1, R.id.rt_c2, R.id.rt_c3, R.id.rt_c4, R.id.rt_c5, R.id.rt_c6, R.id.rt_c7)
    private val ROW = intArrayOf(R.id.rt_r0, R.id.rt_r1, R.id.rt_r2, R.id.rt_r3)

    private fun openApp(c: Context): PendingIntent = PendingIntent.getActivity(
        c, 9201,
        Intent(c, MainActivity::class.java).apply {
            action = Intent.ACTION_VIEW
            data = Uri.parse("daftarche://rates")
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        },
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

    private fun refreshIntent(c: Context): PendingIntent = PendingIntent.getBroadcast(
        c, 9202,
        Intent(c, RatesReceiver::class.java).apply { action = RatesReceiver.ACTION_REFRESH },
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

    fun render(c: Context, mgr: AppWidgetManager, ids: IntArray) {
        val all = HashMap<String, JSONObject>()
        val arr = cachedItems(c)
        for (i in 0 until arr.length()) { val o = arr.getJSONObject(i); all[o.getString("id")] = o }
        val sel = items(c).filter { it in all }
        val cnt = count(c)
        val rows = (cnt + 1) / 2
        val chgOn = showChg(c)
        for (id in ids) {
            val v = RemoteViews(c.packageName, R.layout.widget_rates)
            val t = ts(c)
            v.setTextViewText(R.id.rt_upd, if (t == 0L) "در حال دریافت…" else "به‌روزرسانی " + Fmt.hm(t))
            v.setOnClickPendingIntent(R.id.rt_ref, refreshIntent(c))
            v.setOnClickPendingIntent(R.id.rt_root, openApp(c))
            v.setViewVisibility(R.id.rt_empty, if (sel.isEmpty()) View.VISIBLE else View.GONE)
            for (r in 0 until 4) v.setViewVisibility(ROW[r], if (r < rows && sel.isNotEmpty()) View.VISIBLE else View.GONE)
            for (k in 0 until 8) {
                val o = if (k < cnt && k < sel.size) all[sel[k]] else null
                if (o == null) {
                    v.setViewVisibility(CELL[k], View.INVISIBLE)
                    continue
                }
                v.setViewVisibility(CELL[k], View.VISIBLE)
                val pt = priceText(c, o.getDouble("price"), o.getString("unit"))
                v.setTextViewText(NAME[k], o.getString("name"))
                v.setTextViewText(PRICE[k], pt.first)
                if (chgOn && o.has("chg")) {
                    val ch = o.getDouble("chg")
                    v.setTextViewText(CHG[k], chgText(ch) + "  " + pt.second)
                    v.setTextColor(CHG[k], if (ch < 0) 0xFFFFB4B4.toInt() else 0xFFB9F5D8.toInt())
                } else {
                    v.setTextViewText(CHG[k], pt.second)
                    v.setTextColor(CHG[k], 0xFFBDEBFF.toInt())
                }
            }
            mgr.updateAppWidget(id, v)
        }
    }

    fun renderAll(c: Context) {
        val mgr = AppWidgetManager.getInstance(c)
        val ids = mgr.getAppWidgetIds(ComponentName(c, RatesWidget::class.java))
        if (ids.isNotEmpty()) render(c, mgr, ids)
    }

    private fun hasWidgets(c: Context): Boolean =
        AppWidgetManager.getInstance(c).getAppWidgetIds(ComponentName(c, RatesWidget::class.java)).isNotEmpty()

    fun refreshAsync(c: Context, force: Boolean, done: (() -> Unit)? = null) {
        Thread {
            try {
                if (force || isStale(c)) fetch(c)
                renderAll(c)
            } finally {
                done?.invoke()
            }
        }.start()
    }

    private fun alarmIntent(c: Context): PendingIntent = PendingIntent.getBroadcast(
        c, 9203,
        Intent(c, RatesReceiver::class.java).apply { action = RatesReceiver.ACTION_ALARM },
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

    /** آلارم غیردقیق و کم‌مصرف؛ فقط وقتی ویجت نرخ روی صفحه است و بازه دستی نیست */
    fun schedule(c: Context) {
        val am = c.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val pi = alarmIntent(c)
        am.cancel(pi)
        val e = every(c)
        if (e <= 0 || !hasWidgets(c)) return
        am.set(AlarmManager.ELAPSED_REALTIME, SystemClock.elapsedRealtime() + e * 60_000L, pi)
    }
}

class RatesReceiver : BroadcastReceiver() {
    companion object {
        const val ACTION_REFRESH = "com.daftarche.notes.RT_REFRESH"
        const val ACTION_ALARM = "com.daftarche.notes.RT_ALARM"
    }

    override fun onReceive(c: Context, i: Intent) {
        val manual = i.action == ACTION_REFRESH
        val pr = goAsync()
        Rates.refreshAsync(c, true) {
            Rates.schedule(c)
            pr.finish()
        }
        if (manual) android.widget.Toast.makeText(c, "در حال دریافت نرخ‌ها…", android.widget.Toast.LENGTH_SHORT).show()
    }
}

class RatesWidget : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) {
        Rates.render(c, m, ids)
        Rates.schedule(c)
        val pr = goAsync()
        Rates.refreshAsync(c, false) { pr.finish() }
    }

    override fun onDisabled(c: Context) {
        Rates.schedule(c)
    }
}
