import WidgetKit
import SwiftUI

struct UpcomingWidgetEntry: TimelineEntry {
    let date: Date
    let data: WidgetSnapshotData
}

struct UpcomingWidgetProvider: TimelineProvider {
    func placeholder(in context: Context) -> UpcomingWidgetEntry {
        UpcomingWidgetEntry(date: Date(), data: WidgetDataManager.shared.getSnapshotData())
    }

    func getSnapshot(in context: Context, completion: @escaping (UpcomingWidgetEntry) -> ()) {
        let entry = UpcomingWidgetEntry(date: Date(), data: WidgetDataManager.shared.getSnapshotData())
        completion(entry)
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<UpcomingWidgetEntry>) -> ()) {
        let entry = UpcomingWidgetEntry(date: Date(), data: WidgetDataManager.shared.getSnapshotData())
        let timeline = Timeline(entries: [entry], policy: .never)
        completion(timeline)
    }
}

struct UpcomingWidgetEntryView : View {
    var entry: UpcomingWidgetProvider.Entry
    
    var body: some View {
        ZStack {
            LinearGradient(
                gradient: Gradient(colors: [Color(red: 0.2, green: 0.78, blue: 0.58), Color(red: 0.05, green: 0.56, blue: 0.56)]),
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
            
            VStack(alignment: .leading, spacing: 0) {
                HStack {
                    Text("FinLens ✦ Upcoming")
                        .font(.system(size: 11, weight: .bold))
                        .foregroundColor(.white)
                    Spacer()
                    Text("•••")
                        .font(.system(size: 11, weight: .bold))
                        .foregroundColor(Color.white.opacity(0.7))
                }
                .padding(.bottom, 8)
                
                VStack(spacing: 0) {
                    let paymentsToShow = Array(entry.data.upcomingPayments.prefix(3))
                    
                    if paymentsToShow.isEmpty {
                        Spacer()
                        HStack {
                            Spacer()
                            Text("No upcoming payments")
                                .font(.system(size: 12))
                                .foregroundColor(Color.white.opacity(0.8))
                            Spacer()
                        }
                        Spacer()
                    } else {
                        ForEach(Array(paymentsToShow.enumerated()), id: \.offset) { index, payment in
                            HStack(spacing: 12) {
                                ZStack {
                                    Circle()
                                        .fill(Color.white.opacity(0.2))
                                        .frame(width: 24, height: 24)
                                    Image(systemName: "calendar")
                                        .font(.system(size: 12))
                                        .foregroundColor(.white)
                                }
                                
                                VStack(alignment: .leading, spacing: 2) {
                                    HStack {
                                        Text(payment.title)
                                            .font(.system(size: 12, weight: .medium))
                                            .foregroundColor(.white)
                                            .lineLimit(1)
                                        Spacer()
                                        
                                        let formatter = NumberFormatter()
                                        let _ = formatter.numberStyle = .decimal
                                        let _ = formatter.maximumFractionDigits = 0
                                        Text("\(entry.data.currency.symbol)\(formatter.string(from: NSNumber(value: payment.amount)) ?? "0")")
                                            .font(.system(size: 12, weight: .bold))
                                            .foregroundColor(.white)
                                    }
                                    
                                    Text(payment.dateText)
                                        .font(.system(size: 10))
                                        .foregroundColor(Color.white.opacity(0.7))
                                }
                            }
                            .padding(.vertical, 6)
                            
                            if index < paymentsToShow.count - 1 {
                                Divider()
                                    .background(Color.white.opacity(0.2))
                            }
                        }
                    }
                }
                
                Spacer()
                
                HStack {
                    if entry.data.upcomingPayments.count > 3 {
                        Text("+\(entry.data.upcomingPayments.count - 3) more payments")
                            .font(.system(size: 10))
                            .foregroundColor(Color.white.opacity(0.8))
                    } else {
                        Text("All caught up")
                            .font(.system(size: 10))
                            .foregroundColor(Color.white.opacity(0.8))
                    }
                    Spacer()
                    Image(systemName: "chevron.right")
                        .font(.system(size: 10))
                        .foregroundColor(.white)
                }
                .padding(.top, 4)
            }
            .padding()
        }
        .widgetURL(URL(string: "finlens://upcoming"))
    }
}

struct UpcomingWidget: Widget {
    let kind: String = "UpcomingWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: UpcomingWidgetProvider()) { entry in
            UpcomingWidgetEntryView(entry: entry)
        }
        .configurationDisplayName("Upcoming Payments")
        .description("See your next bills and subscriptions.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}
