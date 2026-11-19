package expo.modules.tatakaeblocking

import android.app.AlarmManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Base64
import androidx.core.app.NotificationManagerCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream

/**
 * Android implementation of the App Blocker contract (see modules/tatakae-blocking/index.ts).
 * Android has no public API that lets an ordinary app suspend other apps; the policy-compliant
 * mechanism used here is usage access (detect the foreground app) + an overlay drawn over it from
 * a `specialUse` foreground service. It is a strong nudge, not a tamper-proof lock: the user can
 * revoke either permission or force-stop the service, which the app then reports truthfully.
 */
class TatakaeBlockingModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("TatakaeBlocking")

    AsyncFunction("getCapabilitiesAsync") {
      JSONObject()
        .put("platform", "android")
        .put("available", true)
        .put("unavailableReason", JSONObject.NULL)
        .put("canListApps", true)
        .put("usesSystemPicker", false)
        .put("supportsSchedules", true)
        .put("supportsUsageLimits", true)
        .put("canReadUsage", true)
        .toString()
    }

    AsyncFunction("getAuthorizationAsync") {
      authorization().toString()
    }

    AsyncFunction("requestAuthorizationAsync") { permission: String ->
      val intent = when (permission) {
        "usageAccess" -> Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)
        "overlay" -> Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${context.packageName}"))
        "exactAlarm" ->
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:${context.packageName}"))
          } else {
            null
          }
        "notifications" ->
          Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
        else -> null
      }
      if (intent != null) {
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        try {
          context.startActivity(intent)
        } catch (error: Exception) {
          context.startActivity(
            Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
              .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
          )
        }
      }
      // The user grants it in system Settings; JS reads the result again when the app returns.
      authorization().toString()
    }

    AsyncFunction("listAppsAsync") {
      listApps().toString()
    }

    AsyncFunction("pickAppsAsync") { _: String ->
      null as String? // Android uses the in-app list (listAppsAsync).
    }

    AsyncFunction("forgetSelectionAsync") { _: String -> }

    AsyncFunction("setRulesAsync") { rulesJson: String, stringsJson: String ->
      // Validate before persisting: a malformed payload must not wipe working rules.
      Rule.parseList(rulesJson)
      BlockerStore.save(context, rulesJson, stringsJson)
      val notifyLimits = try {
        JSONObject(stringsJson).optString("notifyLimits", "1") == "1"
      } catch (error: Exception) {
        true
      }
      BlockerStore.prefs(context).edit().putBoolean("notifyLimits", notifyLimits).apply()
      BlockerScheduler.sync(context)
      waitForService()
      state().toString()
    }

    AsyncFunction("getStateAsync") {
      state().toString()
    }

    AsyncFunction("getUsageAsync") { packagesJson: String, fromMs: Double, toMs: Double ->
      val array = JSONArray(packagesJson)
      val packages = (0 until array.length()).map { array.getString(it) }.toSet()
      val result = JSONObject()
      if (UsageReader.hasAccess(context)) {
        for ((pkg, ms) in UsageReader.usageMs(context, packages, fromMs.toLong(), toMs.toLong())) result.put(pkg, ms)
      }
      result.toString()
    }

    AsyncFunction("getDailyUsageAsync") { boundariesJson: String ->
      val array = JSONArray(boundariesJson)
      val boundaries = LongArray(array.length()) { array.getLong(it) }
      ScreenTimeReader.dailyUsage(context, boundaries).toString()
    }
  }

  private fun authorization(): JSONObject {
    val missing = JSONArray()
    val degraded = JSONArray()
    if (!UsageReader.hasAccess(context)) missing.put("usageAccess")
    if (!Settings.canDrawOverlays(context)) missing.put("overlay")
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      if (!alarms.canScheduleExactAlarms()) degraded.put("exactAlarm")
    }
    if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) degraded.put("notifications")
    return JSONObject().put("missing", missing).put("degraded", degraded)
  }

  /** After a sync that needs the service, give it a moment to report its first heartbeat. */
  private fun waitForService() {
    val now = System.currentTimeMillis()
    val rules = BlockerStore.loadRules(context)
    val shouldRun = rules.any { RuleClock.blockingUntil(it, now, emptySet()) != null }
    if (!shouldRun) return
    repeat(15) {
      if (BlockerScheduler.isServiceAlive(context, System.currentTimeMillis())) return
      Thread.sleep(100)
    }
  }

  /**
   * "Enforced" only when everything needed is really in place: usage access, overlay permission,
   * a live service heartbeat, and the rule blocking right now (limits: allowance exhausted).
   */
  private fun state(): JSONObject {
    val now = System.currentTimeMillis()
    val rules = BlockerStore.loadRules(context)
    val ready = UsageReader.hasAccess(context) && Settings.canDrawOverlays(context) &&
      BlockerScheduler.isServiceAlive(context, now)
    val reached = rules.filter { rule ->
      rule.kind == "dailyLimit" &&
        BlockerStore.limitFlag(context, rule.id, RuleClock.limitWindowStart(now, rule.resetMinute ?: 0), "reached")
    }.map { it.id }.toSet()
    val enforced = JSONArray()
    if (ready) rules.filter { RuleClock.blockingUntil(it, now, reached) != null }.forEach { enforced.put(it.id) }
    val armed = JSONArray()
    rules.forEach { armed.put(it.id) }
    return JSONObject()
      .put("enforcedRuleIds", enforced)
      .put("armedRuleIds", armed)
      .put("errors", BlockerStore.errors(context))
      .put("checkedAt", now)
  }

  private fun listApps(): JSONArray {
    val pm = context.packageManager
    val launcher = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
    val activities = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      pm.queryIntentActivities(launcher, PackageManager.ResolveInfoFlags.of(0))
    } else {
      @Suppress("DEPRECATION")
      pm.queryIntentActivities(launcher, 0)
    }
    val seen = HashSet<String>()
    val result = JSONArray()
    val size = (40 * context.resources.displayMetrics.density).toInt().coerceAtLeast(32)
    for (info in activities.sortedBy { it.loadLabel(pm).toString().lowercase() }) {
      val pkg = info.activityInfo.packageName
      if (pkg == context.packageName || !seen.add(pkg)) continue
      val icon = try {
        val drawable = info.loadIcon(pm)
        val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        drawable.setBounds(0, 0, size, size)
        drawable.draw(canvas)
        val out = ByteArrayOutputStream()
        bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)
        "data:image/png;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
      } catch (error: Exception) {
        null
      }
      result.put(
        JSONObject()
          .put("packageName", pkg)
          .put("label", info.loadLabel(pm).toString())
          .put("iconUri", icon ?: JSONObject.NULL),
      )
    }
    return result
  }
}
