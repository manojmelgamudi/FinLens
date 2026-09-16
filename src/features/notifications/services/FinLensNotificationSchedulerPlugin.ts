import { registerPlugin, PluginListenerHandle } from '@capacitor/core';

export interface FinLensNotificationSchedulerPlugin {
  requestPermission(): Promise<{ granted: boolean }>;
  getPermissionStatus(): Promise<{ status: 'authorized' | 'denied' | 'notDetermined' }>;
  openNotificationSettings(): Promise<{ success: boolean }>;
  reconcilePaymentReminders(options: { 
    payments: any[],
    settings: any
  }): Promise<{ added: number, removed: number, totalExpected: number }>;
  
  addListener(
    eventName: 'paymentNotificationAction', 
    listenerFunc: (data: { action: string, paymentId: string, route: string }) => void
  ): Promise<PluginListenerHandle> & PluginListenerHandle;
  
  removeAllListeners(): Promise<void>;
}

export const FinLensNotificationScheduler = registerPlugin<FinLensNotificationSchedulerPlugin>(
  'FinLensNotificationSchedulerPlugin'
);
