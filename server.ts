import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { INITIAL_CATALOG } from './src/data/seedCatalog.ts';
import {
  ADMIN_EMAIL,
  BLUEPRINT_LIMITS,
  DEFAULT_DELIVERY_CHARGES,
  DEFAULT_RETURN_POLICY_RULES,
  DEFAULT_WHATSAPP_NUMBER,
  FIXED_CATEGORIES,
} from './src/types/ecommerce.ts';
import type {
  Product,
  ProductCategory,
  Review,
  StoreSettings,
} from './src/types/ecommerce.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(__dirname, '.data');
const PRODUCTS_FILE = path.resolve(DATA_DIR, 'products.json');
const SETTINGS_FILE = path.resolve(DATA_DIR, 'settings.json');
const REVIEWS_FILE = path.resolve(DATA_DIR, 'reviews.json');
const ADMIN_AUTH_FILE = path.resolve(DATA_DIR, 'admin-auth.json');
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');

// Default DreamMart@2026 salted scrypt digest when no custom password is saved in .data/admin-auth.json
const INITIAL_ADMIN_SCRYPT =
  'e1d62fb664a54feb04349e9f39640ee7:2e2398f7685357c6a23012fac8d4986420bae9c12d3c1cce5cfab23fc4df5609604c485eab92bc7b7b4628c82aa08f62a7737ec326776af52f3da87c0e24f584';

const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

// Rate limiting for /api/admin/login (per client IP)
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const LOGIN_WINDOW_MS = 5 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 20;

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

function writeJsonAtomic(filePath: string, data: unknown): void {
  const tmpPath = `${filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function createDefaultStoreSettings(): StoreSettings {
  return {
    storeName: 'DreamMart',
    storeAddress: 'Dhaka, Bangladesh',
    whatsappNumber: DEFAULT_WHATSAPP_NUMBER,
    insideDhakaCharge: DEFAULT_DELIVERY_CHARGES.inside_dhaka,
    subDhakaCharge: DEFAULT_DELIVERY_CHARGES.sub_dhaka,
    outsideDhakaCharge: DEFAULT_DELIVERY_CHARGES.outside_dhaka,
    returnPolicyRule1: DEFAULT_RETURN_POLICY_RULES.rule1,
    returnPolicyRule2: DEFAULT_RETURN_POLICY_RULES.rule2,
    returnPolicyRule3: DEFAULT_RETURN_POLICY_RULES.rule3,
    orderContactInfo: 'Daily 10:00 AM – 10:00 PM',
    updatedAt: new Date().toISOString(),
  };
}

function readProductsFromDisk(): Product[] {
  try {
    if (fs.existsSync(PRODUCTS_FILE)) {
      const raw = fs.readFileSync(PRODUCTS_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed as Product[];
      }
    }
  } catch {
    // fallback to initial catalog below
  }
  const seeded = INITIAL_CATALOG.map((p) => ({
    ...p,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }));
  writeJsonAtomic(PRODUCTS_FILE, seeded);
  return seeded;
}

function readSettingsFromDisk(): StoreSettings {
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const raw = fs.readFileSync(SETTINGS_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoreSettings> | null;
      if (parsed && typeof parsed === 'object') {
        const defaults = createDefaultStoreSettings();
        return {
          ...defaults,
          ...parsed,
          whatsappNumber:
            typeof parsed.whatsappNumber === 'string' && parsed.whatsappNumber.trim()
              ? parsed.whatsappNumber.trim()
              : defaults.whatsappNumber,
        };
      }
    }
  } catch {
    // ignore corrupted settings file and use defaults
  }
  const defaults = createDefaultStoreSettings();
  writeJsonAtomic(SETTINGS_FILE, defaults);
  return defaults;
}

function readReviewsFromDisk(): Record<string, Review[]> {
  try {
    if (fs.existsSync(REVIEWS_FILE)) {
      const raw = fs.readFileSync(REVIEWS_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, Review[]>;
      }
    }
  } catch {
    // ignore corrupted reviews file
  }
  return {};
}

let catalogCache: Product[] = readProductsFromDisk();
let settingsCache: StoreSettings = readSettingsFromDisk();
let reviewsCache: Record<string, Review[]> = readReviewsFromDisk();
let catalogRevision = Date.now();

const sseClients = new Set<Response>();

function buildRatingsMap(): Record<string, { avg: number; count: number }> {
  const map: Record<string, { avg: number; count: number }> = {};
  for (const [productId, list] of Object.entries(reviewsCache)) {
    if (Array.isArray(list) && list.length > 0) {
      const sum = list.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
      map[productId] = {
        avg: sum / list.length,
        count: list.length,
      };
    }
  }
  return map;
}

function writeProductsToDisk(next: Product[]): void {
  catalogCache = next;
  catalogRevision = Date.now();
  writeJsonAtomic(PRODUCTS_FILE, next);
  broadcastCatalogUpdate();
}

function writeSettingsToDisk(next: StoreSettings): void {
  settingsCache = next;
  catalogRevision = Date.now();
  writeJsonAtomic(SETTINGS_FILE, next);
  broadcastCatalogUpdate();
}

function writeReviewsToDisk(next: Record<string, Review[]>): void {
  reviewsCache = next;
  writeJsonAtomic(REVIEWS_FILE, next);
}

function broadcastCatalogUpdate(): void {
  const payload = JSON.stringify({
    revision: catalogRevision,
    products: catalogCache.filter((p) => p.active),
    settings: settingsCache,
    ratingsMap: buildRatingsMap(),
  });
  for (const res of sseClients) {
    try {
      res.write(`event: catalog\ndata: ${payload}\n\n`);
    } catch {
      sseClients.delete(res);
    }
  }
}

interface StoredAdminCredential {
  salt: string;
  hashHex: string;
  updatedAt: string;
}

function normalizePasswordInput(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '').trim();
}

function readCustomAdminCredential(): StoredAdminCredential | null {
  try {
    if (fs.existsSync(ADMIN_AUTH_FILE)) {
      const parsed = JSON.parse(
        fs.readFileSync(ADMIN_AUTH_FILE, 'utf8')
      ) as Partial<StoredAdminCredential> | null;
      if (
        parsed &&
        typeof parsed.salt === 'string' &&
        typeof parsed.hashHex === 'string' &&
        parsed.salt.length >= 16 &&
        parsed.hashHex.length === 128
      ) {
        return {
          salt: parsed.salt,
          hashHex: parsed.hashHex,
          updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
        };
      }
    }
  } catch {
    // ignore corrupted credential file and fall back to initial digest
  }
  return null;
}

function saveCustomAdminPassword(newPassword: string): void {
  const salt = crypto.randomBytes(16).toString('hex');
  const hashHex = crypto.scryptSync(newPassword, salt, 64).toString('hex');
  writeJsonAtomic(ADMIN_AUTH_FILE, {
    salt,
    hashHex,
    updatedAt: new Date().toISOString(),
  });
}

function verifyAdminPassword(candidate: string): boolean {
  const normalized = normalizePasswordInput(candidate);
  if (normalized.length === 0 || normalized.length > 128) {
    return false;
  }

  // 1. Custom password saved via Change Password / Reset flow always takes precedence
  const customCred = readCustomAdminCredential();
  if (customCred) {
    const derived = crypto.scryptSync(normalized, customCred.salt, 64);
    const storedBuf = Buffer.from(customCred.hashHex, 'hex');
    if (derived.length === storedBuf.length && crypto.timingSafeEqual(derived, storedBuf)) {
      return true;
    }
    return false;
  }

  // 2. Optional explicit CUSTOM_ADMIN_PASSWORD override (if intentionally set)
  const customEnvPass = normalizePasswordInput(process.env.CUSTOM_ADMIN_PASSWORD || '');
  if (customEnvPass.length > 0) {
    const a = crypto.createHash('sha256').update(normalized).digest();
    const b = crypto.createHash('sha256').update(customEnvPass).digest();
    if (crypto.timingSafeEqual(a, b)) {
      return true;
    }
  }

  // 3. Default DreamMart@2026 salted scrypt digest
  const [salt, storedHex] = INITIAL_ADMIN_SCRYPT.split(':');
  if (!salt || !storedHex) return false;
  const derived = crypto.scryptSync(normalized, salt, 64);
  const storedBuf = Buffer.from(storedHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function readFirebaseWebApiKey(): string {
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
        apiKey?: string;
      };
      if (typeof parsed.apiKey === 'string' && parsed.apiKey.trim()) {
        return parsed.apiKey.trim();
      }
    }
  } catch {
    // ignore missing config
  }
  return '';
}

async function verifyOwnerGoogleIdToken(idToken: string): Promise<boolean> {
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
    const data = (await resp.json()) as {
      users?: { email?: string; emailVerified?: boolean }[];
    };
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

function signAdminToken(): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + TOKEN_TTL_MS;
  const payloadB64 = Buffer.from(
    JSON.stringify({ role: 'admin', exp: expiresAt, nonce: crypto.randomBytes(8).toString('hex') })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return { token: `${payloadB64}.${sig}`, expiresAt };
}

function verifyAdminToken(token: string): boolean {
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
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return false;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === 'admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: 'Unauthorized administrator session.' });
    return;
  }
  next();
}

function isSafeImagePathOrUrl(val: string): boolean {
  if (
    val.startsWith('/uploads/') ||
    val.startsWith('/src/assets/') ||
    val.startsWith('/assets/')
  ) {
    return !val.includes('..');
  }
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isSafeExternalLink(val: string): boolean {
  if (!val) return true;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function sanitizeProductPayload(
  body: Record<string, unknown>,
  existing?: Product
): { ok: true; product: Product } | { ok: false; error: string } {
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX) : '';
  const nameEn =
    typeof body.nameEn === 'string' && body.nameEn.trim()
      ? body.nameEn.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX)
      : name;
  const sku = typeof body.sku === 'string' ? body.sku.trim().slice(0, BLUEPRINT_LIMITS.SKU_MAX) : '';
  const category = typeof body.category === 'string' ? body.category.trim() : '';
  const subcategory =
    typeof body.subcategory === 'string'
      ? body.subcategory.trim().slice(0, BLUEPRINT_LIMITS.SUBCATEGORY_MAX)
      : '';
  const badge =
    typeof body.badge === 'string'
      ? body.badge.trim().slice(0, BLUEPRINT_LIMITS.BADGE_MAX)
      : '';
  const description =
    typeof body.description === 'string'
      ? body.description.trim().slice(0, BLUEPRINT_LIMITS.DESCRIPTION_MAX)
      : '';
  const price = Number(body.price);
  const rawDiscount =
    body.discountPrice !== undefined && body.discountPrice !== null && body.discountPrice !== ''
      ? Number(body.discountPrice)
      : undefined;
  const stock = Number(body.stock);
  const active = typeof body.active === 'boolean' ? body.active : true;
  const featured = typeof body.featured === 'boolean' ? body.featured : false;
  const svgKey = typeof body.svgKey === 'string' ? body.svgKey.trim().slice(0, 40) : 'textile';

  if (name.length < 2) {
    return { ok: false, error: 'Product title must be at least 2 characters.' };
  }
  if (!BLUEPRINT_LIMITS.SKU_PATTERN.test(sku)) {
    return { ok: false, error: 'SKU can only contain letters, numbers, hyphens, and underscores.' };
  }
  if (!(FIXED_CATEGORIES as string[]).includes(category)) {
    return { ok: false, error: 'Invalid product category.' };
  }
  if (description.length < 5) {
    return { ok: false, error: 'Product description must be at least 5 characters.' };
  }
  if (!Number.isFinite(price) || price < 0 || price > 10000000) {
    return { ok: false, error: 'Enter a valid product price.' };
  }
  if (
    rawDiscount !== undefined &&
    (!Number.isFinite(rawDiscount) || rawDiscount < 0 || rawDiscount >= price)
  ) {
    return { ok: false, error: 'Discount price must be less than regular price and at least 0.' };
  }
  if (!Number.isInteger(stock) || stock < 0 || stock > 100000) {
    return { ok: false, error: 'Stock must be a whole number (0 or higher).' };
  }

  const rawImages = Array.isArray(body.images)
    ? body.images.filter((u): u is string => typeof u === 'string' && isSafeImagePathOrUrl(u.trim()))
    : typeof body.imageUrl === 'string' && isSafeImagePathOrUrl(body.imageUrl.trim())
    ? [body.imageUrl.trim()]
    : [];

  const cleanImages = Array.from(
    new Set(rawImages.map((u) => u.trim().slice(0, BLUEPRINT_LIMITS.IMAGE_URL_MAX)))
  ).slice(0, BLUEPRINT_LIMITS.PRODUCT_IMAGES_MAX);

  const sizes = Array.isArray(body.sizes)
    ? body.sizes
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.trim().slice(0, 40))
        .slice(0, BLUEPRINT_LIMITS.VARIANTS_MAX)
    : ['Standard'];

  const colors = Array.isArray(body.colors)
    ? body.colors
        .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
        .map((c) => c.trim().slice(0, 40))
        .slice(0, BLUEPRINT_LIMITS.VARIANTS_MAX)
    : ['Default'];

  const id =
    existing?.id ||
    (typeof body.id === 'string' && BLUEPRINT_LIMITS.ID_PATTERN.test(body.id)
      ? body.id
      : `prod-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`);

  const nowIso = new Date().toISOString();
  const product: Product = {
    id,
    name,
    nameEn,
    sku,
    category: category as ProductCategory,
    ...(subcategory ? { subcategory } : {}),
    ...(badge ? { badge } : {}),
    price,
    ...(rawDiscount !== undefined ? { discountPrice: rawDiscount } : {}),
    stock,
    description,
    ...(cleanImages.length > 0
      ? { imageUrl: cleanImages[0], images: cleanImages }
      : { svgKey }),
    sizes: sizes.length > 0 ? sizes : ['Standard'],
    colors: colors.length > 0 ? colors : ['Default'],
    variants: colors.length > 0 ? colors : ['Default'],
    featured,
    active,
    createdAt: existing?.createdAt || nowIso,
    updatedAt: nowIso,
  };

  return { ok: true, product };
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));

  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      },
    })
  );

  // Public live catalog endpoint (supports unlimited products)
  app.get('/api/catalog', (_req: Request, res: Response) => {
    res.json({
      revision: catalogRevision,
      products: catalogCache.filter((p) => p.active),
      settings: settingsCache,
      ratingsMap: buildRatingsMap(),
    });
  });

  // Public guest product reviews
  app.get('/api/products/:id/reviews', (req: Request, res: Response) => {
    const productId = String(req.params.id || '');
    if (!BLUEPRINT_LIMITS.ID_PATTERN.test(productId)) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const list = reviewsCache[productId] || [];
    res.json({ reviews: list });
  });

  app.post('/api/products/:id/reviews', (req: Request, res: Response) => {
    const productId = String(req.params.id || '');
    if (!BLUEPRINT_LIMITS.ID_PATTERN.test(productId)) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const exists = catalogCache.some((p) => p.id === productId);
    if (!exists) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const authorName =
      typeof body.authorName === 'string'
        ? body.authorName.trim().slice(0, BLUEPRINT_LIMITS.AUTHOR_NAME_MAX)
        : '';
    const comment =
      typeof body.comment === 'string'
        ? body.comment.trim().slice(0, BLUEPRINT_LIMITS.REVIEW_COMMENT_MAX)
        : '';
    const rating = Number(body.rating);

    if (authorName.length < 1) {
      res.status(400).json({ error: 'Please enter your name.' });
      return;
    }
    if (comment.length < 2) {
      res.status(400).json({ error: 'Please write at least 2 characters for your review.' });
      return;
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Rating must be between 1 and 5 stars.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const review: Review = {
      id: `rev-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      productId,
      userId: 'guest',
      authorName,
      rating,
      comment,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const existing = reviewsCache[productId] || [];
    const nextReviews = {
      ...reviewsCache,
      [productId]: [review, ...existing].slice(0, 200),
    };
    writeReviewsToDisk(nextReviews);
    broadcastCatalogUpdate();
    res.status(201).json({ review });
  });

  // Live SSE updates for storefront tabs
  app.get('/api/catalog/stream', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const initialPayload = JSON.stringify({
      revision: catalogRevision,
      products: catalogCache.filter((p) => p.active),
      settings: settingsCache,
      ratingsMap: buildRatingsMap(),
    });
    res.write(`event: catalog\ndata: ${initialPayload}\n\n`);

    sseClients.add(res);
    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  const getClientIp = (req: Request): string => {
    const forwarded = req.headers['x-forwarded-for'];
    const forwardedIp = Array.isArray(forwarded)
      ? forwarded[0]
      : typeof forwarded === 'string'
      ? forwarded.split(',')[0]?.trim()
      : '';
    return forwardedIp || req.ip || req.socket.remoteAddress || 'unknown';
  };

  // Admin Password Login (server-verified + per-client rate-limited)
  app.post('/api/admin/login', (req: Request, res: Response) => {
    const clientIp = getClientIp(req);
    const now = Date.now();
    const record = loginAttempts.get(clientIp);
    if (record && record.resetAt > now && record.count >= MAX_LOGIN_ATTEMPTS) {
      res.status(429).json({
        error: 'Too many incorrect password attempts. Please wait 5 minutes and try again.',
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!verifyAdminPassword(password)) {
      const nextCount = record && record.resetAt > now ? record.count + 1 : 1;
      loginAttempts.set(clientIp, {
        count: nextCount,
        resetAt: record && record.resetAt > now ? record.resetAt : now + LOGIN_WINDOW_MS,
      });
      res.status(401).json({ error: 'Incorrect administrator password. Please try again.' });
      return;
    }

    loginAttempts.delete(clientIp);
    const { token, expiresAt } = signAdminToken();
    res.json({ token, expiresAt });
  });

  // Admin Google Owner Unlock (verifies Firebase ID token against Google Identity Toolkit)
  app.post('/api/admin/google-login', async (req: Request, res: Response) => {
    const clientIp = getClientIp(req);
    const now = Date.now();
    const record = loginAttempts.get(clientIp);
    if (record && record.resetAt > now && record.count >= MAX_LOGIN_ATTEMPTS) {
      res.status(429).json({
        error: 'Too many authentication attempts. Please wait 5 minutes and try again.',
      });
      return;
    }

    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken : '';
    const ok = await verifyOwnerGoogleIdToken(idToken);
    if (!ok) {
      const nextCount = record && record.resetAt > now ? record.count + 1 : 1;
      loginAttempts.set(clientIp, {
        count: nextCount,
        resetAt: record && record.resetAt > now ? record.resetAt : now + LOGIN_WINDOW_MS,
      });
      res.status(401).json({
        error: `Google verification failed. Please sign in with ${ADMIN_EMAIL}.`,
      });
      return;
    }

    loginAttempts.delete(clientIp);
    const { token, expiresAt } = signAdminToken();
    res.json({ token, expiresAt });
  });

  // Change Admin Password (authenticated with active token + current password)
  app.post('/api/admin/change-password', requireAdminAuth, (req: Request, res: Response) => {
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = normalizePasswordInput(req.body?.newPassword);

    if (!verifyAdminPassword(currentPassword)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({
        error: 'New password must be between 6 and 128 characters.',
      });
      return;
    }

    saveCustomAdminPassword(newPassword);
    const { token, expiresAt } = signAdminToken();
    res.json({
      token,
      expiresAt,
      message: 'Admin password updated permanently.',
    });
  });

  // Reset / Change Admin Password using Verified Store Owner Google Account
  app.post('/api/admin/reset-password-google', async (req: Request, res: Response) => {
    const clientIp = getClientIp(req);
    const now = Date.now();
    const record = loginAttempts.get(clientIp);
    if (record && record.resetAt > now && record.count >= MAX_LOGIN_ATTEMPTS) {
      res.status(429).json({
        error: 'Too many attempts. Please wait 5 minutes and try again.',
      });
      return;
    }

    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken : '';
    const newPassword = normalizePasswordInput(req.body?.newPassword);

    const ok = await verifyOwnerGoogleIdToken(idToken);
    if (!ok) {
      const nextCount = record && record.resetAt > now ? record.count + 1 : 1;
      loginAttempts.set(clientIp, {
        count: nextCount,
        resetAt: record && record.resetAt > now ? record.resetAt : now + LOGIN_WINDOW_MS,
      });
      res.status(401).json({
        error: `Only the verified store owner (${ADMIN_EMAIL}) can reset the admin password.`,
      });
      return;
    }

    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({
        error: 'New password must be between 6 and 128 characters.',
      });
      return;
    }

    loginAttempts.delete(clientIp);
    saveCustomAdminPassword(newPassword);
    const { token, expiresAt } = signAdminToken();
    res.json({
      token,
      expiresAt,
      message: 'New admin password saved and dashboard unlocked.',
    });
  });

  app.get('/api/admin/session', requireAdminAuth, (_req: Request, res: Response) => {
    res.json({ authenticated: true });
  });

  app.get('/api/admin/catalog', requireAdminAuth, (_req: Request, res: Response) => {
    res.json({
      revision: catalogRevision,
      products: catalogCache,
      settings: settingsCache,
    });
  });

  app.post('/api/admin/products', requireAdminAuth, (req: Request, res: Response) => {
    const parsed = sanitizeProductPayload((req.body || {}) as Record<string, unknown>);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const next = [parsed.product, ...catalogCache];
    writeProductsToDisk(next);
    res.status(201).json({ product: parsed.product, revision: catalogRevision });
  });

  app.put('/api/admin/products/:id', requireAdminAuth, (req: Request, res: Response) => {
    const rawId = String(req.params.id || '');
    if (!BLUEPRINT_LIMITS.ID_PATTERN.test(rawId)) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const existingIdx = catalogCache.findIndex((p) => p.id === rawId);
    if (existingIdx < 0) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const parsed = sanitizeProductPayload(
      (req.body || {}) as Record<string, unknown>,
      catalogCache[existingIdx]
    );
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const updated = [...catalogCache];
    updated[existingIdx] = parsed.product;
    writeProductsToDisk(updated);
    res.json({ product: parsed.product, revision: catalogRevision });
  });

  app.delete('/api/admin/products/:id', requireAdminAuth, (req: Request, res: Response) => {
    const rawId = String(req.params.id || '');
    if (!BLUEPRINT_LIMITS.ID_PATTERN.test(rawId)) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const next = catalogCache.filter((p) => p.id !== rawId);
    if (next.length === catalogCache.length) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    writeProductsToDisk(next);
    res.json({ deletedId: rawId, revision: catalogRevision });
  });

  app.post('/api/admin/products/seed', requireAdminAuth, (_req: Request, res: Response) => {
    const nowIso = new Date().toISOString();
    const seeded = INITIAL_CATALOG.map((p) => ({
      ...p,
      createdAt: nowIso,
      updatedAt: nowIso,
    }));
    writeProductsToDisk(seeded);
    res.json({ products: seeded, revision: catalogRevision });
  });

  app.post('/api/admin/upload', requireAdminAuth, (req: Request, res: Response) => {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Upload a valid JPG, PNG, or WEBP image.' });
      return;
    }

    const mime = match[1].toLowerCase();
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > 4 * 1024 * 1024) {
      res.status(400).json({ error: 'Image size must be 4 MB or smaller.' });
      return;
    }

    // Verify file magic bytes
    const isJpg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    const isPng =
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47;
    const isWebp =
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP';

    if (
      ((mime === 'image/jpeg' || mime === 'image/jpg') && !isJpg) ||
      (mime === 'image/png' && !isPng) ||
      (mime === 'image/webp' && !isWebp)
    ) {
      res.status(400).json({ error: 'Uploaded file content does not match image format.' });
      return;
    }

    const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
    const fileName = `${crypto.randomUUID()}.${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, fileName);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid target path.' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);
    res.status(201).json({ url: `/uploads/${fileName}` });
  });

  app.put('/api/admin/settings', requireAdminAuth, (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const whatsappNumber =
      typeof body.whatsappNumber === 'string' ? body.whatsappNumber.trim() : '';
    if (!BLUEPRINT_LIMITS.WHATSAPP_PHONE_PATTERN.test(whatsappNumber)) {
      res.status(400).json({ error: 'Enter a valid 11-digit BD WhatsApp Business number.' });
      return;
    }

    const insideDhakaCharge = Number(
      body.insideDhakaCharge ?? DEFAULT_DELIVERY_CHARGES.inside_dhaka
    );
    const subDhakaCharge = Number(body.subDhakaCharge ?? DEFAULT_DELIVERY_CHARGES.sub_dhaka);
    const outsideDhakaCharge = Number(
      body.outsideDhakaCharge ?? DEFAULT_DELIVERY_CHARGES.outside_dhaka
    );

    if (
      !Number.isFinite(insideDhakaCharge) ||
      insideDhakaCharge < 0 ||
      insideDhakaCharge > 50000 ||
      !Number.isFinite(subDhakaCharge) ||
      subDhakaCharge < 0 ||
      subDhakaCharge > 50000 ||
      !Number.isFinite(outsideDhakaCharge) ||
      outsideDhakaCharge < 0 ||
      outsideDhakaCharge > 50000
    ) {
      res.status(400).json({ error: 'Delivery charges must be between 0 and 50,000 BDT.' });
      return;
    }

    const storeLogoUrl =
      typeof body.storeLogoUrl === 'string' ? body.storeLogoUrl.trim() : '';
    const ogImageUrl =
      typeof body.ogImageUrl === 'string' ? body.ogImageUrl.trim() : '';
    const facebookUrl = typeof body.facebookUrl === 'string' ? body.facebookUrl.trim() : '';
    const instagramUrl = typeof body.instagramUrl === 'string' ? body.instagramUrl.trim() : '';
    const youtubeUrl = typeof body.youtubeUrl === 'string' ? body.youtubeUrl.trim() : '';

    if (
      (storeLogoUrl && !isSafeImagePathOrUrl(storeLogoUrl)) ||
      (ogImageUrl && !isSafeImagePathOrUrl(ogImageUrl)) ||
      !isSafeExternalLink(facebookUrl) ||
      !isSafeExternalLink(instagramUrl) ||
      !isSafeExternalLink(youtubeUrl)
    ) {
      res.status(400).json({ error: 'Invalid logo, OpenGraph image, or social link URL.' });
      return;
    }

    const nextSettings: StoreSettings = {
      storeName:
        (typeof body.storeName === 'string' && body.storeName.trim()) || 'DreamMart',
      ...(storeLogoUrl
        ? { storeLogoUrl: storeLogoUrl.slice(0, BLUEPRINT_LIMITS.IMAGE_URL_MAX) }
        : {}),
      ...(typeof body.storeContactNumber === 'string' && body.storeContactNumber.trim()
        ? { storeContactNumber: body.storeContactNumber.trim().slice(0, BLUEPRINT_LIMITS.PHONE_MAX) }
        : {}),
      ...(typeof body.storeAddress === 'string' && body.storeAddress.trim()
        ? { storeAddress: body.storeAddress.trim().slice(0, BLUEPRINT_LIMITS.ADDRESS_MAX) }
        : {}),
      ...(facebookUrl
        ? { facebookUrl: facebookUrl.slice(0, BLUEPRINT_LIMITS.SOCIAL_URL_MAX) }
        : {}),
      ...(instagramUrl
        ? { instagramUrl: instagramUrl.slice(0, BLUEPRINT_LIMITS.SOCIAL_URL_MAX) }
        : {}),
      ...(youtubeUrl
        ? { youtubeUrl: youtubeUrl.slice(0, BLUEPRINT_LIMITS.SOCIAL_URL_MAX) }
        : {}),
      whatsappNumber,
      insideDhakaCharge,
      subDhakaCharge,
      outsideDhakaCharge,
      returnPolicyRule1: DEFAULT_RETURN_POLICY_RULES.rule1,
      returnPolicyRule2: DEFAULT_RETURN_POLICY_RULES.rule2,
      returnPolicyRule3: DEFAULT_RETURN_POLICY_RULES.rule3,
      orderContactInfo:
        typeof body.orderContactInfo === 'string'
          ? body.orderContactInfo.trim().slice(0, BLUEPRINT_LIMITS.CONTACT_INFO_MAX)
          : '',
      ...(typeof body.seoTitle === 'string' && body.seoTitle.trim()
        ? { seoTitle: body.seoTitle.trim().slice(0, BLUEPRINT_LIMITS.SEO_TITLE_MAX) }
        : {}),
      ...(typeof body.seoDescription === 'string' && body.seoDescription.trim()
        ? {
            seoDescription: body.seoDescription
              .trim()
              .slice(0, BLUEPRINT_LIMITS.SEO_DESCRIPTION_MAX),
          }
        : {}),
      ...(ogImageUrl
        ? { ogImageUrl: ogImageUrl.slice(0, BLUEPRINT_LIMITS.IMAGE_URL_MAX) }
        : {}),
      updatedAt: new Date().toISOString(),
    };

    writeSettingsToDisk(nextSettings);
    res.json({ settings: nextSettings, revision: catalogRevision });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false, watch: null },
      appType: 'spa',
    });

    // HMR is disabled in the preview environment; prevent @vite/client from opening
    // a failing WebSocket connection while keeping updateStyle/createHotContext intact.
    app.get('/@vite/client', async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) {
          next();
          return;
        }
        const safeCode = result.code
          .replace('await wsTransport.connect(handlers);', 'return;')
          .replace('wsTransport.send(data);', 'void data;');
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.send(safeCode);
      } catch {
        next();
      }
    });

    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DreamMart server running at http://0.0.0.0:${PORT}`);
  });
}

void startServer();
