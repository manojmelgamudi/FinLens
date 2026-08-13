import { getToken } from "firebase/messaging";
import { doc, setDoc, deleteDoc } from "firebase/firestore";
import { auth, firestore, getAppMessaging } from "../../core/db/firebase";

export class PushNotificationService {
  static async requestPermissionAndGetToken(): Promise<string | null> {
    try {
      if (!("Notification" in window)) {
        console.warn("This browser does not support desktop notification");
        return null;
      }

      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        const messaging = await getAppMessaging();
        if (!messaging) return null;
        
        const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY || undefined;
        let options = {};
        if (vapidKey) options = { vapidKey };

        const currentToken = await getToken(messaging, options);
        
        if (currentToken) {
          await this.saveTokenToFirestore(currentToken);
          return currentToken;
        } else {
          console.warn('No registration token available. Request permission to generate one.');
          return null;
        }
      } else {
        console.warn('Notification permission not granted.');
        return null;
      }
    } catch (err) {
      console.error('An error occurred while retrieving token. ', err);
      return null;
    }
  }

  static async saveTokenToFirestore(token: string) {
    const user = auth.currentUser;
    if (!user) return;

    try {
      const tokenDocRef = doc(firestore, `users/${user.uid}/fcmTokens`, token);
      await setDoc(tokenDocRef, {
        token: token,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        deviceInfo: navigator.userAgent
      }, { merge: true });
    } catch (error) {
      console.error("Error saving FCM token:", error);
    }
  }

  static async removeTokenFromFirestore(token: string) {
    const user = auth.currentUser;
    if (!user) return;

    try {
      const tokenDocRef = doc(firestore, `users/${user.uid}/fcmTokens`, token);
      await deleteDoc(tokenDocRef);
    } catch (error) {
      console.error("Error removing FCM token:", error);
    }
  }
}
