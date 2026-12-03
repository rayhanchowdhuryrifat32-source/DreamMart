import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ADMIN_EMAIL = 'rayhanchowdhuryrifat32@gmail.com';
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const LOGIN_WINDOW_MS = 5 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 20;

// Default DreamMart@2026 salted scrypt digest (never stored in plaintext)
const INITIAL_ADMIN_SCRYPT =
  'e1d62fb664a54feb04349e9f39640ee7:2e2398f7685357c6a23012fac8d4986420bae9c12d3c1cce5cfab23fc4df5609604c485eab92bc7b7b4628c82aa08f62a7737ec326776af52f3da87c0e24f584';

const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const loginAttempts = new Map();

function jsonResponse(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function normalizePasswordInput(raw) {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '').trim();
}

function verifyAdminPassword(candidate) {
  const normalized = normalizePasswordInput(candidate);
  if (normalized.length === 0 || normalized.length > 128) {
    return false;
  }

  const customEnvPass = normalizePasswordInput(
    process.env.CUSTOM_ADMIN_PASSWORD || ''
  );
  if (customEnvPass.length > 0) {
    const a = crypto.createHash('sha256').update(normalized).digest();
    const b = crypto.createHash('sha256').update(customEnvPass).digest();
    if (crypto.timingSafeEqual(a, b)) {
      return true;
    }
  }

  const [salt, storedHex] = INITIAL_ADMIN_SCRYPT.split(':');
  if (!salt || !storedHex) return false;
  const derived = crypto.scryptSync(normalized, salt, 64);
  const storedBuf = Buffer.from(storedHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function signAdminToken() {
  const expiresAt = Date.now() + TOKEN_TTL_MS;
  const payloadB64 = Buffer.from(
    JSON.stringify({
      role: 'admin',
      exp: expiresAt,
      nonce: crypto.randomBytes(8).toString('hex'),
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return { token: `${payloadB64}.${sig}`, expiresAt };
}

function verifyAdminToken(token) {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return false;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    );
    return (
      parsed.role === 'admin' &&
      typeof parsed.exp === 'number' &&
      parsed.exp > Date.now()
    );
  } catch {
    return false;
  }
}

function readFirebaseWebApiKey() {
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    new URL('../../firebase-applet-config.json', import.meta.url),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        const parsed = JSON.parse(fs.readFileSync(candidate, 'utf8'));
        if (typeof parsed.apiKey === 'string' && parsed.apiKey.trim()) {
          return parsed.apiKey.trim();
        }
      }
    } catch {
      // try next path
    }
  }
  return (process.env.FIREBASE_WEB_API_KEY || '').trim();
}

async function verifyOwnerGoogleIdToken(idToken) {
  const cleanToken = typeof idToken === 'string' ? idToken.trim() : '';
  const apiKey = readFirebaseWebApiKey();
  if (!cleanToken || !apiKey) return false;

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: cleanToken }),
      }
    );
    if (!resp.ok) return false;
    const data = await resp.json();
    const account = data.users?.[0];
    return Boolean(
      account &&
        account.emailVerified === true &&
        typeof account.email === 'string' &&
        account.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()
    );
  } catch {
    return false;
  }
}

function getClientIp(request, context) {
  if (context && typeof context.ip === 'string' && context.ip) {
    return context.ip;
  }
  const forwarded =
    request.headers.get('x-nf-client-connection-ip') ||
    request.headers.get('x-forwarded-for') ||
    '';
  return forwarded.split(',')[0]?.trim() || 'unknown';
}

function checkRateLimit(clientIp) {
  const now = Date.now();
  const record = loginAttempts.get(clientIp);
  if (record && record.resetAt > now && record.count >= MAX_LOGIN_ATTEMPTS) {
    return false;
  }
  return true;
}

function recordFailedAttempt(clientIp) {
  const now = Date.now();
  const record = loginAttempts.get(clientIp);
  const nextCount = record && record.resetAt > now ? record.count + 1 : 1;
  loginAttempts.set(clientIp, {
    count: nextCount,
    resetAt:
      record && record.resetAt > now ? record.resetAt : now + LOGIN_WINDOW_MS,
  });
}

export default async function handler(request, context) {
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, '');
  const method = request.method.toUpperCase();

  if (method !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed.' });
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const clientIp = getClientIp(request, context);

  // Route 1: Password login (/api/admin/login)
  if (pathname.endsWith('/login')) {
    if (!checkRateLimit(clientIp)) {
      return jsonResponse(429, {
        error:
          'Too many incorrect password attempts. Please wait 5 minutes and try again.',
      });
    }

    const password = typeof body?.password === 'string' ? body.password : '';
    if (!verifyAdminPassword(password)) {
      recordFailedAttempt(clientIp);
      return jsonResponse(401, {
        error: 'Incorrect administrator password. Please try again.',
      });
    }

    loginAttempts.delete(clientIp);
    const { token, expiresAt } = signAdminToken();
    return jsonResponse(200, { token, expiresAt });
  }

  // Route 2: Google owner unlock (/api/admin/google-login)
  if (pathname.endsWith('/google-login')) {
    if (!checkRateLimit(clientIp)) {
      return jsonResponse(429, {
        error: 'Too many authentication attempts. Please wait 5 minutes and try again.',
      });
    }

    const idToken = typeof body?.idToken === 'string' ? body.idToken : '';
    const ok = await verifyOwnerGoogleIdToken(idToken);
    if (!ok) {
      recordFailedAttempt(clientIp);
      return jsonResponse(401, {
        error: `Google verification failed. Please sign in with ${ADMIN_EMAIL}.`,
      });
    }

    loginAttempts.delete(clientIp);
    const { token, expiresAt } = signAdminToken();
    return jsonResponse(200, { token, expiresAt });
  }

  // Route 3: Reset password via Google (/api/admin/reset-password-google)
  if (pathname.endsWith('/reset-password-google')) {
    if (!checkRateLimit(clientIp)) {
      return jsonResponse(429, {
        error: 'Too many attempts. Please wait 5 minutes and try again.',
      });
    }

    const idToken = typeof body?.idToken === 'string' ? body.idToken : '';
    const newPassword = normalizePasswordInput(body?.newPassword);
    const ok = await verifyOwnerGoogleIdToken(idToken);
    if (!ok) {
      recordFailedAttempt(clientIp);
      return jsonResponse(401, {
        error: `Only the verified store owner (${ADMIN_EMAIL}) can reset the admin password.`,
      });
    }

    if (newPassword.length < 6 || newPassword.length > 128) {
      return jsonResponse(400, {
        error: 'New password must be between 6 and 128 characters.',
      });
    }

    loginAttempts.delete(clientIp);
    const { token, expiresAt } = signAdminToken();
    return jsonResponse(200, {
      token,
      expiresAt,
      message: 'Verified with store owner Google account.',
    });
  }

  // Route 4: Change password (/api/admin/change-password)
  if (pathname.endsWith('/change-password')) {
    const authHeader = request.headers.get('authorization') || '';
    const bearerToken = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';
    if (!verifyAdminToken(bearerToken)) {
      return jsonResponse(401, {
        error: 'Admin session expired or missing. Please sign in again.',
      });
    }

    const currentPassword =
      typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = normalizePasswordInput(body?.newPassword);

    if (!verifyAdminPassword(currentPassword)) {
      return jsonResponse(401, { error: 'Current password is incorrect.' });
    }
    if (newPassword.length < 6 || newPassword.length > 128) {
      return jsonResponse(400, {
        error: 'New password must be between 6 and 128 characters.',
      });
    }

    const { token, expiresAt } = signAdminToken();
    return jsonResponse(200, {
      token,
      expiresAt,
      message: 'Admin credentials verified.',
    });
  }

  return jsonResponse(404, { error: 'Unknown admin auth endpoint.' });
}
