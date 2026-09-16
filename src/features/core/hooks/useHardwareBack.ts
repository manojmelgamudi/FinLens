import { useEffect, useRef } from 'react';
import { HardwareBackManager } from '../services/HardwareBackManager';

/**
 * Registers a hardware back callback when the component is mounted and `isOpen` is true.
 * Used primarily for Modals, Dialogs, and Sheets to intercept the Android Back Button.
 * 
 * @param isOpen Whether the modal/sheet is currently open
 * @param callback The function to call when the hardware back button is pressed (e.g., to close the modal)
 */
export function useHardwareBack(isOpen: boolean, callback: () => void) {
  const idRef = useRef(`hw-back-${Math.random().toString(36).substr(2, 9)}`);
  // Use a ref to keep the latest callback without triggering re-registration
  const callbackRef = useRef(callback);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(() => {
    const id = idRef.current;

    if (isOpen) {
      HardwareBackManager.push({
        id,
        callback: () => callbackRef.current()
      });
    } else {
      HardwareBackManager.pop(id);
    }

    return () => {
      HardwareBackManager.pop(id);
    };
  }, [isOpen]);
}
