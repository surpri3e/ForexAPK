package com.daftarche.notes

import android.app.Activity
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
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast

/**
 * پنجره‌ی کوچک روی ویجت یادداشت (بدون باز شدن برنامه):
 *  - بدون شناسه: یادداشت تازه
 *  - با شناسه: ویرایش عنوان و متن یادداشت
 */
class MemoActivity : Activity() {
    private var memoId = ""
    private lateinit var card: LinearLayout
    private lateinit var titleIn: EditText
    private lateinit var bodyIn: EditText

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    private fun bg(color: String, r: Int, stroke: String? = null): GradientDrawable = GradientDrawable().apply {
        setColor(Color.parseColor(color))
        cornerRadius = dp(r).toFloat()
        if (stroke != null) setStroke(dp(1), Color.parseColor(stroke))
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

    private fun field(hint: String, lines: Int): EditText = EditText(this).apply {
        this.hint = hint
        setHintTextColor(Color.parseColor("#8A82BD"))
        setTextColor(Color.parseColor("#F2EFFF"))
        textSize = if (lines == 1) 16f else 15f
        background = bg("#241C63", 14)
        setPadding(dp(14), dp(11), dp(14), dp(11))
        layoutDirection = View.LAYOUT_DIRECTION_RTL
        gravity = Gravity.START or (if (lines == 1) Gravity.CENTER_VERTICAL else Gravity.TOP)
        if (lines == 1) {
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
            setSingleLine(true)
            setTypeface(typeface, Typeface.BOLD)
        } else {
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE or InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
            minLines = lines
            maxLines = 9
        }
    }

    private fun button(label: String, fill: String, ink: String): TextView = TextView(this).apply {
        text = label
        textSize = 15f
        setTypeface(typeface, Typeface.BOLD)
        setTextColor(Color.parseColor(ink))
        gravity = Gravity.CENTER
        background = bg(fill, 14)
        setPadding(dp(8), dp(12), dp(8), dp(12))
    }

    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        memoId = intent.getStringExtra("id") ?: ""
        val existing = if (memoId.isEmpty()) null else Store.findMemo(this, memoId)
        if (memoId.isNotEmpty() && existing == null) {
            Toast.makeText(this, "این یادداشت دیگر نیست", Toast.LENGTH_SHORT).show()
            finish()
            return
        }
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE or WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
        window.setGravity(Gravity.TOP)
        window.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        window.attributes = window.attributes.apply { y = dp(60) }

        val outer = LinearLayout(this).apply { setPadding(dp(12), 0, dp(12), 0) }
        card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(18), dp(16), dp(18), dp(18))
            background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, intArrayOf(Color.parseColor("#17124A"), Color.parseColor("#0B0928"))).apply {
                cornerRadius = dp(26).toFloat()
                setStroke(dp(1), Color.parseColor("#668B5CF6"))
            }
        }
        outer.addView(card, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        setContentView(outer)

        card.addView(TextView(this).apply {
            text = if (existing == null) "یادداشت تازه" else "ویرایش یادداشت"
            setTextColor(Color.parseColor("#F2EFFF"))
            textSize = 18f
            setTypeface(typeface, Typeface.BOLD)
        })
        titleIn = field("عنوان (اختیاری)", 1).also {
            it.setText(existing?.title ?: "")
            card.addView(it, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(12) })
        }
        bodyIn = field("بنویسید…", 5).also {
            it.setText(existing?.body ?: "")
            card.addView(it, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(8) })
        }
        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; layoutDirection = View.LAYOUT_DIRECTION_RTL }
        val save = button("ذخیره", "#8B5CF6", "#FFFFFF").apply { setOnClickListener { doSave() } }
        val cancel = button("انصراف", "#26FFFFFF", "#F2EFFF").apply { setOnClickListener { finish() } }
        row.addView(save, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 2f).apply { marginEnd = dp(8) })
        row.addView(cancel, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        card.addView(row, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(14) })
        applyFont()
        if (existing == null) titleIn.requestFocus() else bodyIn.requestFocus()
    }

    private fun doSave() {
        val t = titleIn.text.toString().trim()
        val body = bodyIn.text.toString().trim()
        if (t.isEmpty() && body.isEmpty()) {
            Toast.makeText(this, "چیزی ننوشته‌اید", Toast.LENGTH_SHORT).show()
            return
        }
        if (memoId.isEmpty()) Store.addMemo(this, t, body) else Store.editMemo(this, memoId, t, body)
        WidgetUpdater.updateAll(this)
        Toast.makeText(this, "ذخیره شد", Toast.LENGTH_SHORT).show()
        finish()
    }
}
