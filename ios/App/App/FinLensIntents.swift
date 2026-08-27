import AppIntents
import Foundation
import UIKit

// MARK: - Shared Helpers

let appGroupID = "group.com.finlens.app"
let actionsKey = "pendingNativeActions"
let urlScheme = "finlens://import"

func saveHandoffPayload(action: String, payload: [String: Any]) {
    guard let defaults = UserDefaults(suiteName: appGroupID) else { return }
    var actions = defaults.array(forKey: actionsKey) as? [[String: Any]] ?? []
    
    let handoff: [String: Any] = [
        "id": UUID().uuidString,
        "source": "shortcut",
        "action": action,
        "createdAt": Date().timeIntervalSince1970 * 1000,
        "status": "pending",
        "payload": payload
    ]
    
    actions.append(handoff)
    defaults.set(actions, forKey: actionsKey)
}

// MARK: - App Intents

struct OpenFinLensIntent: AppIntent {
    static let title: LocalizedStringResource = "Open FinLens"
    static let description: IntentDescription = "Opens the FinLens app safely."
    static let openAppWhenRun: Bool = true
    
    func perform() async throws -> some IntentResult {
        saveHandoffPayload(action: "open-app", payload: [:])
        return .result()
    }
}

struct AddExpenseIntent: AppIntent {
    static let title: LocalizedStringResource = "Add Expense to FinLens"
    static let description: IntentDescription = "Adds a new expense to FinLens."
    static let openAppWhenRun: Bool = true
    
    @Parameter(title: "Amount")
    var amount: Double
    
    @Parameter(title: "Category", description: "Optional category like Food or Transport")
    var category: String?
    
    @Parameter(title: "Note", description: "Optional note or description")
    var note: String?
    
    @Parameter(title: "Date", description: "Optional date of the expense")
    var date: Date?
    
    func perform() async throws -> some IntentResult {
        if amount <= 0 {
            throw error("Amount must be greater than zero.")
        }
        
        var payload: [String: Any] = ["amount": amount]
        if let category = category { payload["category"] = category }
        if let note = note { payload["note"] = note }
        if let date = date { 
            // ISO8601 string representation
            let formatter = ISO8601DateFormatter()
            payload["date"] = formatter.string(from: date)
        }
        
        saveHandoffPayload(action: "add-expense", payload: payload)
        return .result()
    }
    
    private func error(_ message: String) -> Error {
        return NSError(domain: "FinLensIntentError", code: 1, userInfo: [NSLocalizedDescriptionKey: message])
    }
}

struct AddIncomeIntent: AppIntent {
    static let title: LocalizedStringResource = "Add Income to FinLens"
    static let description: IntentDescription = "Adds new income to FinLens."
    static let openAppWhenRun: Bool = true
    
    @Parameter(title: "Amount")
    var amount: Double
    
    @Parameter(title: "Category", description: "Optional category like Salary or Refund")
    var category: String?
    
    @Parameter(title: "Note", description: "Optional note or description")
    var note: String?
    
    @Parameter(title: "Date", description: "Optional date of the income")
    var date: Date?
    
    func perform() async throws -> some IntentResult {
        if amount <= 0 {
            throw error("Amount must be greater than zero.")
        }
        
        var payload: [String: Any] = ["amount": amount]
        if let category = category { payload["category"] = category }
        if let note = note { payload["note"] = note }
        if let date = date { 
            let formatter = ISO8601DateFormatter()
            payload["date"] = formatter.string(from: date)
        }
        
        saveHandoffPayload(action: "add-income", payload: payload)
        return .result()
    }
    
    private func error(_ message: String) -> Error {
        return NSError(domain: "FinLensIntentError", code: 1, userInfo: [NSLocalizedDescriptionKey: message])
    }
}

struct ImportTransactionIntent: AppIntent {
    static let title: LocalizedStringResource = "Import Transaction in FinLens"
    static let description: IntentDescription = "Opens the AI Import screen in FinLens."
    static let openAppWhenRun: Bool = true
    
    func perform() async throws -> some IntentResult {
        saveHandoffPayload(action: "open-ai-import", payload: [:])
        return .result()
    }
}

struct OpenTransactionsIntent: AppIntent {
    static let title: LocalizedStringResource = "Open Transactions in FinLens"
    static let description: IntentDescription = "Opens the timeline transactions view in FinLens."
    static let openAppWhenRun: Bool = true
    
    func perform() async throws -> some IntentResult {
        saveHandoffPayload(action: "open-transactions", payload: [:])
        return .result()
    }
}
