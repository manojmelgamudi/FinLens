import Foundation
import Capacitor

@objc(NativeHandoffPlugin)
public class NativeHandoffPlugin: CAPPlugin {
    let appGroupID = "group.com.finlens.app"
    let actionsKey = "pendingNativeActions"
    
    @objc func getPendingNativeActions(_ call: CAPPluginCall) {
        guard let defaults = UserDefaults(suiteName: appGroupID) else {
            call.resolve(["actions": []])
            return
        }
        
        let actions = defaults.array(forKey: actionsKey) as? [[String: Any]] ?? []
        call.resolve(["actions": actions])
    }
    
    @objc func consumeNativeAction(_ call: CAPPluginCall) {
        guard let id = call.getString("id"),
              let defaults = UserDefaults(suiteName: appGroupID) else {
            call.reject("Must provide an action ID")
            return
        }
        
        updateActionStatus(id: id, status: "consumed", defaults: defaults)
        call.resolve()
    }
    
    @objc func markNativeActionProcessing(_ call: CAPPluginCall) {
        guard let id = call.getString("id"),
              let defaults = UserDefaults(suiteName: appGroupID) else {
            call.reject("Must provide an action ID")
            return
        }
        
        updateActionStatus(id: id, status: "processing", defaults: defaults)
        call.resolve()
    }
    
    private func updateActionStatus(id: String, status: String, defaults: UserDefaults) {
        var actions = defaults.array(forKey: actionsKey) as? [[String: Any]] ?? []
        var updated = false
        
        for i in 0..<actions.count {
            if let actionId = actions[i]["id"] as? String, actionId == id {
                actions[i]["status"] = status
                if status == "consumed" {
                    actions[i]["consumedAt"] = Date().timeIntervalSince1970 * 1000
                }
                updated = true
                break
            }
        }
        
        if updated {
            defaults.set(actions, forKey: actionsKey)
        }
    }
    
    @objc func clearConsumedNativeActions(_ call: CAPPluginCall) {
        guard let defaults = UserDefaults(suiteName: appGroupID) else {
            call.resolve()
            return
        }
        
        var actions = defaults.array(forKey: actionsKey) as? [[String: Any]] ?? []
        let originalCount = actions.count
        
        let now = Date().timeIntervalSince1970 * 1000
        let ONE_DAY_MS: Double = 24 * 60 * 60 * 1000
        
        // Remove actions that are consumed, OR pending/processing but older than 24h
        actions.removeAll { action in
            let status = action["status"] as? String ?? "pending"
            let createdAt = action["createdAt"] as? Double ?? now
            
            let isConsumed = (status == "consumed")
            let isStale = (now - createdAt > ONE_DAY_MS)
            
            if isConsumed || isStale {
                // Delete associated file if it exists
                if let payload = action["payload"] as? [String: Any],
                   let filePath = payload["path"] as? String {
                    deleteSharedFile(at: filePath)
                }
                return true
            }
            
            return false
        }
        
        if actions.count != originalCount {
            defaults.set(actions, forKey: actionsKey)
        }
        
        call.resolve()
    }
    
    private func deleteSharedFile(at path: String) {
        // Only attempt to delete if the path starts with our shared container
        guard let containerURL = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: appGroupID) else { return }
        
        if path.hasPrefix(containerURL.path) {
            do {
                try FileManager.default.removeItem(atPath: path)
            } catch {
                print("NativeHandoffPlugin: Failed to delete shared file \(error)")
            }
        }
    }
}
