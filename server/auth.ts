import crypto from 'crypto';
import type {Express, Request, Response} from 'express';
import fs from 'fs';

export interface AuthUser {
  id: string;
  googleSub: string;
  email: string;
  name: string;
  picture: string | null;
  createdAt: string;
  lastLoginAt: string;
}

interface GoogleTokenInfo {
  aud?: string;
  sub?: string;
  email?: string;
  email_verified?: string | boolean;
  name?: string;
  picture?: string;
  iss?: string;
  exp?: string;
}

interface SessionPayload {
  userId: string;
  googleSub: string;
  email: string;
  name: string;
  picture: string | null;
  exp: number;
}

const USERS_FILE = '/tmp/wayflow_users_v1.json';
const SESSION_COOKIE_NAME = 'wayflow_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getAuthSecret(): string {
  if (process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 16) {
    return process.env.AUTH_SECRET;
  }
  return 'wayflow-dev-session-secret-change-in-prod';
}

export function getGoogleClientId(): string {
  return (
    process.env.VITE_GOOGLE_CLIENT_ID ||
    process.env.GOOGLE_CLIENT_ID ||
    ''
  ).trim();
}

function loadUsers(): AuthUser[] {
  try {
    if (fs.existsSync(USERS_FILE)) {
      const raw = fs.readFileSync(USERS_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as AuthUser[];
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to empty user list
  }
  return [];
}

function saveUsers(users: AuthUser[]): void {
  try {
    fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf-8');
  } catch {
    // Ignore ephemeral filesystem write errors
  }
}

function signSession(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString(
    'base64url'
  );
  const sig = crypto
    .createHmac('sha256', getAuthSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySession(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getAuthSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf-8')
    ) as SessionPayload;
    if (
      !payload.userId ||
      !payload.email ||
      typeof payload.exp !== 'number' ||
      payload.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const cookies: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const isSecure =
    process.env.NODE_ENV === 'production' ||
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https';

  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (isSecure) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
  );
}

export function getAuthenticatedUser(req: Request): AuthUser | null {
  const cookies = parseCookies(req);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken) return null;

  const payload = verifySession(rawToken);
  if (!payload) return null;

  const users = loadUsers();
  const existing = users.find((u) => u.id === payload.userId);
  if (existing) return existing;

  // Fallback to signed session claims if /tmp was cleared
  return {
    id: payload.userId,
    googleSub: payload.googleSub,
    email: payload.email,
    name: payload.name,
    picture: payload.picture,
    createdAt: new Date().toISOString(),
    lastLoginAt: new Date().toISOString(),
  };
}

export function registerAuthRoutes(app: Express): void {
  app.get('/api/auth/config', (_req, res) => {
    const googleClientId = getGoogleClientId();
    res.json({
      googleClientId: googleClientId || null,
      configured: Boolean(googleClientId),
    });
  });

  app.get('/api/auth/me', (req, res) => {
    const user = getAuthenticatedUser(req);
    res.json({user});
  });

  app.post('/api/auth/google', async (req, res) => {
    const {credential} = (req.body ?? {}) as {credential?: string};
    if (!credential || typeof credential !== 'string') {
      res.status(400).json({error: 'Missing Google ID token credential.'});
      return;
    }

    const clientId = getGoogleClientId();
    if (!clientId) {
      res.status(500).json({
        error:
          'Google Sign-In is not configured on the server (missing VITE_GOOGLE_CLIENT_ID).',
      });
      return;
    }

    try {
      const verifyUrl = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(
        credential
      )}`;
      const verifyRes = await fetch(verifyUrl);
      if (!verifyRes.ok) {
        res.status(401).json({error: 'Invalid or expired Google token.'});
        return;
      }

      const info = (await verifyRes.json()) as GoogleTokenInfo;
      const isValidIssuer =
        info.iss === 'accounts.google.com' ||
        info.iss === 'https://accounts.google.com';
      const isVerifiedEmail =
        info.email_verified === true || info.email_verified === 'true';
      const expSeconds = Number(info.exp ?? 0);

      if (
        info.aud !== clientId ||
        !isValidIssuer ||
        !info.sub ||
        !info.email ||
        !isVerifiedEmail ||
        !Number.isFinite(expSeconds) ||
        expSeconds <= Math.floor(Date.now() / 1000)
      ) {
        res.status(401).json({error: 'Google token verification failed.'});
        return;
      }

      const now = new Date().toISOString();
      const users = loadUsers();
      let user = users.find((u) => u.googleSub === info.sub);
      let isNewUser = false;

      if (user) {
        user.email = info.email;
        user.name = info.name || info.email.split('@')[0] || 'WayFlow Driver';
        user.picture = info.picture ?? user.picture;
        user.lastLoginAt = now;
      } else {
        isNewUser = true;
        user = {
          id: `usr-${crypto.randomBytes(6).toString('hex')}`,
          googleSub: info.sub,
          email: info.email,
          name: info.name || info.email.split('@')[0] || 'WayFlow Driver',
          picture: info.picture ?? null,
          createdAt: now,
          lastLoginAt: now,
        };
        users.push(user);
      }
      saveUsers(users);

      const sessionToken = signSession({
        userId: user.id,
        googleSub: user.googleSub,
        email: user.email,
        name: user.name,
        picture: user.picture,
        exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
      });
      setSessionCookie(req, res, sessionToken);

      res.json({user, isNewUser});
    } catch (err) {
      console.error('Google auth verification error:', err);
      res.status(502).json({
        error: 'Could not verify Google sign-in token right now.',
      });
    }
  });

  app.post('/api/auth/logout', (_req, res) => {
    clearSessionCookie(res);
    res.json({ok: true});
  });
}
