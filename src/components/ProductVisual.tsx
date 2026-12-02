import React, { useEffect, useState } from 'react';
import { Package } from 'lucide-react';

interface ProductVisualProps {
  imageUrl?: string;
  svgKey?: string;
  alt: string;
  className?: string;
}

export const ProductVisual: React.FC<ProductVisualProps> = ({
  imageUrl,
  svgKey,
  alt,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  if (imageUrl && !imgFailed) {
    return (
      <img
        src={imageUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        decoding="async"
        onError={() => setImgFailed(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`w-full h-full bg-gradient-to-br from-stone-100 via-zinc-100 to-stone-200 flex flex-col items-center justify-center p-6 select-none ${className}`}
      role="img"
      aria-label={alt}
    >
      {svgKey === 'stoneware' && (
        <svg viewBox="0 0 180 135" className="w-40 h-32 text-zinc-700" fill="none">
          <ellipse cx="90" cy="112" rx="56" ry="9" fill="#E4E4E7" />
          <rect x="44" y="48" width="40" height="58" rx="6" fill="#D6D3D1" stroke="#3F3F46" strokeWidth="2" />
          <path d="M84 58h9a9 9 0 0 1 0 18h-9" stroke="#3F3F46" strokeWidth="2" strokeLinecap="round" />
          <rect x="96" y="56" width="40" height="50" rx="6" fill="#A8A29E" stroke="#27272A" strokeWidth="2" />
          <path d="M136 65h8a8 8 0 0 1 0 16h-8" stroke="#27272A" strokeWidth="2" strokeLinecap="round" />
          <path d="M56 36c0-6 6-6 6-12M70 36c0-6 6-6 6-12" stroke="#71717A" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      )}
      {svgKey === 'textile' && (
        <svg viewBox="0 0 180 135" className="w-40 h-32 text-zinc-700" fill="none">
          <ellipse cx="90" cy="114" rx="58" ry="8" fill="#E4E4E7" />
          <rect x="34" y="40" width="112" height="22" rx="5" fill="#E7E5E4" stroke="#3F3F46" strokeWidth="2" />
          <rect x="38" y="62" width="104" height="22" rx="5" fill="#D6D3D1" stroke="#3F3F46" strokeWidth="2" />
          <rect x="42" y="84" width="96" height="22" rx="5" fill="#065F46" fillOpacity="0.18" stroke="#065F46" strokeWidth="2" />
          <path d="M46 51h88M50 73h80M54 95h72" stroke="#52525B" strokeWidth="1.2" strokeDasharray="4 4" />
        </svg>
      )}
      {svgKey === 'clock' && (
        <svg viewBox="0 0 180 135" className="w-40 h-32 text-zinc-700" fill="none">
          <ellipse cx="90" cy="114" rx="44" ry="8" fill="#E4E4E7" />
          <circle cx="90" cy="64" r="42" fill="#F5F5F4" stroke="#A16207" strokeWidth="3.5" />
          <circle cx="90" cy="64" r="35" fill="#FFFFFF" stroke="#E4E4E7" strokeWidth="1.5" />
          <path d="M90 35v5M90 88v5M61 64h5M114 64h5" stroke="#52525B" strokeWidth="2" strokeLinecap="round" />
          <path d="M90 64V44M90 64l14 9" stroke="#18181B" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="90" cy="64" r="3" fill="#065F46" />
        </svg>
      )}
      {svgKey === 'speaker' && (
        <svg viewBox="0 0 180 135" className="w-40 h-32 text-zinc-700" fill="none">
          <ellipse cx="90" cy="115" rx="52" ry="8" fill="#E4E4E7" />
          <rect x="48" y="28" width="84" height="80" rx="12" fill="#57534E" stroke="#27272A" strokeWidth="2" />
          <rect x="55" y="35" width="70" height="66" rx="8" fill="#27272A" />
          <circle cx="90" cy="74" r="20" fill="#3F3F46" stroke="#A8A29E" strokeWidth="2" />
          <circle cx="90" cy="74" r="7" fill="#18181B" />
          <circle cx="90" cy="46" r="6" fill="#52525B" />
        </svg>
      )}
      {svgKey === 'footwear' && (
        <svg viewBox="0 0 180 135" className="w-40 h-32 text-zinc-700" fill="none">
          <ellipse cx="90" cy="110" rx="62" ry="8" fill="#E4E4E7" />
          <path
            d="M36 86c0-18 14-34 26-34 8 0 14 14 32 18 18 4 46 6 50 18 2 6-2 14-14 14H44c-6 0-8-6-8-16Z"
            fill="#78350F"
            fillOpacity="0.82"
            stroke="#27272A"
            strokeWidth="2"
          />
          <path d="M38 96h104" stroke="#D6D3D1" strokeWidth="3" strokeLinecap="round" />
        </svg>
      )}
      {svgKey === 'beauty' && (
        <svg viewBox="0 0 180 135" className="w-40 h-32 text-zinc-700" fill="none">
          <ellipse cx="90" cy="114" rx="42" ry="7" fill="#E4E4E7" />
          <rect x="68" y="48" width="44" height="62" rx="8" fill="#B45309" fillOpacity="0.3" stroke="#78350F" strokeWidth="2" />
          <rect x="75" y="64" width="30" height="30" rx="3" fill="#FAFAF9" stroke="#D6D3D1" strokeWidth="1" />
          <rect x="81" y="34" width="18" height="14" rx="2" fill="#27272A" />
          <path d="M87 22h6v12h-6z" fill="#52525B" />
        </svg>
      )}
      {svgKey === 'lifestyle' && (
        <svg viewBox="0 0 180 135" className="w-40 h-32 text-zinc-700" fill="none">
          <ellipse cx="90" cy="114" rx="56" ry="8" fill="#E4E4E7" />
          <rect x="44" y="48" width="92" height="60" rx="8" fill="#065F46" fillOpacity="0.16" stroke="#065F46" strokeWidth="2" />
          <rect x="40" y="38" width="100" height="16" rx="4" fill="#065F46" fillOpacity="0.85" />
          <path d="M90 38v70" stroke="#FAFAF9" strokeWidth="3" />
        </svg>
      )}
      {!['stoneware', 'textile', 'clock', 'speaker', 'footwear', 'beauty', 'lifestyle'].includes(
        svgKey || ''
      ) && (
        <div className="flex flex-col items-center gap-2 text-zinc-500">
          <Package className="w-10 h-10 stroke-[1.5]" />
          <span className="text-xs font-medium text-center max-w-[160px] truncate">{alt}</span>
        </div>
      )}
    </div>
  );
};
