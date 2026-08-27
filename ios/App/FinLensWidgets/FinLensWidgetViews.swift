import SwiftUI
import WidgetKit

struct FinLensSmallWidgetView: View {
    var entry: Provider.Entry
    
    var body: some View {
        if let snapshot = entry.snapshot {
            VStack(alignment: .leading, spacing: 4) {
                Text("FinLens")
                    .font(.caption)
                    .fontWeight(.bold)
                    .foregroundColor(.secondary)
                
                Spacer()
                
                Text("\(snapshot.currency.symbol)\(formatNumber(snapshot.balance))")
                    .font(.system(size: 22, weight: .bold, design: .rounded))
                    .foregroundColor(Color(UIColor.label))
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                
                Text("Current Balance")
                    .font(.caption2)
                    .foregroundColor(.secondary)
                
                Spacer()
                
                HStack(spacing: 2) {
                    Image(systemName: "arrow.down")
                        .font(.system(size: 10, weight: .bold))
                        .foregroundColor(.red)
                    Text("\(snapshot.currency.symbol)\(formatNumber(snapshot.monthlyExpense))")
                        .font(.caption)
                        .fontWeight(.semibold)
                        .foregroundColor(Color(UIColor.label))
                }
                
                Text("This Month")
                    .font(.caption2)
                    .foregroundColor(.secondary)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding()
        } else {
            EmptyWidgetView()
        }
    }
    
    func formatNumber(_ number: Double) -> String {
        let formatter = NumberFormatter()
        formatter.numberStyle = .decimal
        formatter.maximumFractionDigits = 0
        return formatter.string(from: NSNumber(value: number)) ?? "0"
    }
}

struct FinLensMediumWidgetView: View {
    var entry: Provider.Entry
    
    var body: some View {
        if let snapshot = entry.snapshot {
            HStack(spacing: 16) {
                // Left Column
                VStack(alignment: .leading, spacing: 4) {
                    Text("FinLens")
                        .font(.caption)
                        .fontWeight(.bold)
                        .foregroundColor(.secondary)
                        
                    Spacer()
                    
                    Text("\(snapshot.currency.symbol)\(formatNumber(snapshot.balance))")
                        .font(.title2)
                        .fontWeight(.bold)
                        .foregroundColor(Color(UIColor.label))
                        .lineLimit(1)
                        .minimumScaleFactor(0.5)
                        
                    Text("Balance")
                        .font(.caption2)
                        .foregroundColor(.secondary)
                        
                    Spacer()
                    
                    HStack(spacing: 4) {
                        Image(systemName: "arrow.up")
                            .font(.system(size: 10, weight: .bold))
                            .foregroundColor(.green)
                        Text("\(snapshot.currency.symbol)\(formatNumber(snapshot.monthlyIncome))")
                            .font(.caption2)
                            .fontWeight(.semibold)
                    }
                    HStack(spacing: 4) {
                        Image(systemName: "arrow.down")
                            .font(.system(size: 10, weight: .bold))
                            .foregroundColor(.red)
                        Text("\(snapshot.currency.symbol)\(formatNumber(snapshot.monthlyExpense))")
                            .font(.caption2)
                            .fontWeight(.semibold)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                
                Divider()
                
                // Right Column
                VStack(alignment: .leading, spacing: 6) {
                    Text("Recent")
                        .font(.caption)
                        .fontWeight(.bold)
                        .foregroundColor(.secondary)
                    
                    VStack(alignment: .leading, spacing: 8) {
                        ForEach(snapshot.recentTransactions.prefix(3)) { tx in
                            HStack {
                                Text(tx.title)
                                    .font(.caption2)
                                    .foregroundColor(Color(UIColor.label))
                                    .lineLimit(1)
                                Spacer()
                                Text("\(tx.type == "income" ? "+" : "-")\(snapshot.currency.symbol)\(formatNumber(tx.amount))")
                                    .font(.caption2)
                                    .fontWeight(.semibold)
                                    .foregroundColor(tx.type == "income" ? .green : (Color(UIColor.label)))
                            }
                        }
                    }
                    Spacer()
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding()
        } else {
            EmptyWidgetView()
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
                .foregroundColor(.secondary)
            Spacer()
            Text("Start tracking your money.")
                .font(.caption)
                .fontWeight(.semibold)
                .foregroundColor(Color(UIColor.label))
            Text("Open FinLens to add your first transaction.")
                .font(.caption2)
                .foregroundColor(.secondary)
            Spacer()
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding()
    }
}
