import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  GoogleAuthProvider,
  User,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
} from 'firebase/auth';

export const SCOPES = [
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
] as const;

interface FirebaseEnvConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
}

function getFirebaseEnvConfig(): FirebaseEnvConfig | null {
  const apiKey = (
    import.meta.env.VITE_FIREBASE_API_KEY as string | undefined
  )?.trim();
  const authDomain = (
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined
  )?.trim();
  const projectId = (
    import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined
  )?.trim();
  const storageBucket = (
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined
  )?.trim();
  const messagingSenderId = (
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined
  )?.trim();
  const appId = (
    import.meta.env.VITE_FIREBASE_APP_ID as string | undefined
  )?.trim();

  if (!apiKey || !authDomain || !projectId || !appId) {
    return null;
  }

  return {
    apiKey,
    authDomain,
    projectId,
    ...(storageBucket ? { storageBucket } : {}),
    ...(messagingSenderId ? { messagingSenderId } : {}),
    appId,
  };
}

function getFirebaseAuth(): Auth | null {
  const config = getFirebaseEnvConfig();
  if (!config) {
    return null;
  }

  const app: FirebaseApp =
    getApps().length > 0 ? getApp() : initializeApp(config);
  return getAuth(app);
}

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({ prompt: 'select_account' });

let isSigningIn = false;
let cachedAccessToken: string | null = null;

export const isGoogleAuthConfigured = (): boolean =>
  Boolean(getFirebaseEnvConfig());

export const initGoogleAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void,
) => {
  const auth = getFirebaseAuth();
  if (!auth) {
    cachedAccessToken = null;
    onAuthFailure?.();
    return () => {};
  }

  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
};

export const googleSignIn = async (): Promise<{
  user: User;
  accessToken: string;
}> => {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error(
      'Google Sign-In credentials are not configured. Set VITE_FIREBASE_* variables in your .env file.',
    );
  }

  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google Sign-In did not return a valid access token.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getGoogleAccessToken = (): string | null => cachedAccessToken;

export const googleSignOut = async (): Promise<void> => {
  cachedAccessToken = null;
  const auth = getFirebaseAuth();
  if (!auth) return;

  try {
    await auth.signOut();
  } catch {
    // Ignore client sign-out failures cleanly
  }
};
