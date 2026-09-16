import Foundation

struct WidgetCurrency: Codable {
    let code: String
    let symbol: String
}

struct WidgetTransaction: Codable, Identifiable {
    let id: String
    let title: String
    let amount: Double
    let type: String
    let date: String
}

struct WidgetUpcomingPayment: Codable, Identifiable {
    let id: String
    let title: String
    let amount: Double
    let dateText: String
}

struct WidgetSnapshotData: Codable {
    let version: Int
    let updatedAt: Int64
    let currency: WidgetCurrency
    let balance: Double
    let monthlyIncome: Double
    let monthlyExpense: Double
    let recentTransactions: [WidgetTransaction]
    let upcomingPayments: [WidgetUpcomingPayment]
}

class WidgetDataManager {
    static let shared = WidgetDataManager()
    
    func getSnapshotData() -> WidgetSnapshotData {
        if let userDefaults = UserDefaults(suiteName: "group.com.saikiran.finlens"),
           let jsonString = userDefaults.string(forKey: "widget_snapshot"),
           let data = jsonString.data(using: .utf8) {
            do {
                let decoded = try JSONDecoder().decode(WidgetSnapshotData.self, from: data)
                return decoded
            } catch {
                print("Failed to decode widget snapshot: \(error)")
            }
        }
        
        // Dummy data for previews if real data isn't available
        return WidgetSnapshotData(
            version: 1,
            updatedAt: Int64(Date().timeIntervalSince1970 * 1000),
            currency: WidgetCurrency(code: "USD", symbol: "$"),
            balance: 45000,
            monthlyIncome: 5000,
            monthlyExpense: 1250,
            recentTransactions: [
                WidgetTransaction(id: "1", title: "Amazon", amount: 1500, type: "expense", date: "2026-09-08"),
                WidgetTransaction(id: "2", title: "Salary", amount: 5000, type: "income", date: "2026-09-01"),
                WidgetTransaction(id: "3", title: "Coffee", amount: 5, type: "expense", date: "2026-09-07")
            ],
            upcomingPayments: [
                WidgetUpcomingPayment(id: "1", title: "Netflix", amount: 15, dateText: "Tomorrow"),
                WidgetUpcomingPayment(id: "2", title: "Electricity", amount: 120, dateText: "In 3 days"),
                WidgetUpcomingPayment(id: "3", title: "Internet", amount: 80, dateText: "In 5 days")
            ]
        )
    }
}
