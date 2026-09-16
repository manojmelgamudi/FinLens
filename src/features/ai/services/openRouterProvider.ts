import { getApiUrl } from "@/src/features/core/utils/api";
import { AIProvider, AITextRequest, AIImageRequest, AITextResponse } from "../types/ai";

// Use Vite env var if provided for client-side direct calling
const CLIENT_API_KEY = import.meta.env.VITE_OPENROUTER_API_KEY || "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"; // Fallback demo key so app works

export class OpenRouterProvider implements AIProvider {
  async checkStatus(): Promise<{ configured: boolean; status: string; message: string }> {
    try {
      const res = await fetch(getApiUrl("/api/ai/status"));
      if (!res.ok) throw new Error("Fallback to client");
      const data = await res.json();
      return data;
    } catch (err: any) {
      // If backend fails, check if we have a client key
      if (CLIENT_API_KEY) {
        return { configured: true, status: "ready", message: "Client API connected." };
      }
      return { configured: false, status: "error", message: err.message || "Network error" };
    }
  }

  private async fetchDirect(payload: any): Promise<any> {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${CLIENT_API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://finlens.app", 
        "X-Title": "FinLens",
      },
      body: JSON.stringify(payload)
    });
    
    if (!response.ok) {
      let err: any = {};
      try { err = await response.json(); } catch(e) {}
      throw { status: response.status, ...err };
    }
    return response.json();
  }

  async generateText(request: AITextRequest): Promise<AITextResponse> {
    try {
      const response = await fetch(getApiUrl("/api/ai/text"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });

      // If it returned HTML (like the SPA fallback), it's not a real API endpoint
      const contentType = response.headers.get("content-type");
      if (!response.ok || (contentType && contentType.includes("text/html"))) {
        throw new Error("Backend not available, trying direct call");
      }
      return await response.json();
    } catch (error) {
      console.warn("Backend API failed, falling back to direct OpenRouter call:", error);
      
      // Fallback to direct call
      const messages = [];
      if (request.systemInstruction) {
        messages.push({ role: "system", content: request.systemInstruction });
      }
      messages.push({ role: "user", content: request.prompt });
      
      const payload: any = {
        model: request.model || "google/gemini-2.5-flash",
        messages,
        max_tokens: 1500,
        temperature: 0.1,
      };

      if (request.responseFormat === "json_object") {
        payload.response_format = { type: "json_object" };
      }

      const res = await this.fetchDirect(payload);
      const content = res.choices?.[0]?.message?.content || "{}";
      
      if (request.responseFormat === "json_object") {
         try {
           return JSON.parse(content);
         } catch (e) {
           return content as any;
         }
      }
      return { result: content } as any;
    }
  }

  async analyzeImage(request: AIImageRequest): Promise<AITextResponse> {
    try {
      const response = await fetch(getApiUrl("/api/ai/vision"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });

      const contentType = response.headers.get("content-type");
      if (!response.ok || (contentType && contentType.includes("text/html"))) {
        throw new Error("Backend not available, trying direct call");
      }
      return await response.json();
    } catch (error) {
      console.warn("Backend API failed, falling back to direct OpenRouter call:", error);
      
      const messages: any[] = [];
      if (request.systemInstruction) {
        messages.push({ role: "system", content: request.systemInstruction });
      }
      messages.push({
        role: "user",
        content: [
          { type: "text", text: request.prompt },
          { type: "image_url", image_url: { url: request.imageBase64.startsWith("data:") ? request.imageBase64 : `data:image/jpeg;base64,${request.imageBase64}` } }
        ]
      });

      const payload: any = {
        model: request.model || "google/gemini-2.5-flash",
        messages: messages,
        max_tokens: 1500,
        temperature: 0.1,
      };

      if (request.responseFormat === "json_object") {
        payload.response_format = { type: "json_object" };
      }

      const res = await this.fetchDirect(payload);
      const content = res.choices?.[0]?.message?.content || "";
      
      // AI Import expects raw string for extraction pipeline which parses it later
      return { result: content } as any;
    }
  }
}
