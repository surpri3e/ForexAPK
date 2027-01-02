package com.daftarche.notes

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import android.view.View
import android.widget.RemoteViews
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** ویجت‌های خاموشی و کاشی «تنظیمات سریع» */
object SleepUi {
    const val A_MINUS = "com.daftarche.notes.SLP_MINUS"
    const val A_PLUS = "com.daftarche.notes.SLP_PLUS"
    const val A_TOGGLE = "com.daftarche.notes.SLP_TOGGLE"
    const val A_TICK = "com.daftarche.notes.SLP_TICK"
    const val A_PRESET = "com.daftarche.notes.SLP_P"
    const val A_OPT = "com.daftarche.notes.SLP_O"

    private fun act(c: Context, a: String, code: Int): PendingIntent = PendingIntent.getBroadcast(
        c, code, Intent(c, SleepWidgetActions::class.java).apply { action = a; data = Uri.parse("daftarche://slp/$a") },
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

    private fun openApp(c: Context): PendingIntent = PendingIntent.getActivity(
        c, 7310, Intent(c, MainActivity::class.java).apply {
            action = Intent.ACTION_VIEW; data = Uri.parse("daftarche://sleep")
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

    /** حلقه‌ی پیشرفت: رنگ روشن برای زمان باقی‌مانده، کم‌رنگ برای حالت آماده */
    fun ring(px: Int, frac: Float, active: Boolean): Bitmap {
        val bmp = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888)
        val cv = Canvas(bmp)
        val w = px * 0.075f
        val r = RectF(w, w, px - w, px - w)
        val p = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = w; strokeCap = Paint.Cap.ROUND }
        p.color = 0x40FFFFFF
        cv.drawArc(r, 0f, 360f, false, p)
        if (frac > 0.005f) {
            p.color = if (active) 0xFFBDEBFF.toInt() else 0x99FFFFFF.toInt()
            cv.drawArc(r, -90f, 360f * frac.coerceAtMost(1f), false, p)
        }
        return bmp
    }

    private fun bind(c: Context, v: RemoteViews, round: Boolean, full: Boolean = false) {
        val end = SleepTimer.endAt(c)
        val active = end > 0
        val now = System.currentTimeMillis()
        val total = SleepTimer.total(c)
        val sel = SleepTimer.sel(c)
        val px = if (round) 320 else 260
        val opts = SleepTimer.opts(c)
        val frac = if (active) ((end - now).toFloat() / (if (total > 0) total else (end - now)).toFloat()) else (sel / 60f).coerceAtMost(1f)
        v.setImageViewBitmap(R.id.sl_ring, ring(px, frac, active))
        if (active) {
            v.setViewVisibility(R.id.sl_val, View.GONE)
            v.setViewVisibility(R.id.sl_cd, View.VISIBLE)
            if (Build.VERSION.SDK_INT >= 24) {
                v.setChronometer(R.id.sl_cd, SystemClock.elapsedRealtime() + (end - now), null, true)
                v.setChronometerCountDown(R.id.sl_cd, true)
            }
            v.setTextViewText(R.id.sl_unit, "تا خاموشی")
        } else {
            v.setViewVisibility(R.id.sl_cd, View.GONE)
            v.setViewVisibility(R.id.sl_val, View.VISIBLE)
            v.setTextViewText(R.id.sl_val, Fmt.fa(sel.toString()))
            v.setTextViewText(R.id.sl_unit, "دقیقه")
        }
        v.setOnClickPendingIntent(R.id.sl_minus, act(c, A_MINUS, 7301))
        v.setOnClickPendingIntent(R.id.sl_plus, act(c, A_PLUS, 7302))
        v.setViewVisibility(R.id.sl_minus, if (active) View.INVISIBLE else View.VISIBLE)
        if (round) {
            v.setOnClickPendingIntent(R.id.sl_dial, act(c, A_TOGGLE, 7303))
        } else {
            v.setTextViewText(R.id.sl_go, if (active) "توقف" else "شروع")
            v.setInt(R.id.sl_go, "setBackgroundResource", if (active) R.drawable.widget_sl_stop else R.drawable.widget_sl_go)
            v.setTextColor(R.id.sl_go, if (active) 0xFFFFFFFF.toInt() else 0xFF1F4E79.toInt())
            v.setOnClickPendingIntent(R.id.sl_go, act(c, A_TOGGLE, 7303))
            v.setTextViewText(R.id.sl_sub, if (active) "تا " + Fmt.fa(SimpleDateFormat("HH:mm", Locale.US).format(Date(end))) else "آماده‌ی شروع")
            v.setOnClickPendingIntent(R.id.sl_dial, openApp(c))
        }
        if (full) {
            val ids = intArrayOf(R.id.sl_p10, R.id.sl_p20, R.id.sl_p30, R.id.sl_p45, R.id.sl_p60)
            val mins = intArrayOf(10, 20, 30, 45, 60)
            for (k in 0 until 5) {
                val on = !active && sel == mins[k]
                v.setInt(ids[k], "setBackgroundResource", if (on) R.drawable.widget_sl_chip_on else R.drawable.widget_sl_chip_off)
                v.setTextColor(ids[k], if (on) 0xFF1F4E79.toInt() else 0xFFFFFFFF.toInt())
                v.setOnClickPendingIntent(ids[k], PendingIntent.getBroadcast(c, 7320 + k,
                    Intent(c, SleepWidgetActions::class.java).apply { action = A_PRESET; putExtra("m", mins[k]); data = Uri.parse("daftarche://slp/p/" + mins[k]) },
                    PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
            }
            val oid = intArrayOf(R.id.sl_o_pause, R.id.sl_o_kill, R.id.sl_o_lock)
            val ov = booleanArrayOf(opts.first, opts.second, SleepTimer.lock(c))
            val on = arrayOf("pause", "kill", "lock")
            for (k in 0 until 3) {
                v.setInt(oid[k], "setBackgroundResource", if (ov[k]) R.drawable.widget_sl_chip_on else R.drawable.widget_sl_chip_off)
                v.setTextColor(oid[k], if (ov[k]) 0xFF1F4E79.toInt() else 0xFFFFFFFF.toInt())
                v.setOnClickPendingIntent(oid[k], PendingIntent.getBroadcast(c, 7330 + k,
                    Intent(c, SleepWidgetActions::class.java).apply { action = A_OPT; putExtra("o", on[k]); data = Uri.parse("daftarche://slp/o/" + on[k]) },
                    PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
            }
        }
    }

    fun refreshAll(c: Context) {
        try {
            val m = AppWidgetManager.getInstance(c)
            var any = false
            val a = m.getAppWidgetIds(ComponentName(c, SleepWidget::class.java))
            if (a.isNotEmpty()) { any = true; m.updateAppWidget(a, RemoteViews(c.packageName, R.layout.widget_sleep).also { bind(c, it, false) }) }
            val b = m.getAppWidgetIds(ComponentName(c, SleepRoundWidget::class.java))
            if (b.isNotEmpty()) { any = true; m.updateAppWidget(b, RemoteViews(c.packageName, R.layout.widget_sleep_round).also { bind(c, it, true) }) }
            val f = m.getAppWidgetIds(ComponentName(c, SleepFullWidget::class.java))
            if (f.isNotEmpty()) { any = true; m.updateAppWidget(f, RemoteViews(c.packageName, R.layout.widget_sleep_full).also { bind(c, it, false, true) }) }
            schedTick(c, any && SleepTimer.endAt(c) > 0)
        } catch (e: Exception) { }
        try {
            if (Build.VERSION.SDK_INT >= 24) TileService.requestListeningState(c, ComponentName(c, SleepTileService::class.java))
        } catch (e: Exception) { }
    }

    /** هر دقیقه حلقه‌ی ویجت تازه می‌شود (آلارم سبک و بدون بیدار کردن گوشی) */
    private fun schedTick(c: Context, on: Boolean) {
        val am = c.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val pi = act(c, A_TICK, 7304)
        am.cancel(pi)
        if (on) am.set(AlarmManager.ELAPSED_REALTIME, SystemClock.elapsedRealtime() + 60_000L, pi)
    }

    fun toggle(c: Context) {
        if (SleepTimer.endAt(c) > 0) SleepTimer.cancel(c) else SleepTimer.startMinutes(c, SleepTimer.sel(c))
    }
}

class SleepWidget : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) { SleepUi.refreshAll(c) }
}

class SleepFullWidget : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) { SleepUi.refreshAll(c) }
}

class SleepRoundWidget : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) { SleepUi.refreshAll(c) }
}

class SleepWidgetActions : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        val active = SleepTimer.endAt(c) > 0
        when (i.action) {
            SleepUi.A_MINUS -> if (!active) SleepTimer.setSel(c, SleepTimer.sel(c) - 5)
            SleepUi.A_PLUS -> if (active) SleepTimer.extend(c, 5) else SleepTimer.setSel(c, SleepTimer.sel(c) + 5)
            SleepUi.A_TOGGLE -> { SleepUi.toggle(c); return }
            SleepUi.A_PRESET -> { val m = i.getIntExtra("m", 30); if (active) SleepTimer.cancel(c); SleepTimer.startMinutes(c, m); return }
            SleepUi.A_OPT -> {
                val o = SleepTimer.opts(c)
                var (pa, ki, op) = o
                var lk = SleepTimer.lock(c)
                when (i.getStringExtra("o")) { "pause" -> pa = !pa; "kill" -> ki = !ki; "lock" -> lk = !lk }
                SleepTimer.setOpts(c, pa, ki, op, lk)
                if (active) SleepTimer.start(c, SleepTimer.endAt(c), pa, ki, op, lk, 0, SleepTimer.total(c))
            }
        }
        SleepUi.refreshAll(c)
    }
}

/** کاشی «خاموشی» در تنظیمات سریع: یک لمس = شروع با آخرین زمان؛ لمس دوباره = لغو */
class SleepTileService : TileService() {
    override fun onStartListening() { paint() }
    override fun onClick() { SleepUi.toggle(this); paint() }

    private fun paint() {
        val t = qsTile ?: return
        val end = SleepTimer.endAt(this)
        val sel = Fmt.fa(SleepTimer.sel(this).toString()) + " دقیقه"
        t.label = "خاموشی"
        if (end > 0) {
            t.state = Tile.STATE_ACTIVE
            if (Build.VERSION.SDK_INT >= 29) t.subtitle = "تا " + Fmt.fa(SimpleDateFormat("HH:mm", Locale.US).format(Date(end)))
        } else {
            t.state = Tile.STATE_INACTIVE
            if (Build.VERSION.SDK_INT >= 29) t.subtitle = sel
        }
        try { t.icon = android.graphics.drawable.Icon.createWithResource(this, R.drawable.ic_sleep_tile) } catch (e: Exception) { }
        t.updateTile()
    }
}