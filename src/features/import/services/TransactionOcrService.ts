import { loadTesseract } from '../utils/loadTesseract';

export interface OcrBBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface OcrLine {
  text: string;
  confidence: number;
  bbox: OcrBBox;
}

export interface DetailedOcrResult {
  text: string;
  lines: OcrLine[];
}

export class TransactionOcrService {
  /**
   * Runs OCR on the provided image and extracts detailed bounding box and line data.
   */
  static async extractDetailed(image: string | File): Promise<DetailedOcrResult> {
    try {
      const Tesseract = await loadTesseract();
      console.log("[OCR] Creating worker");
      const worker = await Tesseract.createWorker('eng');
      console.log("[OCR] Worker created");
      
      await worker.setParameters({
        tessedit_pageseg_mode: Tesseract.PSM.AUTO as any,
      });

      console.log("[OCR] Starting recognition");
      const { data } = await worker.recognize(image);
      console.log("[OCR] Recognition complete", {
        textLength: data?.text?.length,
        confidence: data?.confidence
      });
      
      await worker.terminate();
      
      let lines: OcrLine[] = ((data as any).lines || []).map((line: any) => ({
        text: (line.text || "").trim(),
        confidence: line.confidence,
        bbox: {
          x0: line.bbox?.x0 || 0,
          y0: line.bbox?.y0 || 0,
          x1: line.bbox?.x1 || 0,
          y1: line.bbox?.y1 || 0,
        }
      })).filter((l: OcrLine) => l.text.length > 0);

      // Fallback: If Tesseract doesn't return lines (e.g. mobile webview), split text manually
      if (lines.length === 0 && data.text && data.text.trim().length > 0) {
        lines = data.text.split('\n').filter(t => t.trim().length > 0).map(t => ({
          text: t.trim(),
          confidence: data.confidence || 0,
          bbox: { x0: 0, y0: 0, x1: 0, y1: 0 }
        }));
      }

      return {
        text: data.text || "",
        lines
      };
    } catch (error) {
      console.error("[OCR] Worker crashed during execution:", error);
      throw error;
    }
  }
}
