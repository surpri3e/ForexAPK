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
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(DaftarchePlugin::class.java)
        super.onCreate(savedInstanceState)
        Notifier.ensureChannel(this)

        // محتوا زیر نوار وضعیت/ناوبری نمی‌رود (سازگار با اندروید ۱۵ که لبه‌به‌لبه است)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.setBackgroundDrawable(ColorDrawable(Color.parseColor("#07050D")))
        val root = findViewById<View>(android.R.id.content)
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            v.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, ime.bottom))
            WindowInsetsCompat.CONSUMED
        }
        setBars("#07050D", true)
    }

    fun setBars(hex: String, lightIcons: Boolean) {
        val col = try {
            Color.parseColor(hex)
        } catch (e: Exception) {
            Color.parseColor("#07050D")
        }
        window.statusBarColor = col
        window.navigationBarColor = col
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
