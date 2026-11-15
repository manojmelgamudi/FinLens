import { isNativeApp } from './platform';

export interface NativeGoogleAuthResult {
  idToken?: string;
  accessToken?: string;
  user?: {
    uid: string;
    displayName?: string | null;
    email?: string | null;
    photoUrl?: string | null;
  } | null;
}

export async function signInWithNativeGoogle(): Promise<NativeGoogleAuthResult | null> {
  if (isNativeApp()) {
    try {
      const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
      const result = await FirebaseAuthentication.signInWithGoogle({
        skipNativeAuth: false,
      });
      const idToken = result.credential?.idToken || (result as any).idToken;
      const accessToken = result.credential?.accessToken || (result as any).accessToken;
      const user = result.user ? {
        uid: result.user.uid,
        displayName: result.user.displayName,
        email: result.user.email,
        photoUrl: result.user.photoUrl,
      } : null;
      return { idToken, accessToken, user };
    } catch (error) {
      console.error('Native Google Sign-In Error:', error);
      throw error;
    }
  }
  return null;
}

export async function getNativeCurrentUser() {
  if (isNativeApp()) {
    try {
      const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
      const result = await FirebaseAuthentication.getCurrentUser();
      return result.user ? {
        uid: result.user.uid,
        displayName: result.user.displayName,
        email: result.user.email,
        photoUrl: result.user.photoUrl,
      } : null;
    } catch (error) {
      console.error('Error fetching native current user:', error);
      return null;
    }
  }
  return null;
}

export async function signOutNativeGoogle(): Promise<void> {
  if (isNativeApp()) {
    try {
      const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
      await FirebaseAuthentication.signOut();
    } catch (error) {
      console.error('Native Google Sign-Out Error:', error);
    }
  }
}

