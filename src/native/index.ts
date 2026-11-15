export { isNativeApp, isPWA, isBrowser, getPlatform } from './platform';
export { shareContent } from './share';
export { writeTextFile } from './files';
export { requestNotificationPermissions, scheduleNotification, clearPendingNotifications, checkNotificationPermissions } from './notifications';
export { initializeAppLifecycle } from './app';
export { signInWithNativeGoogle, signOutNativeGoogle, getNativeCurrentUser } from './auth';
export { getPendingNativeActions, consumeNativeAction, markNativeActionProcessing, clearConsumedNativeActions } from './handoff';
export * from './security';
export type { NativeActionSource, NativeHandoffPayload } from './types/handoff';
