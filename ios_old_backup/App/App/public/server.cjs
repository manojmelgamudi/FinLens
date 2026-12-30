var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server.ts
var import_express = __toESM(require("express"), 1);
var import_path2 = __toESM(require("path"), 1);
var import_vite = require("vite");
var import_genai = require("@google/genai");
var import_dotenv = __toESM(require("dotenv"), 1);
var pdfParseModule = __toESM(require("pdf-parse"), 1);
var XLSX = __toESM(require("xlsx"), 1);

// server/pushServer.ts
var import_web_push = __toESM(require("web-push"), 1);
var import_fs = __toESM(require("fs"), 1);
var import_path = __toESM(require("path"), 1);
var import_crypto = __toESM(require("crypto"), 1);
var DATA_DIR = import_path.default.join(process.cwd(), ".data");
var STORE_PATH = import_path.default.join(DATA_DIR, "push_store.json");
var VAPID_PATH = import_path.default.join(DATA_DIR, "vapid_keys.json");
var vapidKeys;
var storeData = {
  subscriptions: {},
  schedules: {}
};
function ensureDataDirectory() {
  if (!import_fs.default.existsSync(DATA_DIR)) {
    import_fs.default.mkdirSync(DATA_DIR, { recursive: true });
  }
}
function initVapidKeys() {
  ensureDataDirectory();
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    vapidKeys = {
      publicKey: process.env.VAPID_PUBLIC_KEY,
      privateKey: process.env.VAPID_PRIVATE_KEY
    };
  } else if (import_fs.default.existsSync(VAPID_PATH)) {
    try {
      vapidKeys = JSON.parse(import_fs.default.readFileSync(VAPID_PATH, "utf8"));
    } catch (e) {
      console.warn("[PushServer] Failed reading vapid_keys.json, generating new keys.");
      vapidKeys = import_web_push.default.generateVAPIDKeys();
      import_fs.default.writeFileSync(VAPID_PATH, JSON.stringify(vapidKeys, null, 2));
    }
  } else {
    vapidKeys = import_web_push.default.generateVAPIDKeys();
    import_fs.default.writeFileSync(VAPID_PATH, JSON.stringify(vapidKeys, null, 2));
  }
  import_web_push.default.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:notifications@finlens.app",
    vapidKeys.publicKey,
    vapidKeys.privateKey
  );
  console.log("[PushServer] VAPID initialized. Public key:", vapidKeys.publicKey.substring(0, 15) + "...");
}
function loadStore() {
  ensureDataDirectory();
  if (import_fs.default.existsSync(STORE_PATH)) {
    try {
      const content = import_fs.default.readFileSync(STORE_PATH, "utf8");
      storeData = JSON.parse(content);
      if (!storeData.subscriptions) storeData.subscriptions = {};
      if (!storeData.schedules) storeData.schedules = {};
    } catch (e) {
      console.error("[PushServer] Failed loading push store from disk:", e);
    }
  }
}
function saveStore() {
  try {
    ensureDataDirectory();
    import_fs.default.writeFileSync(STORE_PATH, JSON.stringify(storeData, null, 2));
  } catch (e) {
    console.error("[PushServer] Failed saving push store to disk:", e);
  }
}
function startNotificationDeliveryLoop() {
  setInterval(async () => {
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const pendingSchedules = Object.values(storeData.schedules).filter(
      (s) => s.status === "pending" && s.scheduledTime <= nowIso
    );
    if (pendingSchedules.length === 0) return;
    for (const schedule of pendingSchedules) {
      let targetSubs = [];
      if (schedule.installationId && storeData.subscriptions[schedule.installationId]) {
        const sub = storeData.subscriptions[schedule.installationId];
        if (sub.active) targetSubs.push(sub);
      }
      if (schedule.accountId) {
        const accountSubs = Object.values(storeData.subscriptions).filter(
          (sub) => sub.accountId === schedule.accountId && sub.active && sub.installationId !== schedule.installationId
        );
        targetSubs.push(...accountSubs);
      }
      if (targetSubs.length === 0) {
        schedule.status = "failed";
        schedule.updatedAt = Date.now();
        continue;
      }
      let sentCount = 0;
      for (const subData of targetSubs) {
        const payload = JSON.stringify({
          title: schedule.title,
          body: schedule.body,
          paymentId: schedule.paymentId,
          transactionType: schedule.transactionType,
          url: `/?paymentId=${schedule.paymentId}`,
          timestamp: Date.now()
        });
        try {
          await import_web_push.default.sendNotification(subData.subscription, payload);
          sentCount++;
        } catch (err) {
          console.error(`[PushServer] Push delivery failed for ${subData.installationId}:`, err.statusCode || err.message);
          if (err.statusCode === 404 || err.statusCode === 410) {
            subData.active = false;
            subData.updatedAt = Date.now();
          }
        }
      }
      if (sentCount > 0) {
        schedule.status = "sent";
      } else {
        schedule.status = "failed";
      }
      schedule.updatedAt = Date.now();
    }
    saveStore();
  }, 2e4);
}
function initPushServer(app) {
  initVapidKeys();
  loadStore();
  startNotificationDeliveryLoop();
  app.get("/api/push/vapid-key", (_req, res) => {
    res.json({ publicKey: vapidKeys.publicKey });
  });
  app.post("/api/push/register", (req, res) => {
    try {
      const {
        installationId,
        installationToken,
        subscription,
        timezone,
        appVersion,
        permissionState,
        accountId
      } = req.body;
      if (!installationId || !subscription || !subscription.endpoint) {
        return res.status(400).json({ error: "INVALID_PAYLOAD", message: "Missing installationId or subscription details." });
      }
      let token = installationToken;
      const existing = storeData.subscriptions[installationId];
      if (existing && existing.installationToken) {
        if (installationToken && installationToken !== existing.installationToken) {
          return res.status(401).json({ error: "UNAUTHORIZED", message: "Invalid installation token for existing device." });
        }
        token = existing.installationToken;
      } else {
        token = import_crypto.default.randomBytes(16).toString("hex");
      }
      storeData.subscriptions[installationId] = {
        installationId,
        installationToken: token,
        accountId: accountId || existing?.accountId || null,
        subscription,
        timezone: timezone || "UTC",
        appVersion: appVersion || "1.0.0",
        permissionState: permissionState || "granted",
        active: true,
        createdAt: existing?.createdAt || Date.now(),
        updatedAt: Date.now()
      };
      saveStore();
      res.json({
        success: true,
        installationId,
        installationToken: token,
        accountId: storeData.subscriptions[installationId].accountId
      });
    } catch (err) {
      console.error("[PushServer] Error in /api/push/register:", err);
      res.status(500).json({ error: "SERVER_ERROR", message: err.message });
    }
  });
  app.post("/api/push/link-account", (req, res) => {
    try {
      const { installationId, installationToken, accountId } = req.body;
      if (!installationId || !accountId) {
        return res.status(400).json({ error: "INVALID_PAYLOAD", message: "Missing installationId or accountId." });
      }
      const existing = storeData.subscriptions[installationId];
      if (existing) {
        if (installationToken && existing.installationToken && installationToken !== existing.installationToken) {
          return res.status(401).json({ error: "UNAUTHORIZED", message: "Invalid installation token." });
        }
        existing.accountId = accountId;
        existing.updatedAt = Date.now();
        saveStore();
      }
      res.json({ success: true, installationId, accountId });
    } catch (err) {
      console.error("[PushServer] Error in /api/push/link-account:", err);
      res.status(500).json({ error: "SERVER_ERROR", message: err.message });
    }
  });
  app.post("/api/push/sync-schedules", (req, res) => {
    try {
      const { installationId, installationToken, accountId, schedules } = req.body;
      if (!installationId || !Array.isArray(schedules)) {
        return res.status(400).json({ error: "INVALID_PAYLOAD", message: "Missing installationId or schedules array." });
      }
      const existingSub = storeData.subscriptions[installationId];
      if (existingSub && existingSub.installationToken && installationToken && installationToken !== existingSub.installationToken) {
        return res.status(401).json({ error: "UNAUTHORIZED", message: "Invalid installation token." });
      }
      const activePaymentIds = /* @__PURE__ */ new Set();
      for (const sch of schedules) {
        if (!sch.paymentId || !sch.scheduledTime || !sch.title) continue;
        activePaymentIds.add(sch.paymentId);
        const scheduleKey = `${installationId}_${sch.paymentId}_${sch.reminderType || "CUSTOM"}`;
        storeData.schedules[scheduleKey] = {
          id: scheduleKey,
          installationId,
          accountId: accountId || existingSub?.accountId || null,
          paymentId: sch.paymentId,
          reminderType: sch.reminderType || "CUSTOM",
          scheduledTime: sch.scheduledTime,
          title: sch.title,
          body: sch.body || "Upcoming FinLens payment reminder",
          transactionType: sch.transactionType,
          status: "pending",
          createdAt: storeData.schedules[scheduleKey]?.createdAt || Date.now(),
          updatedAt: Date.now()
        };
      }
      for (const [key, sch] of Object.entries(storeData.schedules)) {
        if (sch.installationId === installationId && sch.status === "pending") {
          if (!activePaymentIds.has(sch.paymentId)) {
            sch.status = "cancelled";
            sch.updatedAt = Date.now();
          }
        }
      }
      saveStore();
      res.json({
        success: true,
        synchronizedCount: schedules.length
      });
    } catch (err) {
      console.error("[PushServer] Error in /api/push/sync-schedules:", err);
      res.status(500).json({ error: "SERVER_ERROR", message: err.message });
    }
  });
  app.post("/api/push/test", async (req, res) => {
    try {
      const { installationId } = req.body;
      const subData = storeData.subscriptions[installationId];
      if (!subData || !subData.active) {
        return res.status(404).json({ error: "NOT_FOUND", message: "No active push subscription found for this installation ID." });
      }
      const testPayload = JSON.stringify({
        title: "FinLens Payment Reminder",
        body: "Lock Screen push notifications are active and ready on this device!",
        paymentId: "test_notification",
        url: "/settings/notifications",
        timestamp: Date.now()
      });
      await import_web_push.default.sendNotification(subData.subscription, testPayload);
      res.json({ success: true, message: "Test notification sent successfully." });
    } catch (err) {
      console.error("[PushServer] Test notification failed:", err);
      res.status(500).json({ error: "PUSH_FAILED", message: err.message || "Failed sending Web Push message." });
    }
  });
}

// server.ts
var pdfParse = pdfParseModule.default || pdfParseModule;
import_dotenv.default.config();
function getGenAIClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === "" || apiKey === "dummy") {
    const err = new Error("GEMINI_API_KEY is not configured on the server.");
    err.code = "API_KEY_MISSING";
    throw err;
  }
  return new import_genai.GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}
var aiSchema = {
  type: import_genai.Type.OBJECT,
  properties: {
    documentClassification: {
      type: import_genai.Type.STRING,
      description: "Classify into: UPI payment confirmation, Bank SMS screenshot, Bank transaction screenshot, Bank statement, Credit card statement, Credit card transaction, Debit card transaction, Wallet payment, Cash receipt, Store receipt, Restaurant receipt, Fuel receipt, Grocery receipt, Utility bill, Invoice, Salary credit, Refund, EMI payment, Loan payment, Subscription, CSV export, Excel statement, Unknown"
    },
    transactions: {
      type: import_genai.Type.ARRAY,
      description: "List of financial transactions extracted from input. Identify independently, never merge, never duplicate.",
      items: {
        type: import_genai.Type.OBJECT,
        properties: {
          type: {
            type: import_genai.Type.STRING,
            description: "Expense, Income, Transfer, Loan Given, Loan Received, Loan Payment, Bill Payment, Subscription, Refund, Investment Buy, Investment Sell, Saving, Adjustment, Unknown"
          },
          merchant: {
            type: import_genai.Type.STRING,
            description: "Cleaned merchant, vendor, or entity name (e.g. 'Amazon' not 'AMAZON PAY INDIA PRIVATE LIMITED'). Strip boilerplate. If transaction is with a person, put the person's name here too."
          },
          personName: {
            type: import_genai.Type.STRING,
            description: "If transaction involves a specific person (e.g. money lent to, borrowed from, or transferred to/from a person like 'Rahul' or 'Priya'), extract their full name here."
          },
          amount: {
            type: import_genai.Type.NUMBER,
            description: "Monetary value. Must be strictly numeric and positive. Reject IDs, phone numbers, balance figures, taxes, or dates."
          },
          currency: {
            type: import_genai.Type.STRING,
            description: "Detected currency symbol or code (e.g. \u20B9, INR, $, USD)"
          },
          date: {
            type: import_genai.Type.STRING,
            description: "Transaction date in YYYY-MM-DD format. Convert relative terms like 'Today' or 'Yesterday' based on context."
          },
          time: {
            type: import_genai.Type.STRING,
            description: "Transaction time in 24-hour HH:MM format if visible."
          },
          status: {
            type: import_genai.Type.STRING,
            description: "Payment status if visible: SUCCESS, PENDING, FAILED, CANCELLED, or REVERSED"
          },
          paymentMethod: {
            type: import_genai.Type.STRING,
            description: "UPI, Cash, Credit Card, Debit Card, Bank Transfer, NEFT, IMPS, RTGS, Wallet, Cheque, Unknown"
          },
          category: {
            type: import_genai.Type.STRING,
            description: "Inferred expense/income category (e.g. Food & Dining, Shopping, Fuel, Bills & Utilities, Travel, Salary, Medical, Loan, Transfer, Other)"
          },
          notes: {
            type: import_genai.Type.STRING,
            description: "Narrative, remark, or description provided in the transaction."
          },
          referenceNumber: {
            type: import_genai.Type.STRING,
            description: "UPI Reference ID, UTR Number, Transaction ID, Cheque No, or Invoice Number."
          },
          accountDetails: {
            type: import_genai.Type.STRING,
            description: "Source/Destination Bank name and account or card last 4 digits (e.g. 'HDFC Bank 4321')."
          },
          dueDate: {
            type: import_genai.Type.STRING,
            description: "Due date in YYYY-MM-DD if this represents a bill, invoice, or EMI due."
          },
          repaymentInfo: {
            type: import_genai.Type.STRING,
            description: "EMI tenure or installment detail if applicable (e.g. 'EMI 3 of 12')."
          },
          confidenceScores: {
            type: import_genai.Type.OBJECT,
            properties: {
              merchant: { type: import_genai.Type.NUMBER, description: "0-100 score" },
              amount: { type: import_genai.Type.NUMBER, description: "0-100 score" },
              date: { type: import_genai.Type.NUMBER, description: "0-100 score" },
              category: { type: import_genai.Type.NUMBER, description: "0-100 score" },
              paymentMethod: { type: import_genai.Type.NUMBER, description: "0-100 score" },
              type: { type: import_genai.Type.NUMBER, description: "0-100 score" },
              overall: { type: import_genai.Type.NUMBER, description: "0-100 score" }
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
  const app = (0, import_express.default)();
  const PORT = 3e3;
  app.use(import_express.default.json({ limit: "50mb" }));
  initPushServer(app);
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });
  app.get("/api/ai/status", async (req, res) => {
    try {
      const aiClient = getGenAIClient();
      await aiClient.models.generateContent({
        model: "gemini-3.6-flash",
        contents: [{ text: "ping" }]
      });
      res.json({ configured: true, status: "ready", message: "Gemini API connected successfully." });
    } catch (err) {
      if (err.code === "API_KEY_MISSING") {
        res.status(200).json({ configured: false, status: "unconfigured", message: "GEMINI_API_KEY environment variable is missing." });
      } else {
        res.status(200).json({ configured: false, status: "error", message: err.message || "Failed to reach Gemini API." });
      }
    }
  });
  const askSchema = {
    type: import_genai.Type.OBJECT,
    properties: {
      summary: { type: import_genai.Type.STRING, description: "A brief, 1-2 sentence high-level summary answering the question directly." },
      points: {
        type: import_genai.Type.ARRAY,
        description: "2 to 5 specific points breaking down the answer.",
        items: {
          type: import_genai.Type.OBJECT,
          properties: {
            label: { type: import_genai.Type.STRING, description: "Short title for the point (e.g. 'Food', 'Cash Runway', 'Increase')" },
            explanation: { type: import_genai.Type.STRING, description: "Clear explanation using verified numbers." }
          },
          required: ["label", "explanation"]
        }
      },
      referencedMetrics: {
        type: import_genai.Type.ARRAY,
        description: "List of metrics explicitly referenced (e.g. 'Total Spending', 'Net Worth').",
        items: { type: import_genai.Type.STRING }
      },
      suggestedAction: {
        type: import_genai.Type.OBJECT,
        description: "A single recommended UI action for the user to explore the data further.",
        properties: {
          type: { type: import_genai.Type.STRING, description: "One of: OPEN_SPENDING, OPEN_CATEGORY, OPEN_MERCHANT, OPEN_TIMELINE, OPEN_CASH_FLOW, OPEN_UPCOMING, OPEN_BUDGET, OPEN_PERSON, OPEN_INVESTMENT, OPEN_WEALTH, OPEN_RECURRING" },
          entityId: { type: import_genai.Type.STRING, description: "Optional ID (e.g., category ID, merchant name, person ID) if applicable." }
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
          temperature: 0.1
        }
      });
      const data = JSON.parse(response.text || "{}");
      res.json(data);
    } catch (error) {
      console.error("Ask FinLens AI Error:", error);
      if (error.code === "API_KEY_MISSING" || error.message?.includes("API_KEY_INVALID") || error.status === 400 && error.message?.includes("key")) {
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
      const contents = [];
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
      if (rawBase64 && (effectiveMime.includes("pdf") || fileName && fileName.endsWith(".pdf"))) {
        try {
          const buffer = Buffer.from(rawBase64, "base64");
          const parsedPdf = await pdfParse(buffer);
          if (parsedPdf && parsedPdf.text && parsedPdf.text.trim().length > 30) {
            contents.push({
              text: `EXTRACTED PDF DOCUMENT TEXT:
${parsedPdf.text.slice(0, 5e4)}`
            });
            if (prompt) contents.push({ text: `USER PROMPT / CONTEXT: ${prompt}` });
          } else {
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
      } else if (rawBase64 && (effectiveMime.includes("csv") || effectiveMime.includes("spreadsheet") || effectiveMime.includes("excel") || fileName && (fileName.endsWith(".csv") || fileName.endsWith(".xlsx") || fileName.endsWith(".xls")))) {
        try {
          const buffer = Buffer.from(rawBase64, "base64");
          const workbook = XLSX.read(buffer, { type: "buffer" });
          let spreadsheetText = "";
          for (const sheetName of workbook.SheetNames) {
            const worksheet = workbook.Sheets[sheetName];
            const csvData = XLSX.utils.sheet_to_csv(worksheet);
            spreadsheetText += `--- SHEET: ${sheetName} ---
${csvData}

`;
          }
          contents.push({
            text: `EXTRACTED SPREADSHEET DATA:
${spreadsheetText.slice(0, 6e4)}`
          });
          if (prompt) contents.push({ text: `USER PROMPT / CONTEXT: ${prompt}` });
        } catch (xlsxErr) {
          console.error("Spreadsheet parse error:", xlsxErr);
          return res.status(400).json({
            error: "FILE_PARSE_ERROR",
            message: "Unable to parse spreadsheet file structure. Please ensure it is a valid Excel or CSV file."
          });
        }
      } else if (rawBase64) {
        contents.push({
          inlineData: {
            data: rawBase64,
            mimeType: effectiveMime
          }
        });
        if (prompt) contents.push({ text: prompt });
      } else if (prompt) {
        contents.push({ text: prompt });
      } else {
        return res.status(400).json({
          error: "MISSING_INPUT",
          message: "Please provide a image, document, spreadsheet, or text description to import."
        });
      }
      const response = await aiClient.models.generateContent({
        model: "gemini-3.6-flash",
        contents,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          responseSchema: aiSchema,
          temperature: 0.1
        }
      });
      if (!response.text) {
        throw new Error("No response content generated from AI model.");
      }
      const data = JSON.parse(response.text);
      res.json(data);
    } catch (error) {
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
  app.use("/api/*", (_req, res) => {
    res.status(404).json({ error: "NOT_FOUND", message: "API endpoint not found." });
  });
  if (process.env.NODE_ENV !== "production") {
    const vite = await (0, import_vite.createServer)({
      server: { middlewareMode: true, allowedHosts: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = import_path2.default.join(process.cwd(), "dist");
    app.use(import_express.default.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(import_path2.default.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}
startServer();
//# sourceMappingURL=server.cjs.map
