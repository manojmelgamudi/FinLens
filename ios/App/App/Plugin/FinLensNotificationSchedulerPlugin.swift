import Foundation
import Capacitor
import UserNotifications

@objc(FinLensNotificationSchedulerPlugin)
public class FinLensNotificationSchedulerPlugin: CAPPlugin, UNUserNotificationCenterDelegate {
    
    private let categoryIdentifier = "FINLENS_PAYMENT_REMINDER"
    private let actionOpen = "OPEN_ACTION"
    private let actionMarkPaid = "MARK_PAID_ACTION"

    public override func load() {
        UNUserNotificationCenter.current().delegate = self
        registerNotificationCategories()
    }
    
    private func registerNotificationCategories() {
        let openAction = UNNotificationAction(
            identifier: actionOpen,
            title: "Open",
            options: .foreground
        )
        
        let markPaidAction = UNNotificationAction(
            identifier: actionMarkPaid,
            title: "Mark Paid",
            options: .foreground
        )
        
        let category = UNNotificationCategory(
            identifier: categoryIdentifier,
            actions: [openAction, markPaidAction],
            intentIdentifiers: [],
            options: []
        )
        
        UNUserNotificationCenter.current().setNotificationCategories([category])
    }

    public func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        didReceive response: UNNotificationResponse,
        withCompletionHandler completionHandler: @escaping () -> Void
    ) {
        let userInfo = response.notification.request.content.userInfo
        let paymentId = userInfo["paymentId"] as? String ?? ""
        let route = userInfo["route"] as? String ?? ""
        
        var action = "tap"
        if response.actionIdentifier == actionOpen {
            action = "open"
        } else if response.actionIdentifier == actionMarkPaid {
            action = "mark_paid"
        }
        
        self.notifyListeners("paymentNotificationAction", data: [
            "action": action,
            "paymentId": paymentId,
            "route": route
        ])
        
        completionHandler()
    }
    
    public func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        completionHandler([.alert, .sound, .badge])
    }
    
    @objc func requestPermission(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { granted, error in
            if let error = error {
                call.reject(error.localizedDescription)
            } else {
                call.resolve(["granted": granted])
            }
        }
    }
    
    @objc func getPermissionStatus(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().getNotificationSettings { settings in
            var status = "notDetermined"
            switch settings.authorizationStatus {
            case .authorized, .provisional, .ephemeral:
                status = "authorized"
            case .denied:
                status = "denied"
            case .notDetermined:
                status = "notDetermined"
            @unknown default:
                status = "notDetermined"
            }
            call.resolve(["status": status])
        }
    }
    
    @objc func openNotificationSettings(_ call: CAPPluginCall) {
        guard let settingsUrl = URL(string: UIApplication.openSettingsURLString) else {
            call.reject("Settings URL not found")
            return
        }

        DispatchQueue.main.async {
            let sharedSelector = NSSelectorFromString("sharedApplication")
            if UIApplication.responds(to: sharedSelector),
               let app = UIApplication.perform(sharedSelector)?.takeUnretainedValue() as? UIApplication {
                if app.canOpenURL(settingsUrl) {
                    app.open(settingsUrl, completionHandler: { success in
                        call.resolve(["success": success])
                    })
                } else {
                    call.reject("Cannot open settings URL")
                }
            } else {
                call.reject("Not supported in app extension")
            }
        }
    }
    
    @objc func reconcilePaymentReminders(_ call: CAPPluginCall) {
        guard let payments = call.getArray("payments", [String: Any].self) else {
            call.reject("Missing payments array")
            return
        }
        
        let settings = call.getObject("settings") ?? [:]
        let reminders3Days = settings["paymentReminders3Days"] as? Bool ?? false
        let reminders1Day = settings["paymentReminders1Day"] as? Bool ?? false
        let remindersToday = settings["paymentRemindersToday"] as? Bool ?? false
        let reminders1Hour = settings["paymentReminders1Hour"] as? Bool ?? false
        let paymentRemindersEnabled = settings["paymentReminders"] as? Bool ?? true
        
        if !paymentRemindersEnabled || (!reminders3Days && !reminders1Day && !remindersToday && !reminders1Hour) {
            cancelAllScheduled(call)
            return
        }
        
        var expectedRequests = [UNNotificationRequest]()
        let calendar = Calendar.current
        let today = calendar.startOfDay(for: Date())
        
        for p in payments {
            guard let paymentId = p["id"] as? String,
                  let title = p["title"] as? String,
                  let amountText = p["amountText"] as? String,
                  let dueDateStr = p["dueDateYMD"] as? String else {
                continue
            }
            let route = p["route"] as? String ?? ""
            let sourceType = p["sourceType"] as? String ?? ""
            let dueDateISO = p["dueDateISO"] as? String ?? ""
            let hasExactTime = p["hasExactTime"] as? Bool ?? false
            
            let parts = dueDateStr.split(separator: "-").compactMap { Int($0) }
            if parts.count != 3 { continue }
            
            var components = DateComponents()
            components.year = parts[0]
            components.month = parts[1]
            components.day = parts[2]
            
            guard let dueDate = calendar.date(from: components) else { continue }
            let daysDiff = calendar.dateComponents([.day], from: today, to: dueDate).day ?? -1
            
            if daysDiff < 0 { continue }
            
            if reminders3Days && daysDiff >= 3 {
                if let req = buildRequest(paymentId: paymentId, title: "Upcoming payment", body: "\(title) · \(amountText)\nDue in 3 days", daysBefore: 3, originalDate: dueDate, route: route, sourceType: sourceType) {
                    expectedRequests.append(req)
                }
            }
            
            if reminders1Day && daysDiff >= 1 {
                if let req = buildRequest(paymentId: paymentId, title: "Payment tomorrow", body: "\(title) · \(amountText)\nDue tomorrow", daysBefore: 1, originalDate: dueDate, route: route, sourceType: sourceType) {
                    expectedRequests.append(req)
                }
            }
            
            if remindersToday && daysDiff >= 0 {
                if let req = buildRequest(paymentId: paymentId, title: "Payment due today", body: "\(title) · \(amountText)\nDue today", daysBefore: 0, originalDate: dueDate, route: route, sourceType: sourceType) {
                    expectedRequests.append(req)
                }
            }
            
            if reminders1Hour && hasExactTime {
                let formatter = ISO8601DateFormatter()
                formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
                var exactDate = formatter.date(from: dueDateISO)
                if exactDate == nil {
                    // fallback without fractional seconds
                    formatter.formatOptions = [.withInternetDateTime]
                    exactDate = formatter.date(from: dueDateISO)
                }
                
                if let exactDate = exactDate {
                    if let req = build1HourRequest(paymentId: paymentId, title: "Payment due in 1 hour", titleBase: title, amountText: amountText, exactDate: exactDate, route: route, sourceType: sourceType) {
                        expectedRequests.append(req)
                    }
                }
            }
        }
        
        UNUserNotificationCenter.current().getPendingNotificationRequests { pendingRequests in
            let pendingIds = Set(pendingRequests.map { $0.identifier })
            let expectedMap = Dictionary(uniqueKeysWithValues: expectedRequests.map { ($0.identifier, $0) })
            
            let toCancel = pendingRequests.filter { expectedMap[$0.identifier] == nil }
            let toAdd = expectedRequests.filter { !pendingIds.contains($0.identifier) }
            
            if !toCancel.isEmpty {
                UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: toCancel.map { $0.identifier })
            }
            
            for req in toAdd {
                UNUserNotificationCenter.current().add(req) { error in
                    if let err = error {
                        print("[FinLensNotificationSchedulerPlugin] Failed to schedule \(req.identifier): \(err)")
                    }
                }
            }
            
            call.resolve(["added": toAdd.count, "removed": toCancel.count, "totalExpected": expectedRequests.count])
        }
    }
    
    private func cancelAllScheduled(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().removeAllPendingNotificationRequests()
        call.resolve(["success": true])
    }
    
    private func buildRequest(paymentId: String, title: String, body: String, daysBefore: Int, originalDate: Date, route: String, sourceType: String) -> UNNotificationRequest? {
        let calendar = Calendar.current
        guard let scheduleDate = calendar.date(byAdding: .day, value: -daysBefore, to: originalDate) else {
            return nil
        }
        
        var dateComponents = calendar.dateComponents([.year, .month, .day], from: scheduleDate)
        dateComponents.hour = 9
        dateComponents.minute = 0
        dateComponents.second = 0
        
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = .default
        content.categoryIdentifier = categoryIdentifier
        content.userInfo = [
            "paymentId": paymentId,
            "route": route,
            "sourceType": sourceType
        ]
        
        let trigger = UNCalendarNotificationTrigger(dateMatching: dateComponents, repeats: false)
        
        let originalYMD = "\(calendar.component(.year, from: originalDate))-\(String(format: "%02d", calendar.component(.month, from: originalDate)))-\(String(format: "%02d", calendar.component(.day, from: originalDate)))"
        
        let strDays = daysBefore == 0 ? "today" : (daysBefore == 1 ? "1d" : "\(daysBefore)d")
        let identifier = "payment-reminder-\(paymentId)-\(originalYMD)-\(strDays)"
        
        return UNNotificationRequest(identifier: identifier, content: content, trigger: trigger)
    }
    
    private func build1HourRequest(paymentId: String, title: String, titleBase: String, amountText: String, exactDate: Date, route: String, sourceType: String) -> UNNotificationRequest? {
        let calendar = Calendar.current
        guard let scheduleDate = calendar.date(byAdding: .hour, value: -1, to: exactDate) else {
            return nil
        }
        
        // Ensure it's in the future
        if scheduleDate <= Date() {
            return nil
        }
        
        let dateComponents = calendar.dateComponents([.year, .month, .day, .hour, .minute, .second], from: scheduleDate)
        
        let content = UNMutableNotificationContent()
        content.title = title
        
        let df = DateFormatter()
        df.timeStyle = .short
        df.dateStyle = .none
        let timeStr = df.string(from: exactDate)
        
        content.body = "\(titleBase) · \(amountText)\nDue at \(timeStr)"
        content.sound = .default
        content.categoryIdentifier = categoryIdentifier
        content.userInfo = [
            "paymentId": paymentId,
            "route": route,
            "sourceType": sourceType
        ]
        
        let trigger = UNCalendarNotificationTrigger(dateMatching: dateComponents, repeats: false)
        
        let originalYMD = "\(calendar.component(.year, from: exactDate))-\(String(format: "%02d", calendar.component(.month, from: exactDate)))-\(String(format: "%02d", calendar.component(.day, from: exactDate)))"
        
        let identifier = "payment-reminder-\(paymentId)-\(originalYMD)-1h"
        
        return UNNotificationRequest(identifier: identifier, content: content, trigger: trigger)
    }
}
