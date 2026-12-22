package com.daftarche.notes

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

object Notifier {
    const val CHANNEL = "reminders"
    val SOUNDS = mapOf(
        "drop" to "قطره", "bell" to "زنگوله", "piano" to "پیانو",
        "star" to "ستاره", "breeze" to "نسیم", "beep" to "بیپ",
    )

    fun channelId(sound: String): String = when {
        sound == "silent" -> "rem_silent"
        SOUNDS.containsKey(sound) -> "rem_$sound"
        else -> CHANNEL
    }

    fun soundUri(c: Context, sound: String): Uri = Uri.parse("android.resource://" + c.packageName + "/raw/snd_" + sound)

    fun ensureChannel(c: Context, sound: String = "") {
        if (Build.VERSION.SDK_INT >= 26) {
            val nm = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val id = channelId(sound)
            if (nm.getNotificationChannel(id) == null) {
                val label = when {
                    sound == "silent" -> "یادآورها (بی‌صدا)"
                    SOUNDS.containsKey(sound) -> "یادآورها · " + SOUNDS[sound]
                    else -> "یادآورها"
                }
                val ch = NotificationChannel(id, label, NotificationManager.IMPORTANCE_HIGH)
                ch.description = "اعلان یادآورهای دفترچه"
                ch.enableVibration(true)
                ch.vibrationPattern = longArrayOf(0, 250, 150, 250)
                ch.lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
                if (sound == "silent") {
                    ch.setSound(null, null)
                } else if (SOUNDS.containsKey(sound)) {
                    ch.setSound(
                        soundUri(c, sound),
                        android.media.AudioAttributes.Builder()
                            .setUsage(android.media.AudioAttributes.USAGE_NOTIFICATION)
                            .setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION)
                            .build()
                    )
                }
                nm.createNotificationChannel(ch)
            }
        }
    }

    fun enabled(c: Context): Boolean = NotificationManagerCompat.from(c).areNotificationsEnabled()

    fun show(c: Context, r: Reminder) {
        ensureChannel(c, r.sound)
        val open = PendingIntent.getActivity(
            c, r.key.hashCode(),
            Intent(c, MainActivity::class.java).apply {
                action = Intent.ACTION_VIEW
                data = Uri.parse("daftarche://home")
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            },
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        val id = r.key.hashCode()
        val popup = PendingIntent.getActivity(
            c, id xor 0x5A5A,
            Intent(c, ReminderActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION
                putExtra("key", r.key); putExtra("noteId", r.noteId); putExtra("occ", r.occ)
                putExtra("at", r.at); putExtra("title", r.title); putExtra("text", r.text)
                putExtra("repeat", r.repeat); putExtra("notifId", id); putExtra("sound", r.sound)
            },
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        val b = NotificationCompat.Builder(c, channelId(r.sound))
            .setSmallIcon(R.drawable.ic_stat_notify)
            .setContentTitle(r.title)
            .setContentText(r.text)
            .setStyle(NotificationCompat.BigTextStyle().bigText(r.text))
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setColor(0xFF8B5CF6.toInt())
            .setAutoCancel(true)
            .setContentIntent(popup)
            .setFullScreenIntent(popup, true)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .addAction(0, "۱۰ دقیقه دیگر", actionIntent(c, AlarmReceiver.ACTION_SNOOZE, r, id))
        if (Build.VERSION.SDK_INT < 26) {
            if (r.sound == "silent") b.setSound(null) else if (SOUNDS.containsKey(r.sound)) b.setSound(soundUri(c, r.sound))
        }
        if (r.occ.isNotEmpty()) b.addAction(0, "انجام شد", actionIntent(c, AlarmReceiver.ACTION_DONE, r, id))
        try {
            NotificationManagerCompat.from(c).notify(id, b.build())
            try {
                popup.send()
            } catch (e: Exception) {
                // برخی نسخه‌های اندروید اجازه‌ی باز کردن مستقیم نمی‌دهند؛ اعلان بالای صفحه کافی است
            }
        } catch (e: SecurityException) {
            // اجازه‌ی اعلان داده نشده است
        }
    }

    private fun actionIntent(c: Context, action: String, r: Reminder, id: Int): PendingIntent {
        val i = Intent(c, AlarmReceiver::class.java).apply {
            this.action = action
            data = Uri.parse("daftarche://$action/" + Uri.encode(r.key))
            putExtra("key", r.key)
            putExtra("noteId", r.noteId)
            putExtra("occ", r.occ)
            putExtra("title", r.title)
            putExtra("text", r.text)
            putExtra("notifId", id)
        }
        return PendingIntent.getBroadcast(c, (action + r.key).hashCode(), i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }

    fun cancel(c: Context, id: Int) {
        NotificationManagerCompat.from(c).cancel(id)
    }
}
