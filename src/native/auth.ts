import { isNativeApp } from './platform';

export async function signInWithNativeGoogle(): Promise<{ idToken: string } | null> {
  if (isNativeApp()) {
    try {
      const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
      const result = await FirebaseAuthentication.signInWithGoogle();
      if (result.credential?.idToken) {
        return { idToken: result.credential.idToken };
      }
    } catch (error) {
      console.error('Native Google Sign-In Error:', error);
      throw error;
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
