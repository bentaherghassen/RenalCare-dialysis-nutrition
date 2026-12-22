import { logger } from '../../shared/logger.ts';
export interface GoogleUserInfoPayload {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
}

export async function fetchGoogleUserInfo(
  googleAccessToken: string,
): Promise<{ ok: true; profile: GoogleUserInfoPayload } | { ok: false; status: number; error: string }> {
  try {
    const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: {
        Authorization: `Bearer ${googleAccessToken}`,
      },
    });
    if (!userInfoRes.ok) {
      return {
        ok: false,
        status: 401,
        error: 'Google OAuth token could not be verified. Please sign in with Google again.',
      };
    }
    const profile = (await userInfoRes.json()) as GoogleUserInfoPayload;
    return { ok: true, profile };
  } catch (err) {
    logger.error('google_userinfo_verification_failed', { errorName: err instanceof Error ? err.name : 'UnknownError' });
    return {
      ok: false,
      status: 502,
      error: 'Unable to reach Google verification service right now. Please try again.',
    };
  }
}
