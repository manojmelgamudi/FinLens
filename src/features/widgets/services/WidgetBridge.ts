import { registerPlugin } from '@capacitor/core';

export interface WidgetBridgePlugin {
  updateWidgetSnapshot(options: { snapshot: string }): Promise<void>;
  getPendingShare(): Promise<{ data: string }>;
}

export const WidgetBridge = registerPlugin<WidgetBridgePlugin>('WidgetBridge');
