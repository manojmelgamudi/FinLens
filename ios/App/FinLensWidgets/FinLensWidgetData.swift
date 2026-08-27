import Foundation

struct FinLensWidgetSnapshot: Codable {
    var version: Int
    var updatedAt: Double
    var currency: Currency
    var balance: Double
    var monthlyIncome: Double
    var monthlyExpense: Double
    var recentTransactions: [Transaction]
    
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
            ]
        )
    }
}
