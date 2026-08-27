import AppIntents

struct FinLensShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: AddExpenseIntent(),
            phrases: [
                "Add an expense to \(.applicationName)",
                "Add expense in \(.applicationName)",
                "Record expense in \(.applicationName)"
            ],
            shortTitle: "Add Expense",
            systemImageName: "minus.circle"
        )
        
        AppShortcut(
            intent: AddIncomeIntent(),
            phrases: [
                "Add income to \(.applicationName)",
                "Add income in \(.applicationName)",
                "Record income in \(.applicationName)"
            ],
            shortTitle: "Add Income",
            systemImageName: "plus.circle"
        )
        
        AppShortcut(
            intent: OpenFinLensIntent(),
            phrases: [
                "Open \(.applicationName)"
            ],
            shortTitle: "Open FinLens",
            systemImageName: "magnifyingglass"
        )
        
        AppShortcut(
            intent: ImportTransactionIntent(),
            phrases: [
                "Import transaction into \(.applicationName)",
                "Scan receipt with \(.applicationName)"
            ],
            shortTitle: "Import Transaction",
            systemImageName: "sparkles.rectangle.stack"
        )
        
        AppShortcut(
            intent: OpenTransactionsIntent(),
            phrases: [
                "Open transactions in \(.applicationName)",
                "View history in \(.applicationName)"
            ],
            shortTitle: "Transactions",
            systemImageName: "list.bullet"
        )
    }
}
