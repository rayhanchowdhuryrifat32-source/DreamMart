import React, { useEffect, useMemo, useState } from 'react';
import {
  Heart,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Star,
  X,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BLUEPRINT_LIMITS,
  CATEGORY_LABELS,
  getEffectivePrice,
  getProductGallery,
  Product,
  RETURN_POLICY_STATEMENT_BN,
  Review,
} from '../types/ecommerce';
import { formatDateTime, formatPrice } from '../utils/formatters';
import {
  fetchCloudProductReviews,
  parseFirestoreErrorMessage,
  submitCloudProductReview,
} from '../services/firestoreCatalog';
import { ProductVisual } from './ProductVisual';

interface ProductDetailModalProps {
  product: Product;
  storeName?: string;
  inWishlist: boolean;
  onClose: () => void;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (
    product: Product,
    size: string,
    color: string,
    quantity: number,
    openCheckout?: boolean
  ) => void;
  returnPolicyText?: string;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  storeName = 'DreamMart',
  inWishlist,
  onClose,
  onToggleWishlist,
  onAddToCart,
  returnPolicyText,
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
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);

  const [authorName, setAuthorName] = useState(() => {
    try {
      return localStorage.getItem('dreammart_guest_reviewer_name') || '';
    } catch {
      return '';
    }
  });
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewMsg, setReviewMsg] = useState<string | null>(null);
  const [reviewErr, setReviewErr] = useState<string | null>(null);

  useEffect(() => {
    setActiveImageIdx(0);
    setSelectedSize(availableSizes[0]);
    setSelectedColor(availableColors[0]);
    setQuantity(1);
    setReviewMsg(null);
    setReviewErr(null);
  }, [product, availableSizes, availableColors]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    setReviewsLoading(true);

    const loadReviews = async () => {
      try {
        const cloudReviews = await fetchCloudProductReviews(product.id);
        if (cloudReviews.length > 0) {
          if (active) {
            setReviews(cloudReviews);
            setReviewsLoading(false);
          }
          return;
        }
        const res = await fetch(
          `/api/products/${encodeURIComponent(product.id)}/reviews`
        );
        if (!res.ok) {
          if (active) setReviewsLoading(false);
          return;
        }
        const data = (await res.json()) as { reviews?: Review[] };
        if (active) {
          setReviews(Array.isArray(data.reviews) ? data.reviews : []);
          setReviewsLoading(false);
        }
      } catch {
        if (active) setReviewsLoading(false);
      }
    };

    void loadReviews();
    return () => {
      active = false;
    };
  }, [product.id]);

  const averageRating = useMemo(() => {
    if (reviews.length === 0) return 0;
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    return sum / reviews.length;
  }, [reviews]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewMsg(null);
    setReviewErr(null);

    const cleanAuthor = authorName.trim().slice(0, BLUEPRINT_LIMITS.AUTHOR_NAME_MAX);
    const trimmed = comment.trim().slice(0, BLUEPRINT_LIMITS.REVIEW_COMMENT_MAX);

    if (cleanAuthor.length < 1) {
      setReviewErr('Please enter your name.');
      return;
    }
    if (trimmed.length < 2) {
      setReviewErr('Please write at least 2 characters for your review.');
      return;
    }

    setSubmittingReview(true);

    try {
      try {
        localStorage.setItem('dreammart_guest_reviewer_name', cleanAuthor);
      } catch {
        // ignore storage errors
      }

      let publishedReview: Review | null = null;
      try {
        publishedReview = await submitCloudProductReview(
          product.id,
          cleanAuthor,
          rating,
          trimmed
        );
      } catch {
        const res = await fetch(
          `/api/products/${encodeURIComponent(product.id)}/reviews`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              authorName: cleanAuthor,
              rating,
              comment: trimmed,
            }),
          }
        );
        const data = (await res.json().catch(() => ({}))) as {
          review?: Review;
          error?: string;
        };
        if (!res.ok || !data.review) {
          throw new Error(data.error || 'Could not publish your review.');
        }
        publishedReview = data.review;
      }

      setReviews((prev) => [publishedReview!, ...prev]);
      setComment('');
      setRating(5);
      setReviewMsg('Thank you! Your review has been published.');
    } catch (err) {
      setReviewErr(
        parseFirestoreErrorMessage(err, 'Could not publish your review.')
      );
    } finally {
      setSubmittingReview(false);
    }
  };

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
      className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
    >
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.985 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className="bg-white w-full max-w-4xl sm:rounded-2xl border border-zinc-200 shadow-2xl overflow-hidden max-h-[100dvh] sm:max-h-[92vh] flex flex-col"
      >
        {/* Top Modal Bar */}
        <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between bg-white shrink-0">
          <div className="text-xs text-zinc-500 truncate">
            {CATEGORY_LABELS[product.category]}
            {product.subcategory ? ` / ${product.subcategory}` : ''} · {product.sku}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="p-2 rounded-lg text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto p-5 sm:p-8 space-y-10">
          {/* Contiguous Purchase Module */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            <div className="md:col-span-6 space-y-3">
              <div className="aspect-[4/3] rounded-xl overflow-hidden bg-stone-100 border border-zinc-200">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeImageUrl || product.svgKey || 'visual'}
                    initial={{ opacity: 0.4, scale: 0.99 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0.4 }}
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
                        className={`w-16 h-14 rounded-lg overflow-hidden border transition-all shrink-0 cursor-pointer ${
                          active
                            ? 'border-[#0F5C58] ring-2 ring-[#0F5C58]/20'
                            : 'border-zinc-200 opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={imgUrl}
                          alt={`${product.name} ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="md:col-span-6 space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="truncate">
                      {CATEGORY_LABELS[product.category]}
                      {product.subcategory ? ` · ${product.subcategory}` : ''}
                    </span>
                    {product.badge && (
                      <span className="px-2 py-0.5 rounded bg-[#D94A32]/10 text-[#D94A32] font-semibold text-[11px] shrink-0">
                        {product.badge}
                      </span>
                    )}
                  </div>
                  <span
                    className={`tabular-nums font-medium shrink-0 ${
                      outOfStock ? 'text-red-600' : 'text-[#0F5C58]'
                    }`}
                  >
                    {outOfStock ? 'Out of Stock' : `In Stock: ${product.stock}`}
                  </span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 leading-snug">
                  {product.name}
                </h2>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <span className="text-2xl font-bold text-zinc-900 font-mono tabular-nums">
                    {formatPrice(effectivePrice)}
                  </span>
                  {hasDiscount && (
                    <>
                      <span className="text-sm text-zinc-400 line-through font-mono tabular-nums">
                        {formatPrice(product.price)}
                      </span>
                      <span className="text-xs font-semibold text-[#D94A32] tabular-nums">
                        Save {Math.round(((product.price - effectivePrice) / product.price) * 100)}%
                      </span>
                    </>
                  )}
                  {reviews.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 text-sm text-zinc-600 tabular-nums ml-auto">
                      <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                      <span className="font-semibold text-zinc-900">
                        {averageRating.toFixed(1)}
                      </span>
                      <span>
                        ({reviews.length} {reviews.length === 1 ? 'review' : 'reviews'})
                      </span>
                    </span>
                  )}
                </div>
              </div>

              <div
                dir="auto"
                className="font-sans text-sm text-zinc-800 leading-[1.75] whitespace-pre-wrap break-words [overflow-wrap:anywhere] [tab-size:4] select-text"
              >
                {product.description}
              </div>

              {/* Size Selector */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-zinc-700">
                  Select Size
                </p>
                <div className="flex flex-wrap gap-2">
                  {availableSizes.map((size) => {
                    const active = selectedSize === size;
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setSelectedSize(size)}
                        className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? 'bg-zinc-900 text-white border-zinc-900'
                            : 'bg-white text-zinc-700 border-zinc-200 hover:bg-stone-50'
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Color Selector */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-zinc-700">
                  Select Color
                </p>
                <div className="flex flex-wrap gap-2">
                  {availableColors.map((color) => {
                    const active = selectedColor === color;
                    return (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setSelectedColor(color)}
                        className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#0F5C58] text-white border-[#0F5C58]'
                            : 'bg-white text-zinc-700 border-zinc-200 hover:bg-stone-50'
                        }`}
                      >
                        {color}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quantity & Actions (Buy Now + Add to Bag + Share to WhatsApp) */}
              <div className="space-y-3 pt-2">
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 sm:gap-3">
                  <div className="inline-flex items-center border border-zinc-200 rounded-lg bg-[#FAF8F5]">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="p-2.5 text-zinc-700 hover:text-zinc-900 cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="px-4 text-sm font-semibold tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))
                      }
                      aria-label="Increase quantity"
                      className="p-2.5 text-zinc-700 hover:text-zinc-900 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <motion.button
                    type="button"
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
                    className={`flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg transition-colors ${
                      outOfStock
                        ? 'bg-zinc-100 text-zinc-400 cursor-not-allowed'
                        : 'bg-[#D94A32] hover:bg-[#C03D27] text-white cursor-pointer'
                    }`}
                  >
                    <Zap className="w-4 h-4" />
                    <span>{outOfStock ? 'Out of Stock' : 'Buy Now'}</span>
                  </motion.button>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    onClick={() => onToggleWishlist(product.id)}
                    aria-label="Toggle wishlist"
                    className={`p-3 border rounded-lg transition-colors cursor-pointer ${
                      inWishlist
                        ? 'bg-[#D94A32] text-white border-[#D94A32]'
                        : 'bg-white text-zinc-700 border-zinc-200 hover:bg-stone-50'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${inWishlist ? 'fill-current' : ''}`} />
                  </motion.button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.98 }}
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
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-zinc-200 hover:bg-stone-50 text-zinc-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>Add to Bag</span>
                  </motion.button>

                  <motion.a
                    href={shareToWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    whileTap={{ scale: 0.98 }}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-[#0F5C58] bg-teal-50/60 hover:bg-[#0F5C58] text-[#0F5C58] hover:text-white text-xs font-semibold rounded-lg transition-colors"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>Share to WhatsApp</span>
                  </motion.a>
                </div>

                <p className="text-xs text-zinc-500">
                  Delivery Rates: Inside Dhaka 80 BDT · Sub Dhaka 100 BDT · Outside Dhaka 130 BDT
                </p>

                {/* Mandatory Bengali Return Policy displayed clearly on Product Page */}
                <div className="bg-[#FAF8F5] border border-zinc-200 rounded-xl p-3.5 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-zinc-900">
                    <ShieldCheck className="w-4 h-4 text-[#0F5C58] shrink-0" />
                    <span>Return &amp; Exchange Policy</span>
                  </div>
                  <p className="text-xs text-zinc-700 leading-relaxed">
                    {returnPolicyText || RETURN_POLICY_STATEMENT_BN}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Guest Review System (No login required) */}
          <div className="border-t border-zinc-200 pt-8 grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-5 space-y-4">
              <div>
                <h3 className="text-lg font-bold text-zinc-900">
                  Customer Reviews &amp; Ratings
                </h3>
                <p className="text-xs text-zinc-500 mt-1">
                  Share your experience directly without creating an account.
                </p>
              </div>

              <form
                onSubmit={handleReviewSubmit}
                className="bg-[#FAF8F5] border border-zinc-200 rounded-xl p-4 space-y-3"
              >
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.AUTHOR_NAME_MAX}
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="e.g. Tanvir Ahmed"
                    className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#0F5C58]"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-700">
                    Your Rating
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        aria-label={`${star} star rating`}
                        className="p-1 cursor-pointer transition-transform hover:scale-110"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            star <= rating
                              ? 'fill-amber-500 text-amber-500'
                              : 'text-zinc-300'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.REVIEW_COMMENT_MAX}
                  rows={3}
                  required
                  placeholder="Write about quality, sizing, and delivery experience..."
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#0F5C58]"
                />

                {reviewErr && (
                  <p className="text-xs text-red-600 font-medium">{reviewErr}</p>
                )}
                {reviewMsg && (
                  <p className="text-xs text-[#0F5C58] font-medium">{reviewMsg}</p>
                )}

                <button
                  type="submit"
                  disabled={submittingReview}
                  className="w-full px-4 py-2.5 bg-[#0F5C58] hover:bg-[#0B4643] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  {submittingReview ? 'Submitting...' : 'Submit Review'}
                </button>
              </form>
            </div>

            <div className="md:col-span-7 space-y-3">
              {reviewsLoading ? (
                <p className="text-sm text-zinc-500">Loading reviews...</p>
              ) : reviews.length === 0 ? (
                <div className="border border-zinc-200 rounded-xl p-6 text-center text-sm text-zinc-500">
                  No reviews yet. Be the first to review this item!
                </div>
              ) : (
                <ul className="divide-y divide-zinc-200 border border-zinc-200 rounded-xl bg-white">
                  {reviews.map((rev) => (
                    <li key={rev.id} className="p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-zinc-900">
                          {rev.authorName}
                        </span>
                        <span className="text-xs text-zinc-400 tabular-nums">
                          {formatDateTime(rev.updatedAt)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
                              s <= rev.rating
                                ? 'fill-amber-500 text-amber-500'
                                : 'text-zinc-200'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-sm text-zinc-600 leading-relaxed">
                        {rev.comment}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
