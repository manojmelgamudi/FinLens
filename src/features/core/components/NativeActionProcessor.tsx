/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { getPendingNativeActions, consumeNativeAction, markNativeActionProcessing, clearConsumedNativeActions } from '@/src/native';
import { isNativeApp } from '@/src/native';
import { isFutureDate } from '@/src/features/core/utils/date-policy';
import { LocalNotifications } from '@capacitor/local-notifications';
import { useNotificationStore } from '@/src/features/notifications/store/NotificationStore';
import { useAppLock } from '@/src/features/auth/context/AppLockContext';

export function NativeActionProcessor() {
  const navigate = useNavigate();
  const { setIsCenterOpen } = useNotificationStore();
  const { isLocked } = useAppLock();
  const processing = useRef(false);
  const pendingWidgetUrl = useRef<string | null>(null);
  const isLockedRef = useRef(isLocked);

  useEffect(() => {
    isLockedRef.current = isLocked;
    if (!isLocked && pendingWidgetUrl.current) {
      const url = pendingWidgetUrl.current;
      pendingWidgetUrl.current = null;
      // Small delay to ensure any lock screen unmount completes before navigation
      setTimeout(() => processWidgetUrlRef.current(url), 50);
    }
  }, [isLocked]);

  const processWidgetUrlRef = useRef((rawUrl: string) => {
    if (isLockedRef.current) {
      pendingWidgetUrl.current = rawUrl;
      return;
    }

    try {
      const url = new URL(rawUrl);
      if (url.protocol === 'finlens:') {
        const host = url.hostname;
        const path = url.pathname;
        
        if (host === 'add' && (path === '/expense' || path === '')) {
          navigate('/add?type=expense', { state: { intent: true, type: 'expense' } });
        } else if (host === 'add' && path === '/income') {
          navigate('/add?type=income', { state: { intent: true, type: 'income' } });
        } else if (host === 'scan') {
          navigate('/import', { state: { intent: true, openCamera: true } });
        } else if (host === 'upcoming') {
          setIsCenterOpen(true);
        } else if (host === 'balance' || host === 'open') {
          navigate('/', { replace: true });
        }
      }
    } catch (e) {
      console.error('Failed to parse widget URL', e);
    }
  });

  useEffect(() => {
    if (!isNativeApp()) return;

    const processActions = async () => {
      if (processing.current) return;
      processing.current = true;

      try {
        const actions = await getPendingNativeActions();
        
        for (const action of actions) {
          if (action.status === 'consumed' || action.status === 'processing') continue;
          
          try {
            await markNativeActionProcessing(action.id);
            // 1. Route to Workflow based on source and action
            if (action.source === 'share' && action.action === 'import_receipt') {
              const payload = action.payload as { path?: string };
              if (payload?.path) {
                // Navigate to the AI import screen with the image path
                navigate('/import', { state: { fileUrl: payload.path } });
              }
            } else if (action.source === 'share' && action.action === 'import_receipt_multiple') {
              const payload = action.payload as { paths?: string[] };
              if (payload?.paths && payload.paths.length > 0) {
                // Navigate to the AI import screen with multiple image paths
                navigate('/import', { state: { fileUrls: payload.paths } });
              }
            } else if (action.source === 'share' && action.action === 'error') {
              const payload = action.payload as { error?: string };
              if (payload?.error) {
                console.error("Native share error:", payload.error);
                // You could trigger a toast here if you import useToast, but we'll just log it for now
                // since this is a background processor.
              }
            } else if (action.source === 'shortcut') {
              if (action.payload && (action.payload as any).date && isFutureDate((action.payload as any).date)) {
                delete (action.payload as any).date; // Sanitize invalid date
              }
              
              if (action.action === 'add-expense') {
                navigate('/add?type=expense', { state: { intent: true, type: 'expense', payload: action.payload || {} } });
              } else if (action.action === 'add-income') {
                navigate('/add?type=income', { state: { intent: true, type: 'income', payload: action.payload || {} } });
              } else if (action.action === 'open-ai-import-camera') {
                navigate('/import', { state: { intent: true, openCamera: true, payload: action.payload || {} } });
              } else if (action.action === 'open-ai-import') {
                navigate('/import', { state: { intent: true, payload: action.payload || {} } });
              } else if (action.action === 'open-upcoming-payments') {
                setIsCenterOpen(true);
              } else if (action.action === 'open-transactions') {
                navigate('/transactions');
              } else if (action.action === 'open-app') {
                // Just opening the app, no navigation needed if we're already inside
                navigate('/', { replace: true });
              }
            } else if (action.source === 'deep-link' && action.action === 'route') {
              const payload = action.payload as { destination?: string };
              if (payload?.destination) {
                // Validate destination starts with slash to prevent arbitrary external routing
                if (payload.destination.startsWith('/')) {
                  navigate(payload.destination);
                }
              }
            }
          } catch (routeError) {
            console.error('Failed to route native action:', action.id, routeError);
          } finally {
            // 2. Mark consumed regardless of success to prevent poison pills
            await consumeNativeAction(action.id);
          }
        }
        
        // Clear stale files/consumed actions to prevent boundless growth
        await clearConsumedNativeActions();
      } catch (e) {
        console.error('Failed to process native actions', e);
      } finally {
        processing.current = false;
      }
    };

    // Check immediately on mount
    processActions();

    // Check on window focus (app resumed)
    const onFocus = () => processActions();
    window.addEventListener('focus', onFocus);
    
    // Check when App state changes to active (more reliable on Android)
    import('@capacitor/app').then(({ App }) => {
      App.addListener('appStateChange', ({ isActive }) => {
        if (isActive) {
          processActions();
        }
      });
      
      // Handle deep links from widgets (Cold Start)
      App.getLaunchUrl().then((data) => {
        if (data && data.url) {
          processWidgetUrlRef.current(data.url);
        }
      });

      // Handle deep links from widgets (Warm/Background Start)
      App.addListener('appUrlOpen', (data) => {
        if (data && data.url) {
          processWidgetUrlRef.current(data.url);
        }
      });
    }).catch(e => console.warn('Failed to attach Capacitor App listener', e));
    
    // Add listener for Local Notifications
    const setupNotificationListener = async () => {
      if (isNativeApp()) {
        const { Capacitor } = await import('@capacitor/core');
        try {
          if (Capacitor.getPlatform() === 'ios') {
            const { FinLensNotificationScheduler } = await import('@/src/features/notifications/services/FinLensNotificationSchedulerPlugin');
            await FinLensNotificationScheduler.addListener('paymentNotificationAction', (data: any) => {
              if (data.action === 'mark_paid' && data.paymentId) {
                // Future enhancement: Handle "mark paid" directly if implemented
                // For now, navigate to the route so the user can pay it
                if (data.route) navigate(data.route);
              } else if (data.route) {
                navigate(data.route);
              }
            });
          } else {
            await LocalNotifications.addListener('localNotificationActionPerformed', (notificationAction) => {
              const extra = notificationAction.notification.extra;
              if (extra && extra.route) {
                navigate(extra.route);
              }
            });
          }
        } catch (e) {
          console.warn('Failed to attach LocalNotifications listener', e);
        }
      }
    };
    setupNotificationListener();

    return () => {
      window.removeEventListener('focus', onFocus);
      if (isNativeApp()) {
        import('@capacitor/core').then(({ Capacitor }) => {
          if (Capacitor.getPlatform() === 'ios') {
            import('@/src/features/notifications/services/FinLensNotificationSchedulerPlugin').then(({ FinLensNotificationScheduler }) => {
              FinLensNotificationScheduler.removeAllListeners();
            });
          } else {
            LocalNotifications.removeAllListeners();
          }
        });
      }
    };
  }, [navigate]);

  return null;
}
