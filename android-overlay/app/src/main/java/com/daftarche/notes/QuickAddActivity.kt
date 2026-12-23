package com.daftarche.notes

import android.app.Activity
import android.app.DatePickerDialog
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.view.inputmethod.InputMethodManager
import android.content.Context
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale

/** پنجره افزودن سریع کار از روی ویجت */
class QuickAddActivity : Activity() {
    private val calendar = Calendar.getInstance()
    private lateinit var dateLabel: TextView
    private lateinit var input: EditText
    private val iso = SimpleDateFormat("yyyy-MM-dd", Locale.US)
    private val faDigits = "۰۱۲۳۴۵۶۷۸۹"
    private fun fa(s: String) = s.map { if (it in '0'..'9') faDigits[it - '0'] else it }.joinToString("")
    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()
    private fun bg(color: Int, radius: Int) = GradientDrawable().apply { setColor(color); cornerRadius = dp(radius).toFloat() }

    private fun refreshDate() {
        val today = Calendar.getInstance()
        val diff = ((calendar.timeInMillis - today.timeInMillis) / 86400000L).toInt()
        val label = when {
            iso.format(calendar.time) == iso.format(today.time) -> "امروز"
            run { val t = today.clone() as Calendar; t.add(Calendar.DAY_OF_YEAR, 1); iso.format(calendar.time) == iso.format(t.time) } -> "فردا"
            else -> SimpleDateFormat("yyyy/MM/dd", Locale.US).format(calendar.time)
        }
        dateLabel.text = "روز انجام: " + fa(label)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.setBackgroundDrawableResource(android.R.color.transparent)
        window.addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND)
        window.setDimAmount(0.58f)
        window.setGravity(Gravity.CENTER)
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN or WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)

        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            background = bg(Color.rgb(13, 19, 48), 26)
            setPadding(dp(20), dp(20), dp(20), dp(18))
        }
        card.addView(TextView(this).apply {
            text = "کار تازه"
            textSize = 20f
            setTextColor(Color.WHITE)
            typeface = Typeface.DEFAULT_BOLD
        })
        card.addView(TextView(this).apply {
            text = "عنوان کار را بنویسید و روز انجامش را مشخص کنید."
            textSize = 13f
            setTextColor(Color.rgb(177, 190, 226))
            setPadding(0, dp(5), 0, dp(14))
        })
        input = EditText(this).apply {
            hint = "مثلاً: تماس با مشتری"
            textSize = 15f
            setSingleLine(true)
            setTextColor(Color.WHITE)
            setHintTextColor(Color.rgb(137, 151, 190))
            background = bg(Color.rgb(25, 34, 76), 14)
            setPadding(dp(14), dp(12), dp(14), dp(12))
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            textDirection = View.TEXT_DIRECTION_RTL
            imeOptions = android.view.inputmethod.EditorInfo.IME_ACTION_DONE
        }
        card.addView(input, LinearLayout.LayoutParams.MATCH_PARENT, dp(54))

        dateLabel = TextView(this).apply {
            textSize = 13f
            setTextColor(Color.rgb(177, 190, 226))
            setPadding(0, dp(15), 0, dp(8))
        }
        refreshDate()
        card.addView(dateLabel)

        val dateActions = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; layoutDirection = View.LAYOUT_DIRECTION_RTL }
        fun dateButton(label: String, days: Int) = Button(this).apply {
            text = label
            isAllCaps = false
            textSize = 13f
            setTextColor(Color.WHITE)
            background = bg(Color.rgb(42, 48, 105), 13)
            setOnClickListener { calendar.timeInMillis = System.currentTimeMillis(); calendar.add(Calendar.DAY_OF_YEAR, days); refreshDate() }
        }
        dateActions.addView(dateButton("امروز", 0), LinearLayout.LayoutParams(0, dp(42), 1f).apply { marginEnd = dp(4) })
        dateActions.addView(dateButton("فردا", 1), LinearLayout.LayoutParams(0, dp(42), 1f).apply { marginStart = dp(4); marginEnd = dp(4) })
        dateActions.addView(Button(this).apply {
            text = "انتخاب تاریخ"
            isAllCaps = false
            textSize = 12f
            setTextColor(Color.WHITE)
            background = bg(Color.rgb(72, 57, 150), 13)
            setOnClickListener {
                DatePickerDialog(this@QuickAddActivity, { _, y, m, d ->
                    calendar.set(y, m, d, 12, 0, 0)
                    calendar.set(Calendar.MILLISECOND, 0)
                    refreshDate()
                }, calendar.get(Calendar.YEAR), calendar.get(Calendar.MONTH), calendar.get(Calendar.DAY_OF_MONTH)).show()
            }
        }, LinearLayout.LayoutParams(0, dp(42), 1.2f).apply { marginStart = dp(4) })
        card.addView(dateActions)

        val actions = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; layoutDirection = View.LAYOUT_DIRECTION_RTL; setPadding(0, dp(16), 0, 0) }
        actions.addView(Button(this).apply {
            text = "افزودن کار"
            isAllCaps = false
            setTextColor(Color.WHITE)
            background = bg(Color.rgb(111, 83, 235), 14)
            setOnClickListener {
                val title = input.text.toString().trim()
                if (title.isEmpty()) { input.error = "عنوان کار را بنویسید"; input.requestFocus(); return@setOnClickListener }
                Store.queueQuickAdd(this@QuickAddActivity, title, iso.format(calendar.time))
                WidgetUpdater.updateAll(this@QuickAddActivity)
                finish()
            }
        }, LinearLayout.LayoutParams(0, dp(46), 1.3f).apply { marginEnd = dp(4) })
        actions.addView(Button(this).apply {
            text = "لغو"
            isAllCaps = false
            setTextColor(Color.rgb(197, 207, 235))
            background = bg(Color.rgb(29, 37, 72), 14)
            setOnClickListener { finish() }
        }, LinearLayout.LayoutParams(0, dp(46), 1f).apply { marginStart = dp(4) })
        card.addView(actions)

        if (android.os.Build.VERSION.SDK_INT >= 26) try {
            val font = resources.getFont(R.font.digi_sarvenaz)
            fun apply(v: View) { if (v is TextView) v.typeface = font; if (v is android.view.ViewGroup) for (i in 0 until v.childCount) apply(v.getChildAt(i)) }
            apply(card)
        } catch (_: Exception) { }

        val root = LinearLayout(this).apply {
            gravity = Gravity.CENTER
            setPadding(dp(22), dp(18), dp(22), dp(18))
            addView(card, LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
        }
        setContentView(root)
        window.setLayout(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.WRAP_CONTENT)
    }
}
