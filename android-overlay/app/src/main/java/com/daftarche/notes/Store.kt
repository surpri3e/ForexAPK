package com.daftarche.notes

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class Item(
    val key: String,
    val title: String,
    val start: String,
    val end: String,
    val done: Boolean,
    val pri: String,
    val color: String,
    val subTotal: Int,
    val subDone: Int,
    val date: String = "",
    val body: String = "",
    val ck: List<String> = emptyList(),
    val rep: String = "none",
) {
    val routine: Boolean get() = rep != "none" && rep.isNotEmpty()
}

/** یادداشت سریع (بدون تاریخ) برای ویجت یادداشت‌ها */
data class Memo(val id: String, val title: String, val body: String, val color: String, val pinned: Boolean) {
    /** عنوان نمایشی: عنوان، وگرنه اولین خط متن */
    val label: String get() = title.trim().ifEmpty { body.lineSequence().map { it.trim() }.firstOrNull { it.isNotEmpty() } ?: "بدون عنوان" }
}

data class Reminder(
    val key: String,
    val noteId: String,
    val occ: String,
    val at: Long,
    val title: String,
    val text: String,
    val repeat: String,
    val last: Boolean,
    val sound: String = "",
)

/** تصویر لحظه‌ای داده‌ها که برنامه‌ی وب می‌فرستد (برای ویجت‌ها و اعلان‌ها) */
object Store {
    private const val PREFS = "daftarche"
    private const val K_SNAP = "snapshot"
    private const val K_OPS = "ops"

    private fun p(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    @Synchronized
    fun saveSnapshot(c: Context, json: String) {
        p(c).edit().putString(K_SNAP, json).apply()
    }

    @Synchronized
    fun snapshot(c: Context): JSONObject {
        return try {
            JSONObject(p(c).getString(K_SNAP, null) ?: "{}")
        } catch (e: Exception) {
            JSONObject()
        }
    }

    fun todayIso(): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

    /** شفافیت پس‌زمینه‌ی ویجت‌ها: ۰ تا ۱۰۰ (۱۰۰ = کاملاً پررنگ) */
    fun glass(c: Context): Int = p(c).getInt("w_glass", 96)
    fun setGlass(c: Context, v: Int) { p(c).edit().putInt("w_glass", v.coerceIn(0, 100)).apply() }
    fun glassAlpha(c: Context): Int = maxOf(glass(c), 80) * 255 / 100

    /** اوقات شرعی یک روز (دقیقه‌ی روز): [صبح، طلوع، ظهر، غروب، مغرب، عشا، نیمه‌شب] — محاسبه‌شده در برنامه برای شهر انتخابی */
    fun prayerDay(c: Context, iso: String): IntArray? {
        val d = snapshot(c).optJSONObject("prayer")?.optJSONObject("days")?.optJSONArray(iso) ?: return null
        if (d.length() < 7) return null
        return IntArray(7) { d.optInt(it, -1) }
    }

    /** اطلاعات تقویم امروز که برنامه فرستاده (شمسی، میلادی، قمری، مناسبت) */
    fun calToday(c: Context): JSONObject? {
        val arr = snapshot(c).optJSONArray("cal") ?: return null
        val t = todayIso()
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            if (o.optString("d") == t) return o
        }
        return null
    }

    fun range(c: Context): String = p(c).getString("w_range", "today") ?: "today"
    fun setRange(c: Context, r: String) { p(c).edit().putString("w_range", if (r == "week") "week" else "today").apply() }

    fun today(c: Context): List<Item> = items(c, 1)

    /** کارهای «امروز» یا «۷ روز آینده» (بر اساس تنظیم ویجت) */
    fun widgetItems(c: Context): List<Item> = items(c, if (range(c) == "week") 7 else 1)

    private fun ckLines(a: JSONArray?): List<String> {
        if (a == null) return emptyList()
        val out = ArrayList<String>()
        for (i in 0 until a.length()) {
            val o = a.optJSONObject(i) ?: continue
            out.add((if (o.optBoolean("d")) "✓ " else "○ ") + o.optString("t"))
        }
        return out
    }

    /** کلید کاری که در ویجت باز (تمام‌متن) شده؛ خالی = حالت عادی */
    /** حالت مخفی: عنوان کارها در ویجت پنهان می‌شود */
    fun hidden(c: Context): Boolean = p(c).getBoolean("w_hide", false)
    fun setHidden(c: Context, v: Boolean) { p(c).edit().putBoolean("w_hide", v).apply() }

    /** حذف سریع: با روشن بودن آن، لمس هر کار در ویجت آن را حذف می‌کند */
    fun delMode(c: Context): Boolean = p(c).getBoolean("w_delmode", false)
    fun setDelMode(c: Context, v: Boolean) { p(c).edit().putBoolean("w_delmode", v).apply() }

    fun openKey(c: Context): String = p(c).getString("w_open", "") ?: ""
    fun setOpenKey(c: Context, k: String) { p(c).edit().putString("w_open", k).apply() }
    fun find(c: Context, key: String): Item? = items(c, 60).firstOrNull { it.key == key }

    /** افزودن سریع از ویجت: هم در ویجت دیده می‌شود، هم در صف می‌ماند تا برنامه آن را بسازد */
    @Synchronized
    fun addTask(c: Context, title: String, date: String, time: String, rep: String = "none"): Reminder? {
        val snap = snapshot(c)
        val arr = snap.optJSONArray("agenda") ?: JSONArray()
        val k = "n" + System.currentTimeMillis() + "@" + date
        val o = JSONObject()
        o.put("k", k); o.put("id", k.substringBefore("@")); o.put("date", date)
        o.put("start", time); o.put("end", ""); o.put("title", title); o.put("done", false)
        o.put("pri", "normal"); o.put("color", "#35A9E8"); o.put("body", ""); o.put("ck", JSONArray())
        o.put("rp", if (date.isEmpty()) "none" else rep)
        arr.put(o)
        snap.put("agenda", arr)
        var rem: Reminder? = null
        if (date.isNotEmpty() && time.isNotEmpty()) {
            try {
                val t = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US).parse("$date $time")
                if (t != null && t.time > System.currentTimeMillis()) {
                    rem = Reminder(k + "|" + t.time, k.substringBefore("@"), date, t.time, title, "ساعت " + Fmt.faHm(time), "none", true, "")
                }
            } catch (e: Exception) { }
        }
        saveSnapshot(c, snap.toString())
        if (rem != null) appendReminder(c, rem)
        val ops = try { JSONArray(p(c).getString(K_OPS, "[]")) } catch (e: Exception) { JSONArray() }
        val op = JSONObject()
        op.put("add", true); op.put("title", title); op.put("date", date); op.put("time", time)
        if (date.isNotEmpty() && rep != "none") op.put("rep", rep)
        ops.put(op)
        p(c).edit().putString(K_OPS, ops.toString()).apply()
        return rem
    }

    /** ویرایش یک کار از ویجت (عنوان، تاریخ، ساعت). تغییر در صف می‌ماند تا برنامه آن را اعمال کند. */
    @Synchronized
    fun editTask(c: Context, key: String, title: String, date: String, time: String, rep: String = "none"): Reminder? {
        val snap = snapshot(c)
        val arr = snap.optJSONArray("agenda") ?: JSONArray()
        val id = key.substringBefore("@")
        val newKey = "$id@$date"
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            if (o.optString("k") == key) {
                o.put("k", newKey); o.put("title", title); o.put("date", date)
                o.put("start", if (date.isEmpty()) "" else time)
                o.put("rp", if (date.isEmpty()) "none" else rep)
            }
        }
        snap.put("agenda", arr)
        saveSnapshot(c, snap.toString())
        var rem: Reminder? = null
        if (date.isNotEmpty() && time.isNotEmpty()) {
            try {
                val t = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US).parse("$date $time")
                if (t != null && t.time > System.currentTimeMillis()) {
                    rem = Reminder("$newKey|" + t.time, id, date, t.time, title, "ساعت " + Fmt.faHm(time), "none", true, "")
                }
            } catch (e: Exception) { }
        }
        if (rem != null) appendReminder(c, rem)
        pushOp(c, JSONObject().apply { put("edit", true); put("k", key); put("title", title); put("date", date); put("time", time); put("rep", if (date.isEmpty()) "none" else rep) })
        return rem
    }

    /** حذف یک کار (با همه‌ی تکرارها و یادآورهایش) از ویجت؛ برنامه‌ی وب آن را به سطل زباله می‌برد */
    @Synchronized
    fun deleteTask(c: Context, key: String) {
        val snap = snapshot(c)
        val id = key.substringBefore("@")
        val arr = snap.optJSONArray("agenda") ?: return
        val out = JSONArray()
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            if (o.optString("id") != id && o.optString("k").substringBefore("@") != id) out.put(o)
        }
        snap.put("agenda", out)
        val rs = snap.optJSONArray("reminders")
        if (rs != null) {
            val keep = JSONArray()
            for (i in 0 until rs.length()) {
                val o = rs.optJSONObject(i) ?: continue
                if (o.optString("noteId") != id) keep.put(o)
            }
            snap.put("reminders", keep)
        }
        saveSnapshot(c, snap.toString())
        pushOp(c, JSONObject().apply { put("del", true); put("k", key) })
    }

    /* ---------- یادداشت‌ها (ویجت یادداشت) ---------- */
    fun memos(c: Context): List<Memo> {
        val arr = snapshot(c).optJSONArray("memos") ?: return emptyList()
        val out = ArrayList<Memo>()
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            out.add(Memo(o.optString("id"), o.optString("t"), o.optString("b"), o.optString("c"), o.optInt("p") == 1))
        }
        return out
    }

    fun findMemo(c: Context, id: String): Memo? = memos(c).firstOrNull { it.id == id }
    fun memoOpen(c: Context): String = p(c).getString("m_open", "") ?: ""
    fun setMemoOpen(c: Context, id: String) { p(c).edit().putString("m_open", id).putString("m_confirm", "").apply() }
    fun memoConfirm(c: Context): String = p(c).getString("m_confirm", "") ?: ""
    fun setMemoConfirm(c: Context, id: String) { p(c).edit().putString("m_confirm", id).apply() }

    private fun memoArr(snap: JSONObject): JSONArray = snap.optJSONArray("memos") ?: JSONArray()

    @Synchronized
    fun addMemo(c: Context, title: String, body: String): String {
        val id = "m" + System.currentTimeMillis()
        val snap = snapshot(c)
        val old = memoArr(snap)
        val out = JSONArray()
        out.put(JSONObject().apply { put("id", id); put("t", title); put("b", body); put("c", ""); put("p", 0) })
        for (i in 0 until old.length()) out.put(old.get(i))
        snap.put("memos", out)
        saveSnapshot(c, snap.toString())
        pushOp(c, JSONObject().apply { put("madd", true); put("id", id); put("title", title); put("body", body) })
        return id
    }

    @Synchronized
    fun editMemo(c: Context, id: String, title: String, body: String) {
        val snap = snapshot(c)
        val arr = memoArr(snap)
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            if (o.optString("id") == id) { o.put("t", title); o.put("b", body) }
        }
        snap.put("memos", arr)
        saveSnapshot(c, snap.toString())
        pushOp(c, JSONObject().apply { put("medit", true); put("id", id); put("title", title); put("body", body) })
    }

    @Synchronized
    fun deleteMemo(c: Context, id: String) {
        val snap = snapshot(c)
        val arr = memoArr(snap)
        val out = JSONArray()
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            if (o.optString("id") != id) out.put(o)
        }
        snap.put("memos", out)
        saveSnapshot(c, snap.toString())
        pushOp(c, JSONObject().apply { put("mdel", true); put("id", id) })
    }

    @Synchronized
    fun pinMemo(c: Context, id: String) {
        val snap = snapshot(c)
        val arr = memoArr(snap)
        var now = false
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            if (o.optString("id") == id) { now = o.optInt("p") != 1; o.put("p", if (now) 1 else 0) }
        }
        // سنجاق‌شده‌ها بالاتر بمانند
        val list = ArrayList<JSONObject>()
        for (i in 0 until arr.length()) arr.optJSONObject(i)?.let { list.add(it) }
        val sorted = JSONArray()
        list.sortedBy { if (it.optInt("p") == 1) 0 else 1 }.forEach { sorted.put(it) }
        snap.put("memos", sorted)
        saveSnapshot(c, snap.toString())
        pushOp(c, JSONObject().apply { put("mpin", true); put("id", id); put("pin", now) })
    }

    private fun pushOp(c: Context, op: JSONObject) {
        val ops = try { JSONArray(p(c).getString(K_OPS, "[]")) } catch (e: Exception) { JSONArray() }
        ops.put(op)
        p(c).edit().putString(K_OPS, ops.toString()).apply()
    }

    private fun items(c: Context, days: Int): List<Item> {
        val arr = snapshot(c).optJSONArray("agenda") ?: return emptyList()
        val fmt = SimpleDateFormat("yyyy-MM-dd", Locale.US)
        val cal = java.util.Calendar.getInstance()
        val valid = HashSet<String>()
        for (i in 0 until days) { valid.add(fmt.format(cal.time)); cal.add(java.util.Calendar.DAY_OF_YEAR, 1) }
        val out = ArrayList<Item>()
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            val dt = o.optString("date")
            if (dt.isNotEmpty() && !valid.contains(dt)) continue
            val sub = o.optJSONObject("sub")
            out.add(
                Item(
                    key = o.optString("k"),
                    title = o.optString("title"),
                    start = o.optString("start"),
                    end = o.optString("end"),
                    done = o.optBoolean("done"),
                    pri = o.optString("pri", "normal"),
                    color = o.optString("color", "#35a9e8"),
                    subTotal = sub?.optInt("total") ?: 0,
                    subDone = sub?.optInt("done") ?: 0,
                    date = o.optString("date"),
                    body = o.optString("body"),
                    ck = ckLines(o.optJSONArray("ck")),
                    rep = o.optString("rp", "none"),
                )
            )
        }
        // تکرارشونده‌ها در هر روز بالاتر از کارهای ساده می‌آیند
        return out.sortedWith(compareBy<Item>({ it.date.ifEmpty { "9999-99-99" } }, { if (it.routine) 0 else 1 }, { it.start.ifEmpty { "99:99" } }))
    }

    fun reminders(c: Context): List<Reminder> {
        val arr = snapshot(c).optJSONArray("reminders") ?: return emptyList()
        val out = ArrayList<Reminder>()
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            out.add(fromJson(o))
        }
        return out
    }

    fun nextReminder(c: Context): Reminder? {
        val now = System.currentTimeMillis()
        return reminders(c).filter { it.at > now }.minByOrNull { it.at }
    }

    private fun fromJson(o: JSONObject) = Reminder(
        key = o.optString("key"),
        noteId = o.optString("noteId"),
        occ = o.optString("occ"),
        at = o.optLong("at"),
        title = o.optString("title"),
        text = o.optString("text"),
        repeat = o.optString("repeat", "none"),
        last = o.optBoolean("last"),
        sound = o.optString("sound"),
    )

    @Synchronized
    fun appendReminder(c: Context, r: Reminder) {
        val snap = snapshot(c)
        val arr = snap.optJSONArray("reminders") ?: JSONArray()
        val o = JSONObject()
        o.put("key", r.key)
        o.put("noteId", r.noteId)
        o.put("occ", r.occ)
        o.put("at", r.at)
        o.put("title", r.title)
        o.put("text", r.text)
        o.put("repeat", r.repeat)
        o.put("last", r.last)
        o.put("sound", r.sound)
        arr.put(o)
        snap.put("reminders", arr)
        saveSnapshot(c, snap.toString())
    }

    /** تغییر وضعیت انجام کار (از ویجت یا اعلان). تغییر در صف می‌ماند تا برنامه‌ی وب آن را در دیتابیس اعمال کند. */
    @Synchronized
    fun setDone(c: Context, key: String, done: Boolean) {
        val snap = snapshot(c)
        val arr = snap.optJSONArray("agenda")
        if (arr != null) {
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                if (o.optString("k") == key) o.put("done", done)
            }
            snap.put("agenda", arr)
            saveSnapshot(c, snap.toString())
        }
        val ops = try {
            JSONArray(p(c).getString(K_OPS, "[]"))
        } catch (e: Exception) {
            JSONArray()
        }
        val op = JSONObject()
        op.put("k", key)
        op.put("done", done)
        ops.put(op)
        p(c).edit().putString(K_OPS, ops.toString()).apply()
    }

    @Synchronized
    fun pullOps(c: Context): String {
        val s = p(c).getString(K_OPS, "[]") ?: "[]"
        p(c).edit().putString(K_OPS, "[]").apply()
        return s
    }

    fun isDone(c: Context, key: String): Boolean = widgetItems(c).firstOrNull { it.key == key }?.done ?: false
}
