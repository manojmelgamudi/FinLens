#import <Capacitor/Capacitor.h>

CAP_PLUGIN(WidgetBridgePlugin, "WidgetBridge",
           CAP_PLUGIN_METHOD(updateWidgetSnapshot, CAPPluginReturnPromise);
           CAP_PLUGIN_METHOD(getPendingShare, CAPPluginReturnPromise);
           CAP_PLUGIN_METHOD(getPendingNativeActions, CAPPluginReturnPromise);
           CAP_PLUGIN_METHOD(consumeNativeAction, CAPPluginReturnPromise);
           CAP_PLUGIN_METHOD(markNativeActionProcessing, CAPPluginReturnPromise);
           CAP_PLUGIN_METHOD(clearConsumedNativeActions, CAPPluginReturnPromise);
)

CAP_PLUGIN(NativeHandoffPlugin, "NativeHandoff",
           CAP_PLUGIN_METHOD(getPendingNativeActions, CAPPluginReturnPromise);
           CAP_PLUGIN_METHOD(consumeNativeAction, CAPPluginReturnPromise);
           CAP_PLUGIN_METHOD(markNativeActionProcessing, CAPPluginReturnPromise);
           CAP_PLUGIN_METHOD(clearConsumedNativeActions, CAPPluginReturnPromise);
)
