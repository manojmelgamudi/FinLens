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

@objc(NativeHandoffPlugin)
public class NativeHandoffPlugin: CAPPlugin {
    
    private let groupIdentifier = "group.com.finlens.app"
    private let actionsFileName = "pending_actions.json"
    
    @objc func getPendingNativeActions(_ call: CAPPluginCall) {
        let fileManager = FileManager.default
        guard let groupURL = fileManager.containerURL(forSecurityApplicationGroupIdentifier: groupIdentifier) else {
            call.resolve(["actions": []])
            return
        }
        
        let fileURL = groupURL.appendingPathComponent(actionsFileName)
        
        do {
            if fileManager.fileExists(atPath: fileURL.path) {
                let data = try Data(contentsOf: fileURL)
                if let actions = try JSONSerialization.jsonObject(with: data, options: []) as? [[String: Any]] {
                    call.resolve(["actions": actions])
                    return
                }
            }
        } catch {
            print("NativeHandoffPlugin: Error reading pending actions: \(error)")
        }
        
        call.resolve(["actions": []])
    }
    
    @objc func consumeNativeAction(_ call: CAPPluginCall) {
        guard let id = call.getString("id") else {
            call.resolve()
            return
        }
        updateActionStatus(id: id, status: "consumed")
        call.resolve()
    }
    
    @objc func markNativeActionProcessing(_ call: CAPPluginCall) {
        guard let id = call.getString("id") else {
            call.resolve()
            return
        }
        updateActionStatus(id: id, status: "processing")
        call.resolve()
    }
    
    @objc func clearConsumedNativeActions(_ call: CAPPluginCall) {
        let fileManager = FileManager.default
        guard let groupURL = fileManager.containerURL(forSecurityApplicationGroupIdentifier: groupIdentifier) else {
            call.resolve()
            return
        }
        
        let fileURL = groupURL.appendingPathComponent(actionsFileName)
        
        do {
            if fileManager.fileExists(atPath: fileURL.path) {
                let data = try Data(contentsOf: fileURL)
                if let actions = try JSONSerialization.jsonObject(with: data, options: []) as? [[String: Any]] {
                    
                    var newActions: [[String: Any]] = []
                    
                    for action in actions {
                        if let status = action["status"] as? String, status == "consumed" {
                            // Also cleanup associated files
                            if let payload = action["payload"] as? [String: Any] {
                                if let path = payload["path"] as? String {
                                    cleanupFile(path: path)
                                }
                                if let paths = payload["paths"] as? [String] {
                                    for p in paths {
                                        cleanupFile(path: p)
                                    }
                                }
                            }
                        } else {
                            newActions.append(action)
                        }
                    }
                    
                    let newData = try JSONSerialization.data(withJSONObject: newActions, options: [])
                    try newData.write(to: fileURL)
                }
            }
        } catch {
            print("NativeHandoffPlugin: Error clearing consumed actions: \(error)")
        }
        
        call.resolve()
    }
    
    private func updateActionStatus(id: String, status: String) {
        let fileManager = FileManager.default
        guard let groupURL = fileManager.containerURL(forSecurityApplicationGroupIdentifier: groupIdentifier) else { return }
        
        let fileURL = groupURL.appendingPathComponent(actionsFileName)
        
        do {
            if fileManager.fileExists(atPath: fileURL.path) {
                let data = try Data(contentsOf: fileURL)
                if var actions = try JSONSerialization.jsonObject(with: data, options: []) as? [[String: Any]] {
                    
                    var updated = false
                    for i in 0..<actions.count {
                        if let actionId = actions[i]["id"] as? String, actionId == id {
                            actions[i]["status"] = status
                            updated = true
                            break
                        }
                    }
                    
                    if updated {
                        let newData = try JSONSerialization.data(withJSONObject: actions, options: [])
                        try newData.write(to: fileURL)
                    }
                }
            }
        } catch {
            print("NativeHandoffPlugin: Error updating action status: \(error)")
        }
    }
    
    private func cleanupFile(path: String) {
        guard path.starts(with: "file://") else { return }
        if let url = URL(string: path) {
            try? FileManager.default.removeItem(at: url)
        }
    }
}
