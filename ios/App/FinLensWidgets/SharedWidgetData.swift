import Foundation
import SwiftUI
import WidgetKit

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
        if let userDefaults = UserDefaults(suiteName: "group.com.finlens.app") {
            if let jsonString = userDefaults.string(forKey: "widget_snapshot"), let data = jsonString.data(using: .utf8) {
                do {
                    let decoded = try JSONDecoder().decode(WidgetSnapshotData.self, from: data)
                    return decoded
                } catch {
                    return WidgetSnapshotData(
                        version: 1,
                        updatedAt: 0,
                        currency: WidgetCurrency(code: "ERR", symbol: "E"),
                        balance: 999,
                        monthlyIncome: 0,
                        monthlyExpense: 0,
                        recentTransactions: [],
                        upcomingPayments: [WidgetUpcomingPayment(id: "err", title: "Decode Error", amount: 0, dateText: "Error")]
                    )
                }
            } else {
                return WidgetSnapshotData(
                    version: 1,
                    updatedAt: 0,
                    currency: WidgetCurrency(code: "NIL", symbol: "?"),
                    balance: 404,
                    monthlyIncome: 0,
                    monthlyExpense: 0,
                    recentTransactions: [],
                    upcomingPayments: [WidgetUpcomingPayment(id: "err2", title: "No Snapshot Data", amount: 0, dateText: "Empty")]
                )
            }
        }
        
        // Empty data if real data isn't available
        return WidgetSnapshotData(
            version: 1,
            updatedAt: Int64(Date().timeIntervalSince1970 * 1000),
            currency: WidgetCurrency(code: "USD", symbol: "$"),
            balance: 0,
            monthlyIncome: 0,
            monthlyExpense: 0,
            recentTransactions: [],
            upcomingPayments: []
        )
    }
}

import SwiftUI

extension View {
    @ViewBuilder
    func applyFinLensBackground() -> some View {
        let gradient = LinearGradient(
            gradient: Gradient(colors: [Color(red: 0.145, green: 0.42, blue: 0.77), Color(red: 0.078, green: 0.6, blue: 0.71), Color(red: 0.075, green: 0.72, blue: 0.54)]),
            startPoint: .topLeading,
            endPoint: .bottomTrailing
        )
        
        if #available(iOS 17.0, *) {
            self.containerBackground(for: .widget) {
                gradient
            }
        } else {
            ZStack {
                gradient.edgesIgnoringSafeArea(.all)
                self
            }
        }
    }
}
