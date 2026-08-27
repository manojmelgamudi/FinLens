export type OcrPassMode = 'original' | 'enhanced' | 'alternative';

export class ImagePreprocessor {
  /**
   * Prepares an image for OCR using HTML5 Canvas.
   * Modifies processing based on the requested OCR pass mode.
   * 
   * @param file The uploaded image file
   * @param mode The preprocessing strategy to use
   * @returns A promise resolving to a Data URL of the processed image.
   */
  static async preprocessForOcr(file: File, mode: OcrPassMode = 'original'): Promise<string> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);

      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        
        let width = img.width;
        let height = img.height;
        
        // Mode 1: Original - Try to retain the original quality of screenshots
        if (mode === 'original') {
          // If absurdly large, we still downscale to prevent OOM errors,
          // but otherwise we do no destructive processing.
          const MAX = 3000;
          if (width > MAX || height > MAX) {
            const scale = MAX / Math.max(width, height);
            width = Math.round(width * scale);
            height = Math.round(height * scale);
          }
          
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            this.fallbackToFileReader(file, resolve, reject);
            return;
          }
          
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", 0.95));
          return;
        }

        // Mode 2 & 3: Enhanced / Alternative - we enforce some scaling
        const MIN_DIMENSION = 1200;
        const MAX_DIMENSION = 2048;
        
        if (width < MIN_DIMENSION && height < MIN_DIMENSION) {
          const scale = MIN_DIMENSION / Math.min(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        } else if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
          const scale = MAX_DIMENSION / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");

        if (!ctx) {
          this.fallbackToFileReader(file, resolve, reject);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const imageData = ctx.getImageData(0, 0, width, height);
        const data = imageData.data;

        if (mode === 'enhanced') {
          // Mode 2: Enhanced - Mild upscaling (done above) and minimal contrast. No grayscale destruction.
          const contrast = 1.1; // 10% contrast boost
          const intercept = 128 * (1 - contrast);

          for (let i = 0; i < data.length; i += 4) {
            data[i] = Math.max(0, Math.min(255, data[i] * contrast + intercept));
            data[i+1] = Math.max(0, Math.min(255, data[i+1] * contrast + intercept));
            data[i+2] = Math.max(0, Math.min(255, data[i+2] * contrast + intercept));
          }
        } else if (mode === 'alternative') {
          // Mode 3: Alternative - Full grayscale + hard contrast/thresholding for camera photos
          const contrast = 1.4; 
          const intercept = 128 * (1 - contrast);

          for (let i = 0; i < data.length; i += 4) {
            let gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
            gray = Math.max(0, Math.min(255, gray * contrast + intercept));
            data[i] = data[i + 1] = data[i + 2] = gray;
          }
        }

        ctx.putImageData(imageData, 0, 0);
        resolve(canvas.toDataURL("image/jpeg", 0.9));
      };

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("Failed to load image for preprocessing."));
      };

      img.src = objectUrl;
    });
  }

  private static fallbackToFileReader(file: File, resolve: (val: string) => void, reject: (err: any) => void) {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  }
}
