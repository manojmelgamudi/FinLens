import { isHeic, heicTo } from "heic-to";

export interface NormalizedImportImage {
  blob: Blob;
  file: File;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  width: number;
  height: number;
  size: number;
  previewUrl: string;
}

export class ImagePreprocessor {
  /**
   * Check if file is HEIC by MIME or extension, and finally check with heic-to.
   */
  static async isHeicFile(file: File): Promise<boolean> {
    const isHeicMime = 
      file.type === "image/heic" || 
      file.type === "image/heif" || 
      file.name.toLowerCase().endsWith(".heic") || 
      file.name.toLowerCase().endsWith(".heif");
      
    if (isHeicMime) return true;
    
    try {
      return await isHeic(file);
    } catch {
      return false;
    }
  }

  /**
   * Prepares an image for AI Vision processing.
   * Handles HEIC conversion directly to JPEG using WASM, then checks dimension bounds.
   */
  static async normalizeImportImage(file: File): Promise<NormalizedImportImage> {
    try {
      let processableBlob: Blob = file;
      let processableFile: File = file;
      
      const isHeic = await this.isHeicFile(file);

      // Handle HEIC/HEIF decoding first
      if (isHeic) {
        try {
          processableBlob = await heicTo({
            blob: file,
            type: "image/jpeg",
            quality: 0.9,
          });
          processableFile = new File([processableBlob], file.name.replace(/\.hei[cf]$/i, '.jpg'), { type: "image/jpeg" });
        } catch (heicErr) {
          throw new Error("HEIC_CONVERSION_ERROR");
        }
      }

      // Now we have a JPEG/PNG/WebP blob. Let's create an object URL.
      const objectUrl = URL.createObjectURL(processableBlob);
      
      return new Promise((resolve, reject) => {
        const img = new Image();

        img.onload = () => {
          let width = img.width;
          let height = img.height;
          
          const MAX_DIMENSION = 2048;
          if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
            const scale = MAX_DIMENSION / Math.max(width, height);
            width = Math.round(width * scale);
            height = Math.round(height * scale);
            
            const canvas = document.createElement("canvas");
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext("2d");
            
            if (ctx) {
              ctx.drawImage(img, 0, 0, width, height);
              canvas.toBlob((resizedBlob) => {
                if (resizedBlob) {
                  URL.revokeObjectURL(objectUrl);
                  const newObjectUrl = URL.createObjectURL(resizedBlob);
                  const resizedFile = new File([resizedBlob], processableFile.name, { type: "image/jpeg" });
                  resolve({
                    blob: resizedBlob,
                    file: resizedFile,
                    mimeType: "image/jpeg",
                    width,
                    height,
                    size: resizedBlob.size,
                    previewUrl: newObjectUrl
                  });
                } else {
                  // Fallback to original blob if canvas fails
                  resolve({
                    blob: processableBlob,
                    file: processableFile,
                    mimeType: processableBlob.type as any,
                    width,
                    height,
                    size: processableBlob.size,
                    previewUrl: objectUrl
                  });
                }
              }, "image/jpeg", 0.95);
              return;
            }
          }
          
          // No resizing needed, or canvas context unavailable
          resolve({
            blob: processableBlob,
            file: processableFile,
            mimeType: processableBlob.type as any,
            width,
            height,
            size: processableBlob.size,
            previewUrl: objectUrl
          });
        };

        img.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          reject(new Error("IMAGE_DECODE_ERROR"));
        };

        img.src = objectUrl;
      });
    } catch (err: any) {
      if (err.message === "HEIC_CONVERSION_ERROR" || err.message === "IMAGE_DECODE_ERROR") {
        throw err;
      }
      throw new Error("IMAGE_UNSUPPORTED");
    }
  }
}
