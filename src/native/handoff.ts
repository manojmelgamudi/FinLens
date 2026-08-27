/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Capacitor, registerPlugin } from '@capacitor/core';
import { isNativeApp } from './platform';
import { NativeHandoffPayload } from './types/handoff';

export interface NativeHandoffPlugin {
  getPendingNativeActions(): Promise<{ actions: NativeHandoffPayload[] }>;
  consumeNativeAction(options: { id: string }): Promise<void>;
  markNativeActionProcessing(options: { id: string }): Promise<void>;
  clearConsumedNativeActions(): Promise<void>;
}

const NativeHandoff = registerPlugin<NativeHandoffPlugin>('NativeHandoff');

/**
 * Retrieves all unconsumed native handoff actions from the shared iOS container.
 * In the PWA fallback, this safely returns an empty array.
 */
export async function getPendingNativeActions(): Promise<NativeHandoffPayload[]> {
  if (!isNativeApp()) {
    return [];
  }

  try {
    const result = await NativeHandoff.getPendingNativeActions();
    return result.actions || [];
  } catch (error) {
    console.error('Failed to get pending native actions:', error);
    return [];
  }
}

/**
 * Marks a native action as successfully consumed by the React application so it
 * is not processed again on subsequent app reloads.
 */
export async function consumeNativeAction(id: string): Promise<void> {
  if (!isNativeApp()) {
    return;
  }

  await NativeHandoff.consumeNativeAction({ id });
}

/**
 * Marks a native action as currently processing to prevent duplicate processing
 * if the app is reloaded while the action is in flight.
 */
export async function markNativeActionProcessing(id: string): Promise<void> {
  if (!isNativeApp()) {
    return;
  }

  await NativeHandoff.markNativeActionProcessing({ id });
}

/**
 * Clears any consumed actions and associated stale files from the shared container.
 */
export async function clearConsumedNativeActions(): Promise<void> {
  if (!isNativeApp()) {
    return;
  }
  
  await NativeHandoff.clearConsumedNativeActions();
}
