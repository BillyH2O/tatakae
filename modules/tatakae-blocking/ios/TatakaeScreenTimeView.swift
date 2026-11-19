import DeviceActivity
import ExpoModulesCore
import FamilyControls
import SwiftUI
import UIKit

/// Hosts the Screen Time report drawn by the `TatakaeActivityReport` extension
/// (targets/device-activity-report). iOS renders it in a separate, sandboxed process: Tatakae never
/// reads the minutes. The app only picks the period and hands the theme colors and texts over
/// through the App Group, where the extension reads them.
final class TatakaeScreenTimeView: ExpoView {
  /// Same values in targets/device-activity-report/TatakaeActivityReport.swift.
  static let reportContext = "tatakae.screenTime"
  static let styleKey = "tk.screenTimeStyle"

  private let model = ScreenTimeReportModel()
  private var host: UIHostingController<ScreenTimeReportHost>?

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    let controller = UIHostingController(rootView: ScreenTimeReportHost(model: model))
    controller.view.backgroundColor = .clear
    // The view sits inside a React Native scroll view: no safe-area insets may shift its content.
    controller.safeAreaRegions = []
    addSubview(controller.view)
    host = controller
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    host?.view.frame = bounds
  }

  func setFrom(_ ms: Double) { model.from = Date(timeIntervalSince1970: ms / 1000) }
  func setTo(_ ms: Double) { model.to = Date(timeIntervalSince1970: ms / 1000) }

  /// Colors ("#RRGGBB") and texts for the report. Written before the report is drawn again.
  func setStyle(_ style: [String: String]) {
    if let data = try? JSONSerialization.data(withJSONObject: style) {
      BlockerCore.defaults?.set(data, forKey: Self.styleKey)
    }
    model.revision += 1
  }
}

final class ScreenTimeReportModel: ObservableObject {
  @Published var from = Calendar.current.startOfDay(for: Date())
  @Published var to = Date()
  @Published var revision = 0
}

struct ScreenTimeReportHost: View {
  @ObservedObject var model: ScreenTimeReportModel

  var body: some View {
    // DeviceActivity needs a non-empty interval that does not run into the future.
    let end = max(min(model.to, Date()), model.from.addingTimeInterval(60))
    DeviceActivityReport(
      DeviceActivityReport.Context(TatakaeScreenTimeView.reportContext),
      filter: DeviceActivityFilter(
        segment: .daily(during: DateInterval(start: model.from, end: end)),
        users: .all,
        devices: .init([.iPhone, .iPad])
      )
    )
    .id(model.revision)
  }
}
