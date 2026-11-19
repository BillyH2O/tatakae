package expo.modules.tatakaeblocking

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.os.Build
import android.os.Process

/**
 * Reads foreground transitions from `UsageStatsManager` (requires the user-granted usage access).
 * This only *observes*; restriction is done by the overlay in `BlockerService`.
 */
object UsageReader {
  // UsageEvents.Event.ACTIVITY_RESUMED / ACTIVITY_PAUSED / ACTIVITY_STOPPED (same values as the
  // older MOVE_TO_FOREGROUND / MOVE_TO_BACKGROUND on API < 29).
  private const val RESUMED = 1
  private const val PAUSED = 2
  private const val STOPPED = 23

  /** Look-back used to catch an app that was already open when the window started. */
  private const val LOOKBACK_MS = 3L * 60 * 60 * 1000

  fun hasAccess(context: Context): Boolean {
    val ops = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
    val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
    } else {
      @Suppress("DEPRECATION")
      ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
    }
    return mode == AppOpsManager.MODE_ALLOWED
  }

  private fun manager(context: Context) = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager

  /**
   * Applies the transitions between `from` and `to` to `current` (the package believed to be in
   * the foreground) and returns the updated value.
   */
  fun advanceForeground(context: Context, current: String?, from: Long, to: Long): String? {
    var foreground = current
    val events = manager(context).queryEvents(from, to) ?: return foreground
    val event = UsageEvents.Event()
    while (events.hasNextEvent()) {
      events.getNextEvent(event)
      when (event.eventType) {
        RESUMED -> foreground = event.packageName
        PAUSED, STOPPED -> if (event.packageName == foreground) foreground = null
      }
    }
    return foreground
  }

  /** Measured foreground milliseconds per package within [from, to). */
  fun usageMs(context: Context, packages: Set<String>, from: Long, to: Long): Map<String, Long> {
    val totals = HashMap<String, Long>()
    if (packages.isEmpty() || to <= from) return totals
    val events = manager(context).queryEvents(from - LOOKBACK_MS, to) ?: return totals
    val resumedAt = HashMap<String, Long>()
    val event = UsageEvents.Event()
    fun close(pkg: String, at: Long) {
      val start = resumedAt.remove(pkg) ?: return
      val clippedStart = maxOf(start, from)
      val clippedEnd = minOf(at, to)
      if (clippedEnd > clippedStart) totals[pkg] = (totals[pkg] ?: 0L) + (clippedEnd - clippedStart)
    }
    while (events.hasNextEvent()) {
      events.getNextEvent(event)
      val pkg = event.packageName ?: continue
      if (!packages.contains(pkg)) continue
      when (event.eventType) {
        RESUMED -> if (!resumedAt.containsKey(pkg)) resumedAt[pkg] = event.timeStamp
        PAUSED, STOPPED -> close(pkg, event.timeStamp)
      }
    }
    for (pkg in resumedAt.keys.toList()) close(pkg, to)
    return totals
  }
}
