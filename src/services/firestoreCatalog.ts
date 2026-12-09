import { signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  uploadImageToStorage,
} from '../firebase';
import {
  ADMIN_EMAIL,
  BLUEPRINT_LIMITS,
  DEFAULT_DELIVERY_CHARGES,
  DEFAULT_RETURN_POLICY_RULES,
  DEFAULT_WHATSAPP_NUMBER,
  FIXED_CATEGORIES,
  normalizeCategoryKey,
  Product,
  ProductCategory,
  Review,
  StoreSettings,
} from '../types/ecommerce';

export function isSafeImageReference(val: string): boolean {
  const trimmed = val.trim();
  if (trimmed.length > BLUEPRINT_LIMITS.IMAGE_URL_MAX) return false;
  if (!trimmed) return true;
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) {
    return !trimmed.includes('..');
  }
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeSocialUrl(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed) return true;
  if (trimmed.length > BLUEPRINT_LIMITS.SOCIAL_URL_MAX) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isQuotaExceededError(err: unknown): boolean {
  if (!err) return false;
  const code =
    typeof (err as { code?: unknown }).code === 'string'
      ? (err as { code: string }).code.toLowerCase()
      : '';
  const msg =
    err instanceof Error
      ? err.message.toLowerCase()
      : typeof err === 'string'
      ? err.toLowerCase()
      : '';
  return (
    code.includes('resource-exhausted') ||
    msg.includes('quota exceeded') ||
    msg.includes('quota limit exceeded') ||
    msg.includes('resource-exhausted')
  );
}

export function parseFirestoreErrorMessage(
  err: unknown,
  fallback = 'Cloud operation failed. Please try again.'
): string {
  if (isQuotaExceededError(err)) {
    return 'Firestore daily free quota exceeded. Quota resets tomorrow (midnight Pacific).';
  }
  if (!(err instanceof Error)) return fallback;
  try {
    const parsed = JSON.parse(err.message) as { error?: string };
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.toLowerCase().includes('missing or insufficient permissions')) {
        return `Cloud permission check failed. Sign in with the store owner Google account (${ADMIN_EMAIL}) to save permanently.`;
      }
      if (parsed.error.toLowerCase().includes('quota')) {
        return 'Firestore daily free quota exceeded. Quota resets tomorrow (midnight Pacific).';
      }
      return parsed.error;
    }
  } catch {
    // plain error message
  }
  return err.message || fallback;
}

function toIsoTime(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string' && val.trim()) {
    return val;
  }
  return '';
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) {
    return val.toMillis();
  }
  if (val && typeof (val as { toMillis?: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === 'string') {
    const t = Date.parse(val);
    return Number.isFinite(t) ? t : 0;
  }
  return 0;
}

function mapProductDoc(id: string, data: Record<string, unknown>): Product {
  const rawCategory = typeof data.category === 'string' ? data.category : 'other-categories';
  const category = (FIXED_CATEGORIES as string[]).includes(rawCategory)
    ? (rawCategory as ProductCategory)
    : normalizeCategoryKey(rawCategory);

  const images = Array.isArray(data.images)
    ? data.images.filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
    : undefined;

  const sizes = Array.isArray(data.sizes)
    ? data.sizes.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
    : ['Standard'];

  const colors = Array.isArray(data.colors)
    ? data.colors.filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
    : ['Default'];

  const variants = Array.isArray(data.variants)
    ? data.variants.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    : colors;

  return {
    id,
    name: typeof data.name === 'string' ? data.name : 'Product',
    ...(typeof data.nameEn === 'string' && data.nameEn.trim() ? { nameEn: data.nameEn } : {}),
    sku: typeof data.sku === 'string' ? data.sku : id.slice(0, 16),
    category,
    ...(typeof data.subcategory === 'string' && data.subcategory.trim()
      ? { subcategory: data.subcategory }
      : {}),
    ...(typeof data.badge === 'string' && data.badge.trim() ? { badge: data.badge } : {}),
    price: Number(data.price) || 0,
    ...(typeof data.discountPrice === 'number' && data.discountPrice >= 0
      ? { discountPrice: data.discountPrice }
      : {}),
    stock: Number.isInteger(Number(data.stock)) ? Math.max(0, Number(data.stock)) : 0,
    description: typeof data.description === 'string' ? data.description : '',
    ...(typeof data.imageUrl === 'string' && data.imageUrl.trim()
      ? { imageUrl: data.imageUrl }
      : {}),
    ...(images && images.length > 0 ? { images } : {}),
    ...(typeof data.svgKey === 'string' && data.svgKey.trim() ? { svgKey: data.svgKey } : {}),
    sizes: sizes.length > 0 ? sizes : ['Standard'],
    colors: colors.length > 0 ? colors : ['Default'],
    variants: variants.length > 0 ? variants : ['Default'],
    featured: Boolean(data.featured),
    active: data.active !== false,
    createdAt: toIsoTime(data.createdAt),
    updatedAt: toIsoTime(data.updatedAt),
  };
}

function mapSettingsDoc(data: Record<string, unknown>): StoreSettings {
  return {
    storeName:
      typeof data.storeName === 'string' && data.storeName.trim()
        ? data.storeName.trim()
        : 'DreamMart',
    ...(typeof data.storeLogoUrl === 'string' && data.storeLogoUrl.trim()
      ? { storeLogoUrl: data.storeLogoUrl.trim() }
      : {}),
    ...(typeof data.storeContactNumber === 'string' && data.storeContactNumber.trim()
      ? { storeContactNumber: data.storeContactNumber.trim() }
      : {}),
    ...(typeof data.storeAddress === 'string' && data.storeAddress.trim()
      ? { storeAddress: data.storeAddress.trim() }
      : {}),
    ...(typeof data.facebookUrl === 'string' && data.facebookUrl.trim()
      ? { facebookUrl: data.facebookUrl.trim() }
      : {}),
    ...(typeof data.instagramUrl === 'string' && data.instagramUrl.trim()
      ? { instagramUrl: data.instagramUrl.trim() }
      : {}),
    ...(typeof data.youtubeUrl === 'string' && data.youtubeUrl.trim()
      ? { youtubeUrl: data.youtubeUrl.trim() }
      : {}),
    whatsappNumber:
      typeof data.whatsappNumber === 'string' && data.whatsappNumber.trim()
        ? data.whatsappNumber.trim()
        : DEFAULT_WHATSAPP_NUMBER,
    insideDhakaCharge:
      typeof data.insideDhakaCharge === 'number'
        ? data.insideDhakaCharge
        : DEFAULT_DELIVERY_CHARGES.inside_dhaka,
    subDhakaCharge:
      typeof data.subDhakaCharge === 'number'
        ? data.subDhakaCharge
        : DEFAULT_DELIVERY_CHARGES.sub_dhaka,
    outsideDhakaCharge:
      typeof data.outsideDhakaCharge === 'number'
        ? data.outsideDhakaCharge
        : DEFAULT_DELIVERY_CHARGES.outside_dhaka,
    returnPolicyRule1:
      typeof data.returnPolicyRule1 === 'string'
        ? data.returnPolicyRule1
        : DEFAULT_RETURN_POLICY_RULES.rule1,
    returnPolicyRule2:
      typeof data.returnPolicyRule2 === 'string'
        ? data.returnPolicyRule2
        : DEFAULT_RETURN_POLICY_RULES.rule2,
    returnPolicyRule3:
      typeof data.returnPolicyRule3 === 'string'
        ? data.returnPolicyRule3
        : DEFAULT_RETURN_POLICY_RULES.rule3,
    orderContactInfo:
      typeof data.orderContactInfo === 'string' ? data.orderContactInfo : 'Daily 10:00 AM – 10:00 PM',
    ...(typeof data.seoTitle === 'string' && data.seoTitle.trim()
      ? { seoTitle: data.seoTitle.trim() }
      : {}),
    ...(typeof data.seoDescription === 'string' && data.seoDescription.trim()
      ? { seoDescription: data.seoDescription.trim() }
      : {}),
    ...(typeof data.ogImageUrl === 'string' && data.ogImageUrl.trim()
      ? { ogImageUrl: data.ogImageUrl.trim() }
      : {}),
    updatedAt: toIsoTime(data.updatedAt),
  };
}

export interface CloudCatalogSnapshot {
  products: Product[];
  settings: StoreSettings | null;
  hasCloudData: boolean;
  quotaExceeded?: boolean;
}

const CLOUD_CATALOG_CACHE_KEY = 'dreammart_cloud_catalog_cache_v1';
const CLOUD_CATALOG_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

interface CachedCloudCatalogPayload {
  savedAt: number;
  snapshot: CloudCatalogSnapshot;
}

function readCachedCloudCatalog(allowStale = false): CloudCatalogSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CLOUD_CATALOG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedCloudCatalogPayload;
    if (!parsed || typeof parsed.savedAt !== 'number' || !parsed.snapshot) {
      return null;
    }
    if (!allowStale && Date.now() - parsed.savedAt > CLOUD_CATALOG_CACHE_TTL_MS) {
      return null;
    }
    return parsed.snapshot;
  } catch {
    return null;
  }
}

function writeCachedCloudCatalog(snapshot: CloudCatalogSnapshot): void {
  if (typeof window === 'undefined' || !snapshot.hasCloudData) return;
  try {
    const payload: CachedCloudCatalogPayload = {
      savedAt: Date.now(),
      snapshot: {
        products: snapshot.products,
        settings: snapshot.settings,
        hasCloudData: snapshot.hasCloudData,
      },
    };
    window.localStorage.setItem(CLOUD_CATALOG_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export function invalidateCloudCatalogCache(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(CLOUD_CATALOG_CACHE_KEY);
  } catch {
    // ignore
  }
}

export async function fetchCloudCatalogSnapshot(options?: {
  bypassCache?: boolean;
}): Promise<CloudCatalogSnapshot> {
  if (!options?.bypassCache) {
    const fresh = readCachedCloudCatalog(false);
    if (fresh) {
      return fresh;
    }
  }

  let latestProducts: Product[] = [];
  let hasAnyCloudProducts = false;
  let latestSettings: StoreSettings | null = null;
  let hasCloudSettings = false;

  try {
    const productsQuery = query(collection(db, 'products'), limit(120));
    const [productsSnap, settingsSnap] = await Promise.all([
      getDocs(productsQuery),
      getDoc(doc(db, 'settings', 'store')),
    ]);

    hasAnyCloudProducts = productsSnap.size > 0;
    const mapped = productsSnap.docs.map((d) => ({
      product: mapProductDoc(d.id, d.data() as Record<string, unknown>),
      sortTs: toMillis(d.data()?.createdAt),
    }));
    mapped.sort((a, b) => b.sortTs - a.sortTs);
    latestProducts = mapped.map((m) => m.product);

    hasCloudSettings = settingsSnap.exists();
    latestSettings = settingsSnap.exists()
      ? mapSettingsDoc(settingsSnap.data() as Record<string, unknown>)
      : null;

    const snapshot: CloudCatalogSnapshot = {
      products: latestProducts,
      settings: latestSettings,
      hasCloudData: hasAnyCloudProducts || hasCloudSettings,
    };
    writeCachedCloudCatalog(snapshot);
    return snapshot;
  } catch (error) {
    if (isQuotaExceededError(error)) {
      console.warn('Firestore daily read quota exceeded. Using cached or local catalog.');
      const stale = readCachedCloudCatalog(true);
      if (stale) {
        return { ...stale, quotaExceeded: true };
      }
      return {
        products: [],
        settings: null,
        hasCloudData: false,
        quotaExceeded: true,
      };
    }

    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (msg.includes('missing or insufficient permissions')) {
      handleFirestoreError(error, OperationType.LIST, 'products');
    }

    const stale = readCachedCloudCatalog(true);
    if (stale) {
      return stale;
    }
    return {
      products: [],
      settings: null,
      hasCloudData: false,
    };
  }
}

export function subscribeToCloudCatalog(
  onUpdate: (snapshot: CloudCatalogSnapshot) => void
): () => void {
  let cancelled = false;

  void fetchCloudCatalogSnapshot().then((snapshot) => {
    if (!cancelled) {
      onUpdate(snapshot);
    }
  });

  return () => {
    cancelled = true;
  };
}

export async function verifyUserIsCloudAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email === ADMIN_EMAIL) return true;
  try {
    const adminDoc = await getDoc(doc(db, 'admins', user.uid));
    return adminDoc.exists();
  } catch {
    return false;
  }
}

export async function connectCloudAdminWithGoogle(): Promise<User> {
  let current = auth.currentUser;
  if (!current || !current.emailVerified) {
    const cred = await signInWithPopup(auth, googleProvider);
    current = cred.user;
  }
  const authorized = await verifyUserIsCloudAdmin(current);
  if (!authorized) {
    const signedEmail = current?.email || 'this Google account';
    await signOut(auth).catch(() => undefined);
    throw new Error(
      `${signedEmail} is not authorized as a store administrator. Please sign in with ${ADMIN_EMAIL} to save changes permanently.`
    );
  }
  return current;
}

export async function disconnectCloudAdmin(): Promise<void> {
  await signOut(auth).catch(() => undefined);
}

export interface ProductSaveInput {
  name: string;
  nameEn?: string;
  sku: string;
  category: ProductCategory;
  subcategory?: string;
  badge?: string;
  price: number;
  discountPrice?: number;
  stock: number;
  description: string;
  imageUrl?: string;
  images?: string[];
  svgKey?: string;
  sizes?: string[];
  colors?: string[];
  featured?: boolean;
  active: boolean;
}

function buildSanitizedCreateDoc(input: ProductSaveInput): Record<string, unknown> {
  const name = input.name.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX);
  const nameEn = (input.nameEn || name).trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX);
  const sku = input.sku.trim().slice(0, BLUEPRINT_LIMITS.SKU_MAX);
  const category = (FIXED_CATEGORIES as string[]).includes(input.category)
    ? input.category
    : normalizeCategoryKey(String(input.category || ''));
  const subcategory = (input.subcategory || '').trim().slice(0, BLUEPRINT_LIMITS.SUBCATEGORY_MAX);
  const badge = (input.badge || '').trim().slice(0, BLUEPRINT_LIMITS.BADGE_MAX);
  const description = input.description
    .replace(/\r\n/g, '\n')
    .slice(0, BLUEPRINT_LIMITS.DESCRIPTION_MAX);
  const price = Math.max(0, Math.min(10000000, Number(input.price) || 0));
  const stock = Math.max(0, Math.min(100000, Math.trunc(Number(input.stock) || 0)));

  const rawImages = Array.isArray(input.images)
    ? input.images
    : input.imageUrl
    ? [input.imageUrl]
    : [];
  const cleanImages = Array.from(
    new Set(
      rawImages
        .map((u) => (typeof u === 'string' ? u.trim() : ''))
        .filter((u) => u.length > 0 && isSafeImageReference(u))
    )
  ).slice(0, BLUEPRINT_LIMITS.PRODUCT_IMAGES_MAX);

  const sizes = (input.sizes || ['Standard'])
    .map((s) => s.trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, BLUEPRINT_LIMITS.VARIANTS_MAX);
  const colors = (input.colors || ['Default'])
    .map((c) => c.trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, BLUEPRINT_LIMITS.VARIANTS_MAX);

  const docData: Record<string, unknown> = {
    name,
    nameEn,
    sku,
    category,
    price,
    stock,
    description,
    sizes: sizes.length > 0 ? sizes : ['Standard'],
    colors: colors.length > 0 ? colors : ['Default'],
    variants: colors.length > 0 ? colors : ['Default'],
    featured: Boolean(input.featured),
    active: input.active !== false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (subcategory) docData.subcategory = subcategory;
  if (badge) docData.badge = badge;
  if (
    typeof input.discountPrice === 'number' &&
    Number.isFinite(input.discountPrice) &&
    input.discountPrice >= 0 &&
    input.discountPrice < price
  ) {
    docData.discountPrice = input.discountPrice;
  }
  if (cleanImages.length > 0) {
    docData.imageUrl = cleanImages[0];
    docData.images = cleanImages;
  } else if (input.svgKey && input.svgKey.trim()) {
    docData.svgKey = input.svgKey.trim().slice(0, 40);
  } else {
    docData.svgKey = 'textile';
  }

  return docData;
}

export async function createCloudProduct(
  input: ProductSaveInput,
  explicitId?: string
): Promise<string> {
  await connectCloudAdminWithGoogle();
  const productId =
    explicitId && BLUEPRINT_LIMITS.ID_PATTERN.test(explicitId)
      ? explicitId
      : `prod-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const payload = buildSanitizedCreateDoc(input);
  const path = `products/${productId}`;
  try {
    await setDoc(doc(db, 'products', productId), payload);
    invalidateCloudCatalogCache();
    return productId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudProduct(
  productId: string,
  input: ProductSaveInput
): Promise<void> {
  await connectCloudAdminWithGoogle();
  if (!BLUEPRINT_LIMITS.ID_PATTERN.test(productId)) {
    throw new Error('Invalid product ID.');
  }

  const ref = doc(db, 'products', productId);
  const path = `products/${productId}`;

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const createPayload = buildSanitizedCreateDoc(input);
      await setDoc(ref, createPayload);
      invalidateCloudCatalogCache();
      return;
    }

    const base = buildSanitizedCreateDoc(input);
    const updatePayload: Record<string, unknown> = {
      name: base.name,
      nameEn: base.nameEn,
      sku: base.sku,
      category: base.category,
      price: base.price,
      stock: base.stock,
      description: base.description,
      sizes: base.sizes,
      colors: base.colors,
      variants: base.variants,
      featured: base.featured,
      active: base.active,
      subcategory: 'subcategory' in base ? base.subcategory : deleteField(),
      badge: 'badge' in base ? base.badge : deleteField(),
      discountPrice: 'discountPrice' in base ? base.discountPrice : deleteField(),
      imageUrl: 'imageUrl' in base ? base.imageUrl : deleteField(),
      images: 'images' in base ? base.images : deleteField(),
      svgKey: 'svgKey' in base ? base.svgKey : deleteField(),
      updatedAt: serverTimestamp(),
    };

    await updateDoc(ref, updatePayload);
    invalidateCloudCatalogCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudProduct(productId: string): Promise<void> {
  await connectCloudAdminWithGoogle();
  if (!BLUEPRINT_LIMITS.ID_PATTERN.test(productId)) {
    throw new Error('Invalid product ID.');
  }
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
    invalidateCloudCatalogCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCloudStoreSettings(settings: Omit<StoreSettings, 'updatedAt'>): Promise<void> {
  await connectCloudAdminWithGoogle();

  const cleanSettings: Record<string, unknown> = {
    storeName: (settings.storeName || 'DreamMart').trim().slice(0, 100) || 'DreamMart',
    whatsappNumber: settings.whatsappNumber.trim().slice(0, 20),
    insideDhakaCharge: Math.max(0, Math.min(50000, Number(settings.insideDhakaCharge) || 0)),
    subDhakaCharge: Math.max(
      0,
      Math.min(50000, Number(settings.subDhakaCharge ?? DEFAULT_DELIVERY_CHARGES.sub_dhaka))
    ),
    outsideDhakaCharge: Math.max(0, Math.min(50000, Number(settings.outsideDhakaCharge) || 0)),
    returnPolicyRule1: (settings.returnPolicyRule1 || DEFAULT_RETURN_POLICY_RULES.rule1)
      .trim()
      .slice(0, BLUEPRINT_LIMITS.POLICY_RULE_MAX),
    returnPolicyRule2: (settings.returnPolicyRule2 || DEFAULT_RETURN_POLICY_RULES.rule2)
      .trim()
      .slice(0, BLUEPRINT_LIMITS.POLICY_RULE_MAX),
    returnPolicyRule3: (settings.returnPolicyRule3 || DEFAULT_RETURN_POLICY_RULES.rule3)
      .trim()
      .slice(0, BLUEPRINT_LIMITS.POLICY_RULE_MAX),
    orderContactInfo: (settings.orderContactInfo || '').trim().slice(0, BLUEPRINT_LIMITS.CONTACT_INFO_MAX),
    updatedAt: serverTimestamp(),
  };

  if (settings.storeLogoUrl && isSafeImageReference(settings.storeLogoUrl)) {
    cleanSettings.storeLogoUrl = settings.storeLogoUrl.trim();
  }
  if (settings.storeContactNumber && settings.storeContactNumber.trim()) {
    cleanSettings.storeContactNumber = settings.storeContactNumber
      .trim()
      .slice(0, BLUEPRINT_LIMITS.PHONE_MAX);
  }
  if (settings.storeAddress && settings.storeAddress.trim()) {
    cleanSettings.storeAddress = settings.storeAddress.trim().slice(0, BLUEPRINT_LIMITS.ADDRESS_MAX);
  }
  if (settings.facebookUrl && isSafeSocialUrl(settings.facebookUrl)) {
    cleanSettings.facebookUrl = settings.facebookUrl.trim();
  }
  if (settings.instagramUrl && isSafeSocialUrl(settings.instagramUrl)) {
    cleanSettings.instagramUrl = settings.instagramUrl.trim();
  }
  if (settings.youtubeUrl && isSafeSocialUrl(settings.youtubeUrl)) {
    cleanSettings.youtubeUrl = settings.youtubeUrl.trim();
  }
  if (settings.seoTitle && settings.seoTitle.trim()) {
    cleanSettings.seoTitle = settings.seoTitle.trim().slice(0, BLUEPRINT_LIMITS.SEO_TITLE_MAX);
  }
  if (settings.seoDescription && settings.seoDescription.trim()) {
    cleanSettings.seoDescription = settings.seoDescription
      .trim()
      .slice(0, BLUEPRINT_LIMITS.SEO_DESCRIPTION_MAX);
  }
  if (settings.ogImageUrl && isSafeImageReference(settings.ogImageUrl)) {
    cleanSettings.ogImageUrl = settings.ogImageUrl.trim().slice(0, BLUEPRINT_LIMITS.IMAGE_URL_MAX);
  }

  try {
    await setDoc(doc(db, 'settings', 'store'), cleanSettings);
    invalidateCloudCatalogCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/store');
  }
}

function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage: string
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(timeoutMessage));
    }, timeoutMs);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, b64] = dataUrl.split(',');
  const mimeMatch = /^data:([^;]+);base64$/i.exec(header || '');
  const mime = mimeMatch?.[1] || 'image/jpeg';
  const binary = atob(b64 || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function estimateDataUrlBinaryBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx < 0) return dataUrl.length;
  const b64Len = dataUrl.length - commaIdx - 1;
  return Math.floor((b64Len * 3) / 4);
}

async function decodeImageSource(
  file: File
): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await withTimeout(
        createImageBitmap(file),
        10000,
        `Timed out while reading "${file.name}". Please choose a standard JPG, PNG, or WEBP image.`
      );
      return {
        width: bitmap.width || 1,
        height: bitmap.height || 1,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        cleanup: () => bitmap.close?.(),
      };
    } catch {
      // Fall through to HTMLImageElement decoder
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await withTimeout(
      new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () =>
          reject(
            new Error(
              `Could not read "${file.name}". Please use a valid JPG, PNG, or WEBP image.`
            )
          );
        el.src = objectUrl;
      }),
      10000,
      `Timed out while decoding "${file.name}". Please try a smaller or different image.`
    );
    return {
      width: img.naturalWidth || img.width || 1,
      height: img.naturalHeight || img.height || 1,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

export interface OptimizedImageResult {
  url: string;
  kbSize: number;
  viaCloudStorage: boolean;
}

const TARGET_BINARY_MAX_BYTES = 98 * 1024; // ~98 KB binary (~131 KB data URL, inside 150 KB rule bound)
const TARGET_BINARY_IDEAL_MIN_BYTES = 50 * 1024; // ~50 KB lower target for crisp clarity

async function optimizeImageToTargetRange(file: File): Promise<{
  dataUrl: string;
  blob: Blob;
  binaryBytes: number;
}> {
  const decoded = await decodeImageSource(file);
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser canvas image optimizer is unavailable.');
    }

    const dimensionCaps = [1024, 820, 660, 520, 400];
    const qualitySteps = [0.84, 0.74, 0.64, 0.54, 0.44, 0.36];

    let bestCandidate: { dataUrl: string; binaryBytes: number } | null = null;

    for (const cap of dimensionCaps) {
      const longestEdge = Math.max(decoded.width, decoded.height, 1);
      const scale = Math.min(1, cap / longestEdge);
      const targetW = Math.max(1, Math.round(decoded.width * scale));
      const targetH = Math.max(1, Math.round(decoded.height * scale));

      canvas.width = targetW;
      canvas.height = targetH;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);
      decoded.draw(ctx, targetW, targetH);

      for (const mime of ['image/webp', 'image/jpeg'] as const) {
        for (const q of qualitySteps) {
          const dataUrl = canvas.toDataURL(mime, q);
          if (mime === 'image/webp' && !dataUrl.startsWith('data:image/webp')) {
            continue;
          }
          const binaryBytes = estimateDataUrlBinaryBytes(dataUrl);
          if (!bestCandidate || binaryBytes < bestCandidate.binaryBytes) {
            bestCandidate = { dataUrl, binaryBytes };
          }
          // Stop early as soon as clarity is crisp in the 50 KB – 98 KB target range
          // (or already <= 98 KB on the highest quality pass for small photos)
          if (
            binaryBytes <= TARGET_BINARY_MAX_BYTES &&
            dataUrl.length <= BLUEPRINT_LIMITS.IMAGE_URL_MAX - 5000
          ) {
            if (binaryBytes >= TARGET_BINARY_IDEAL_MIN_BYTES || q >= 0.8) {
              return {
                dataUrl,
                blob: dataUrlToBlob(dataUrl),
                binaryBytes,
              };
            }
            return {
              dataUrl,
              blob: dataUrlToBlob(dataUrl),
              binaryBytes,
            };
          }
        }
      }
    }

    if (
      bestCandidate &&
      bestCandidate.dataUrl.length <= BLUEPRINT_LIMITS.IMAGE_URL_MAX
    ) {
      return {
        dataUrl: bestCandidate.dataUrl,
        blob: dataUrlToBlob(bestCandidate.dataUrl),
        binaryBytes: bestCandidate.binaryBytes,
      };
    }

    throw new Error(
      `"${file.name}" could not be compressed under 100 KB. Please choose a clearer or smaller image.`
    );
  } finally {
    decoded.cleanup();
  }
}

export async function uploadPermanentProductImageWithMeta(
  file: File,
  folderPath = 'products'
): Promise<OptimizedImageResult> {
  if (file.size > 25 * 1024 * 1024) {
    throw new Error(`"${file.name}" exceeds the 25 MB input limit.`);
  }
  if (file.type && !file.type.startsWith('image/')) {
    throw new Error(`"${file.name}" is not a supported image file.`);
  }

  // Always optimize client-side into ~50-100 KB FIRST so uploads never stall on multi-MB HD photos
  const optimized = await optimizeImageToTargetRange(file);
  const kbSize = Math.max(1, Math.round(optimized.binaryBytes / 1024));
  const ext = optimized.blob.type.includes('webp') ? 'webp' : 'jpg';
  const baseName = file.name.replace(/\.[^.]+$/, '') || 'product-image';

  try {
    // Fast bounded upload attempt to Firebase Storage; falls back cleanly to optimized Firestore image
    const cloudUrl = await withTimeout(
      uploadImageToStorage(optimized.blob, folderPath, `${baseName}.${ext}`),
      3500,
      'Cloud Storage timeout'
    );
    if (cloudUrl && cloudUrl.length <= BLUEPRINT_LIMITS.IMAGE_URL_MAX) {
      return { url: cloudUrl, kbSize, viaCloudStorage: true };
    }
  } catch {
    // Storage unavailable or timed out: use optimized <=100 KB image stored directly in Firestore
  }

  return { url: optimized.dataUrl, kbSize, viaCloudStorage: false };
}

export async function uploadPermanentProductImage(
  file: File,
  folderPath = 'products'
): Promise<string> {
  const result = await uploadPermanentProductImageWithMeta(file, folderPath);
  return result.url;
}

export async function fetchCloudProductReviews(productId: string): Promise<Review[]> {
  if (!BLUEPRINT_LIMITS.ID_PATTERN.test(productId)) return [];
  const path = `products/${productId}/reviews`;
  try {
    const q = query(
      collection(db, 'products', productId, 'reviews'),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        productId,
        userId: typeof data.userId === 'string' ? data.userId : 'guest',
        authorName: typeof data.authorName === 'string' ? data.authorName : 'Customer',
        rating: Number(data.rating) || 5,
        comment: typeof data.comment === 'string' ? data.comment : '',
        createdAt: toIsoTime(data.createdAt),
        updatedAt: toIsoTime(data.updatedAt),
      };
    });
  } catch (error) {
    if (isQuotaExceededError(error)) {
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitCloudProductReview(
  productId: string,
  authorName: string,
  rating: number,
  comment: string
): Promise<Review> {
  if (!BLUEPRINT_LIMITS.ID_PATTERN.test(productId)) {
    throw new Error('Invalid product ID.');
  }
  const cleanAuthor = authorName.trim().slice(0, BLUEPRINT_LIMITS.AUTHOR_NAME_MAX);
  const cleanComment = comment.trim().slice(0, BLUEPRINT_LIMITS.REVIEW_COMMENT_MAX);
  const cleanRating = Math.min(5, Math.max(1, Math.trunc(Number(rating) || 5)));
  const reviewId = `rev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const userId =
    auth.currentUser && auth.currentUser.emailVerified && BLUEPRINT_LIMITS.ID_PATTERN.test(auth.currentUser.uid)
      ? auth.currentUser.uid
      : 'guest';

  const path = `products/${productId}/reviews/${reviewId}`;
  try {
    await setDoc(doc(db, 'products', productId, 'reviews', reviewId), {
      productId,
      userId,
      authorName: cleanAuthor,
      rating: cleanRating,
      comment: cleanComment,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: reviewId,
      productId,
      userId,
      authorName: cleanAuthor,
      rating: cleanRating,
      comment: cleanComment,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export interface AdminCredentialMeta {
  hashAlgorithm: string;
  updatedByEmail: string;
  updatedAt: string;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function generateHexSalt(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

async function deriveAdminPasswordPbkdf2Hash(
  password: string,
  saltHex: string
): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Secure Web Crypto API is unavailable in this browser.');
  }
  const encoder = new TextEncoder();
  const baseKey = await globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derivedBits = await globalThis.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: encoder.encode(saltHex),
      iterations: 120000,
    },
    baseKey,
    256
  );
  return bytesToHex(new Uint8Array(derivedBits));
}

const STATIC_ADMIN_CRED_STORAGE_KEY = 'dreammart_static_admin_cred_v1';

// Default DreamMart@2026 salted PBKDF2-SHA256 (120,000 iterations) digest for static hosts
const DEFAULT_STATIC_PBKDF2_CRED = {
  salt: 'f56bc807baf3ae0676aa48cf3b206a24',
  passwordHash:
    'a83a560da456abcd40e161fa944c294a02fa911344aaa6d390dbf9c9dfd3aa4e',
};

function constantTimeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function readLocalStaticAdminCred(): { salt: string; passwordHash: string } | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(STATIC_ADMIN_CRED_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { salt?: unknown; passwordHash?: unknown } | null;
    if (
      parsed &&
      typeof parsed.salt === 'string' &&
      /^[a-f0-9]{16,64}$/.test(parsed.salt) &&
      typeof parsed.passwordHash === 'string' &&
      /^[a-f0-9]{64}$/.test(parsed.passwordHash)
    ) {
      return { salt: parsed.salt, passwordHash: parsed.passwordHash };
    }
  } catch {
    // ignore storage read error
  }
  return null;
}

function writeLocalStaticAdminCred(salt: string, passwordHash: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      STATIC_ADMIN_CRED_STORAGE_KEY,
      JSON.stringify({ salt, passwordHash })
    );
  } catch {
    // ignore storage quota errors
  }
}

export async function verifyStaticHostAdminPassword(
  candidate: string
): Promise<boolean> {
  const clean = candidate.replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '').trim();
  if (!clean || clean.length > 128) return false;

  // 1. If store owner is already signed into Firebase Auth, check cloud Firestore hash first
  try {
    const current = auth.currentUser;
    if (await verifyUserIsCloudAdmin(current)) {
      const snap = await getDoc(doc(db, 'admin_credentials', 'primary'));
      if (snap.exists()) {
        const data = snap.data() as Record<string, unknown>;
        if (
          typeof data.salt === 'string' &&
          typeof data.passwordHash === 'string' &&
          data.hashAlgorithm === 'pbkdf2-sha256-120k'
        ) {
          const derived = await deriveAdminPasswordPbkdf2Hash(clean, data.salt);
          return constantTimeHexEqual(derived, data.passwordHash);
        }
      }
    }
  } catch {
    // fall through to local hashed credential or default digest
  }

  // 2. Check locally stored salted PBKDF2 hash (never plaintext) if user changed password on static host
  const localCred = readLocalStaticAdminCred();
  if (localCred) {
    const derived = await deriveAdminPasswordPbkdf2Hash(clean, localCred.salt);
    return constantTimeHexEqual(derived, localCred.passwordHash);
  }

  // 3. Default DreamMart@2026 salted PBKDF2-SHA256 digest
  const derivedDefault = await deriveAdminPasswordPbkdf2Hash(
    clean,
    DEFAULT_STATIC_PBKDF2_CRED.salt
  );
  return constantTimeHexEqual(derivedDefault, DEFAULT_STATIC_PBKDF2_CRED.passwordHash);
}

export async function updateStaticHostPasswordWithCurrent(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const cleanCurrent = currentPassword
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
    .trim();
  const cleanNew = newPassword.replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '').trim();

  if (cleanNew.length < 6 || cleanNew.length > 128) {
    throw new Error('New password must be between 6 and 128 characters.');
  }
  const ok = await verifyStaticHostAdminPassword(cleanCurrent);
  if (!ok) {
    throw new Error('Current password is incorrect.');
  }

  const salt = generateHexSalt(16);
  const passwordHash = await deriveAdminPasswordPbkdf2Hash(cleanNew, salt);
  writeLocalStaticAdminCred(salt, passwordHash);

  // If owner is signed into Firebase Auth, also persist directly to Firestore
  try {
    const current = auth.currentUser;
    if (current && (await verifyUserIsCloudAdmin(current))) {
      await setDoc(doc(db, 'admin_credentials', 'primary'), {
        passwordHash,
        salt,
        hashAlgorithm: 'pbkdf2-sha256-120k',
        updatedByUid: current.uid,
        updatedByEmail: current.email || ADMIN_EMAIL,
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // local PBKDF2 credential already updated
  }
}

export async function fetchCloudAdminCredentialMeta(): Promise<AdminCredentialMeta | null> {
  const current = auth.currentUser;
  const isAdmin = await verifyUserIsCloudAdmin(current);
  if (!isAdmin) return null;

  const path = 'admin_credentials/primary';
  try {
    const snap = await getDoc(doc(db, 'admin_credentials', 'primary'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      hashAlgorithm:
        typeof data.hashAlgorithm === 'string'
          ? data.hashAlgorithm
          : 'pbkdf2-sha256-120k',
      updatedByEmail:
        typeof data.updatedByEmail === 'string' ? data.updatedByEmail : ADMIN_EMAIL,
      updatedAt: toIsoTime(data.updatedAt),
    };
  } catch (error) {
    if (isQuotaExceededError(error)) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudAdminPasswordCredential(
  newPassword: string,
  options?: { currentPassword?: string; adminToken?: string }
): Promise<{
  meta: AdminCredentialMeta;
  serverSynced: boolean;
  newToken?: string;
}> {
  const cleanNew = newPassword.replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '').trim();
  if (cleanNew.length < 6 || cleanNew.length > 128) {
    throw new Error('New password must be between 6 and 128 characters.');
  }

  const cleanCurrent = (options?.currentPassword || '')
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
    .trim();

  if (cleanCurrent) {
    let verifiedViaApi = false;
    try {
      const verifyRes = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: cleanCurrent }),
      });
      const contentType = verifyRes.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        verifiedViaApi = true;
        if (!verifyRes.ok) {
          const errData = (await verifyRes.json().catch(() => ({}))) as { error?: string };
          throw new Error(errData.error || 'Current password is incorrect.');
        }
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('Current password')) {
        throw err;
      }
    }
    if (!verifiedViaApi) {
      const staticOk = await verifyStaticHostAdminPassword(cleanCurrent);
      if (!staticOk) {
        throw new Error('Current password is incorrect.');
      }
    }
  }

  const verifiedUser = await connectCloudAdminWithGoogle();
  const salt = generateHexSalt(16);
  const passwordHash = await deriveAdminPasswordPbkdf2Hash(cleanNew, salt);

  const path = 'admin_credentials/primary';
  try {
    await setDoc(doc(db, 'admin_credentials', 'primary'), {
      passwordHash,
      salt,
      hashAlgorithm: 'pbkdf2-sha256-120k',
      updatedByUid: verifiedUser.uid,
      updatedByEmail: verifiedUser.email || ADMIN_EMAIL,
      updatedAt: serverTimestamp(),
    });
    writeLocalStaticAdminCred(salt, passwordHash);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  let serverSynced = false;
  let newToken: string | undefined;

  try {
    const idToken = await verifiedUser.getIdToken(true);
    const syncRes = await fetch('/api/admin/reset-password-google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken, newPassword: cleanNew }),
    });
    const contentType = syncRes.headers.get('content-type') || '';
    if (syncRes.ok && contentType.includes('application/json')) {
      const data = (await syncRes.json().catch(() => ({}))) as { token?: string };
      if (data.token) {
        serverSynced = true;
        newToken = data.token;
      }
    } else if (options?.adminToken && cleanCurrent) {
      const fallbackRes = await fetch('/api/admin/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${options.adminToken}`,
        },
        body: JSON.stringify({
          currentPassword: cleanCurrent,
          newPassword: cleanNew,
        }),
      });
      if (fallbackRes.ok) {
        const data = (await fallbackRes.json().catch(() => ({}))) as { token?: string };
        if (data.token) {
          serverSynced = true;
          newToken = data.token;
        }
      }
    }
  } catch {
    // Firestore update succeeded even if local server sync endpoint is unreachable
  }

  return {
    meta: {
      hashAlgorithm: 'pbkdf2-sha256-120k',
      updatedByEmail: verifiedUser.email || ADMIN_EMAIL,
      updatedAt: new Date().toISOString(),
    },
    serverSynced,
    newToken,
  };
}


