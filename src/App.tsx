import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, ShieldCheck, X } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  CartItem,
  CATEGORY_LABELS,
  DEFAULT_STORE_LOGO_URL,
  DEFAULT_WHATSAPP_NUMBER,
  FIXED_CATEGORIES,
  LocalOrderStatus,
  LocalWhatsAppDraft,
  normalizeCategoryKey,
  Product,
  ProductCategory,
  RETURN_POLICY_STATEMENT_BN,
  StoreSettings,
} from './types/ecommerce';
import { toWhatsAppInternationalNumber } from './utils/formatters';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppView, Header } from './components/Header';
import { StorefrontView } from './components/StorefrontView';
import { ProductDetailModal } from './components/ProductDetailModal';
import { QuickViewModal } from './components/QuickViewModal';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { WishlistView } from './components/WishlistView';
import { OrderTrackingView } from './components/OrderTrackingView';
import { AdminLoginView } from './components/AdminLoginView';
import { AdminPanelView } from './components/AdminPanelView';
import {
  CatalogMutationPatch,
  connectCloudAdminWithGoogle,
  fetchCloudCatalogSnapshot,
  getRecentCachedCloudCatalog,
  invalidateCloudCatalogCache,
  isBangladeshQuietHours,
  parseFirestoreErrorMessage,
  persistCloudCatalogSnapshot,
  saveCloudAdminPasswordCredential,
  subscribeToCloudCatalog,
  updateStaticHostPasswordWithCurrent,
  verifyStaticHostAdminPassword,
} from './services/firestoreCatalog';

function isAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

function isSafeExternalUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function normalizeProductRecord(id: string, raw: Omit<Product, 'id'>): Product {
  const normalizedCategory = normalizeCategoryKey(String(raw.category || ''));
  return {
    id,
    ...raw,
    category: normalizedCategory,
  };
}

function MainApp() {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const onAdminRoute = isAdminPath(pathname);

  const [isQuietHours, setIsQuietHours] = useState<boolean>(() =>
    isBangladeshQuietHours()
  );

  const [initialLocalCatalog] = useState<ReturnType<typeof getRecentCachedCloudCatalog>>(() =>
    getRecentCachedCloudCatalog()
  );

  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminProducts, setAdminProducts] = useState<Product[]>(() =>
    (initialLocalCatalog?.products || []).map((item) =>
      normalizeProductRecord(item.id, item)
    )
  );
  const [cloudHasData, setCloudHasData] = useState(() =>
    Boolean(initialLocalCatalog?.hasCloudData)
  );
  const [catalogQuotaExceeded, setCatalogQuotaExceeded] = useState(false);

  const [activeView, setActiveView] = useState<AppView>('storefront');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'all'>('all');
  const [products, setProducts] = useState<Product[]>(() =>
    (initialLocalCatalog?.products || [])
      .map((item) => normalizeProductRecord(item.id, item))
      .filter((p) => p.active)
  );
  const [productsLoading, setProductsLoading] = useState(
    () => !isQuietHours && !initialLocalCatalog
  );
  const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(
    () => initialLocalCatalog?.settings || null
  );
  const [ratingsMap, setRatingsMap] = useState<
    Record<string, { avg: number; count: number }>
  >({});

  // Browser-persisted Guest Wishlist
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem('dreammart_wishlist_v1');
      if (!saved) return new Set();
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return new Set(parsed.filter((id): id is string => typeof id === 'string'));
      }
      return new Set();
    } catch {
      return new Set();
    }
  });

  // Browser-persisted Guest Shopping Bag
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('dreammart_cart_v2');
      if (!saved) return [];
      const parsed = JSON.parse(saved) as Partial<CartItem>[];
      return parsed
        .filter((i): i is CartItem => Boolean(i.product && i.quantity))
        .map((i) => ({
          product: normalizeProductRecord(i.product!.id, i.product!),
          quantity: i.quantity!,
          variant: i.variant || 'Default',
          size: i.size || i.product!.sizes?.[0] || 'Standard',
          color:
            i.color ||
            i.product!.colors?.[0] ||
            i.product!.variants?.[0] ||
            'Default',
        }));
    } catch {
      return [];
    }
  });

  // Browser-persisted WhatsApp Order Handoff Drafts (Zero database order processing)
  const [localDrafts, setLocalDrafts] = useState<LocalWhatsAppDraft[]>(() => {
    try {
      const saved = localStorage.getItem('dreammart_wa_drafts_v1');
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [cartOpen, setCartOpen] = useState(false);
  const [cartAddedPulse, setCartAddedPulse] = useState(0);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [deepLinkChecked, setDeepLinkChecked] = useState(false);
  const [toast, setToast] = useState<{ title: string; body: string } | null>(null);

  // Sync browser history navigation (/ vs /admin)
  useEffect(() => {
    const handlePopState = () => {
      setPathname(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigatePath = useCallback((nextPath: string) => {
    if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
      setPathname(nextPath);
      setCartOpen(false);
      setSelectedProduct(null);
      setQuickViewProduct(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        'dreammart_wishlist_v1',
        JSON.stringify(Array.from(wishlistIds))
      );
    } catch {
      // ignore storage errors
    }
  }, [wishlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem('dreammart_cart_v2', JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem('dreammart_wa_drafts_v1', JSON.stringify(localDrafts));
    } catch {
      // ignore storage errors
    }
  }, [localDrafts]);

  // Re-check Bangladesh Time (1 AM - 7 AM window) every 30 seconds
  useEffect(() => {
    const checkQuietWindow = () => {
      setIsQuietHours(isBangladeshQuietHours());
    };
    const timer = window.setInterval(checkQuietWindow, 30000);
    return () => window.clearInterval(timer);
  }, []);

  // Load live catalog & store settings (from localStorage when recent, or Firestore 7 AM – 1 AM BD time)
  useEffect(() => {
    let active = true;

    const applyProductList = (allProducts: Product[]) => {
      if (!active) return;
      const normalizedAll = allProducts.map((item) =>
        normalizeProductRecord(item.id, item)
      );
      const activeOnly = normalizedAll.filter((p) => p.active);
      setAdminProducts(normalizedAll);
      setProducts(activeOnly);

      const byId = new Map(activeOnly.map((p) => [p.id, p]));
      setCart((prev) =>
        prev
          .map((item) => {
            const latest = byId.get(item.product.id);
            if (!latest) return item;
            return {
              ...item,
              product: latest,
              quantity:
                latest.stock > 0 ? Math.min(item.quantity, latest.stock) : item.quantity,
            };
          })
          .filter((item) => item.quantity > 0)
      );
    };

    const unsubFirestore = subscribeToCloudCatalog(
      (snapshot) => {
        if (!active) return;
        setCloudHasData(snapshot.hasCloudData);
        setCatalogQuotaExceeded(Boolean(snapshot.quotaExceeded));
        applyProductList(snapshot.products);
        if (snapshot.settings) {
          setStoreSettings(snapshot.settings);
        }
        setProductsLoading(false);
      },
      {
        skipNetworkDuringQuietHours: !onAdminRoute,
        onFetchingStart: () => {
          if (active) setProductsLoading(true);
        },
      }
    );

    return () => {
      active = false;
      unsubFirestore();
    };
  }, [onAdminRoute, isQuietHours]);

  // Open product modal automatically when visiting a shared ?product=<id> link
  useEffect(() => {
    if (isQuietHours || deepLinkChecked || productsLoading || products.length === 0) return;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const sharedProductId = params.get('product');
      if (sharedProductId) {
        const match = products.find((p) => p.id === sharedProductId && p.active);
        if (match) {
          setSelectedProduct(match);
        }
      }
    }
    setDeepLinkChecked(true);
  }, [deepLinkChecked, productsLoading, products]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const handleHeaderSearchChange = useCallback((query: string) => {
    setSearchQuery(query);
    if (query.trim().length > 0) {
      setActiveView('storefront');
    }
  }, []);

  const handleOpenProduct = useCallback((prod: Product) => {
    setSelectedProduct(prod);
    if (typeof window !== 'undefined') {
      const nextUrl = `${window.location.pathname}?product=${encodeURIComponent(prod.id)}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, []);

  const handleCloseProduct = useCallback(() => {
    setSelectedProduct(null);
    if (typeof window !== 'undefined' && window.location.search.includes('product=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const handleFooterCategorySelect = useCallback((cat: ProductCategory | 'all') => {
    setSelectedCategory(cat);
    setActiveView('storefront');
    setTimeout(() => {
      document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }, []);

  const refreshAdminCatalog = useCallback(
    async (patch?: CatalogMutationPatch) => {
      if (patch?.type === 'upsert_product') {
        const normalized = normalizeProductRecord(patch.product.id, patch.product);
        setAdminProducts((prev) => {
          const exists = prev.some((p) => p.id === normalized.id);
          const nextAll = exists
            ? prev.map((p) =>
                p.id === normalized.id
                  ? { ...normalized, createdAt: normalized.createdAt || p.createdAt }
                  : p
              )
            : [normalized, ...prev];
          setProducts(nextAll.filter((p) => p.active));
          persistCloudCatalogSnapshot({
            products: nextAll,
            settings: storeSettings,
            hasCloudData: true,
          });
          return nextAll;
        });
        setCloudHasData(true);
        return;
      }

      if (patch?.type === 'delete_product') {
        setAdminProducts((prev) => {
          const nextAll = prev.filter((p) => p.id !== patch.productId);
          setProducts(nextAll.filter((p) => p.active));
          persistCloudCatalogSnapshot({
            products: nextAll,
            settings: storeSettings,
            hasCloudData: nextAll.length > 0 || Boolean(storeSettings),
          });
          return nextAll;
        });
        return;
      }

      if (patch?.type === 'update_settings') {
        setStoreSettings(patch.settings);
        setCloudHasData(true);
        persistCloudCatalogSnapshot({
          products: adminProducts,
          settings: patch.settings,
          hasCloudData: true,
        });
        return;
      }

      if (patch?.type === 'refresh_remote' && !patch.force) {
        return;
      }

      invalidateCloudCatalogCache();
      const snapshot = await fetchCloudCatalogSnapshot({ bypassCache: true });
      setCloudHasData(snapshot.hasCloudData);
      setCatalogQuotaExceeded(Boolean(snapshot.quotaExceeded));
      const normalizedAll = snapshot.products.map((item) =>
        normalizeProductRecord(item.id, item)
      );
      setAdminProducts(normalizedAll);
      setProducts(normalizedAll.filter((p) => p.active));
      if (snapshot.settings) {
        setStoreSettings(snapshot.settings);
      }
    },
    [adminProducts, storeSettings]
  );

  const cleanPasswordInput = (raw: string) =>
    raw.replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '').trim();

  const handlePasswordLogin = useCallback(async (password: string) => {
    const cleanPassword = cleanPasswordInput(password);
    let endpointAvailable = false;

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: cleanPassword }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json') && res.status !== 404) {
        endpointAvailable = true;
        const data = (await res.json().catch(() => ({}))) as {
          token?: string;
          error?: string;
        };
        if (!res.ok || !data.token) {
          throw new Error(
            data.error || 'Incorrect administrator password. Please try again.'
          );
        }
        setAdminToken(data.token);
        return;
      }
    } catch (err) {
      if (endpointAvailable && err instanceof Error) {
        throw err;
      }
    }

    // Fallback for pure-static hosting (e.g. Netlify static site without backend server):
    // Verify via Web Crypto PBKDF2-SHA256 digest & Firestore owner credential when signed in.
    const staticOk = await verifyStaticHostAdminPassword(cleanPassword);
    if (!staticOk) {
      throw new Error('Incorrect administrator password. Please try again.');
    }
    setAdminToken('static-verified-session');
  }, []);

  const handleGoogleOwnerLogin = useCallback(async () => {
    let user;
    try {
      user = await connectCloudAdminWithGoogle();
    } catch (err) {
      throw new Error(
        parseFirestoreErrorMessage(
          err,
          'Could not sign in with the store owner Google account.'
        )
      );
    }
    const idToken = await user.getIdToken(true);
    try {
      const res = await fetch('/api/admin/google-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = (await res.json().catch(() => ({}))) as {
          token?: string;
          error?: string;
        };
        if (res.ok && data.token) {
          setAdminToken(data.token);
          return;
        }
        if (!res.ok && res.status !== 404) {
          throw new Error(data.error || 'Google owner verification failed.');
        }
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('Google owner')) {
        throw err;
      }
    }
    // Fallback when static preview host lacks /api routes: Firebase Auth already verified owner email
    setAdminToken('firebase-owner-session');
  }, []);

  const handleChangePasswordWithCurrent = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const cleanCurrent = cleanPasswordInput(currentPassword);
      const cleanNew = cleanPasswordInput(newPassword);

      let backendHandled = false;
      try {
        const loginRes = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: cleanCurrent }),
        });
        const loginCt = loginRes.headers.get('content-type') || '';
        if (loginCt.includes('application/json') && loginRes.status !== 404) {
          const loginData = (await loginRes.json().catch(() => ({}))) as {
            token?: string;
            error?: string;
          };
          if (!loginRes.ok || !loginData.token) {
            backendHandled = true;
            throw new Error(
              loginData.error || 'Current password is incorrect.'
            );
          }

          const changeRes = await fetch('/api/admin/change-password', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${loginData.token}`,
            },
            body: JSON.stringify({
              currentPassword: cleanCurrent,
              newPassword: cleanNew,
            }),
          });
          const changeCt = changeRes.headers.get('content-type') || '';
          if (changeCt.includes('application/json') && changeRes.status !== 404) {
            backendHandled = true;
            const changeData = (await changeRes.json().catch(() => ({}))) as {
              token?: string;
              error?: string;
            };
            if (!changeRes.ok || !changeData.token) {
              throw new Error(
                changeData.error || 'Failed to update administrator password.'
              );
            }
            // Mirror hashed PBKDF2 credential for static fallback consistency
            await updateStaticHostPasswordWithCurrent(cleanCurrent, cleanNew).catch(
              () => undefined
            );
            setAdminToken(changeData.token);
            setToast({
              title: 'Admin Password Updated',
              body: 'Your new administrator password is saved and active.',
            });
            return;
          }
        }
      } catch (err) {
        if (backendHandled && err instanceof Error) {
          throw err;
        }
      }

      await updateStaticHostPasswordWithCurrent(cleanCurrent, cleanNew);
      setAdminToken('static-verified-session');
      setToast({
        title: 'Admin Password Updated',
        body: 'Your new administrator password is saved and active.',
      });
    },
    []
  );

  const handleResetPasswordWithGoogle = useCallback(async (newPassword: string) => {
    const cleanNew = cleanPasswordInput(newPassword);
    const result = await saveCloudAdminPasswordCredential(cleanNew);
    setAdminToken(result.newToken || 'firebase-owner-session');
    setToast({
      title: 'Admin Password Changed',
      body: 'Your new password hash has been saved in Firestore and Admin is unlocked.',
    });
  }, []);

  const handleAdminSignOut = useCallback(() => {
    setAdminToken(null);
  }, []);

  const handleToggleWishlist = useCallback((productId: string) => {
    setWishlistIds((prev) => {
      const next = new Set(prev);
      if (next.has(productId)) {
        next.delete(productId);
        setToast({
          title: 'Removed from Wishlist',
          body: 'Item has been removed from your saved wishlist.',
        });
      } else {
        next.add(productId);
        setToast({
          title: 'Saved to Wishlist',
          body: 'Item bookmarked in your browser for quick access.',
        });
      }
      return next;
    });
  }, []);

  const handleAddToCart = useCallback(
    (
      product: Product,
      size?: string,
      color?: string,
      qty = 1,
      openCheckout = true
    ) => {
      if (product.stock <= 0 || qty <= 0) {
        setToast({
          title: 'Out of Stock',
          body: `${product.name} is currently out of stock.`,
        });
        return;
      }
      const chosenSize = size || product.sizes?.[0] || 'Standard';
      const chosenColor =
        color || product.colors?.[0] || product.variants?.[0] || 'Default';
      setCart((prev) => {
        const idx = prev.findIndex(
          (i) =>
            i.product.id === product.id &&
            i.size === chosenSize &&
            i.color === chosenColor
        );
        if (idx >= 0) {
          const updated = [...prev];
          const nextQty = Math.min(product.stock, updated[idx].quantity + qty);
          updated[idx] = { ...updated[idx], product, quantity: nextQty };
          return updated;
        }
        return [
          ...prev,
          {
            product,
            variant: `${chosenSize} / ${chosenColor}`,
            size: chosenSize,
            color: chosenColor,
            quantity: Math.max(1, Math.min(product.stock, qty)),
          },
        ];
      });
      setCartAddedPulse((prev) => prev + 1);
      if (openCheckout) {
        setCartOpen(true);
      } else {
        setToast({
          title: 'Added to Shopping Bag',
          body: `${product.name} has been added to your bag.`,
        });
      }
    },
    []
  );

  const handleUpdateCartQty = useCallback(
    (productId: string, size: string, color: string, delta: number) => {
      setCart((prev) =>
        prev
          .map((item) => {
            if (
              item.product.id !== productId ||
              item.size !== size ||
              item.color !== color
            ) {
              return item;
            }
            const nextQty = item.quantity + delta;
            if (nextQty <= 0) return null;
            return {
              ...item,
              quantity: Math.min(item.product.stock, nextQty),
            };
          })
          .filter((i): i is CartItem => i !== null)
      );
    },
    []
  );

  const handleRemoveCartItem = useCallback(
    (productId: string, size: string, color: string) => {
      setCart((prev) =>
        prev.filter(
          (item) =>
            !(
              item.product.id === productId &&
              item.size === size &&
              item.color === color
            )
        )
      );
    },
    []
  );

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const brandName = storeSettings?.storeName || 'DreamMart';

  const floatingWhatsAppUrl = useMemo(() => {
    const intlNumber =
      toWhatsAppInternationalNumber(storeSettings?.storeContactNumber || '') ||
      toWhatsAppInternationalNumber(storeSettings?.whatsappNumber || '') ||
      toWhatsAppInternationalNumber(DEFAULT_WHATSAPP_NUMBER) ||
      '8801336729379';
    const prefilledMessage = `Hello ${brandName}! I would like to ask about a product and placing an order.`;
    return `https://wa.me/${intlNumber}?text=${encodeURIComponent(prefilledMessage)}`;
  }, [storeSettings, brandName]);

  // Dynamically sync page title, meta description, OpenGraph, Twitter Card, canonical URL, and JSON-LD
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const defaultTitle = `${brandName} — Curated WhatsApp-First Lifestyle Store`;
    const defaultDesc =
      'Shop 13 curated fashion, winter, home, electronics, and gift categories with instant WhatsApp ordering and nationwide cash-on-delivery across Bangladesh.';
    const metaTitle = storeSettings?.seoTitle?.trim() || defaultTitle;
    const metaDesc = storeSettings?.seoDescription?.trim() || defaultDesc;
    const effectiveLogo = storeSettings?.storeLogoUrl?.trim() || DEFAULT_STORE_LOGO_URL;
    const ogImage = storeSettings?.ogImageUrl?.trim() || effectiveLogo;
    const canonicalUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : '';

    document.title = metaTitle;

    const upsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let el = document.head.querySelector<HTMLMetaElement>(
        `meta[${attr}="${key}"]`
      );
      if (!content) {
        if (el) el.remove();
        return;
      }
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    upsertMeta('name', 'description', metaDesc);
    upsertMeta('property', 'og:type', 'website');
    upsertMeta('property', 'og:site_name', brandName);
    upsertMeta('property', 'og:title', metaTitle);
    upsertMeta('property', 'og:description', metaDesc);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image', ogImage);
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', metaTitle);
    upsertMeta('name', 'twitter:description', metaDesc);
    upsertMeta('name', 'twitter:image', ogImage);

    if (canonicalUrl) {
      let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (!link) {
        link = document.createElement('link');
        link.setAttribute('rel', 'canonical');
        document.head.appendChild(link);
      }
      link.setAttribute('href', canonicalUrl);
    }

    let ldScript = document.head.querySelector<HTMLScriptElement>(
      'script#dreammart-jsonld'
    );
    if (!ldScript) {
      ldScript = document.createElement('script');
      ldScript.id = 'dreammart-jsonld';
      ldScript.type = 'application/ld+json';
      document.head.appendChild(ldScript);
    }
    const ldPayload: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Store',
      name: brandName,
      description: metaDesc,
      ...(canonicalUrl ? { url: canonicalUrl } : {}),
      ...(ogImage ? { image: ogImage } : {}),
    };
    ldScript.textContent = JSON.stringify(ldPayload);
  }, [brandName, storeSettings]);

  // Dedicated /admin portal routing
  if (onAdminRoute) {
    if (!adminToken) {
      return (
        <AdminLoginView
          onPasswordLogin={handlePasswordLogin}
          onGoogleOwnerLogin={handleGoogleOwnerLogin}
          onChangePasswordWithCurrent={handleChangePasswordWithCurrent}
          onResetPasswordWithGoogle={handleResetPasswordWithGoogle}
          onGoStorefront={() => navigatePath('/')}
        />
      );
    }

    return (
      <AdminPanelView
        adminToken={adminToken}
        products={adminProducts}
        storeSettings={storeSettings}
        cloudHasData={cloudHasData}
        catalogQuotaExceeded={catalogQuotaExceeded}
        onCatalogMutated={refreshAdminCatalog}
        onQuotaExceeded={() => setCatalogQuotaExceeded(true)}
        onTokenUpdated={setAdminToken}
        onSignOut={handleAdminSignOut}
        onSessionExpired={handleAdminSignOut}
        onGoStorefront={() => navigatePath('/')}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-zinc-900 overflow-x-clip max-w-full">
      <Header
        activeView={activeView}
        onNavigate={setActiveView}
        searchQuery={searchQuery}
        onSearchChange={handleHeaderSearchChange}
        cartCount={cartCount}
        cartAddedPulse={cartAddedPulse}
        wishlistCount={wishlistIds.size}
        onOpenCart={() => setCartOpen(true)}
        whatsappChatUrl={floatingWhatsAppUrl}
        storeName={brandName}
        storeLogoUrl={storeSettings?.storeLogoUrl?.trim() || DEFAULT_STORE_LOGO_URL}
        insideDhakaCharge={storeSettings?.insideDhakaCharge}
        subDhakaCharge={storeSettings?.subDhakaCharge}
        outsideDhakaCharge={storeSettings?.outsideDhakaCharge}
      />

      <main className="flex-1">
        <AnimatePresence mode="wait">
          {activeView === 'storefront' && (
            <motion.div
              key="view-storefront"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            >
              <StorefrontView
                products={isQuietHours ? [] : products}
                loading={isQuietHours ? false : productsLoading}
                quotaExceeded={catalogQuotaExceeded}
                quietHoursHidden={isQuietHours}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                selectedCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
                wishlistIds={wishlistIds}
                ratingsMap={ratingsMap}
                storeSettings={storeSettings}
                onToggleWishlist={handleToggleWishlist}
                onAddToCart={handleAddToCart}
                onOpenProduct={handleOpenProduct}
                onQuickView={setQuickViewProduct}
              />
            </motion.div>
          )}

          {activeView === 'wishlist' && (
            <motion.div
              key="view-wishlist"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            >
              <WishlistView
                products={isQuietHours ? [] : products}
                quietHoursHidden={isQuietHours}
                wishlistIds={wishlistIds}
                onToggleWishlist={handleToggleWishlist}
                onAddToCart={handleAddToCart}
                onOpenProduct={handleOpenProduct}
                onQuickView={setQuickViewProduct}
                onBrowseCatalog={() => setActiveView('storefront')}
              />
            </motion.div>
          )}

          {activeView === 'tracking' && (
            <motion.div
              key="view-tracking"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            >
              <OrderTrackingView
                localDrafts={localDrafts}
                storeSettings={storeSettings}
                onUpdateDraftStatus={(draftId: string, nextStatus: LocalOrderStatus) => {
                  const nowIso = new Date().toISOString();
                  setLocalDrafts((prev) =>
                    prev.map((d) =>
                      d.id === draftId
                        ? { ...d, status: nextStatus, statusUpdatedAtIso: nowIso }
                        : d
                    )
                  );
                }}
                onBrowseCatalog={() => setActiveView('storefront')}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Distinct Black-Background Sequential 4-Tier Footer */}
      <motion.footer
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.08 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="bg-black text-zinc-100 border-t border-zinc-800 mt-auto"
      >
        <div className="max-w-[1400px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-10 pb-16 sm:pt-14 sm:pb-16 space-y-8 sm:space-y-10">
          {/* Tier 1: Sequential 4-Column Storefront Directory */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-7 sm:gap-8">
            {/* Column 1: Brand & Mission */}
            <div className="md:col-span-4 space-y-3 min-w-0">
              <div className="inline-flex items-center gap-3">
                <motion.div
                  whileHover={{ scale: 1.07, rotate: 4 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 20 }}
                  className="w-11 h-11 rounded-full overflow-hidden border border-white/20 shadow-md shrink-0 bg-[#E6F4F3] flex items-center justify-center"
                >
                  <img
                    src={storeSettings?.storeLogoUrl?.trim() || DEFAULT_STORE_LOGO_URL}
                    alt={brandName}
                    referrerPolicy="no-referrer"
                    className={
                      (storeSettings?.storeLogoUrl?.trim() || DEFAULT_STORE_LOGO_URL) ===
                      DEFAULT_STORE_LOGO_URL
                        ? 'w-full h-full object-cover scale-[1.36]'
                        : 'w-full h-full object-cover'
                    }
                  />
                </motion.div>
                <span className="font-display text-2xl font-bold text-[#F89F8D] block tracking-wide">
                  {brandName}
                </span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed max-w-sm tracking-wide">
                Curated apparel and everyday essentials across 13 specialized collections—powered exclusively by fast, transparent WhatsApp ordering and Cash on Delivery across Bangladesh.
              </p>
              <p className="text-xs text-zinc-500">
                {storeSettings?.storeAddress || 'Dhaka, Bangladesh'}
              </p>
            </div>

            {/* Column 2: Quick Navigation */}
            <div className="md:col-span-2 space-y-3 min-w-0">
              <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                01. Navigation
              </h3>
              <ul className="space-y-2.5 text-xs text-zinc-400">
                <li>
                  <button
                    type="button"
                    onClick={() => handleFooterCategorySelect('all')}
                    className="hover:text-[#F89F8D] transition-colors cursor-pointer"
                  >
                    Shop All Products
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveView('wishlist');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="hover:text-[#F89F8D] transition-colors cursor-pointer"
                  >
                    My Wishlist
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveView('tracking');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="hover:text-[#F89F8D] transition-colors cursor-pointer"
                  >
                    Order Guide &amp; Updates
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setCartOpen(true)}
                    className="text-[#F89F8D] hover:text-white font-semibold transition-colors cursor-pointer"
                  >
                    Open Shopping Bag
                  </button>
                </li>
              </ul>
            </div>

            {/* Column 3: Popular Categories */}
            <div className="md:col-span-3 space-y-3 min-w-0">
              <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                02. Categories
              </h3>
              <ul className="grid grid-cols-2 gap-x-3 sm:gap-x-4 gap-y-2.5 text-xs text-zinc-400">
                {FIXED_CATEGORIES.slice(0, 8).map((cat) => (
                  <li key={cat} className="min-w-0">
                    <button
                      type="button"
                      onClick={() => handleFooterCategorySelect(cat)}
                      className="hover:text-[#F89F8D] transition-colors text-left truncate max-w-full cursor-pointer"
                    >
                      {CATEGORY_LABELS[cat]}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Column 4: Delivery Zones & Support */}
            <div className="md:col-span-3 space-y-3 min-w-0">
              <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                03. Delivery &amp; Support
              </h3>
              <ul className="space-y-2.5 text-xs text-zinc-400 tabular-nums">
                <li className="flex justify-between">
                  <span>Inside Dhaka City</span>
                  <span className="font-mono font-semibold text-white">
                    {storeSettings?.insideDhakaCharge ?? 80} BDT
                  </span>
                </li>
                <li className="flex justify-between">
                  <span>Sub Dhaka</span>
                  <span className="font-mono font-semibold text-white">
                    {storeSettings?.subDhakaCharge ?? 100} BDT
                  </span>
                </li>
                <li className="flex justify-between">
                  <span>Outside Dhaka City</span>
                  <span className="font-mono font-semibold text-white">
                    {storeSettings?.outsideDhakaCharge ?? 130} BDT
                  </span>
                </li>
              </ul>
              {(storeSettings?.storeContactNumber || storeSettings?.orderContactInfo) && (
                <p className="text-[11px] text-zinc-500 pt-1">
                  {[storeSettings?.storeContactNumber, storeSettings?.orderContactInfo]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </div>
          </div>

          {/* Tier 2: Mandatory Bengali Return Policy Notice */}
          <div className="bg-zinc-900/90 border border-zinc-800 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#F89F8D] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-xs font-bold text-white uppercase tracking-wide">
                04. Return &amp; Exchange Policy
              </p>
              <p className="text-xs text-zinc-300 leading-relaxed tracking-wide">
                {RETURN_POLICY_STATEMENT_BN}
              </p>
            </div>
          </div>

          {/* Tier 3: Legal, Admin Access & Social Bar */}
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-zinc-400 pt-4 border-t border-zinc-800">
            <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-4 text-center sm:text-left">
              <p className="text-zinc-500">
                &copy; {new Date().getFullYear()} {brandName}. All rights reserved · Cash on Delivery via WhatsApp.
              </p>
              <button
                type="button"
                onClick={() => navigatePath('/admin')}
                className="inline-flex items-center justify-center px-3 py-1.5 rounded-lg border border-zinc-700/80 bg-zinc-900 text-zinc-200 hover:border-[#F89F8D] hover:text-[#F89F8D] font-medium transition-colors cursor-pointer shrink-0"
              >
                Admin
              </button>
            </div>
            {(isSafeExternalUrl(storeSettings?.facebookUrl) ||
              isSafeExternalUrl(storeSettings?.instagramUrl) ||
              isSafeExternalUrl(storeSettings?.youtubeUrl)) && (
              <div className="flex flex-wrap items-center justify-center md:justify-end gap-5 md:pr-40">
                {isSafeExternalUrl(storeSettings?.facebookUrl) && (
                  <a
                    href={storeSettings?.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-zinc-400 hover:text-[#F89F8D] transition-colors"
                  >
                    Facebook
                  </a>
                )}
                {isSafeExternalUrl(storeSettings?.instagramUrl) && (
                  <a
                    href={storeSettings?.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-zinc-400 hover:text-[#F89F8D] transition-colors"
                  >
                    Instagram
                  </a>
                )}
                {isSafeExternalUrl(storeSettings?.youtubeUrl) && (
                  <a
                    href={storeSettings?.youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-zinc-400 hover:text-[#F89F8D] transition-colors"
                  >
                    YouTube
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </motion.footer>

      <AnimatePresence>
        {quickViewProduct && (
          <QuickViewModal
            product={
              products.find((p) => p.id === quickViewProduct.id) || quickViewProduct
            }
            storeName={brandName}
            inWishlist={wishlistIds.has(quickViewProduct.id)}
            onClose={() => setQuickViewProduct(null)}
            onOpenFullDetails={(prod) => {
              setQuickViewProduct(null);
              handleOpenProduct(prod);
            }}
            onToggleWishlist={handleToggleWishlist}
            onAddToCart={handleAddToCart}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedProduct && (
          <ProductDetailModal
            product={
              products.find((p) => p.id === selectedProduct.id) || selectedProduct
            }
            storeName={brandName}
            inWishlist={wishlistIds.has(selectedProduct.id)}
            onClose={handleCloseProduct}
            onToggleWishlist={handleToggleWishlist}
            onAddToCart={handleAddToCart}
            returnPolicyText={RETURN_POLICY_STATEMENT_BN}
          />
        )}
      </AnimatePresence>

      <CartCheckoutDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        storeSettings={storeSettings}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onDraftRecorded={(draft) => {
          setLocalDrafts((prev) => [draft, ...prev].slice(0, 20));
          setToast({
            title: `WhatsApp Order #${draft.orderNumber}`,
            body: 'Your pre-filled order message opened in WhatsApp. Press Send to confirm.',
          });
        }}
      />

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-50 max-w-sm w-[calc(100%-2.5rem)] bg-[#0F5C58] text-white rounded-xl p-4 shadow-xl border border-teal-800 flex items-start gap-3"
          >
            <Bell className="w-5 h-5 text-[#F89F8D] shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold">{toast.title}</p>
              <p className="text-xs text-teal-100 mt-0.5 leading-snug">
                {toast.body}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="p-1 text-teal-200 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <MainApp />
      </ErrorBoundary>
    </MotionConfig>
  );
}
