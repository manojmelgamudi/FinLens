import Foundation
import AppIntents
import UIKit

// MARK: - App Group Constants

private let appGroupId = "group.com.finlens.app"
private let pendingActionsFile = "pending_actions.json"
private let widgetSnapshotKey = "widget_snapshot"

// MARK: - Shared Data Models

struct AppIntentCurrency: Codable {
    let code: String?
    let symbol: String?
}

struct AppIntentUpcomingPayment: Codable {
    let id: String?
    let title: String?
    let amount: Double?
    let dateText: String?
}

struct AppIntentSnapshot: Codable {
    let version: Int?
    let updatedAt: Int64?
    let currency: AppIntentCurrency?
    let balance: Double?
    let monthlyIncome: Double?
    let monthlyExpense: Double?
    let monthlyExpenseCount: Int?
    let currentMonthRangeText: String?
    let upcomingPayments: [AppIntentUpcomingPayment]?
    let outstandingReceivable: Double?
    let outstandingPayable: Double?
    let isAppLocked: Bool?
}

// MARK: - Shared Helper

@available(iOS 16.0, *)
final class FinLensHandoffManager {
    static let shared = FinLensHandoffManager()
    
    func getAppGroupURL() -> URL? {
        return FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: appGroupId)
    }
    
    func getSnapshot() -> AppIntentSnapshot? {
        guard let userDefaults = UserDefaults(suiteName: appGroupId),
              let jsonString = userDefaults.string(forKey: widgetSnapshotKey),
              let data = jsonString.data(using: .utf8) else {
            return nil
        }
        return try? JSONDecoder().decode(AppIntentSnapshot.self, from: data)
    }
    
    @discardableResult
    func recordPendingAction(source: String, action: String, payload: [String: Any]) -> Bool {
        guard let groupURL = getAppGroupURL() else { return false }
        let fileURL = groupURL.appendingPathComponent(pendingActionsFile)
        
        var actions: [[String: Any]] = []
        if FileManager.default.fileExists(atPath: fileURL.path) {
            if let data = try? Data(contentsOf: fileURL),
               let existing = try? JSONSerialization.jsonObject(with: data, options: []) as? [[String: Any]] {
                actions = existing
            }
        }
        
        let newAction: [String: Any] = [
            "id": UUID().uuidString,
            "source": source,
            "action": action,
            "payload": payload,
            "status": "pending",
            "createdAt": Int64(Date().timeIntervalSince1970 * 1000)
        ]
        
        actions.append(newAction)
        
        do {
            let data = try JSONSerialization.data(withJSONObject: actions, options: [])
            try data.write(to: fileURL)
            return true
        } catch {
            print("FinLensHandoffManager: Failed to write pending action: \(error)")
            return false
        }
    }
    
    func formatCurrency(amount: Double, symbol: String = "₹") -> String {
        let formatter = NumberFormatter()
        formatter.numberStyle = .decimal
        formatter.maximumFractionDigits = 2
        formatter.minimumFractionDigits = 0
        let formatted = formatter.string(from: NSNumber(value: amount)) ?? String(format: "%.0f", amount)
        return "\(symbol)\(formatted)"
    }
}

// MARK: - 1. Log Expense Intent

@available(iOS 16.0, *)
struct LogExpenseIntent: AppIntent {
    static var title: LocalizedStringResource = "Log Expense"
    static var description = IntentDescription("Log an expense transaction in FinLens.")
    static var openAppWhenRun: Bool = true

    @Parameter(title: "Amount")
    var amount: Double?

    @Parameter(title: "Category")
    var category: String?

    @Parameter(title: "Note")
    var note: String?

    @Parameter(title: "Merchant")
    var merchant: String?

    @MainActor
    func perform() async throws -> some IntentResult & ProvidesDialog {
        var payload: [String: Any] = [:]
        if let amount = amount { payload["amount"] = amount }
        if let category = category { payload["category"] = category }
        if let note = note { payload["note"] = note }
        if let merchant = merchant { payload["merchant"] = merchant }
        
        FinLensHandoffManager.shared.recordPendingAction(
            source: "shortcut",
            action: "add-expense",
            payload: payload
        )
        
        if let amount = amount {
            let sym = FinLensHandoffManager.shared.getSnapshot()?.currency?.symbol ?? "₹"
            let formatted = FinLensHandoffManager.shared.formatCurrency(amount: amount, symbol: sym)
            return .result(dialog: "Opening FinLens to log expense of \(formatted).")
        }
        
        return .result(dialog: "Opening FinLens to log your expense.")
    }
}

// MARK: - 2. Log Income Intent

@available(iOS 16.0, *)
struct LogIncomeIntent: AppIntent {
    static var title: LocalizedStringResource = "Log Income"
    static var description = IntentDescription("Log an income transaction in FinLens.")
    static var openAppWhenRun: Bool = true

    @Parameter(title: "Amount")
    var amount: Double?

    @Parameter(title: "Category")
    var category: String?

    @Parameter(title: "Source")
    var source: String?

    @Parameter(title: "Note")
    var note: String?

    @MainActor
    func perform() async throws -> some IntentResult & ProvidesDialog {
        var payload: [String: Any] = [:]
        if let amount = amount { payload["amount"] = amount }
        if let category = category { payload["category"] = category }
        if let source = source { payload["source"] = source }
        if let note = note { payload["note"] = note }
        
        FinLensHandoffManager.shared.recordPendingAction(
            source: "shortcut",
            action: "add-income",
            payload: payload
        )
        
        if let amount = amount {
            let sym = FinLensHandoffManager.shared.getSnapshot()?.currency?.symbol ?? "₹"
            let formatted = FinLensHandoffManager.shared.formatCurrency(amount: amount, symbol: sym)
            return .result(dialog: "Opening FinLens to log income of \(formatted).")
        }
        
        return .result(dialog: "Opening FinLens to log your income.")
    }
}

// MARK: - 3. This Month's Spending Intent

@available(iOS 16.0, *)
struct ThisMonthsSpendingIntent: AppIntent {
    static var title: LocalizedStringResource = "This Month's Spending"
    static var description = IntentDescription("Check how much you have spent this month in FinLens.")
    static var openAppWhenRun: Bool = false

    func perform() async throws -> some IntentResult & ProvidesDialog {
        guard let snapshot = FinLensHandoffManager.shared.getSnapshot() else {
            return .result(dialog: "FinLens data is not available yet. Please open FinLens once to update.")
        }
        
        if snapshot.isAppLocked == true {
            return .result(dialog: "FinLens is locked. Please open the app to view your spending.")
        }
        
        let sym = snapshot.currency?.symbol ?? "₹"
        let expense = snapshot.monthlyExpense ?? 0
        let formatted = FinLensHandoffManager.shared.formatCurrency(amount: expense, symbol: sym)
        let count = snapshot.monthlyExpenseCount ?? 0
        let dateRange = snapshot.currentMonthRangeText ?? "this month"
        
        if expense == 0 && count == 0 {
            return .result(dialog: "You have not recorded any expenses yet for \(dateRange).")
        }
        
        return .result(dialog: "You have spent \(formatted) this month across \(count) transactions (\(dateRange)).")
    }
}

// MARK: - 4. Upcoming Payments Intent

@available(iOS 16.0, *)
struct UpcomingPaymentsIntent: AppIntent {
    static var title: LocalizedStringResource = "Upcoming Payments"
    static var description = IntentDescription("Check upcoming recurring bills and scheduled payments in FinLens.")
    static var openAppWhenRun: Bool = false

    func perform() async throws -> some IntentResult & ProvidesDialog {
        guard let snapshot = FinLensHandoffManager.shared.getSnapshot() else {
            return .result(dialog: "FinLens data is not available yet. Please open FinLens once to update.")
        }
        
        if snapshot.isAppLocked == true {
            return .result(dialog: "FinLens is locked. Please open the app to view upcoming payments.")
        }
        
        let payments = snapshot.upcomingPayments ?? []
        let sym = snapshot.currency?.symbol ?? "₹"
        
        if payments.isEmpty {
            return .result(dialog: "You have no upcoming payments scheduled in the next 7 days.")
        }
        
        let total = payments.reduce(0.0) { $0 + ($1.amount ?? 0) }
        let totalFormatted = FinLensHandoffManager.shared.formatCurrency(amount: total, symbol: sym)
        
        let firstFew = payments.prefix(2).compactMap { p -> String? in
            guard let title = p.title, let amount = p.amount, let dateText = p.dateText else { return nil }
            let amtStr = FinLensHandoffManager.shared.formatCurrency(amount: amount, symbol: sym)
            return "\(title) (\(amtStr), \(dateText))"
        }.joined(separator: ", ")
        
        return .result(dialog: "You have \(payments.count) upcoming payments totaling \(totalFormatted): \(firstFew).")
    }
}

// MARK: - 5. Outstanding Money Intent

@available(iOS 16.0, *)
struct OutstandingMoneyIntent: AppIntent {
    static var title: LocalizedStringResource = "Outstanding Money"
    static var description = IntentDescription("Check money owed to you and money you owe to others in FinLens.")
    static var openAppWhenRun: Bool = false

    func perform() async throws -> some IntentResult & ProvidesDialog {
        guard let snapshot = FinLensHandoffManager.shared.getSnapshot() else {
            return .result(dialog: "FinLens data is not available yet. Please open FinLens once to update.")
        }
        
        if snapshot.isAppLocked == true {
            return .result(dialog: "FinLens is locked. Please open the app to view outstanding balances.")
        }
        
        let sym = snapshot.currency?.symbol ?? "₹"
        let receivable = snapshot.outstandingReceivable ?? 0
        let payable = snapshot.outstandingPayable ?? 0
        
        let recFormatted = FinLensHandoffManager.shared.formatCurrency(amount: receivable, symbol: sym)
        let payFormatted = FinLensHandoffManager.shared.formatCurrency(amount: payable, symbol: sym)
        
        if receivable == 0 && payable == 0 {
            return .result(dialog: "You have no outstanding balances with anyone right now.")
        }
        
        return .result(dialog: "You should receive \(recFormatted), and you need to pay \(payFormatted).")
    }
}

// MARK: - Reusable Quick Log Intent (for Back Tap & Siri)

@available(iOS 16.0, *)
struct QuickLogIntent: AppIntent {
    static var title: LocalizedStringResource = "Quick Log"
    static var description = IntentDescription("Quickly log an expense or income with text, Siri, or Back Tap.")
    static var openAppWhenRun: Bool = true

    @Parameter(title: "Text", description: "e.g. Spent 250 on lunch, or Received 5000 salary")
    var text: String?

    @Parameter(title: "Type", description: "expense or income")
    var type: String?

    @Parameter(title: "Amount")
    var amount: Double?

    @Parameter(title: "Category")
    var category: String?

    @Parameter(title: "Note")
    var note: String?

    @MainActor
    func perform() async throws -> some IntentResult & ProvidesDialog {
        var payload: [String: Any] = [:]
        if let text = text { payload["text"] = text }
        if let type = type { payload["type"] = type }
        if let amount = amount { payload["amount"] = amount }
        if let category = category { payload["category"] = category }
        if let note = note { payload["note"] = note }
        
        FinLensHandoffManager.shared.recordPendingAction(
            source: "shortcut",
            action: "quick-log",
            payload: payload
        )
        
        return .result(dialog: "Opening FinLens Quick Log.")
    }
}

// MARK: - Reusable Financial Message Processor Intent (for SMS & Notifications)

@available(iOS 16.0, *)
struct ProcessFinancialMessageIntent: AppIntent {
    static var title: LocalizedStringResource = "Process Financial Message"
    static var description = IntentDescription("Extracts transaction details from a bank SMS or payment notification.")
    static var openAppWhenRun: Bool = false

    @Parameter(title: "Message Text")
    var messageText: String

    @Parameter(title: "Sender")
    var sender: String?

    @Parameter(title: "Source")
    var source: String?

    func perform() async throws -> some IntentResult & ProvidesDialog {
        var payload: [String: Any] = [
            "messageText": messageText,
            "receivedAt": Int64(Date().timeIntervalSince1970 * 1000)
        ]
        if let sender = sender { payload["sender"] = sender }
        if let source = source { payload["source"] = source }
        
        FinLensHandoffManager.shared.recordPendingAction(
            source: "shortcut",
            action: "process-message",
            payload: payload
        )
        
        return .result(dialog: "FinLens queued the message for transaction processing.")
    }
}

// MARK: - App Shortcuts Provider

@available(iOS 16.0, *)
struct FinLensShortcutsProvider: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: LogExpenseIntent(),
            phrases: [
                "Log an expense with \(.applicationName)",
                "Add an expense in \(.applicationName)",
                "Record an expense with \(.applicationName)"
            ],
            shortTitle: "Log Expense",
            systemImageName: "cart.fill"
        )
        AppShortcut(
            intent: LogIncomeIntent(),
            phrases: [
                "Log income with \(.applicationName)",
                "Add income in \(.applicationName)",
                "Record income with \(.applicationName)"
            ],
            shortTitle: "Log Income",
            systemImageName: "arrow.down.circle.fill"
        )
        AppShortcut(
            intent: ThisMonthsSpendingIntent(),
            phrases: [
                "Check this month's spending with \(.applicationName)",
                "How much have I spent this month with \(.applicationName)"
            ],
            shortTitle: "This Month's Spending",
            systemImageName: "chart.pie.fill"
        )
        AppShortcut(
            intent: UpcomingPaymentsIntent(),
            phrases: [
                "Show upcoming payments with \(.applicationName)",
                "What payments are coming up with \(.applicationName)"
            ],
            shortTitle: "Upcoming Payments",
            systemImageName: "calendar.badge.clock"
        )
        AppShortcut(
            intent: OutstandingMoneyIntent(),
            phrases: [
                "Check outstanding money with \(.applicationName)",
                "How much money is outstanding in \(.applicationName)"
            ],
            shortTitle: "Outstanding Money",
            systemImageName: "person.2.fill"
        )
    }
}
