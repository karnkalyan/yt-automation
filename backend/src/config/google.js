import { google } from 'googleapis';
import { env } from './env.js';

export const YOUTUBE_OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/youtube',
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.force-ssl',
  'https://www.googleapis.com/auth/yt-analytics.readonly',
  'openid',
  'email',
  'profile',
];

export function createOAuth2Client() {
  return new google.auth.OAuth2(
    env.googleClientId,
    env.googleClientSecret,
    env.googleRedirectUri
  );
}

export function generateAuthUrl(state = '', forceSelectAccount = false) {
  const oauth2Client = createOAuth2Client();
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: forceSelectAccount ? 'select_account consent' : 'consent',
    scope: YOUTUBE_OAUTH_SCOPES,
    include_granted_scopes: true,
    ...(state ? { state } : {}),
  });
}
