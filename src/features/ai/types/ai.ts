export interface AITextRequest {
  prompt: string;
  systemInstruction?: string;
  model?: string;
  responseFormat?: "json_object" | "text";
}

export interface AIImageRequest {
  prompt: string;
  imageBase64: string; // Base64 encoded image or Data URL
  systemInstruction?: string;
  model?: string;
  responseFormat?: "json_object" | "text";
}

export interface AITextResponse {
  result: string | any;
}

export interface AIProvider {
  generateText(request: AITextRequest): Promise<AITextResponse>;
  analyzeImage(request: AIImageRequest): Promise<AITextResponse>;
  checkStatus(): Promise<{ configured: boolean; status: string; message: string }>;
}
