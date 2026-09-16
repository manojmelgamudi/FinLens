import Foundation

struct FinLensWidgetSnapshot: Codable {
    var version: Int
    var updatedAt: Double
    var currency: Currency
    var balance: Double
    var monthlyIncome: Double
    var monthlyExpense: Double
    var recentTransactions: [Transaction]
    var upcomingPayments: [UpcomingPayment]?
    
    struct Currency: Codable {
        var code: String
        var symbol: String
    }
    
    struct Transaction: Codable, Identifiable {
        var id: String
        var title: String
        var amount: Double
        var type: String
        var date: String
    }
    
    struct UpcomingPayment: Codable, Identifiable {
        var id: String
        var title: String
        var amount: Double
        var dateText: String
    }
    
    static var placeholder: FinLensWidgetSnapshot {
        return FinLensWidgetSnapshot(
            version: 1,
            updatedAt: Date().timeIntervalSince1970 * 1000,
            currency: Currency(code: "USD", symbol: "$"),
            balance: 42500,
            monthlyIncome: 15000,
            monthlyExpense: 8200,
            recentTransactions: [
                Transaction(id: "1", title: "Coffee", amount: 250, type: "expense", date: ""),
                Transaction(id: "2", title: "Salary", amount: 50000, type: "income", date: "")
            ],
            upcomingPayments: [
                UpcomingPayment(id: "1", title: "Netflix", amount: 15, dateText: "Tomorrow"),
                UpcomingPayment(id: "2", title: "Rent", amount: 1500, dateText: "In 3 days")
            ]
        )
    }
}
