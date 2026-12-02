import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Copy,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BLUEPRINT_LIMITS,
  CartItem,
  DEFAULT_DELIVERY_CHARGES,
  DEFAULT_WHATSAPP_NUMBER,
  DELIVERY_ZONE_OPTIONS,
  DeliveryZone,
  getEffectivePrice,
  LocalWhatsAppDraft,
  RETURN_POLICY_STATEMENT_BN,
  StoreSettings,
} from '../types/ecommerce';
import {
  formatPrice,
  generateOrderNumber,
  normalizeBdMobile,
  toWhatsAppInternationalNumber,
} from '../utils/formatters';
import { ProductVisual } from './ProductVisual';

interface CartCheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
  cart: CartItem[];
  storeSettings: StoreSettings | null;
  onUpdateQty: (
    productId: string,
    size: string,
    color: string,
    delta: number
  ) => void;
  onRemoveItem: (productId: string, size: string, color: string) => void;
  onDraftRecorded?: (draft: LocalWhatsAppDraft) => void;
}

export const CartCheckoutDrawer: React.FC<CartCheckoutDrawerProps> = ({
  open,
  onClose,
  cart,
  storeSettings,
  onUpdateQty,
  onRemoveItem,
  onDraftRecorded,
}) => {
  const [deliveryZone, setDeliveryZone] = useState<DeliveryZone>('inside_dhaka');
  const [customerName, setCustomerName] = useState('');
  const [phone1, setPhone1] = useState('');
  const [phone2, setPhone2] = useState('');
  const [fullAddress, setFullAddress] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [policyAccepted, setPolicyAccepted] = useState(true);
  const [whatsappLaunched, setWhatsappLaunched] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);

  useEffect(() => {
    if (cart.length === 0) {
      setWhatsappLaunched(false);
    }
  }, [cart.length]);

  const subtotal = useMemo(
    () =>
      cart.reduce(
        (sum, item) => sum + getEffectivePrice(item.product) * item.quantity,
        0
      ),
    [cart]
  );

  const zoneCharges: Record<DeliveryZone, number> = useMemo(
    () => ({
      inside_dhaka:
        typeof storeSettings?.insideDhakaCharge === 'number'
          ? storeSettings.insideDhakaCharge
          : DEFAULT_DELIVERY_CHARGES.inside_dhaka,
      sub_dhaka:
        typeof storeSettings?.subDhakaCharge === 'number'
          ? storeSettings.subDhakaCharge
          : DEFAULT_DELIVERY_CHARGES.sub_dhaka,
      outside_dhaka:
        typeof storeSettings?.outsideDhakaCharge === 'number'
          ? storeSettings.outsideDhakaCharge
          : DEFAULT_DELIVERY_CHARGES.outside_dhaka,
    }),
    [storeSettings]
  );

  const selectedZoneMeta = useMemo(
    () =>
      DELIVERY_ZONE_OPTIONS.find((z) => z.id === deliveryZone) ||
      DELIVERY_ZONE_OPTIONS[0],
    [deliveryZone]
  );

  const deliveryCharge = zoneCharges[deliveryZone];
  const totalPayable = subtotal + deliveryCharge;

  const normalizedPhone1 = useMemo(() => normalizeBdMobile(phone1), [phone1]);
  const normalizedPhone2 = useMemo(() => normalizeBdMobile(phone2), [phone2]);
  const phone1Valid = normalizedPhone1 !== null;
  const phone2Valid = phone2.trim().length === 0 || normalizedPhone2 !== null;

  const customerInfoValid = useMemo(() => {
    return (
      customerName.trim().length >= 2 &&
      phone1Valid &&
      phone2Valid &&
      fullAddress.trim().length >= 5
    );
  }, [customerName, phone1Valid, phone2Valid, fullAddress]);

  const configuredWaIntl = useMemo(() => {
    const raw = storeSettings?.whatsappNumber?.trim() || DEFAULT_WHATSAPP_NUMBER;
    return toWhatsAppInternationalNumber(raw) || '8801336729379';
  }, [storeSettings]);

  const canOrderOnWhatsApp =
    cart.length > 0 &&
    customerInfoValid &&
    policyAccepted &&
    Boolean(configuredWaIntl);

  const whatsappMessage = useMemo(() => {
    if (cart.length === 0) return '';

    const itemsBlock = cart
      .map((item, idx) => {
        const unitPrice = getEffectivePrice(item.product);
        const lineTotal = unitPrice * item.quantity;
        return (
          `${idx + 1}. ${item.product.name} (${item.product.sku})\n` +
          `   Size: ${item.size} | Color: ${item.color} | Qty: ${item.quantity} × ${unitPrice} BDT = ${lineTotal} BDT`
        );
      })
      .join('\n');

    const altPhoneLine = normalizedPhone2 ? `\nAlt Phone: ${normalizedPhone2}` : '';
    const notesLine = orderNotes.trim() ? `\nNotes: ${orderNotes.trim()}` : '';

    return (
      `New Order – ${storeSettings?.storeName || 'DreamMart'}\n\n` +
      `Customer Name: ${customerName.trim() || 'N/A'}\n` +
      `Mobile Number: ${normalizedPhone1 || phone1.trim() || 'N/A'}${altPhoneLine}\n` +
      `Delivery Zone: ${selectedZoneMeta.labelEn} (${deliveryCharge} BDT)\n` +
      `Delivery Address: ${fullAddress.trim() || 'N/A'}\n\n` +
      `Selected Products:\n${itemsBlock}\n\n` +
      `Product Subtotal: ${subtotal} BDT\n` +
      `Delivery Charge (${selectedZoneMeta.labelEn}): ${deliveryCharge} BDT\n` +
      `Total Price (Incl. Delivery): ${totalPayable} BDT\n` +
      `Payment: Cash on Delivery${notesLine}\n\n` +
      `Please confirm my order.`
    );
  }, [
    cart,
    storeSettings,
    customerName,
    normalizedPhone1,
    normalizedPhone2,
    phone1,
    selectedZoneMeta,
    deliveryCharge,
    fullAddress,
    subtotal,
    totalPayable,
    orderNotes,
  ]);

  const whatsappUrl = useMemo(() => {
    if (!configuredWaIntl || !whatsappMessage) return '#';
    return `https://wa.me/${configuredWaIntl}?text=${encodeURIComponent(
      whatsappMessage
    )}`;
  }, [configuredWaIntl, whatsappMessage]);

  const handleWhatsAppClick = () => {
    setWhatsappLaunched(true);
    const draft: LocalWhatsAppDraft = {
      id: `wa-${Date.now()}`,
      orderNumber: generateOrderNumber(),
      customerName: customerName.trim(),
      customerPhone: normalizedPhone1 || phone1.trim(),
      deliveryZoneLabel: `${selectedZoneMeta.labelEn} (${deliveryCharge} BDT)`,
      address: fullAddress.trim(),
      subtotal,
      deliveryFee: deliveryCharge,
      totalAmount: totalPayable,
      itemCount: cart.reduce((s, i) => s + i.quantity, 0),
      createdAtIso: new Date().toISOString(),
      status: 'Pending',
      statusUpdatedAtIso: new Date().toISOString(),
    };
    onDraftRecorded?.(draft);
  };

  const handleCopySummary = async () => {
    if (!whatsappMessage || typeof navigator === 'undefined' || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(whatsappMessage);
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex justify-end bg-zinc-950/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Shopping Bag and WhatsApp Checkout"
        >
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-xl bg-white h-full flex flex-col shadow-2xl border-l border-zinc-200 overflow-hidden"
          >
            {/* Drawer Header */}
            <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between shrink-0 bg-white">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5 text-[#0F5C58]" />
                <h2 className="text-lg font-bold text-zinc-900">
                  Shopping Bag &amp; Checkout ({cart.reduce((s, i) => s + i.quantity, 0)})
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close bag"
                className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
              {cart.length === 0 ? (
                <div className="py-20 text-center space-y-3">
                  <ShoppingBag className="w-10 h-10 text-zinc-300 mx-auto stroke-[1.5]" />
                  <p className="text-base font-semibold text-zinc-900">
                    Your shopping bag is currently empty
                  </p>
                  <p className="text-sm text-zinc-500">
                    Browse our 13 categories and click &ldquo;Buy Now&rdquo; or &ldquo;Add to Bag&rdquo; to get started.
                  </p>
                </div>
              ) : (
                <>
                  {/* Selected Products */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold text-zinc-600 uppercase tracking-wide">
                        Selected Products
                      </h3>
                      <span className="text-xs font-mono font-semibold text-zinc-900 tabular-nums">
                        Subtotal: {formatPrice(subtotal)}
                      </span>
                    </div>
                    <ul className="divide-y divide-zinc-200 border border-zinc-200 rounded-xl bg-white">
                      {cart.map((item) => {
                        const unitPrice = getEffectivePrice(item.product);
                        return (
                          <li
                            key={`${item.product.id}-${item.size}-${item.color}`}
                            className="p-3 sm:p-3.5 flex gap-2.5 sm:gap-3.5 items-center min-w-0"
                          >
                            <div className="w-14 h-12 sm:w-16 sm:h-14 rounded-lg overflow-hidden bg-stone-100 border border-zinc-200 shrink-0">
                              <ProductVisual
                                imageUrl={item.product.imageUrl}
                                svgKey={item.product.svgKey}
                                alt={item.product.name}
                              />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className="text-xs sm:text-sm font-semibold text-zinc-900 truncate">
                                {item.product.name}
                              </h4>
                              <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
                                Size: {item.size} · Color: {item.color}
                              </p>
                              <div className="flex flex-wrap items-center gap-2 mt-2">
                                <div className="inline-flex items-center border border-zinc-200 rounded-md bg-[#FAF8F5]">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateQty(
                                        item.product.id,
                                        item.size,
                                        item.color,
                                        -1
                                      )
                                    }
                                    aria-label="Decrease quantity"
                                    className="p-1.5 text-zinc-700 hover:text-zinc-900 cursor-pointer"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="px-2.5 text-xs font-semibold tabular-nums">
                                    {item.quantity}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={item.quantity >= item.product.stock}
                                    onClick={() =>
                                      onUpdateQty(
                                        item.product.id,
                                        item.size,
                                        item.color,
                                        1
                                      )
                                    }
                                    aria-label="Increase quantity"
                                    className="p-1.5 text-zinc-700 hover:text-zinc-900 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onRemoveItem(item.product.id, item.size, item.color)
                                  }
                                  aria-label="Remove product"
                                  className="p-1.5 text-zinc-400 hover:text-red-600 cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                            <div className="text-xs sm:text-sm font-semibold text-zinc-900 font-mono tabular-nums shrink-0 text-right">
                              {formatPrice(unitPrice * item.quantity)}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  {/* Selectable Delivery Location (80 / 100 / 130 BDT) */}
                  <div className="border border-zinc-200 rounded-xl p-4 sm:p-5 space-y-3 bg-white">
                    <div className="flex items-center gap-2 border-b border-zinc-100 pb-2.5">
                      <MapPin className="w-4 h-4 text-[#0F5C58] shrink-0" />
                      <h3 className="text-sm font-bold text-zinc-900">
                        Select Delivery Zone *
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5">
                      {DELIVERY_ZONE_OPTIONS.map((zone) => {
                        const active = deliveryZone === zone.id;
                        const fee = zoneCharges[zone.id];
                        return (
                          <button
                            key={zone.id}
                            type="button"
                            onClick={() => setDeliveryZone(zone.id)}
                            className={`w-full text-left px-3.5 py-3 rounded-lg border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                              active
                                ? 'bg-teal-50/70 border-[#0F5C58] ring-1 ring-[#0F5C58]'
                                : 'bg-[#FAF8F5] border-zinc-200 hover:bg-white'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-semibold text-zinc-900">
                                {zone.labelEn}
                              </p>
                              <p className="text-[11px] text-zinc-500 mt-0.5">
                                {zone.descriptionEn}
                              </p>
                            </div>
                            <span className="font-mono text-xs sm:text-sm font-bold text-[#0F5C58] tabular-nums shrink-0">
                              {fee} BDT
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Customer Details (Zero DB Order Processing) */}
                  <div className="border border-zinc-200 rounded-xl p-4 sm:p-5 space-y-4 bg-white">
                    <div className="flex items-center justify-between gap-2 border-b border-zinc-100 pb-2.5">
                      <h3 className="text-sm font-bold text-zinc-900">
                        Customer &amp; Delivery Details
                      </h3>
                      <span className="text-[11px] text-[#0F5C58] font-medium">
                        No Sign-In Needed
                      </span>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={BLUEPRINT_LIMITS.FULL_NAME_MAX}
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Enter your full name"
                        className="w-full px-3 py-2.5 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm focus:outline-none focus:border-[#0F5C58] focus:bg-white"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-zinc-700 mb-1">
                          Mobile Number (11 digits) *
                        </label>
                        <input
                          type="tel"
                          required
                          value={phone1}
                          onChange={(e) => setPhone1(e.target.value)}
                          placeholder="017XXXXXXXX"
                          className={`w-full px-3 py-2.5 bg-[#FAF8F5] border rounded-lg text-sm font-mono focus:outline-none focus:bg-white ${
                            phone1.length > 0 && !phone1Valid
                              ? 'border-red-400 focus:border-red-600'
                              : 'border-zinc-200 focus:border-[#0F5C58]'
                          }`}
                        />
                        {phone1.length > 0 && !phone1Valid && (
                          <p className="text-[11px] text-red-600 mt-1">
                            Enter a valid 11-digit BD mobile number (01XXXXXXXXX)
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-zinc-700 mb-1">
                          Alternate Mobile (Optional)
                        </label>
                        <input
                          type="tel"
                          value={phone2}
                          onChange={(e) => setPhone2(e.target.value)}
                          placeholder="018XXXXXXXX"
                          className={`w-full px-3 py-2.5 bg-[#FAF8F5] border rounded-lg text-sm font-mono focus:outline-none focus:bg-white ${
                            phone2.length > 0 && !phone2Valid
                              ? 'border-red-400 focus:border-red-600'
                              : 'border-zinc-200 focus:border-[#0F5C58]'
                          }`}
                        />
                        {phone2.length > 0 && !phone2Valid && (
                          <p className="text-[11px] text-red-600 mt-1">
                            Enter a valid 11-digit BD mobile number
                          </p>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">
                        Full Delivery Address *
                      </label>
                      <textarea
                        required
                        rows={2}
                        maxLength={BLUEPRINT_LIMITS.ADDRESS_MAX}
                        value={fullAddress}
                        onChange={(e) => setFullAddress(e.target.value)}
                        placeholder="House/Flat, Road, Area, Thana & District..."
                        className="w-full px-3 py-2 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm focus:outline-none focus:border-[#0F5C58] focus:bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">
                        Order Notes (Optional)
                      </label>
                      <input
                        type="text"
                        maxLength={BLUEPRINT_LIMITS.DELIVERY_NOTE_MAX}
                        value={orderNotes}
                        onChange={(e) => setOrderNotes(e.target.value)}
                        placeholder="e.g. Please call after 5 PM"
                        className="w-full px-3 py-2 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm focus:outline-none focus:border-[#0F5C58] focus:bg-white"
                      />
                    </div>
                  </div>

                  {/* Live Order Summary */}
                  <div className="border border-teal-200 rounded-xl p-4 sm:p-5 space-y-3 bg-teal-50/40">
                    <h3 className="text-sm font-bold text-zinc-900 border-b border-teal-200 pb-2">
                      Order Total Summary
                    </h3>

                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between text-zinc-700">
                        <span>Product Subtotal</span>
                        <span className="font-mono tabular-nums">
                          {formatPrice(subtotal)}
                        </span>
                      </div>
                      <div className="flex justify-between text-zinc-700">
                        <span>Delivery Charge ({selectedZoneMeta.labelEn})</span>
                        <span className="font-mono tabular-nums">
                          {formatPrice(deliveryCharge)}
                        </span>
                      </div>
                      <div className="flex justify-between font-bold text-zinc-900 pt-2 border-t border-teal-200 text-base">
                        <span>Total Payable</span>
                        <span className="font-mono tabular-nums text-[#0F5C58]">
                          {formatPrice(totalPayable)}
                        </span>
                      </div>
                    </div>

                    <div className="bg-white border border-zinc-200 rounded-lg p-3 flex items-center gap-2.5 text-xs text-zinc-800">
                      <Banknote className="w-4 h-4 text-[#0F5C58] shrink-0" />
                      <span>
                        <strong>Payment Method:</strong> Cash on Delivery
                      </span>
                    </div>
                  </div>

                  {/* Mandatory Bengali Return Policy Display */}
                  <div className="border border-zinc-200 rounded-xl p-4 sm:p-5 space-y-3 bg-[#FAF8F5]">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#0F5C58] shrink-0" />
                      <h3 className="text-sm font-bold text-zinc-900">
                        Return &amp; Exchange Policy
                      </h3>
                    </div>
                    <p className="text-xs text-zinc-800 leading-relaxed bg-white border border-zinc-200 rounded-lg p-3">
                      {RETURN_POLICY_STATEMENT_BN}
                    </p>
                    <label className="flex items-start gap-2.5 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={policyAccepted}
                        onChange={(e) => setPolicyAccepted(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-[#0F5C58] shrink-0 cursor-pointer"
                      />
                      <span className="text-xs font-medium text-zinc-800 leading-relaxed">
                        I acknowledge the return policy and selected delivery charge.
                      </span>
                    </label>
                  </div>

                  {!configuredWaIntl && (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2.5 text-xs text-amber-950">
                      <div className="flex items-start gap-2.5">
                        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                        <span>
                          Store WhatsApp Business number is not configured yet in Store Settings (/admin). Save your WhatsApp number in Admin Settings to enable one-click redirection.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopySummary}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-amber-300 rounded-lg font-medium text-amber-900 hover:bg-amber-100 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>
                          {copiedMsg ? 'Order Summary Copied!' : 'Copy Order Message'}
                        </span>
                      </button>
                    </div>
                  )}

                  {whatsappLaunched && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="bg-[#0F5C58] text-white rounded-xl p-4 space-y-1.5"
                    >
                      <div className="flex items-center gap-2 font-semibold text-sm">
                        <CheckCircle2 className="w-4 h-4 text-teal-200 shrink-0" />
                        <span>WhatsApp Order Message Ready</span>
                      </div>
                      <p className="text-xs text-teal-100 leading-relaxed">
                        Press Send in your WhatsApp chat so our team can confirm your delivery immediately.
                      </p>
                    </motion.div>
                  )}
                </>
              )}
            </div>

            {/* Drawer Footer CTA: Order on WhatsApp */}
            {cart.length > 0 && (
              <div className="p-4 sm:p-5 border-t border-zinc-200 bg-white shrink-0 space-y-2">
                {canOrderOnWhatsApp ? (
                  <motion.a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    whileTap={{ scale: 0.98 }}
                    onClick={handleWhatsAppClick}
                    className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3.5 bg-[#D94A32] hover:bg-[#C03D27] text-white text-sm font-bold rounded-lg transition-colors shadow-sm"
                  >
                    <MessageCircle className="w-5 h-5" />
                    <span>Order on WhatsApp · {formatPrice(totalPayable)}</span>
                  </motion.a>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="w-full inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-3.5 bg-zinc-100 text-zinc-500 text-xs sm:text-sm font-semibold rounded-lg cursor-not-allowed text-center leading-snug"
                  >
                    <MessageCircle className="w-5 h-5 shrink-0" />
                    <span>
                      {!customerInfoValid
                        ? 'Order on WhatsApp (Enter name, mobile & address)'
                        : !policyAccepted
                        ? 'Order on WhatsApp (Accept return policy)'
                        : 'Order on WhatsApp (Admin WhatsApp number required)'}
                    </span>
                  </button>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
