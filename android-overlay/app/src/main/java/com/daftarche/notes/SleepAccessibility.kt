package com.daftarche.notes

import android.accessibilityservice.AccessibilityService
import android.content.Context
import android.graphics.Rect
import android.os.Build
import android.provider.Settings
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

/** فقط برای خاموشی: بعد از پایان تایمر «برنامه‌های اخیر» را باز می‌کند، دکمه‌ی «بستن همه» را می‌زند و صفحه را قفل می‌کند. */
class SleepAccessibility : AccessibilityService() {
    companion object {
        @Volatile var inst: SleepAccessibility? = null

        fun enabled(c: Context): Boolean {
            val s = Settings.Secure.getString(c.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES) ?: return false
            return s.contains(c.packageName + "/") && s.contains("SleepAccessibility")
        }

        private val LABELS = listOf("clear all", "close all", "dismiss all", "clear_all", "پاک کردن همه", "پاک‌کردن همه", "بستن همه", "حذف همه", "پاک کردن همه‌ی", "close all apps")
        private val IDS = listOf("clear_all", "clearall", "dismiss_all", "close_all", "clearanimview", "clear_button", "btn_clear", "clean_all", "recents_clear")
    }

    override fun onServiceConnected() { inst = this }
    override fun onUnbind(intent: android.content.Intent?): Boolean { inst = null; return super.onUnbind(intent) }
    override fun onAccessibilityEvent(event: AccessibilityEvent?) {}
    override fun onInterrupt() {}

    private fun clickable(n: AccessibilityNodeInfo?): AccessibilityNodeInfo? {
        var x = n
        var i = 0
        while (x != null && i < 6) { if (x.isClickable) return x; x = x.parent; i++ }
        return null
    }

    private fun walk(root: AccessibilityNodeInfo, f: (AccessibilityNodeInfo) -> Boolean): Boolean {
        val q = ArrayDeque<AccessibilityNodeInfo>()
        q.add(root)
        while (q.isNotEmpty()) {
            val n = q.removeFirst()
            if (f(n)) return true
            for (k in 0 until n.childCount) n.getChild(k)?.let { q.add(it) }
        }
        return false
    }

    private fun clickClear(root: AccessibilityNodeInfo): Boolean {
        // ۱) با متن/توضیح یا شناسه‌ی دکمه‌ی «بستن همه»
        val hit = walk(root) { n ->
            val t = ((n.text?.toString() ?: "") + " " + (n.contentDescription?.toString() ?: "")).lowercase()
            val id = (n.viewIdResourceName ?: "").lowercase()
            val ok = LABELS.any { t.contains(it) } || IDS.any { id.contains(it) }
            if (ok) clickable(n)?.performAction(AccessibilityNodeInfo.ACTION_CLICK) == true else false
        }
        if (hit) return true
        // ۲) دکمه‌ی بی‌نام وسطِ پایین صفحه (مثل ✕ در برخی گوشی‌ها)
        val dm = resources.displayMetrics
        val r = Rect()
        return walk(root) { n ->
            if (!n.isClickable || !n.isVisibleToUser || !n.text.isNullOrEmpty() || !n.contentDescription.isNullOrEmpty()) return@walk false
            n.getBoundsInScreen(r)
            val cx = (r.left + r.right) / 2
            val ok = r.top > dm.heightPixels * 0.78 && r.bottom < dm.heightPixels * 0.97 &&
                Math.abs(cx - dm.widthPixels / 2) < dm.widthPixels * 0.12 && r.width() < dm.widthPixels * 0.3
            if (ok) n.performAction(AccessibilityNodeInfo.ACTION_CLICK) else false
        }
    }

    /** روی ترد پس‌زمینه صدا زده شود. true یعنی دکمه‌ی بستن همه زده شد. */
    fun closeAll(lock: Boolean): Boolean {
        var done = false
        try {
            performGlobalAction(GLOBAL_ACTION_HOME); Thread.sleep(700)
            performGlobalAction(GLOBAL_ACTION_RECENTS); Thread.sleep(1600)
            for (i in 0 until 4) {
                val root = rootInActiveWindow
                if (root != null && clickClear(root)) { done = true; break }
                Thread.sleep(700)
            }
            Thread.sleep(900)
            performGlobalAction(GLOBAL_ACTION_HOME); Thread.sleep(500)
        } catch (e: Exception) { }
        if (lock && Build.VERSION.SDK_INT >= 28) performGlobalAction(GLOBAL_ACTION_LOCK_SCREEN)
        return done
    }
}
