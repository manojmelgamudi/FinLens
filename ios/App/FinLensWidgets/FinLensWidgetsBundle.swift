import WidgetKit
import SwiftUI

@main
struct FinLensWidgetsBundle: WidgetBundle {
    var body: some Widget {
        BalanceWidget()
        QuickActionsWidget()
        UpcomingWidget()
    }
}
