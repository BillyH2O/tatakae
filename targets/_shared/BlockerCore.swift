// Shared by the app module and the Screen Time extensions.
// KEEP IN SYNC with modules/tatakae-blocking/ios/BlockerCore.swift (this copy is linked into every extension).

import DeviceActivity
import FamilyControls
import Foundation
import ManagedSettings

enum BlockerCore {
  /// Must match `com.apple.security.application-groups` in the app and every extension.
  static let appGroup = "group.com.billyh2o.tatakae.blocker"
  static let rulesKey = "tk.rules.v1"
  static let stringsKey = "tk.strings.v1"
  static let errorsKey = "tk.errors.v1"
  static let activityPrefix = "tk|"

  static var defaults: UserDefaults? { UserDefaults(suiteName: appGroup) }

  // MARK: Rules (same JSON shape as `NativeRule` in src/domain/blocker/types.ts)

  struct Rule: Codable, Equatable {
    let id: String
    let kind: String  // "window" | "weekly" | "dailyLimit"
    let selectionId: String
    let startAt: Double?
    let endAt: Double?
    let weekdays: [Int]?  // ISO, 1 = Monday
    let startMinute: Int?
    let endMinute: Int?
    let skipUntil: Double?
    let limitMin: Int?
    let resetMinute: Int?
    let warnAtPercent: Int?
  }

  static func loadRules() -> [Rule] {
    guard let data = defaults?.data(forKey: rulesKey) else { return [] }
    return (try? JSONDecoder().decode([Rule].self, from: data)) ?? []
  }

  static func saveRules(_ rules: [Rule]) {
    defaults?.set(try? JSONEncoder().encode(rules), forKey: rulesKey)
  }

  static func rule(_ id: String) -> Rule? { loadRules().first { $0.id == id } }

  static func strings() -> [String: String] {
    guard let data = defaults?.data(forKey: stringsKey),
      let value = try? JSONDecoder().decode([String: String].self, from: data)
    else { return [:] }
    return value
  }

  // MARK: Selections (opaque FamilyActivitySelection, keyed by the JS selection id)

  static func selectionKey(_ id: String) -> String { "tk.selection.\(id)" }

  static func loadSelection(_ id: String) -> FamilyActivitySelection? {
    guard let data = defaults?.data(forKey: selectionKey(id)) else { return nil }
    return try? JSONDecoder().decode(FamilyActivitySelection.self, from: data)
  }

  static func saveSelection(_ selection: FamilyActivitySelection, id: String) {
    defaults?.set(try? JSONEncoder().encode(selection), forKey: selectionKey(id))
  }

  static func removeSelection(_ id: String) {
    defaults?.removeObject(forKey: selectionKey(id))
    defaults?.removeObject(forKey: pickedKey(id))
  }

  // Everything chosen in the picker, switched-off items included. `loadSelection` holds only the
  // items switched on: that is what every rule shields.
  static func pickedKey(_ id: String) -> String { "tk.picked.\(id)" }

  static func loadPicked(_ id: String) -> FamilyActivitySelection? {
    guard let data = defaults?.data(forKey: pickedKey(id)) else { return loadSelection(id) }
    return try? JSONDecoder().decode(FamilyActivitySelection.self, from: data)
  }

  static func savePicked(_ selection: FamilyActivitySelection, id: String) {
    defaults?.set(try? JSONEncoder().encode(selection), forKey: pickedKey(id))
  }

  // MARK: One named ManagedSettingsStore per rule: the OS enforces the union of all stores, so
  // clearing one rule never lifts a restriction another rule still requires.

  /// A store shields at most 50 apps and 50 web domains (`ManagedSettings` limit; extra tokens are
  /// silently ignored). Larger selections are split across "chunk" stores of the same rule.
  static let tokensPerStore = 50
  static let maxChunks = 10

  static func store(for ruleId: String, chunk: Int = 0) -> ManagedSettingsStore {
    let name = chunk == 0 ? "tk.\(ruleId)" : "tk.\(ruleId).\(chunk)"
    return ManagedSettingsStore(named: ManagedSettingsStore.Name(name))
  }

  private static func chunked<T>(_ tokens: Set<T>) -> [Set<T>] {
    let list = Array(tokens)
    return stride(from: 0, to: list.count, by: tokensPerStore).map {
      Set(list[$0..<min($0 + tokensPerStore, list.count)])
    }
  }

  static func shield(ruleId: String) -> Bool {
    guard let rule = rule(ruleId), let selection = loadSelection(rule.selectionId) else { return false }
    let apps = chunked(selection.applicationTokens)
    let domains = chunked(selection.webDomainTokens)
    let categories = selection.categoryTokens
    for chunk in 0..<maxChunks {
      let store = store(for: ruleId, chunk: chunk)
      let chunkApps = chunk < apps.count ? apps[chunk] : nil
      let chunkDomains = chunk < domains.count ? domains[chunk] : nil
      store.shield.applications = chunkApps
      store.shield.webDomains = chunkDomains
      // Categories live in the first store. A selected category must also cover its websites
      // (e.g. "Social" blocks Instagram in Safari), which `applicationCategories` alone does not.
      let withCategories = chunk == 0 && !categories.isEmpty
      store.shield.applicationCategories = withCategories ? .specific(categories) : nil
      store.shield.webDomainCategories = withCategories ? .specific(categories) : nil
    }
    if apps.count > maxChunks || domains.count > maxChunks {
      appendError(ruleId, "selection too large: only \(maxChunks * tokensPerStore) apps/sites shielded")
    }
    return isShielded(ruleId: ruleId)
  }

  static func clear(ruleId: String) {
    for chunk in 0..<maxChunks { store(for: ruleId, chunk: chunk).clearAllSettings() }
  }

  /// Read back from the OS store: the only source for "enforced".
  static func isShielded(ruleId: String) -> Bool {
    let shield = store(for: ruleId).shield
    return shield.applications != nil || shield.applicationCategories != nil || shield.webDomains != nil
  }

  // MARK: DeviceActivity names: "tk|<ruleId>|<suffix>"

  static func activityName(_ ruleId: String, _ suffix: String) -> DeviceActivityName {
    DeviceActivityName("\(activityPrefix)\(ruleId)|\(suffix)")
  }

  static func ruleId(of activity: DeviceActivityName) -> String? {
    let raw = activity.rawValue
    guard raw.hasPrefix(activityPrefix) else { return nil }
    let body = raw.dropFirst(activityPrefix.count)
    guard let separator = body.lastIndex(of: "|") else { return nil }
    return String(body[..<separator])
  }

  // MARK: Time evaluation (mirror of src/domain/blocker/rules.ts `rulesBlockingAt`)

  static func occurrence(of rule: Rule, startingOn day: Date, calendar: Calendar) -> DateInterval? {
    guard let weekdays = rule.weekdays, let startMinute = rule.startMinute, let endMinute = rule.endMinute
    else { return nil }
    let appleWeekday = calendar.component(.weekday, from: day)  // 1 = Sunday
    let iso = appleWeekday == 1 ? 7 : appleWeekday - 1
    guard weekdays.contains(iso) else { return nil }
    let dayStart = calendar.startOfDay(for: day)
    guard
      let start = calendar.date(
        bySettingHour: startMinute / 60, minute: startMinute % 60, second: 0, of: dayStart)
    else { return nil }
    let endDay = endMinute <= startMinute ? calendar.date(byAdding: .day, value: 1, to: dayStart) : dayStart
    guard let endBase = endDay,
      let end = calendar.date(bySettingHour: endMinute / 60, minute: endMinute % 60, second: 0, of: endBase),
      end > start
    else { return nil }
    return DateInterval(start: start, end: end)
  }

  /// End of the window that makes this rule block at `now`, or nil when it does not block.
  static func blockingUntil(_ rule: Rule, now: Date) -> Date? {
    let calendar = Calendar.current
    switch rule.kind {
    case "window":
      guard let startAt = rule.startAt, let endAt = rule.endAt else { return nil }
      let start = Date(timeIntervalSince1970: startAt / 1000)
      let end = Date(timeIntervalSince1970: endAt / 1000)
      return start <= now && now < end ? end : nil
    case "weekly":
      if let skip = rule.skipUntil, now.timeIntervalSince1970 * 1000 < skip { return nil }
      for offset in [-1, 0] {
        guard let day = calendar.date(byAdding: .day, value: offset, to: now),
          let window = occurrence(of: rule, startingOn: day, calendar: calendar)
        else { continue }
        if window.start <= now && now < window.end { return window.end }
      }
      return nil
    default:
      return nil
    }
  }

  static func nextReset(after now: Date, resetMinute: Int) -> Date {
    let calendar = Calendar.current
    let todayReset =
      calendar.date(
        bySettingHour: resetMinute / 60, minute: resetMinute % 60, second: 0, of: calendar.startOfDay(for: now))
      ?? now
    if todayReset > now { return todayReset }
    return calendar.date(byAdding: .day, value: 1, to: todayReset) ?? now
  }

  static func appendError(_ ruleId: String?, _ message: String) {
    var list = (defaults?.array(forKey: errorsKey) as? [[String: String]]) ?? []
    list.append(["ruleId": ruleId ?? "", "message": message])
    defaults?.set(Array(list.suffix(20)), forKey: errorsKey)
  }
}
