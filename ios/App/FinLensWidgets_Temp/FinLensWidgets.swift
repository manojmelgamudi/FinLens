import WidgetKit
import SwiftUI

struct FinLensQuickActionsWidget: Widget {
    let kind: String = "FinLensQuickActionsWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: Provider()) { entry in
            FinLensQuickActionsWidgetView(entry: entry)
        }
        .configurationDisplayName("Quick Actions")
        .description("Quickly add new transactions or import data.")
        .supportedFamilies([.systemSmall])
    }
}

struct FinLensBalanceWidget: Widget {
    let kind: String = "FinLensBalanceWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: Provider()) { entry in
            FinLensBalanceWidgetView(entry: entry)
        }
        .configurationDisplayName("Balance")
        .description("Keep track of your current balance and monthly flow.")
        .supportedFamilies([.systemSmall])
    }
}

struct FinLensUpcomingWidget: Widget {
    let kind: String = "FinLensUpcomingWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: Provider()) { entry in
            FinLensUpcomingWidgetView(entry: entry)
        }
        .configurationDisplayName("Upcoming Payments")
        .description("See your upcoming bills and payments.")
        .supportedFamilies([.systemSmall])
    }
}
