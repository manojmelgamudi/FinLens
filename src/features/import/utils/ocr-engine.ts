import { loadTesseract } from './loadTesseract';

export class OcrEngine {
  /**
   * Runs OCR on the provided image (Data URL, HTMLImageElement, or File).
   * 
   * @param image The image source to process.
   * @returns The raw extracted text from the image.
   */
  static async extractText(image: string | File): Promise<string> {
    try {
      const Tesseract = await loadTesseract();
      // Create a web worker for OCR. 
      // tesseract.js handles caching the worker and language data automatically.
      const worker = await Tesseract.createWorker('eng');
      
      // Optionally set parameters to optimize for typical receipt/screenshot text
      // We keep it generic English as standard UPI apps use English.
      await worker.setParameters({
        tessedit_pageseg_mode: Tesseract.PSM.AUTO_OSD as any, // Automatic page segmentation with Orientation and Script Detection
      });

      const { data } = await worker.recognize(image);
      
      await worker.terminate();
      
      return data.text;
    } catch (error) {
      console.error("OCR Extraction failed:", error);
      throw new Error("Failed to extract text from the image.");
    }
  }
}
