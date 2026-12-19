import { initializeApp, type FirebaseOptions } from 'firebase/app';
import { getAnalytics, isSupported, logEvent, type Analytics } from 'firebase/analytics';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';

// Firebase Web SDK configuration for BI Book (project: bi-book-b45c1)
export const firebaseConfig: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyCsq9A09sVfBgBgZ5fKXt1Q-eO5fmR7MnE',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'bi-book-b45c1.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'bi-book-b45c1',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'bi-book-b45c1.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '509972452505',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:509972452505:web:225313af74d9372a2f5408',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-5HNTW11743',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('email');
googleProvider.addScope('profile');
googleProvider.setCustomParameters({ prompt: 'select_account' });

let analyticsInstance: Analytics | null = null;

export const analyticsReady: Promise<Analytics | null> =
  typeof window !== 'undefined'
    ? isSupported()
        .then((supported) => {
          if (supported) {
            analyticsInstance = getAnalytics(app);
          }
          return analyticsInstance;
        })
        .catch(() => null)
    : Promise.resolve(null);

export function trackAnalyticsEvent(
  eventName: string,
  params?: Record<string, string | number | boolean>,
): void {
  if (analyticsInstance) {
    try {
      logEvent(analyticsInstance, eventName, params);
    } catch {
      // Ignore analytics transport errors in restricted environments
    }
    return;
  }
  void analyticsReady.then((instance) => {
    if (!instance) return;
    try {
      logEvent(instance, eventName, params);
    } catch {
      // Ignore analytics transport errors
    }
  });
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function formatFirebaseErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  const message = error instanceof Error ? error.message : String(error);

  if (code === 'auth/email-already-in-use') {
    return 'An account with this email address already exists. Please sign in instead.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Invalid email address or password. Please check your credentials and try again.';
  }
  if (code === 'auth/weak-password') {
    return 'Password is too weak. Please choose at least 6 characters.';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'This sign-in method is not enabled yet in Firebase Console (Authentication → Sign-in method).';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Sign-in window was closed before completing authentication.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Popup was blocked by the browser. Please allow popups for this site and try again.';
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return 'An account already exists with this email using another sign-in method. Try signing in with email/password or Google.';
  }
  if (code === 'auth/unauthorized-domain' || code === 'auth/unauthorized-continue-uri') {
    const host =
      typeof window !== 'undefined' && window.location.hostname ? window.location.hostname : '';
    const extraWww =
      host &&
      !host.startsWith('www.') &&
      host !== 'localhost' &&
      !host.includes('.run.app') &&
      !host.includes('.firebaseapp.com')
        ? ` (and www.${host} if used)`
        : '';
    return host
      ? `Google Sign-In/Sign-Up is blocked because "${host}" is not authorized yet in Firebase. Open Firebase Console (bi-book-b45c1) → Authentication → Settings → Authorized domains → Add domain, and add: ${host}${extraWww}`
      : 'Add this domain to Firebase Console (bi-book-b45c1) → Authentication → Settings → Authorized domains.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (message.includes('Missing or insufficient permissions') || code === 'permission-denied') {
    if (auth.currentUser && !auth.currentUser.emailVerified) {
      return 'Your email address is not verified yet. Click the verification link in your inbox, then press "Refresh Status" (or sign in with Google) to sync with Firestore.';
    }
    return 'Firestore permissions denied. Publish the latest firestore.rules in Firebase Console for project bi-book-b45c1.';
  }
  if (message.includes('Quota exceeded')) {
    return 'Firestore daily quota exceeded. Quota resets tomorrow or can be upgraded in Firebase Console.';
  }
  return 'Unable to complete the Firebase request right now. Please try again.';
}

async function testConnection(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
