import { aiService } from "./aiService";
import { TRANSACTION_EXTRACTION_PROMPT } from "../prompts/transactionExtraction";
import { ImportTransactionCandidate } from "../../import/types";

export async function extractTransactionsFromImage(base64DataUrl: string): Promise<{ candidates: ImportTransactionCandidate[], documentType: string, overallConfidence: number, rawText?: string }> {
  try {
    const response = await aiService.analyzeImage({
      prompt: "Extract financial transactions from this image as JSON.",
      systemInstruction: TRANSACTION_EXTRACTION_PROMPT,
      imageBase64: base64DataUrl,
      responseFormat: "json_object"
    });

    let data = response.result || response;
    
    // If the response is a string (e.g. from OpenRouter fallback), we need to parse it
    if (typeof data === 'string') {
      try {
        // Strip out markdown code blocks if the AI included them
        const cleaned = data.replace(/```json/g, "").replace(/```/g, "").trim();
        data = JSON.parse(cleaned);
      } catch (e) {
        console.error("Failed to parse AI vision response:", e);
        data = {};
      }
    }

    const candidates: ImportTransactionCandidate[] = [];

    // If the model returned a single "transaction" object instead of an array
    if (data && data.transaction && !data.transactions) {
      data.transactions = [data.transaction];
    }

    if (data && Array.isArray(data.transactions)) {
      data.transactions.forEach((tx: any) => {
        // Parse raw fields
        const rawAmount = tx.amount !== null && tx.amount !== undefined ? parseFloat(tx.amount) : NaN;
        const name = tx.person || tx.merchant || "";
        const rawType = tx.direction || tx.transactionType || "unknown";
        const date = tx.transactionDate || "";
        
        // Compute missing states
        const isMissingAmount = isNaN(rawAmount);
        const isMissingDate = !date;
        const isMissingName = !name;
        const isMissingType = rawType === "unknown";

        // Needs review if flagged by AI or missing critical fields or low confidence
        const needsReview = tx.needsReview === true || isMissingAmount || isMissingDate || isMissingName || isMissingType || (tx.confidence && tx.confidence < 80);

        candidates.push({
          id: crypto.randomUUID(),
          status: needsReview ? "needs-review" : "ready", 
          type: (rawType === "income" ? "income" : rawType === "expense" ? "expense" : "unknown") as any,
          name: name,
          amount: isNaN(rawAmount) ? 0 : rawAmount,
          date: date,
          time: tx.transactionTime || undefined,
          category: tx.category || "",
          referenceId: tx.referenceId || undefined,
          source: tx.paymentMethod || "ai-vision",
          fieldStatus: {
            amount: { isMissing: isMissingAmount, needsReview: isMissingAmount || tx.confidence < 80, confidence: tx.confidence || 100 },
            date: { isMissing: isMissingDate, needsReview: isMissingDate || tx.confidence < 80, confidence: tx.confidence || 100 },
            name: { isMissing: isMissingName, needsReview: isMissingName || tx.confidence < 80, confidence: tx.confidence || 100 },
            type: { isMissing: isMissingType, needsReview: isMissingType || tx.confidence < 80, confidence: tx.confidence || 100 }
          }
        });
      });
    }

    return { 
      candidates, 
      documentType: data.documentType || "unknown", 
      overallConfidence: data.overallConfidence || 100,
      rawText: JSON.stringify(data) 
    };
  } catch (error) {
    console.error("AI Extraction error:", error);
    throw error;
  }
}
export async function extractTransactionsFromText(text: string): Promise<{ candidates: ImportTransactionCandidate[], documentType: string, overallConfidence: number, rawText?: string }> {
  try {
    const response = await aiService.analyzeImage({
      prompt: "Extract financial transactions from this text as JSON.\n\nTEXT:\n" + text,
      systemInstruction: TRANSACTION_EXTRACTION_PROMPT,
      imageBase64: "", // Not used
      responseFormat: "json_object"
    });

    let data = response.result || response;
    
    if (typeof data === 'string') {
      try {
        const cleaned = data.replace(/```json/g, "").replace(/```/g, "").trim();
        data = JSON.parse(cleaned);
      } catch (e) {
        console.error("Failed to parse AI vision response:", e);
        data = {};
      }
    }

    const candidates: ImportTransactionCandidate[] = [];

    if (data && data.transaction && !data.transactions) {
      data.transactions = [data.transaction];
    }

    if (data && Array.isArray(data.transactions)) {
      data.transactions.forEach((tx: any) => {
        const rawAmount = tx.amount !== null && tx.amount !== undefined ? parseFloat(tx.amount) : NaN;
        const name = tx.person || tx.merchant || "";
        const rawType = tx.direction || tx.transactionType || "unknown";
        const date = tx.transactionDate || "";
        
        const isMissingAmount = isNaN(rawAmount);
        const isMissingDate = !date;
        const isMissingName = !name;
        const isMissingType = rawType === "unknown";

        const needsReview = tx.needsReview === true || isMissingAmount || isMissingDate || isMissingName || isMissingType || (tx.confidence && tx.confidence < 80);

        candidates.push({
          id: crypto.randomUUID(),
          status: needsReview ? "needs-review" : "ready", 
          type: (rawType === "income" ? "income" : rawType === "expense" ? "expense" : "unknown") as any,
          name: name,
          amount: isNaN(rawAmount) ? 0 : rawAmount,
          date: date,
          time: tx.transactionTime || undefined,
          category: tx.category || "",
          referenceId: tx.referenceId || undefined,
          source: tx.paymentMethod || "ai-vision",
          fieldStatus: {
            amount: { isMissing: isMissingAmount, needsReview: isMissingAmount || tx.confidence < 80, confidence: tx.confidence || 100 },
            date: { isMissing: isMissingDate, needsReview: isMissingDate || tx.confidence < 80, confidence: tx.confidence || 100 },
            name: { isMissing: isMissingName, needsReview: isMissingName || tx.confidence < 80, confidence: tx.confidence || 100 },
            type: { isMissing: isMissingType, needsReview: isMissingType || tx.confidence < 80, confidence: tx.confidence || 100 }
          }
        });
      });
    }

    return { 
      candidates, 
      documentType: data.documentType || "text", 
      overallConfidence: data.overallConfidence || 100,
      rawText: JSON.stringify(data) 
    };
  } catch (error) {
    console.error("AI Text Extraction error:", error);
    throw error;
  }
}
