import { ImportExtractionResult, ImportTransactionCandidate } from "../types";
import { ImagePreprocessor } from "../utils/image-preprocess";
import { ImportDebugData } from "../components/ImportDebugPanel";
import { Capacitor } from "@capacitor/core";
import { extractTransactionsFromImage } from "../../ai/services/transactionExtractionService";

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

  logFinal(result: string, count: number) {
    console.log("FINAL AI VISION RESULT");
    console.log(`- text length: ${result.length}`);
    console.log(`- normalized text:\n${result}`);
    console.log("AI RESULT");
    console.log(`- detected transaction count: ${count}`);
    console.log("========== AI IMPORT END ==========");
    this.data.finalText = result;
    this.data.parserCount = count;
  }
}

export class TransactionImportPipeline {
  static async processImage(
    file: File,
    onProgress?: (status: string) => void,
    onDebug?: (log: string) => void
  ): Promise<ImportExtractionResult> {
    const logger = new DiagnosticLogger(file);
    
    try {
      if (!navigator.onLine) {
        throw new Error("OPENROUTER_NETWORK_ERROR");
      }

      if (onProgress) onProgress("Normalizing image...");
      let normalizedImage: { blob: Blob; previewUrl: string };
      let aiBase64: string;
      try {
        normalizedImage = await ImagePreprocessor.normalizeImportImage(file);
        
        // Convert Blob to base64
        aiBase64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = () => reject(new Error("IMAGE_BASE64_ENCODE_ERROR"));
          reader.readAsDataURL(normalizedImage.blob);
        });
      } catch (err: any) {
        if (err.message === "HEIC_CONVERSION_ERROR") {
          throw new ImportDiagnosticError("Couldn’t process this HEIC image. Please try again or choose JPG/PNG.", logger.data);
        } else if (err.message === "IMAGE_DECODE_ERROR" || err.message === "IMAGE_UNSUPPORTED") {
          throw new ImportDiagnosticError("This image format could not be processed.", logger.data);
        }
        throw new ImportDiagnosticError("Image preprocessing failed.", logger.data, err);
      }

      if (onProgress) onProgress("FinLens AI is analyzing your image...");
      
      try {
        const aiResult = await extractTransactionsFromImage(aiBase64);
        
        logger.logFinal(aiResult.rawText || "AI Extraction successful", aiResult.candidates.length);
        
        if (aiResult.candidates.length === 0) {
           throw new ImportDiagnosticError("No financial transactions were detected in this image.", logger.data);
        }
        
        return {
          sourceDetected: aiResult.documentType || "ai-vision",
          candidates: aiResult.candidates,
          rawText: aiResult.rawText || "",
          previewUrl: normalizedImage.previewUrl,
        };
      } catch(aiErr: any) {
        if (aiErr instanceof ImportDiagnosticError) throw aiErr;
        console.warn("AI extraction failed with error:", aiErr);
        
        let userMsg = "FinLens AI could not confidently read the transaction details.";
        if (aiErr?.status === 401 || aiErr?.status === 403 || aiErr?.code === 'API_KEY_MISSING') {
          userMsg = "FinLens AI authentication failed. Check your API key.";
        } else if (aiErr?.status === 402) {
          userMsg = "FinLens AI is out of credits.";
        } else if (aiErr?.status === 429) {
          userMsg = "FinLens AI is temporarily rate-limited. Please try again shortly.";
        } else if (!navigator.onLine) {
          userMsg = "FinLens AI could not connect. Check your internet connection.";
        }
        
        throw new ImportDiagnosticError(userMsg, logger.data, aiErr);
      }
    } catch (err: any) {
      if (!(err instanceof ImportDiagnosticError)) {
        console.error("[AI IMPORT ERROR]", err);
        let userMsg = err.message || "Unknown error";
        if (err.message === "OPENROUTER_NETWORK_ERROR") userMsg = "FinLens AI could not connect. Check your internet connection.";
        logger.data.rawError = userMsg;
        logger.data.errorStack = err.stack || "";
        throw new ImportDiagnosticError(userMsg, logger.data, err);
      }
      throw err;
    }
  }

  static async processText(textData: { text?: string; subject?: string; url?: string }): Promise<ImportExtractionResult> {
    const rawContent = [textData.subject, textData.text, textData.url].filter(Boolean).join("\n");
    const logger = new DiagnosticLogger(new File([rawContent], "shared_text.txt", { type: "text/plain" }));
    
    // 1. Try deterministic financial message parser first (SMS, UPI notifications, bank alerts)
    const { FinancialMessageParser } = await import("../utils/parsers/FinancialMessageParser");
    const parsedFin = FinancialMessageParser.parse(rawContent);
    if (parsedFin.isFinancial && parsedFin.amount && parsedFin.amount > 0) {
      const candidate: ImportTransactionCandidate = {
        id: parsedFin.id || crypto.randomUUID(),
        amount: parsedFin.amount,
        date: parsedFin.date ? new Date(parsedFin.date).toISOString() : new Date().toISOString(),
        name: parsedFin.merchant || "Bank Transaction",
        type: parsedFin.normalizedType,
        category: "Other",
        referenceId: parsedFin.referenceId || undefined,
        status: parsedFin.isAutoSaveEligible ? "ready" : "needs-review",
        fieldStatus: {
          amount: { isMissing: false, needsReview: false },
          date: { isMissing: false, needsReview: !parsedFin.date },
          name: { isMissing: !parsedFin.merchant, needsReview: !parsedFin.merchant },
          type: { isMissing: false, needsReview: parsedFin.direction === "unknown" }
        }
      };
      return {
        sourceDetected: "deterministic-financial-message",
        candidates: [candidate],
        rawText: rawContent,
        previewUrl: undefined
      };
    }

    const { SharePaymentParser } = await import("../utils/parsers/SharePaymentParser");
    const parsed = SharePaymentParser.parse({ text: rawContent, urls: textData.url ? [textData.url] : [] });
    
    // If we have at least amount and merchant, we can skip AI
    if (parsed.amount && parsed.merchant) {
       const candidate: ImportTransactionCandidate = {
         id: crypto.randomUUID(),
         amount: parsed.amount,
         date: parsed.transactionDate ? new Date(parsed.transactionDate).toISOString() : new Date().toISOString(),
         name: parsed.merchant,
         type: parsed.isRefund ? "income" : "expense",
         category: "Other",
         referenceId: parsed.referenceId,
         status: "ready",
         fieldStatus: {
           amount: { isMissing: false, needsReview: false },
           date: { isMissing: false, needsReview: !parsed.transactionDate },
           name: { isMissing: false, needsReview: false },
           type: { isMissing: false, needsReview: false }
         }
       };
       return {
         sourceDetected: "deterministic-text",
         candidates: [candidate],
         rawText: rawContent,
         previewUrl: undefined
       };
    }

    // 2. Fallback to AI
    try {
      if (!navigator.onLine) {
        throw new Error("OPENROUTER_NETWORK_ERROR");
      }
      
      const { extractTransactionsFromText } = await import("../../ai/services/transactionExtractionService");
      const aiResult = await extractTransactionsFromText(rawContent);
      
      logger.logFinal(aiResult.rawText || rawContent, aiResult.candidates.length);
      
      if (aiResult.candidates.length === 0) {
         throw new ImportDiagnosticError("No financial transactions were detected in this text.", logger.data);
      }
      
      return {
        sourceDetected: aiResult.documentType || "ai-vision-text",
        candidates: aiResult.candidates,
        rawText: aiResult.rawText || rawContent,
        previewUrl: undefined,
      };
    } catch (err: any) {
      if (!(err instanceof ImportDiagnosticError)) {
        console.error("[AI IMPORT TEXT ERROR]", err);
        let userMsg = err.message || "Unknown error parsing text";
        logger.data.rawError = userMsg;
        throw new ImportDiagnosticError(userMsg, logger.data, err);
      }
      throw err;
    }
  }
}
