package expo.modules.tatakaeblocking

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

/**
 * Foreground service that enforces the stored rules while at least one of them can block (an
 * active window or schedule, or a daily limit being tracked). It watches foreground transitions
 * through usage access and covers a restricted app with `OverlayController`. Its lifetime is
 * independent of the React Native UI: it keeps running when the app is closed, is restarted by the
 * system (START_STICKY), and is started again by alarms and on boot by `BlockerScheduler`.
 */
class BlockerService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private lateinit var overlay: OverlayController
  private var foreground: String? = null
  private var lastEventQuery = 0L
  private var lastLimitCheck = 0L
  private val reachedLimits = HashSet<String>()

  private val tick = object : Runnable {
    override fun run() {
      val interactive = (getSystemService(Context.POWER_SERVICE) as PowerManager).isInteractive
      val keepRunning = try {
        step(System.currentTimeMillis(), interactive)
      } catch (error: Exception) {
        BlockerStore.appendError(this@BlockerService, null, "service: ${error.message}")
        true
      }
      if (keepRunning) handler.postDelayed(this, if (interactive) TICK_MS else IDLE_TICK_MS)
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    overlay = OverlayController(this)
    startAsForeground()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    startAsForeground()
    handler.removeCallbacks(tick)
    handler.post(tick)
    return START_STICKY
  }

  override fun onDestroy() {
    handler.removeCallbacks(tick)
    overlay.hide()
    BlockerStore.clearBeat(this)
    super.onDestroy()
  }

  /** One enforcement pass. Returns false once nothing can block any more (service stops). */
  private fun step(now: Long, interactive: Boolean): Boolean {
    val rules = BlockerStore.loadRules(this)
    if (now - lastLimitCheck >= LIMIT_CHECK_MS) {
      lastLimitCheck = now
      checkLimits(rules, now)
    }
    val blocking = HashMap<String, Long>() // package → blocked until (latest end among rules)
    for (rule in rules) {
      val until = RuleClock.blockingUntil(rule, now, reachedLimits) ?: continue
      for (pkg in rule.packages) if ((blocking[pkg] ?: 0L) < until) blocking[pkg] = until
    }
    val tracksLimits = rules.any { it.kind == "dailyLimit" }
    if (blocking.isEmpty() && !tracksLimits) {
      overlay.hide()
      BlockerScheduler.armNextAlarm(this)
      stopSelf()
      return false
    }
    BlockerStore.beat(this, now)
    if (!UsageReader.hasAccess(this)) {
      overlay.hide()
      return true
    }
    val from = if (lastEventQuery == 0L) now - FIRST_LOOKBACK_MS else lastEventQuery
    foreground = UsageReader.advanceForeground(this, foreground, from, now)
    lastEventQuery = now
    val pkg = foreground
    if (interactive && pkg != null && pkg != packageName && blocking.containsKey(pkg)) {
      overlay.show(blocking[pkg], now)
    } else {
      overlay.hide()
    }
    return true
  }

  private fun checkLimits(rules: List<Rule>, now: Long) {
    reachedLimits.clear()
    for (rule in rules) {
      if (rule.kind != "dailyLimit") continue
      val limitMin = rule.limitMin ?: continue
      val windowStart = RuleClock.limitWindowStart(now, rule.resetMinute ?: 0)
      if (BlockerStore.limitFlag(this, rule.id, windowStart, "reached")) {
        reachedLimits.add(rule.id)
        continue
      }
      if (!UsageReader.hasAccess(this)) continue
      val used = UsageReader.usageMs(this, rule.packages, windowStart, now).values.sum()
      val limitMs = limitMin * 60_000L
      val warnMs = limitMs * (rule.warnAtPercent ?: 80) / 100
      if (used >= limitMs) {
        BlockerStore.setLimitFlag(this, rule.id, windowStart, "reached")
        reachedLimits.add(rule.id)
        notifyLimit(rule.id, reached = true)
      } else if (used >= warnMs && !BlockerStore.limitFlag(this, rule.id, windowStart, "warned")) {
        BlockerStore.setLimitFlag(this, rule.id, windowStart, "warned")
        notifyLimit(rule.id, reached = false)
      }
    }
  }

  private fun notifyLimit(ruleId: String, reached: Boolean) {
    val prefs = BlockerStore.prefs(this)
    if (!prefs.getBoolean("notifyLimits", true)) return
    val title = BlockerStore.string(this, if (reached) "limitReachedTitle" else "limitWarningTitle", "")
    val body = BlockerStore.string(this, if (reached) "limitReachedBody" else "limitWarningBody", "")
    if (title.isEmpty()) return
    val notification = NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(applicationInfo.icon)
      .setContentTitle(title)
      .setContentText(body)
      .setAutoCancel(true)
      .build()
    try {
      NotificationManagerCompat.from(this).notify(ruleId.hashCode(), notification)
    } catch (error: SecurityException) {
      // POST_NOTIFICATIONS not granted: the limit is still enforced, just silently.
    }
  }

  private fun startAsForeground() {
    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      manager.createNotificationChannel(
        NotificationChannel(
          CHANNEL_ID,
          BlockerStore.string(this, "serviceChannel", "App Blocker"),
          NotificationManager.IMPORTANCE_LOW,
        ),
      )
    }
    val launch = packageManager.getLaunchIntentForPackage(packageName)
    val content = launch?.let {
      android.app.PendingIntent.getActivity(this, 0, it, android.app.PendingIntent.FLAG_IMMUTABLE)
    }
    val notification: Notification = NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(applicationInfo.icon)
      .setContentTitle(BlockerStore.string(this, "serviceTitle", "App Blocker is active"))
      .setContentText(BlockerStore.string(this, "serviceBody", "Selected apps are restricted."))
      .setOngoing(true)
      .setContentIntent(content)
      .build()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }
  }

  companion object {
    const val CHANNEL_ID = "app-blocker"
    private const val NOTIFICATION_ID = 7310
    private const val TICK_MS = 800L
    private const val IDLE_TICK_MS = 10_000L
    private const val LIMIT_CHECK_MS = 30_000L
    private const val FIRST_LOOKBACK_MS = 10L * 60 * 1000
  }
}
