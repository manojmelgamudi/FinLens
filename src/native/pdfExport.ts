import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/**
 * Downloads or shares a Blob appropriately across Native, PWA, and Web.
 * 
 * @param blob The generated Blob (e.g. PDF)
 * @param filename The desired filename (e.g. "Statement.pdf")
 * @param fallbackShare If true, attempts to use Web Share API before downloading on Web/PWA
 */
export async function exportBlobNatively(blob: Blob, filename: string, fallbackShare: boolean = false): Promise<void> {
  const isNative = Capacitor.isNativePlatform();

  if (isNative) {
    try {
      // Native Apps cannot reliably download Blob URLs. 
      // We must write to the filesystem and then share the file URI.
      const reader = new FileReader();
      
      const base64Data = await new Promise<string>((resolve, reject) => {
        reader.onloadend = () => {
          if (typeof reader.result === 'string') {
            resolve(reader.result.split(',')[1]); // Remove the data URI scheme prefix
          } else {
            reject(new Error('Failed to convert Blob to Base64'));
          }
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });

      const savedFile = await Filesystem.writeFile({
        path: filename,
        data: base64Data,
        directory: Directory.Cache,
      });

      await Share.share({
        title: filename,
        url: savedFile.uri,
      });
    } catch (err: any) {
      console.error('Native export error:', err);
      alert("Failed to export file natively: " + (err.message || String(err)));
    }
  } else {
    // Web and PWA Flow
    if (fallbackShare && navigator.canShare) {
      try {
        const file = new File([blob], filename, { type: blob.type });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: filename,
          });
          return; // successfully shared
        }
      } catch (err: any) {
        console.warn('Web Share failed or aborted:', err);
        // Fallthrough to standard download if user aborted or it failed
      }
    }

    // Standard Web Download Fallback
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.style.display = "none";
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 100);
    } catch (err: any) {
      console.error("Web download error:", err);
      alert("Failed to download file: " + (err.message || String(err)));
    }
  }
}
