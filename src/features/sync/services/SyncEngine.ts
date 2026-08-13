import { EventBus } from "@/src/features/core/services/EventBus";
import { db } from "@/src/features/core/db/db";
import { auth, firestore } from "@/src/features/core/db/firebase";
import {
  collection,
  doc,
  getDocs,
  query,
  where,
  writeBatch,
} from "firebase/firestore";
import { type BaseModel } from "@/src/features/core/types/types";

const SYNCABLE_TABLES = [
  "accounts",
  "transactions",
  "people",
  "loans",
  "recurringItems",
  "budgets",
  "categories",
  "recurringRules",
  "reminders",
  "tags",
  "attachments",
  "savingsGoals",
  "investments",
  "recurringOccurrences",
  "groups"
];

export class SyncEngine {
  private isSyncing = false;
  private syncListeners: ((status: string) => void)[] = [];
  
  constructor() {
    if (typeof window !== "undefined") {
      window.addEventListener("online", () => {
        this.triggerSync();
      });
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
          this.triggerSync();
        }
      });
      window.addEventListener("trigger-sync", () => {
        this.triggerSync();
      });
      // Try to sync periodically (every 5 minutes)
      setInterval(() => {
        this.triggerSync();
      }, 5 * 60 * 1000);
    }
  }

  public onSyncStatusChange(callback: (status: string) => void) {
    this.syncListeners.push(callback);
    return () => {
      this.syncListeners = this.syncListeners.filter((l) => l !== callback);
    };
  }

  private notify(status: string) {
    this.syncListeners.forEach((cb) => cb(status));
  }

  public async triggerSync(forcePush: boolean = false, isManual: boolean = false) {
    console.log("triggerSync called, isSyncing:", this.isSyncing);
    if (this.isSyncing) return false;
    if (!navigator.onLine) {
      console.log("Offline!");
      this.notify("offline");
      return false;
    }
    
    const user = auth.currentUser;
    console.log("Current user:", user);
    if (!user) {
      console.log("No user!");
      this.notify("idle");
      return false;
    }

    try {
      this.isSyncing = true;
      this.notify("syncing");

      const uid = user.uid;
      const lastSyncKey = `last_sync_${uid}`;
      const lastSyncTime = parseInt(localStorage.getItem(lastSyncKey) || "0", 10);
      let newSyncTime = Date.now();

      // Wrap sync operations in a 15-second timeout to prevent infinite hanging
      const syncOperations = async () => {
        // 1. Cloud -> Local
        await new Promise(r => setTimeout(r, 800)); // Artificial delay to show UI
        await this.pullFromCloud(uid, lastSyncTime);

        // 2. Local -> Cloud
        await this.pushToCloud(uid, forcePush);
      };

      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error("Sync timed out (Firebase connection stalled or large sync)")), 60000)
      );

      await Promise.race([syncOperations(), timeoutPromise]);

      localStorage.setItem(lastSyncKey, newSyncTime.toString());
      this.notify("success");
      EventBus.emit("cloud_sync_completed", { isManual });
      return true;
    } catch (error: any) {
      console.error("Sync failed:", error);
      console.error("Sync alert:", error);
      const msg = error?.message || "Unknown error";
      this.notify(`error:${msg}`);
      EventBus.emit("cloud_sync_failed", { isManual });
      return false;
    } finally {
      this.isSyncing = false;
    }
  }

  private async pullFromCloud(uid: string, lastSyncTime: number) {
    for (const tableName of SYNCABLE_TABLES) {
      const colRef = collection(firestore, `users/${uid}/${tableName}`);
      const q = query(colRef, where("updatedAt", ">", lastSyncTime));
      const querySnapshot = await getDocs(q);

      if (!querySnapshot.empty) {
        const cloudRecords: any[] = [];
        querySnapshot.forEach((docSnap) => {
          cloudRecords.push({ ...docSnap.data(), id: docSnap.id });
        });

        const table = db.table(tableName);
        await db.transaction("rw", table, async () => {
          for (const cloudRecord of cloudRecords) {
            const localRecord = await table.get(cloudRecord.id);

            // Last Write Wins
            if (!localRecord || cloudRecord.updatedAt > (localRecord.updatedAt || 0)) {
              await table.put({ ...cloudRecord, syncedAt: Date.now(), syncStatus: "synced" });
            }
          }
        });
      }
    }
  }

  private async pushToCloud(uid: string, forcePush: boolean = false) {
    for (const tableName of SYNCABLE_TABLES) {
      const table = db.table(tableName);
      
      let unsyncedRecords: any[] = [];
      if (forcePush) {
        unsyncedRecords = await table.toArray();
      } else {
        unsyncedRecords = await table
          .filter((record: any) => record.syncStatus === "pending" || record.syncStatus === "error" || !record.syncedAt || (record.updatedAt && record.updatedAt > record.syncedAt))
          .toArray();
      }

      if (unsyncedRecords.length > 0) {
        let batch = writeBatch(firestore);
        let count = 0;

        for (const record of unsyncedRecords) {
          const docRef = doc(firestore, `users/${uid}/${tableName}`, record.id);
          
          const cloudData = JSON.parse(JSON.stringify(record));
          delete cloudData.syncedAt;
          
          batch.set(docRef, cloudData, { merge: true });
          count++;

          if (count === 500) {
            await batch.commit();
            batch = writeBatch(firestore);
            count = 0;
          }
        }

        if (count > 0) {
          await batch.commit();
        }

        const now = Date.now();
        await db.transaction("rw", table, async () => {
          for (const record of unsyncedRecords) {
            await table.update(record.id, { syncedAt: now, syncStatus: "synced" });
          }
        });
      }
    }
  }
}

export const syncEngine = new SyncEngine();
// Cache buster: 1
