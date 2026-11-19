package expo.modules.tatakaeblocking

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.content.ContextCompat

/**
 * Starts or stops `BlockerService` to match the stored rules, and arms one exact alarm at the next
 * instant a rule starts blocking (a schedule occurrence). Called after every rule change, by the
 * alarm itself, and after boot / app update / clock or time-zone change.
 */
object BlockerScheduler {
  private const val ALARM_REQUEST = 7311

  fun sync(context: Context) {
    val now = System.currentTimeMillis()
    val rules = BlockerStore.loadRules(context)
    val needsService = rules.any { it.kind == "dailyLimit" } ||
      rules.any { RuleClock.blockingUntil(it, now, emptySet()) != null }
    val intent = Intent(context, BlockerService::class.java)
    if (needsService) {
      try {
        ContextCompat.startForegroundService(context, intent)
      } catch (error: Exception) {
        // Android 12+: refused from the background without an exemption (exact alarm, boot, …).
        BlockerStore.appendError(context, null, "service start: ${error.javaClass.simpleName}")
      }
    } else {
      context.stopService(intent)
      BlockerStore.clearBeat(context)
    }
    armNextAlarm(context)
  }

  fun armNextAlarm(context: Context) {
    val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val pending = PendingIntent.getBroadcast(
      context,
      ALARM_REQUEST,
      Intent(context, BlockerAlarmReceiver::class.java),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
    val next = RuleClock.nextStart(BlockerStore.loadRules(context), System.currentTimeMillis())
    if (next == null) {
      alarms.cancel(pending)
      return
    }
    val exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms()
    if (exact) {
      alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pending)
    } else {
      // Without the exact-alarm permission the schedule may start a few minutes late (reported as
      // "degraded" in the app); it is never reported as active before the service runs.
      alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pending)
    }
  }

  fun isServiceAlive(context: Context, now: Long): Boolean = now - BlockerStore.lastBeat(context) < 15_000L
}

class BlockerAlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    BlockerScheduler.sync(context)
  }
}

/** Boot, app update, manual clock change, time-zone change: recompute everything from the rules. */
class BlockerBootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    BlockerScheduler.sync(context)
  }
}
