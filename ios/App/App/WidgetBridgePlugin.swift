import Foundation
import Capacitor
import WidgetKit

@objc(WidgetBridgePlugin)
public class WidgetBridgePlugin: CAPPlugin {
    
    @objc func updateWidgetSnapshot(_ call: CAPPluginCall) {
        guard let snapshotJSON = call.getString("snapshot") else {
            call.reject("Must provide snapshot JSON string")
            return
        }
        
        guard let defaults = UserDefaults(suiteName: "group.com.finlens.app") else {
            call.reject("Could not access App Group UserDefaults")
            return
        }
        
        defaults.set(snapshotJSON, forKey: "widgetSnapshot")
        defaults.synchronize()
        
        if #available(iOS 14.0, *) {
            WidgetCenter.shared.reloadAllTimelines()
        }
        
        call.resolve()
    }
}
