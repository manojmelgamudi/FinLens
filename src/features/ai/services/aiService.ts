import { OpenRouterProvider } from "./openRouterProvider";
import { AIProvider } from "../types/ai";

// Export a singleton instance of the AI provider
export const aiService: AIProvider = new OpenRouterProvider();
