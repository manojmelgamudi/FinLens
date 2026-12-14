import express from "express";
import webpush from "web-push";
import fs from "fs";
import path from "path";
import crypto from "crypto";

interface PushSubscriptionData {
  installationId: string;
  installationToken: string;
  accountId?: string | null;
  subscription: webpush.PushSubscription;
  timezone: string;
  appVersion?: string;
  permissionState?: string;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

interface PushScheduleData {
  id: string;
  installationId: string;
  accountId?: string | null;
  paymentId: string;
  reminderType: "DAY_BEFORE" | "SAME_DAY" | "OVERDUE" | "CUSTOM";
  scheduledTime: string; // ISO String
  title: string;
  body: string;
  transactionType?: string;
  status: "pending" | "sent" | "cancelled" | "failed" | "expired_subscription";
  createdAt: number;
  updatedAt: number;
}

interface StoreData {
  subscriptions: Record<string, PushSubscriptionData>;
  schedules: Record<string, PushScheduleData>;
}

const DATA_DIR = path.join(process.cwd(), ".data");
const STORE_PATH = path.join(DATA_DIR, "push_store.json");
const VAPID_PATH = path.join(DATA_DIR, "vapid_keys.json");

let vapidKeys: { publicKey: string; privateKey: string };
let storeData: StoreData = {
  subscriptions: {},
  schedules: {},
};

function ensureDataDirectory() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function initVapidKeys() {
  ensureDataDirectory();

  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    vapidKeys = {
      publicKey: process.env.VAPID_PUBLIC_KEY,
      privateKey: process.env.VAPID_PRIVATE_KEY,
    };
  } else if (fs.existsSync(VAPID_PATH)) {
    try {
      vapidKeys = JSON.parse(fs.readFileSync(VAPID_PATH, "utf8"));
    } catch (e) {
      console.warn("[PushServer] Failed reading vapid_keys.json, generating new keys.");
      vapidKeys = webpush.generateVAPIDKeys();
      fs.writeFileSync(VAPID_PATH, JSON.stringify(vapidKeys, null, 2));
    }
  } else {
    vapidKeys = webpush.generateVAPIDKeys();
    fs.writeFileSync(VAPID_PATH, JSON.stringify(vapidKeys, null, 2));
  }

  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:notifications@finlens.app",
    vapidKeys.publicKey,
    vapidKeys.privateKey
  );

  console.log("[PushServer] VAPID initialized. Public key:", vapidKeys.publicKey.substring(0, 15) + "...");
}

function loadStore() {
  ensureDataDirectory();
  if (fs.existsSync(STORE_PATH)) {
    try {
      const content = fs.readFileSync(STORE_PATH, "utf8");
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
    fs.writeFileSync(STORE_PATH, JSON.stringify(storeData, null, 2));
  } catch (e) {
    console.error("[PushServer] Failed saving push store to disk:", e);
  }
}

// Background scheduler loop that checks for due Web Push notifications every 20s
function startNotificationDeliveryLoop() {
  setInterval(async () => {
    const nowIso = new Date().toISOString();
    const pendingSchedules = Object.values(storeData.schedules).filter(
      (s) => s.status === "pending" && s.scheduledTime <= nowIso
    );

    if (pendingSchedules.length === 0) return;

    for (const schedule of pendingSchedules) {
      // Find matching subscriptions for this installation or account
      let targetSubs: PushSubscriptionData[] = [];

      if (schedule.installationId && storeData.subscriptions[schedule.installationId]) {
        const sub = storeData.subscriptions[schedule.installationId];
        if (sub.active) targetSubs.push(sub);
      }

      // If user is signed in with accountId, also send to other active devices on same account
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
          timestamp: Date.now(),
        });

        try {
          await webpush.sendNotification(subData.subscription, payload, {
            urgency: "high",
            TTL: 86400,
          });
          sentCount++;
        } catch (err: any) {
          console.error(`[PushServer] Push delivery failed for ${subData.installationId}:`, err.statusCode || err.message);
          if (err.statusCode === 404 || err.statusCode === 410) {
            // Subscription expired or invalid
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
  }, 20000);
}

export function initPushServer(app: express.Application) {
  initVapidKeys();
  loadStore();
  startNotificationDeliveryLoop();

  // 1. Get Public VAPID Key
  app.get("/api/push/vapid-key", (_req, res) => {
    res.json({ publicKey: vapidKeys.publicKey });
  });

  // 2. Register or update PushSubscription
  app.post("/api/push/register", (req, res) => {
    try {
      const {
        installationId,
        installationToken,
        subscription,
        timezone,
        appVersion,
        permissionState,
        accountId,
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
        token = crypto.randomBytes(16).toString("hex");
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
        updatedAt: Date.now(),
      };

      saveStore();

      res.json({
        success: true,
        installationId,
        installationToken: token,
        accountId: storeData.subscriptions[installationId].accountId,
      });
    } catch (err: any) {
      console.error("[PushServer] Error in /api/push/register:", err);
      res.status(500).json({ error: "SERVER_ERROR", message: err.message });
    }
  });

  // 3. Link Anonymous Device to Authenticated Account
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
    } catch (err: any) {
      console.error("[PushServer] Error in /api/push/link-account:", err);
      res.status(500).json({ error: "SERVER_ERROR", message: err.message });
    }
  });

  // 4. Synchronize Upcoming Payment Notification Schedules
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

      const activePaymentIds = new Set<string>();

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
          updatedAt: Date.now(),
        };
      }

      // Deactivate/Cancel pending schedules for this installation whose paymentId was deleted/paid/skipped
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
        synchronizedCount: schedules.length,
      });
    } catch (err: any) {
      console.error("[PushServer] Error in /api/push/sync-schedules:", err);
      res.status(500).json({ error: "SERVER_ERROR", message: err.message });
    }
  });

  // 5. Send Immediate Test Notification to Device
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
        timestamp: Date.now(),
      });

      await webpush.sendNotification(subData.subscription, testPayload);

      res.json({ success: true, message: "Test notification sent successfully." });
    } catch (err: any) {
      console.error("[PushServer] Test notification failed:", err);
      res.status(500).json({ error: "PUSH_FAILED", message: err.message || "Failed sending Web Push message." });
    }
  });
}
