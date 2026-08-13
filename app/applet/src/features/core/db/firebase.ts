import { initializeApp } from "firebase/app";
import { getFirestore, enableMultiTabIndexedDbPersistence, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCIDAPCq8gnQDygaj9d_sL7OVdddAn_rwo",
  authDomain: "core-xylopolist-tgbcx.firebaseapp.com",
  projectId: "core-xylopolist-tgbcx",
  storageBucket: "core-xylopolist-tgbcx.firebasestorage.app",
  messagingSenderId: "81948993561",
  appId: "1:81948993561:web:0775f44c740ee5b0a0a288",
  oAuthClientId: "81948993561-kqm03h261n6giuaghbshe2f1atr2k8ds.apps.googleusercontent.com"
};

export const app = initializeApp(firebaseConfig);

// Initialize Firestore with multi-tab persistence enabled
// Note: enableMultiTabIndexedDbPersistence is deprecated in newer SDKs, so using the modern approach
export const firestore = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
}, "ai-studio-expenselens-c6ea72f2-04d7-4c08-b94a-188a188e6266");

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
