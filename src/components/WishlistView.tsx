import React from 'react';
import { Eye, Heart, Moon, ShoppingBag, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import {
  CATEGORY_LABELS,
  getEffectivePrice,
  Product,
} from '../types/ecommerce';
import { formatPrice } from '../utils/formatters';
import { ProductVisual } from './ProductVisual';

interface WishlistViewProps {
  products: Product[];
  quietHoursHidden?: boolean;
  wishlistIds: Set<string>;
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
  onBrowseCatalog: () => void;
}

export const WishlistView: React.FC<WishlistViewProps> = ({
  products,
  quietHoursHidden = false,
  wishlistIds,
  onToggleWishlist,
  onAddToCart,
  onOpenProduct,
  onQuickView,
  onBrowseCatalog,
}) => {
  const savedProducts = quietHoursHidden
    ? []
    : products.filter((p) => p.active && wishlistIds.has(p.id));

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-[1400px] mx-auto px-3.5 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-zinc-200 pb-6">
        <div>
          <p className="text-xs font-medium text-[#0F5C58]">
            Saved Locally · No Sign-In Required
          </p>
          <h1 className="font-display text-3xl font-bold text-zinc-900 mt-1">
            My Wishlist
          </h1>
        </div>
        <p className="text-sm text-zinc-500 tabular-nums">
          {savedProducts.length} {savedProducts.length === 1 ? 'item' : 'items'} saved
        </p>
      </div>

      {quietHoursHidden ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="bg-white border border-zinc-200 rounded-2xl p-8 sm:p-12 text-center space-y-4 max-w-xl mx-auto"
        >
          <Moon className="w-10 h-10 text-[#0F5C58] mx-auto stroke-[1.5]" />
          <h2 className="text-lg font-bold text-zinc-900">
            Storefront Paused (1:00 AM – 7:00 AM BST)
          </h2>
          <p className="text-sm text-zinc-600">
            Product displays are hidden between 1:00 AM and 7:00 AM Bangladesh Time. Your saved items will reappear automatically at 7:00 AM BST.
          </p>
        </motion.div>
      ) : savedProducts.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="bg-white border border-zinc-200 rounded-2xl p-8 sm:p-12 text-center space-y-4 max-w-xl mx-auto"
        >
          <motion.div
            animate={{ scale: [1, 1.1, 1] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut', type: 'tween' }}
            className="inline-block"
          >
            <Heart className="w-10 h-10 text-[#D94A32]/55 mx-auto stroke-[1.5]" />
          </motion.div>
          <h2 className="text-lg font-bold text-zinc-900">
            Your wishlist is currently empty
          </h2>
          <p className="text-sm text-zinc-600">
            Tap the heart icon on any product card to bookmark favorites right in your browser.
          </p>
          <motion.button
            type="button"
            whileHover={{ y: -1, scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={onBrowseCatalog}
            className="px-5 py-2.5 bg-[#D94A32] hover:bg-[#C03D27] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
          >
            Explore Collection
          </motion.button>
        </motion.div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-5">
          {savedProducts.map((product, idx) => {
            const outOfStock = product.stock <= 0;
            const defaultSize = product.sizes?.[0] || 'Standard';
            const defaultColor =
              product.colors?.[0] || product.variants?.[0] || 'Default';
            const effectivePrice = getEffectivePrice(product);
            const hasDiscount = effectivePrice < product.price;

            return (
              <motion.article
                key={product.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.08 }}
                transition={{
                  duration: 0.42,
                  delay: (idx % 12) * 0.05,
                  ease: [0.16, 1, 0.3, 1],
                }}
                whileHover={{
                  y: -4,
                  transition: { duration: 0.2, ease: 'easeOut' },
                }}
                className="group bg-white border border-zinc-200 hover:border-[#0F5C58]/50 rounded-xl overflow-hidden flex flex-col hover:shadow-md transition-colors transition-shadow duration-300 will-change-transform"
              >
                <button
                  type="button"
                  onClick={() => onOpenProduct(product)}
                  className="aspect-[4/3] bg-stone-100 overflow-hidden block w-full cursor-pointer"
                >
                  <ProductVisual
                    imageUrl={product.imageUrl}
                    svgKey={product.svgKey}
                    alt={product.name}
                    className="transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                </button>
                <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-[10px] sm:text-xs text-zinc-500 truncate">
                      {CATEGORY_LABELS[product.category]} · {product.sku}
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenProduct(product)}
                      className="text-left block w-full cursor-pointer"
                    >
                      <h3 className="text-xs sm:text-sm font-semibold text-zinc-900 group-hover:text-[#0F5C58] transition-colors line-clamp-1">
                        {product.name}
                      </h3>
                    </button>
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <span className="text-xs sm:text-sm font-bold text-zinc-900 font-mono tabular-nums">
                        {formatPrice(effectivePrice)}
                      </span>
                      {hasDiscount && (
                        <span className="text-[10px] sm:text-xs text-zinc-400 line-through font-mono tabular-nums">
                          {formatPrice(product.price)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 pt-2 border-t border-zinc-100">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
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
                      className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-[11px] sm:text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        outOfStock
                          ? 'bg-zinc-100 text-zinc-400 cursor-not-allowed'
                          : 'bg-[#0F5C58] hover:bg-[#0B4643] text-white cursor-pointer'
                      }`}
                    >
                      <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                      <span>{outOfStock ? 'Sold Out' : 'Buy Now'}</span>
                    </motion.button>
                    <button
                      type="button"
                      onClick={() => onQuickView(product)}
                      aria-label={`Quick view ${product.name}`}
                      className="p-2 border border-zinc-200 hover:border-[#0F5C58] hover:text-[#0F5C58] text-zinc-600 rounded-lg transition-colors cursor-pointer shrink-0"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleWishlist(product.id)}
                      aria-label="Remove from wishlist"
                      className="p-2 border border-zinc-200 hover:bg-red-50 text-zinc-600 hover:text-red-600 rounded-lg transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </motion.section>
  );
};
