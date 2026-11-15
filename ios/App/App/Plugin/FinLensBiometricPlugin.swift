import Foundation
import Capacitor
import LocalAuthentication

@objc(FinLensBiometricPlugin)
public class FinLensBiometricPlugin: CAPPlugin {
    
    @objc func checkCapabilities(_ call: CAPPluginCall) {
        let context = LAContext()
        var error: NSError?
        
        // LAPolicy.deviceOwnerAuthentication allows Biometrics (Face ID / Touch ID) or iPhone Passcode/PIN
        if context.canEvaluatePolicy(.deviceOwnerAuthentication, error: &error) {
            call.resolve(["status": "SUCCESS"])
        } else {
            let status: String
            if let laError = error as? LAError {
                switch laError.code {
                case .biometryNotAvailable:
                    status = "NO_HARDWARE"
                case .biometryNotEnrolled:
                    status = "NONE_ENROLLED"
                case .passcodeNotSet:
                    status = "NONE_ENROLLED"
                default:
                    status = "UNSUPPORTED"
                }
            } else {
                status = "UNSUPPORTED"
            }
            call.resolve(["status": status])
        }
    }
    
    @objc func enableBiometric(_ call: CAPPluginCall) {
        let context = LAContext()
        context.localizedCancelTitle = "Cancel"
        
        let reason = "Verify with Face ID or iPhone Passcode to enable App Lock."
        
        context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: reason) { success, error in
            DispatchQueue.main.async {
                if success {
                    call.resolve()
                } else {
                    let errMsg = error?.localizedDescription ?? "Authentication failed"
                    call.reject(errMsg)
                }
            }
        }
    }
    
    @objc func authenticate(_ call: CAPPluginCall) {
        let context = LAContext()
        context.localizedCancelTitle = "Cancel"
        
        let reason = "Unlock FinLens with Face ID or iPhone Passcode."
        
        context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: reason) { success, error in
            DispatchQueue.main.async {
                if success {
                    call.resolve(["token": "unlocked"])
                } else {
                    let errMsg = error?.localizedDescription ?? "Authentication failed"
                    call.reject(errMsg)
                }
            }
        }
    }
    
    @objc func disableBiometric(_ call: CAPPluginCall) {
        call.resolve()
    }
    
    @objc func setPrivacyScreen(_ call: CAPPluginCall) {
        call.resolve()
    }
}
