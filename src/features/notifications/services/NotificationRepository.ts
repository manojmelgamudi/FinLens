import { firestore } from "@/src/features/core/db/firebase";
import { collection, doc, setDoc, updateDoc, deleteDoc, getDocs, query, where, orderBy, writeBatch } from "firebase/firestore";
import { AppNotification } from "../models/types";

export class NotificationRepository {
  private static getCollection(userId: string) {
    return collection(firestore, `users/${userId}/notifications`);
  }

  static async create(userId: string, notification: AppNotification): Promise<void> {
    const docRef = doc(this.getCollection(userId), notification.id);
    await setDoc(docRef, notification);
  }

  static async update(userId: string, notificationId: string, data: Partial<AppNotification>): Promise<void> {
    const docRef = doc(this.getCollection(userId), notificationId);
    await updateDoc(docRef, data);
  }

  static async delete(userId: string, notificationId: string): Promise<void> {
    const docRef = doc(this.getCollection(userId), notificationId);
    await deleteDoc(docRef);
  }

  static async deleteByEntityId(userId: string, entityId: string): Promise<void> {
    const q = query(this.getCollection(userId), where("relatedEntityId", "==", entityId));
    const snapshot = await getDocs(q);
    const batch = writeBatch(firestore);
    snapshot.forEach((doc) => {
      batch.delete(doc.ref);
    });
    await batch.commit();
  }

  static async getByEntityId(userId: string, entityId: string): Promise<AppNotification[]> {
    const q = query(this.getCollection(userId), where("relatedEntityId", "==", entityId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AppNotification));
  }

  static async getAll(userId: string): Promise<AppNotification[]> {
    const q = query(this.getCollection(userId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AppNotification));
  }

  static async markAllAsRead(userId: string, notifications: AppNotification[]): Promise<void> {
    const batch = writeBatch(firestore);
    
    // Firestore batch limits to 500 ops. We should split it if necessary.
    // For now we just process them, assuming it's < 500 for most cases.
    const chunks = [];
    for (let i = 0; i < notifications.length; i += 500) {
      chunks.push(notifications.slice(i, i + 500));
    }

    for (const chunk of chunks) {
      const b = writeBatch(firestore);
      chunk.forEach((notif) => {
        const docRef = doc(this.getCollection(userId), notif.id);
        b.update(docRef, { read: true });
      });
      await b.commit();
    }
  }

  static async deleteAll(userId: string, notifications: AppNotification[]): Promise<void> {
    const chunks = [];
    for (let i = 0; i < notifications.length; i += 500) {
      chunks.push(notifications.slice(i, i + 500));
    }

    for (const chunk of chunks) {
      const b = writeBatch(firestore);
      chunk.forEach((notif) => {
        const docRef = doc(this.getCollection(userId), notif.id);
        b.delete(docRef);
      });
      await b.commit();
    }
  }
}
