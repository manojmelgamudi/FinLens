#import <Capacitor/Capacitor.h>

CAP_PLUGIN(WidgetBridgePlugin, "WidgetBridge",
           CAP_PLUGIN_METHOD(updateWidgetSnapshot, CAPPluginReturnPromise);
           CAP_PLUGIN_METHOD(getPendingShare, CAPPluginReturnPromise);
)
