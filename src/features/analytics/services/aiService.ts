import { getApiUrl } from "@/src/features/core/utils/api";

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

const AI_CONFIG = {
  timeout: 20000,
};

export async function askFinLensApi(prompt: string, financialContext: any): Promise<AskFinLensResponse> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new AiServiceError("OFFLINE", "You are offline. Ask FinLens requires an internet connection.");
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), AI_CONFIG.timeout);

  try {
    const response = await fetch(getApiUrl("/api/ai/ask"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        prompt,
        financialContext,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      let errorData: any = {};
      try {
        errorData = await response.json();
      } catch {
        // Response wasn't JSON
      }

      if (response.status === 401 || errorData.error === "API_KEY_INVALID" || errorData.error === "API_KEY_MISSING") {
        throw new AiServiceError("UNAUTHORIZED", errorData.message || "Gemini API key is missing or invalid on server.");
      }

      if (response.status === 429 || errorData.error === "RATE_LIMIT") {
        throw new AiServiceError("RATE_LIMIT", errorData.message || "Ask FinLens is temporarily busy. Try again shortly.");
      }

      throw new AiServiceError("SERVER_ERROR", errorData.message || "FinLens server encountered an error generating explanation.");
    }

    const data: AskFinLensResponse = await response.json();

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
    clearTimeout(timeoutId);

    if (error instanceof AiServiceError) {
      throw error;
    }

    if (error.name === "AbortError") {
      throw new AiServiceError("TIMEOUT", "FinLens took longer than expected to respond. Please try again.");
    }

    console.error("AskFinLens API Error:", error);
    throw new AiServiceError("SERVER_ERROR", error.message || "Unable to reach FinLens AI service.");
  }
}

export async function checkAiStatus(): Promise<{ configured: boolean; status: string; message: string }> {
  try {
    const res = await fetch(getApiUrl("/api/ai/status"));
    if (!res.ok) {
      return { configured: false, status: "error", message: "Server unreachable" };
    }
    return await res.json();
  } catch (err: any) {
    return { configured: false, status: "error", message: err.message || "Network error" };
  }
}
