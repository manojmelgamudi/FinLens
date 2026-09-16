import Foundation
import Capacitor
import WidgetKit

@objc(WidgetBridgePlugin)
public class WidgetBridgePlugin: CAPPlugin {
    
    @objc func updateWidgetSnapshot(_ call: CAPPluginCall) {
        guard let snapshot = call.getString("snapshot") else {
            call.reject("Must provide snapshot data")
            return
        }
        
        let userDefaults = UserDefaults(suiteName: "group.com.saikiran.finlens")
        userDefaults?.set(snapshot, forKey: "widget_snapshot")
        userDefaults?.synchronize()
        
        if #available(iOS 14.0, *) {
            WidgetCenter.shared.reloadAllTimelines()
        }
        
        call.resolve()
    }
}
