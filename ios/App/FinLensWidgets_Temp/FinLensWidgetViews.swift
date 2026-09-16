import SwiftUI
import WidgetKit

extension View {
    func widgetBackground() -> some View {
        if #available(iOS 17.0, *) {
            return self.containerBackground(for: .widget) {
                Color(red: 15/255, green: 23/255, blue: 40/255)
                RadialGradient(
                    gradient: Gradient(colors: [Color(red: 20/255, green: 184/255, blue: 166/255, opacity: 0.15), .clear]),
                    center: .top,
                    startRadius: 0,
                    endRadius: 150
                )
            }
        } else {
            return self.background(
                ZStack {
                    Color(red: 15/255, green: 23/255, blue: 40/255)
                    RadialGradient(
                        gradient: Gradient(colors: [Color(red: 20/255, green: 184/255, blue: 166/255, opacity: 0.15), .clear]),
                        center: .top,
                        startRadius: 0,
                        endRadius: 150
                    )
                }
            )
        }
    }
}

struct FinLensQuickActionsWidgetView: View {
    var entry: Provider.Entry
    
    var body: some View {
        VStack(spacing: 8) {
            HStack(spacing: 8) {
                QuickActionIcon(icon: "arrow.up.circle.fill", color: .red, title: "Expense", url: "finlens://add/expense")
                QuickActionIcon(icon: "arrow.down.circle.fill", color: .green, title: "Income", url: "finlens://add/income")
            }
            HStack(spacing: 8) {
                QuickActionIcon(icon: "qrcode.viewfinder", color: .blue, title: "Scan", url: "finlens://scan")
                QuickActionIcon(icon: "arrow.triangle.2.circlepath", color: .orange, title: "Recurring", url: "finlens://recurring")
            }
        }
        .padding()
        .widgetBackground()
    }
}

struct QuickActionIcon: View {
    let icon: String
    let color: Color
    let title: String
    let url: String
    
    var body: some View {
        Link(destination: URL(string: url)!) {
            VStack(spacing: 4) {
                Image(systemName: icon)
                    .font(.system(size: 20))
                    .foregroundColor(color)
                    .frame(width: 36, height: 36)
                    .background(Color.white.opacity(0.1))
                    .clipShape(Circle())
                
                Text(title)
                    .font(.system(size: 10, weight: .medium))
                    .foregroundColor(.white)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(Color.white.opacity(0.05))
            .cornerRadius(12)
        }
    }
}

struct FinLensBalanceWidgetView: View {
    var entry: Provider.Entry
    
    var body: some View {
        if let snapshot = entry.snapshot {
            VStack(alignment: .leading, spacing: 8) {
                Text("Total Balance")
                    .font(.system(size: 12, weight: .medium))
                    .foregroundColor(Color.white.opacity(0.7))
                
                Text("\(snapshot.currency.symbol)\(formatNumber(snapshot.balance))")
                    .font(.system(size: 28, weight: .bold, design: .rounded))
                    .foregroundColor(.white)
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                
                Spacer()
                
                HStack {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Spent")
                            .font(.system(size: 10))
                            .foregroundColor(Color.white.opacity(0.7))
                        Text("\(snapshot.currency.symbol)\(formatNumber(snapshot.monthlyExpense))")
                            .font(.system(size: 12, weight: .bold))
                            .foregroundColor(.white)
                    }
                    Spacer()
                    VStack(alignment: .trailing, spacing: 2) {
                        Text("Income")
                            .font(.system(size: 10))
                            .foregroundColor(Color.white.opacity(0.7))
                        Text("\(snapshot.currency.symbol)\(formatNumber(snapshot.monthlyIncome))")
                            .font(.system(size: 12, weight: .bold))
                            .foregroundColor(.white)
                    }
                }
                .padding(.top, 4)
                .overlay(Rectangle().frame(height: 1).foregroundColor(Color.white.opacity(0.1)), alignment: .top)
            }
            .padding()
            .widgetBackground()
        } else {
            EmptyWidgetView().widgetBackground()
        }
    }
    
    func formatNumber(_ number: Double) -> String {
        let formatter = NumberFormatter()
        formatter.numberStyle = .decimal
        formatter.maximumFractionDigits = 0
        return formatter.string(from: NSNumber(value: number)) ?? "0"
    }
}

struct FinLensUpcomingWidgetView: View {
    var entry: Provider.Entry
    
    var body: some View {
        if let snapshot = entry.snapshot {
            VStack(alignment: .leading, spacing: 6) {
                Text("Upcoming")
                    .font(.system(size: 12, weight: .medium))
                    .foregroundColor(Color.white.opacity(0.7))
                    .padding(.bottom, 2)
                
                if let upcoming = snapshot.upcomingPayments, !upcoming.isEmpty {
                    ForEach(upcoming.prefix(3)) { item in
                        HStack {
                            VStack(alignment: .leading) {
                                Text(item.title)
                                    .font(.system(size: 12, weight: .semibold))
                                    .foregroundColor(.white)
                                    .lineLimit(1)
                                Text(item.dateText)
                                    .font(.system(size: 10))
                                    .foregroundColor(Color.white.opacity(0.5))
                            }
                            Spacer()
                            Text("\(snapshot.currency.symbol)\(formatNumber(item.amount))")
                                .font(.system(size: 12, weight: .bold))
                                .foregroundColor(.white)
                        }
                    }
                } else {
                    Text("No upcoming payments.")
                        .font(.system(size: 12))
                        .foregroundColor(Color.white.opacity(0.5))
                    Spacer()
                }
                Spacer(minLength: 0)
            }
            .padding()
            .widgetBackground()
        } else {
            EmptyWidgetView().widgetBackground()
        }
    }
    
    func formatNumber(_ number: Double) -> String {
        let formatter = NumberFormatter()
        formatter.numberStyle = .decimal
        formatter.maximumFractionDigits = 0
        return formatter.string(from: NSNumber(value: number)) ?? "0"
    }
}

struct EmptyWidgetView: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("FinLens")
                .font(.caption)
                .fontWeight(.bold)
                .foregroundColor(Color.white.opacity(0.7))
            Spacer()
            Text("Start tracking your money.")
                .font(.caption)
                .fontWeight(.semibold)
                .foregroundColor(.white)
            Text("Open FinLens to add your first transaction.")
                .font(.caption2)
                .foregroundColor(Color.white.opacity(0.5))
            Spacer()
        }
        .padding()
    }
}
