#import <Foundation/Foundation.h>
#import <Capacitor/Capacitor.h>

CAP_PLUGIN(NativeHandoffPlugin, "NativeHandoff",
    CAP_PLUGIN_METHOD(getPendingNativeActions, CAPPluginReturnPromise);
    CAP_PLUGIN_METHOD(consumeNativeAction, CAPPluginReturnPromise);
    CAP_PLUGIN_METHOD(markNativeActionProcessing, CAPPluginReturnPromise);
    CAP_PLUGIN_METHOD(clearConsumedNativeActions, CAPPluginReturnPromise);
)
