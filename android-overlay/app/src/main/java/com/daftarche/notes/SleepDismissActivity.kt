package com.daftarche.notes

import android.app.Activity
import android.app.KeyguardManager
import android.os.Build
import android.os.Bundle
import android.view.WindowManager

/** صفحه‌ی شفاف و کوتاه: فقط برای برداشتن قفل ساده (بدون رمز) تا «بستن همه» ممکن شود. */
class SleepDismissActivity : Activity() {
    companion object { @Volatile var done = false }

    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true) }
        else @Suppress("DEPRECATION") window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
        val km = getSystemService(KEYGUARD_SERVICE) as KeyguardManager
        if (Build.VERSION.SDK_INT >= 26) {
            km.requestDismissKeyguard(this, object : KeyguardManager.KeyguardDismissCallback() {
                override fun onDismissSucceeded() { done = true; finish() }
                override fun onDismissError() { finish() }
                override fun onDismissCancelled() { finish() }
            })
        } else finish()
    }
}
