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
)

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

    fun range(c: Context): String = p(c).getString("w_range", "today") ?: "today"
    fun setRange(c: Context, r: String) { p(c).edit().putString("w_range", if (r == "week") "week" else "today").apply() }

    fun today(c: Context): List<Item> = items(c, 1)

    /** کارهای «امروز» یا «۷ روز آینده» (بر اساس تنظیم ویجت) */
    fun widgetItems(c: Context): List<Item> = items(c, if (range(c) == "week") 7 else 1)

    private fun items(c: Context, days: Int): List<Item> {
        val arr = snapshot(c).optJSONArray("agenda") ?: return emptyList()
        val fmt = SimpleDateFormat("yyyy-MM-dd", Locale.US)
        val cal = java.util.Calendar.getInstance()
        val valid = HashSet<String>()
        for (i in 0 until days) { valid.add(fmt.format(cal.time)); cal.add(java.util.Calendar.DAY_OF_YEAR, 1) }
        val out = ArrayList<Item>()
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            if (!valid.contains(o.optString("date"))) continue
            val sub = o.optJSONObject("sub")
            out.add(
                Item(
                    key = o.optString("k"),
                    title = o.optString("title"),
                    start = o.optString("start"),
                    end = o.optString("end"),
                    done = o.optBoolean("done"),
                    pri = o.optString("pri", "normal"),
                    color = o.optString("color", "#2f7df6"),
                    subTotal = sub?.optInt("total") ?: 0,
                    subDone = sub?.optInt("done") ?: 0,
                    date = o.optString("date"),
                    body = o.optString("body"),
                )
            )
        }
        return out.sortedWith(compareBy<Item>({ it.date }, { it.start.ifEmpty { "99:99" } }))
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

    /** افزودن سریع از ویجت؛ ابتدا در تصویر محلی دیده می‌شود و سپس وب‌اپ آن را در دیتابیس اصلی ثبت می‌کند. */
    @Synchronized
    fun queueQuickAdd(c: Context, title: String, date: String) {
        val snap = snapshot(c)
        val agenda = snap.optJSONArray("agenda") ?: JSONArray()
        val key = "quick|" + System.currentTimeMillis().toString()
        agenda.put(JSONObject().apply {
            put("k", key)
            put("id", "")
            put("date", date)
            put("start", "")
            put("end", "")
            put("title", title)
            put("done", false)
            put("pri", "normal")
            put("color", "#7655F7")
            put("sub", JSONObject().put("total", 0).put("done", 0))
        })
        snap.put("agenda", agenda)
        saveSnapshot(c, snap.toString())

        val ops = try { JSONArray(p(c).getString(K_OPS, "[]")) } catch (e: Exception) { JSONArray() }
        ops.put(JSONObject().apply {
            put("type", "quickAdd")
            put("title", title)
            put("date", date)
        })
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
