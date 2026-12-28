package com.vehicare

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import org.json.JSONArray
import org.json.JSONObject

/** Maintenance reminders that the phone shows by itself, without the server. */
class ReminderModule(private val reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "VehiCareReminders"

    @ReactMethod
    fun replaceAll(reminders: ReadableArray, promise: Promise) {
        try {
            val list = JSONArray()
            for (i in 0 until reminders.size()) {
                val item = reminders.getMap(i) ?: continue
                list.put(
                    JSONObject()
                        .put("id", item.getInt("id"))
                        .put("title", item.getString("title"))
                        .put("message", item.getString("message"))
                        .put("at", item.getDouble("at").toLong())
                )
            }
            ReminderReceiver.replaceAll(reactContext, list)
            promise.resolve(list.length())
        } catch (e: Exception) {
            promise.reject("REMINDER_ERROR", e.message, e)
        }
    }
}

class ReminderReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == ACTION_SHOW) {
            show(context, intent)
        } else {
            // Android forgets alarms after a restart or an app update.
            forEachSaved(context) { schedule(context, it) }
        }
    }

    companion object {
        private const val ACTION_SHOW = "com.vehicare.SHOW_REMINDER"
        private const val CHANNEL_ID = "vehicare_maintenance_reminders"
        private const val PREFS = "VehiCareReminders"
        private const val KEY = "reminders"
        // Keeps clear of BadgeModule.NOTIFICATION_ID.
        private const val NOTIFICATION_ID_OFFSET = 1_000_000

        fun replaceAll(context: Context, list: JSONArray) {
            forEachSaved(context) { alarms(context).cancel(pendingIntent(context, it)) }
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, list.toString()).apply()
            forEachSaved(context) { schedule(context, it) }
        }

        private fun forEachSaved(context: Context, block: (JSONObject) -> Unit) {
            val saved = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null) ?: return
            val list = JSONArray(saved)
            for (i in 0 until list.length()) block(list.getJSONObject(i))
        }

        private fun alarms(context: Context) = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager

        private fun pendingIntent(context: Context, reminder: JSONObject): PendingIntent = PendingIntent.getBroadcast(
            context,
            reminder.getInt("id"),
            Intent(context, ReminderReceiver::class.java)
                .setAction(ACTION_SHOW)
                .putExtra("id", reminder.getInt("id"))
                .putExtra("title", reminder.getString("title"))
                .putExtra("message", reminder.getString("message")),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        // Inexact on purpose: a few minutes late is fine and needs no extra permission.
        private fun schedule(context: Context, reminder: JSONObject) {
            val at = reminder.getLong("at")
            if (at > System.currentTimeMillis()) {
                alarms(context).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pendingIntent(context, reminder))
            }
        }

        private fun show(context: Context, intent: Intent) {
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                manager.createNotificationChannel(
                    NotificationChannel(CHANNEL_ID, "Maintenance reminders", NotificationManager.IMPORTANCE_HIGH)
                )
            }
            val id = intent.getIntExtra("id", 0)
            val title = intent.getStringExtra("title")
            val message = intent.getStringExtra("message")
            val open = Intent(context, MainActivity::class.java)
                .setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
                .putExtra(BadgeModule.EXTRA_FROM_PUSH, true)
                .putExtra(BadgeModule.EXTRA_NOTIFICATION_TITLE, title)
                .putExtra(BadgeModule.EXTRA_NOTIFICATION_MESSAGE, message)
                .putExtra(BadgeModule.EXTRA_NOTIFICATION_TYPE, "maintenance")
            val notification = NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_notification)
                .setContentTitle(title)
                .setContentText(message)
                .setStyle(NotificationCompat.BigTextStyle().bigText(message))
                .setAutoCancel(true)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setContentIntent(
                    PendingIntent.getActivity(
                        context, id, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                    )
                )
                .build()
            try {
                manager.notify(NOTIFICATION_ID_OFFSET + id, notification)
            } catch (_: SecurityException) {
                // The user turned notifications off.
            }
        }
    }
}
