import DeviceActivity
import ExpoModulesCore
import FamilyControls
import Foundation
import ManagedSettings
import SwiftUI

/// iOS implementation of the App Blocker contract (see modules/tatakae-blocking/index.ts).
///
/// Enforcement: one named `ManagedSettingsStore` per rule (shields are applied immediately by the
/// app), plus `DeviceActivityCenter` monitors so the DeviceActivityMonitor extension applies and
/// lifts shields at the right instants while the app is closed. Everything requires the Family
/// Controls entitlement, an approved `.individual` authorization, and a real device.
public class TatakaeBlockingModule: Module {
  private let minimumMonitorInterval: TimeInterval = 15 * 60
  /// Longest timed block (24 h, `PRODUCT.blocker.maxDurationMin`) plus margin; longer windows are open-ended seals.
  private let maximumMonitorInterval: TimeInterval = 2 * 24 * 3600

  public func definition() -> ModuleDefinition {
    Name("TatakaeBlocking")

    AsyncFunction("getCapabilitiesAsync") { () -> String in
      // The pod targets iOS 16.4 (Screen Time individual authorization needs 16+). A missing App
      // Group means the build was not provisioned with the capability.
      let reason: String? = BlockerCore.defaults == nil ? "entitlementMissing" : nil
      return Self.json([
        "platform": "ios",
        "available": reason == nil,
        // Never put a Swift Optional in a JSON object: JSONSerialization raises on it.
        "unavailableReason": reason.map { $0 as Any } ?? NSNull(),
        "canListApps": false,
        "usesSystemPicker": true,
        "supportsSchedules": true,
        "supportsUsageLimits": true,
        "canReadUsage": false,
      ])
    }

    AsyncFunction("getAuthorizationAsync") { () -> String in
      Self.authorizationJson()
    }

    AsyncFunction("requestAuthorizationAsync") { (permission: String) async -> String in
      if permission == "screenTime" {
        do {
          try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
        } catch {
          BlockerCore.appendError(nil, "authorization: \(error.localizedDescription)")
        }
      }
      return Self.authorizationJson()
    }

    AsyncFunction("listAppsAsync") { () -> String in
      "[]"  // iOS never exposes the list of installed apps.
    }

    AsyncFunction("pickAppsAsync") { (selectionId: String, promise: Promise) in
      guard let presenter = self.appContext?.utilities?.currentViewController() else {
        promise.reject("E_NO_VIEW", "No view controller to present the app picker")
        return
      }
      // The picker edits the whole list; items the user switched off stay off if still chosen.
      let oldPicked = BlockerCore.loadPicked(selectionId) ?? FamilyActivitySelection()
      let oldActive = BlockerCore.loadSelection(selectionId) ?? FamilyActivitySelection()
      let host = PickerHost(initial: oldPicked) { result in
        presenter.dismiss(animated: true)
        guard let picked = result else {
          promise.resolve(nil)
          return
        }
        var active = picked
        active.applicationTokens.subtract(oldPicked.applicationTokens.subtracting(oldActive.applicationTokens))
        active.categoryTokens.subtract(oldPicked.categoryTokens.subtracting(oldActive.categoryTokens))
        active.webDomainTokens.subtract(oldPicked.webDomainTokens.subtracting(oldActive.webDomainTokens))
        BlockerCore.savePicked(picked, id: selectionId)
        BlockerCore.saveSelection(active, id: selectionId)
        promise.resolve(
          Self.json([
            "appCount": active.applicationTokens.count,
            "categoryCount": active.categoryTokens.count,
            "domainCount": active.webDomainTokens.count,
          ]))
      }
      presenter.present(UIHostingController(rootView: host), animated: true)
    }.runOnQueue(.main)

    AsyncFunction("forgetSelectionAsync") { (selectionId: String) in
      BlockerCore.removeSelection(selectionId)
    }

    AsyncFunction("setRulesAsync") { (rulesJson: String, stringsJson: String) -> String in
      self.applyRules(rulesJson: rulesJson, stringsJson: stringsJson)
    }

    AsyncFunction("getStateAsync") { () -> String in
      Self.currentStateJson()
    }

    // Read by JS before mounting the view: a binary built before the view existed lacks it, and
    // mounting an unregistered view crashes ("UnimplementedView").
    Constant("hasSelectionView") { true }

    View(TatakaeSelectionView.self) {
      Events("onSelectionChange", "onContentHeight")
      Prop("selectionId") { (view: TatakaeSelectionView, id: String) in view.setSelectionId(id) }
      Prop("mode") { (view: TatakaeSelectionView, mode: String) in view.setMode(mode) }
      Prop("textColor") { (view: TatakaeSelectionView, hex: String) in view.setTextColor(hex) }
      Prop("mutedColor") { (view: TatakaeSelectionView, hex: String) in view.setMutedColor(hex) }
      Prop("accentColor") { (view: TatakaeSelectionView, hex: String) in view.setAccentColor(hex) }
      Prop("separatorColor") { (view: TatakaeSelectionView, color: String) in view.setSeparatorColor(color) }
      Prop("revision") { (view: TatakaeSelectionView, revision: Int) in view.setRevision(revision) }
      Prop("align") { (view: TatakaeSelectionView, align: String) in view.setAlign(align) }
      Prop("labels") { (view: TatakaeSelectionView, labels: [String: String]) in view.setLabels(labels) }
    }

    AsyncFunction("getUsageAsync") { (_: String, _: Double, _: Double) -> String in
      // Screen Time usage can only be displayed inside a DeviceActivityReport extension; it is
      // never handed to the app. The JS side shows that limitation instead of numbers.
      "{}"
    }

    AsyncFunction("getDailyUsageAsync") { (_: String) -> String in
      // Same reason: iOS screen time is drawn by the report view below, never read by the app.
      "{\"days\":[],\"apps\":{}}"
    }

    // Read by JS before mounting the report view (older binaries do not register it).
    Constant("hasScreenTimeReport") { true }

    View(TatakaeScreenTimeView.self) {
      Prop("fromMs") { (view: TatakaeScreenTimeView, ms: Double) in view.setFrom(ms) }
      Prop("toMs") { (view: TatakaeScreenTimeView, ms: Double) in view.setTo(ms) }
      Prop("reportStyle") { (view: TatakaeScreenTimeView, style: [String: String]) in view.setStyle(style) }
    }
  }

  // MARK: Rules

  private func applyRules(rulesJson: String, stringsJson: String) -> String {
    guard let data = rulesJson.data(using: .utf8),
      let rules = try? JSONDecoder().decode([BlockerCore.Rule].self, from: data)
    else {
      BlockerCore.appendError(nil, "invalid rules payload")
      return Self.currentStateJson()
    }
    BlockerCore.defaults?.set(stringsJson.data(using: .utf8), forKey: BlockerCore.stringsKey)
    BlockerCore.defaults?.removeObject(forKey: BlockerCore.errorsKey)

    let previous = BlockerCore.loadRules()
    BlockerCore.saveRules(rules)
    let center = DeviceActivityCenter()
    let wanted = Set(rules.map(\.id))

    // 1. Release only what this app owned and no longer wants.
    let stale = Set(previous.map(\.id)).subtracting(wanted)
    let staleActivities = center.activities.filter { activity in
      guard let id = BlockerCore.ruleId(of: activity) else { return false }
      return !wanted.contains(id)
    }
    if !staleActivities.isEmpty { center.stopMonitoring(staleActivities) }
    for id in stale { BlockerCore.clear(ruleId: id) }

    guard AuthorizationCenter.shared.authorizationStatus == .approved else {
      for rule in rules { BlockerCore.clear(ruleId: rule.id) }
      BlockerCore.appendError(nil, "authorization: not approved")
      return Self.currentStateJson()
    }

    // 2. (Re)arm every wanted rule. Changed rules are re-monitored from scratch.
    let now = Date()
    for rule in rules {
      let changed = previous.first { $0.id == rule.id } != rule
      if changed {
        let own = center.activities.filter { BlockerCore.ruleId(of: $0) == rule.id }
        if !own.isEmpty { center.stopMonitoring(own) }
      }
      guard BlockerCore.loadSelection(rule.selectionId) != nil else {
        BlockerCore.appendError(rule.id, "selection missing")
        BlockerCore.clear(ruleId: rule.id)
        continue
      }
      switch rule.kind {
      case "window": armWindow(rule, center: center, now: now, remonitor: changed)
      case "weekly": armWeekly(rule, center: center, now: now, remonitor: changed)
      case "dailyLimit": armLimit(rule, center: center, remonitor: changed)
      default: BlockerCore.appendError(rule.id, "unknown rule kind")
      }
    }
    return Self.currentStateJson()
  }

  private func armWindow(_ rule: BlockerCore.Rule, center: DeviceActivityCenter, now: Date, remonitor: Bool) {
    guard let endAt = rule.endAt else { return }
    let end = Date(timeIntervalSince1970: endAt / 1000)
    guard end > now else {
      BlockerCore.clear(ruleId: rule.id)
      return
    }
    if BlockerCore.blockingUntil(rule, now: now) != nil {
      if !BlockerCore.shield(ruleId: rule.id) { BlockerCore.appendError(rule.id, "shield not applied") }
    }
    guard remonitor || !center.activities.contains(BlockerCore.activityName(rule.id, "w")) else { return }
    // A seal locked "until opened" has only a far safety end: DeviceActivity cannot monitor such a
    // long interval, and nothing has to lift it on time. The app lifts it when the seal is opened.
    guard end.timeIntervalSince(now) <= maximumMonitorInterval else { return }
    // DeviceActivity refuses intervals under 15 minutes: start the monitored interval in the past so
    // that its end (the instant the extension lifts the shield) is still exactly `end`.
    let start = min(now, end.addingTimeInterval(-minimumMonitorInterval))
    let calendar = Calendar.current
    let parts: Set<Calendar.Component> = [.year, .month, .day, .hour, .minute, .second]
    let schedule = DeviceActivitySchedule(
      intervalStart: calendar.dateComponents(parts, from: start),
      intervalEnd: calendar.dateComponents(parts, from: end),
      repeats: false)
    do {
      try center.startMonitoring(BlockerCore.activityName(rule.id, "w"), during: schedule)
    } catch {
      BlockerCore.appendError(rule.id, "monitor: \(error.localizedDescription)")
    }
  }

  private func armWeekly(_ rule: BlockerCore.Rule, center: DeviceActivityCenter, now: Date, remonitor: Bool) {
    guard let weekdays = rule.weekdays, let startMinute = rule.startMinute, let endMinute = rule.endMinute
    else { return }
    // Current occurrence: apply now (monitoring started mid-interval may not call intervalDidStart).
    if BlockerCore.blockingUntil(rule, now: now) != nil {
      if !BlockerCore.shield(ruleId: rule.id) { BlockerCore.appendError(rule.id, "shield not applied") }
    } else {
      BlockerCore.clear(ruleId: rule.id)  // skipped occurrence, or outside any occurrence
    }
    let crosses = endMinute <= startMinute
    for iso in weekdays {
      let name = BlockerCore.activityName(rule.id, "d\(iso)")
      if !remonitor && center.activities.contains(name) { continue }
      let startWeekday = iso % 7 + 1  // ISO → Calendar (1 = Sunday)
      let endWeekday = crosses ? startWeekday % 7 + 1 : startWeekday
      let schedule = DeviceActivitySchedule(
        intervalStart: DateComponents(hour: startMinute / 60, minute: startMinute % 60, weekday: startWeekday),
        intervalEnd: DateComponents(hour: endMinute / 60, minute: endMinute % 60, weekday: endWeekday),
        repeats: true)
      do {
        try center.startMonitoring(name, during: schedule)
      } catch {
        BlockerCore.appendError(rule.id, "monitor d\(iso): \(error.localizedDescription)")
      }
    }
  }

  private func armLimit(_ rule: BlockerCore.Rule, center: DeviceActivityCenter, remonitor: Bool) {
    guard let limitMin = rule.limitMin, let resetMinute = rule.resetMinute,
      let selection = BlockerCore.loadSelection(rule.selectionId)
    else { return }
    let name = BlockerCore.activityName(rule.id, "limit")
    if !remonitor && center.activities.contains(name) { return }
    let endMinute = (resetMinute + 24 * 60 - 1) % (24 * 60)  // one daily interval, reset to reset
    let schedule = DeviceActivitySchedule(
      intervalStart: DateComponents(hour: resetMinute / 60, minute: resetMinute % 60),
      intervalEnd: DateComponents(hour: endMinute / 60, minute: endMinute % 60, second: 59),
      repeats: true)
    let warnMinutes = max(1, limitMin * (rule.warnAtPercent ?? 80) / 100)
    let events: [DeviceActivityEvent.Name: DeviceActivityEvent] = [
      DeviceActivityEvent.Name("warn"): DeviceActivityEvent(
        applications: selection.applicationTokens, categories: selection.categoryTokens,
        webDomains: selection.webDomainTokens, threshold: DateComponents(minute: warnMinutes)),
      DeviceActivityEvent.Name("reach"): DeviceActivityEvent(
        applications: selection.applicationTokens, categories: selection.categoryTokens,
        webDomains: selection.webDomainTokens, threshold: DateComponents(minute: limitMin)),
    ]
    do {
      try center.startMonitoring(name, during: schedule, events: events)
    } catch {
      BlockerCore.appendError(rule.id, "monitor limit: \(error.localizedDescription)")
    }
  }

  // MARK: State

  private static func currentStateJson() -> String {
    let rules = BlockerCore.loadRules()
    let approved = AuthorizationCenter.shared.authorizationStatus == .approved
    let enforced = approved ? rules.filter { BlockerCore.isShielded(ruleId: $0.id) }.map(\.id) : []
    let monitored = Set(DeviceActivityCenter().activities.compactMap { BlockerCore.ruleId(of: $0) })
    let armed = approved ? rules.filter { monitored.contains($0.id) }.map(\.id) : []
    return stateJson(enforced: enforced, armed: armed)
  }

  private static func stateJson(enforced: [String], armed: [String]) -> String {
    let stored = (BlockerCore.defaults?.array(forKey: BlockerCore.errorsKey) as? [[String: String]]) ?? []
    let errors: [[String: Any]] = stored.map { entry in
      let id = entry["ruleId"] ?? ""
      let ruleId: Any = id.isEmpty ? NSNull() : id
      return ["ruleId": ruleId, "message": entry["message"] ?? ""]
    }
    return json([
      "enforcedRuleIds": enforced,
      "armedRuleIds": armed,
      "errors": errors,
      "checkedAt": Date().timeIntervalSince1970 * 1000,
    ])
  }

  private static func authorizationJson() -> String {
    let missing = AuthorizationCenter.shared.authorizationStatus == .approved ? [String]() : ["screenTime"]
    return json(["missing": missing, "degraded": [String]()])
  }

  private static func json(_ value: [String: Any]) -> String {
    guard let data = try? JSONSerialization.data(withJSONObject: value),
      let text = String(data: data, encoding: .utf8)
    else { return "{}" }
    return text
  }
}

/// System app picker (opaque tokens: the app never learns which apps were chosen).
private struct PickerHost: View {
  @State private var selection: FamilyActivitySelection
  let onDone: (FamilyActivitySelection?) -> Void

  init(initial: FamilyActivitySelection, onDone: @escaping (FamilyActivitySelection?) -> Void) {
    _selection = State(initialValue: initial)
    self.onDone = onDone
  }

  var body: some View {
    NavigationView {
      FamilyActivityPicker(selection: $selection)
        .toolbar {
          ToolbarItem(placement: .cancellationAction) { Button("Cancel") { onDone(nil) } }
          ToolbarItem(placement: .confirmationAction) { Button("Done") { onDone(selection) } }
        }
    }
  }
}
