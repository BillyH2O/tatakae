package expo.modules.tatakaeblocking

import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject

/**
 * Screen time per app and per local day, measured from `UsageStatsManager` foreground events (the
 * same source as Digital Wellbeing). Requires the user-granted usage access; Android keeps these
 * events for about a week, so the app stores each day in SQLite.
 *
 * An app counts while at least one of its activities is resumed; everything stops when the screen
 * turns off. The home screen and the system UI are not screen time on their own and are left out.
 */
object ScreenTimeReader {
  private const val RESUMED = 1
  private const val PAUSED = 2
  private const val SCREEN_NON_INTERACTIVE = 16
  private const val STOPPED = 23
  private const val DEVICE_SHUTDOWN = 26

  /** Look-back used to catch an app that was already open when the first day started. */
  private const val LOOKBACK_MS = 3L * 60 * 60 * 1000

  /**
   * `boundaries` = [start of day 0, start of day 1, …, end of the last day] (epoch ms, ascending).
   * Returns `{ days: [{ package: ms }…], apps: { package: { label, category } } }`.
   */
  fun dailyUsage(context: Context, boundaries: LongArray): JSONObject {
    val dayCount = boundaries.size - 1
    val days = Array(maxOf(0, dayCount)) { HashMap<String, Long>() }
    val result = JSONObject().put("days", JSONArray()).put("apps", JSONObject())
    if (dayCount <= 0 || !UsageReader.hasAccess(context)) return result
    val from = boundaries.first()
    val to = boundaries.last()
    if (to <= from) return result

    val excluded = excludedPackages(context)
    val manager = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
    val events = manager.queryEvents(from - LOOKBACK_MS, to) ?: return result

    val resumed = HashMap<String, HashSet<String>>()
    val since = HashMap<String, Long>()

    fun add(pkg: String, start: Long, end: Long) {
      for (i in 0 until dayCount) {
        val s = maxOf(start, boundaries[i])
        val e = minOf(end, boundaries[i + 1])
        if (e > s) days[i][pkg] = (days[i][pkg] ?: 0L) + (e - s)
      }
    }

    fun close(pkg: String, at: Long) {
      resumed.remove(pkg)
      val start = since.remove(pkg) ?: return
      add(pkg, start, at)
    }

    val event = UsageEvents.Event()
    while (events.hasNextEvent()) {
      events.getNextEvent(event)
      val at = event.timeStamp
      when (event.eventType) {
        RESUMED -> {
          val pkg = event.packageName ?: continue
          if (pkg in excluded) continue
          val activities = resumed.getOrPut(pkg) { HashSet() }
          if (activities.isEmpty()) since[pkg] = at
          activities.add(event.className ?: "")
        }
        PAUSED, STOPPED -> {
          val pkg = event.packageName ?: continue
          val activities = resumed[pkg] ?: continue
          activities.remove(event.className ?: "")
          if (activities.isEmpty()) close(pkg, at)
        }
        SCREEN_NON_INTERACTIVE, DEVICE_SHUTDOWN -> for (pkg in resumed.keys.toList()) close(pkg, at)
      }
    }
    val end = minOf(to, System.currentTimeMillis())
    for (pkg in resumed.keys.toList()) close(pkg, end)

    val dayArray = JSONArray()
    val used = HashSet<String>()
    for (day in days) {
      val o = JSONObject()
      for ((pkg, ms) in day) {
        if (ms <= 0) continue
        o.put(pkg, ms)
        used.add(pkg)
      }
      dayArray.put(o)
    }
    val apps = JSONObject()
    val pm = context.packageManager
    for (pkg in used) apps.put(pkg, describe(pm, pkg))
    return result.put("days", dayArray).put("apps", apps)
  }

  private fun describe(pm: PackageManager, pkg: String): JSONObject {
    val info = try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        pm.getApplicationInfo(pkg, PackageManager.ApplicationInfoFlags.of(0))
      } else {
        @Suppress("DEPRECATION")
        pm.getApplicationInfo(pkg, 0)
      }
    } catch (error: Exception) {
      null
    }
    val label = info?.let { pm.getApplicationLabel(it).toString() }?.takeIf { it.isNotBlank() } ?: pkg
    val category = if (info != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) categoryName(info.category) else "other"
    return JSONObject().put("label", label).put("category", category)
  }

  /** Android's declared app category (API 26+). Most apps declare none: "other". */
  private fun categoryName(category: Int): String = when (category) {
    ApplicationInfo.CATEGORY_GAME -> "game"
    ApplicationInfo.CATEGORY_AUDIO -> "audio"
    ApplicationInfo.CATEGORY_VIDEO -> "video"
    ApplicationInfo.CATEGORY_IMAGE -> "image"
    ApplicationInfo.CATEGORY_SOCIAL -> "social"
    ApplicationInfo.CATEGORY_NEWS -> "news"
    ApplicationInfo.CATEGORY_MAPS -> "maps"
    ApplicationInfo.CATEGORY_PRODUCTIVITY -> "productivity"
    else -> "other"
  }

  /** Launchers (home screen) and the system UI: visible when nothing else is, not "use" of an app. */
  private fun excludedPackages(context: Context): Set<String> {
    val pm = context.packageManager
    val home = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
    val launchers = try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        pm.queryIntentActivities(home, PackageManager.ResolveInfoFlags.of(0))
      } else {
        @Suppress("DEPRECATION")
        pm.queryIntentActivities(home, 0)
      }
    } catch (error: Exception) {
      emptyList()
    }
    return launchers.map { it.activityInfo.packageName }.toHashSet().apply {
      add("com.android.systemui")
      add("android")
    }
  }
}
