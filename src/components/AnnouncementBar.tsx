import React from 'react';
import { X } from 'lucide-react';

interface AnnouncementBarProps {
  onDismiss: () => void;
  insideDhakaCharge?: number;
  subDhakaCharge?: number;
  outsideDhakaCharge?: number;
}

export const AnnouncementBar: React.FC<AnnouncementBarProps> = ({
  onDismiss,
  insideDhakaCharge = 80,
  subDhakaCharge = 100,
  outsideDhakaCharge = 130,
}) => {
  const announcements = [
    'New Seasonal Collection Live Across 13 Curated Categories',
    'Direct WhatsApp Ordering — No Account Required',
    `Delivery: Inside Dhaka ${insideDhakaCharge} BDT · Sub Dhaka ${subDhakaCharge} BDT · Outside Dhaka ${outsideDhakaCharge} BDT`,
    'Inspect Product in Front of Rider Before Accepting Cash on Delivery',
  ];

  const renderTrack = (keyPrefix: string) => (
    <div className="flex items-center gap-8 pr-8 shrink-0">
      {announcements.map((item, idx) => (
        <span
          key={`${keyPrefix}-${idx}`}
          className="inline-flex items-center gap-8 text-[11px] sm:text-xs font-semibold tracking-wide text-zinc-950 whitespace-nowrap tabular-nums"
        >
          <span>{item}</span>
          <span aria-hidden="true" className="text-zinc-900/50">
            ·
          </span>
        </span>
      ))}
    </div>
  );

  return (
    <div
      role="region"
      aria-label="Promotions and store announcements"
      className="relative w-full max-w-full bg-[#F89F8D] text-zinc-950 border-b border-[#e58977] h-8 flex items-center overflow-hidden select-none"
    >
      <div className="marquee-wrapper flex-1 min-w-0 max-w-full overflow-hidden pr-9">
        <div className="animate-marquee">
          {renderTrack('track-a')}
          {renderTrack('track-b')}
        </div>
      </div>

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss announcement bar"
        className="absolute right-1.5 top-1/2 -translate-y-1/2 z-10 p-1.5 rounded-md bg-[#F89F8D] text-zinc-900/80 hover:text-zinc-950 hover:bg-black/10 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-zinc-950"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
