#import <Foundation/Foundation.h>
#import <Capacitor/Capacitor.h>

CAP_PLUGIN(FinLensBiometricPlugin, "FinLensBiometric",
    CAP_PLUGIN_METHOD(checkCapabilities, CAPPluginReturnPromise);
    CAP_PLUGIN_METHOD(enableBiometric, CAPPluginReturnPromise);
    CAP_PLUGIN_METHOD(authenticate, CAPPluginReturnPromise);
    CAP_PLUGIN_METHOD(disableBiometric, CAPPluginReturnPromise);
    CAP_PLUGIN_METHOD(setPrivacyScreen, CAPPluginReturnPromise);
)
