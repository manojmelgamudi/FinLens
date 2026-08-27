import { registerPlugin } from '@capacitor/core';

export interface WidgetBridgePlugin {
  updateWidgetSnapshot(options: { snapshot: string }): Promise<void>;
}

export const WidgetBridge = registerPlugin<WidgetBridgePlugin>('WidgetBridge');
