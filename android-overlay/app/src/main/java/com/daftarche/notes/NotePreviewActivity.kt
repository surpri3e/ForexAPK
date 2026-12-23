package com.daftarche.notes

import android.app.Activity
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

/** نمایش متن کامل یادداشت پیوست‌شده به یک کار، بدون بازکردن برنامه‌ی اصلی */
class NotePreviewActivity : Activity() {
    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private fun rounded(color: Int, radius: Int) = GradientDrawable().apply {
        setColor(color)
        cornerRadius = dp(radius).toFloat()
        setStroke(dp(1), Color.rgb(67, 77, 145))
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.setBackgroundDrawableResource(android.R.color.transparent)
        window.addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND)
        window.setDimAmount(0.58f)
        window.setGravity(Gravity.CENTER)

        val title = intent.getStringExtra("title")?.takeIf { it.isNotBlank() } ?: "یادداشت"
        val body = intent.getStringExtra("body") ?: ""
        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            background = rounded(Color.rgb(13, 19, 48), 26)
            setPadding(dp(20), dp(20), dp(20), dp(16))
        }
        card.addView(TextView(this).apply {
            text = title
            textSize = 19f
            setTextColor(Color.WHITE)
            typeface = Typeface.DEFAULT_BOLD
        })
        val scroll = ScrollView(this).apply {
            isFillViewport = false
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(260)
            ).apply { topMargin = dp(12) }
        }
        scroll.addView(TextView(this).apply {
            text = body.ifBlank { "برای این کار توضیحی ثبت نشده است." }
            textSize = 15f
            setTextColor(Color.rgb(218, 227, 255))
            setLineSpacing(dp(4).toFloat(), 1.08f)
            gravity = Gravity.TOP or Gravity.RIGHT
            textDirection = View.TEXT_DIRECTION_RTL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setTextIsSelectable(true)
            setPadding(dp(2), dp(2), dp(2), dp(12))
        })
        card.addView(scroll)
        card.addView(Button(this).apply {
            text = "بستن"
            isAllCaps = false
            textSize = 14f
            setTextColor(Color.WHITE)
            background = rounded(Color.rgb(104, 78, 221), 15)
            setOnClickListener { finish() }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(46)
            ).apply { topMargin = dp(12) }
        })

        if (Build.VERSION.SDK_INT >= 26) {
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
    }
}
