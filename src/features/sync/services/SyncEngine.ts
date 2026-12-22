import { EventBus } from "@/src/features/core/services/EventBus";
import {
  db,
  SYNCABLE_TABLES,
  registerDbUserIdResolver,
} from "@/src/features/core/db/db";
import { auth, firestore } from "@/src/features/core/db/firebase";
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  where,
  writeBatch,
  type Unsubscribe,
} from "firebase/firestore";

registerDbUserIdResolver(() => auth.currentUser?.uid || "local");

export class SyncEngine {
  private isSyncing = false;
  private syncQueued = false;
  private syncListeners: ((status: string) => void)[] = [];
  private realtimeUnsubscribes: Unsubscribe[] = [];
  private activeRealtimeUid: string | null = null;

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
      // Periodic reconciliation backup every 5 minutes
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

  /**
   * Starts real-time Firestore `onSnapshot` listeners across all syncable collections
   * for multi-device synchronization while guarding local pending offline edits.
   */
  public startRealtimeSync(uid: string) {
    if (!uid || this.activeRealtimeUid === uid) return;
    this.stopRealtimeSync();
    this.activeRealtimeUid = uid;

    for (const tableName of SYNCABLE_TABLES) {
      try {
        const colRef = collection(firestore, `users/${uid}/${tableName}`);
        const unsub = onSnapshot(
          colRef,
          { includeMetadataChanges: false },
          async (snapshot) => {
            if (snapshot.metadata.hasPendingWrites) return;
            const changedDocs: any[] = [];
            snapshot.docChanges().forEach((change) => {
              if (change.type === "added" || change.type === "modified") {
                changedDocs.push({ ...change.doc.data(), id: change.doc.id });
              }
            });
            if (changedDocs.length > 0) {
              const appliedCount = await this.applyCloudRecords(tableName, changedDocs);
              if (appliedCount > 0) {
                EventBus.emit("cloud_realtime_updated", { tableName, count: appliedCount });
              }
            }
          },
          (error) => {
            console.warn(`[SyncEngine] Realtime listener warning for ${tableName}:`, error?.message || error);
          },
        );
        this.realtimeUnsubscribes.push(unsub);
      } catch (err) {
        console.warn(`[SyncEngine] Failed attaching listener for ${tableName}:`, err);
      }
    }
  }

  public stopRealtimeSync() {
    this.realtimeUnsubscribes.forEach((unsub) => {
      try {
        unsub();
      } catch {
        // ignore unsubscribe error
      }
    });
    this.realtimeUnsubscribes = [];
    this.activeRealtimeUid = null;
  }

  private async applyCloudRecords(tableName: string, cloudRecords: any[]): Promise<number> {
    const table = db.table(tableName);
    let applied = 0;
    const now = Date.now();

    await db.transaction("rw", table, async () => {
      for (const cloudRecord of cloudRecords) {
        const localRecord = await table.get(cloudRecord.id);

        // Protect local pending offline edits unless the remote edit is strictly newer
        if (
          localRecord &&
          localRecord.syncStatus === "pending" &&
          (localRecord.updatedAt || 0) >= (cloudRecord.updatedAt || 0)
        ) {
          continue;
        }

        const localUpdated = localRecord?.updatedAt || 0;
        const cloudUpdated = cloudRecord.updatedAt || 0;
        const localVersion = localRecord?.version || 0;
        const cloudVersion = cloudRecord.version || 0;

        const shouldAccept =
          !localRecord ||
          cloudUpdated > localUpdated ||
          (cloudUpdated === localUpdated && cloudVersion > localVersion);

        if (shouldAccept) {
          await table.put({
            ...cloudRecord,
            syncedAt: now,
            syncStatus: "synced",
          });
          applied++;
        }
      }
    });

    return applied;
  }

  public async triggerSync(forcePush: boolean = false, isManual: boolean = false) {
    if (this.isSyncing) {
      this.syncQueued = true;
      return false;
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      this.notify("offline");
      return false;
    }

    const user = auth.currentUser;
    if (!user) {
      this.notify("idle");
      return false;
    }

    try {
      this.isSyncing = true;
      this.notify("syncing");

      const uid = user.uid;
      this.startRealtimeSync(uid);

      const lastSyncKey = `last_sync_${uid}`;
      const lastSyncTime = parseInt(localStorage.getItem(lastSyncKey) || "0", 10);
      const newSyncTime = Date.now();

      const syncOperations = async () => {
        await this.pullFromCloud(uid, lastSyncTime);
        await this.pushToCloud(uid, forcePush);
      };

      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Sync timed out (Firebase connection stalled or large sync)")), 60000),
      );

      await Promise.race([syncOperations(), timeoutPromise]);

      localStorage.setItem(lastSyncKey, newSyncTime.toString());
      this.notify("success");
      EventBus.emit("cloud_sync_completed", { isManual });
      return true;
    } catch (error: any) {
      console.error("Sync failed:", error);
      const msg = error?.message || "Unknown error";
      this.notify(`error:${msg}`);
      EventBus.emit("cloud_sync_failed", { isManual, error: msg });
      return false;
    } finally {
      this.isSyncing = false;
      if (this.syncQueued) {
        this.syncQueued = false;
        setTimeout(() => {
          this.triggerSync();
        }, 150);
      }
    }
  }

  private async pullFromCloud(uid: string, lastSyncTime: number) {
    // Allow a small clock-skew grace window (60s) on incremental pulls
    const since = lastSyncTime > 60_000 ? lastSyncTime - 60_000 : 0;

    for (const tableName of SYNCABLE_TABLES) {
      const colRef = collection(firestore, `users/${uid}/${tableName}`);
      const q = since > 0 ? query(colRef, where("updatedAt", ">", since)) : colRef;
      const querySnapshot = await getDocs(q);

      if (!querySnapshot.empty) {
        const cloudRecords: any[] = [];
        querySnapshot.forEach((docSnap) => {
          cloudRecords.push({ ...docSnap.data(), id: docSnap.id });
        });
        await this.applyCloudRecords(tableName, cloudRecords);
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
          .filter(
            (record: any) =>
              record.syncStatus === "pending" ||
              record.syncStatus === "error" ||
              !record.syncedAt ||
              (record.updatedAt && record.updatedAt > record.syncedAt),
          )
          .toArray();
      }

      if (unsyncedRecords.length > 0) {
        let batch = writeBatch(firestore);
        let count = 0;

        try {
          for (const record of unsyncedRecords) {
            const docRef = doc(firestore, `users/${uid}/${tableName}`, record.id);
            const cloudData = JSON.parse(
              JSON.stringify({
                ...record,
                userId: record.userId || uid,
              }),
            );
            delete cloudData.syncedAt;
            delete cloudData.syncStatus;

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
              const latest = await table.get(record.id);
              // Only mark synced if no newer offline mutation occurred mid-upload
              if (latest && (latest.updatedAt || 0) <= (record.updatedAt || 0)) {
                await table.update(record.id, {
                  syncedAt: now,
                  syncStatus: "synced",
                  userId: latest.userId || uid,
                });
              }
            }
          });
        } catch (err) {
          await db.transaction("rw", table, async () => {
            for (const record of unsyncedRecords) {
              await table.update(record.id, { syncStatus: "error" });
            }
          });
          throw err;
        }
      }
    }
  }
}

export const syncEngine = new SyncEngine();

