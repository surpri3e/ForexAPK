package com.daftarche.notes

import android.app.Activity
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
import android.widget.TextView
import android.widget.Toast
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale

/** پنجره‌ی کوچک «افزودن سریع» از روی ویجت؛ بدون باز شدن برنامه */
class QuickAddActivity : Activity() {
    private var dayOffset = 0
    private var time = ""
    private val dayChips = ArrayList<TextView>()
    private lateinit var timeChip: TextView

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

    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        setFinishOnTouchOutside(true)
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE or WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
        window.setGravity(Gravity.TOP)
        window.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        window.attributes = window.attributes.apply { y = dp(70) }

        val outer = LinearLayout(this).apply { setPadding(dp(12), 0, dp(12), 0) }
        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(18), dp(16), dp(18), dp(18))
            background = GradientDrawable(GradientDrawable.Orientation.TL_BR, intArrayOf(Color.parseColor("#222B63"), Color.parseColor("#0E1431"))).apply {
                cornerRadius = dp(26).toFloat()
                setStroke(dp(1), Color.parseColor("#665D6BFF"))
            }
        }
        val title = TextView(this).apply {
            text = "کار تازه"
            setTextColor(Color.parseColor("#F4F7FF"))
            textSize = 17f
            setTypeface(typeface, Typeface.BOLD)
        }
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
        }
        val days = arrayOf("امروز", "فردا", "پس‌فردا", "۳ روز بعد", "هفته‌ی بعد")
        val offs = intArrayOf(0, 1, 2, 3, 7)
        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; layoutDirection = View.LAYOUT_DIRECTION_RTL }
        for (i in days.indices) {
            val c = chip(days[i], i == 0)
            c.setOnClickListener { dayOffset = offs[i]; dayChips.forEachIndexed { j, t -> applySel(t, j == i) } }
            dayChips.add(c); row.addView(c)
        }
        timeChip = chip("ساعت (اختیاری)", false)
        timeChip.setOnClickListener {
            val cal = Calendar.getInstance()
            TimePickerDialog(this, { _, h, m -> time = String.format(Locale.US, "%02d:%02d", h, m); timeChip.text = "⏰ " + Fmt.faHm(time); applySel(timeChip, true) }, cal.get(Calendar.HOUR_OF_DAY), cal.get(Calendar.MINUTE), true).show()
        }
        timeChip.setOnLongClickListener { time = ""; timeChip.text = "ساعت (اختیاری)"; applySel(timeChip, false); true }
        val hs = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(row); layoutDirection = View.LAYOUT_DIRECTION_RTL }
        val row2 = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; layoutDirection = View.LAYOUT_DIRECTION_RTL; gravity = Gravity.CENTER_VERTICAL }
        val save = TextView(this).apply {
            text = "افزودن ✓"
            setTextColor(Color.WHITE)
            textSize = 15f
            setTypeface(typeface, Typeface.BOLD)
            gravity = Gravity.CENTER
            background = GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, intArrayOf(Color.parseColor("#7655F7"), Color.parseColor("#35DDF5"))).apply { cornerRadius = dp(16).toFloat() }
            layoutParams = LinearLayout.LayoutParams(0, dp(46), 1f).apply { marginStart = dp(10) }
        }
        row2.addView(timeChip)
        row2.addView(save)

        fun gap(h: Int) = View(this).apply { layoutParams = LinearLayout.LayoutParams(1, dp(h)) }
        card.addView(title); card.addView(gap(10)); card.addView(input); card.addView(gap(12)); card.addView(hs); card.addView(gap(12)); card.addView(row2)
        outer.addView(card, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        setContentView(outer)

        // فونت برنامه
        if (Build.VERSION.SDK_INT >= 26) {
            try {
                val f = resources.getFont(R.font.digi_sarvenaz)
                fun apply(v: View) {
                    if (v is TextView) v.typeface = f
                    if (v is ViewGroup) for (i in 0 until v.childCount) apply(v.getChildAt(i))
                }
                apply(card)
            } catch (e: Exception) { }
        }

        val submit = {
            val t = input.text.toString().trim()
            if (t.isEmpty()) {
                Toast.makeText(this, "عنوان را بنویسید", Toast.LENGTH_SHORT).show()
            } else {
                val cal = Calendar.getInstance()
                cal.add(Calendar.DAY_OF_YEAR, dayOffset)
                val date = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(cal.time)
                Store.addTask(this, t, date, time)
                Scheduler.scheduleAll(this)
                WidgetUpdater.updateAll(this)
                Toast.makeText(this, "اضافه شد", Toast.LENGTH_SHORT).show()
                finish()
            }
        }
        save.setOnClickListener { submit() }
        input.setOnEditorActionListener { _, _, _ -> submit(); true }
        input.requestFocus()
        input.postDelayed({ (getSystemService(INPUT_METHOD_SERVICE) as InputMethodManager).showSoftInput(input, 0) }, 250)
    }
}
