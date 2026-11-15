import { App, URLOpenListenerEvent } from '@capacitor/app';
import { isNativeApp } from './platform';

export function initializeAppLifecycle(
  onResume?: () => void,
  onPause?: () => void,
  onDeepLink?: (url: string) => void
) {
  if (!isNativeApp()) return;

  App.addListener('appStateChange', ({ isActive }) => {
    if (isActive) {
      if (onResume) onResume();
    }
    if (!isActive && onPause) onPause();
  });

  App.addListener('appUrlOpen', (data: URLOpenListenerEvent) => {
    if (!onDeepLink) return;
    
    try {
      const url = new URL(data.url);
      
      // Ensure it only intercepts our custom scheme
      if (url.protocol === 'finlens:') {
        let path = url.hostname + url.pathname;
        if (path === '' || path === '/') {
          path = '/'; // finlens:// resolves to root
        } else if (!path.startsWith('/')) {
          path = `/${path}`; // Ensure leading slash for React Router
        }
        
        // List of allowed deep link destinations to prevent arbitrary routing
        const allowedPrefixes = [
          '/', '/home', '/transactions', '/analytics', '/people', 
          '/add', '/import', '/settings', '/recurring', '/budgets',
          '/investments', '/savings', '/accounts', '/categories',
          '/share'
        ];
        
        const isAllowed = allowedPrefixes.some(prefix => path === prefix || path.startsWith(`${prefix}/`));
        if (isAllowed) {
          onDeepLink(path + url.search);
        } else {
          console.warn('Blocked unknown deep link path:', path);
        }
      }
    } catch (e) {
      console.error('Failed to parse deep link URL', e);
    }
  });
}
