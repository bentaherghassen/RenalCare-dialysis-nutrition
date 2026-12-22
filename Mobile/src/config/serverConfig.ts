import * as Device from 'expo-device';
import { Platform } from 'react-native';

export type ServerUrlSource = 'custom' | 'env' | 'auto';

let runtimeOverrideUrl: string | null = null;

export function normalizeServerUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^localhost|^127\.0\.0\.1|^10\.|^192\.168\.|^172\.(1[6-9]|2\d|3[0-1])\./i.test(
          trimmed,
        )
      ? `http://${trimmed}`
      : `https://${trimmed}`;

  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function setRuntimeServerUrlOverride(url: string | null): void {
  runtimeOverrideUrl = url ? normalizeServerUrl(url) : null;
}

export function resolveAutoServerUrl(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location) {
    const { protocol, hostname, port, origin } = window.location;
    const isExpoDevPort = port === '8081' || port === '19006' || port === '8080';
    if (!isExpoDevPort && origin && /^https?:/i.test(protocol)) {
      // When served via same host/reverse proxy (e.g. Cloud Run or port 3000), use the live origin
      return origin.replace(/\/$/, '');
    }
    if (hostname) {
      return `${protocol === 'https:' ? 'https:' : 'http:'}//${hostname}:3000`;
    }
  }

  if (Platform.OS === 'android' && !Device.isDevice) {
    return 'http://10.0.2.2:3000';
  }

  return 'http://localhost:3000';
}

export function getActiveServerConfig(): {
  url: string;
  source: ServerUrlSource;
} {
  if (runtimeOverrideUrl) {
    return { url: runtimeOverrideUrl, source: 'custom' };
  }

  const envUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
  if (envUrl) {
    const normalizedEnv = normalizeServerUrl(envUrl);
    if (normalizedEnv) {
      return { url: normalizedEnv, source: 'env' };
    }
  }

  return {
    url: resolveAutoServerUrl(),
    source: 'auto',
  };
}

export function getApiBaseUrl(): string {
  return getActiveServerConfig().url;
}

export function formatConnectionDiagnostic(
  targetUrl: string,
  errorMessage: string,
): string {
  const lower = errorMessage.toLowerCase();
  if (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    window.location?.protocol === 'https:' &&
    targetUrl.startsWith('http://')
  ) {
    return `Browser blocked HTTP server "${targetUrl}" from HTTPS page (Mixed Content). Enter your HTTPS RenalCare server URL instead.`;
  }

  if (lower.includes('cross-origin') || lower.includes('403')) {
    return `Server at ${targetUrl} rejected this web origin (CORS). Add ${
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'your Expo Web URL'
    } to CORS_ALLOWED_ORIGINS in the root .env.`;
  }

  if (
    lower.includes('failed to fetch') ||
    lower.includes('network request failed') ||
    lower.includes('load failed') ||
    lower.includes('timed out')
  ) {
    return `Cannot reach RenalCare backend at ${targetUrl}. Start the root server ("npm run dev" on port 3000) or update Server URL below.`;
  }

  return errorMessage;
}
