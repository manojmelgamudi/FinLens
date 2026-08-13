import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type, Schema } from "@google/genai";
import dotenv from "dotenv";
import * as pdfParseModule from "pdf-parse";
import * as XLSX from "xlsx";
import { initPushServer } from "./server/pushServer";

const pdfParse = (pdfParseModule as any).default || pdfParseModule;

dotenv.config();

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === "" || apiKey === "dummy") {
    const err: any = new Error("GEMINI_API_KEY is not configured on the server.");
    err.code = "API_KEY_MISSING";
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

const aiSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    documentClassification: {
      type: Type.STRING,
      description: "Classify into: UPI payment confirmation, Bank SMS screenshot, Bank transaction screenshot, Bank statement, Credit card statement, Credit card transaction, Debit card transaction, Wallet payment, Cash receipt, Store receipt, Restaurant receipt, Fuel receipt, Grocery receipt, Utility bill, Invoice, Salary credit, Refund, EMI payment, Loan payment, Subscription, CSV export, Excel statement, Unknown",
    },
    transactions: {
      type: Type.ARRAY,
      description: "List of financial transactions extracted from input. Identify independently, never merge, never duplicate.",
      items: {
        type: Type.OBJECT,
        properties: {
          type: { 
            type: Type.STRING, 
            description: "Expense, Income, Transfer, Loan Given, Loan Received, Loan Payment, Bill Payment, Subscription, Refund, Investment Buy, Investment Sell, Saving, Adjustment, Unknown" 
          },
          merchant: { 
            type: Type.STRING, 
            description: "Cleaned merchant, vendor, or entity name (e.g. 'Amazon' not 'AMAZON PAY INDIA PRIVATE LIMITED'). Strip boilerplate. If transaction is with a person, put the person's name here too." 
          },
          personName: {
            type: Type.STRING,
            description: "If transaction involves a specific person (e.g. money lent to, borrowed from, or transferred to/from a person like 'Rahul' or 'Priya'), extract their full name here."
          },
          amount: { 
            type: Type.NUMBER, 
            description: "Monetary value. Must be strictly numeric and positive. Reject IDs, phone numbers, balance figures, taxes, or dates." 
          },
          currency: { 
            type: Type.STRING, 
            description: "Detected currency symbol or code (e.g. ₹, INR, $, USD)" 
          },
          date: { 
            type: Type.STRING, 
            description: "Transaction date in YYYY-MM-DD format. Convert relative terms like 'Today' or 'Yesterday' based on context." 
          },
          time: { 
            type: Type.STRING, 
            description: "Transaction time in 24-hour HH:MM format if visible." 
          },
          status: {
            type: Type.STRING,
            description: "Payment status if visible: SUCCESS, PENDING, FAILED, CANCELLED, or REVERSED"
          },
          paymentMethod: { 
            type: Type.STRING, 
            description: "UPI, Cash, Credit Card, Debit Card, Bank Transfer, NEFT, IMPS, RTGS, Wallet, Cheque, Unknown" 
          },
          category: { 
            type: Type.STRING, 
            description: "Inferred expense/income category (e.g. Food & Dining, Shopping, Fuel, Bills & Utilities, Travel, Salary, Medical, Loan, Transfer, Other)" 
          },
          notes: { 
            type: Type.STRING, 
            description: "Narrative, remark, or description provided in the transaction." 
          },
          referenceNumber: { 
            type: Type.STRING, 
            description: "UPI Reference ID, UTR Number, Transaction ID, Cheque No, or Invoice Number." 
          },
          accountDetails: { 
            type: Type.STRING, 
            description: "Source/Destination Bank name and account or card last 4 digits (e.g. 'HDFC Bank 4321')." 
          },
          dueDate: {
            type: Type.STRING,
            description: "Due date in YYYY-MM-DD if this represents a bill, invoice, or EMI due."
          },
          repaymentInfo: {
            type: Type.STRING,
            description: "EMI tenure or installment detail if applicable (e.g. 'EMI 3 of 12')."
          },
          confidenceScores: {
            type: Type.OBJECT,
            properties: {
              merchant: { type: Type.NUMBER, description: "0-100 score" },
              amount: { type: Type.NUMBER, description: "0-100 score" },
              date: { type: Type.NUMBER, description: "0-100 score" },
              category: { type: Type.NUMBER, description: "0-100 score" },
              paymentMethod: { type: Type.NUMBER, description: "0-100 score" },
              type: { type: Type.NUMBER, description: "0-100 score" },
              overall: { type: Type.NUMBER, description: "0-100 score" }
            },
            required: ["merchant", "amount", "date", "category", "paymentMethod", "type", "overall"]
          }
        },
        required: ["type", "merchant", "amount", "date", "category", "confidenceScores"]
      }
    }
  },
  required: ["documentClassification", "transactions"]
};

async function startServer() {
  const app = express();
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
      const aiClient = getGenAIClient();
      await aiClient.models.generateContent({
        model: "gemini-3.6-flash",
        contents: [{ text: "ping" }],
      });
      res.json({ configured: true, status: "ready", message: "Gemini API connected successfully." });
    } catch (err: any) {
      if (err.code === "API_KEY_MISSING") {
        res.status(200).json({ configured: false, status: "unconfigured", message: "GEMINI_API_KEY environment variable is missing." });
      } else {
        res.status(200).json({ configured: false, status: "error", message: err.message || "Failed to reach Gemini API." });
      }
    }
  });

  const askSchema: Schema = {
    type: Type.OBJECT,
    properties: {
      summary: { type: Type.STRING, description: "A brief, 1-2 sentence high-level summary answering the question directly." },
      points: {
        type: Type.ARRAY,
        description: "2 to 5 specific points breaking down the answer.",
        items: {
          type: Type.OBJECT,
          properties: {
            label: { type: Type.STRING, description: "Short title for the point (e.g. 'Food', 'Cash Runway', 'Increase')" },
            explanation: { type: Type.STRING, description: "Clear explanation using verified numbers." }
          },
          required: ["label", "explanation"]
        }
      },
      referencedMetrics: {
        type: Type.ARRAY,
        description: "List of metrics explicitly referenced (e.g. 'Total Spending', 'Net Worth').",
        items: { type: Type.STRING }
      },
      suggestedAction: {
        type: Type.OBJECT,
        description: "A single recommended UI action for the user to explore the data further.",
        properties: {
          type: { type: Type.STRING, description: "One of: OPEN_SPENDING, OPEN_CATEGORY, OPEN_MERCHANT, OPEN_TIMELINE, OPEN_CASH_FLOW, OPEN_UPCOMING, OPEN_BUDGET, OPEN_PERSON, OPEN_INVESTMENT, OPEN_WEALTH, OPEN_RECURRING" },
          entityId: { type: Type.STRING, description: "Optional ID (e.g., category ID, merchant name, person ID) if applicable." }
        },
        required: ["type"]
      }
    },
    required: ["summary", "points", "referencedMetrics"]
  };

  app.post("/api/ai/ask", async (req, res) => {
    try {
      const { prompt, financialContext } = req.body;
      const aiClient = getGenAIClient();
      
      const systemInstruction = `You are the FinLens financial data explanation assistant. 
Your ONLY job is to explain the financial facts supplied in the structured FinLens context.

CRITICAL RULES:
1. Do not invent or hallucinate financial values.
2. Do not calculate unsupported balances or differences (use what is provided).
3. Distinguish actual (happened), scheduled (future), and expected (projected) values.
4. Keep answers concise, neutral, and easily understandable. Avoid generic filler.
5. If the required information to answer the question is NOT in the context, explicitly say so.
6. Do NOT give unsolicited personalized investment or budgeting advice.
7. Return your response in the strictly required structured JSON format.

VERIFIED FINLENS CONTEXT:
${JSON.stringify(financialContext, null, 2)}`;

      const response = await aiClient.models.generateContent({
        model: "gemini-3.6-flash",
        contents: [{ text: prompt }],
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: askSchema,
          temperature: 0.1,
        }
      });

      const data = JSON.parse(response.text || "{}");
      res.json(data);
    } catch (error: any) {
      console.error("Ask FinLens AI Error:", error);
      if (error.code === "API_KEY_MISSING" || error.message?.includes("API_KEY_INVALID") || (error.status === 400 && error.message?.includes("key"))) {
        res.status(401).json({ error: "API_KEY_INVALID", message: "Gemini API key is missing or invalid on the server." });
      } else if (error.status === 429) {
        res.status(429).json({ error: "RATE_LIMIT", message: "AI service rate limit reached. Please wait a few seconds and try again." });
      } else {
        res.status(500).json({ error: "AI_SERVER_ERROR", message: error.message || "Failed to process question." });
      }
    }
  });

  app.post("/api/ai/import", async (req, res) => {
    try {
      const { prompt, imageBase64, fileBase64, mimeType, fileName, learningContext } = req.body;
      const aiClient = getGenAIClient();
      const rawBase64 = fileBase64 || imageBase64;
      const effectiveMime = mimeType || "image/jpeg";

      const contents: any[] = [];
      let systemPrompt = `You are FinLens's core AI extraction engine. You convert raw unstructured inputs (UPI screenshots, receipts, invoices, bank statements, PDFs, spreadsheets, and natural language prompts) into clean, structured, verified FinLens financial transaction models.

CLASSIFICATION & CONTEXT GUIDELINES:
1. Document Identification: First classify the input type.
2. Transaction Types:
   - Expense: Money paid to stores, vendors, merchants, or online services.
   - Income: Salary, interest, dividend, cashback, or incoming business credit.
   - Loan Given: Money lent to a person or friend (e.g. "Lent 500 to Rahul").
   - Loan Received: Money borrowed from a person or lender (e.g. "Borrowed 2000 from Priya").
   - Loan Payment: Repaying a loan, paying an EMI, or receiving a repayment from a person.
   - Bill Payment: Utility bills (electricity, water, mobile recharge, internet, gas).
   - Subscription: Recurring media/SaaS services (Netflix, Spotify, Google One).
   - Refund: Reversal or refund for a cancelled transaction.
   - Transfer: ONLY when transferring funds between the user's OWN bank accounts/wallets.
3. Merchant & Person Identification:
   - Clean up merchant name (e.g. "Swiggy" instead of "SWIGGY BANGALORE IN").
   - If money is transferred to or received from a named individual (e.g. "Sent to Rahul Sharma", "Received from Amit"), extract personName = "Rahul Sharma".
4. Status Tracking:
   - Identify payment status explicitly. Is it SUCCESS, PENDING, FAILED, CANCELLED, or REVERSED?
5. Reference & Account Extraction:
   - Extract UPI Ref / UTR / Txn ID if visible.
   - Extract Bank name or last 4 digits of source/destination account (e.g. 'HDFC Bank XX4321').
6. Date & Time Preservation:
   - Convert dates into YYYY-MM-DD. Convert relative terms like 'Today' or 'Yesterday' based on context.
   - Extract 24-hour time (HH:MM) if present. Never invent missing dates or times.
7. Amount Integrity:
   - Must be strictly positive number. Never include currency symbols in the numeric amount.
8. Multiple Transactions:
   - In bank statements, PDFs, or CSV spreadsheets, extract every transaction entry independently as a separate item.
9. Scoring:
   - Assign realistic confidence scores (0-100) per field and overall.`;

      if (learningContext && Array.isArray(learningContext) && learningContext.length > 0) {
        systemPrompt += "\n\nUSER CORRECTIONS HISTORY (apply these mappings for categories and merchants):\n" + JSON.stringify(learningContext);
      }

      // Handle PDF inputs
      if (rawBase64 && (effectiveMime.includes("pdf") || (fileName && fileName.endsWith(".pdf")))) {
        try {
          const buffer = Buffer.from(rawBase64, "base64");
          const parsedPdf = await pdfParse(buffer);
          if (parsedPdf && parsedPdf.text && parsedPdf.text.trim().length > 30) {
            contents.push({
              text: `EXTRACTED PDF DOCUMENT TEXT:\n${parsedPdf.text.slice(0, 50000)}`
            });
            if (prompt) contents.push({ text: `USER PROMPT / CONTEXT: ${prompt}` });
          } else {
            // PDF might be scanned or image-based; send inlineData directly
            contents.push({
              inlineData: {
                data: rawBase64,
                mimeType: "application/pdf"
              }
            });
            if (prompt) contents.push({ text: `USER PROMPT / CONTEXT: ${prompt}` });
          }
        } catch (pdfErr) {
          console.warn("pdf-parse fallback to inlineData:", pdfErr);
          contents.push({
            inlineData: {
              data: rawBase64,
              mimeType: "application/pdf"
            }
          });
          if (prompt) contents.push({ text: `USER PROMPT / CONTEXT: ${prompt}` });
        }
      }
      // Handle Excel / CSV inputs
      else if (rawBase64 && (
        effectiveMime.includes("csv") || 
        effectiveMime.includes("spreadsheet") || 
        effectiveMime.includes("excel") || 
        (fileName && (fileName.endsWith(".csv") || fileName.endsWith(".xlsx") || fileName.endsWith(".xls")))
      )) {
        try {
          const buffer = Buffer.from(rawBase64, "base64");
          const workbook = XLSX.read(buffer, { type: "buffer" });
          let spreadsheetText = "";
          for (const sheetName of workbook.SheetNames) {
            const worksheet = workbook.Sheets[sheetName];
            const csvData = XLSX.utils.sheet_to_csv(worksheet);
            spreadsheetText += `--- SHEET: ${sheetName} ---\n${csvData}\n\n`;
          }
          contents.push({
            text: `EXTRACTED SPREADSHEET DATA:\n${spreadsheetText.slice(0, 60000)}`
          });
          if (prompt) contents.push({ text: `USER PROMPT / CONTEXT: ${prompt}` });
        } catch (xlsxErr: any) {
          console.error("Spreadsheet parse error:", xlsxErr);
          return res.status(400).json({
            error: "FILE_PARSE_ERROR",
            message: "Unable to parse spreadsheet file structure. Please ensure it is a valid Excel or CSV file."
          });
        }
      }
      // Handle Image inputs
      else if (rawBase64) {
        contents.push({
          inlineData: {
            data: rawBase64,
            mimeType: effectiveMime
          }
        });
        if (prompt) contents.push({ text: prompt });
      }
      // Handle Pure Prompt (Natural Language / Voice transcript)
      else if (prompt) {
        contents.push({ text: prompt });
      } else {
        return res.status(400).json({
          error: "MISSING_INPUT",
          message: "Please provide a image, document, spreadsheet, or text description to import."
        });
      }

      const response = await aiClient.models.generateContent({
        model: "gemini-3.6-flash",
        contents: contents,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          responseSchema: aiSchema,
          temperature: 0.1,
        }
      });

      if (!response.text) {
        throw new Error("No response content generated from AI model.");
      }

      const data = JSON.parse(response.text);
      res.json(data);
    } catch (error: any) {
      console.error("AI Import Error:", error);
      const errMsg = error.message || "";
      if (errMsg.includes("API_KEY_INVALID") || error.status === 400 && errMsg.includes("key")) {
        res.status(500).json({
          error: "API_KEY_INVALID",
          message: "The Gemini API key is missing or invalid. Please configure GEMINI_API_KEY in settings."
        });
      } else if (errMsg.includes("RESOURCE_EXHAUSTED") || error.status === 429) {
        res.status(429).json({
          error: "RATE_LIMIT",
          message: "AI service rate limit reached. Please wait a few seconds and try again."
        });
      } else {
        res.status(500).json({
          error: "AI_EXTRACTION_FAILED",
          message: `Failed to extract financial data: ${errMsg || "Unknown server error"}`
        });
      }
    }
  });

  // Catch-all 404 for unhandled API routes before falling back to SPA
  app.use("/api/*", (_req, res) => {
    res.status(404).json({ error: "NOT_FOUND", message: "API endpoint not found." });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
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

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

