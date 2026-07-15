const { app, shell } = require('electron');
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const REDIRECT_URI = 'http://127.0.0.1:8888/callback';
const CALLBACK_PORT = 8888;
const SCOPES = 'user-read-currently-playing user-read-playback-state user-modify-playback-state';

function tokenPath() {
  return path.join(app.getPath('userData'), 'spotify-token.json');
}

function loadTokens() {
  try {
    return JSON.parse(fs.readFileSync(tokenPath(), 'utf8'));
  } catch {
    return null;
  }
}

function saveTokens(tokens) {
  fs.writeFileSync(tokenPath(), JSON.stringify(tokens, null, 2), 'utf8');
}

function clearTokens() {
  try {
    fs.unlinkSync(tokenPath());
  } catch {
    // no token file to remove
  }
}

function isAuthorized() {
  const tokens = loadTokens();
  return Boolean(tokens && tokens.refresh_token);
}

function basicAuthHeader() {
  const { SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET } = process.env;
  const creds = Buffer.from(`${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`).toString('base64');
  return `Basic ${creds}`;
}

async function exchangeCodeForTokens(code) {
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: basicAuthHeader(),
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: REDIRECT_URI,
    }),
  });
  if (!res.ok) throw new Error(`Spotify token exchange ${res.status}: ${await res.text()}`);
  const data = await res.json();
  saveTokens({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + data.expires_in * 1000,
  });
}

async function refreshAccessToken() {
  const tokens = loadTokens();
  if (!tokens || !tokens.refresh_token) throw new Error('No hay refresh_token guardado');

  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: basicAuthHeader(),
    },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: tokens.refresh_token,
    }),
  });
  if (!res.ok) throw new Error(`Spotify token refresh ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const updated = {
    access_token: data.access_token,
    refresh_token: data.refresh_token || tokens.refresh_token,
    expires_at: Date.now() + data.expires_in * 1000,
  };
  saveTokens(updated);
  return updated;
}

async function getValidAccessToken() {
  let tokens = loadTokens();
  if (!tokens || !tokens.refresh_token) return null;
  if (!tokens.access_token || Date.now() > tokens.expires_at - 30_000) {
    tokens = await refreshAccessToken();
  }
  return tokens.access_token;
}

function authorize() {
  return new Promise((resolve, reject) => {
    const state = crypto.randomBytes(16).toString('hex');
    const authUrl = new URL('https://accounts.spotify.com/authorize');
    authUrl.searchParams.set('client_id', process.env.SPOTIFY_CLIENT_ID);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('redirect_uri', REDIRECT_URI);
    authUrl.searchParams.set('scope', SCOPES);
    authUrl.searchParams.set('state', state);

    const server = http.createServer(async (req, res) => {
      const url = new URL(req.url, REDIRECT_URI);
      if (url.pathname !== '/callback') {
        res.writeHead(404);
        res.end();
        return;
      }

      const code = url.searchParams.get('code');
      const returnedState = url.searchParams.get('state');
      const error = url.searchParams.get('error');

      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      if (error || returnedState !== state || !code) {
        res.end('<h1>Autorización fallida</h1><p>Puedes cerrar esta pestaña.</p>');
        server.close();
        reject(new Error(error || 'state inválido'));
        return;
      }

      res.end('<h1>Spotify conectado ✅</h1><p>Puedes cerrar esta pestaña y volver al dashboard.</p>');
      server.close();

      try {
        await exchangeCodeForTokens(code);
        resolve(true);
      } catch (err) {
        reject(err);
      }
    });

    server.listen(CALLBACK_PORT, '127.0.0.1', () => {
      shell.openExternal(authUrl.toString());
    });

    server.on('error', reject);
  });
}

async function getNowPlaying() {
  const accessToken = await getValidAccessToken();
  if (!accessToken) return null;

  const res = await fetch('https://api.spotify.com/v1/me/player/currently-playing', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (res.status === 204) return { isPlaying: false };
  if (!res.ok) throw new Error(`Spotify currently-playing ${res.status}`);

  const data = await res.json();
  if (!data || !data.item) return { isPlaying: false };

  return {
    isPlaying: data.is_playing,
    track: data.item.name,
    artist: data.item.artists.map((a) => a.name).join(', '),
    albumArt: data.item.album.images?.[0]?.url || null,
    progressMs: data.progress_ms,
    durationMs: data.item.duration_ms,
  };
}

async function playerAction(method, endpoint) {
  const accessToken = await getValidAccessToken();
  if (!accessToken) return { ok: false, reason: 'not-authorized' };

  const res = await fetch(`https://api.spotify.com/v1/me/player${endpoint}`, {
    method,
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (res.status === 204 || res.ok) return { ok: true };

  let message = '';
  try {
    const body = await res.json();
    message = body?.error?.message || '';
  } catch {
    // no JSON body to read
  }
  console.error(`[spotify] ${method} ${endpoint} -> ${res.status} ${message}`);

  if (res.status === 403 && /scope/i.test(message)) {
    // Token was authorized before this scope existed — force a fresh
    // /authorize round-trip next time instead of failing forever.
    clearTokens();
    return { ok: false, status: res.status, reason: 'reauth-required' };
  }

  return { ok: false, status: res.status, reason: message || 'error' };
}

function play() {
  return playerAction('PUT', '/play');
}

function pause() {
  return playerAction('PUT', '/pause');
}

function next() {
  return playerAction('POST', '/next');
}

function previous() {
  return playerAction('POST', '/previous');
}

function setVolume(percent) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  return playerAction('PUT', `/volume?volume_percent=${clamped}`);
}

module.exports = { isAuthorized, authorize, getNowPlaying, play, pause, next, previous, setVolume };
