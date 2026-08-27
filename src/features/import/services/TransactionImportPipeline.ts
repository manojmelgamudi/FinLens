import { ImportExtractionResult, ImportTransactionCandidate } from "../types";
import { TransactionOcrService, DetailedOcrResult } from "./TransactionOcrService";
import { ImagePreprocessor, OcrPassMode } from "../utils/image-preprocess";
import { TransactionSourceDetector } from "./TransactionSourceDetector";
import { TransactionGroupingService } from "./TransactionGroupingService";
import { ImportDebugData, OcrPassDebug } from "../components/ImportDebugPanel";
import { Capacitor } from "@capacitor/core";

export class ImportDiagnosticError extends Error {
  public debugData: ImportDebugData;
  constructor(message: string, debugData: ImportDebugData, public originalError?: any) {
    super(message);
    this.name = "ImportDiagnosticError";
    this.debugData = debugData;
  }
}

class DiagnosticLogger {
  public data: ImportDebugData = {
    imageName: "",
    imageType: "",
    imageSize: 0,
    platform: "",
    passes: [],
    finalText: "",
    parserCount: 0,
  };

  constructor(file: File) {
    this.data.imageName = file.name;
    this.data.imageType = file.type;
    this.data.imageSize = file.size;
    
    let platform = "Browser";
    try {
      if (Capacitor.isNativePlatform()) platform = Capacitor.getPlatform();
    } catch(e) {}
    this.data.platform = `${platform} - ${navigator.userAgent}`;
    
    console.log("========== AI IMPORT START ==========");
    console.log("IMAGE RECEIVED");
    console.log(`- filename: ${file.name}`);
    console.log(`- MIME type: ${file.type}`);
    console.log(`- file size: ${file.size}`);
    console.log(`[AI IMPORT PLATFORM]`, this.data.platform);
  }

  logPass(mode: string, success: boolean, ocrResult?: DetailedOcrResult) {
    console.log(`OCR PASS: ${mode}`);
    console.log(`- completed: ${success}`);
    if (ocrResult) {
      console.log(`- text length: ${ocrResult.text.length}`);
      console.log(`- first 500 characters:\n${ocrResult.text.substring(0, 500)}`);
      this.data.passes.push({
        mode,
        success,
        textLength: ocrResult.text.length,
        confidence: 0, // confidence not directly exposed in lines easily yet
        first500Chars: ocrResult.text.substring(0, 500)
      });
    } else {
      this.data.passes.push({ mode, success, textLength: 0, confidence: 0, first500Chars: "" });
    }
  }

  logFinal(result: string, count: number) {
    console.log("FINAL OCR RESULT");
    console.log(`- text length: ${result.length}`);
    console.log(`- normalized text:\n${result}`);
    console.log("PARSER RESULT");
    console.log(`- detected transaction count: ${count}`);
    console.log("========== AI IMPORT END ==========");
    this.data.finalText = result;
    this.data.parserCount = count;
  }
}

export class TransactionImportPipeline {
  
  private static isTextUsable(text: string): boolean {
    if (!text || text.trim().length < 5) return false;
    const hasLetters = /[a-zA-Z]/.test(text);
    const hasNumbers = /\d/.test(text);
    const hasCurrency = /[₹$€£]|Rs|INR/i.test(text);
    return hasLetters && (hasNumbers || hasCurrency);
  }

  static async processImage(
    file: File,
    onProgress?: (status: string) => void,
    onDebug?: (log: string) => void
  ): Promise<ImportExtractionResult> {
    const logger = new DiagnosticLogger(file);
    const passes: OcrPassMode[] = ['original', 'enhanced', 'alternative'];
    let finalOcrResult: DetailedOcrResult | null = null;
    let finalSourceDetected = "generic";
    let finalCandidates: ImportTransactionCandidate[] = [];
    
    try {
      // OCR Fallback Loop
      for (let i = 0; i < passes.length; i++) {
        const mode = passes[i];
        if (onDebug) onDebug(`Running OCR Pass ${i+1}: ${mode}`);
        if (onProgress) {
          if (i === 0) onProgress("Normalizing image...");
          else onProgress(`Retrying with ${mode} enhancement...`);
        }

        const preprocessedDataUrl = await ImagePreprocessor.preprocessForOcr(file, mode);
        
        if (onProgress && i === 0) onProgress("Reading text from image...");
        const ocrResult = await TransactionOcrService.extractDetailed(preprocessedDataUrl);
        
        const isUsable = this.isTextUsable(ocrResult.text);
        logger.logPass(mode, isUsable, ocrResult);

        let passCandidates: ImportTransactionCandidate[] = [];

        if (ocrResult.lines.length > 0 && isUsable) {
          finalOcrResult = ocrResult;
          if (onProgress) onProgress("Identifying source...");
          finalSourceDetected = TransactionSourceDetector.detect(ocrResult.text);
          
          if (onProgress) onProgress("Organizing transaction details...");
          const groups = TransactionGroupingService.groupLines(ocrResult.lines, finalSourceDetected);

          if (onProgress) onProgress("Finalizing details...");
          const ParserClass = TransactionSourceDetector.getParser(finalSourceDetected);
          
          for (const group of groups) {
            const candidate = ParserClass.parseGroup(group, ocrResult.text);
            if (candidate) passCandidates.push(candidate);
          }

          if (passCandidates.length === 0) {
            const fallbackCandidate = ParserClass.parseGroup(ocrResult.lines, ocrResult.text);
            if (fallbackCandidate) passCandidates.push(fallbackCandidate);
            
            if (passCandidates.length === 0 && finalSourceDetected !== 'generic') {
               const GenericParser = TransactionSourceDetector.getParser('generic');
               const genericCandidate = GenericParser.parseGroup(ocrResult.lines, ocrResult.text);
               if (genericCandidate) passCandidates.push(genericCandidate);
            }
          }
          
          const hasReady = passCandidates.some(c => c.status === "ready");
          if (hasReady) {
            finalCandidates = passCandidates;
            break;
          } else if (passCandidates.length > 0 && finalCandidates.length === 0) {
            // Keep the partial candidate in case other passes fail entirely
            finalCandidates = passCandidates;
          }
        }
      }

      logger.logFinal(finalOcrResult?.text || "", finalCandidates.length);

      if (!finalOcrResult || !this.isTextUsable(finalOcrResult.text)) {
        throw new ImportDiagnosticError("No readable text found in the image.", logger.data);
      }
      
      if (finalCandidates.length === 0) {
        throw new ImportDiagnosticError("We found text, but couldn't identify a transaction.", logger.data);
      }

      return {
        sourceDetected: finalSourceDetected,
        candidates: finalCandidates,
        rawText: finalOcrResult.text,
      };

    } catch (err: any) {
      if (!(err instanceof ImportDiagnosticError)) {
        // Unexpected platform error, worker crash, memory error
        console.error("[AI IMPORT ERROR]", err);
        logger.data.rawError = err.message || err.toString();
        logger.data.errorStack = err.stack || "";
        throw new ImportDiagnosticError(err.message || "Unknown error", logger.data, err);
      }
      throw err;
    }
  }
}
