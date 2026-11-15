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
import { FinancialMessageParser } from '@/src/features/import/utils/parsers/FinancialMessageParser';
import { DuplicateDetector } from '@/src/features/import/utils/ai-parser';
import { TransactionEngine } from '@/src/features/timeline/utils/transactions';
import { WidgetSnapshotService } from '@/src/features/widgets/services/WidgetSnapshotService';
import { db } from '@/src/features/core/db/db';
import toast from 'react-hot-toast';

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
        } else if (host === 'quick-log' || (host === 'add' && path === '/quick-log')) {
          const textParam = url.searchParams.get('text');
          const typeParam = url.searchParams.get('type') || 'expense';
          const amountParam = url.searchParams.get('amount');
          const noteParam = url.searchParams.get('note');
          const categoryParam = url.searchParams.get('category');
          
          if (textParam) {
            db.categories.toArray().then((categories) => {
              const nl = FinancialMessageParser.parseNaturalLanguageInput(textParam, categories);
              navigate(`/add?type=${nl.type}`, {
                state: {
                  intent: true,
                  type: nl.type,
                  payload: {
                    amount: nl.amount || (amountParam ? parseFloat(amountParam) : undefined),
                    note: nl.note || noteParam || undefined,
                    category: nl.categoryName || categoryParam || undefined,
                  }
                }
              });
            });
          } else {
            navigate(`/add?type=${typeParam}`, {
              state: {
                intent: true,
                type: typeParam,
                payload: {
                  amount: amountParam ? parseFloat(amountParam) : undefined,
                  note: noteParam || undefined,
                  category: categoryParam || undefined,
                }
              }
            });
          }
        } else if (host === 'spending') {
          navigate('/transactions');
        } else if (host === 'upcoming') {
          setIsCenterOpen(true);
        } else if (host === 'outstanding') {
          navigate('/people');
        } else if (host === 'scan') {
          navigate('/import', { state: { intent: true, openCamera: true } });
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
            } else if (action.source === 'share' && action.action === 'import_text') {
              const payload = action.payload as { text?: string; subject?: string; url?: string };
              if (payload?.text || payload?.url) {
                // Navigate to AI import screen with text payload
                navigate('/import', { state: { textData: payload } });
              }
            } else if (action.source === 'share' && action.action === 'error') {
              const payload = action.payload as { error?: string };
              if (payload?.error) {
                console.error("Native share error:", payload.error);
              }
            } else if (action.source === 'shortcut') {
              if (action.payload && (action.payload as any).date && isFutureDate((action.payload as any).date)) {
                delete (action.payload as any).date; // Sanitize invalid date
              }
              
              if (action.action === 'add-expense') {
                navigate('/add?type=expense', { state: { intent: true, type: 'expense', payload: action.payload || {} } });
              } else if (action.action === 'add-income') {
                navigate('/add?type=income', { state: { intent: true, type: 'income', payload: action.payload || {} } });
              } else if (action.action === 'quick-log') {
                const payload = (action.payload || {}) as { text?: string; type?: string; amount?: number; category?: string; note?: string };
                if (payload.text) {
                  const categories = await db.categories.toArray();
                  const nl = FinancialMessageParser.parseNaturalLanguageInput(payload.text, categories);
                  navigate(`/add?type=${nl.type}`, {
                    state: {
                      intent: true,
                      type: nl.type,
                      payload: {
                        amount: nl.amount || payload.amount,
                        note: nl.note || payload.note,
                        category: nl.categoryName || payload.category,
                      }
                    }
                  });
                } else {
                  const targetType = payload.type === 'income' ? 'income' : 'expense';
                  navigate(`/add?type=${targetType}`, {
                    state: {
                      intent: true,
                      type: targetType,
                      payload: {
                        amount: payload.amount,
                        note: payload.note,
                        category: payload.category,
                      }
                    }
                  });
                }
              } else if (action.action === 'process-message') {
                const payload = (action.payload || {}) as { messageText?: string; text?: string; sender?: string; source?: string; receivedAt?: number };
                const rawMsg = payload.messageText || payload.text || '';
                if (rawMsg) {
                  const parsed = FinancialMessageParser.parse(rawMsg, {
                    sender: payload.sender,
                    source: payload.source,
                    receivedAt: payload.receivedAt,
                  });

                  if (parsed.isFinancial && parsed.amount && parsed.amount > 0) {
                    const existingTransactions = await db.transactions.where("isDeleted").equals(0).toArray();
                    const dup = DuplicateDetector.findDuplicate({
                      amount: parsed.amount,
                      date: parsed.date || new Date().toISOString(),
                      merchant: parsed.merchant || "Bank Alert",
                      type: parsed.normalizedType,
                      referenceNumber: parsed.referenceId || undefined,
                    } as any, existingTransactions);

                    if (dup) {
                      toast("This transaction has already been recorded.", { icon: "ℹ️" });
                    } else if (parsed.isAutoSaveEligible) {
                      const defaultCash = await TransactionEngine.getDefaultCashAccountId();
                      await TransactionEngine.add({
                        amount: parsed.amount,
                        type: parsed.normalizedType,
                        category: "Other",
                        note: [parsed.merchant, parsed.referenceId ? `Ref: ${parsed.referenceId}` : ""].filter(Boolean).join(" - ") || "Bank Alert",
                        date: parsed.date ? `${parsed.date}T12:00:00.000Z` : new Date().toISOString(),
                        accountId: defaultCash,
                      });
                      await WidgetSnapshotService.triggerSnapshotUpdate();
                      toast.success(`Transaction saved: ${parsed.normalizedType === 'expense' ? 'Expense' : 'Income'} of ₹${parsed.amount}`);
                    } else {
                      // Needs review -> open import review queue
                      navigate('/import', { state: { textData: { text: rawMsg } } });
                    }
                  } else {
                    toast.error("The message did not contain reliable transaction details.");
                  }
                }
              } else if (action.action === 'open-ai-import-camera') {
                navigate('/import', { state: { intent: true, openCamera: true, payload: action.payload || {} } });
              } else if (action.action === 'open-ai-import') {
                navigate('/import', { state: { intent: true, payload: action.payload || {} } });
              } else if (action.action === 'open-upcoming-payments') {
                setIsCenterOpen(true);
              } else if (action.action === 'open-transactions') {
                navigate('/transactions');
              } else if (action.action === 'open-app') {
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
          await LocalNotifications.addListener('localNotificationActionPerformed', (notificationAction) => {
            const extra = notificationAction.notification.extra;
            if (extra && extra.route) {
              navigate(extra.route);
            }
            // Explicitly process native actions (like Share handoff) when notification is tapped
            // This ensures it runs even if the appStateChange event doesn't fire immediately
            processActions();
          });
        } catch (e) {
          console.warn('Failed to attach LocalNotifications listener', e);
        }
      }
    };
    setupNotificationListener();

    return () => {
      window.removeEventListener('focus', onFocus);
      if (isNativeApp()) {
          LocalNotifications.removeAllListeners();
      }
    };
  }, [navigate]);

  return null;
}
