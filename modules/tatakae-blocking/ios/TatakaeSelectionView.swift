import ExpoModulesCore
import FamilyControls
import ManagedSettings
import SwiftUI
import UIKit

/// Shows a selection with the real app / category / website names and icons. Only the system can
/// render opaque Screen Time tokens (`Label(token)`), and it does so inside this process without
/// handing the names to Tatakae.
///
/// - `mode = "list"`: rows drawn like the app's settings rows (`ListRow` / `ListToggleRow` in
///   src/ui/components/ListRow.tsx): each category under its own name, then apps, then websites,
///   under plain headings, each with the app's switch. A category's switch seals or frees every app
///   in it (iOS never lists them to the app). A switched-off item stays in the list
///   (`tk.picked.<id>`) but leaves the shielded selection (`tk.selection.<id>`).
/// - `mode = "preview"`: the icons of the sealed items, as many as fit, then "+N".
final class TatakaeSelectionView: ExpoView {
  let onSelectionChange = EventDispatcher()
  let onContentHeight = EventDispatcher()
  private let model = SelectionModel()
  private var host: UIHostingController<SelectionContent>?

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    model.onToggle = { [weak self] in self?.emitCounts() }
    model.onHeight = { [weak self] height in self?.onContentHeight(["height": height]) }
    let controller = UIHostingController(rootView: SelectionContent(model: model))
    controller.view.backgroundColor = .clear
    // The view sits inside a React Native scroll view: no safe-area insets may shift its content.
    controller.safeAreaRegions = []
    addSubview(controller.view)
    host = controller
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    host?.view.frame = bounds
    if model.width != bounds.width { model.width = bounds.width }
  }

  func setSelectionId(_ id: String) {
    model.selectionId = id
    model.reload()
  }

  func setMode(_ mode: String) {
    model.mode = mode
    model.reload()
  }
  func setTextColor(_ hex: String) { model.text = Color(hex: hex) ?? model.text }
  func setMutedColor(_ hex: String) { model.muted = Color(hex: hex) ?? model.muted }
  func setAccentColor(_ hex: String) { model.accent = Color(hex: hex) ?? model.accent }
  func setSeparatorColor(_ hex: String) { model.separator = Color(hex: hex) ?? model.separator }
  func setAlign(_ align: String) { model.leading = align == "leading" }
  func setLabels(_ labels: [String: String]) { model.labels = labels }
  /// Bumped by JS after the picker closes so the rows are read again.
  func setRevision(_: Int) { model.reload() }

  private func emitCounts() {
    let active = model.active
    onSelectionChange([
      "appCount": active.applicationTokens.count,
      "categoryCount": active.categoryTokens.count,
      "domainCount": active.webDomainTokens.count,
    ])
  }
}

final class SelectionModel: ObservableObject {
  @Published var picked = FamilyActivitySelection()
  @Published var active = FamilyActivitySelection()
  @Published var mode = "list"
  @Published var text = Color.white
  @Published var muted = Color.gray
  @Published var accent = Color.blue
  @Published var separator = Color.gray.opacity(0.3)
  @Published var leading = false
  /// Width given by React Native. Every row is laid out from it, so nothing can overflow the edge.
  @Published var width: CGFloat = 0
  /// Group headings ("categories", "apps", "websites"), the line under a category ("categoryHint")
  /// and VoiceOver words ("sealed", "released").
  @Published var labels: [String: String] = [:]
  var selectionId = ""
  var onToggle: (() -> Void)?
  var onHeight: ((Double) -> Void)?

  // Same metrics as `ListRow` (minHeight 52, padding and gap space.md = 12, switch 40 x 24).
  static let rowHeight = 52.0
  /// A category row carries a second line ("Every app in this category").
  static let categoryRowHeight = 60.0
  /// Plain heading above each kind: a caption, never a control.
  static let headingHeight = 34.0
  static let previewHeight = 32.0
  static let inset: CGFloat = 12
  static let gap: CGFloat = 12
  static let iconColumn: CGFloat = 26
  static let switchWidth: CGFloat = 40

  func reload() {
    guard !selectionId.isEmpty else { return }
    picked = BlockerCore.loadPicked(selectionId) ?? FamilyActivitySelection()
    active = BlockerCore.loadSelection(selectionId) ?? FamilyActivitySelection()
    onHeight?(contentHeight)
  }

  private var contentHeight: Double {
    if mode == "preview" {
      let sealed = active.categoryTokens.count + active.applicationTokens.count + active.webDomainTokens.count
      return sealed == 0 ? 0 : Self.previewHeight
    }
    let groups: [(count: Int, row: Double)] = [
      (picked.categoryTokens.count, Self.categoryRowHeight),
      (picked.applicationTokens.count, Self.rowHeight),
      (picked.webDomainTokens.count, Self.rowHeight),
    ]
    return groups.reduce(0.0) { total, group in
      group.count == 0 ? total : total + Self.headingHeight + Double(group.count) * group.row
    }
  }

  func isOn<T: Hashable>(_ token: T, in keyPath: KeyPath<FamilyActivitySelection, Set<T>>) -> Bool {
    active[keyPath: keyPath].contains(token)
  }

  func toggle<T: Hashable>(_ token: T, in keyPath: WritableKeyPath<FamilyActivitySelection, Set<T>>) {
    if active[keyPath: keyPath].contains(token) {
      active[keyPath: keyPath].remove(token)
    } else {
      active[keyPath: keyPath].insert(token)
    }
    BlockerCore.saveSelection(active, id: selectionId)
    onToggle?()
  }
}

/// Tokens are opaque: order them by their encoded form so rows never reshuffle between renders.
private func stable<T: Encodable & Hashable>(_ tokens: Set<T>) -> [T] {
  let encoder = JSONEncoder()
  return tokens.sorted {
    let a = (try? encoder.encode($0)).map { $0.base64EncodedString() } ?? ""
    let b = (try? encoder.encode($1)).map { $0.base64EncodedString() } ?? ""
    return a < b
  }
}

/// The app's faces (src/ui/theme/fonts.ts, `type.body` / `type.label`), registered for the process
/// by expo-font. The system sans stands in if they are not loaded yet.
private enum Face {
  static func body(_ size: CGFloat) -> Font {
    named("SourceSans3-Regular", size) ?? .system(size: size)
  }
  static func label(_ size: CGFloat) -> Font {
    named("SourceSans3-Medium", size) ?? .system(size: size, weight: .medium)
  }
  private static func named(_ name: String, _ size: CGFloat) -> Font? {
    UIFont(name: name, size: size) == nil ? nil : .custom(name, fixedSize: size)
  }
}

private enum TokenKind { case category, app, website }

/// One token's icon in a fixed square. Apps and categories come as coloured tiles; a website comes
/// as a glyph, so it gets a quiet plate of the same footprint.
private struct TokenIcon<Icon: View>: View {
  let icon: Icon
  let kind: TokenKind
  let size: CGFloat
  let text: Color

  var body: some View {
    if kind == .website {
      let plate = RoundedRectangle(cornerRadius: size * 0.24, style: .continuous)
      icon
        .font(.system(size: size * 0.5, weight: .medium))
        .foregroundStyle(text)
        .frame(width: size, height: size)
        .background(plate.fill(text.opacity(0.08)))
    } else {
      // The system draws the app icon at its own size, often past the slot: centre it and mask
      // it to the app-icon squircle, so a white icon keeps its rounded corners instead of being
      // cut square by the row.
      icon
        .font(.system(size: size * 0.8))
        .frame(width: size, height: size)
        .clipShape(RoundedRectangle(cornerRadius: size * 0.225, style: .continuous))
    }
  }
}

/// `PaletteToggle` of ListRow.tsx: 40 x 24 track in the accent when on, faint when off, light thumb.
private struct PaletteSwitch: View {
  let on: Bool
  let accent: Color
  let muted: Color
  let thumb: Color

  var body: some View {
    Capsule()
      .fill(on ? accent : muted.opacity(0.35))
      .frame(width: SelectionModel.switchWidth, height: 24)
      .overlay(alignment: on ? .trailing : .leading) {
        Circle().fill(thumb).frame(width: 18, height: 18).padding(3)
      }
      .animation(.easeOut(duration: 0.18), value: on)
  }
}

struct SelectionContent: View {
  @ObservedObject var model: SelectionModel

  var body: some View {
    if model.mode == "preview" { preview } else { list }
  }

  // MARK: Preview

  private var preview: some View {
    let size: CGFloat = 26
    let gap: CGFloat = 6
    let counter: CGFloat = 30
    let categories: [AnyView] = stable(model.active.categoryTokens).map { token in icon(Label(token), .category, size) }
    let apps: [AnyView] = stable(model.active.applicationTokens).map { token in icon(Label(token), .app, size) }
    let websites: [AnyView] = stable(model.active.webDomainTokens).map { token in icon(Label(token), .website, size) }
    let items = categories + apps + websites
    return GeometryReader { geo in
      // As many icons as the row holds; when some are left out, the last slot says how many.
      let fit = max(1, Int((geo.size.width + gap) / (size + gap)))
      let shown = items.count <= fit ? items.count : max(0, Int((geo.size.width - counter) / (size + gap)))
      HStack(spacing: gap) {
        ForEach(0..<shown, id: \.self) { index in items[index] }
        if items.count > shown {
          Text("+\(items.count - shown)")
            .font(Face.label(13))
            .monospacedDigit()
            .foregroundStyle(model.muted)
            .frame(minWidth: counter, alignment: .leading)
        }
      }
      .frame(width: geo.size.width, height: geo.size.height, alignment: model.leading ? .leading : .center)
    }
    .accessibilityHidden(true)
  }

  private func icon<L: View>(_ label: L, _ kind: TokenKind, _ size: CGFloat) -> AnyView {
    AnyView(TokenIcon(icon: label.labelStyle(.iconOnly), kind: kind, size: size, text: model.text))
  }

  // MARK: List

  /// Each category under its own name (iOS seals every app in it, and keeps their list to itself),
  /// then the apps and websites picked one by one. Plain headings: nothing folds.
  private var list: some View {
    let categories = stable(model.picked.categoryTokens)
    let apps = stable(model.picked.applicationTokens)
    let websites = stable(model.picked.webDomainTokens)
    return VStack(spacing: 0) {
      if !categories.isEmpty {
        heading("categories", first: true)
        ForEach(categories, id: \.self) { token in
          row(Label(token), .category, on: model.isOn(token, in: \.categoryTokens), hint: model.labels["categoryHint"]) {
            model.toggle(token, in: \.categoryTokens)
          }
        }
      }
      if !apps.isEmpty {
        heading("apps", first: categories.isEmpty)
        ForEach(apps, id: \.self) { token in
          row(Label(token), .app, on: model.isOn(token, in: \.applicationTokens)) {
            model.toggle(token, in: \.applicationTokens)
          }
        }
      }
      if !websites.isEmpty {
        heading("websites", first: categories.isEmpty && apps.isEmpty)
        ForEach(websites, id: \.self) { token in
          row(Label(token), .website, on: model.isOn(token, in: \.webDomainTokens)) {
            model.toggle(token, in: \.webDomainTokens)
          }
        }
      }
      Spacer(minLength: 0)
    }
  }

  /// Width left to the text of a row: the row is inset, icon, gap, text, gap, switch, inset.
  private var textWidth: CGFloat {
    let fixed = SelectionModel.inset * 2 + SelectionModel.iconColumn + SelectionModel.gap * 2 + SelectionModel.switchWidth
    return max(0, model.width - fixed)
  }

  /// The caption above a kind of item ("CATEGORIES"): text only, not a control.
  private func heading(_ key: String, first: Bool) -> some View {
    Text((model.labels[key] ?? "").uppercased())
      .font(Face.label(12))
      .kerning(0.8)
      .foregroundStyle(model.muted)
      .lineLimit(1)
      .padding(.horizontal, SelectionModel.inset)
      .padding(.bottom, 6)
      .frame(width: model.width, height: SelectionModel.headingHeight, alignment: .bottomLeading)
      .overlay(alignment: .top) { if !first { hairline } }
      .accessibilityAddTraits(.isHeader)
  }

  private func row<L: View>(
    _ label: L, _ kind: TokenKind, on: Bool, hint: String? = nil, toggle: @escaping () -> Void
  ) -> some View {
    Button(action: toggle) {
      HStack(spacing: SelectionModel.gap) {
        TokenIcon(icon: label.labelStyle(.iconOnly), kind: kind, size: SelectionModel.iconColumn, text: model.text)
          .saturation(on ? 1 : 0)
          .opacity(on ? 1 : 0.45)
        // The system draws the name at its own size: give it an exact width and clip it, so it
        // can never push the switch past the edge.
        VStack(alignment: .leading, spacing: 2) {
          label
            .labelStyle(.titleOnly)
            .font(Face.body(14))
            .foregroundStyle(on ? model.text : model.muted)
            .lineLimit(1)
            .truncationMode(.tail)
          if let hint {
            Text(hint)
              .font(Face.body(12))
              .foregroundStyle(model.muted)
              .lineLimit(1)
          }
        }
        .frame(width: textWidth, alignment: .leading)
        .clipped()
        PaletteSwitch(on: on, accent: model.accent, muted: model.muted, thumb: model.text)
      }
      .padding(.horizontal, SelectionModel.inset)
      .frame(
        width: model.width,
        height: hint == nil ? SelectionModel.rowHeight : SelectionModel.categoryRowHeight,
        alignment: .leading
      )
      .contentShape(Rectangle())
    }
    .buttonStyle(RowPressStyle())
    .overlay(alignment: .top) { hairline }
    .accessibilityValue(model.labels[on ? "sealed" : "released"] ?? "")
  }

  /// `ListRow`'s `separated` top border.
  private var hairline: some View {
    Rectangle().fill(model.separator).frame(height: 1)
  }
}

/// A quiet press: the row dims a little, no coloured flash.
private struct RowPressStyle: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label.opacity(configuration.isPressed ? 0.7 : 1)
  }
}

extension Color {
  /// "#RRGGBB", or "rgba(r,g,b,a)" as `withAlpha` (src/ui/theme/color.ts) writes it.
  init?(hex: String) {
    var value = hex.trimmingCharacters(in: .whitespaces)
    if value.hasPrefix("rgb") {
      let inner = value.drop { $0 != "(" }.dropFirst().prefix { $0 != ")" }
      let parts = inner.split(separator: ",").compactMap { Double($0.trimmingCharacters(in: .whitespaces)) }
      guard parts.count >= 3 else { return nil }
      self.init(.sRGB, red: parts[0] / 255, green: parts[1] / 255, blue: parts[2] / 255, opacity: parts.count > 3 ? parts[3] : 1)
      return
    }
    if value.hasPrefix("#") { value.removeFirst() }
    guard value.count == 6, let rgb = UInt32(value, radix: 16) else { return nil }
    self.init(
      red: Double((rgb >> 16) & 0xFF) / 255, green: Double((rgb >> 8) & 0xFF) / 255, blue: Double(rgb & 0xFF) / 255)
  }
}
