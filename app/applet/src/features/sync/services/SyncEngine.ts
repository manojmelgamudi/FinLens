import { db } from "@/src/features/core/db/db";
import { auth, firestore } from "@/src/features/core/db/firebase";
import {
  collection,
  doc,
  getDocs,
  setDoc,
  query,
  where,
  writeBatch,
  Timestamp,
} from "firebase/firestore";
import { type BaseModel } from "@/src/features/core/types/types";

type TableNames = keyof typeof db;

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
];

export class SyncEngine {
  private isSyncing = false;
  private syncListeners: ((status: string) => void)[] = [];
  
  public onSyncStatusChange(callback: (status: string) => void) {
    this.syncListeners.push(callback);
    return () => {
      this.syncListeners = this.syncListeners.filter((l) => l !== callback);
    };
  }

  private notify(status: string) {
    this.syncListeners.forEach((cb) => cb(status));
  }

  public async triggerSync() {
    if (this.isSyncing) return;
    if (!navigator.onLine) {
      this.notify("offline");
      return;
    }
    
    const user = auth.currentUser;
    if (!user) {
      this.notify("idle");
      return;
    }

    try {
      this.isSyncing = true;
      this.notify("syncing");

      const uid = user.uid;
      const lastSyncKey = `last_sync_${uid}`;
      const lastSyncTime = parseInt(localStorage.getItem(lastSyncKey) || "0", 10);
      let newSyncTime = Date.now();

      // 1. Cloud -> Local (Download changes from Firebase)
      await this.pullFromCloud(uid, lastSyncTime);

      // 2. Local -> Cloud (Upload local changes to Firebase)
      await this.pushToCloud(uid);

      localStorage.setItem(lastSyncKey, newSyncTime.toString());
      this.notify("success");
    } catch (error) {
      console.error("Sync failed:", error);
      this.notify("error");
    } finally {
      this.isSyncing = false;
    }
  }

  private async pullFromCloud(uid: string, lastSyncTime: number) {
    for (const tableName of SYNCABLE_TABLES) {
      const colRef = collection(firestore, `users/${uid}/${tableName}`);
      // Query records updated in cloud after our last sync
      const q = query(colRef, where("updatedAt", ">", lastSyncTime));
      const querySnapshot = await getDocs(q);

      if (!querySnapshot.empty) {
        const cloudRecords: any[] = [];
        querySnapshot.forEach((doc) => {
          cloudRecords.push({ ...doc.data(), id: doc.id });
        });

        const table = db.table(tableName);
        await db.transaction("rw", table, async () => {
          for (const cloudRecord of cloudRecords) {
            const localRecord = await table.get(cloudRecord.id);

            // Conflict resolution: Last Write Wins
            if (!localRecord || cloudRecord.updatedAt > (localRecord.updatedAt || 0)) {
              await table.put({ ...cloudRecord, syncedAt: Date.now() });
            }
          }
        });
      }
    }
  }

  private async pushToCloud(uid: string) {
    for (const tableName of SYNCABLE_TABLES) {
      const table = db.table(tableName);
      
      // Get all local records that haven't been synced or were updated after last sync
      // Since we don't have a reliable index on syncedAt vs updatedAt, we'll scan all. 
      // For large datasets this might be slow, but it's safe. 
      // A better approach is querying where syncedAt is undefined or updatedAt > syncedAt.
      const unsyncedRecords = await table
        .filter((record: any) => !record.syncedAt || (record.updatedAt && record.updatedAt > record.syncedAt))
        .toArray();

      if (unsyncedRecords.length > 0) {
        // Use batch writes, up to 500 operations per batch
        let batch = writeBatch(firestore);
        let count = 0;

        for (const record of unsyncedRecords) {
          const docRef = doc(firestore, `users/${uid}/${tableName}`, record.id);
          
          const cloudData = { ...record };
          delete cloudData.syncedAt; // Don't push local sync metadata to cloud
          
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

        // Mark as synced locally
        const now = Date.now();
        await db.transaction("rw", table, async () => {
          for (const record of unsyncedRecords) {
            await table.update(record.id, { syncedAt: now });
          }
        });
      }
    }
  }
}

export const syncEngine = new SyncEngine();
