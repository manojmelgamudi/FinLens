/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * The source of the native action handoff.
 */
export type NativeActionSource = 'share' | 'shortcut' | 'widget' | 'deep-link';

/**
 * A generic envelope for any action passed from native iOS extensions
 * (Share Extension, Widgets, Shortcuts) to the main FinLens application.
 */
export interface NativeHandoffPayload<T = unknown> {
  /**
   * Unique UUID to prevent duplicate processing if the app reloads.
   */
  id: string;

  /**
   * Where the action originated.
   */
  source: NativeActionSource;

  /**
   * The specific action to perform (e.g., 'import_receipt', 'add_expense').
   */
  action: string;

  /**
   * Timestamp when the native extension created this action.
   */
  createdAt: number;

  /**
   * The arbitrary payload associated with the action.
   */
  payload: T;

  /**
   * Status of the action to ensure idempotent execution.
   */
  status: 'pending' | 'processing' | 'consumed' | 'failed';

  /**
   * Timestamp when the main React app successfully consumed this action.
   * If undefined, it has not been consumed yet.
   */
  consumedAt?: number;
}
