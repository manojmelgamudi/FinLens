import { Share, ShareOptions } from '@capacitor/share';
import { isNativeApp } from './platform';

export async function shareContent(options: ShareOptions): Promise<void> {
  if (isNativeApp()) {
    await Share.share(options);
  } else if (navigator.share) {
    try {
      await navigator.share({
        title: options.title,
        text: options.text,
        url: options.url,
      });
    } catch (err) {
      console.warn('Web Share failed or cancelled:', err);
    }
  } else {
    // Fallback: Copy to clipboard if text/url provided, or use existing custom fallback
    const textToCopy = [options.title, options.text, options.url].filter(Boolean).join('\n');
    if (textToCopy) {
      try {
        await navigator.clipboard.writeText(textToCopy);
        console.log('Content copied to clipboard as fallback.');
      } catch (err) {
        console.error('Clipboard copy failed:', err);
      }
    }
  }
}
