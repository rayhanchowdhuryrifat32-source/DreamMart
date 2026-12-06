import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  MessageCircle,
  Package,
  PackageCheck,
  Search,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  DEFAULT_WHATSAPP_NUMBER,
  LOCAL_ORDER_STATUSES,
  LocalOrderStatus,
  LocalWhatsAppDraft,
  RETURN_POLICY_STATEMENT_BN,
  StoreSettings,
} from '../types/ecommerce';
import {
  formatDateTime,
  formatPrice,
  normalizeBdMobile,
  toWhatsAppInternationalNumber,
} from '../utils/formatters';
import { OrderProgressTracker } from './OrderProgressTracker';

interface OrderTrackingViewProps {
  localDrafts: LocalWhatsAppDraft[];
  storeSettings: StoreSettings | null;
  onUpdateDraftStatus?: (draftId: string, nextStatus: LocalOrderStatus) => void;
  onBrowseCatalog: () => void;
}

const STATUS_ICONS: Record<
  LocalOrderStatus,
  React.ComponentType<{ className?: string }>
> = {
  Pending: Clock,
  Confirmed: CheckCircle2,
  Shipped: Truck,
  Delivered: PackageCheck,
};

export const OrderTrackingView: React.FC<OrderTrackingViewProps> = ({
  localDrafts,
  storeSettings,
  onUpdateDraftStatus,
  onBrowseCatalog,
}) => {
  const [orderRefInput, setOrderRefInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [selectedDraftId, setSelectedDraftId] = useState<string | null>(
    () => localDrafts[0]?.id ?? null
  );
  const [previewStatus, setPreviewStatus] = useState<LocalOrderStatus>('Pending');

  const brandName = storeSettings?.storeName || 'DreamMart';

  const configuredWaIntl = useMemo(() => {
    const raw = storeSettings?.whatsappNumber?.trim() || DEFAULT_WHATSAPP_NUMBER;
    return toWhatsAppInternationalNumber(raw) || '8801336729379';
  }, [storeSettings]);

  const filteredDrafts = useMemo(() => {
    const q = orderRefInput.trim().toLowerCase();
    if (!q) return localDrafts;
    return localDrafts.filter(
      (d) =>
        d.orderNumber.toLowerCase().includes(q) ||
        d.customerPhone.includes(q) ||
        d.customerName.toLowerCase().includes(q)
    );
  }, [localDrafts, orderRefInput]);

  useEffect(() => {
    if (filteredDrafts.length === 0) {
      setSelectedDraftId(null);
      return;
    }
    if (!selectedDraftId || !filteredDrafts.some((d) => d.id === selectedDraftId)) {
      setSelectedDraftId(filteredDrafts[0].id);
    }
  }, [filteredDrafts, selectedDraftId]);

  const activeDraft = useMemo(
    () => filteredDrafts.find((d) => d.id === selectedDraftId) || filteredDrafts[0] || null,
    [filteredDrafts, selectedDraftId]
  );

  const buildInquiryUrl = (refCode: string, phone: string) => {
    if (!configuredWaIntl) return '#';
    const msg =
      `Hello ${brandName},\n` +
      `I would like an update on my order status.\n\n` +
      `Order Reference / Name: ${refCode}\n` +
      `Mobile Number: ${phone}\n\n` +
      `Please share the latest delivery update.`;
    return `https://wa.me/${configuredWaIntl}?text=${encodeURIComponent(msg)}`;
  };

  const normalizedPhone = normalizeBdMobile(phoneInput);
  const canAskOnWhatsApp =
    Boolean(configuredWaIntl) &&
    orderRefInput.trim().length >= 2 &&
    normalizedPhone !== null;

  const handleInquiryCheck = (e: React.FormEvent) => {
    if (!canAskOnWhatsApp) {
      e.preventDefault();
      if (orderRefInput.trim().length < 2) {
        setLookupError('Please enter your order reference or name.');
      } else if (!normalizedPhone) {
        setLookupError('Please enter a valid 11-digit BD mobile number (01XXXXXXXXX).');
      } else {
        setLookupError('Store WhatsApp Business number is not configured yet.');
      }
      return;
    }
    setLookupError(null);
  };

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
            {brandName} · Direct WhatsApp Order Support &amp; Progress Tracker
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 mt-1">
            Order Guide &amp; WhatsApp Updates
          </h1>
        </div>
        <button
          type="button"
          onClick={onBrowseCatalog}
          className="text-xs font-semibold text-[#D94A32] hover:underline self-start sm:self-auto cursor-pointer whitespace-nowrap shrink-0"
        >
          ← Back to Storefront
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-start">
        {/* Left: Direct WhatsApp Order Inquiry Form */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
          className="md:col-span-5 bg-white border border-zinc-200 rounded-2xl p-5 sm:p-6 space-y-5 min-w-0 shadow-2xs"
        >
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-zinc-900">
              Request Order Status on WhatsApp
            </h2>
            <p className="text-xs text-zinc-500 leading-relaxed">
              Every order is processed directly via WhatsApp with zero database storage. Enter your reference or name and mobile number to message our support desk instantly.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Order Reference or Name *
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={orderRefInput}
                  onChange={(e) => {
                    setOrderRefInput(e.target.value);
                    setLookupError(null);
                  }}
                  placeholder="e.g. DRM-104281 or your name"
                  className="w-full pl-10 pr-4 py-2.5 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm font-mono focus:outline-none focus:border-[#0F5C58] focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Mobile Number Used at Checkout (11 digits) *
              </label>
              <input
                type="tel"
                value={phoneInput}
                onChange={(e) => {
                  setPhoneInput(e.target.value);
                  setLookupError(null);
                }}
                placeholder="017XXXXXXXX"
                className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-zinc-200 rounded-lg text-sm font-mono focus:outline-none focus:border-[#0F5C58] focus:bg-white"
              />
            </div>

            {lookupError && (
              <p className="text-xs text-red-600 font-medium">{lookupError}</p>
            )}

            <motion.a
              href={
                canAskOnWhatsApp
                  ? buildInquiryUrl(orderRefInput.trim(), normalizedPhone || '')
                  : '#lookup'
              }
              target={canAskOnWhatsApp ? '_blank' : undefined}
              rel={canAskOnWhatsApp ? 'noopener noreferrer' : undefined}
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleInquiryCheck}
              className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg transition-colors ${
                canAskOnWhatsApp
                  ? 'bg-[#D94A32] hover:bg-[#C03D27] text-white'
                  : 'bg-[#0F5C58] hover:bg-[#0B4643] text-white'
              }`}
            >
              <MessageCircle className="w-4 h-4" />
              <span>Ask Update on WhatsApp</span>
            </motion.a>

            <div className="bg-[#FAF8F5] border border-zinc-200 rounded-lg p-3.5 flex items-start gap-2.5 text-xs text-zinc-700 leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-[#0F5C58] shrink-0 mt-0.5" />
              <span>{RETURN_POLICY_STATEMENT_BN}</span>
            </div>
          </div>
        </motion.div>

        {/* Right: Interactive Visual Progress Tracker + Local Saved Orders */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
          className="md:col-span-7 min-w-0 bg-white border border-zinc-200 rounded-2xl p-5 sm:p-6 space-y-6 shadow-2xs"
        >
          <div className="flex items-center justify-between border-b border-zinc-100 pb-3 gap-4">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-zinc-900">
                Recent WhatsApp Order Handoffs (This Browser)
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Track progress across Pending, Confirmed, Shipped, and Delivered stages as your WhatsApp order moves forward.
              </p>
            </div>
            <span className="text-xs font-mono text-zinc-500 tabular-nums shrink-0">
              {filteredDrafts.length}
            </span>
          </div>

          {/* Visual 4-Stage Progress Tracker */}
          {activeDraft ? (
            <OrderProgressTracker
              currentStatus={activeDraft.status || 'Pending'}
              onSelectStatus={(nextStatus) =>
                onUpdateDraftStatus?.(activeDraft.id, nextStatus)
              }
              orderNumber={activeDraft.orderNumber}
              customerName={activeDraft.customerName}
              deliveryZoneLabel={activeDraft.deliveryZoneLabel}
              statusUpdatedAtIso={
                activeDraft.statusUpdatedAtIso || activeDraft.createdAtIso
              }
            />
          ) : (
            <OrderProgressTracker
              currentStatus={previewStatus}
              onSelectStatus={setPreviewStatus}
              isPreviewMode
            />
          )}

          {filteredDrafts.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <Package className="w-10 h-10 text-zinc-300 mx-auto stroke-[1.5]" />
              <p className="text-sm font-semibold text-zinc-900">
                {orderRefInput.trim()
                  ? 'No local orders matched your search'
                  : 'No WhatsApp order requests recorded on this browser yet'}
              </p>
              <p className="text-xs text-zinc-500 max-w-md mx-auto">
                Add items to your bag and click Order on WhatsApp to save your order here and track each stage from Pending to Delivered.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {filteredDrafts.map((draft, idx) => {
                const draftStatus: LocalOrderStatus = draft.status || 'Pending';
                const isSelected = activeDraft?.id === draft.id;
                const DraftIcon = STATUS_ICONS[draftStatus];

                return (
                  <motion.li
                    key={draft.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, delay: Math.min(idx * 0.04, 0.24) }}
                    className={`py-4 px-3 -mx-3 rounded-xl transition-colors ${
                      isSelected ? 'bg-[#FAF8F5]' : 'hover:bg-zinc-50/70'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setSelectedDraftId(draft.id)}
                        className="text-left space-y-1 min-w-0 flex-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0F5C58] rounded"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono text-sm font-bold text-zinc-900 tabular-nums">
                            #{draft.orderNumber}
                          </span>
                          <span aria-hidden="true" className="text-zinc-300">
                            ·
                          </span>
                          <span
                            className={`font-semibold inline-flex items-center gap-1 ${
                              draftStatus === 'Delivered'
                                ? 'text-[#0F5C58]'
                                : 'text-[#D94A32]'
                            }`}
                          >
                            <DraftIcon className="w-3.5 h-3.5" />
                            <span>{draftStatus}</span>
                          </span>
                          {isSelected && (
                            <>
                              <span aria-hidden="true" className="text-zinc-300">
                                ·
                              </span>
                              <span className="text-[11px] font-medium text-[#0F5C58]">
                                Viewing Tracker
                              </span>
                            </>
                          )}
                        </div>
                        <p className="text-xs text-zinc-600">
                          {draft.customerName} · {draft.customerPhone} ·{' '}
                          {draft.deliveryZoneLabel}
                        </p>
                        <p className="text-xs text-zinc-500 line-clamp-1">{draft.address}</p>
                        <p className="text-[11px] text-zinc-400 tabular-nums">
                          {formatDateTime(draft.createdAtIso)} · {draft.itemCount}{' '}
                          {draft.itemCount === 1 ? 'item' : 'items'}
                        </p>
                      </button>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                        <span className="font-mono text-sm font-bold text-zinc-900 tabular-nums">
                          {formatPrice(draft.totalAmount)}
                        </span>
                        {configuredWaIntl && (
                          <a
                            href={buildInquiryUrl(draft.orderNumber, draft.customerPhone)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-zinc-200 bg-white hover:bg-[#FAF8F5] text-xs font-semibold text-[#0F5C58] rounded-lg transition-colors whitespace-nowrap shrink-0"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>Check Status</span>
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Quick Status Selector Bar for Each Saved Order */}
                    {onUpdateDraftStatus && (
                      <div className="mt-3 pt-2.5 border-t border-zinc-200/70 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-zinc-500">
                          Update Order Stage:
                        </span>
                        <div
                          role="group"
                          aria-label={`Update status for order ${draft.orderNumber}`}
                          className="inline-flex flex-wrap items-center gap-1 p-1 bg-white border border-zinc-200 rounded-lg"
                        >
                          {LOCAL_ORDER_STATUSES.map((statusOption) => {
                            const activeOpt = draftStatus === statusOption;
                            return (
                              <button
                                key={statusOption}
                                type="button"
                                aria-pressed={activeOpt}
                                onClick={() => {
                                  setSelectedDraftId(draft.id);
                                  onUpdateDraftStatus(draft.id, statusOption);
                                }}
                                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0F5C58] ${
                                  activeOpt
                                    ? statusOption === 'Delivered'
                                      ? 'bg-[#0F5C58] text-white'
                                      : 'bg-[#D94A32] text-white'
                                    : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
                                }`}
                              >
                                {statusOption}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </motion.li>
                );
              })}
            </ul>
          )}
        </motion.div>
      </div>
    </motion.section>
  );
};
