import WidgetKit
import SwiftUI

struct BalanceWidgetEntry: TimelineEntry {
    let date: Date
    let data: WidgetSnapshotData
}

struct BalanceWidgetProvider: TimelineProvider {
    func placeholder(in context: Context) -> BalanceWidgetEntry {
        BalanceWidgetEntry(date: Date(), data: WidgetDataManager.shared.getSnapshotData())
    }

    func getSnapshot(in context: Context, completion: @escaping (BalanceWidgetEntry) -> ()) {
        let entry = BalanceWidgetEntry(date: Date(), data: WidgetDataManager.shared.getSnapshotData())
        completion(entry)
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<BalanceWidgetEntry>) -> ()) {
        let entry = BalanceWidgetEntry(date: Date(), data: WidgetDataManager.shared.getSnapshotData())
        let timeline = Timeline(entries: [entry], policy: .never)
        completion(timeline)
    }
}

struct BalanceWidgetEntryView : View {
    var entry: BalanceWidgetProvider.Entry
    
    var formattedBalance: String {
        let formatter = NumberFormatter()
        formatter.numberStyle = .decimal
        formatter.maximumFractionDigits = 0
        return "\(entry.data.currency.symbol)\(formatter.string(from: NSNumber(value: entry.data.balance)) ?? "0")"
    }

    var formattedIncome: String {
        let formatter = NumberFormatter()
        formatter.numberStyle = .decimal
        formatter.maximumFractionDigits = 0
        return "\(entry.data.currency.symbol)\(formatter.string(from: NSNumber(value: entry.data.monthlyIncome)) ?? "0")"
    }

    var formattedExpense: String {
        let formatter = NumberFormatter()
        formatter.numberStyle = .decimal
        formatter.maximumFractionDigits = 0
        return "\(entry.data.currency.symbol)\(formatter.string(from: NSNumber(value: entry.data.monthlyExpense)) ?? "0") spent"
    }

    var body: some View {
        ZStack {
            LinearGradient(
                gradient: Gradient(colors: [Color(red: 0.145, green: 0.42, blue: 0.77), Color(red: 0.078, green: 0.6, blue: 0.71), Color(red: 0.075, green: 0.72, blue: 0.54)]),
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
            
            VStack(alignment: .leading, spacing: 0) {
                HStack {
                    Text("FinLens ✦")
                        .font(.system(size: 11, weight: .bold))
                        .foregroundColor(.white)
                    Spacer()
                    Text("•••")
                        .font(.system(size: 11, weight: .bold))
                        .foregroundColor(Color.white.opacity(0.9))
                }
                .padding(.bottom, 6)
                
                Text("Total Balance")
                    .font(.system(size: 10))
                    .foregroundColor(Color.white.opacity(0.9))
                    .padding(.bottom, 2)
                
                Text(formattedBalance)
                    .font(.system(size: 24, weight: .bold))
                    .foregroundColor(.white)
                
                Spacer()
                
                Divider()
                    .background(Color.white.opacity(0.2))
                    .padding(.vertical, 8)
                
                HStack(alignment: .top) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("This month")
                            .font(.system(size: 9))
                            .foregroundColor(Color.white.opacity(0.9))
                        Text(formattedExpense)
                            .font(.system(size: 10, weight: .bold))
                            .foregroundColor(.white)
                        HStack(spacing: 2) {
                            Image(systemName: "arrow.up.right")
                                .font(.system(size: 8, weight: .bold))
                                .foregroundColor(Color(red: 0.99, green: 0.44, blue: 0.44))
                            Text("Expense")
                                .font(.system(size: 8, weight: .bold))
                                .foregroundColor(Color(red: 0.99, green: 0.44, blue: 0.44))
                        }
                        .padding(.top, 2)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    
                    Divider()
                        .background(Color.white.opacity(0.2))
                        .frame(height: 30)
                    
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Income")
                            .font(.system(size: 9))
                            .foregroundColor(Color.white.opacity(0.9))
                        Text(formattedIncome)
                            .font(.system(size: 10, weight: .bold))
                            .foregroundColor(.white)
                        HStack(spacing: 2) {
                            Image(systemName: "arrow.down.left")
                                .font(.system(size: 8, weight: .bold))
                                .foregroundColor(Color(red: 0.29, green: 0.87, blue: 0.5))
                            Text("Income")
                                .font(.system(size: 8, weight: .bold))
                                .foregroundColor(Color(red: 0.29, green: 0.87, blue: 0.5))
                        }
                        .padding(.top, 2)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.left, 4)
                }
            }
            .padding()
        }
        .widgetURL(URL(string: "finlens://balance"))
    }
}

struct BalanceWidget: Widget {
    let kind: String = "BalanceWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: BalanceWidgetProvider()) { entry in
            BalanceWidgetEntryView(entry: entry)
        }
        .configurationDisplayName("Total Balance")
        .description("Keep track of your total balance and monthly summary.")
        .supportedFamilies([.systemSmall])
    }
}
