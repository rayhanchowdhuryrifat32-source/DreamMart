import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Heart,
  LayoutGrid,
  Loader2,
  MessageCircle,
  Moon,
  Search,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  X,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CATEGORY_LABELS,
  FIXED_CATEGORIES,
  getEffectivePrice,
  Product,
  ProductCategory,
  StoreSettings,
} from '../types/ecommerce';
import { HERO_CLOTHING_SLIDES } from '../data/heroSlides';
import { formatPrice, resolveColorSwatch } from '../utils/formatters';
import { ProductVisual } from './ProductVisual';

interface StorefrontViewProps {
  products: Product[];
  loading: boolean;
  quotaExceeded?: boolean;
  quietHoursHidden?: boolean;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  selectedCategory: ProductCategory | 'all';
  onSelectCategory: (category: ProductCategory | 'all') => void;
  wishlistIds: Set<string>;
  ratingsMap: Record<string, { avg: number; count: number }>;
  storeSettings: StoreSettings | null;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (
    product: Product,
    size?: string,
    color?: string,
    quantity?: number,
    openCheckout?: boolean
  ) => void;
  onOpenProduct: (product: Product) => void;
  onQuickView: (product: Product) => void;
}

type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'stock';

const APPAREL_CATEGORIES: ProductCategory[] = [
  'gents-winter',
  'ladies-winter',
  'kids-winter',
  'boys-fashion',
  'girls-fashion',
  'baby-collection',
  'couple-combo',
];

export const StorefrontView: React.FC<StorefrontViewProps> = ({
  products,
  loading,
  quotaExceeded = false,
  quietHoursHidden = false,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onSelectCategory,
  wishlistIds,
  ratingsMap,
  storeSettings,
  onToggleWishlist,
  onAddToCart,
  onOpenProduct,
  onQuickView,
}) => {
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [mobileCols, setMobileCols] = useState<2 | 3>(2);
  const [visibleLimit, setVisibleLimit] = useState(30);
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [spotlightPaused, setSpotlightPaused] = useState(false);

  // Auto-cycle hero clothing photography smoothly
  useEffect(() => {
    const timer = setInterval(() => {
      setHeroSlideIdx((prev) => (prev + 1) % HERO_CLOTHING_SLIDES.length);
    }, 5200);
    return () => clearInterval(timer);
  }, []);

  const spotlightProducts = useMemo(() => {
    const activeItems = products.filter((p) => p.active);
    const apparelWithImages = activeItems.filter(
      (p) => Boolean(p.imageUrl) && APPAREL_CATEGORIES.includes(p.category)
    );
    const otherFeaturedWithImages = activeItems.filter(
      (p) =>
        p.featured &&
        Boolean(p.imageUrl) &&
        !APPAREL_CATEGORIES.includes(p.category)
    );
    const combined = [...apparelWithImages, ...otherFeaturedWithImages];
    if (combined.length > 0) return combined;
    const withImages = activeItems.filter((p) => Boolean(p.imageUrl));
    if (withImages.length > 0) return withImages;
    return activeItems.slice(0, 4);
  }, [products]);

  useEffect(() => {
    if (spotlightIndex >= spotlightProducts.length && spotlightProducts.length > 0) {
      setSpotlightIndex(0);
    }
  }, [spotlightIndex, spotlightProducts.length]);

  useEffect(() => {
    if (spotlightPaused || spotlightProducts.length <= 1) return;
    const timer = setInterval(() => {
      setSpotlightIndex((prev) => (prev + 1) % spotlightProducts.length);
    }, 5800);
    return () => clearInterval(timer);
  }, [spotlightPaused, spotlightProducts.length]);

  const activeSpotlight = spotlightProducts[spotlightIndex] || spotlightProducts[0];

  const deferredSearchQuery = useDeferredValue(searchQuery);

  const filteredProducts = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (!p.active) return false;
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.nameEn && p.nameEn.toLowerCase().includes(q)) ||
        CATEGORY_LABELS[p.category].toLowerCase().includes(q) ||
        (p.subcategory && p.subcategory.toLowerCase().includes(q)) ||
        (p.badge && p.badge.toLowerCase().includes(q)) ||
        p.sku.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price-asc') return getEffectivePrice(a) - getEffectivePrice(b);
      if (sortBy === 'price-desc') return getEffectivePrice(b) - getEffectivePrice(a);
      if (sortBy === 'stock') return b.stock - a.stock;
      return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
    });
  }, [products, deferredSearchQuery, selectedCategory, sortBy]);

  useEffect(() => {
    setVisibleLimit(30);
  }, [deferredSearchQuery, selectedCategory, sortBy]);

  const visibleProducts = useMemo(
    () => filteredProducts.slice(0, visibleLimit),
    [filteredProducts, visibleLimit]
  );

  const hasMoreProducts = filteredProducts.length > visibleProducts.length;

  const categories: (ProductCategory | 'all')[] = ['all', ...FIXED_CATEGORIES];

  const scrollToCatalog = () => {
    document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  const brandName = storeSettings?.storeName || 'DreamMart';
  const insideDhakaCharge = storeSettings?.insideDhakaCharge ?? 80;
  const subDhakaCharge = storeSettings?.subDhakaCharge ?? 100;
  const outsideDhakaCharge = storeSettings?.outsideDhakaCharge ?? 130;
  const currentHeroSlide = HERO_CLOTHING_SLIDES[heroSlideIdx] || HERO_CLOTHING_SLIDES[0];

  const responsiveGridClasses = `${
    mobileCols === 3 ? 'grid-cols-3 gap-2' : 'grid-cols-2 gap-2.5'
  } sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 sm:gap-5 lg:gap-6`;

  return (
    <div className="space-y-8 sm:space-y-14 pb-12 sm:pb-20">
      {/* Section 1: Animated Split Editorial Clothing Hero */}
      {!deferredSearchQuery.trim() && (
        <section className="relative border-b border-zinc-200 bg-gradient-to-b from-[#FAF8F5] to-[#F3EFE9] overflow-hidden">
          <div className="h-1 w-full bg-gradient-to-r from-[#0F5C58] via-[#D94A32] to-[#F89F8D] animate-gradient-shift" />

          {/* Subtle ambient floating glow accents */}
          <motion.div
            aria-hidden="true"
            animate={{ y: [0, -14, 0], opacity: [0.32, 0.5, 0.32] }}
            transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut', type: 'tween' }}
            className="pointer-events-none absolute -top-20 -left-24 w-72 h-72 rounded-full bg-[#0F5C58]/10 blur-3xl"
          />
          <motion.div
            aria-hidden="true"
            animate={{ y: [0, 16, 0], opacity: [0.28, 0.48, 0.28] }}
            transition={{ duration: 9.5, repeat: Infinity, ease: 'easeInOut', delay: 1, type: 'tween' }}
            className="pointer-events-none absolute -bottom-24 -right-20 w-80 h-80 rounded-full bg-[#F89F8D]/20 blur-3xl"
          />

          <div className="relative z-10 max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-10 lg:py-14">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-6 lg:gap-8 items-stretch">
              {/* Left Panel: Animated Clothing Photography + CTA Text Overlay */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                className={`${
                  !quietHoursHidden && activeSpotlight
                    ? 'md:col-span-7'
                    : 'md:col-span-12'
                } min-w-0 relative rounded-2xl overflow-hidden border border-zinc-200 min-h-[340px] sm:min-h-[420px] lg:min-h-[500px] flex flex-col justify-between shadow-sm bg-zinc-900`}
              >
                {/* Animated Ken Burns Clothing Lookbook Backdrop */}
                <AnimatePresence mode="sync">
                  <motion.img
                    key={currentHeroSlide.image}
                    src={currentHeroSlide.image}
                    alt={currentHeroSlide.caption}
                    referrerPolicy="no-referrer"
                    initial={{ opacity: 0, scale: 1.07 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{
                      opacity: { duration: 0.9, ease: 'easeInOut' },
                      scale: { duration: 5.4, ease: [0.16, 1, 0.3, 1] },
                    }}
                    className="absolute inset-0 w-full h-full object-cover will-change-transform"
                  />
                </AnimatePresence>

                {/* Measured Gradient Scrim for 4.5:1 Contrast */}
                <div className="absolute inset-0 bg-gradient-to-tr from-[#062422]/95 via-[#0F5C58]/72 to-zinc-950/35 pointer-events-none" />

                <div className="relative z-10 p-5 sm:p-8 lg:p-10 flex items-center justify-between gap-4 text-xs font-semibold text-teal-100 tracking-wide uppercase">
                  <span>{brandName} · Clothing &amp; Lifestyle</span>
                  <div className="flex items-center gap-1.5">
                    {HERO_CLOTHING_SLIDES.map((slide, idx) => (
                      <button
                        key={slide.image}
                        type="button"
                        onClick={() => setHeroSlideIdx(idx)}
                        aria-label={`View lookbook slide ${idx + 1}`}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          idx === heroSlideIdx
                            ? 'w-6 bg-[#F89F8D]'
                            : 'w-2 bg-white/45 hover:bg-white/75'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="relative z-10 p-5 sm:p-8 lg:p-10 pt-8 space-y-4 sm:space-y-5 max-w-xl">
                  <motion.p
                    key={currentHeroSlide.caption}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35 }}
                    className="text-xs font-medium text-[#F89F8D] tracking-wide"
                  >
                    {currentHeroSlide.caption}
                  </motion.p>

                  <motion.h1
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                    className="font-display text-2xl sm:text-4xl lg:text-[2.8rem] font-bold text-white leading-[1.12] [text-wrap:balance]"
                  >
                    Curated Apparel &amp; Essentials, Ordered Straight on{' '}
                    <span className="text-[#F89F8D]">WhatsApp</span>
                  </motion.h1>

                  <motion.p
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
                    className="text-xs sm:text-base text-teal-50/90 leading-relaxed max-w-md"
                  >
                    Explore tailored winter jackets, embroidered shawls, fashion sets, and home accents across 13 categories. Select your delivery zone and confirm directly with our desk.
                  </motion.p>

                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    className="flex flex-wrap items-center gap-3 pt-1"
                  >
                    <motion.button
                      type="button"
                      whileHover={{ y: -2, scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={scrollToCatalog}
                      className="inline-flex items-center gap-2 px-5 sm:px-6 py-3 bg-gradient-to-r from-[#D94A32] via-[#E55B43] to-[#C03D27] animate-gradient-shift text-white text-xs sm:text-sm font-semibold rounded-xl transition-shadow cursor-pointer whitespace-nowrap shadow-md hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F89F8D]"
                    >
                      <span>Shop Collection</span>
                      <ArrowRight className="w-4 h-4" />
                    </motion.button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCategory('gents-winter');
                        scrollToCatalog();
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-3 text-xs sm:text-sm font-semibold text-white/95 hover:text-[#F89F8D] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>Winter Apparel</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </motion.div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] sm:text-xs text-teal-100/90 pt-3 border-t border-white/15 tabular-nums">
                    <span>Inside Dhaka {insideDhakaCharge} BDT</span>
                    <span aria-hidden="true">·</span>
                    <span>Sub Dhaka {subDhakaCharge} BDT</span>
                    <span aria-hidden="true">·</span>
                    <span>Outside Dhaka {outsideDhakaCharge} BDT</span>
                  </div>
                </div>
              </motion.div>

              {/* Right Panel: Animated Apparel & Featured Product Spotlight */}
              {!quietHoursHidden && activeSpotlight && (
                <motion.div
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
                  onMouseEnter={() => setSpotlightPaused(true)}
                  onMouseLeave={() => setSpotlightPaused(false)}
                  className="md:col-span-5 min-w-0 bg-white border border-zinc-200 rounded-2xl overflow-hidden flex flex-col justify-between shadow-sm"
                >
                  <div className="px-4 sm:px-6 py-3 sm:py-3.5 border-b border-zinc-100 flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#0F5C58]">
                      Product Spotlight
                    </span>
                    {spotlightProducts.length > 1 && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-mono tabular-nums text-zinc-500 mr-1">
                          {String(spotlightIndex + 1).padStart(2, '0')} /{' '}
                          {String(spotlightProducts.length).padStart(2, '0')}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setSpotlightIndex((prev) =>
                              prev === 0 ? spotlightProducts.length - 1 : prev - 1
                            )
                          }
                          aria-label="Previous spotlight product"
                          className="p-1.5 rounded-lg border border-zinc-200 text-zinc-700 hover:border-[#0F5C58] hover:text-[#0F5C58] transition-colors cursor-pointer"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSpotlightIndex((prev) =>
                              (prev + 1) % spotlightProducts.length
                            )
                          }
                          aria-label="Next spotlight product"
                          className="p-1.5 rounded-lg border border-zinc-200 text-zinc-700 hover:border-[#0F5C58] hover:text-[#0F5C58] transition-colors cursor-pointer"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="relative aspect-[4/3] md:flex-1 w-full bg-stone-100 overflow-hidden group">
                    <button
                      type="button"
                      onClick={() => onOpenProduct(activeSpotlight)}
                      className="w-full h-full block cursor-pointer"
                    >
                      <AnimatePresence mode="wait">
                        <motion.div
                          key={activeSpotlight.id}
                          initial={{ opacity: 0, x: 18, scale: 1.03 }}
                          animate={{ opacity: 1, x: 0, scale: 1 }}
                          exit={{ opacity: 0, x: -18 }}
                          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                          className="w-full h-full"
                        >
                          <ProductVisual
                            imageUrl={activeSpotlight.imageUrl}
                            svgKey={activeSpotlight.svgKey}
                            alt={activeSpotlight.name}
                            className="transition-transform duration-500 group-hover:scale-[1.04]"
                          />
                        </motion.div>
                      </AnimatePresence>
                    </button>

                    <button
                      type="button"
                      onClick={() => onQuickView(activeSpotlight)}
                      aria-label={`Quick view ${activeSpotlight.name}`}
                      className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/95 hover:bg-[#0F5C58] text-zinc-800 hover:text-white text-xs font-semibold border border-zinc-200 shadow-sm transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Quick View</span>
                    </button>
                  </div>

                  <div className="p-4 sm:p-6 space-y-3 bg-white border-t border-zinc-100">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={activeSpotlight.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.25 }}
                        className="space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                          <span className="truncate">
                            {CATEGORY_LABELS[activeSpotlight.category]}
                            {activeSpotlight.badge ? ` · ${activeSpotlight.badge}` : ` · ${activeSpotlight.sku}`}
                          </span>
                          <span className="text-[#0F5C58] font-medium shrink-0">
                            {activeSpotlight.stock > 0 ? 'In Stock' : 'Out of Stock'}
                          </span>
                        </div>

                        <div className="flex items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => onOpenProduct(activeSpotlight)}
                            className="text-left cursor-pointer group"
                          >
                            <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900 group-hover:text-[#0F5C58] transition-colors line-clamp-1">
                              {activeSpotlight.name}
                            </h2>
                          </button>
                          <div className="text-right shrink-0">
                            <p className="font-mono text-base sm:text-lg font-bold text-zinc-900 tabular-nums">
                              {formatPrice(getEffectivePrice(activeSpotlight))}
                            </p>
                            {getEffectivePrice(activeSpotlight) < activeSpotlight.price && (
                              <p className="font-mono text-xs text-zinc-400 line-through tabular-nums">
                                {formatPrice(activeSpotlight.price)}
                              </p>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    </AnimatePresence>

                    <div className="flex items-center gap-2.5 pt-1">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        disabled={activeSpotlight.stock <= 0}
                        onClick={() =>
                          onAddToCart(
                            activeSpotlight,
                            activeSpotlight.sizes?.[0] || 'Standard',
                            activeSpotlight.colors?.[0] ||
                              activeSpotlight.variants?.[0] ||
                              'Default',
                            1,
                            true
                          )
                        }
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-gradient-to-r from-[#0F5C58] to-[#13746F] hover:from-[#0B4643] hover:to-[#0F5C58] text-white text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer disabled:opacity-40 whitespace-nowrap"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        <span>Buy Now</span>
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        onClick={() => onQuickView(activeSpotlight)}
                        className="px-4 py-2.5 border border-zinc-200 hover:border-[#D94A32] hover:text-[#D94A32] text-zinc-700 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Quick View
                      </motion.button>
                    </div>
                  </div>
                </motion.div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Section 2: Animated Filter Toolbar + 13 Categories + 2-Col Mobile / 4+ Col Desktop Grid */}
      <section
        id="catalog-section"
        className={`max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 space-y-5 sm:space-y-7 ${
          deferredSearchQuery.trim() ? 'pt-6 sm:pt-8' : ''
        }`}
      >
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="bg-white border border-zinc-200 rounded-2xl p-3.5 sm:p-5 space-y-3.5 sm:space-y-4 shadow-2xs relative overflow-hidden"
        >
          <div className="absolute top-0 inset-x-0 h-0.5 bg-gradient-to-r from-[#0F5C58] via-[#D94A32] to-[#F89F8D] animate-gradient-shift" />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="relative flex-1 max-w-xl">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search by product name, category, or SKU..."
                aria-label="Search catalog products"
                className="w-full pl-9 pr-9 py-2 sm:py-2.5 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-xs sm:text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#0F5C58] focus:bg-white transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 min-w-0">
              {/* Mobile 2-Column / 3-Column Density Switcher */}
              <div
                className="sm:hidden inline-flex items-center gap-1 p-1 bg-[#FAF8F5] border border-zinc-200 rounded-lg shrink-0"
                role="group"
                aria-label="Mobile grid columns"
              >
                <LayoutGrid className="w-3.5 h-3.5 text-zinc-500 ml-1 mr-0.5" />
                <button
                  type="button"
                  onClick={() => setMobileCols(2)}
                  className={`px-2 py-1 text-[11px] font-semibold rounded transition-colors cursor-pointer tabular-nums ${
                    mobileCols === 2
                      ? 'bg-[#0F5C58] text-white'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  2 Col
                </button>
                <button
                  type="button"
                  onClick={() => setMobileCols(3)}
                  className={`px-2 py-1 text-[11px] font-semibold rounded transition-colors cursor-pointer tabular-nums ${
                    mobileCols === 3
                      ? 'bg-[#0F5C58] text-white'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  3 Col
                </button>
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort products"
                className="min-w-0 max-w-full px-3 py-2 sm:py-2.5 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-xs sm:text-sm text-zinc-800 focus:outline-none focus:border-[#0F5C58] cursor-pointer"
              >
                <option value="featured">Featured Collection</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="stock">Availability</option>
              </select>
            </div>
          </div>

          {/* 13 Product Categories Filter Bar (Wrapped cleanly across all screens—zero sideways scroll) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-zinc-100">
            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#FAF8F5] rounded-xl min-w-0 max-w-full">
              {categories.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onSelectCategory(cat)}
                    className={`relative px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'text-white font-semibold'
                        : 'text-zinc-600 hover:text-[#D94A32] hover:bg-white/80'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="active-category-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 bg-gradient-to-r from-[#0F5C58] via-[#13746F] to-[#D94A32] animate-gradient-shift rounded-lg shadow-2xs"
                      />
                    )}
                    <span className="relative z-10">{CATEGORY_LABELS[cat]}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] sm:text-xs text-zinc-500 tabular-nums shrink-0 font-medium px-1">
              {quietHoursHidden
                ? 'Storefront paused'
                : loading
                ? 'Loading products...'
                : visibleProducts.length < filteredProducts.length
                ? `Showing ${visibleProducts.length} of ${filteredProducts.length} Products`
                : `${filteredProducts.length} ${
                    filteredProducts.length === 1 ? 'Product' : 'Products'
                  }`}
            </p>
          </div>
        </motion.div>

        {/* Product Grid: 2 Columns Mobile, 3 Columns Tablet, 4+ Columns Larger Desktop */}
        {quietHoursHidden ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white border border-zinc-200 rounded-2xl py-14 px-6 text-center space-y-3"
          >
            <div className="w-12 h-12 rounded-full bg-teal-50 border border-teal-200 text-[#0F5C58] flex items-center justify-center mx-auto">
              <Moon className="w-6 h-6" />
            </div>
            <p className="text-base sm:text-lg font-bold text-zinc-900">
              Storefront Paused for Night Hours (1:00 AM – 7:00 AM BST)
            </p>
            <p className="text-sm text-zinc-600 max-w-lg mx-auto leading-relaxed">
              Product display is temporarily hidden between 1:00 AM and 7:00 AM Bangladesh Time. Please come back between 7:00 AM and 1:00 AM BST to browse and order.
            </p>
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAF8F5] border border-zinc-200 text-xs font-medium text-zinc-700">
              <Clock className="w-3.5 h-3.5 text-[#0F5C58]" />
              <span>Active Storefront Hours: 7:00 AM – 1:00 AM (Bangladesh Time)</span>
            </div>
          </motion.div>
        ) : loading ? (
          <div className="space-y-4">
            <div className="flex items-center justify-center gap-2 text-xs sm:text-sm font-medium text-[#0F5C58] py-1">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading products from catalog...</span>
            </div>
            <div className={`grid ${responsiveGridClasses}`}>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((idx) => (
                <div
                  key={idx}
                  className="bg-white border border-zinc-200 rounded-xl overflow-hidden animate-pulse"
                >
                  <div className="aspect-[4/3] bg-zinc-100" />
                  <div className="p-3 sm:p-4 space-y-2.5">
                    <div className="h-2.5 bg-zinc-100 rounded w-1/3" />
                    <div className="h-4 bg-zinc-100 rounded w-3/4" />
                    <div className="h-3.5 bg-zinc-100 rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : filteredProducts.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white border border-zinc-200 rounded-2xl py-14 px-6 text-center space-y-3"
          >
            {products.length === 0 ? (
              quotaExceeded ? (
                <>
                  <p className="text-base font-semibold text-zinc-900">
                    Store catalog is temporarily unavailable
                  </p>
                  <p className="text-sm text-zinc-600 max-w-lg mx-auto">
                    Your saved products are safe in the database, but today&apos;s free database read quota has been reached. They will load again once the daily quota resets (midnight Pacific Time) or after upgrading the Firebase database plan.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-base font-semibold text-zinc-900">
                    No products in the store yet
                  </p>
                  <p className="text-sm text-zinc-500">
                    Products published in the Admin Control Panel will appear here dynamically from the live database.
                  </p>
                </>
              )
            ) : (
              <>
                <p className="text-base font-semibold text-zinc-900">
                  No products matched your current search or filter
                </p>
                <p className="text-sm text-zinc-500">
                  Try selecting a different category or clearing your search query.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    onSelectCategory('all');
                  }}
                  className="mt-2 px-4 py-2 bg-[#0F5C58] text-white text-xs font-semibold rounded-lg hover:bg-[#0B4643] transition-colors cursor-pointer"
                >
                  Reset All Filters
                </button>
              </>
            )}
          </motion.div>
        ) : (
          <>
          {quotaExceeded && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="font-medium">
                Showing {products.length} cached products — Firestore daily free read quota is reached for today. Remaining products will load automatically after the daily quota resets or once the database plan is upgraded.
              </span>
            </div>
          )}
          <div
            key={`${selectedCategory}-${sortBy}`}
            className={`grid ${responsiveGridClasses}`}
          >
            {visibleProducts.map((product, idx) => {
              const inWishlist = wishlistIds.has(product.id);
              const ratingInfo = ratingsMap[product.id];
              const outOfStock = product.stock <= 0;
              const defaultSize = product.sizes?.[0] || 'Standard';
              const defaultColor =
                product.colors?.[0] || product.variants?.[0] || 'Default';
              const effectivePrice = getEffectivePrice(product);
              const hasDiscount = effectivePrice < product.price;
              const compactThree = mobileCols === 3;
              const swatchColors = product.colors?.slice(0, 4) || [];
              const staggerDelay = (idx % 8) * 0.025;

              return (
                <motion.article
                  key={product.id}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.04 }}
                  transition={{
                    duration: 0.28,
                    delay: staggerDelay,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  whileHover={{
                    y: -4,
                    transition: { duration: 0.2, ease: 'easeOut' },
                  }}
                  className="group min-w-0 bg-white border border-zinc-200 hover:border-[#0F5C58]/55 rounded-xl overflow-hidden flex flex-col transition-colors transition-shadow duration-300 ease-out hover:shadow-[0_14px_30px_-10px_rgba(15,92,88,0.18)] will-change-transform"
                >
                  <div className="relative aspect-[4/3] bg-stone-100 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => onOpenProduct(product)}
                      className="w-full h-full block text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0F5C58]"
                    >
                      <ProductVisual
                        imageUrl={product.imageUrl}
                        svgKey={product.svgKey}
                        alt={product.name}
                        className="transition-transform duration-500 ease-out group-hover:scale-[1.06] will-change-transform"
                      />
                      {/* Animated Color Wash Overlay on Hover */}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0F5C58]/40 via-transparent to-[#D94A32]/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
                    </button>

                    {product.badge && (
                      <span
                        className={`absolute top-2 left-2 sm:top-2.5 sm:left-2.5 px-1.5 sm:px-2 py-0.5 rounded-md bg-[#D94A32] text-white font-semibold uppercase tracking-wide shadow-xs pointer-events-none truncate max-w-[65%] ${
                          compactThree ? 'text-[8px] sm:text-[10px]' : 'text-[9px] sm:text-[10px]'
                        }`}
                      >
                        {product.badge}
                      </span>
                    )}

                    {/* Desktop Hover Quick View Reveal */}
                    <button
                      type="button"
                      onClick={() => onQuickView(product)}
                      className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/95 hover:bg-[#D94A32] text-zinc-900 hover:text-white text-xs font-semibold shadow-sm border border-zinc-200/80 absolute bottom-2.5 left-1/2 -translate-x-1/2 translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-200 whitespace-nowrap cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Quick View</span>
                    </button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.85 }}
                      animate={{ scale: inWishlist ? [1, 1.2, 1] : 1 }}
                      transition={{ duration: 0.22, type: 'tween', ease: 'easeOut' }}
                      onClick={() => onToggleWishlist(product.id)}
                      aria-label={
                        inWishlist ? 'Remove from wishlist' : 'Save to wishlist'
                      }
                      className={`absolute top-2 right-2 sm:top-2.5 sm:right-2.5 p-1.5 sm:p-2 rounded-lg border transition-colors cursor-pointer ${
                        inWishlist
                          ? 'bg-[#D94A32] text-white border-[#D94A32]'
                          : 'bg-white/95 text-zinc-700 border-zinc-200 hover:bg-white hover:text-[#D94A32]'
                      }`}
                    >
                      <Heart
                        className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                          inWishlist ? 'fill-current' : ''
                        }`}
                      />
                    </motion.button>
                  </div>

                    <div
                      className={`${
                        compactThree
                          ? 'p-2 sm:p-4 gap-1.5 sm:gap-3'
                          : 'p-2.5 sm:p-4 gap-2 sm:gap-3.5'
                      } flex-1 flex flex-col justify-between min-w-0`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center justify-between gap-1.5 text-[10px] sm:text-xs text-zinc-500 min-w-0">
                          <span className="truncate">
                            {CATEGORY_LABELS[product.category]}
                          </span>
                          <span
                            className={`tabular-nums shrink-0 font-medium ${
                              compactThree ? 'hidden sm:inline' : ''
                            } ${
                              outOfStock
                                ? 'text-red-600'
                                : product.stock <= 5
                                ? 'text-amber-700'
                                : 'text-[#0F5C58]'
                            }`}
                          >
                            {outOfStock
                              ? 'Sold Out'
                              : product.stock <= 5
                              ? `${product.stock} left`
                              : 'In Stock'}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => onOpenProduct(product)}
                          className="text-left block w-full cursor-pointer min-w-0"
                        >
                          <h3
                            className={`${
                              compactThree
                                ? 'text-[11px] sm:text-sm'
                                : 'text-xs sm:text-sm lg:text-[15px]'
                            } font-semibold text-zinc-900 group-hover:text-[#0F5C58] transition-colors line-clamp-1`}
                          >
                            {product.name}
                          </h3>
                        </button>

                        <div className="flex items-center justify-between gap-1 pt-0.5 min-w-0">
                          <div className="flex flex-wrap items-baseline gap-1 sm:gap-1.5 min-w-0">
                            <span
                              className={`${
                                compactThree
                                  ? 'text-[11px] sm:text-sm'
                                  : 'text-xs sm:text-[15px]'
                              } font-bold text-zinc-900 tabular-nums font-mono`}
                            >
                              {formatPrice(effectivePrice)}
                            </span>
                            {hasDiscount && (
                              <span
                                className={`${
                                  compactThree
                                    ? 'hidden sm:inline'
                                    : 'text-[10px] sm:text-xs'
                                } text-zinc-400 line-through tabular-nums font-mono`}
                              >
                                {formatPrice(product.price)}
                              </span>
                            )}
                          </div>

                          {/* Color Swatch Preview Dots */}
                          {swatchColors.length > 0 ? (
                            <div
                              className={`${
                                compactThree ? 'hidden sm:flex' : 'hidden xs:flex sm:flex'
                              } items-center gap-1 shrink-0`}
                              aria-label="Available colors"
                            >
                              {swatchColors.map((col) => (
                                <span
                                  key={col}
                                  title={col}
                                  className="w-2.5 h-2.5 rounded-full border border-black/15 transition-transform duration-200 group-hover:scale-110"
                                  style={{ backgroundColor: resolveColorSwatch(col) }}
                                />
                              ))}
                            </div>
                          ) : ratingInfo && ratingInfo.count > 0 ? (
                            <span className="hidden sm:inline-flex items-center gap-1 text-xs text-zinc-600 tabular-nums shrink-0">
                              <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                              <span>{ratingInfo.avg.toFixed(1)}</span>
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 sm:gap-1.5 pt-2 border-t border-zinc-100 min-w-0">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          disabled={outOfStock}
                          onClick={() =>
                            onAddToCart(
                              product,
                              defaultSize,
                              defaultColor,
                              1,
                              true
                            )
                          }
                          className={`flex-1 min-w-0 inline-flex items-center justify-center gap-1 ${
                            compactThree
                              ? 'px-1.5 py-1.5 text-[10px] sm:px-2.5 sm:py-2 sm:text-xs'
                              : 'px-2 py-1.5 text-[11px] sm:px-3 sm:py-2 sm:text-xs'
                          } font-semibold rounded-lg transition-all whitespace-nowrap ${
                            outOfStock
                              ? 'bg-zinc-100 text-zinc-400 cursor-not-allowed'
                              : 'bg-[#0F5C58] hover:bg-gradient-to-r hover:from-[#0F5C58] hover:to-[#D94A32] text-white cursor-pointer'
                          }`}
                        >
                          <Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                          <span className="truncate">{outOfStock ? 'Sold Out' : 'Buy Now'}</span>
                        </motion.button>

                        {/* Quick View Button (Always reachable on Mobile & Desktop) */}
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.92 }}
                          onClick={() => onQuickView(product)}
                          aria-label={`Quick view ${product.name}`}
                          title="Quick View"
                          className={`${
                            compactThree ? 'hidden sm:inline-flex' : 'inline-flex'
                          } p-1.5 sm:p-2 border border-zinc-200 hover:border-[#0F5C58] hover:text-[#0F5C58] hover:bg-teal-50/50 text-zinc-700 rounded-lg transition-colors cursor-pointer shrink-0`}
                        >
                          <Eye className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        </motion.button>

                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.92 }}
                          disabled={outOfStock}
                          onClick={() =>
                            onAddToCart(
                              product,
                              defaultSize,
                              defaultColor,
                              1,
                              false
                            )
                          }
                          aria-label="Add to bag"
                          title="Add to bag"
                          className={`${
                            compactThree ? 'hidden sm:inline-flex' : 'inline-flex'
                          } p-1.5 sm:p-2 border border-zinc-200 hover:border-[#D94A32] hover:text-[#D94A32] hover:bg-orange-50/50 text-zinc-700 rounded-lg transition-colors cursor-pointer disabled:opacity-40 shrink-0`}
                        >
                          <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        </motion.button>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
          </div>
          {hasMoreProducts && (
            <div className="flex flex-col items-center gap-2 pt-3">
              <p className="text-xs text-zinc-500 tabular-nums">
                Showing {visibleProducts.length} of {filteredProducts.length} products
              </p>
              <motion.button
                type="button"
                whileHover={{ y: -2, scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => setVisibleLimit((prev) => prev + 30)}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-white border border-zinc-300 hover:border-[#0F5C58] hover:text-[#0F5C58] text-zinc-900 text-xs sm:text-sm font-semibold rounded-xl transition-colors cursor-pointer shadow-2xs"
              >
                <span>
                  Show More Products ({Math.min(30, filteredProducts.length - visibleProducts.length)} more)
                </span>
                <ArrowRight className="w-4 h-4" />
              </motion.button>
            </div>
          )}
          </>
        )}
      </section>

      {/* Section 3: Animated Brand Promise & Delivery Zones Strip */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8"
      >
        <div className="bg-white border border-zinc-200 rounded-2xl p-5 sm:p-10 grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 divide-y md:divide-y-0 md:divide-x divide-zinc-200 relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-0.5 bg-gradient-to-r from-[#D94A32] via-[#F89F8D] to-[#0F5C58] animate-gradient-shift" />

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.38, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
            whileHover={{ y: -2 }}
            className="space-y-1.5 sm:space-y-2 pt-1 md:pt-0"
          >
            <p className="text-xs font-semibold text-[#D94A32] flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5" />
              <span>01 · Transparent Zone Rates</span>
            </p>
            <h3 className="text-base sm:text-lg font-bold text-zinc-900">
              Dhaka, Sub Dhaka & Nationwide
            </h3>
            <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed tabular-nums">
              Fixed delivery charges calculated automatically at checkout: Inside Dhaka City {insideDhakaCharge} BDT, Sub Dhaka {subDhakaCharge} BDT, and Outside Dhaka City {outsideDhakaCharge} BDT.
            </p>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.38, delay: 0.13, ease: [0.16, 1, 0.3, 1] }}
            whileHover={{ y: -2 }}
            className="space-y-1.5 sm:space-y-2 pt-5 md:pt-0 md:pl-8"
          >
            <p className="text-xs font-semibold text-[#0F5C58] flex items-center gap-1.5">
              <MessageCircle className="w-3.5 h-3.5" />
              <span>02 · Zero-Friction Ordering</span>
            </p>
            <h3 className="text-base sm:text-lg font-bold text-zinc-900">
              Direct Order on WhatsApp
            </h3>
            <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
              No sign-ups or account forms. Add items to your bag, select your delivery zone, and send a complete itemized order straight to our WhatsApp desk.
            </p>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.38, delay: 0.21, ease: [0.16, 1, 0.3, 1] }}
            whileHover={{ y: -2 }}
            className="space-y-1.5 sm:space-y-2 pt-5 md:pt-0 md:pl-8"
          >
            <p className="text-xs font-semibold text-[#0F5C58] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>03 · Cash on Delivery Trust</span>
            </p>
            <h3 className="text-base sm:text-lg font-bold text-zinc-900">
              Inspect Upon Delivery
            </h3>
            <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
              Check your package in front of the delivery rider before accepting—any defective item can be returned immediately on the spot.
            </p>
          </motion.div>
        </div>
      </motion.section>
    </div>
  );
};
