import { aiService } from "./aiService";
import { ASK_FINLENS_SYSTEM_PROMPT, ASK_FINLENS_RESPONSE_SCHEMA } from "../prompts/askFinLens";

export interface AskFinLensResponse {
  summary: string;
  points: { label: string; explanation: string }[];
  referencedMetrics: string[];
  suggestedAction?: {
    type: string;
    entityId?: string;
    label?: string;
  };
}

export type AiErrorType = "OFFLINE" | "TIMEOUT" | "SERVER_ERROR" | "RATE_LIMIT" | "UNAUTHORIZED" | "UNKNOWN" | "INVALID_RESPONSE";

export class AiServiceError extends Error {
  constructor(public type: AiErrorType, message: string) {
    super(message);
    this.name = "AiServiceError";
  }
}

export async function askFinLensApi(prompt: string, financialContext: any): Promise<AskFinLensResponse> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new AiServiceError("OFFLINE", "You are offline. Ask FinLens requires an internet connection.");
  }

  try {
    const { getCurrencyConfig } = await import("@/src/features/core/utils/utils");
    const currency = getCurrencyConfig();
    const contextString = `VERIFIED FINLENS CONTEXT:\n${JSON.stringify(financialContext, null, 2)}`;
    const fullSystemPrompt = `${ASK_FINLENS_SYSTEM_PROMPT}\n\nIMPORTANT: The user's active currency is ${currency.code} (Symbol: ${currency.symbol}). You MUST format ALL monetary values in your response using the symbol "${currency.symbol}". Do NOT use "$" unless the user's currency is USD.\n\n${ASK_FINLENS_RESPONSE_SCHEMA}\n\n${contextString}`;

    const response = await aiService.generateText({
      prompt,
      systemInstruction: fullSystemPrompt,
      responseFormat: "json_object"
    });

    const data: AskFinLensResponse = response.result || response;

    if (!data || typeof data.summary !== "string") {
      throw new AiServiceError("INVALID_RESPONSE", "FinLens couldn't format the explanation response.");
    }

    return {
      summary: data.summary,
      points: Array.isArray(data.points) ? data.points : [],
      referencedMetrics: Array.isArray(data.referencedMetrics) ? data.referencedMetrics : [],
      suggestedAction: data.suggestedAction,
    };
  } catch (error: any) {
    if (error instanceof AiServiceError) {
      throw error;
    }
    
    if (error.status === 401 || error.error === "API_KEY_INVALID" || error.error === "API_KEY_MISSING") {
      throw new AiServiceError("UNAUTHORIZED", error.message || "API key is missing or invalid on server.");
    }

    if (error.status === 429 || error.error === "RATE_LIMIT") {
      throw new AiServiceError("RATE_LIMIT", error.message || "Ask FinLens is temporarily busy. Try again shortly.");
    }
    
    if (error.name === "AbortError" || error.status === 408) {
      throw new AiServiceError("TIMEOUT", "FinLens took longer than expected to respond. Please try again.");
    }

    console.error("AskFinLens API Error:", error);
    throw new AiServiceError("SERVER_ERROR", error.message || "Unable to reach FinLens AI service.");
  }
}
