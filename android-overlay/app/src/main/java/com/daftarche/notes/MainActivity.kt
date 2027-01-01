package com.daftarche.notes

import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.os.Bundle
import android.view.View
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    companion object {
        @Volatile var cur: java.lang.ref.WeakReference<MainActivity>? = null
        /** بستن کامل دفترچه (صفحه + حذف از برنامه‌های اخیر) */
        fun closeUi() { cur?.get()?.let { a -> a.runOnUiThread { try { a.finishAndRemoveTask() } catch (e: Exception) { } } } }
    }

    override fun onDestroy() {
        if (cur?.get() === this) cur = null
        super.onDestroy()
    }

    var insetTop = 0f
    var insetBottom = 0f

    fun pushInsets() {
        try {
            bridge?.webView?.post {
                bridge.webView.evaluateJavascript("window.__insets&&window.__insets(" + insetTop + "," + insetBottom + ")", null)
            }
        } catch (e: Exception) { }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        WebUpdater.beforeStart(this)
        registerPlugin(DaftarchePlugin::class.java)
        super.onCreate(savedInstanceState)
        cur = java.lang.ref.WeakReference(this)
        Notifier.ensureChannel(this)

        // محتوا زیر نوار وضعیت/ناوبری نمی‌رود (سازگار با اندروید ۱۵ که لبه‌به‌لبه است)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.setBackgroundDrawable(ColorDrawable(Color.parseColor("#F7FCFF")))
        val root = findViewById<View>(android.R.id.content)
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            val kb = ime.bottom > bars.bottom
            // برنامه تمام‌صفحه است؛ فقط وقتی کیبورد بازه پایین جمع می‌شود
            v.setPadding(bars.left, 0, bars.right, if (kb) ime.bottom else 0)
            val d = resources.displayMetrics.density
            insetTop = bars.top / d
            insetBottom = if (kb) 0f else bars.bottom / d
            pushInsets()
            WindowInsetsCompat.CONSUMED
        }
        setBars("#F7FCFF", false)
    }

    fun setBars(hex: String, lightIcons: Boolean) {
        val col = try {
            Color.parseColor(hex)
        } catch (e: Exception) {
            Color.parseColor("#F7FCFF")
        }
        window.statusBarColor = Color.TRANSPARENT
        window.navigationBarColor = Color.TRANSPARENT
        if (android.os.Build.VERSION.SDK_INT >= 29) {
            window.isNavigationBarContrastEnforced = false
            window.isStatusBarContrastEnforced = false
        }
        window.setBackgroundDrawable(ColorDrawable(col))
        val ctl = WindowCompat.getInsetsController(window, window.decorView)
        ctl.isAppearanceLightStatusBars = !lightIcons
        ctl.isAppearanceLightNavigationBars = !lightIcons
    }

    override fun onResume() {
        super.onResume()
        WidgetUpdater.updateAll(this)
    }
}
