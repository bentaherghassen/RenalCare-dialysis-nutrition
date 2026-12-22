import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const SESSION_TOKEN_KEY = 'renalcare_mobile_session_token';
const SERVER_URL_KEY = 'renalcare_mobile_server_url';

const memoryFallback = new Map<string, string>();

async function writeValue(key: string, value: string | null): Promise<void> {
  if (Platform.OS === 'web') {
    if (value === null) {
      memoryFallback.delete(key);
    } else {
      memoryFallback.set(key, value);
    }
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        if (value === null) {
          window.sessionStorage.removeItem(key);
        } else {
          window.sessionStorage.setItem(key, value);
        }
      }
    } catch {
      // Ignore restricted sessionStorage environments
    }
    return;
  }

  try {
    if (value === null) {
      await SecureStore.deleteItemAsync(key);
    } else {
      await SecureStore.setItemAsync(key, value);
    }
  } catch {
    if (value === null) {
      memoryFallback.delete(key);
    } else {
      memoryFallback.set(key, value);
    }
  }
}

async function readValue(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        const stored = window.sessionStorage.getItem(key);
        if (stored !== null) return stored;
      }
    } catch {
      // Ignore restricted sessionStorage environments
    }
    return memoryFallback.get(key) ?? null;
  }

  try {
    const val = await SecureStore.getItemAsync(key);
    if (val !== null) return val;
  } catch {
    // Fall back cleanly if SecureStore is unavailable
  }
  return memoryFallback.get(key) ?? null;
}

export function saveSessionToken(token: string | null): Promise<void> {
  return writeValue(SESSION_TOKEN_KEY, token);
}

export function readSessionToken(): Promise<string | null> {
  return readValue(SESSION_TOKEN_KEY);
}

export function saveServerUrlOverride(url: string | null): Promise<void> {
  return writeValue(SERVER_URL_KEY, url);
}

export function readServerUrlOverride(): Promise<string | null> {
  return readValue(SERVER_URL_KEY);
}
