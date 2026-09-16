import { App } from '@capacitor/app';
import { isNativeApp } from '@/src/native';

export type BackHandler = {
  id: string;
  callback: () => void;
};

class HardwareBackManagerImpl {
  private stack: BackHandler[] = [];
  private fallbackHandler: (() => void) | null = null;
  private initialized = false;
  private lastBackTime = 0;

  init() {
    if (this.initialized || !isNativeApp()) return;
    this.initialized = true;

    App.addListener('backButton', ({ canGoBack }) => {
      // Prevent double rapid back navigation
      const now = Date.now();
      if (now - this.lastBackTime < 300) return;
      this.lastBackTime = now;

      this.handleBack(canGoBack);
    });
  }

  setFallbackHandler(handler: () => void) {
    this.fallbackHandler = handler;
  }

  push(handler: BackHandler) {
    // Ensure we don't have duplicates
    this.stack = this.stack.filter(h => h.id !== handler.id);
    this.stack.push(handler);
  }

  pop(id: string) {
    this.stack = this.stack.filter(h => h.id !== id);
  }

  private handleBack(canGoBack: boolean) {
    if (this.stack.length > 0) {
      // Pop the top modal/sheet and execute it
      const topHandler = this.stack.pop();
      if (topHandler) {
        topHandler.callback();
      }
    } else {
      // No active modals/sheets, rely on the global router fallback
      if (this.fallbackHandler) {
        this.fallbackHandler();
      } else if (!canGoBack) {
        App.exitApp();
      }
    }
  }
}

export const HardwareBackManager = new HardwareBackManagerImpl();
