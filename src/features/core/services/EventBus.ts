type EventCallback = (payload: any) => void | Promise<void>;

export class EventBus {
  private static listeners: Record<string, EventCallback[]> = {};

  static subscribe(event: string, callback: EventCallback) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(callback);
  }

  static unsubscribe(event: string, callback: EventCallback) {
    if (!this.listeners[event]) return;
    this.listeners[event] = this.listeners[event].filter(cb => cb !== callback);
  }

  static emit(event: string, payload?: any) {
    if (this.listeners[event]) {
      this.listeners[event].forEach((cb) => {
        try {
          const res = cb(payload);
          if (res instanceof Promise) {
            res.catch(e => console.error("Async error in event listener for", event, e));
          }
        } catch(e) {
          console.error("Error in event listener for", event, e);
        }
      });
    }
  }
}
