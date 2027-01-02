package com.daftarche.notes

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** پس از ریستارت، به‌روزرسانی برنامه یا تغییر ساعت/منطقه‌ی زمانی، همه‌ی یادآورها دوباره زمان‌بندی می‌شوند */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        Notifier.ensureChannel(c)
        Scheduler.scheduleAll(c)
        WidgetUpdater.updateAll(c)
        Weather.schedule(c)
        Rates.schedule(c)
        SleepTimer.restore(c)
    }
}
