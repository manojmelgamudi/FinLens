#import <Foundation/Foundation.h>
#import <Capacitor/Capacitor.h>

CAP_PLUGIN(FinLensNotificationSchedulerPlugin, "FinLensNotificationSchedulerPlugin",
           CAP_PLUGIN_METHOD(requestPermission, CAPPluginReturnPromise);
           CAP_PLUGIN_METHOD(getPermissionStatus, CAPPluginReturnPromise);
           CAP_PLUGIN_METHOD(openNotificationSettings, CAPPluginReturnPromise);
           CAP_PLUGIN_METHOD(reconcilePaymentReminders, CAPPluginReturnPromise);
)
