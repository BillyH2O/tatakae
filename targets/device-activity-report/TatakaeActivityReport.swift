import Charts
import DeviceActivity
import ManagedSettings
import SwiftUI

/// Same values as `TatakaeScreenTimeView.reportContext` / `.styleKey` in the app module.
extension DeviceActivityReport.Context {
  static let tatakaeScreenTime = Self("tatakae.screenTime")
}

private let styleKey = "tk.screenTimeStyle"

/// Screen time report shown inside Statistics on iOS. iOS gives the minutes only to this
/// sandboxed extension, which draws them; nothing is sent back to the app.
@main
struct TatakaeActivityReport: DeviceActivityReportExtension {
  var body: some DeviceActivityReportScene {
    ScreenTimeScene { report in
      ScreenTimeReportView(report: report, style: ReportStyle.load())
    }
  }
}

// MARK: Data

struct ScreenTimeReport {
  struct Slice: Identifiable {
    let id: String
    let day: Date
    let category: String
    let minutes: Double
  }

  struct Row: Identifiable {
    let id: String
    let name: String
    let duration: TimeInterval
  }

  var total: TimeInterval = 0
  var dayCount = 0
  var slices: [Slice] = []
  /// Category names shown in the chart legend, biggest first ("other" groups the rest).
  var legend: [String] = []
  var categories: [Row] = []
  var apps: [Row] = []
}

struct ScreenTimeScene: DeviceActivityReportScene {
  let context: DeviceActivityReport.Context = .tatakaeScreenTime
  let content: (ScreenTimeReport) -> ScreenTimeReportView

  /// Categories drawn with their own color; the others are stacked as "Other".
  private let chartCategories = 4

  func makeConfiguration(representing data: DeviceActivityResults<DeviceActivityData>) async -> ScreenTimeReport {
    let other = ReportStyle.load().label("other", "Other")
    let calendar = Calendar.current
    var perDay: [Date: [String: TimeInterval]] = [:]
    var categories: [String: TimeInterval] = [:]
    var apps: [String: TimeInterval] = [:]

    for await activity in data {
      for await segment in activity.activitySegments {
        let day = calendar.startOfDay(for: segment.dateInterval.start)
        if perDay[day] == nil { perDay[day] = [:] }
        for await category in segment.categories {
          let name = category.category.localizedDisplayName ?? other
          let duration = category.totalActivityDuration
          perDay[day, default: [:]][name, default: 0] += duration
          categories[name, default: 0] += duration
          for await app in category.applications {
            let appName = app.application.localizedDisplayName ?? app.application.bundleIdentifier ?? other
            apps[appName, default: 0] += app.totalActivityDuration
          }
        }
      }
    }

    var report = ScreenTimeReport()
    report.total = categories.values.reduce(0, +)
    report.dayCount = perDay.count
    report.categories = categories.sorted { $0.value > $1.value }
      .filter { $0.value > 0 }
      .map { .init(id: $0.key, name: $0.key, duration: $0.value) }
    report.apps = apps.sorted { $0.value > $1.value }
      .filter { $0.value > 0 }
      .prefix(8)
      .map { .init(id: $0.key, name: $0.key, duration: $0.value) }

    let named = Array(report.categories.prefix(chartCategories).map(\.name))
    let grouped = report.categories.count > chartCategories
    report.legend = grouped ? named + [other] : named
    for (day, byCategory) in perDay.sorted(by: { $0.key < $1.key }) {
      var stacks: [String: TimeInterval] = [:]
      for (name, duration) in byCategory {
        stacks[named.contains(name) ? name : other, default: 0] += duration
      }
      if stacks.isEmpty { stacks[report.legend.first ?? other] = 0 }
      for (name, duration) in stacks {
        report.slices.append(
          .init(id: "\(day.timeIntervalSince1970)|\(name)", day: day, category: name, minutes: duration / 60))
      }
    }
    return report
  }
}

// MARK: Style (colors and texts written by the app in the App Group)

struct ReportStyle {
  var values: [String: String] = [:]

  static func load() -> ReportStyle {
    guard let data = BlockerCore.defaults?.data(forKey: styleKey),
      let object = try? JSONSerialization.jsonObject(with: data) as? [String: String]
    else { return ReportStyle() }
    return ReportStyle(values: object)
  }

  func label(_ key: String, _ fallback: String) -> String { values["label.\(key)"] ?? fallback }
  func color(_ key: String, _ fallback: Color) -> Color { values[key].flatMap(Color.init(hex:)) ?? fallback }

  var text: Color { color("text", .primary) }
  var muted: Color { color("muted", .secondary) }
  var figure: Color { color("figure", .accentColor) }
  var track: Color { color("track", .gray.opacity(0.25)) }
  var divider: Color { color("divider", .gray.opacity(0.3)) }
  /// The app's category hues (`colors.category`), one per category, in order.
  var series: [Color] {
    let fallback: [Color] = [.blue, .purple, .teal, .orange, .pink, .green, .red, .gray]
    return fallback.indices.map { color("series\($0)", fallback[$0]) }
  }

  /// The color of the category at `index` (biggest first), the same in the chart and the rows.
  func seriesColor(_ index: Int) -> Color { series[index % series.count] }
}

// MARK: View

struct ScreenTimeReportView: View {
  let report: ScreenTimeReport
  let style: ReportStyle

  var body: some View {
    VStack(alignment: .leading, spacing: 18) {
      HStack(alignment: .firstTextBaseline) {
        figure(style.label("total", "Total"), duration(report.total))
        Spacer()
        figure(
          style.label("average", "Daily average"),
          duration(report.dayCount > 0 ? report.total / Double(report.dayCount) : 0))
      }

      if report.total <= 0 {
        Text(style.label("empty", "No screen time recorded in this period."))
          .font(.subheadline)
          .foregroundColor(style.muted)
      } else {
        section(style.label("perDay", "Per day"))
        Chart(report.slices) { slice in
          BarMark(
            x: .value("Day", slice.day, unit: .day),
            y: .value("Minutes", slice.minutes)
          )
          .foregroundStyle(by: .value("Category", slice.category))
          .cornerRadius(3)
        }
        // Named categories keep their row's color; the grouped "Other" stays muted.
        .chartForegroundStyleScale(
          domain: report.legend,
          range: report.legend.enumerated().map { index, name in
            name == style.label("other", "Other") ? style.muted : style.seriesColor(index)
          })
        .chartLegend(position: .bottom, alignment: .leading)
        .chartYAxis {
          AxisMarks { value in
            AxisGridLine().foregroundStyle(style.divider)
            AxisValueLabel {
              if let minutes = value.as(Double.self) { Text(shortDuration(minutes * 60)).foregroundColor(style.muted) }
            }
          }
        }
        .chartXAxis {
          AxisMarks(values: .stride(by: .day, count: report.dayCount > 10 ? 5 : 1)) { _ in
            AxisValueLabel(format: report.dayCount > 10 ? .dateTime.day() : .dateTime.weekday(.narrow))
              .foregroundStyle(style.muted)
          }
        }
        .frame(height: 170)

        section(style.label("byCategory", "By category"))
        rows(report.categories) { index in style.seriesColor(index) }

        if !report.apps.isEmpty {
          section(style.label("apps", "Most used apps"))
          rows(report.apps) { _ in style.figure }
        }
      }
    }
    .padding(.vertical, 4)
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
  }

  private func figure(_ label: String, _ value: String) -> some View {
    VStack(alignment: .leading, spacing: 2) {
      Text(label).font(.caption).foregroundColor(style.muted)
      Text(value).font(.title3.weight(.bold)).monospacedDigit().foregroundColor(style.figure)
    }
  }

  private func section(_ title: String) -> some View {
    Text(title).font(.headline).foregroundColor(style.text).accessibilityAddTraits(.isHeader)
  }

  private func rows(_ items: [ScreenTimeReport.Row], color: @escaping (Int) -> Color) -> some View {
    let top = items.first?.duration ?? 1
    return VStack(alignment: .leading, spacing: 12) {
      ForEach(Array(items.enumerated()), id: \.element.id) { index, item in
        VStack(alignment: .leading, spacing: 6) {
          HStack {
            Circle().fill(color(index)).frame(width: 8, height: 8)
            Text(item.name).font(.subheadline).foregroundColor(style.text).lineLimit(1)
            Spacer()
            Text(duration(item.duration)).font(.subheadline.weight(.bold)).monospacedDigit().foregroundColor(style.text)
          }
          GeometryReader { geometry in
            ZStack(alignment: .leading) {
              Capsule().fill(style.track)
              Capsule().fill(color(index))
                .frame(width: max(4, geometry.size.width * CGFloat(item.duration / max(top, 1))))
            }
          }
          .frame(height: 8)
        }
        .accessibilityElement(children: .combine)
      }
    }
  }

  private func duration(_ seconds: TimeInterval) -> String {
    let formatter = DateComponentsFormatter()
    formatter.allowedUnits = seconds >= 3600 ? [.hour, .minute] : [.minute]
    formatter.unitsStyle = .abbreviated
    formatter.zeroFormattingBehavior = .dropLeading
    return formatter.string(from: seconds) ?? "0m"
  }

  private func shortDuration(_ seconds: TimeInterval) -> String {
    seconds >= 3600 ? "\(Int(seconds / 3600))h" : "\(Int(seconds / 60))m"
  }
}

extension Color {
  /// "#RRGGBB" (the app's theme tokens).
  init?(hex: String) {
    var value = hex.trimmingCharacters(in: .whitespaces)
    if value.hasPrefix("#") { value.removeFirst() }
    guard value.count == 6, let rgb = UInt32(value, radix: 16) else { return nil }
    self.init(
      red: Double((rgb >> 16) & 0xFF) / 255, green: Double((rgb >> 8) & 0xFF) / 255, blue: Double(rgb & 0xFF) / 255)
  }
}
