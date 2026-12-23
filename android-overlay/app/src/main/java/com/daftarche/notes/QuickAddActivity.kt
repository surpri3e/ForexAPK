package com.daftarche.notes

import android.app.Activity
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale

/** پنجره‌ی سبک افزودن کار از ویجت؛ بدون بازکردن صفحه‌ی اصلی برنامه */
class QuickAddActivity : Activity() {
    private var selectedDate = dateOffset(0)
    private lateinit var todayButton: Button
    private lateinit var tomorrowButton: Button

    private fun dateOffset(days: Int): String {
        val cal = Calendar.getInstance()
        cal.add(Calendar.DAY_OF_YEAR, days)
        return SimpleDateFormat("yyyy-MM-dd", Locale.US).format(cal.time)
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private fun rounded(color: Int, radius: Int, stroke: Int = Color.TRANSPARENT) =
        GradientDrawable().apply {
            setColor(color)
            cornerRadius = dp(radius).toFloat()
            if (stroke != Color.TRANSPARENT) setStroke(dp(1), stroke)
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.setBackgroundDrawableResource(android.R.color.transparent)
        window.addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND)
        window.setDimAmount(0.58f)
        window.setGravity(Gravity.CENTER)
        window.setLayout(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.WRAP_CONTENT)

        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            background = rounded(Color.rgb(13, 19, 48), 28, Color.rgb(80, 73, 157))
            setPadding(dp(20), dp(20), dp(20), dp(18))
        }

        card.addView(TextView(this).apply {
            text = "کار تازه"
            textSize = 20f
            setTextColor(Color.WHITE)
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.RIGHT
        })
        card.addView(TextView(this).apply {
            text = "عنوان کار را بنویسید و روز انجامش را انتخاب کنید."
            textSize = 13f
            setTextColor(Color.rgb(177, 190, 226))
            setPadding(0, dp(6), 0, dp(14))
        })

        val input = EditText(this).apply {
            hint = "مثلاً: تماس با مشتری"
            textSize = 15f
            singleLine = true
            setTextColor(Color.WHITE)
            setHintTextColor(Color.rgb(137, 151, 190))
            background = rounded(Color.rgb(25, 34, 76), 16, Color.rgb(73, 91, 157))
            setPadding(dp(14), dp(13), dp(14), dp(13))
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            textDirection = View.TEXT_DIRECTION_RTL
            imeOptions = android.view.inputmethod.EditorInfo.IME_ACTION_DONE
        }
        card.addView(input, LinearLayout.LayoutParams.MATCH_PARENT, dp(54))

        card.addView(TextView(this).apply {
            text = "برای چه روزی؟"
            textSize = 13f
            setTextColor(Color.rgb(177, 190, 226))
            setPadding(0, dp(16), 0, dp(8))
        })

        val dates = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        fun dateButton(label: String, date: String) = Button(this).apply {
            text = label
            isAllCaps = false
            textSize = 13f
            setTextColor(Color.WHITE)
            background = rounded(if (selectedDate == date) Color.rgb(104, 78, 221) else Color.rgb(28, 38, 81), 15)
            setOnClickListener {
                selectedDate = date
                todayButton.background = rounded(if (selectedDate == dateOffset(0)) Color.rgb(104, 78, 221) else Color.rgb(28, 38, 81), 15)
                tomorrowButton.background = rounded(if (selectedDate == dateOffset(1)) Color.rgb(104, 78, 221) else Color.rgb(28, 38, 81), 15)
            }
        }
        todayButton = dateButton("امروز", dateOffset(0))
        tomorrowButton = dateButton("فردا", dateOffset(1))
        dates.addView(todayButton, LinearLayout.LayoutParams(0, dp(44), 1f).apply { marginEnd = dp(5) })
        dates.addView(tomorrowButton, LinearLayout.LayoutParams(0, dp(44), 1f).apply { marginStart = dp(5) })
        card.addView(dates)

        val actions = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(0, dp(18), 0, 0)
        }
        val save = Button(this).apply {
            text = "افزودن کار"
            isAllCaps = false
            textSize = 14f
            setTextColor(Color.WHITE)
            background = rounded(Color.rgb(111, 83, 235), 16)
            setOnClickListener {
                val title = input.text.toString().trim()
                if (title.isEmpty()) {
                    input.error = "عنوان کار را بنویسید"
                    input.requestFocus()
                    return@setOnClickListener
                }
                Store.queueQuickAdd(this@QuickAddActivity, title, selectedDate)
                WidgetUpdater.updateAll(this@QuickAddActivity)
                finish()
            }
        }
        val cancel = Button(this).apply {
            text = "بی‌خیال"
            isAllCaps = false
            textSize = 14f
            setTextColor(Color.rgb(197, 207, 235))
            background = rounded(Color.rgb(29, 37, 72), 16)
            setOnClickListener { finish() }
        }
        actions.addView(save, LinearLayout.LayoutParams(0, dp(48), 1.3f).apply { marginEnd = dp(5) })
        actions.addView(cancel, LinearLayout.LayoutParams(0, dp(48), 1f).apply { marginStart = dp(5) })
        card.addView(actions)

        if (android.os.Build.VERSION.SDK_INT >= 26) {
            try {
                val font = resources.getFont(R.font.digi_sarvenaz)
                fun apply(view: View) {
                    if (view is TextView) view.typeface = font
                    if (view is android.view.ViewGroup) for (i in 0 until view.childCount) apply(view.getChildAt(i))
                }
                apply(card)
            } catch (_: Exception) { }
        }

        val root = LinearLayout(this).apply {
            gravity = Gravity.CENTER
            setPadding(dp(22), dp(18), dp(22), dp(18))
            addView(card, LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
        }
        setContentView(root)
        window.setLayout(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.WRAP_CONTENT)
        input.requestFocus()
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN or WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
    }
}
