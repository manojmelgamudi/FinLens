import Foundation
import Capacitor
import WidgetKit

@objc(WidgetBridgePlugin)
public class WidgetBridgePlugin: CAPPlugin {
    
    public override func load() {
        let userDefaults = UserDefaults(suiteName: "group.com.finlens.app")
        userDefaults?.set("{\"version\":1,\"updatedAt\":0,\"currency\":{\"code\":\"TST\",\"symbol\":\"T\"},\"balance\":777,\"monthlyIncome\":0,\"monthlyExpense\":0,\"recentTransactions\":[],\"upcomingPayments\":[]}", forKey: "widget_snapshot")
        userDefaults?.synchronize()
        if #available(iOS 14.0, *) {
            WidgetCenter.shared.reloadAllTimelines()
        }
    }
    
    @objc func updateWidgetSnapshot(_ call: CAPPluginCall) {
        guard let snapshot = call.getString("snapshot") else {
            call.reject("Must provide snapshot data")
            return
        }
        
        let userDefaults = UserDefaults(suiteName: "group.com.finlens.app")
        userDefaults?.set(snapshot, forKey: "widget_snapshot")
        userDefaults?.synchronize()
        
        if #available(iOS 14.0, *) {
            WidgetCenter.shared.reloadAllTimelines()
        }
        
        call.resolve()
    }

    @objc func getPendingShare(_ call: CAPPluginCall) {
        let fileManager = FileManager.default
        guard let groupURL = fileManager.containerURL(forSecurityApplicationGroupIdentifier: "group.com.finlens.app") else {
            call.reject("App Group not found")
            return
        }
        
        let fileURL = groupURL.appendingPathComponent("PendingShare.jpg")
        
        if fileManager.fileExists(atPath: fileURL.path) {
            do {
                let data = try Data(contentsOf: fileURL)
                let base64String = data.base64EncodedString()
                
                // Delete after reading
                try fileManager.removeItem(at: fileURL)
                
                call.resolve([
                    "data": base64String
                ])
            } catch {
                call.reject("Failed to read pending share file: \(error.localizedDescription)")
            }
        } else {
            call.reject("No pending share file found")
        }
    }
}
