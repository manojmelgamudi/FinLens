import WidgetKit
import SwiftUI

struct QuickActionsWidgetEntry: TimelineEntry {
    let date: Date
    let data: WidgetSnapshotData
}

struct QuickActionsWidgetProvider: TimelineProvider {
    func placeholder(in context: Context) -> QuickActionsWidgetEntry {
        QuickActionsWidgetEntry(date: Date(), data: WidgetDataManager.shared.getSnapshotData())
    }

    func getSnapshot(in context: Context, completion: @escaping (QuickActionsWidgetEntry) -> ()) {
        let entry = QuickActionsWidgetEntry(date: Date(), data: WidgetDataManager.shared.getSnapshotData())
        completion(entry)
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<QuickActionsWidgetEntry>) -> ()) {
        let entry = QuickActionsWidgetEntry(date: Date(), data: WidgetDataManager.shared.getSnapshotData())
        let timeline = Timeline(entries: [entry], policy: .never)
        completion(timeline)
    }
}

struct QuickActionsWidgetEntryView : View {
    var entry: QuickActionsWidgetProvider.Entry
    
    var body: some View {
        ZStack {
            LinearGradient(
                gradient: Gradient(colors: [Color(red: 0.38, green: 0.65, blue: 0.95), Color(red: 0.145, green: 0.42, blue: 0.77)]),
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
            
            VStack {
                HStack {
                    Text("FinLens ✦")
                        .font(.system(size: 11, weight: .bold))
                        .foregroundColor(.white)
                    Spacer()
                    Text("•••")
                        .font(.system(size: 11, weight: .bold))
                        .foregroundColor(Color.white.opacity(0.7))
                }
                .padding(.horizontal)
                .padding(.top, 14)
                
                Spacer()
                
                HStack(spacing: 0) {
                    // Expense
                    Link(destination: URL(string: "finlens://add/expense")!) {
                        VStack(spacing: 6) {
                            ZStack {
                                Circle()
                                    .fill(Color(red: 0.12, green: 0.16, blue: 0.23).opacity(0.9))
                                    .frame(width: 40, height: 40)
                                Image(systemName: "arrow.up.right")
                                    .font(.system(size: 16, weight: .semibold))
                                    .foregroundColor(Color(red: 0.94, green: 0.27, blue: 0.27))
                            }
                            Text("Expense")
                                .font(.system(size: 10, weight: .medium))
                                .foregroundColor(.white)
                        }
                    }
                    .frame(maxWidth: .infinity)
                    
                    // Income
                    Link(destination: URL(string: "finlens://add/income")!) {
                        VStack(spacing: 6) {
                            ZStack {
                                Circle()
                                    .fill(Color(red: 0.12, green: 0.16, blue: 0.23).opacity(0.9))
                                    .frame(width: 40, height: 40)
                                Image(systemName: "arrow.down.left")
                                    .font(.system(size: 16, weight: .semibold))
                                    .foregroundColor(Color(red: 0.13, green: 0.77, blue: 0.36))
                            }
                            Text("Income")
                                .font(.system(size: 10, weight: .medium))
                                .foregroundColor(.white)
                        }
                    }
                    .frame(maxWidth: .infinity)
                }
                .padding(.horizontal, 4)
                
                Spacer(minLength: 8)
                
                HStack(spacing: 0) {
                    // Scan
                    Link(destination: URL(string: "finlens://scan")!) {
                        VStack(spacing: 6) {
                            ZStack {
                                Circle()
                                    .fill(Color(red: 0.12, green: 0.16, blue: 0.23).opacity(0.9))
                                    .frame(width: 40, height: 40)
                                Image(systemName: "camera")
                                    .font(.system(size: 15, weight: .semibold))
                                    .foregroundColor(Color(red: 0.05, green: 0.65, blue: 0.91))
                            }
                            Text("Scan")
                                .font(.system(size: 10, weight: .medium))
                                .foregroundColor(.white)
                        }
                    }
                    .frame(maxWidth: .infinity)
                    
                    // Open
                    Link(destination: URL(string: "finlens://open")!) {
                        VStack(spacing: 6) {
                            ZStack {
                                Circle()
                                    .fill(Color(red: 0.12, green: 0.16, blue: 0.23).opacity(0.9))
                                    .frame(width: 40, height: 40)
                                Image(systemName: "app")
                                    .font(.system(size: 15, weight: .semibold))
                                    .foregroundColor(Color(red: 0.66, green: 0.33, blue: 0.97))
                            }
                            Text("Open")
                                .font(.system(size: 10, weight: .medium))
                                .foregroundColor(.white)
                        }
                    }
                    .frame(maxWidth: .infinity)
                }
                .padding(.horizontal, 4)
                
                Spacer()
            }
        }
    }
}

struct QuickActionsWidget: Widget {
    let kind: String = "QuickActionsWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: QuickActionsWidgetProvider()) { entry in
            QuickActionsWidgetEntryView(entry: entry)
        }
        .configurationDisplayName("Quick Actions")
        .description("Quickly add expenses, income, or scan receipts.")
        .supportedFamilies([.systemSmall])
    }
}
