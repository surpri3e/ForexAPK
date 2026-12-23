package com.daftarche.notes

import android.app.Activity
import android.app.KeyguardManager
import android.content.Context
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
import android.widget.TextView

/** پنجره‌ی بازشو برای یادآور (مثل Mi Notes): روی قفل‌صفحه و بالای برنامه‌ها نمایش داده می‌شود */
class ReminderActivity : Activity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
            (getSystemService(Context.KEYGUARD_SERVICE) as? KeyguardManager)?.requestDismissKeyguard(this, null)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
            )
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND)
        window.setDimAmount(0.55f)

        val r = AlarmReceiver.fromIntent(intent) ?: run { finish(); return }
        val notifId = intent.getIntExtra("notifId", r.key.hashCode())

        fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()
        fun box(color: Int, radius: Int) = GradientDrawable().apply {
            setColor(color)
            cornerRadius = dp(radius).toFloat()
        }

        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            background = box(Color.parseColor("#F4F9FF"), 32)
            setPadding(dp(24), dp(28), dp(24), dp(20))
        }
        card.addView(TextView(this).apply {
            text = "یادآور کار"
            setTextColor(Color.parseColor("#2F7DF6"))
            textSize = 14f
            gravity = Gravity.CENTER
        })
        card.addView(TextView(this).apply {
            text = r.title
            setTextColor(Color.parseColor("#0B2545"))
            textSize = 22f
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            setPadding(0, dp(14), 0, dp(6))
        })
        if (r.text.isNotEmpty()) card.addView(TextView(this).apply {
            text = r.text
            setTextColor(Color.parseColor("#5B7399"))
            textSize = 14f
            gravity = Gravity.CENTER
        })

        fun btn(label: String, bg: String, fg: String, onClick: () -> Unit) = Button(this).apply {
            text = label
            isAllCaps = false
            textSize = 16f
            setTextColor(Color.parseColor(fg))
            background = box(Color.parseColor(bg), 28)
            setOnClickListener { onClick() }
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(52)).apply { topMargin = dp(12) }
        }

        card.addView(btn("باشه", "#2F7DF6", "#FFFFFF") {
            Notifier.cancel(this, notifId)
            finish()
        }.also { (it.layoutParams as LinearLayout.LayoutParams).topMargin = dp(22) })
        card.addView(btn("۱۰ دقیقه دیگر یادآوری کن", "#DDEBFF", "#1D4ED8") {
            AlarmReceiver.snooze(this, r, notifId)
            finish()
        })
        if (r.occ.isNotEmpty()) card.addView(btn("انجام شد ✓", "#D9F5E8", "#0F7A55") {
            AlarmReceiver.done(this, r, notifId)
            finish()
        })

        if (Build.VERSION.SDK_INT >= 26) {
            try {
                val f = resources.getFont(R.font.digi_sarvenaz)
                fun apply(v: View) {
                    if (v is TextView) v.typeface = f
                    if (v is android.view.ViewGroup) for (i in 0 until v.childCount) apply(v.getChildAt(i))
                }
                apply(card)
            } catch (e: Exception) { }
        }

        val root = LinearLayout(this).apply {
            gravity = Gravity.BOTTOM
            setPadding(dp(14), dp(14), dp(14), dp(26))
            addView(card, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))
        }
        setContentView(root)
    }
}
