import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { isNativeApp } from './platform';

export async function captureReceiptPhoto(): Promise<File> {
  if (!isNativeApp()) {
    throw new Error("Native camera not available in PWA mode.");
  }
  
  try {
    const image = await Camera.getPhoto({
      quality: 90,
      allowEditing: false,
      resultType: CameraResultType.Uri,
      source: CameraSource.Camera,
    });
    
    if (image.webPath) {
      const response = await fetch(image.webPath);
      const blob = await response.blob();
      return new File([blob], `receipt_camera_${Date.now()}.${image.format || 'jpg'}`, { type: `image/${image.format || 'jpeg'}` });
    }
    throw new Error("Failed to load captured image");
  } catch (err: any) {
    // If the user cancels, Camera throws an error with message "User cancelled photos app"
    if (err.message?.includes('cancel') || err.message?.includes('Cancel')) {
      throw new Error("USER_CANCELLED");
    }
    throw err;
  }
}

export async function selectReceiptFromGallery(): Promise<File> {
  if (!isNativeApp()) {
    throw new Error("Native gallery not available in PWA mode.");
  }

  try {
    const image = await Camera.getPhoto({
      quality: 90,
      allowEditing: false,
      resultType: CameraResultType.Uri,
      source: CameraSource.Photos,
    });
    
    if (image.webPath) {
      const response = await fetch(image.webPath);
      const blob = await response.blob();
      return new File([blob], `receipt_gallery_${Date.now()}.${image.format || 'jpg'}`, { type: `image/${image.format || 'jpeg'}` });
    }
    throw new Error("Failed to load selected image");
  } catch (err: any) {
    // If the user cancels
    if (err.message?.includes('cancel') || err.message?.includes('Cancel')) {
      throw new Error("USER_CANCELLED");
    }
    throw err;
  }
}
