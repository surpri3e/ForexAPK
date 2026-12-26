package com.daftarche.notes

import android.app.Activity
import android.app.DatePickerDialog
import android.app.TimePickerDialog
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale

/**
 * پنجره‌ی کوچک روی ویجت (بدون باز شدن برنامه):
 *  - حالت افزودن: عنوان + روز (یا «بدون تاریخ») + تکرار + ساعت
 *  - حالت ویرایش (دکمه‌ی مداد): انتخاب یک کار، سپس اصلاح عنوان، تاریخ و ساعت یا حذف
 */
class QuickAddActivity : Activity() {
    private var selDate = ""          // خالی = بدون تاریخ
    private var time = ""
    private var editKey = ""
    private var rep = "none"          // none | daily | weekly | monthly
    private val dayChips = ArrayList<TextView>()
    private val repChips = ArrayList<TextView>()
    private lateinit var timeChip: TextView
    private lateinit var card: LinearLayout
    private val iso = SimpleDateFormat("yyyy-MM-dd", Locale.US)

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    private fun bg(color: String, r: Int, stroke: String? = null): GradientDrawable = GradientDrawable().apply {
        setColor(Color.parseColor(color))
        cornerRadius = dp(r).toFloat()
        if (stroke != null) setStroke(dp(1), Color.parseColor(stroke))
    }

    private fun chip(text: String, on: Boolean): TextView = TextView(this).apply {
        this.text = text
        textSize = 13f
        setPadding(dp(14), dp(8), dp(14), dp(8))
        applySel(this, on)
        layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(8) }
    }

    private fun applySel(t: TextView, on: Boolean) {
        t.setTextColor(if (on) Color.parseColor("#0B1024") else Color.parseColor("#E3E8FF"))
        t.background = if (on) bg("#35DDF5", 14) else bg("#2C3677", 14, "#4435DDF5")
    }

    private fun gap(h: Int) = View(this).apply { layoutParams = LinearLayout.LayoutParams(1, dp(h)) }

    private fun heading(t: String) = TextView(this).apply {
        text = t
        setTextColor(Color.parseColor("#F4F7FF"))
        textSize = 17f
        setTypeface(typeface, Typeface.BOLD)
    }

    private fun dateAfter(days: Int): String {
        val c = Calendar.getInstance()
        c.add(Calendar.DAY_OF_YEAR, days)
        return iso.format(c.time)
    }

    private fun dateLabel(d: String): String {
        if (d.isEmpty()) return "بدون تاریخ"
        return try {
            val t = iso.parse(d)
            if (t == null) d else if (d == iso.format(Calendar.getInstance().time)) "امروز" else Fmt.dayMonth(t.time)
        } catch (e: Exception) { d }
    }

    private fun applyFont() {
        if (Build.VERSION.SDK_INT >= 26) {
            try {
                val f = resources.getFont(R.font.shabnam)
                fun apply(v: View) {
                    if (v is TextView) v.typeface = f
                    if (v is ViewGroup) for (i in 0 until v.childCount) apply(v.getChildAt(i))
                }
                apply(card)
            } catch (e: Exception) { }
        }
    }

    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        setFinishOnTouchOutside(true)
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE or WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
        window.setGravity(Gravity.TOP)
        window.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        window.attributes = window.attributes.apply { y = dp(70) }

        val outer = LinearLayout(this).apply { setPadding(dp(12), 0, dp(12), 0) }
        card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(18), dp(16), dp(18), dp(18))
            background = GradientDrawable(GradientDrawable.Orientation.TL_BR, intArrayOf(Color.parseColor("#222B63"), Color.parseColor("#0E1431"))).apply {
                cornerRadius = dp(26).toFloat()
                setStroke(dp(1), Color.parseColor("#665D6BFF"))
            }
        }
        outer.addView(card, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        setContentView(outer)

        if (intent.getStringExtra("mode") == "edit") {
            if (Store.hidden(this)) {
                Toast.makeText(this, "ابتدا حالت مخفی را بردارید", Toast.LENGTH_SHORT).show()
                finish()
                return
            }
            window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_HIDDEN or WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
            showPicker()
        } else {
            selDate = dateAfter(0)
            showForm(null)
        }
    }

    /* ---------- انتخاب کاری که باید ویرایش شود ---------- */
    private fun showPicker() {
        card.removeAllViews()
        card.addView(heading("ویرایش کدام کار؟"))
        card.addView(gap(10))
        val items = Store.widgetItems(this)
        if (items.isEmpty()) {
            card.addView(TextView(this).apply {
                text = "کاری برای ویرایش نیست"
                setTextColor(Color.parseColor("#A8B3E0"))
                textSize = 14f
                setPadding(0, dp(12), 0, dp(12))
            })
        } else {
            val list = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
            for (task in items) {
                val row = LinearLayout(this).apply {
                    orientation = LinearLayout.VERTICAL
                    background = bg("#1A2255", 14, "#3335DDF5")
                    setPadding(dp(14), dp(10), dp(14), dp(10))
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(8) }
                }
                row.addView(TextView(this).apply {
                    text = task.title
                    setTextColor(Color.parseColor("#F4F7FF"))
                    textSize = 14f
                    setTypeface(typeface, Typeface.BOLD)
                    maxLines = 2
                    ellipsize = android.text.TextUtils.TruncateAt.END
                })
                val repName = when (task.rep) { "daily" -> "هر روز"; "weekly" -> "هر هفته"; "monthly" -> "هر ماه"; else -> "" }
                val sub = dateLabel(task.date) + (if (task.start.isEmpty()) "" else " · " + Fmt.faHm(task.start)) + (if (repName.isEmpty()) "" else " · ↻ " + repName)
                row.addView(TextView(this).apply {
                    text = sub
                    setTextColor(Color.parseColor("#35DDF5"))
                    textSize = 11f
                })
                row.setOnClickListener { showForm(task) }
                list.addView(row)
            }
            val sv = ScrollView(this).apply {
                addView(list)
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(300))
            }
            card.addView(sv)
        }
        applyFont()
    }

    /* ---------- فرم افزودن/ویرایش ---------- */
    private fun showForm(item: Item?) {
        card.removeAllViews()
        dayChips.clear()
        repChips.clear()
        editKey = item?.key ?: ""
        if (item != null) {
            selDate = item.date
            time = item.start
            rep = item.rep
        } else {
            time = ""
            rep = "none"
        }
        card.addView(heading(if (item == null) "کار تازه" else "ویرایش کار"))
        card.addView(gap(10))
        val input = EditText(this).apply {
            hint = "چه کاری دارید؟"
            setHintTextColor(Color.parseColor("#8790B8"))
            setTextColor(Color.parseColor("#F4F7FF"))
            textSize = 16f
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
            maxLines = 3
            background = bg("#1A2255", 16, "#4435DDF5")
            setPadding(dp(14), dp(12), dp(14), dp(12))
            gravity = Gravity.START or Gravity.CENTER_VERTICAL
            textDirection = View.TEXT_DIRECTION_RTL
            if (item != null) { setText(item.title); setSelection(item.title.length) }
        }
        card.addView(input)
        card.addView(gap(12))

        val names = ArrayList<String>()
        val dates = ArrayList<String>()
        names.add("امروز"); dates.add(dateAfter(0))
        names.add("فردا"); dates.add(dateAfter(1))
        names.add("پس‌فردا"); dates.add(dateAfter(2))
        names.add("۳ روز بعد"); dates.add(dateAfter(3))
        names.add("هفته‌ی بعد"); dates.add(dateAfter(7))
        names.add("بدون تاریخ"); dates.add("")
        // در ویرایش: اگر تاریخ فعلی جزو گزینه‌ها نیست، آن را هم نشان بده
        if (item != null && item.date.isNotEmpty() && !dates.contains(item.date)) {
            names.add(0, dateLabel(item.date)); dates.add(0, item.date)
        }
        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; layoutDirection = View.LAYOUT_DIRECTION_RTL }
        for (i in names.indices) {
            val c = chip(names[i], dates[i] == selDate)
            c.setOnClickListener {
                selDate = dates[i]
                dayChips.forEach { t -> applySel(t, t === c) }
                if (selDate.isEmpty()) {
                    time = ""; timeChip.text = "ساعت (اختیاری)"; applySel(timeChip, false)
                    rep = "none"; repChips.forEachIndexed { j, t -> applySel(t, j == 0) }
                }
            }
            dayChips.add(c); row.addView(c)
        }
        // تاریخ دلخواه
        val pick = chip("📅 تاریخ دیگر", false)
        pick.setOnClickListener {
            val cal = Calendar.getInstance()
            try { if (selDate.isNotEmpty()) iso.parse(selDate)?.let { cal.time = it } } catch (e: Exception) { }
            DatePickerDialog(this, { _, y, m, d ->
                val cc = Calendar.getInstance(); cc.set(y, m, d)
                selDate = iso.format(cc.time)
                dayChips.forEach { t -> applySel(t, false) }
                pick.text = "📅 " + dateLabel(selDate)
                applySel(pick, true)
            }, cal.get(Calendar.YEAR), cal.get(Calendar.MONTH), cal.get(Calendar.DAY_OF_MONTH)).show()
        }
        row.addView(pick)
        val hs = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(row); layoutDirection = View.LAYOUT_DIRECTION_RTL }
        card.addView(hs)
        card.addView(gap(12))

        // تکرار: بدون تکرار / هر روز / هر هفته / هر ماه
        val repKeys = listOf("none", "daily", "weekly", "monthly")
        val repNames = listOf("بدون تکرار", "↻ هر روز", "↻ هر هفته", "↻ هر ماه")
        val repRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; layoutDirection = View.LAYOUT_DIRECTION_RTL }
        for (i in repKeys.indices) {
            val rc = chip(repNames[i], repKeys[i] == rep)
            rc.setOnClickListener {
                rep = repKeys[i]
                repChips.forEachIndexed { j, t -> applySel(t, j == i) }
                // تکرار بدون تاریخ معنی ندارد؛ تاریخ را امروز می‌گذاریم
                if (rep != "none" && selDate.isEmpty()) {
                    selDate = dateAfter(0)
                    dayChips.forEachIndexed { j, t -> applySel(t, dates.getOrNull(j) == selDate) }
                }
            }
            repChips.add(rc); repRow.addView(rc)
        }
        card.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(repRow); layoutDirection = View.LAYOUT_DIRECTION_RTL })
        card.addView(gap(12))

        timeChip = chip(if (time.isEmpty()) "ساعت (اختیاری)" else "⏰ " + Fmt.faHm(time), time.isNotEmpty())
        timeChip.setOnClickListener {
            val cal = Calendar.getInstance()
            TimePickerDialog(this, { _, h, m ->
                time = String.format(Locale.US, "%02d:%02d", h, m)
                timeChip.text = "⏰ " + Fmt.faHm(time)
                applySel(timeChip, true)
                if (selDate.isEmpty()) {
                    selDate = dateAfter(0)
                    dayChips.forEachIndexed { j, t -> applySel(t, dates.getOrNull(j) == selDate) }
                }
            }, cal.get(Calendar.HOUR_OF_DAY), cal.get(Calendar.MINUTE), true).show()
        }
        timeChip.setOnLongClickListener { time = ""; timeChip.text = "ساعت (اختیاری)"; applySel(timeChip, false); true }

        val row2 = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; layoutDirection = View.LAYOUT_DIRECTION_RTL; gravity = Gravity.CENTER_VERTICAL }
        val save = TextView(this).apply {
            text = if (item == null) "افزودن ✓" else "ذخیره ✓"
            setTextColor(Color.WHITE)
            textSize = 15f
            setTypeface(typeface, Typeface.BOLD)
            gravity = Gravity.CENTER
            background = GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, intArrayOf(Color.parseColor("#7655F7"), Color.parseColor("#35DDF5"))).apply { cornerRadius = dp(16).toFloat() }
            layoutParams = LinearLayout.LayoutParams(0, dp(46), 1f).apply { marginStart = dp(10) }
        }
        row2.addView(timeChip)
        row2.addView(save)
        card.addView(row2)

        if (item != null) {
            card.addView(gap(10))
            var armed = false
            val del = TextView(this).apply {
                text = "حذف این کار"
                setTextColor(Color.parseColor("#FF8A8F"))
                textSize = 13f
                gravity = Gravity.CENTER
                background = bg("#2A1B3A", 14, "#55FF6B73")
                setPadding(dp(14), dp(10), dp(14), dp(10))
            }
            del.setOnClickListener {
                if (!armed) {
                    armed = true
                    del.text = "برای حذف، دوباره بزنید"
                } else {
                    Store.deleteTask(this, item.key)
                    Scheduler.scheduleAll(this)
                    WidgetUpdater.updateAll(this)
                    Toast.makeText(this, "حذف شد", Toast.LENGTH_SHORT).show()
                    finish()
                }
            }
            card.addView(del, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        }

        applyFont()

        val submit = {
            val t = input.text.toString().trim()
            if (t.isEmpty()) {
                Toast.makeText(this, "عنوان را بنویسید", Toast.LENGTH_SHORT).show()
            } else {
                val tm = if (selDate.isEmpty()) "" else time
                val rp = if (selDate.isEmpty()) "none" else rep
                if (item == null) {
                    Store.addTask(this, t, selDate, tm, rp)
                    Toast.makeText(this, "اضافه شد", Toast.LENGTH_SHORT).show()
                } else {
                    Store.editTask(this, item.key, t, selDate, tm, rp)
                    Toast.makeText(this, "ذخیره شد", Toast.LENGTH_SHORT).show()
                }
                Scheduler.scheduleAll(this)
                WidgetUpdater.updateAll(this)
                finish()
            }
        }
        save.setOnClickListener { submit() }
        input.setOnEditorActionListener { _, _, _ -> submit(); true }
        if (item == null) {
            input.requestFocus()
            input.postDelayed({ (getSystemService(INPUT_METHOD_SERVICE) as InputMethodManager).showSoftInput(input, 0) }, 250)
        }
    }
}
