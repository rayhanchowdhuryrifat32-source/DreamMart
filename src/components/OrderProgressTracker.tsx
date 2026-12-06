import React from 'react';
import {
  CheckCircle2,
  Clock,
  PackageCheck,
  Truck,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  LOCAL_ORDER_STATUSES,
  LocalOrderStatus,
} from '../types/ecommerce';
import { formatDateTime } from '../utils/formatters';

interface StageMeta {
  id: LocalOrderStatus;
  stepNumber: string;
  label: string;
  shortHint: string;
  detailDescription: string;
  Icon: React.ComponentType<{ className?: string }>;
}

const ORDER_STAGE_META: StageMeta[] = [
  {
    id: 'Pending',
    stepNumber: '01',
    label: 'Pending',
    shortHint: 'Sent on WhatsApp',
    detailDescription:
      'Your order message has been prepared for WhatsApp. Send it to our desk to queue confirmation.',
    Icon: Clock,
  },
  {
    id: 'Confirmed',
    stepNumber: '02',
    label: 'Confirmed',
    shortHint: 'Verified & Packed',
    detailDescription:
      'Order details and delivery zone verified on WhatsApp. Our team is packing your parcel.',
    Icon: CheckCircle2,
  },
  {
    id: 'Shipped',
    stepNumber: '03',
    label: 'Shipped',
    shortHint: 'Out with Courier',
    detailDescription:
      'Your parcel has left the hub and is on the way to your address via courier rider.',
    Icon: Truck,
  },
  {
    id: 'Delivered',
    stepNumber: '04',
    label: 'Delivered',
    shortHint: 'Handed Over (COD)',
    detailDescription:
      'Parcel delivered. Inspect your product in front of the delivery rider before completing Cash on Delivery.',
    Icon: PackageCheck,
  },
];

interface OrderProgressTrackerProps {
  currentStatus: LocalOrderStatus;
  onSelectStatus: (status: LocalOrderStatus) => void;
  orderNumber?: string;
  customerName?: string;
  deliveryZoneLabel?: string;
  statusUpdatedAtIso?: string;
  isPreviewMode?: boolean;
}

export const OrderProgressTracker: React.FC<OrderProgressTrackerProps> = ({
  currentStatus,
  onSelectStatus,
  orderNumber,
  customerName,
  deliveryZoneLabel,
  statusUpdatedAtIso,
  isPreviewMode = false,
}) => {
  const activeIndex = Math.max(
    0,
    LOCAL_ORDER_STATUSES.indexOf(currentStatus)
  );
  const activeStage = ORDER_STAGE_META[activeIndex] || ORDER_STAGE_META[0];
  const progressRatio = activeIndex / Math.max(1, ORDER_STAGE_META.length - 1);
  const isCompleted = currentStatus === 'Delivered';

  return (
    <div
      className="space-y-5 pb-6 border-b border-zinc-200"
      aria-label="Order delivery progress tracker"
    >
      {/* Header Metadata Row (Clean unboxed typography, zero static pills) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <p className="text-xs font-semibold text-[#0F5C58]">
            {isPreviewMode
              ? 'Order Progress Preview · Tap any stage'
              : `Tracking Order #${orderNumber}`}
          </p>
          <p className="text-xs text-zinc-500 truncate">
            {isPreviewMode
              ? 'Place a WhatsApp order to save & track your parcel stages locally'
              : [customerName, deliveryZoneLabel].filter(Boolean).join(' · ')}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold tabular-nums shrink-0">
          <activeStage.Icon
            className={`w-4 h-4 ${
              isCompleted ? 'text-[#0F5C58]' : 'text-[#D94A32]'
            }`}
          />
          <span className={isCompleted ? 'text-[#0F5C58]' : 'text-zinc-900'}>
            {activeStage.label}
          </span>
          <span aria-hidden="true" className="text-zinc-300">
            ·
          </span>
          <span className="font-mono text-zinc-500">
            Step {activeIndex + 1}/{ORDER_STAGE_META.length}
          </span>
        </div>
      </div>

      {/* Interactive 4-Stage Visual Progress Bar */}
      <div className="relative pt-1">
        {/* Desktop/Tablet Connected Progress Rail behind the 4 step nodes */}
        <div
          aria-hidden="true"
          className="hidden sm:block absolute left-[12.5%] right-[12.5%] top-[22px] h-0.5 bg-zinc-200 rounded-full overflow-hidden"
        >
          <motion.div
            initial={false}
            animate={{ scaleX: progressRatio }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            style={{ transformOrigin: 'left center' }}
            className="h-full w-full bg-[#0F5C58]"
          />
        </div>

        {/* Mobile Progress Bar */}
        <div className="sm:hidden mb-3 space-y-1.5">
          <div className="h-1.5 w-full bg-zinc-200 rounded-full overflow-hidden">
            <motion.div
              initial={false}
              animate={{
                scaleX: (activeIndex + 1) / ORDER_STAGE_META.length,
              }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              style={{ transformOrigin: 'left center' }}
              className="h-full w-full bg-[#0F5C58]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 relative z-10">
          {ORDER_STAGE_META.map((stage, idx) => {
            const isPast = idx < activeIndex;
            const isCurrent = idx === activeIndex;
            const StageIcon = stage.Icon;

            return (
              <motion.button
                key={stage.id}
                type="button"
                aria-pressed={isCurrent}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => onSelectStatus(stage.id)}
                className={`group flex flex-col items-start sm:items-center text-left sm:text-center p-2.5 sm:p-2 rounded-xl border sm:border-transparent transition-colors duration-150 cursor-pointer min-h-[44px] focus-visible:outline-2 focus-visible:outline-[#0F5C58] ${
                  isCurrent
                    ? 'bg-[#FAF8F5] border-zinc-300 sm:bg-transparent'
                    : 'bg-white border-zinc-200 sm:bg-transparent hover:bg-[#FAF8F5] sm:hover:bg-transparent'
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-full flex items-center justify-center border transition-all duration-150 mb-1.5 sm:mb-2 ${
                    isPast
                      ? 'bg-[#0F5C58] border-[#0F5C58] text-white'
                      : isCurrent
                      ? isCompleted
                        ? 'bg-[#0F5C58] border-[#0F5C58] text-white ring-4 ring-[#0F5C58]/15'
                        : 'bg-[#D94A32] border-[#D94A32] text-white ring-4 ring-[#D94A32]/15'
                      : 'bg-[#FAF8F5] border-zinc-200 text-zinc-400 group-hover:border-zinc-400 group-hover:text-zinc-600'
                  }`}
                >
                  <StageIcon className="w-4 h-4" />
                </span>

                <span
                  className={`text-xs font-semibold whitespace-nowrap ${
                    isCurrent
                      ? isCompleted
                        ? 'text-[#0F5C58]'
                        : 'text-[#D94A32]'
                      : isPast
                      ? 'text-zinc-900'
                      : 'text-zinc-500 group-hover:text-zinc-800'
                  }`}
                >
                  {stage.label}
                </span>

                <span className="text-[11px] text-zinc-500 leading-tight mt-0.5 line-clamp-1">
                  {stage.shortHint}
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Active Stage Summary Footer (Clean surface + hairline border, no thick left bar) */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeStage.id}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="bg-[#FAF8F5] border border-zinc-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
        >
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-zinc-900">
              {activeStage.stepNumber}. {activeStage.label} Status
            </p>
            <p className="text-xs text-zinc-600 leading-relaxed">
              {activeStage.detailDescription}
            </p>
          </div>
          {!isPreviewMode && statusUpdatedAtIso && (
            <span className="text-[11px] font-mono text-zinc-400 tabular-nums shrink-0">
              Updated {formatDateTime(statusUpdatedAtIso)}
            </span>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
