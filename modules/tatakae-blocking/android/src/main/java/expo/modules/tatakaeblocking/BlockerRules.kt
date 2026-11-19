package expo.modules.tatakaeblocking

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

/** Same JSON shape as `NativeRule` in src/domain/blocker/types.ts. */
data class Rule(
  val id: String,
  val kind: String,
  val selectionId: String,
  val packages: Set<String>,
  val startAt: Long?,
  val endAt: Long?,
  val weekdays: Set<Int>,
  val startMinute: Int?,
  val endMinute: Int?,
  val skipUntil: Long?,
  val limitMin: Int?,
  val resetMinute: Int?,
  val warnAtPercent: Int?,
) {
  companion object {
    fun parseList(json: String): List<Rule> {
      val array = JSONArray(json)
      return (0 until array.length()).map { parse(array.getJSONObject(it)) }
    }

    private fun parse(o: JSONObject): Rule {
      fun longOrNull(key: String) = if (o.has(key) && !o.isNull(key)) o.getDouble(key).toLong() else null
      fun intOrNull(key: String) = if (o.has(key) && !o.isNull(key)) o.getInt(key) else null
      fun intSet(key: String): Set<Int> {
        val a = o.optJSONArray(key) ?: return emptySet()
        return (0 until a.length()).map { a.getInt(it) }.toSet()
      }
      val packages = o.optJSONArray("packages")
      return Rule(
        id = o.getString("id"),
        kind = o.getString("kind"),
        selectionId = o.getString("selectionId"),
        packages = if (packages == null) emptySet() else (0 until packages.length()).map { packages.getString(it) }.toSet(),
        startAt = longOrNull("startAt"),
        endAt = longOrNull("endAt"),
        weekdays = intSet("weekdays"),
        startMinute = intOrNull("startMinute"),
        endMinute = intOrNull("endMinute"),
        skipUntil = longOrNull("skipUntil"),
        limitMin = intOrNull("limitMin"),
        resetMinute = intOrNull("resetMinute"),
        warnAtPercent = intOrNull("warnAtPercent"),
      )
    }
  }
}

/** Rules, texts and runtime markers, persisted so the service and receivers work without JS. */
object BlockerStore {
  private const val PREFS = "tatakae_blocker"
  private const val RULES = "rules"
  private const val STRINGS = "strings"
  private const val HEARTBEAT = "heartbeat"
  private const val ERRORS = "errors"

  fun prefs(context: Context): SharedPreferences = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun rulesJson(context: Context): String = prefs(context).getString(RULES, "[]") ?: "[]"

  fun loadRules(context: Context): List<Rule> =
    try {
      Rule.parseList(rulesJson(context))
    } catch (error: Exception) {
      emptyList()
    }

  fun save(context: Context, rulesJson: String, stringsJson: String) {
    prefs(context).edit().putString(RULES, rulesJson).putString(STRINGS, stringsJson).remove(ERRORS).apply()
  }

  fun string(context: Context, key: String, fallback: String): String =
    try {
      JSONObject(prefs(context).getString(STRINGS, "{}") ?: "{}").optString(key, fallback)
    } catch (error: Exception) {
      fallback
    }

  fun beat(context: Context, now: Long) = prefs(context).edit().putLong(HEARTBEAT, now).apply()

  fun lastBeat(context: Context): Long = prefs(context).getLong(HEARTBEAT, 0L)

  fun clearBeat(context: Context) = prefs(context).edit().remove(HEARTBEAT).apply()

  /** Daily-limit markers are keyed by the allowance window, so a new day starts clean. */
  fun limitFlag(context: Context, ruleId: String, windowStart: Long, flag: String): Boolean =
    prefs(context).getBoolean("limit|$ruleId|$windowStart|$flag", false)

  fun setLimitFlag(context: Context, ruleId: String, windowStart: Long, flag: String) =
    prefs(context).edit().putBoolean("limit|$ruleId|$windowStart|$flag", true).apply()

  fun appendError(context: Context, ruleId: String?, message: String) {
    val list = try {
      JSONArray(prefs(context).getString(ERRORS, "[]"))
    } catch (error: Exception) {
      JSONArray()
    }
    list.put(JSONObject().put("ruleId", ruleId ?: JSONObject.NULL).put("message", message))
    while (list.length() > 20) list.remove(0)
    prefs(context).edit().putString(ERRORS, list.toString()).apply()
  }

  fun errors(context: Context): JSONArray =
    try {
      JSONArray(prefs(context).getString(ERRORS, "[]"))
    } catch (error: Exception) {
      JSONArray()
    }
}

/**
 * Time evaluation — a mirror of `rulesBlockingAt` in src/domain/blocker/rules.ts. Local wall-clock
 * values are rebuilt with `Calendar` every time, so time-zone and DST changes are honoured.
 */
object RuleClock {
  private fun isoWeekday(calendar: Calendar): Int {
    val day = calendar.get(Calendar.DAY_OF_WEEK) // 1 = Sunday
    return if (day == Calendar.SUNDAY) 7 else day - 1
  }

  private fun atMinute(day: Calendar, minute: Int): Long {
    val c = day.clone() as Calendar
    c.set(Calendar.HOUR_OF_DAY, minute / 60)
    c.set(Calendar.MINUTE, minute % 60)
    c.set(Calendar.SECOND, 0)
    c.set(Calendar.MILLISECOND, 0)
    return c.timeInMillis
  }

  /** Occurrence of a weekly rule that starts on `day`, as [start, end) instants. */
  fun occurrence(rule: Rule, day: Calendar): Pair<Long, Long>? {
    val start = rule.startMinute ?: return null
    val end = rule.endMinute ?: return null
    if (!rule.weekdays.contains(isoWeekday(day))) return null
    val startAt = atMinute(day, start)
    val endDay = day.clone() as Calendar
    if (end <= start) endDay.add(Calendar.DAY_OF_YEAR, 1)
    val endAt = atMinute(endDay, end)
    return if (endAt > startAt) Pair(startAt, endAt) else null
  }

  private fun dayOffset(now: Long, offset: Int): Calendar {
    val c = Calendar.getInstance()
    c.timeInMillis = now
    c.add(Calendar.DAY_OF_YEAR, offset)
    return c
  }

  /** End of the stretch during which `rule` blocks at `now`; null when it does not block. */
  fun blockingUntil(rule: Rule, now: Long, reachedLimits: Set<String>): Long? =
    when (rule.kind) {
      "window" -> {
        val s = rule.startAt
        val e = rule.endAt
        if (s != null && e != null && s <= now && now < e) e else null
      }
      "weekly" -> {
        val skip = rule.skipUntil
        if (skip != null && now < skip) {
          null
        } else {
          listOf(-1, 0).firstNotNullOfOrNull { offset ->
            occurrence(rule, dayOffset(now, offset))?.takeIf { it.first <= now && now < it.second }?.second
          }
        }
      }
      "dailyLimit" -> if (reachedLimits.contains(rule.id)) nextReset(now, rule.resetMinute ?: 0) else null
      else -> null
    }

  /** Earliest future instant at which some window or weekly rule starts blocking. */
  fun nextStart(rules: List<Rule>, now: Long): Long? {
    var best: Long? = null
    for (rule in rules) {
      val candidate: Long? = when (rule.kind) {
        "window" -> rule.startAt?.takeIf { it > now }
        "weekly" -> (0..8).firstNotNullOfOrNull { offset ->
          occurrence(rule, dayOffset(now, offset))?.first?.takeIf { it > now && (rule.skipUntil == null || it >= rule.skipUntil) }
        }
        else -> null
      }
      if (candidate != null && (best == null || candidate < best)) best = candidate
    }
    return best
  }

  fun limitWindowStart(now: Long, resetMinute: Int): Long {
    val today = atMinute(dayOffset(now, 0), resetMinute)
    return if (today <= now) today else atMinute(dayOffset(now, -1), resetMinute)
  }

  fun nextReset(now: Long, resetMinute: Int): Long {
    val today = atMinute(dayOffset(now, 0), resetMinute)
    return if (today > now) today else atMinute(dayOffset(now, 1), resetMinute)
  }
}
