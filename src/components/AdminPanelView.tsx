import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  ImagePlus,
  KeyRound,
  Lock,
  LogOut,
  Package,
  PackagePlus,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { auth } from '../firebase';
import {
  AdminCredentialMeta,
  CatalogMutationPatch,
  connectCloudAdminWithGoogle,
  createCloudProduct,
  deleteCloudProduct,
  disconnectCloudAdmin,
  fetchCloudAdminCredentialMeta,
  isQuotaExceededError,
  isSafeImageReference,
  parseFirestoreErrorMessage,
  saveCloudAdminPasswordCredential,
  saveCloudStoreSettings,
  updateCloudProduct,
  uploadPermanentProductImageWithMeta,
  verifyUserIsCloudAdmin,
} from '../services/firestoreCatalog';
import {
  ADMIN_EMAIL,
  BLUEPRINT_LIMITS,
  CATEGORY_LABELS,
  CATEGORY_SUBCATEGORIES,
  DEFAULT_DELIVERY_CHARGES,
  DEFAULT_RETURN_POLICY_RULES,
  DEFAULT_STORE_LOGO_URL,
  DEFAULT_WHATSAPP_NUMBER,
  FIXED_CATEGORIES,
  getEffectivePrice,
  Product,
  PRODUCT_BADGE_OPTIONS,
  ProductCategory,
  RETURN_POLICY_STATEMENT_BN,
  StoreSettings,
} from '../types/ecommerce';
import { formatPrice, normalizeBdMobile } from '../utils/formatters';
import { ProductVisual } from './ProductVisual';

interface AdminPanelViewProps {
  adminToken: string;
  products: Product[];
  storeSettings: StoreSettings | null;
  cloudHasData?: boolean;
  catalogQuotaExceeded?: boolean;
  onCatalogMutated: (patch?: CatalogMutationPatch) => Promise<void>;
  onQuotaExceeded?: () => void;
  onTokenUpdated?: (nextToken: string) => void;
  onSignOut: () => void;
  onSessionExpired: () => void;
  onGoStorefront: () => void;
}

type AdminSection = 'overview' | 'products' | 'seo' | 'settings';

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  adminToken,
  products,
  storeSettings,
  cloudHasData = false,
  catalogQuotaExceeded = false,
  onCatalogMutated,
  onQuotaExceeded,
  onTokenUpdated,
  onSignOut,
  onGoStorefront,
}) => {
  const [cloudUser, setCloudUser] = useState<User | null>(() => auth.currentUser);
  const [cloudAuthorized, setCloudAuthorized] = useState(false);
  const [cloudConnecting, setCloudConnecting] = useState(false);
  const [cloudAuthMsg, setCloudAuthMsg] = useState<string | null>(null);
  const [section, setSection] = useState<AdminSection>('products');
  const [searchInv, setSearchInv] = useState('');
  const deferredSearchInv = useDeferredValue(searchInv);
  const [categoryFilter, setCategoryFilter] = useState<ProductCategory | 'all'>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(30);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // Add / Edit Product Modal State
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [pName, setPName] = useState('');
  const [pSku, setPSku] = useState('');
  const [pCategory, setPCategory] = useState<ProductCategory>('gents-winter');
  const [pSubcategory, setPSubcategory] = useState('');
  const [pBadge, setPBadge] = useState('');
  const [pPrice, setPPrice] = useState('1500');
  const [pDiscountPrice, setPDiscountPrice] = useState('');
  const [pStock, setPStock] = useState('10');
  const [pDesc, setPDesc] = useState('');
  const [pSizes, setPSizes] = useState('Standard');
  const [pColors, setPColors] = useState('Default');
  const [pImages, setPImages] = useState<string[]>([]);
  const [manualImageUrl, setManualImageUrl] = useState('');
  const [pSvgKey, setPSvgKey] = useState('textile');
  const [pFeatured, setPFeatured] = useState(false);
  const [pActive, setPActive] = useState(true);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Store Settings State
  const [sStoreName, setSStoreName] = useState('DreamMart');
  const [sStoreLogoUrl, setSStoreLogoUrl] = useState('');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [sContactPhone, setSContactPhone] = useState('');
  const [sWhatsapp, setSWhatsapp] = useState(DEFAULT_WHATSAPP_NUMBER);
  const [sAddress, setSAddress] = useState('');
  const [sInsideDhaka, setSInsideDhaka] = useState(
    String(DEFAULT_DELIVERY_CHARGES.inside_dhaka)
  );
  const [sSubDhaka, setSSubDhaka] = useState(
    String(DEFAULT_DELIVERY_CHARGES.sub_dhaka)
  );
  const [sOutsideDhaka, setSOutsideDhaka] = useState(
    String(DEFAULT_DELIVERY_CHARGES.outside_dhaka)
  );
  const [sContactInfo, setSContactInfo] = useState('');
  const [sFacebook, setSFacebook] = useState('');
  const [sInstagram, setSInstagram] = useState('');
  const [sYoutube, setSYoutube] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // SEO & OpenGraph State
  const [sSeoTitle, setSSeoTitle] = useState('');
  const [sSeoDescription, setSSeoDescription] = useState('');
  const [sOgImageUrl, setSOgImageUrl] = useState('');
  const [uploadingOgImage, setUploadingOgImage] = useState(false);
  const [savingSeo, setSavingSeo] = useState(false);
  const [seoMsg, setSeoMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Admin Password Change Modal State
  const [changePassModalOpen, setChangePassModalOpen] = useState(false);
  const [adminCredMeta, setAdminCredMeta] = useState<AdminCredentialMeta | null>(null);
  const [currPassInput, setCurrPassInput] = useState('');
  const [nextPassInput, setNextPassInput] = useState('');
  const [confirmPassInput, setConfirmPassInput] = useState('');
  const [showPassFields, setShowPassFields] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (storeSettings) {
      setSStoreName(storeSettings.storeName || 'DreamMart');
      setSStoreLogoUrl(storeSettings.storeLogoUrl || '');
      setSContactPhone(storeSettings.storeContactNumber || '');
      setSWhatsapp(storeSettings.whatsappNumber || DEFAULT_WHATSAPP_NUMBER);
      setSAddress(storeSettings.storeAddress || '');
      setSInsideDhaka(
        String(storeSettings.insideDhakaCharge ?? DEFAULT_DELIVERY_CHARGES.inside_dhaka)
      );
      setSSubDhaka(
        String(storeSettings.subDhakaCharge ?? DEFAULT_DELIVERY_CHARGES.sub_dhaka)
      );
      setSOutsideDhaka(
        String(storeSettings.outsideDhakaCharge ?? DEFAULT_DELIVERY_CHARGES.outside_dhaka)
      );
      setSContactInfo(storeSettings.orderContactInfo || '');
      setSFacebook(storeSettings.facebookUrl || '');
      setSInstagram(storeSettings.instagramUrl || '');
      setSYoutube(storeSettings.youtubeUrl || '');
      setSSeoTitle(storeSettings.seoTitle || '');
      setSSeoDescription(storeSettings.seoDescription || '');
      setSOgImageUrl(storeSettings.ogImageUrl || '');
    }
  }, [storeSettings]);

  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!active) return;
      setCloudUser(u);
      const ok = await verifyUserIsCloudAdmin(u);
      if (active) {
        setCloudAuthorized(ok);
        if (ok) {
          setCloudAuthMsg(null);
        } else {
          setAdminCredMeta(null);
        }
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const handleConnectCloud = async () => {
    setCloudConnecting(true);
    setCloudAuthMsg(null);
    try {
      await connectCloudAdminWithGoogle();
      setCloudAuthorized(true);
      setActionMsg('Cloud storage connected. Every change saves permanently to Firestore.');
      await onCatalogMutated({ type: 'refresh_remote', force: !cloudHasData });
    } catch (err) {
      if (isQuotaExceededError(err)) {
        onQuotaExceeded?.();
      }
      setCloudAuthMsg(
        parseFirestoreErrorMessage(
          err,
          `Could not connect Google account. Sign in with ${ADMIN_EMAIL} to save permanently.`
        )
      );
    } finally {
      setCloudConnecting(false);
    }
  };

  const metrics = useMemo(() => {
    const activeProducts = products.filter((p) => p.active).length;
    const lowStockProducts = products.filter((p) => p.stock <= 5).length;
    const categoriesCovered = new Set(products.map((p) => p.category)).size;
    return {
      totalProducts: products.length,
      activeProducts,
      lowStockProducts,
      categoriesCovered,
    };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = deferredSearchInv.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.badge && p.badge.toLowerCase().includes(q)) ||
        (p.subcategory && p.subcategory.toLowerCase().includes(q)) ||
        CATEGORY_LABELS[p.category].toLowerCase().includes(q)
      );
    });
  }, [products, deferredSearchInv, categoryFilter]);

  useEffect(() => {
    setPage(1);
  }, [deferredSearchInv, categoryFilter, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedProducts = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredProducts.slice(start, start + pageSize);
  }, [filteredProducts, safePage, pageSize]);

  const openCreateModal = () => {
    setConfirmDeleteId(null);
    setEditingProduct(null);
    setPName('');
    setPSku(`DRM-${Math.floor(1000 + Math.random() * 9000)}`);
    setPCategory('gents-winter');
    setPSubcategory(CATEGORY_SUBCATEGORIES['gents-winter'][0] || '');
    setPBadge('');
    setPPrice('2200');
    setPDiscountPrice('');
    setPStock('15');
    setPDesc('');
    setPSizes('M, L, XL');
    setPColors('Black, Deep Teal');
    setPImages([]);
    setManualImageUrl('');
    setPSvgKey('textile');
    setPFeatured(false);
    setPActive(true);
    setUploadNotice(null);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (prod: Product) => {
    setConfirmDeleteId(null);
    setEditingProduct(prod);
    setPName(prod.name);
    setPSku(prod.sku);
    setPCategory(prod.category);
    setPSubcategory(prod.subcategory || '');
    setPBadge(prod.badge || '');
    setPPrice(String(prod.price));
    setPDiscountPrice(
      typeof prod.discountPrice === 'number' && prod.discountPrice > 0
        ? String(prod.discountPrice)
        : ''
    );
    setPStock(String(prod.stock));
    setPDesc(prod.description);
    setPSizes((prod.sizes || ['Standard']).join(', '));
    setPColors((prod.colors || prod.variants || ['Default']).join(', '));
    const existingImgs = Array.isArray(prod.images)
      ? [...prod.images]
      : prod.imageUrl
      ? [prod.imageUrl]
      : [];
    if (prod.imageUrl && !existingImgs.includes(prod.imageUrl)) {
      existingImgs.unshift(prod.imageUrl);
    }
    setPImages(existingImgs);
    setManualImageUrl('');
    setPSvgKey(prod.svgKey || 'textile');
    setPFeatured(Boolean(prod.featured));
    setPActive(prod.active);
    setUploadNotice(null);
    setFormError(null);
    setModalOpen(true);
  };

  const withImageTimeout = <T,>(
    promise: Promise<T>,
    timeoutMs: number,
    timeoutMessage: string
  ): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(timeoutMessage)), timeoutMs);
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

  const handleMultiImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const remainingSlots = BLUEPRINT_LIMITS.PRODUCT_IMAGES_MAX - pImages.length;
    if (remainingSlots <= 0) {
      setFormError(`Maximum ${BLUEPRINT_LIMITS.PRODUCT_IMAGES_MAX} images allowed per product.`);
      e.target.value = '';
      return;
    }

    const selected = files.slice(0, remainingSlots);
    setUploadingImages(true);
    setFormError(null);
    setUploadNotice(
      `Optimizing & uploading ${selected.length} image${selected.length > 1 ? 's' : ''} (~50–100 KB target)...`
    );

    try {
      const uploadedUrls: string[] = [];
      const sizesKb: number[] = [];

      for (let i = 0; i < selected.length; i += 1) {
        const file = selected[i];
        setUploadNotice(
          `Optimizing & uploading image ${i + 1} of ${selected.length} (${file.name})...`
        );
        const result = await withImageTimeout(
          uploadPermanentProductImageWithMeta(file, 'products'),
          15000,
          `Upload timed out for "${file.name}". Please try another JPG, PNG, or WEBP photo.`
        );
        uploadedUrls.push(result.url);
        sizesKb.push(result.kbSize);
      }

      const mergedImages = [...pImages, ...uploadedUrls].slice(
        0,
        BLUEPRINT_LIMITS.PRODUCT_IMAGES_MAX
      );
      setPImages(mergedImages);

      const avgKb = Math.max(
        1,
        Math.round(sizesKb.reduce((sum, n) => sum + n, 0) / Math.max(1, sizesKb.length))
      );

      // Immediately auto-save existing product edits to Firestore without extra manual clicks
      if (editingProduct && cloudAuthorized) {
        const cleanName = pName.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX);
        const cleanSku = pSku.trim().slice(0, BLUEPRINT_LIMITS.SKU_MAX);
        const cleanDesc = pDesc
          .replace(/\r\n/g, '\n')
          .slice(0, BLUEPRINT_LIMITS.DESCRIPTION_MAX);
        const cleanSubcategory = pSubcategory
          .trim()
          .slice(0, BLUEPRINT_LIMITS.SUBCATEGORY_MAX);
        const cleanBadge = pBadge.trim().slice(0, BLUEPRINT_LIMITS.BADGE_MAX);
        const parsedPrice = Number(pPrice);
        const parsedDiscount = pDiscountPrice.trim() ? Number(pDiscountPrice) : undefined;
        const parsedStock = parseInt(pStock, 10);

        const canAutoSave =
          cleanName.length >= 2 &&
          BLUEPRINT_LIMITS.SKU_PATTERN.test(cleanSku) &&
          cleanDesc.trim().length >= 5 &&
          Number.isFinite(parsedPrice) &&
          parsedPrice >= 0 &&
          (parsedDiscount === undefined ||
            (Number.isFinite(parsedDiscount) &&
              parsedDiscount >= 0 &&
              parsedDiscount < parsedPrice)) &&
          Number.isInteger(parsedStock) &&
          parsedStock >= 0;

        if (canAutoSave) {
          const sizesArr = pSizes
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, BLUEPRINT_LIMITS.VARIANTS_MAX);
          const colorsArr = pColors
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, BLUEPRINT_LIMITS.VARIANTS_MAX);

          try {
            const updatedProduct = await updateCloudProduct(
              editingProduct.id,
              {
                name: cleanName,
                nameEn: cleanName,
                sku: cleanSku,
                category: pCategory,
                subcategory: cleanSubcategory,
                badge: cleanBadge,
                price: parsedPrice,
                discountPrice: parsedDiscount,
                stock: parsedStock,
                description: cleanDesc,
                images: mergedImages,
                imageUrl: mergedImages[0] || '',
                svgKey: pSvgKey,
                sizes: sizesArr.length > 0 ? sizesArr : ['Standard'],
                colors: colorsArr.length > 0 ? colorsArr : ['Default'],
                featured: pFeatured,
                active: pActive,
              },
              editingProduct.createdAt
            );
            setEditingProduct(updatedProduct);
            await onCatalogMutated({ type: 'upsert_product', product: updatedProduct });
            setUploadNotice(
              `${uploadedUrls.length} image(s) optimized (~${avgKb} KB avg) & auto-saved permanently to Firestore.`
            );
            setActionMsg(`"${cleanName}" images auto-saved permanently to cloud.`);
            return;
          } catch (saveErr) {
            if (isQuotaExceededError(saveErr)) {
              onQuotaExceeded?.();
            }
            setFormError(
              parseFirestoreErrorMessage(
                saveErr,
                'Image compressed & attached, but auto-save failed. Click Update Product to retry.'
              )
            );
            setUploadNotice(
              `${uploadedUrls.length} image(s) optimized (~${avgKb} KB avg) & attached.`
            );
            return;
          }
        }
      }

      setUploadNotice(
        editingProduct && !cloudAuthorized
          ? `${uploadedUrls.length} image(s) optimized (~${avgKb} KB avg) & uploaded. Connect Google Cloud Sync above to save permanently.`
          : `${uploadedUrls.length} image(s) optimized (~${avgKb} KB avg) & uploaded automatically.`
      );
    } catch (err) {
      setUploadNotice(null);
      setFormError(
        err instanceof Error
          ? err.message
          : 'Failed to optimize or upload image. Please try another JPG, PNG, or WEBP file.'
      );
    } finally {
      setUploadingImages(false);
      e.target.value = '';
    }
  };

  const handleAddManualImageUrl = () => {
    const trimmed = manualImageUrl.trim();
    if (!trimmed) return;
    if (pImages.length >= BLUEPRINT_LIMITS.PRODUCT_IMAGES_MAX) {
      setFormError(`Maximum ${BLUEPRINT_LIMITS.PRODUCT_IMAGES_MAX} images allowed.`);
      return;
    }
    if (!isSafeImageReference(trimmed) || trimmed.startsWith('/uploads/')) {
      setFormError('Please enter a valid HTTP/HTTPS image URL.');
      return;
    }
    setPImages((prev) => [...prev, trimmed.slice(0, BLUEPRINT_LIMITS.IMAGE_URL_MAX)]);
    setManualImageUrl('');
    setFormError(null);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanName = pName.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX);
    const cleanSku = pSku.trim().slice(0, BLUEPRINT_LIMITS.SKU_MAX);
    const cleanDesc = pDesc
      .replace(/\r\n/g, '\n')
      .slice(0, BLUEPRINT_LIMITS.DESCRIPTION_MAX);
    const cleanSubcategory = pSubcategory
      .trim()
      .slice(0, BLUEPRINT_LIMITS.SUBCATEGORY_MAX);
    const cleanBadge = pBadge.trim().slice(0, BLUEPRINT_LIMITS.BADGE_MAX);
    const parsedPrice = Number(pPrice);
    const parsedDiscount = pDiscountPrice.trim() ? Number(pDiscountPrice) : undefined;
    const parsedStock = parseInt(pStock, 10);

    if (cleanName.length < 2) {
      setFormError('Product title must be at least 2 characters.');
      return;
    }
    if (!BLUEPRINT_LIMITS.SKU_PATTERN.test(cleanSku)) {
      setFormError('SKU can only contain letters, numbers, hyphens, and underscores.');
      return;
    }
    if (cleanDesc.trim().length < 5) {
      setFormError('Description must be at least 5 characters.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setFormError('Enter a valid price.');
      return;
    }
    if (
      parsedDiscount !== undefined &&
      (!Number.isFinite(parsedDiscount) ||
        parsedDiscount < 0 ||
        parsedDiscount >= parsedPrice)
    ) {
      setFormError('Discount price must be lower than the regular price and at least 0.');
      return;
    }
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      setFormError('Stock quantity must be a whole number (0 or higher).');
      return;
    }

    const sizesArr = pSizes
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, BLUEPRINT_LIMITS.VARIANTS_MAX);
    const colorsArr = pColors
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, BLUEPRINT_LIMITS.VARIANTS_MAX);

    setSavingProduct(true);
    try {
      const cleanImages = pImages.slice(0, BLUEPRINT_LIMITS.PRODUCT_IMAGES_MAX);
      const bodyPayload = {
        name: cleanName,
        nameEn: cleanName,
        sku: cleanSku,
        category: pCategory,
        subcategory: cleanSubcategory,
        badge: cleanBadge,
        price: parsedPrice,
        discountPrice: parsedDiscount,
        stock: parsedStock,
        description: cleanDesc,
        images: cleanImages,
        imageUrl: cleanImages[0] || '',
        svgKey: pSvgKey,
        sizes: sizesArr.length > 0 ? sizesArr : ['Standard'],
        colors: colorsArr.length > 0 ? colorsArr : ['Default'],
        featured: pFeatured,
        active: pActive,
      };

      let savedProduct: Product;
      if (editingProduct) {
        savedProduct = await updateCloudProduct(
          editingProduct.id,
          bodyPayload,
          editingProduct.createdAt
        );
        setActionMsg(`"${cleanName}" updated and saved permanently to cloud.`);
      } else {
        savedProduct = await createCloudProduct(bodyPayload);
        setActionMsg(`"${cleanName}" added and saved permanently to cloud.`);
      }
      await onCatalogMutated({ type: 'upsert_product', product: savedProduct });
      setModalOpen(false);
    } catch (err) {
      if (isQuotaExceededError(err)) {
        onQuotaExceeded?.();
      }
      setFormError(
        parseFirestoreErrorMessage(err, 'Failed to save product. Please try again.')
      );
    } finally {
      setSavingProduct(false);
    }
  };

  const handleQuickStockAdjust = async (prod: Product, delta: number) => {
    const nextStock = Math.max(0, prod.stock + delta);
    if (nextStock === prod.stock) return;
    try {
      const updated = await updateCloudProduct(
        prod.id,
        { ...prod, stock: nextStock },
        prod.createdAt
      );
      await onCatalogMutated({ type: 'upsert_product', product: updated });
    } catch (err) {
      if (isQuotaExceededError(err)) {
        onQuotaExceeded?.();
      }
      setActionMsg(parseFirestoreErrorMessage(err, 'Failed to update stock.'));
    }
  };

  const handleToggleProductActive = async (prod: Product) => {
    try {
      const updated = await updateCloudProduct(
        prod.id,
        { ...prod, active: !prod.active },
        prod.createdAt
      );
      await onCatalogMutated({ type: 'upsert_product', product: updated });
    } catch (err) {
      if (isQuotaExceededError(err)) {
        onQuotaExceeded?.();
      }
      setActionMsg(parseFirestoreErrorMessage(err, 'Failed to update product status.'));
    }
  };

  const handleDeleteProduct = async (prod: Product) => {
    try {
      await deleteCloudProduct(prod.id);
      setConfirmDeleteId(null);
      setActionMsg(`"${prod.name}" permanently deleted from the live storefront catalog.`);
      await onCatalogMutated({ type: 'delete_product', productId: prod.id });
    } catch (err) {
      if (isQuotaExceededError(err)) {
        onQuotaExceeded?.();
      }
      setActionMsg(parseFirestoreErrorMessage(err, 'Failed to delete product.'));
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    setSettingsMsg({
      type: 'success',
      text: `Optimizing logo "${file.name}" (~50–100 KB target)...`,
    });
    try {
      const result = await withImageTimeout(
        uploadPermanentProductImageWithMeta(file, 'branding'),
        15000,
        `Logo upload timed out for "${file.name}". Please choose a valid JPG, PNG, or WEBP image.`
      );
      setSStoreLogoUrl(result.url);

      const normalizedWa = normalizeBdMobile(sWhatsapp);
      const insideFee = Number(sInsideDhaka);
      const subDhakaFee = Number(sSubDhaka);
      const outsideFee = Number(sOutsideDhaka);
      const canAutoSaveSettings =
        cloudAuthorized &&
        Boolean(normalizedWa) &&
        Number.isFinite(insideFee) &&
        insideFee >= 0 &&
        insideFee <= 50000 &&
        Number.isFinite(subDhakaFee) &&
        subDhakaFee >= 0 &&
        subDhakaFee <= 50000 &&
        Number.isFinite(outsideFee) &&
        outsideFee >= 0 &&
        outsideFee <= 50000;

      if (canAutoSaveSettings && normalizedWa) {
        const savedSettings = await saveCloudStoreSettings({
          storeName: (sStoreName.trim() || 'DreamMart').slice(0, 100),
          storeLogoUrl: result.url,
          storeContactNumber: sContactPhone.trim(),
          storeAddress: sAddress.trim(),
          facebookUrl: sFacebook.trim(),
          instagramUrl: sInstagram.trim(),
          youtubeUrl: sYoutube.trim(),
          whatsappNumber: normalizedWa,
          insideDhakaCharge: insideFee,
          subDhakaCharge: subDhakaFee,
          outsideDhakaCharge: outsideFee,
          returnPolicyRule1: DEFAULT_RETURN_POLICY_RULES.rule1,
          returnPolicyRule2: DEFAULT_RETURN_POLICY_RULES.rule2,
          returnPolicyRule3: DEFAULT_RETURN_POLICY_RULES.rule3,
          orderContactInfo: sContactInfo.trim(),
          seoTitle: sSeoTitle.trim(),
          seoDescription: sSeoDescription.trim(),
          ogImageUrl: sOgImageUrl.trim(),
        });
        await onCatalogMutated({ type: 'update_settings', settings: savedSettings });
        setSettingsMsg({
          type: 'success',
          text: `Logo optimized (${result.kbSize} KB) & auto-saved permanently to Firestore.`,
        });
      } else {
        setSettingsMsg({
          type: 'success',
          text: `Logo optimized (${result.kbSize} KB) & uploaded. Click Save All Settings to publish permanently.`,
        });
      }
    } catch (err) {
      if (isQuotaExceededError(err)) {
        onQuotaExceeded?.();
      }
      setSettingsMsg({
        type: 'error',
        text: isQuotaExceededError(err)
          ? parseFirestoreErrorMessage(err)
          : err instanceof Error
          ? err.message
          : 'Logo upload failed. You can paste an HTTPS logo URL instead.',
      });
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsMsg(null);

    const normalizedWa = normalizeBdMobile(sWhatsapp);
    if (!normalizedWa) {
      setSettingsMsg({
        type: 'error',
        text: 'Enter a valid 11-digit Bangladesh WhatsApp Business number (e.g. 017XXXXXXXX).',
      });
      return;
    }

    const insideFee = Number(sInsideDhaka);
    const subDhakaFee = Number(sSubDhaka);
    const outsideFee = Number(sOutsideDhaka);

    if (!Number.isFinite(insideFee) || insideFee < 0 || insideFee > 50000) {
      setSettingsMsg({
        type: 'error',
        text: 'Inside Dhaka City delivery charge must be between 0 and 50,000 BDT.',
      });
      return;
    }
    if (!Number.isFinite(subDhakaFee) || subDhakaFee < 0 || subDhakaFee > 50000) {
      setSettingsMsg({
        type: 'error',
        text: 'Sub Dhaka delivery charge must be between 0 and 50,000 BDT.',
      });
      return;
    }
    if (!Number.isFinite(outsideFee) || outsideFee < 0 || outsideFee > 50000) {
      setSettingsMsg({
        type: 'error',
        text: 'Outside Dhaka City delivery charge must be between 0 and 50,000 BDT.',
      });
      return;
    }

    setSavingSettings(true);
    try {
      const savedSettings = await saveCloudStoreSettings({
        storeName: (sStoreName.trim() || 'DreamMart').slice(0, 100),
        storeLogoUrl: sStoreLogoUrl.trim(),
        storeContactNumber: sContactPhone.trim(),
        storeAddress: sAddress.trim(),
        facebookUrl: sFacebook.trim(),
        instagramUrl: sInstagram.trim(),
        youtubeUrl: sYoutube.trim(),
        whatsappNumber: normalizedWa,
        insideDhakaCharge: insideFee,
        subDhakaCharge: subDhakaFee,
        outsideDhakaCharge: outsideFee,
        returnPolicyRule1: DEFAULT_RETURN_POLICY_RULES.rule1,
        returnPolicyRule2: DEFAULT_RETURN_POLICY_RULES.rule2,
        returnPolicyRule3: DEFAULT_RETURN_POLICY_RULES.rule3,
        orderContactInfo: sContactInfo.trim(),
        seoTitle: sSeoTitle.trim(),
        seoDescription: sSeoDescription.trim(),
        ogImageUrl: sOgImageUrl.trim(),
      });
      await onCatalogMutated({ type: 'update_settings', settings: savedSettings });
      setSettingsMsg({
        type: 'success',
        text: 'Store settings, 3-zone delivery rates, and WhatsApp number saved permanently.',
      });
    } catch (err) {
      if (isQuotaExceededError(err)) {
        onQuotaExceeded?.();
      }
      setSettingsMsg({
        type: 'error',
        text: parseFirestoreErrorMessage(err, 'Failed to save settings permanently.'),
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleOgImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingOgImage(true);
    setSeoMsg({
      type: 'success',
      text: `Optimizing OpenGraph image "${file.name}" (~50–100 KB target)...`,
    });
    try {
      const result = await withImageTimeout(
        uploadPermanentProductImageWithMeta(file, 'branding'),
        15000,
        `Image upload timed out for "${file.name}". Please choose a valid JPG, PNG, or WEBP image.`
      );
      setSOgImageUrl(result.url);
      setSeoMsg({
        type: 'success',
        text: `OpenGraph image optimized (${result.kbSize} KB). Click Save SEO & OpenGraph to publish.`,
      });
    } catch (err) {
      setSeoMsg({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'OpenGraph image upload failed. You can paste an HTTPS image URL instead.',
      });
    } finally {
      setUploadingOgImage(false);
      e.target.value = '';
    }
  };

  const handleSaveSeoSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSeoMsg(null);

    const normalizedWa =
      normalizeBdMobile(sWhatsapp) ||
      normalizeBdMobile(storeSettings?.whatsappNumber || DEFAULT_WHATSAPP_NUMBER) ||
      '01336729379';
    const cleanOgUrl = sOgImageUrl.trim();
    if (cleanOgUrl && !isSafeImageReference(cleanOgUrl)) {
      setSeoMsg({
        type: 'error',
        text: 'Please provide a valid HTTPS image URL or upload an image file for OpenGraph.',
      });
      return;
    }

    const insideFee = Number(sInsideDhaka);
    const subDhakaFee = Number(sSubDhaka);
    const outsideFee = Number(sOutsideDhaka);

    setSavingSeo(true);
    try {
      const savedSettings = await saveCloudStoreSettings({
        storeName: (sStoreName.trim() || storeSettings?.storeName || 'DreamMart').slice(0, 100),
        storeLogoUrl: sStoreLogoUrl.trim(),
        storeContactNumber: sContactPhone.trim(),
        storeAddress: sAddress.trim(),
        facebookUrl: sFacebook.trim(),
        instagramUrl: sInstagram.trim(),
        youtubeUrl: sYoutube.trim(),
        whatsappNumber: normalizedWa,
        insideDhakaCharge:
          Number.isFinite(insideFee) && insideFee >= 0 && insideFee <= 50000
            ? insideFee
            : DEFAULT_DELIVERY_CHARGES.inside_dhaka,
        subDhakaCharge:
          Number.isFinite(subDhakaFee) && subDhakaFee >= 0 && subDhakaFee <= 50000
            ? subDhakaFee
            : DEFAULT_DELIVERY_CHARGES.sub_dhaka,
        outsideDhakaCharge:
          Number.isFinite(outsideFee) && outsideFee >= 0 && outsideFee <= 50000
            ? outsideFee
            : DEFAULT_DELIVERY_CHARGES.outside_dhaka,
        returnPolicyRule1: DEFAULT_RETURN_POLICY_RULES.rule1,
        returnPolicyRule2: DEFAULT_RETURN_POLICY_RULES.rule2,
        returnPolicyRule3: DEFAULT_RETURN_POLICY_RULES.rule3,
        orderContactInfo: sContactInfo.trim(),
        seoTitle: sSeoTitle.trim().slice(0, BLUEPRINT_LIMITS.SEO_TITLE_MAX),
        seoDescription: sSeoDescription.trim().slice(0, BLUEPRINT_LIMITS.SEO_DESCRIPTION_MAX),
        ogImageUrl: cleanOgUrl.slice(0, BLUEPRINT_LIMITS.IMAGE_URL_MAX),
      });
      await onCatalogMutated({ type: 'update_settings', settings: savedSettings });
      setSeoMsg({
        type: 'success',
        text: 'SEO meta title, description, and OpenGraph image saved & synced live.',
      });
    } catch (err) {
      if (isQuotaExceededError(err)) {
        onQuotaExceeded?.();
      }
      setSeoMsg({
        type: 'error',
        text: parseFirestoreErrorMessage(
          err,
          'Failed to save SEO & OpenGraph settings permanently.'
        ),
      });
    } finally {
      setSavingSeo(false);
    }
  };

  const openChangePasswordModal = () => {
    setPasswordMsg(null);
    setCurrPassInput('');
    setNextPassInput('');
    setConfirmPassInput('');
    setShowPassFields(false);
    setChangePassModalOpen(true);
    if (cloudAuthorized) {
      void fetchCloudAdminCredentialMeta()
        .then((meta) => setAdminCredMeta(meta))
        .catch(() => undefined);
    }
  };

  const handleUpdateAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);

    const cleanCurrent = currPassInput
      .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
      .trim();
    const cleanNew = nextPassInput
      .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
      .trim();
    const cleanConfirm = confirmPassInput
      .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
      .trim();

    if (cleanNew.length < 6 || cleanNew.length > 128) {
      setPasswordMsg({
        type: 'error',
        text: 'New password must be between 6 and 128 characters.',
      });
      return;
    }
    if (cleanNew !== cleanConfirm) {
      setPasswordMsg({
        type: 'error',
        text: 'New password and confirmation do not match.',
      });
      return;
    }

    setSavingPassword(true);
    try {
      const result = await saveCloudAdminPasswordCredential(cleanNew, {
        currentPassword: cleanCurrent || undefined,
        adminToken,
      });

      if (result.newToken) {
        onTokenUpdated?.(result.newToken);
      }
      setAdminCredMeta(result.meta);
      setCurrPassInput('');
      setNextPassInput('');
      setConfirmPassInput('');
      setPasswordMsg({
        type: 'success',
        text: result.serverSynced
          ? 'Admin password hash updated permanently in Firestore (admin_credentials/primary) and synced with the login server.'
          : 'Admin password hash updated permanently in Firestore (admin_credentials/primary).',
      });
      setActionMsg('Admin access credentials updated in Firestore.');
    } catch (err) {
      setPasswordMsg({
        type: 'error',
        text: parseFirestoreErrorMessage(
          err,
          'Could not update admin password in Firestore. Please try again.'
        ),
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const navItems: { id: AdminSection; label: string; icon: React.ReactNode }[] = [
    { id: 'products', label: 'Product Inventory', icon: <Package className="w-4 h-4" /> },
    { id: 'overview', label: 'Dashboard Overview', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'seo', label: 'SEO & OpenGraph', icon: <Globe className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings & Password', icon: <Settings className="w-4 h-4" /> },
  ];

  const sectionTitle = navItems.find((n) => n.id === section)?.label || '';

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-zinc-900 flex flex-col md:flex-row overflow-x-clip max-w-full">
      {/* Sidebar Navigation */}
      <aside className="w-full md:w-64 bg-white border-b md:border-b-0 md:border-r border-zinc-200 shrink-0 flex flex-col justify-between">
        <div className="p-4 sm:p-5 space-y-4 sm:space-y-5">
          <div className="flex items-center justify-between md:block space-y-0.5 gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <motion.div
                whileHover={{ rotate: 6, scale: 1.06 }}
                transition={{ type: 'spring', stiffness: 360, damping: 22 }}
                className="w-9 h-9 rounded-full overflow-hidden border border-[#0F5C58]/20 shadow-2xs shrink-0 bg-[#E6F4F3] flex items-center justify-center"
              >
                <img
                  src={storeSettings?.storeLogoUrl?.trim() || DEFAULT_STORE_LOGO_URL}
                  alt={storeSettings?.storeName || 'DreamMart'}
                  referrerPolicy="no-referrer"
                  className={
                    (storeSettings?.storeLogoUrl?.trim() || DEFAULT_STORE_LOGO_URL) ===
                    DEFAULT_STORE_LOGO_URL
                      ? 'w-full h-full object-cover scale-[1.36]'
                      : 'w-full h-full object-cover'
                  }
                />
              </motion.div>
              <div className="min-w-0">
                <p className="font-display text-xl font-bold text-[#0F5C58] truncate">
                  {storeSettings?.storeName || 'DreamMart'}
                </p>
                <p className="text-xs text-zinc-500">Admin Control Panel</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 md:hidden shrink-0">
              <button
                type="button"
                onClick={onGoStorefront}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0F5C58] cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Store</span>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1 text-xs font-medium text-red-600 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Lock</span>
              </button>
            </div>
          </div>

          <nav className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-1 gap-1.5">
            {navItems.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer min-w-0 ${
                    active
                      ? 'bg-[#0F5C58] text-white'
                      : 'text-zinc-600 hover:bg-[#FAF8F5] hover:text-zinc-900'
                  }`}
                >
                  <span className="shrink-0">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden md:block p-5 border-t border-zinc-100 space-y-3">
          <div className="text-xs">
            <p className="font-semibold text-zinc-900">Store Administrator</p>
            <p className="text-zinc-500 text-[11px]">Authenticated Session</p>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onGoStorefront}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 border border-zinc-200 hover:bg-[#FAF8F5] text-xs font-medium rounded-lg cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>View Live Store</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 border border-zinc-200 hover:bg-red-50 hover:text-red-700 text-xs font-medium rounded-lg cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Lock &amp; Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-zinc-200 px-4 sm:px-8 min-h-16 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs sm:text-sm text-zinc-500 truncate min-w-0">
            <span>{storeSettings?.storeName || 'DreamMart'}</span> / <span>Admin</span> /{' '}
            <span className="font-semibold text-zinc-900">{sectionTitle}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openChangePasswordModal}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-zinc-200 bg-white hover:bg-[#FAF8F5] text-zinc-700 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#0F5C58]" />
              <span className="hidden sm:inline">Change Password</span>
              <span className="sm:hidden">Password</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#D94A32] hover:bg-[#C03D27] text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
            >
              <PackagePlus className="w-3.5 h-3.5" />
              <span>Add Product</span>
            </button>
          </div>
        </header>

        <main className="flex-1 min-w-0 p-4 sm:p-8 space-y-6 max-w-6xl w-full">
          {/* Permanent Cloud Storage Connection Banner */}
          {!cloudAuthorized ? (
            <div className="bg-white border border-teal-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-start gap-3">
                <Cloud className="w-5 h-5 text-[#0F5C58] shrink-0 mt-0.5" />
                <div className="text-xs text-zinc-700 space-y-0.5">
                  <p className="font-semibold text-zinc-900">
                    Connect Permanent Cloud Storage (Firebase Firestore)
                  </p>
                  <p>
                    Sign in once with your Google admin account ({ADMIN_EMAIL}) so every added, edited, or deleted product is stored permanently across restarts and devices.
                  </p>
                  {cloudAuthMsg && (
                    <p className="text-red-700 font-medium pt-1">{cloudAuthMsg}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={cloudConnecting}
                onClick={handleConnectCloud}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0F5C58] hover:bg-[#0B4643] text-white text-xs font-semibold rounded-lg shrink-0 cursor-pointer disabled:opacity-60"
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>{cloudConnecting ? 'Connecting...' : 'Connect Google Cloud Sync'}</span>
              </button>
            </div>
          ) : (
            <div className="bg-teal-50/70 border border-teal-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#0F5C58]">
              <div className="flex items-center gap-2 min-w-0">
                <Cloud className="w-4 h-4 shrink-0" />
                <span className="font-medium truncate">
                  Permanent Cloud Sync Active ({cloudUser?.email})
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void disconnectCloudAdmin()}
                  className="text-[11px] underline hover:text-zinc-900 cursor-pointer"
                >
                  Disconnect
                </button>
              </div>
            </div>
          )}

          {actionMsg && (
            <div className="bg-teal-50 border border-teal-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs text-[#0F5C58] font-medium">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{actionMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setActionMsg(null)}
                aria-label="Dismiss notice"
                className="p-1 text-[#0F5C58] hover:bg-teal-100 rounded cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {catalogQuotaExceeded && (
            <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 space-y-1.5 text-xs text-amber-950">
              <p className="font-semibold text-sm">
                Firestore Daily Free Read Quota Exceeded — Your Saved Products Are Safe
              </p>
              <p className="text-amber-900 leading-relaxed">
                None of your products were deleted. The free-tier database reached its daily read unit cap (resets at midnight Pacific Time). You can wait for the daily reset or upgrade the database in Firebase Console:
              </p>
              <a
                href="https://console.firebase.google.com/project/gen-lang-client-0085240816/firestore/databases/ai-studio-5022068a-121f-496b-a17b-f37f42ea484d/data?openUpgradeDialog=true"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center font-semibold text-[#0F5C58] underline hover:text-[#0B4643]"
              >
                Open Firebase Database Upgrade &amp; Quota Details
              </a>
            </div>
          )}

          {!storeSettings && !catalogQuotaExceeded && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-900 space-y-0.5">
                  <p className="font-semibold">
                    WhatsApp Business number &amp; delivery rates are not configured yet
                  </p>
                  <p>
                    Open Store &amp; WhatsApp Settings to save your WhatsApp receiving number and verify Inside Dhaka (80), Sub Dhaka (100), and Outside Dhaka (130) BDT fees.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSection('settings')}
                className="px-4 py-2 bg-amber-900 text-white text-xs font-semibold rounded-lg hover:bg-amber-950 shrink-0 cursor-pointer"
              >
                Open Settings
              </button>
            </div>
          )}

          <AnimatePresence mode="wait">
          {/* SECTION A: DASHBOARD OVERVIEW */}
          {section === 'overview' && (
            <motion.div
              key="admin-overview"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-8"
            >
              <div>
                <h1 className="font-display text-2xl font-bold text-zinc-900">
                  Dashboard Overview
                </h1>
                <p className="text-xs text-zinc-500 mt-1">
                  Live 13-category product catalog and WhatsApp-only ordering configuration
                </p>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.26, delay: 0.03 }}
                  whileHover={{ y: -2 }}
                  className="bg-white border border-zinc-200 rounded-xl p-5 shadow-2xs"
                >
                  <p className="text-xs text-zinc-500">Total Products</p>
                  <p className="text-2xl font-bold text-zinc-900 mt-1.5 font-mono tabular-nums">
                    {metrics.totalProducts}
                  </p>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.26, delay: 0.07 }}
                  whileHover={{ y: -2 }}
                  className="bg-white border border-zinc-200 rounded-xl p-5 shadow-2xs"
                >
                  <p className="text-xs text-zinc-500">Active Products</p>
                  <p className="text-2xl font-bold text-[#0F5C58] mt-1.5 font-mono tabular-nums">
                    {metrics.activeProducts}
                  </p>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.26, delay: 0.11 }}
                  whileHover={{ y: -2 }}
                  className="bg-white border border-zinc-200 rounded-xl p-5 shadow-2xs"
                >
                  <p className="text-xs text-zinc-500">Low Stock (≤ 5)</p>
                  <p className="text-2xl font-bold text-[#D94A32] mt-1.5 font-mono tabular-nums">
                    {metrics.lowStockProducts}
                  </p>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.26, delay: 0.15 }}
                  whileHover={{ y: -2 }}
                  className="bg-white border border-zinc-200 rounded-xl p-5 shadow-2xs"
                >
                  <p className="text-xs text-zinc-500">Categories Covered</p>
                  <p className="text-2xl font-bold text-zinc-900 mt-1.5 font-mono tabular-nums">
                    {metrics.categoriesCovered} / 13
                  </p>
                </motion.div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 min-w-0">
                <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4 min-w-0">
                  <div className="flex items-center justify-between border-b border-zinc-100 pb-3 gap-2">
                    <h2 className="text-sm font-bold text-zinc-900">Recent Catalog Items</h2>
                    <button
                      type="button"
                      onClick={() => setSection('products')}
                      className="text-xs font-medium text-[#0F5C58] hover:underline cursor-pointer shrink-0"
                    >
                      Manage Inventory →
                    </button>
                  </div>
                  <ul className="divide-y divide-zinc-100">
                    {products.slice(0, 6).map((p) => (
                      <li
                        key={p.id}
                        className="py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-zinc-900 truncate">{p.name}</p>
                          <p className="text-zinc-500 truncate">
                            {CATEGORY_LABELS[p.category]} · Stock: {p.stock}
                            {p.badge ? ` · ${p.badge}` : ''}
                          </p>
                        </div>
                        <span className="font-mono font-semibold text-zinc-900 tabular-nums shrink-0">
                          {formatPrice(getEffectivePrice(p))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4 min-w-0">
                  <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                    <h2 className="text-sm font-bold text-zinc-900">
                      WhatsApp &amp; Delivery Zone Configuration
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSection('settings')}
                      className="text-xs font-medium text-[#0F5C58] hover:underline cursor-pointer"
                    >
                      Edit Settings →
                    </button>
                  </div>
                  <div className="space-y-2.5 text-xs">
                    <div className="flex justify-between py-1.5 border-b border-zinc-100">
                      <span className="text-zinc-500">WhatsApp Business Number</span>
                      <span className="font-mono font-semibold text-zinc-900">
                        {storeSettings?.whatsappNumber || 'Not configured'}
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-zinc-100">
                      <span className="text-zinc-500">Inside Dhaka City</span>
                      <span className="font-mono font-semibold text-zinc-900">
                        {storeSettings?.insideDhakaCharge ??
                          DEFAULT_DELIVERY_CHARGES.inside_dhaka}{' '}
                        BDT
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-zinc-100">
                      <span className="text-zinc-500">Sub Dhaka</span>
                      <span className="font-mono font-semibold text-zinc-900">
                        {storeSettings?.subDhakaCharge ?? DEFAULT_DELIVERY_CHARGES.sub_dhaka}{' '}
                        BDT
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-zinc-100">
                      <span className="text-zinc-500">Outside Dhaka City</span>
                      <span className="font-mono font-semibold text-zinc-900">
                        {storeSettings?.outsideDhakaCharge ??
                          DEFAULT_DELIVERY_CHARGES.outside_dhaka}{' '}
                        BDT
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-500 pt-1 leading-relaxed">
                      Every product addition, edit, or deletion syncs live to the storefront catalog.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* SECTION B: PRODUCT MANAGEMENT */}
          {section === 'products' && (
            <motion.div
              key="admin-products"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-zinc-200 rounded-xl p-4 sm:p-5">
                <div className="flex flex-col sm:flex-row gap-3 flex-1">
                  <div className="relative flex-1 max-w-md">
                    <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={searchInv}
                      onChange={(e) => setSearchInv(e.target.value)}
                      placeholder="Search by title, badge, subcategory, or SKU..."
                      className="w-full pl-10 pr-4 py-2 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm focus:outline-none focus:border-[#0F5C58]"
                    />
                  </div>
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value as ProductCategory | 'all')}
                    className="px-3 py-2 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-xs font-medium"
                  >
                    <option value="all">All Categories (13)</option>
                    {FIXED_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {CATEGORY_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs font-mono text-zinc-500 tabular-nums hidden md:inline">
                    {products.length} total (Unlimited)
                  </span>
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#D94A32] hover:bg-[#C03D27] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer shrink-0"
                  >
                    <PackagePlus className="w-4 h-4" />
                    <span>Add New Product</span>
                  </button>
                </div>
              </div>

              <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
                {/* Mobile Card List (Zero Horizontal Scroll) */}
                <div className="md:hidden divide-y divide-zinc-100">
                  {paginatedProducts.length === 0 ? (
                    <div className="py-10 px-4 text-center space-y-3">
                      <p className="text-sm font-semibold text-zinc-800">
                        {products.length === 0 && catalogQuotaExceeded
                          ? 'Products hidden temporarily — Firestore daily read quota reached'
                          : products.length === 0
                          ? 'No products in your live database yet'
                          : 'No products matched your current filter'}
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        {(searchInv || categoryFilter !== 'all') && (
                          <button
                            type="button"
                            onClick={() => {
                              setSearchInv('');
                              setCategoryFilter('all');
                            }}
                            className="px-3.5 py-1.5 border border-zinc-200 rounded-lg text-xs font-medium text-zinc-700 hover:bg-zinc-50 cursor-pointer"
                          >
                            Clear Filters
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={openCreateModal}
                          className="px-3.5 py-1.5 bg-[#D94A32] text-white rounded-lg text-xs font-semibold hover:bg-[#C03D27] cursor-pointer"
                        >
                          Add New Product
                        </button>
                      </div>
                    </div>
                  ) : (
                    paginatedProducts.map((prod) => (
                      <div key={prod.id} className="p-3.5 space-y-3">
                        <div className="flex items-start gap-3">
                          <div className="w-14 h-12 rounded-lg overflow-hidden bg-stone-100 border border-zinc-200 shrink-0">
                            <ProductVisual
                              imageUrl={prod.imageUrl}
                              svgKey={prod.svgKey}
                              alt={prod.name}
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-sm font-semibold text-zinc-900 leading-snug line-clamp-2">
                                {prod.name}
                              </p>
                              <button
                                type="button"
                                onClick={() => handleToggleProductActive(prod)}
                                className={`text-[11px] font-semibold shrink-0 px-2 py-0.5 rounded border cursor-pointer ${
                                  prod.active
                                    ? 'text-[#0F5C58] border-teal-200 bg-teal-50'
                                    : 'text-zinc-500 border-zinc-200 bg-zinc-50'
                                }`}
                              >
                                {prod.active ? 'Active' : 'Hidden'}
                              </button>
                            </div>
                            <p className="text-[11px] font-mono text-zinc-500 mt-0.5 truncate">
                              {prod.sku} · {CATEGORY_LABELS[prod.category]}
                            </p>
                            {prod.description && (
                              <p
                                dir="auto"
                                className="font-sans text-[11px] text-zinc-600 mt-1 line-clamp-2 whitespace-pre-wrap break-words"
                              >
                                {prod.description}
                              </p>
                            )}
                            {prod.badge && (
                              <span className="inline-block mt-1 px-1.5 py-0.5 bg-[#F89F8D]/25 text-[#9B2C1B] text-[10px] font-semibold rounded">
                                {prod.badge}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="font-mono tabular-nums text-xs">
                            {prod.discountPrice && prod.discountPrice < prod.price ? (
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-[#0F5C58]">
                                  {formatPrice(prod.discountPrice)}
                                </span>
                                <span className="text-zinc-400 line-through">
                                  {formatPrice(prod.price)}
                                </span>
                              </div>
                            ) : (
                              <span className="font-semibold text-zinc-900">
                                {formatPrice(prod.price)}
                              </span>
                            )}
                          </div>

                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={prod.stock <= 0}
                              onClick={() => handleQuickStockAdjust(prod, -1)}
                              className="w-7 h-7 border border-zinc-200 rounded bg-white hover:bg-zinc-100 text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              -1
                            </button>
                            <span
                              className={`min-w-8 text-center font-mono font-semibold tabular-nums text-xs ${
                                prod.stock <= 5 ? 'text-[#D94A32]' : 'text-zinc-900'
                              }`}
                            >
                              {prod.stock}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleQuickStockAdjust(prod, 5)}
                              className="w-7 h-7 border border-zinc-200 rounded bg-white hover:bg-zinc-100 text-xs font-bold cursor-pointer"
                            >
                              +5
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(prod)}
                              aria-label="Edit product"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-zinc-200 hover:bg-stone-100 text-zinc-700 text-xs font-medium rounded-lg cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            {confirmDeleteId === prod.id ? (
                              <span className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteProduct(prod)}
                                  className="px-2.5 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-1.5 border border-zinc-200 text-xs rounded-lg cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(prod.id)}
                                aria-label="Delete product"
                                className="p-1.5 border border-zinc-200 hover:bg-red-50 text-red-600 rounded-lg cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Desktop & Desktop-Mode Inventory Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#FAF8F5] border-b border-zinc-200 text-xs text-zinc-500">
                      <tr>
                        <th className="py-3 px-5 font-medium">Product</th>
                        <th className="py-3 px-4 font-medium">Category &amp; Badge</th>
                        <th className="py-3 px-4 font-medium">Price / Discount</th>
                        <th className="py-3 px-4 font-medium">Stock</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-5 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {paginatedProducts.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-12 px-5 text-center space-y-3">
                            <p className="text-sm font-semibold text-zinc-800">
                              {products.length === 0 && catalogQuotaExceeded
                                ? 'Products hidden temporarily — Firestore daily read quota reached (your products are safe)'
                                : products.length === 0
                                ? 'No products in your live database yet'
                                : 'No products matched your current filter'}
                            </p>
                            <div className="flex items-center justify-center gap-2">
                              {(searchInv || categoryFilter !== 'all') && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSearchInv('');
                                    setCategoryFilter('all');
                                  }}
                                  className="px-3.5 py-1.5 border border-zinc-200 rounded-lg text-xs font-medium text-zinc-700 hover:bg-zinc-50 cursor-pointer"
                                >
                                  Clear Filters
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={openCreateModal}
                                className="px-3.5 py-1.5 bg-[#D94A32] text-white rounded-lg text-xs font-semibold hover:bg-[#C03D27] cursor-pointer"
                              >
                                Add New Product
                              </button>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        paginatedProducts.map((prod) => (
                          <tr key={prod.id} className="hover:bg-[#FAF8F5]/70">
                            <td className="py-3 px-5">
                              <div className="flex items-center gap-3">
                                <div className="w-12 h-10 rounded-lg overflow-hidden bg-stone-100 border border-zinc-200 shrink-0">
                                  <ProductVisual
                                    imageUrl={prod.imageUrl}
                                    svgKey={prod.svgKey}
                                    alt={prod.name}
                                  />
                                </div>
                                <div className="min-w-0 max-w-[240px]">
                                  <p dir="auto" className="font-sans font-semibold text-zinc-900 truncate">
                                    {prod.name}
                                  </p>
                                  <p className="text-xs font-mono text-zinc-500">{prod.sku}</p>
                                  {prod.description && (
                                    <p
                                      dir="auto"
                                      className="font-sans text-[11px] text-zinc-500 truncate mt-0.5"
                                    >
                                      {prod.description}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-xs text-zinc-600">
                              <p>{CATEGORY_LABELS[prod.category]}</p>
                              <p className="text-[11px] text-zinc-400">
                                {[prod.subcategory, prod.badge].filter(Boolean).join(' · ') || '—'}
                              </p>
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums text-xs">
                              {prod.discountPrice && prod.discountPrice < prod.price ? (
                                <div>
                                  <span className="font-bold text-[#0F5C58]">
                                    {formatPrice(prod.discountPrice)}
                                  </span>
                                  <span className="block text-zinc-400 line-through">
                                    {formatPrice(prod.price)}
                                  </span>
                                </div>
                              ) : (
                                <span className="font-semibold text-zinc-900">
                                  {formatPrice(prod.price)}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={prod.stock <= 0}
                                  onClick={() => handleQuickStockAdjust(prod, -1)}
                                  className="w-7 h-7 border border-zinc-200 rounded bg-white hover:bg-zinc-100 text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                  -1
                                </button>
                                <span
                                  className={`w-9 text-center font-mono font-semibold tabular-nums text-xs ${
                                    prod.stock <= 5 ? 'text-[#D94A32]' : 'text-zinc-900'
                                  }`}
                                >
                                  {prod.stock}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleQuickStockAdjust(prod, 5)}
                                  className="w-7 h-7 border border-zinc-200 rounded bg-white hover:bg-zinc-100 text-xs font-bold cursor-pointer"
                                >
                                  +5
                                </button>
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <button
                                type="button"
                                onClick={() => handleToggleProductActive(prod)}
                                className={`text-xs font-semibold cursor-pointer ${
                                  prod.active ? 'text-[#0F5C58]' : 'text-zinc-400'
                                }`}
                              >
                                {prod.active ? 'Active' : 'Hidden'}
                              </button>
                            </td>
                            <td className="py-3 px-5 text-right whitespace-nowrap space-x-2">
                              <button
                                type="button"
                                onClick={() => openEditModal(prod)}
                                aria-label="Edit product"
                                className="p-2 border border-zinc-200 hover:bg-stone-100 text-zinc-700 rounded-lg cursor-pointer"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              {confirmDeleteId === prod.id ? (
                                <span className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteProduct(prod)}
                                    className="px-2.5 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-2 py-1.5 border border-zinc-200 text-xs rounded-lg cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(prod.id)}
                                  aria-label="Delete product"
                                  className="p-2 border border-zinc-200 hover:bg-red-50 text-red-600 rounded-lg cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Bar for Unlimited Catalog */}
                {filteredProducts.length > 0 && (
                  <div className="px-4 sm:px-5 py-3.5 border-t border-zinc-200 bg-[#FAF8F5] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-zinc-600">
                    <div className="flex items-center gap-3">
                      <span className="tabular-nums">
                        Showing {(safePage - 1) * pageSize + 1}–
                        {Math.min(safePage * pageSize, filteredProducts.length)} of{' '}
                        {filteredProducts.length} products
                      </span>
                      <select
                        value={pageSize}
                        onChange={(e) => setPageSize(Number(e.target.value))}
                        aria-label="Products per page"
                        className="px-2 py-1 bg-white border border-zinc-200 rounded-md text-xs text-zinc-700 cursor-pointer"
                      >
                        <option value={30}>30 / page</option>
                        <option value={50}>50 / page</option>
                        <option value={100}>100 / page</option>
                      </select>
                    </div>

                    {totalPages > 1 && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={safePage <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-zinc-200 rounded-md hover:bg-zinc-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                          <span>Prev</span>
                        </button>
                        <span className="font-mono tabular-nums px-1.5">
                          Page {safePage} / {totalPages}
                        </span>
                        <button
                          type="button"
                          disabled={safePage >= totalPages}
                          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-zinc-200 rounded-md hover:bg-zinc-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <span>Next</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* SECTION C: SEO & OPENGRAPH METADATA */}
          {section === 'seo' && (
            <motion.div
              key="admin-seo"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="bg-white border border-zinc-200 rounded-xl p-6 sm:p-8 max-w-3xl space-y-6"
            >
              <div className="border-b border-zinc-200 pb-4">
                <h2 className="text-lg font-bold text-zinc-900 flex items-center gap-2">
                  <Globe className="w-5 h-5 text-[#0F5C58]" />
                  <span>SEO Meta Tags &amp; OpenGraph Social Sharing</span>
                </h2>
                <p className="text-xs text-zinc-500 mt-1">
                  Customize how your storefront appears in Google Search results and rich link previews on Facebook, WhatsApp, X, and LinkedIn.
                </p>
              </div>

              <form onSubmit={handleSaveSeoSettings} className="space-y-6">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-semibold text-zinc-700">
                      Meta Title (Page &amp; og:title)
                    </label>
                    <span
                      className={`text-[11px] font-mono tabular-nums ${
                        sSeoTitle.trim().length > 60
                          ? 'text-amber-600'
                          : sSeoTitle.trim().length >= 30
                          ? 'text-[#0F5C58]'
                          : 'text-zinc-400'
                      }`}
                    >
                      {sSeoTitle.length}/{BLUEPRINT_LIMITS.SEO_TITLE_MAX} (30–60 ideal)
                    </span>
                  </div>
                  <input
                    type="text"
                    dir="auto"
                    maxLength={BLUEPRINT_LIMITS.SEO_TITLE_MAX}
                    value={sSeoTitle}
                    onChange={(e) => setSSeoTitle(e.target.value)}
                    placeholder={`${sStoreName || 'DreamMart'} — Curated WhatsApp-First Lifestyle Store`}
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm font-sans focus:outline-none focus:border-[#0F5C58] focus:bg-white"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-semibold text-zinc-700">
                      Meta Description (Search &amp; og:description)
                    </label>
                    <span
                      className={`text-[11px] font-mono tabular-nums ${
                        sSeoDescription.trim().length > 160
                          ? 'text-amber-600'
                          : sSeoDescription.trim().length >= 120
                          ? 'text-[#0F5C58]'
                          : 'text-zinc-400'
                      }`}
                    >
                      {sSeoDescription.length}/{BLUEPRINT_LIMITS.SEO_DESCRIPTION_MAX} (120–160 ideal)
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    dir="auto"
                    maxLength={BLUEPRINT_LIMITS.SEO_DESCRIPTION_MAX}
                    value={sSeoDescription}
                    onChange={(e) => setSSeoDescription(e.target.value)}
                    placeholder="Shop 13 curated fashion, winter, home, electronics, and gift categories with instant WhatsApp ordering and nationwide cash-on-delivery across Bangladesh."
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm font-sans leading-relaxed focus:outline-none focus:border-[#0F5C58] focus:bg-white"
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-zinc-700">
                      OpenGraph Share Image (og:image / twitter:image)
                    </label>
                    {sOgImageUrl && (
                      <button
                        type="button"
                        onClick={() => setSOgImageUrl('')}
                        className="text-[11px] font-medium text-red-600 hover:underline cursor-pointer"
                      >
                        Clear Image
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    Recommended 1200×630px landscape banner. Paste a public HTTPS image URL for best social crawler compatibility or upload directly from your device.
                  </p>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <input
                      type="text"
                      value={sOgImageUrl}
                      onChange={(e) => setSOgImageUrl(e.target.value)}
                      placeholder="https://example.com/dreammart-og-banner.jpg"
                      className="flex-1 min-w-0 px-3.5 py-2.5 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-xs font-mono focus:outline-none focus:border-[#0F5C58] focus:bg-white"
                    />
                    <label className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium rounded-lg cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingOgImage ? 'Optimizing...' : 'Upload Image'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingOgImage}
                        onChange={handleOgImageUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {/* Live Search & Social Card Previews */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
                  <div className="bg-[#FAF8F5] border border-zinc-200 rounded-xl p-4 space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                      Search Engine Preview
                    </p>
                    <div className="bg-white border border-zinc-200 rounded-lg p-3.5 space-y-1">
                      <p className="text-[11px] text-zinc-500 truncate">
                        {typeof window !== 'undefined' ? window.location.origin : 'https://dreammart.com'}
                      </p>
                      <p
                        dir="auto"
                        className="text-sm font-semibold text-blue-700 leading-snug line-clamp-2"
                      >
                        {sSeoTitle.trim() ||
                          `${sStoreName || 'DreamMart'} — Curated WhatsApp-First Lifestyle Store`}
                      </p>
                      <p
                        dir="auto"
                        className="text-xs text-zinc-600 leading-relaxed line-clamp-3"
                      >
                        {sSeoDescription.trim() ||
                          'Shop 13 curated fashion, winter, home, electronics, and gift categories with instant WhatsApp ordering and nationwide cash-on-delivery across Bangladesh.'}
                      </p>
                    </div>
                  </div>

                  <div className="bg-[#FAF8F5] border border-zinc-200 rounded-xl p-4 space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                      OpenGraph Social Card Preview
                    </p>
                    <div className="bg-white border border-zinc-200 rounded-lg overflow-hidden">
                      <div className="aspect-[1200/630] bg-zinc-100 border-b border-zinc-200 flex items-center justify-center overflow-hidden">
                        {sOgImageUrl.trim() && isSafeImageReference(sOgImageUrl.trim()) ? (
                          <img
                            src={sOgImageUrl.trim()}
                            alt="OpenGraph preview"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-xs text-zinc-400">
                            No OpenGraph image selected
                          </span>
                        )}
                      </div>
                      <div className="p-3 space-y-0.5">
                        <p className="text-[10px] uppercase tracking-wide text-zinc-400">
                          {typeof window !== 'undefined' ? window.location.hostname : 'dreammart.com'}
                        </p>
                        <p dir="auto" className="text-xs font-bold text-zinc-900 truncate">
                          {sSeoTitle.trim() ||
                            `${sStoreName || 'DreamMart'} — Curated WhatsApp-First Lifestyle Store`}
                        </p>
                        <p dir="auto" className="text-[11px] text-zinc-600 line-clamp-2">
                          {sSeoDescription.trim() ||
                            'Shop 13 curated fashion, winter, home, electronics, and gift categories with instant WhatsApp ordering.'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {seoMsg && (
                  <div
                    className={`rounded-lg px-4 py-3 text-xs font-medium flex items-center gap-2 border ${
                      seoMsg.type === 'success'
                        ? 'bg-teal-50 border-teal-200 text-[#0F5C58]'
                        : 'bg-red-50 border-red-200 text-red-800'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{seoMsg.text}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingSeo || uploadingOgImage}
                  className="px-6 py-3 bg-[#0F5C58] hover:bg-[#0B4643] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                >
                  {savingSeo ? 'Saving SEO Settings...' : 'Save SEO & OpenGraph'}
                </button>
              </form>
            </motion.div>
          )}

          {/* SECTION D: STORE SETTINGS */}
          {section === 'settings' && (
            <motion.div
              key="admin-settings"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="bg-white border border-zinc-200 rounded-xl p-6 sm:p-8 max-w-3xl"
            >
              <div className="border-b border-zinc-200 pb-4 mb-6">
                <h2 className="text-lg font-bold text-zinc-900">
                  Store Settings, WhatsApp Number &amp; 3-Zone Delivery Charges
                </h2>
                <p className="text-xs text-zinc-500 mt-1">
                  Configure your WhatsApp Business receiving number, delivery fees for Inside Dhaka (80), Sub Dhaka (100), and Outside Dhaka (130), and storefront contact links.
                </p>
              </div>

              <form onSubmit={handleSaveSettings} className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Store Name *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={sStoreName}
                      onChange={(e) => setSStoreName(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm focus:outline-none focus:border-[#0F5C58] focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Store Logo (Upload or Image URL)
                    </label>
                    <div className="flex items-center gap-2">
                      {sStoreLogoUrl && (
                        <img
                          src={sStoreLogoUrl}
                          alt="Store Logo"
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-lg object-cover border border-zinc-200 shrink-0"
                        />
                      )}
                      <input
                        type="text"
                        value={sStoreLogoUrl}
                        onChange={(e) => setSStoreLogoUrl(e.target.value)}
                        placeholder="https://... or upload"
                        className="flex-1 min-w-0 px-3 py-2.5 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-xs focus:outline-none focus:border-[#0F5C58] focus:bg-white"
                      />
                      <label className="px-3 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium rounded-lg cursor-pointer shrink-0 inline-flex items-center gap-1.5">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadingLogo ? 'Optimizing...' : 'Upload'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingLogo}
                          onChange={handleLogoUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      WhatsApp Business Number (11 digits) *
                    </label>
                    <input
                      type="tel"
                      required
                      value={sWhatsapp}
                      onChange={(e) => setSWhatsapp(e.target.value)}
                      placeholder="017XXXXXXXX"
                      className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm font-mono focus:outline-none focus:border-[#0F5C58] focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Store Contact Number
                    </label>
                    <input
                      type="tel"
                      maxLength={BLUEPRINT_LIMITS.PHONE_MAX}
                      value={sContactPhone}
                      onChange={(e) => setSContactPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm font-mono focus:outline-none focus:border-[#0F5C58] focus:bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Inside Dhaka City (BDT) *
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      max="50000"
                      value={sInsideDhaka}
                      onChange={(e) => setSInsideDhaka(e.target.value)}
                      placeholder="80"
                      className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm font-mono focus:outline-none focus:border-[#0F5C58] focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Sub Dhaka (BDT) *
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      max="50000"
                      value={sSubDhaka}
                      onChange={(e) => setSSubDhaka(e.target.value)}
                      placeholder="100"
                      className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm font-mono focus:outline-none focus:border-[#0F5C58] focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Outside Dhaka City (BDT) *
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      max="50000"
                      value={sOutsideDhaka}
                      onChange={(e) => setSOutsideDhaka(e.target.value)}
                      placeholder="130"
                      className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm font-mono focus:outline-none focus:border-[#0F5C58] focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Store Address
                  </label>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.ADDRESS_MAX}
                    value={sAddress}
                    onChange={(e) => setSAddress(e.target.value)}
                    placeholder="e.g. Dhanmondi-27, Dhaka 1209, Bangladesh"
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm focus:outline-none focus:border-[#0F5C58] focus:bg-white"
                  />
                </div>

                <div className="space-y-2 pt-2 border-t border-zinc-100">
                  <h3 className="text-xs font-bold text-zinc-800">
                    Official Return Policy (Displayed on Product Pages, Checkout &amp; Footer)
                  </h3>
                  <p className="text-xs text-zinc-700 bg-[#FAF8F5] border border-zinc-200 rounded-lg p-3 leading-relaxed">
                    {RETURN_POLICY_STATEMENT_BN}
                  </p>
                </div>

                <div className="space-y-3 pt-2 border-t border-zinc-100">
                  <h3 className="text-xs font-bold text-zinc-800">
                    Social Links &amp; Support Hours
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="url"
                      value={sFacebook}
                      onChange={(e) => setSFacebook(e.target.value)}
                      placeholder="Facebook Page URL"
                      className="px-3 py-2 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-xs focus:outline-none focus:border-[#0F5C58]"
                    />
                    <input
                      type="url"
                      value={sInstagram}
                      onChange={(e) => setSInstagram(e.target.value)}
                      placeholder="Instagram URL"
                      className="px-3 py-2 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-xs focus:outline-none focus:border-[#0F5C58]"
                    />
                    <input
                      type="url"
                      value={sYoutube}
                      onChange={(e) => setSYoutube(e.target.value)}
                      placeholder="YouTube Channel URL"
                      className="px-3 py-2 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-xs focus:outline-none focus:border-[#0F5C58]"
                    />
                  </div>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.CONTACT_INFO_MAX}
                    value={sContactInfo}
                    onChange={(e) => setSContactInfo(e.target.value)}
                    placeholder="Support Hours (e.g. Daily 10:00 AM – 10:00 PM)"
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm focus:outline-none focus:border-[#0F5C58] focus:bg-white"
                  />
                </div>

                {settingsMsg && (
                  <div
                    className={`rounded-lg px-4 py-3 text-xs font-medium flex items-center gap-2 border ${
                      settingsMsg.type === 'success'
                        ? 'bg-teal-50 border-teal-200 text-[#0F5C58]'
                        : 'bg-red-50 border-red-200 text-red-800'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{settingsMsg.text}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-6 py-3 bg-[#0F5C58] hover:bg-[#0B4643] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                >
                  {savingSettings ? 'Saving...' : 'Save All Settings'}
                </button>
              </form>

              {/* Admin Login Password Management */}
              <div className="pt-8 mt-8 border-t border-zinc-200 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FAF8F5] border border-zinc-200 rounded-xl p-5">
                  <div className="space-y-1.5">
                    <h3 className="text-base font-bold text-zinc-900 flex items-center gap-2">
                      <Lock className="w-4 h-4 text-[#0F5C58]" />
                      <span>Admin Panel Password &amp; Cloud Credentials</span>
                    </h3>
                    <p className="text-xs text-zinc-600 leading-relaxed">
                      Update the password used to unlock <span className="font-mono">/admin</span>. New credentials are salted &amp; hashed (PBKDF2-SHA256) and stored permanently in Firebase Firestore (<span className="font-mono">admin_credentials/primary</span>).
                    </p>
                    {adminCredMeta ? (
                      <p className="text-[11px] font-medium text-[#0F5C58] flex items-center gap-1.5 pt-0.5">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Firestore credential synced ({adminCredMeta.hashAlgorithm})
                          {adminCredMeta.updatedAt
                            ? ` · Updated ${new Date(adminCredMeta.updatedAt).toLocaleString()}`
                            : ''}
                        </span>
                      </p>
                    ) : (
                      <p className="text-[11px] text-zinc-500">
                        Default password active until updated via Firestore. Owner Google Sign-In ({ADMIN_EMAIL}) is always available as fallback.
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={openChangePasswordModal}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#D94A32] hover:bg-[#C03D27] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer shrink-0"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>Change Password</span>
                  </button>
                </div>
              </div>
            </motion.div>
          )}
          </AnimatePresence>
        </main>
      </div>

      {/* Create / Edit Product Modal */}
      <AnimatePresence>
      {modalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white border border-zinc-200 rounded-2xl max-w-2xl w-full p-6 space-y-5 shadow-xl max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <h2 className="text-lg font-bold text-zinc-900">
                {editingProduct ? 'Edit Product' : 'Add New Product'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div className="bg-[#FAF8F5] border border-zinc-200 rounded-xl p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-zinc-800">
                      Product Images (Up to {BLUEPRINT_LIMITS.PRODUCT_IMAGES_MAX})
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      Auto-compresses HD photos to ~50–100 KB and uploads automatically.
                    </p>
                  </div>
                  <label
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-white text-xs font-semibold rounded-lg shrink-0 ${
                      uploadingImages
                        ? 'bg-zinc-600 cursor-wait'
                        : 'bg-zinc-900 hover:bg-zinc-800 cursor-pointer'
                    }`}
                  >
                    <ImagePlus className="w-4 h-4" />
                    <span>
                      {uploadingImages ? 'Optimizing & Uploading...' : 'Upload Images'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={uploadingImages}
                      onChange={handleMultiImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                {pImages.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                    {pImages.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className="relative aspect-square rounded-lg overflow-hidden border border-zinc-200 bg-white group"
                      >
                        <img
                          src={url}
                          alt={`Preview ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setPImages((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="Remove image"
                          className="absolute top-1 right-1 p-1 bg-zinc-900/80 text-white rounded-md hover:bg-red-700 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                        {idx === 0 && (
                          <span className="absolute bottom-1 left-1 px-1.5 py-0.5 bg-zinc-900/75 text-white text-[10px] rounded">
                            Primary
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={manualImageUrl}
                    onChange={(e) => setManualImageUrl(e.target.value)}
                    placeholder="Or paste an HTTPS image URL..."
                    className="flex-1 min-w-0 px-3 py-1.5 bg-white border border-zinc-200 rounded-lg text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddManualImageUrl}
                    className="px-3 py-1.5 border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-medium rounded-lg cursor-pointer shrink-0"
                  >
                    Add URL
                  </button>
                </div>

                {uploadNotice && (
                  <p className="text-xs text-[#0F5C58] font-medium">{uploadNotice}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Product Title *
                  </label>
                  <input
                    type="text"
                    required
                    dir="auto"
                    maxLength={BLUEPRINT_LIMITS.PRODUCT_NAME_MAX}
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    placeholder="e.g. Tailored Linen Overshirt"
                    className="w-full px-3 py-2 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm font-sans"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    SKU Code *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.SKU_MAX}
                    value={pSku}
                    onChange={(e) => setPSku(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Category (13 Fixed) *
                  </label>
                  <select
                    value={pCategory}
                    onChange={(e) => {
                      const nextCat = e.target.value as ProductCategory;
                      setPCategory(nextCat);
                      setPSubcategory(CATEGORY_SUBCATEGORIES[nextCat]?.[0] || '');
                    }}
                    className="w-full px-2.5 py-2 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm"
                  >
                    {FIXED_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Subcategory
                  </label>
                  <input
                    type="text"
                    list="subcategory-suggestions"
                    maxLength={BLUEPRINT_LIMITS.SUBCATEGORY_MAX}
                    value={pSubcategory}
                    onChange={(e) => setPSubcategory(e.target.value)}
                    placeholder="e.g. Jacket & Hoodie"
                    className="w-full px-3 py-2 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm"
                  />
                  <datalist id="subcategory-suggestions">
                    {CATEGORY_SUBCATEGORIES[pCategory].map((sub) => (
                      <option key={sub} value={sub} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Product Badge (Optional)
                  </label>
                  <input
                    type="text"
                    list="badge-suggestions"
                    maxLength={BLUEPRINT_LIMITS.BADGE_MAX}
                    value={pBadge}
                    onChange={(e) => setPBadge(e.target.value)}
                    placeholder="None or select..."
                    className="w-full px-3 py-2 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm"
                  />
                  <datalist id="badge-suggestions">
                    {PRODUCT_BADGE_OPTIONS.map((b) => (
                      <option key={b} value={b} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Regular Price (BDT) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={pPrice}
                    onChange={(e) => setPPrice(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Discount Price (BDT)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={pDiscountPrice}
                    onChange={(e) => setPDiscountPrice(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3 py-2 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Stock Quantity *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={pStock}
                    onChange={(e) => setPStock(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-medium text-zinc-700">
                    Product Description, Specifications &amp; Size Chart *
                  </label>
                  <span className="text-[11px] text-zinc-400 tabular-nums">
                    {pDesc.length}/{BLUEPRINT_LIMITS.DESCRIPTION_MAX}
                  </span>
                </div>
                <textarea
                  rows={5}
                  required
                  dir="auto"
                  maxLength={BLUEPRINT_LIMITS.DESCRIPTION_MAX}
                  value={pDesc}
                  onChange={(e) => setPDesc(e.target.value)}
                  placeholder="Enter full English or Bengali (বাংলা) description, bullet points, specs, and size chart..."
                  className="w-full px-3 py-2 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm font-sans leading-[1.7] [tab-size:4]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Available Sizes (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={pSizes}
                    onChange={(e) => setPSizes(e.target.value)}
                    placeholder="S, M, L, XL"
                    className="w-full px-3 py-2 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Available Colors (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={pColors}
                    onChange={(e) => setPColors(e.target.value)}
                    placeholder="Black, Deep Teal"
                    className="w-full px-3 py-2 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm"
                  />
                </div>
              </div>

              {pImages.length === 0 && (
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Fallback Illustration (used when no image is added)
                  </label>
                  <select
                    value={pSvgKey}
                    onChange={(e) => setPSvgKey(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm"
                  >
                    <option value="textile">Apparel &amp; Winterwear</option>
                    <option value="stoneware">Home &amp; Decor</option>
                    <option value="clock">Jewelry &amp; Watches</option>
                    <option value="speaker">Electronics &amp; Audio</option>
                    <option value="footwear">Bags &amp; Footwear</option>
                    <option value="beauty">Baby &amp; Care</option>
                    <option value="lifestyle">Combo &amp; Gift Sets</option>
                  </select>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-6 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pActive}
                    onChange={(e) => setPActive(e.target.checked)}
                    className="rounded border-zinc-300 accent-[#0F5C58]"
                  />
                  <span>Display on Storefront (Active)</span>
                </label>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pFeatured}
                    onChange={(e) => setPFeatured(e.target.checked)}
                    className="rounded border-zinc-300 accent-[#D94A32]"
                  />
                  <span>Feature in Hero Spotlight</span>
                </label>
              </div>

              {formError && (
                <p className="text-xs text-red-600 font-medium">{formError}</p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 border border-zinc-200 rounded-lg text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct || uploadingImages}
                  className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#0F5C58] hover:bg-[#0B4643] text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-60"
                >
                  <Plus className="w-4 h-4" />
                  <span>
                    {savingProduct
                      ? 'Saving...'
                      : editingProduct
                      ? 'Update Product'
                      : 'Publish Product'}
                  </span>
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* Secure Change Password Modal (Firestore admin_credentials/primary) */}
      <AnimatePresence>
      {changePassModalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="change-password-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white border border-zinc-200 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-xl max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3 border-b border-zinc-200 pb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-[#0F5C58] shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h2
                    id="change-password-modal-title"
                    className="text-base font-bold text-zinc-900"
                  >
                    Change Admin Password
                  </h2>
                  <p className="text-[11px] text-zinc-500">
                    Encrypted PBKDF2-SHA256 update in Firebase Firestore
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setChangePassModalOpen(false)}
                aria-label="Close Change Password modal"
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#FAF8F5] border border-zinc-200 rounded-xl p-3.5 text-xs text-zinc-600 space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold text-zinc-900">
                <Cloud className="w-4 h-4 text-[#0F5C58] shrink-0" />
                <span>
                  {cloudAuthorized
                    ? `Verified Owner: ${cloudUser?.email || ADMIN_EMAIL}`
                    : `Owner Verification Required (${ADMIN_EMAIL})`}
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 leading-relaxed">
                {adminCredMeta
                  ? `Firestore record active (${adminCredMeta.hashAlgorithm})${
                      adminCredMeta.updatedAt
                        ? ` · Last updated ${new Date(adminCredMeta.updatedAt).toLocaleString()}`
                        : ''
                    }.`
                  : 'Submitting generates a fresh cryptographic salt and PBKDF2-SHA256 digest in Firestore (admin_credentials/primary) and syncs with the login endpoint.'}
              </p>
            </div>

            <form onSubmit={handleUpdateAdminPassword} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-zinc-700">
                    Current Password {cloudAuthorized || adminToken === 'firebase-owner-session' ? '(Optional)' : '(Optional if verifying via Google)'}
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassFields((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0F5C58] hover:underline cursor-pointer"
                  >
                    {showPassFields ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Hide</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Show</span>
                      </>
                    )}
                  </button>
                </div>
                <input
                  type={showPassFields ? 'text' : 'password'}
                  value={currPassInput}
                  onChange={(e) => setCurrPassInput(e.target.value)}
                  placeholder="Enter current password or leave blank for Google check"
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm focus:outline-none focus:border-[#0F5C58] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  New Password (min 6 characters) *
                </label>
                <input
                  type={showPassFields ? 'text' : 'password'}
                  required
                  minLength={6}
                  maxLength={128}
                  value={nextPassInput}
                  onChange={(e) => setNextPassInput(e.target.value)}
                  placeholder="Enter strong new password"
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm focus:outline-none focus:border-[#0F5C58] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Confirm New Password *
                </label>
                <input
                  type={showPassFields ? 'text' : 'password'}
                  required
                  minLength={6}
                  maxLength={128}
                  value={confirmPassInput}
                  onChange={(e) => setConfirmPassInput(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm focus:outline-none focus:border-[#0F5C58] focus:bg-white"
                />
              </div>

              {passwordMsg && (
                <div
                  role="alert"
                  className={`rounded-lg px-3.5 py-2.5 text-xs font-medium flex items-start gap-2 border ${
                    passwordMsg.type === 'success'
                      ? 'bg-teal-50 border-teal-200 text-[#0F5C58]'
                      : 'bg-red-50 border-red-200 text-red-800'
                  }`}
                >
                  {passwordMsg.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  )}
                  <span>{passwordMsg.text}</span>
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setChangePassModalOpen(false)}
                  className="px-4 py-2.5 border border-zinc-200 hover:bg-zinc-50 rounded-lg text-xs font-medium text-zinc-700 cursor-pointer"
                >
                  {passwordMsg?.type === 'success' ? 'Done' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-[#0F5C58] hover:bg-[#0B4643] text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-60"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>
                    {savingPassword
                      ? 'Saving to Firestore...'
                      : cloudAuthorized
                      ? 'Save to Firestore'
                      : 'Verify Google & Save to Firestore'}
                  </span>
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
};
