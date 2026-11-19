import FamilyControls
import Foundation
import ManagedSettings
import ManagedSettingsUI
import UIKit

/// Content of the system shield shown over a restricted app. Apple only allows an icon, title,
/// subtitle and up to two buttons; the remaining time is a snapshot taken when the shield appears
/// (the system does not refresh it live).
class ShieldConfigurationExtension: ShieldConfigurationDataSource {
  override func configuration(shielding application: Application) -> ShieldConfiguration {
    let token = application.token
    return make(until: blockedUntil { selection in token.map { selection.applicationTokens.contains($0) } ?? false })
  }

  override func configuration(shielding application: Application, in category: ActivityCategory)
    -> ShieldConfiguration
  {
    let token = category.token
    return make(until: blockedUntil { selection in token.map { selection.categoryTokens.contains($0) } ?? false })
  }

  override func configuration(shielding webDomain: WebDomain) -> ShieldConfiguration {
    let token = webDomain.token
    return make(until: blockedUntil { selection in token.map { selection.webDomainTokens.contains($0) } ?? false })
  }

  override func configuration(shielding webDomain: WebDomain, in category: ActivityCategory) -> ShieldConfiguration {
    let token = category.token
    return make(until: blockedUntil { selection in token.map { selection.categoryTokens.contains($0) } ?? false })
  }

  /// Latest end among the shielded rules whose selection covers this item.
  private func blockedUntil(_ covers: (FamilyActivitySelection) -> Bool) -> Date? {
    let now = Date()
    var latest: Date? = nil
    for rule in BlockerCore.loadRules() where BlockerCore.isShielded(ruleId: rule.id) {
      guard let selection = BlockerCore.loadSelection(rule.selectionId), covers(selection) else { continue }
      let end: Date?
      if rule.kind == "dailyLimit" {
        end = BlockerCore.nextReset(after: now, resetMinute: rule.resetMinute ?? 0)
      } else {
        end = BlockerCore.blockingUntil(rule, now: now)
      }
      if let end, end > (latest ?? .distantPast) { latest = end }
    }
    return latest
  }

  /// `#RRGGBB` from the active theme (sent by JS with the texts); falls back to the default palette.
  private static func color(_ strings: [String: String], _ key: String, _ fallback: UInt32) -> UIColor {
    var value = fallback
    if let hex = strings[key], hex.hasPrefix("#"), hex.count == 7, let parsed = UInt32(hex.dropFirst(), radix: 16) {
      value = parsed
    }
    return UIColor(
      red: CGFloat((value >> 16) & 0xFF) / 255, green: CGFloat((value >> 8) & 0xFF) / 255,
      blue: CGFloat(value & 0xFF) / 255, alpha: 1)
  }

  /// Medallion drawn at runtime: theme-coloured halo, a gold double ring with
  /// rune ticks around a dark disc, and the game's crystal in the middle. The system only accepts a
  /// single icon for the shield, so the whole "seal" lives in this one image.
  private func medallion(night: UIColor, accent: UIColor, bright: UIColor, trim: UIColor) -> UIImage? {
    let side: CGFloat = 512
    let format = UIGraphicsImageRendererFormat.default()
    format.scale = 1
    format.opaque = false
    let renderer = UIGraphicsImageRenderer(size: CGSize(width: side, height: side), format: format)
    return renderer.image { context in
      let cg = context.cgContext
      let c = CGPoint(x: side / 2, y: side / 2)

      // Soft halo behind the seal.
      let halo = [accent.withAlphaComponent(0.55).cgColor, accent.withAlphaComponent(0).cgColor] as CFArray
      if let gradient = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: halo, locations: [0, 1]) {
        cg.drawRadialGradient(
          gradient, startCenter: c, startRadius: 40, endCenter: c, endRadius: side / 2, options: [])
      }

      // Dark disc with a faint inner glow.
      let disc = CGRect(x: c.x - 168, y: c.y - 168, width: 336, height: 336)
      cg.setFillColor(night.withAlphaComponent(0.94).cgColor)
      cg.fillEllipse(in: disc)
      let glow = [accent.withAlphaComponent(0.35).cgColor, accent.withAlphaComponent(0).cgColor] as CFArray
      if let gradient = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: glow, locations: [0, 1]) {
        cg.saveGState()
        cg.addEllipse(in: disc)
        cg.clip()
        cg.drawRadialGradient(gradient, startCenter: c, startRadius: 0, endCenter: c, endRadius: 168, options: [])
        cg.restoreGState()
      }

      // Double ring: gold outside, accent inside.
      cg.setStrokeColor(trim.cgColor)
      cg.setLineWidth(6)
      cg.strokeEllipse(in: disc)
      cg.setStrokeColor(bright.withAlphaComponent(0.7).cgColor)
      cg.setLineWidth(2)
      cg.strokeEllipse(in: disc.insetBy(dx: 16, dy: 16))

      // Rune ticks around the seal (longer at the four cardinal points).
      cg.setStrokeColor(trim.withAlphaComponent(0.9).cgColor)
      cg.setLineCap(.round)
      for i in 0..<48 {
        let angle = CGFloat(i) * (.pi * 2 / 48)
        let major = i % 12 == 0
        let inner: CGFloat = 182
        let outer: CGFloat = major ? 214 : 198
        cg.setLineWidth(major ? 6 : 3)
        cg.move(to: CGPoint(x: c.x + cos(angle) * inner, y: c.y + sin(angle) * inner))
        cg.addLine(to: CGPoint(x: c.x + cos(angle) * outer, y: c.y + sin(angle) * outer))
        cg.strokePath()
      }

      // The crystal, centred.
      let crystalSide: CGFloat = 240
      let crystalRect = CGRect(x: c.x - crystalSide / 2, y: c.y - crystalSide / 2, width: crystalSide, height: crystalSide)
      if let crystal = UIImage(named: "ShieldCrystal") {
        crystal.draw(in: crystalRect)
      } else if let lock = UIImage(systemName: "lock.fill")?.withTintColor(bright, renderingMode: .alwaysOriginal) {
        lock.draw(in: crystalRect.insetBy(dx: 60, dy: 50))
      }
    }
  }

  private func make(until: Date?) -> ShieldConfiguration {
    let strings = BlockerCore.strings()
    // The active theme's night, text and accents: the shield reads as part of the game, not a system alert.
    let night = Self.color(strings, "shieldBg", 0x061722)
    let text = Self.color(strings, "shieldText", 0xF5F1E8)
    let muted = Self.color(strings, "shieldMuted", 0xB7C4CF)
    let accent = Self.color(strings, "shieldAccent", 0x31B7EF)
    let bright = Self.color(strings, "shieldAccentBright", 0x7FD6FF)
    let trim = Self.color(strings, "shieldTrim", 0xD9B35C)

    var lines = [strings["shieldBody"] ?? "Hold the line, hero. Your trial is not over."]
    // The shield is a snapshot (never refreshed), so it states when the seal lifts, not a countdown.
    if let until {
      let time = DateFormatter.localizedString(from: until, dateStyle: .none, timeStyle: .short)
      lines.append((strings["shieldRemaining"] ?? "The seal lifts at {time}.").replacingOccurrences(of: "{time}", with: time))
    }
    if let footer = strings["shieldFooter"], !footer.isEmpty { lines.append(footer) }

    return ShieldConfiguration(
      // Dark blur so the blocked app fades into the night instead of a flat system sheet.
      backgroundBlurStyle: .systemUltraThinMaterialDark,
      backgroundColor: night.withAlphaComponent(0.9),
      icon: medallion(night: night, accent: accent, bright: bright, trim: trim)
        ?? UIImage(named: "ShieldCrystal") ?? UIImage(systemName: "lock.fill"),
      title: ShieldConfiguration.Label(
        text: (strings["shieldTitle"] ?? "The gate is sealed").uppercased(), color: trim),
      subtitle: ShieldConfiguration.Label(text: lines.joined(separator: "\n\n"), color: muted),
      primaryButtonLabel: ShieldConfiguration.Label(text: strings["shieldReturn"] ?? "Back to my quest", color: night),
      primaryButtonBackgroundColor: bright,
      secondaryButtonLabel: nil)
  }
}
