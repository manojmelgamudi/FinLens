/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { getPendingNativeActions, consumeNativeAction, markNativeActionProcessing, clearConsumedNativeActions } from '@/src/native';
import { isNativeApp } from '@/src/native';
import { isFutureDate } from '@/src/features/core/utils/date-policy';

export function NativeActionProcessor() {
  const navigate = useNavigate();
  const processing = useRef(false);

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
            } else if (action.source === 'shortcut') {
              if (action.payload && (action.payload as any).date && isFutureDate((action.payload as any).date)) {
                delete (action.payload as any).date; // Sanitize invalid date
              }
              
              if (action.action === 'add-expense') {
                navigate('/add', { state: { intent: true, type: 'expense', payload: action.payload } });
              } else if (action.action === 'add-income') {
                navigate('/add', { state: { intent: true, type: 'income', payload: action.payload } });
              } else if (action.action === 'open-ai-import') {
                navigate('/import');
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
    
    return () => {
      window.removeEventListener('focus', onFocus);
    };
  }, [navigate]);

  return null;
}
