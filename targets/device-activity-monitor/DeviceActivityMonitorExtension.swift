import DeviceActivity
import FamilyControls
import Foundation
import ManagedSettings
import UserNotifications

/// Runs in its own process, woken by the system at schedule boundaries and usage thresholds, so
/// shields go on and off while Tatakae is closed. It only touches the store of the rule named by
/// the activity: other rules' restrictions are never lifted here.
class DeviceActivityMonitorExtension: DeviceActivityMonitor {
  override func intervalDidStart(for activity: DeviceActivityName) {
    super.intervalDidStart(for: activity)
    guard let ruleId = BlockerCore.ruleId(of: activity), let rule = BlockerCore.rule(ruleId) else { return }
    switch rule.kind {
    case "window", "weekly":
      // Re-check: the occurrence may have been skipped ("stop this occurrence") or already ended.
      if BlockerCore.blockingUntil(rule, now: Date()) != nil {
        _ = BlockerCore.shield(ruleId: ruleId)
      }
    case "dailyLimit":
      BlockerCore.clear(ruleId: ruleId)  // a new allowance window starts unrestricted
    default:
      break
    }
  }

  override func intervalDidEnd(for activity: DeviceActivityName) {
    super.intervalDidEnd(for: activity)
    guard let ruleId = BlockerCore.ruleId(of: activity) else { return }
    guard let rule = BlockerCore.rule(ruleId) else {
      BlockerCore.clear(ruleId: ruleId)  // rule removed since: release what it owned
      return
    }
    // A weekly rule may already be inside its next occurrence (back-to-back days): keep it then.
    if rule.kind == "weekly", BlockerCore.blockingUntil(rule, now: Date().addingTimeInterval(1)) != nil { return }
    BlockerCore.clear(ruleId: ruleId)
  }

  override func eventDidReachThreshold(_ event: DeviceActivityEvent.Name, activity: DeviceActivityName) {
    super.eventDidReachThreshold(event, activity: activity)
    guard let ruleId = BlockerCore.ruleId(of: activity), BlockerCore.rule(ruleId) != nil else { return }
    let strings = BlockerCore.strings()
    if event.rawValue == "reach" {
      _ = BlockerCore.shield(ruleId: ruleId)
      notify(strings["limitReachedTitle"], strings["limitReachedBody"], strings, id: "\(ruleId)-reach")
    } else if event.rawValue == "warn" {
      notify(strings["limitWarningTitle"], strings["limitWarningBody"], strings, id: "\(ruleId)-warn")
    }
  }

  private func notify(_ title: String?, _ body: String?, _ strings: [String: String], id: String) {
    guard strings["notifyLimits"] != "0", let title, !title.isEmpty else { return }
    let content = UNMutableNotificationContent()
    content.title = title
    content.body = body ?? ""
    let request = UNNotificationRequest(identifier: "tk-\(id)", content: content, trigger: nil)
    UNUserNotificationCenter.current().add(request)
  }
}
