import express from "express";
import { createServer } from "http";
import path from "path";
import dotenv from "dotenv";
import { initPushServer } from "./server/pushServer";

dotenv.config();

function getOpenRouterKey(): string {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey || apiKey.trim() === "" || apiKey === "dummy") {
    const err: any = new Error("OPENROUTER_API_KEY is not configured on the server.");
    err.code = "API_KEY_MISSING";
    throw err;
  }
  return apiKey;
}

async function fetchOpenRouter(payload: any) {
  const apiKey = getOpenRouterKey();
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://finlens.app", 
      "X-Title": "FinLens",
    },
    body: JSON.stringify(payload)
  });
  
  if (!response.ok) {
    let errorData = {};
    try { errorData = await response.json(); } catch(e) {}
    throw { status: response.status, data: errorData };
  }
  return response.json();
}

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const PORT = 3000;

  app.use(express.json({ limit: "50mb" }));

  // Initialize Web Push notification server
  initPushServer(app);

  // API routes FIRST
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/api/ai/status", async (req, res) => {
    try {
      getOpenRouterKey(); // Check if key exists
      res.json({ configured: true, status: "ready", message: "OpenRouter API connected successfully." });
    } catch (err: any) {
      if (err.code === "API_KEY_MISSING") {
        res.status(200).json({ configured: false, status: "unconfigured", message: "FinLens AI is temporarily unavailable." });
      } else {
        res.status(200).json({ configured: false, status: "error", message: "FinLens AI is temporarily unavailable." });
      }
    }
  });

  app.post("/api/ai/text", async (req, res) => {
    try {
      const { model, systemInstruction, prompt, responseFormat } = req.body;
      
      const messages = [];
      if (systemInstruction) {
        messages.push({ role: "system", content: systemInstruction });
      }
      messages.push({ role: "user", content: prompt });

      const payload: any = {
        model: model || process.env.OPENROUTER_TEXT_MODEL || "google/gemini-2.5-flash",
        messages,
        max_tokens: 1500,
        temperature: 0.1,
      };

      if (responseFormat === "json_object") {
        payload.response_format = { type: "json_object" };
      }

      const response = await fetchOpenRouter(payload);
      const content = response.choices?.[0]?.message?.content || "{}";
      
      // Attempt to parse JSON to return directly if requested
      if (responseFormat === "json_object") {
        try {
           const data = JSON.parse(content);
           return res.json(data);
        } catch(e) {
           return res.json({ result: content });
        }
      }
      
      res.json({ result: content });
    } catch (error: any) {
      console.error("Ask FinLens AI Error:", error);
      if (error.code === "API_KEY_MISSING" || error.status === 401) {
        res.status(401).json({ error: "API_KEY_INVALID", message: "FinLens AI is temporarily unavailable." });
      } else if (error.status === 429) {
        res.status(429).json({ error: "RATE_LIMIT", message: "AI service rate limit reached. Please wait a few seconds and try again." });
      } else {
        res.status(500).json({ error: "AI_SERVER_ERROR", message: "FinLens AI is temporarily unavailable." });
      }
    }
  });

  app.post("/api/ai/vision", async (req, res) => {
    try {
      const { model, systemInstruction, prompt, imageBase64, responseFormat } = req.body;
      
      const messages = [];
      if (systemInstruction) {
        messages.push({ role: "system", content: systemInstruction });
      }

      // Extract MIME type and base64 data
      let base64Data = imageBase64;
      if (imageBase64.includes(",")) {
        base64Data = imageBase64.split(",")[1];
      }
      
      const mimeMatch = imageBase64.match(/data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+).*,.*/);
      const mimeType = mimeMatch ? mimeMatch[1] : "image/jpeg";
      
      const imageUrl = `data:${mimeType};base64,${base64Data}`;
      
      messages.push({
        role: "user",
        content: [
          { type: "text", text: prompt },
          { type: "image_url", image_url: { url: imageUrl } }
        ]
      });

      const payload: any = {
        model: model || process.env.OPENROUTER_VISION_MODEL || "google/gemini-2.5-flash",
        messages,
        max_tokens: 1500,
        temperature: 0.1,
      };

      if (responseFormat === "json_object") {
        payload.response_format = { type: "json_object" };
      }

      const response = await fetchOpenRouter(payload);
      const content = response.choices?.[0]?.message?.content || "{}";
      
      if (responseFormat === "json_object") {
        try {
           const data = JSON.parse(content);
           return res.json(data);
        } catch(e) {
           // Fallback to text if JSON parse fails
           return res.json({ result: content });
        }
      }
      
      res.json({ result: content });
    } catch (error: any) {
      console.error("AI Import Vision Error:", error);
      if (error.code === "API_KEY_MISSING" || error.status === 401) {
        res.status(401).json({ error: "API_KEY_INVALID", message: "FinLens AI is temporarily unavailable." });
      } else if (error.status === 429) {
        res.status(429).json({ error: "RATE_LIMIT", message: "AI service rate limit reached. Please wait a few seconds and try again." });
      } else {
        res.status(500).json({ error: "AI_SERVER_ERROR", message: "FinLens AI is temporarily unavailable." });
      }
    }
  });

  // Backward compatibility for old UI until we refresh
  app.post("/api/ai/ask", (req, res) => res.status(410).json({ error: "GONE" }));
  app.post("/api/ai/import", (req, res) => res.status(410).json({ error: "GONE" }));

  // Catch-all 404 for unhandled API routes before falling back to SPA
  app.use("/api/*", (_req, res) => {
    res.status(404).json({ error: "NOT_FOUND", message: "API endpoint not found." });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: { server: httpServer },
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
