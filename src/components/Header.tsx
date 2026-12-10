import React, { useEffect, useState } from 'react';
import { Menu, MessageCircle, Search, ShoppingBag, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { DEFAULT_STORE_LOGO_URL } from '../types/ecommerce';
import { AnnouncementBar } from './AnnouncementBar';

export type AppView = 'storefront' | 'wishlist' | 'tracking';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  cartCount: number;
  cartAddedPulse?: number;
  wishlistCount: number;
  onOpenCart: () => void;
  whatsappChatUrl?: string;
  storeName?: string;
  storeLogoUrl?: string;
  insideDhakaCharge?: number;
  subDhakaCharge?: number;
  outsideDhakaCharge?: number;
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onNavigate,
  searchQuery,
  onSearchChange,
  cartCount,
  cartAddedPulse = 0,
  wishlistCount,
  onOpenCart,
  whatsappChatUrl,
  storeName = 'DreamMart',
  storeLogoUrl,
  insideDhakaCharge,
  subDhakaCharge,
  outsideDhakaCharge,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [announcementOpen, setAnnouncementOpen] = useState(true);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navItems: { id: AppView; label: string }[] = [
    { id: 'storefront', label: 'Shop' },
    {
      id: 'wishlist',
      label: wishlistCount > 0 ? `Wishlist (${wishlistCount})` : 'Wishlist',
    },
    { id: 'tracking', label: 'Order Guide' },
  ];

  const handleNav = (view: AppView) => {
    onNavigate(view);
    setMobileMenuOpen(false);
  };

  const activeLogo = storeLogoUrl?.trim() || DEFAULT_STORE_LOGO_URL;
  const isDefaultLogoAsset = activeLogo === DEFAULT_STORE_LOGO_URL;

  return (
    <motion.header
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
      className={`sticky top-0 z-30 bg-white/[0.98] [transform:translateZ(0)] border-b transition-shadow duration-200 ${
        scrolled ? 'border-zinc-200 shadow-md' : 'border-zinc-200/90 shadow-2xs'
      }`}
    >
      {announcementOpen && (
        <AnnouncementBar
          onDismiss={() => setAnnouncementOpen(false)}
          insideDhakaCharge={insideDhakaCharge}
          subDhakaCharge={subDhakaCharge}
          outsideDhakaCharge={outsideDhakaCharge}
        />
      )}

      <div className="max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-5 lg:gap-8 min-w-0">
        {/* Zone 1: Brand Emblem & Wordmark */}
        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => handleNav('storefront')}
          className="group inline-flex items-center gap-2 sm:gap-2.5 font-display text-lg sm:text-2xl font-bold tracking-tight text-[#0F5C58] min-w-0 shrink cursor-pointer focus-visible:outline-2 focus-visible:outline-[#D94A32] rounded"
        >
          <motion.span
            whileHover={{ rotate: 6, scale: 1.05 }}
            transition={{ type: 'spring', stiffness: 360, damping: 22 }}
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-full overflow-hidden border border-[#0F5C58]/20 shadow-2xs shrink-0 bg-[#E6F4F3] flex items-center justify-center"
          >
            <img
              src={activeLogo}
              alt={storeName}
              referrerPolicy="no-referrer"
              className={
                isDefaultLogoAsset
                  ? 'w-full h-full object-cover scale-[1.36] transition-transform duration-300 group-hover:scale-[1.42]'
                  : 'w-full h-full object-cover transition-transform duration-300 group-hover:scale-105'
              }
            />
          </motion.span>
          <span className="truncate max-w-[130px] sm:max-w-none">{storeName}</span>
        </motion.button>

        {/* Zone 2: Clean Single-Line Navigation Links (adapts cleanly for Desktop & Mobile Desktop Mode) */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-5 lg:gap-7 text-sm font-medium text-zinc-600 shrink-0"
        >
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0F5C58] rounded tabular-nums ${
                  active
                    ? 'text-[#0F5C58] font-semibold'
                    : 'text-zinc-600 hover:text-[#0F5C58]'
                }`}
              >
                {item.label}
                {active && (
                  <motion.span
                    layoutId="storefront-nav-underline"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-x-0 -bottom-[2px] h-0.5 bg-[#D94A32] rounded-full"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Permanent Chat with Us + Real-Time Search + Coral Primary Bag Action */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 flex-1 md:flex-initial justify-end min-w-0">
          {whatsappChatUrl && (
            <motion.a
              href={whatsappChatUrl}
              target="_blank"
              rel="noopener noreferrer"
              whileHover={{ y: -1, scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              aria-label={`Chat with ${storeName} on WhatsApp`}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0F5C58] hover:bg-[#0B4643] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 shadow-2xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5C58]"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span>Chat with Us</span>
            </motion.a>
          )}

          <div className="relative hidden sm:block w-44 md:w-44 lg:w-60 xl:w-72 shrink min-w-0">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search products, categories..."
              aria-label="Real-time product search"
              className="w-full pl-9 pr-8 py-2 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-xs sm:text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#0F5C58] focus:bg-white transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-zinc-400 hover:text-zinc-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Mobile Search Toggle */}
          <button
            type="button"
            onClick={() => {
              setMobileSearchOpen((prev) => !prev);
              setMobileMenuOpen(false);
            }}
            aria-label={mobileSearchOpen ? 'Close search' : 'Search products'}
            className={`sm:hidden p-2 rounded-lg transition-colors cursor-pointer shrink-0 ${
              mobileSearchOpen || searchQuery
                ? 'bg-teal-50 text-[#0F5C58]'
                : 'text-zinc-700 hover:bg-zinc-100'
            }`}
          >
            {mobileSearchOpen ? (
              <X className="w-4 h-4" />
            ) : (
              <Search className="w-4 h-4" />
            )}
          </button>

          <motion.button
            type="button"
            onClick={onOpenCart}
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-1.5 sm:py-2 bg-[#D94A32] hover:bg-[#C03D27] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D94A32]"
          >
            <motion.span
              key={`bag-icon-${cartAddedPulse}`}
              initial={cartAddedPulse > 0 ? { rotate: -14, scale: 1.24 } : false}
              animate={{ rotate: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 460, damping: 16 }}
              className="inline-flex shrink-0"
            >
              <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </motion.span>
            <span>Bag</span>
            <span className="relative inline-flex items-center justify-center">
              {cartAddedPulse > 0 && (
                <motion.span
                  key={`bag-pulse-${cartAddedPulse}`}
                  aria-hidden="true"
                  initial={{ scale: 0.95, opacity: 0.7 }}
                  animate={{ scale: 1.95, opacity: 0 }}
                  transition={{ duration: 0.55, ease: 'easeOut', type: 'tween' }}
                  className="absolute inset-0 rounded-full bg-white pointer-events-none"
                />
              )}
              <motion.span
                key={`bag-count-${cartAddedPulse}-${cartCount}`}
                initial={
                  cartAddedPulse > 0
                    ? { scale: 1.48, y: -3 }
                    : { scale: 0.85, opacity: 0.6 }
                }
                animate={{ scale: 1, y: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 520, damping: 15 }}
                className="relative inline-flex items-center justify-center min-w-[1.25rem] px-1.5 py-0.5 rounded-full bg-white text-[#D94A32] text-[11px] font-bold leading-none tabular-nums shadow-2xs"
              >
                {cartCount}
              </motion.span>
            </span>
          </motion.button>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen((prev) => !prev);
              setMobileSearchOpen(false);
            }}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            className="md:hidden p-2 text-zinc-700 hover:text-[#0F5C58] hover:bg-zinc-100 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Collapsible Mobile Search Drawer */}
      <AnimatePresence>
        {mobileSearchOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="sm:hidden border-t border-zinc-100 px-3 py-2.5 bg-white"
          >
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search products, categories, SKU..."
                aria-label="Mobile real-time product search"
                className="w-full pl-9 pr-8 py-2 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#0F5C58] focus:bg-white"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Dropdown Navigation */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.nav
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            aria-label="Mobile Navigation"
            className="md:hidden border-t border-zinc-200 bg-white px-3 py-2.5 flex flex-col gap-1"
          >
            {navItems.map((item, idx) => {
              const active = activeView === item.id;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.16, delay: idx * 0.03 }}
                  onClick={() => handleNav(item.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-teal-50 text-[#0F5C58] font-semibold'
                      : 'text-zinc-700 hover:bg-zinc-50'
                  }`}
                >
                  {item.label}
                </motion.button>
              );
            })}
            {whatsappChatUrl && (
              <motion.a
                href={whatsappChatUrl}
                target="_blank"
                rel="noopener noreferrer"
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.16, delay: navItems.length * 0.03 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setMobileMenuOpen(false)}
                className="w-full inline-flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-semibold text-[#0F5C58] bg-teal-50/70 hover:bg-teal-50 border border-teal-200/70 transition-colors mt-1"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>Chat with Us</span>
              </motion.a>
            )}
          </motion.nav>
        )}
      </AnimatePresence>
    </motion.header>
  );
};
