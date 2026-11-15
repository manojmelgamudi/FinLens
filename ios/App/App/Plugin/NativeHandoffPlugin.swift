import Foundation
import Capacitor

@objc(NativeHandoffPlugin)
public class NativeHandoffPlugin: CAPPlugin {
    
    private let groupIdentifier = "group.com.finlens.app"
    private let actionsFileName = "pending_actions.json"

    override public func load() {
        DispatchQueue.main.async {
            self.bridge?.webView?.scrollView.bounces = false
            self.bridge?.webView?.scrollView.alwaysBounceVertical = false
            self.bridge?.webView?.scrollView.alwaysBounceHorizontal = false
        }
    }
    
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
                            // We purposefully do NOT delete the associated payload files here.
                            // React Router takes a few milliseconds to mount the destination view,
                            // and if we delete the file now, it will be gone before the view can read it.
                            // The React side will clean up the files using Capacitor Filesystem once read.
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
