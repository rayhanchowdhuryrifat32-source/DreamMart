import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Heart,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingBag,
  X,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CATEGORY_LABELS,
  getEffectivePrice,
  getProductGallery,
  Product,
  RETURN_POLICY_STATEMENT_BN,
} from '../types/ecommerce';
import { formatPrice, resolveColorSwatch } from '../utils/formatters';
import { ProductVisual } from './ProductVisual';

interface QuickViewModalProps {
  product: Product;
  storeName?: string;
  inWishlist: boolean;
  onClose: () => void;
  onOpenFullDetails: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (
    product: Product,
    size: string,
    color: string,
    quantity: number,
    openCheckout?: boolean
  ) => void;
}

export const QuickViewModal: React.FC<QuickViewModalProps> = ({
  product,
  storeName = 'DreamMart',
  inWishlist,
  onClose,
  onOpenFullDetails,
  onToggleWishlist,
  onAddToCart,
}) => {
  const galleryImages = useMemo(() => getProductGallery(product), [product]);
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  const availableSizes = useMemo(
    () => (product.sizes && product.sizes.length > 0 ? product.sizes : ['Standard']),
    [product.sizes]
  );
  const availableColors = useMemo(
    () =>
      product.colors && product.colors.length > 0
        ? product.colors
        : product.variants && product.variants.length > 0
        ? product.variants
        : ['Default'],
    [product.colors, product.variants]
  );

  const [selectedSize, setSelectedSize] = useState(availableSizes[0]);
  const [selectedColor, setSelectedColor] = useState(availableColors[0]);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    setActiveImageIdx(0);
    setSelectedSize(availableSizes[0]);
    setSelectedColor(availableColors[0]);
    setQuantity(1);
  }, [product, availableSizes, availableColors]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const outOfStock = product.stock <= 0;
  const effectivePrice = getEffectivePrice(product);
  const hasDiscount = effectivePrice < product.price;
  const activeImageUrl = galleryImages[activeImageIdx] || product.imageUrl;

  const shareToWhatsAppUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' && window.location.origin
        ? window.location.origin
        : '';
    const deepLink = origin
      ? `${origin}/?product=${encodeURIComponent(product.id)}`
      : `?product=${encodeURIComponent(product.id)}`;
    const shareText =
      `Check out this product on ${storeName}!\n\n` +
      `Product: ${product.name}\n` +
      `Category: ${CATEGORY_LABELS[product.category]}\n` +
      `Price: ${formatPrice(effectivePrice)}\n` +
      `Link: ${deepLink}`;
    return `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  }, [product, storeName, effectivePrice]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-zinc-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view: ${product.name}`}
    >
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.97 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white text-zinc-900 w-full max-w-4xl rounded-t-2xl sm:rounded-2xl border border-zinc-200 shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col"
      >
        {/* Animated Coral-to-Teal Top Accent Bar */}
        <div className="h-1 w-full bg-gradient-to-r from-[#0F5C58] via-[#D94A32] to-[#F89F8D] animate-gradient-shift shrink-0" />

        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-zinc-200 flex items-center justify-between gap-3 bg-[#FAF8F5] shrink-0">
          <div className="flex items-center gap-2 text-xs text-zinc-700 min-w-0">
            <span className="font-bold text-[#0F5C58] uppercase tracking-wider shrink-0">
              Quick View
            </span>
            <span aria-hidden="true" className="text-zinc-400">
              ·
            </span>
            <span className="truncate font-medium">
              {CATEGORY_LABELS[product.category]} · SKU: {product.sku}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick view"
            className="p-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:text-zinc-950 hover:border-zinc-300 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-7 items-start">
          {/* Image Preview Column */}
          <div className="md:col-span-5 min-w-0 md:sticky md:top-0 space-y-3">
            <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-stone-100 border border-zinc-200">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeImageUrl || product.svgKey || 'quick-visual'}
                  initial={{ opacity: 0.45, scale: 1.02 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0.45 }}
                  transition={{ duration: 0.2 }}
                  className="w-full h-full"
                >
                  <ProductVisual
                    imageUrl={activeImageUrl}
                    svgKey={product.svgKey}
                    alt={product.name}
                  />
                </motion.div>
              </AnimatePresence>
            </div>

            {galleryImages.length > 1 && (
              <div className="flex flex-wrap items-center gap-2 pb-1">
                {galleryImages.map((imgUrl, idx) => {
                  const active = idx === activeImageIdx;
                  return (
                    <button
                      key={`${imgUrl}-${idx}`}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      className={`w-14 h-12 rounded-lg overflow-hidden border transition-all shrink-0 cursor-pointer ${
                        active
                          ? 'border-[#0F5C58] ring-2 ring-[#0F5C58]/25 opacity-100'
                          : 'border-zinc-300 opacity-80 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={imgUrl}
                        alt={`${product.name} preview ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => onOpenFullDetails(product)}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#0F5C58] hover:text-[#D94A32] bg-[#FAF8F5] hover:bg-orange-50/50 border border-zinc-300 rounded-lg transition-colors cursor-pointer"
            >
              <span>View Full Details &amp; Reviews</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Interactive Variant & Purchase Column */}
          <div className="md:col-span-7 min-w-0 space-y-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className="px-2.5 py-0.5 rounded-md bg-teal-50 text-[#0F5C58] border border-teal-200 font-semibold">
                    {CATEGORY_LABELS[product.category]}
                  </span>
                  {product.subcategory && (
                    <span className="px-2.5 py-0.5 rounded-md bg-zinc-100 text-zinc-800 border border-zinc-200 font-medium">
                      {product.subcategory}
                    </span>
                  )}
                  {product.badge && (
                    <span className="px-2.5 py-0.5 rounded-md bg-[#D94A32] text-white font-semibold text-[11px] shrink-0">
                      {product.badge}
                    </span>
                  )}
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-md font-semibold tabular-nums shrink-0 border ${
                    outOfStock
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  }`}
                >
                  {outOfStock ? 'Out of Stock' : `In Stock: ${product.stock}`}
                </span>
              </div>

              <h2 className="font-display text-xl sm:text-2xl font-bold text-zinc-950 leading-snug break-words">
                {product.name}
              </h2>

              <div className="flex flex-wrap items-baseline gap-2.5 pt-0.5">
                <span className="font-mono text-xl sm:text-2xl font-bold text-zinc-950 tabular-nums">
                  {formatPrice(effectivePrice)}
                </span>
                {hasDiscount && (
                  <>
                    <span className="font-mono text-xs sm:text-sm text-zinc-500 line-through tabular-nums">
                      {formatPrice(product.price)}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-orange-50 border border-orange-200 text-xs font-bold text-[#C03D27] tabular-nums">
                      Save {Math.round(((product.price - effectivePrice) / product.price) * 100)}%
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Product Description, Specifications & Size Chart */}
            <div className="bg-[#FAF8F5] border border-zinc-200 rounded-xl p-3.5 sm:p-4 space-y-3 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-800">
                  Product Description &amp; Specifications
                </p>
                {product.description && (
                  <span className="text-[10px] font-medium text-zinc-500">
                    Scroll for full details
                  </span>
                )}
              </div>

              {product.description ? (
                <div className="max-h-[45dvh] sm:max-h-[22rem] overflow-y-auto overflow-x-auto pr-2 py-0.5 border-y border-zinc-200/70">
                  <div
                    dir="auto"
                    className="font-sans text-[13px] sm:text-sm text-zinc-900 leading-[1.75] whitespace-pre-wrap break-words [overflow-wrap:anywhere] [tab-size:4] select-text py-1.5"
                  >
                    {product.description}
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2 pt-0.5 text-xs">
                <div className="flex items-start justify-between gap-2 min-w-0">
                  <span className="text-zinc-600 shrink-0">SKU:</span>
                  <span className="font-mono font-semibold text-zinc-900 break-all text-right">
                    {product.sku}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-2 min-w-0">
                  <span className="text-zinc-600 shrink-0">Category:</span>
                  <span className="font-semibold text-zinc-900 break-words text-right">
                    {CATEGORY_LABELS[product.category]}
                  </span>
                </div>
                {product.subcategory && (
                  <div className="flex items-start justify-between gap-2 min-w-0">
                    <span className="text-zinc-600 shrink-0">Type:</span>
                    <span className="font-semibold text-zinc-900 break-words text-right">
                      {product.subcategory}
                    </span>
                  </div>
                )}
                <div className="flex items-start justify-between gap-2 min-w-0">
                  <span className="text-zinc-600 shrink-0">Sizes:</span>
                  <span className="font-semibold text-zinc-900 break-words text-right">
                    {availableSizes.join(' · ')}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-2 min-w-0">
                  <span className="text-zinc-600 shrink-0">Colors:</span>
                  <span className="font-semibold text-zinc-900 break-words text-right">
                    {availableColors.join(' · ')}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-2 min-w-0">
                  <span className="text-zinc-600 shrink-0">Availability:</span>
                  <span
                    className={`font-semibold text-right ${
                      outOfStock ? 'text-red-700' : 'text-[#0F5C58]'
                    }`}
                  >
                    {outOfStock ? 'Out of Stock' : `${product.stock} in stock`}
                  </span>
                </div>
              </div>
            </div>

            {/* Size Selector */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wide text-zinc-800">
                  Select Size
                </p>
                <span className="text-xs font-semibold text-[#0F5C58]">
                  Selected: {selectedSize}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {availableSizes.map((size) => {
                  const active = selectedSize === size;
                  return (
                    <motion.button
                      key={size}
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setSelectedSize(size)}
                      className={`min-w-[2.75rem] px-3.5 py-2 text-xs font-semibold rounded-lg border transition-all cursor-pointer break-words ${
                        active
                          ? 'bg-zinc-900 text-white border-zinc-900 shadow-xs ring-2 ring-zinc-900/15'
                          : 'bg-[#FAF8F5] text-zinc-900 border-zinc-300 hover:border-[#0F5C58] hover:bg-teal-50/50'
                      }`}
                    >
                      {size}
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* Color Selector with Swatch Animation */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wide text-zinc-800">
                  Select Color
                </p>
                <span className="text-xs font-semibold text-[#0F5C58]">
                  Selected: {selectedColor}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {availableColors.map((color) => {
                  const active = selectedColor === color;
                  return (
                    <motion.button
                      key={color}
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setSelectedColor(color)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-all cursor-pointer break-words ${
                        active
                          ? 'bg-[#0F5C58] text-white border-[#0F5C58] shadow-xs ring-2 ring-[#0F5C58]/20'
                          : 'bg-[#FAF8F5] text-zinc-900 border-zinc-300 hover:border-[#0F5C58] hover:bg-teal-50/50'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-zinc-400/70 shrink-0"
                        style={{ backgroundColor: resolveColorSwatch(color) }}
                      />
                      <span>{color}</span>
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* Actions */}
            <div className="space-y-2.5 pt-2 border-t border-zinc-200">
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                <div className="inline-flex items-center border border-zinc-300 rounded-lg bg-[#FAF8F5] shrink-0">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="p-2.5 text-zinc-800 hover:text-zinc-950 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-3 text-xs sm:text-sm font-bold text-zinc-950 tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))
                    }
                    aria-label="Increase quantity"
                    className="p-2.5 text-zinc-800 hover:text-zinc-950 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  disabled={outOfStock}
                  onClick={() => {
                    onAddToCart(
                      product,
                      selectedSize,
                      selectedColor,
                      quantity,
                      true
                    );
                    onClose();
                  }}
                  className={`flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-all whitespace-nowrap ${
                    outOfStock
                      ? 'bg-zinc-200 text-zinc-500 cursor-not-allowed'
                      : 'bg-gradient-to-r from-[#D94A32] via-[#E05A42] to-[#C03D27] animate-gradient-shift text-white cursor-pointer shadow-sm'
                  }`}
                >
                  <Zap className="w-4 h-4 shrink-0" />
                  <span>{outOfStock ? 'Out of Stock' : 'Buy Now'}</span>
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() => onToggleWishlist(product.id)}
                  aria-label={inWishlist ? 'Remove from wishlist' : 'Save to wishlist'}
                  className={`p-2.5 border rounded-lg transition-colors cursor-pointer shrink-0 ${
                    inWishlist
                      ? 'bg-[#D94A32] text-white border-[#D94A32]'
                      : 'bg-[#FAF8F5] text-zinc-800 border-zinc-300 hover:border-[#D94A32] hover:text-[#D94A32]'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${inWishlist ? 'fill-current' : ''}`} />
                </motion.button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={() => {
                    onAddToCart(
                      product,
                      selectedSize,
                      selectedColor,
                      quantity,
                      false
                    );
                    onClose();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 border border-zinc-300 bg-white hover:border-[#0F5C58] hover:text-[#0F5C58] hover:bg-teal-50/40 text-zinc-900 text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-40"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Add to Bag</span>
                </button>

                <a
                  href={shareToWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 border border-[#0F5C58] bg-teal-50 hover:bg-[#0F5C58] text-[#0F5C58] hover:text-white text-xs font-semibold rounded-lg transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share WhatsApp</span>
                </a>
              </div>
            </div>

            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-zinc-900 leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-[#0F5C58] shrink-0 mt-0.5" />
              <span>{RETURN_POLICY_STATEMENT_BN}</span>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
