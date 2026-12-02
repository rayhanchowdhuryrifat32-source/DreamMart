export function formatPrice(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safe.toLocaleString('en-US')} BDT`;
}

export function formatDateTime(ts: unknown): string {
  if (!ts) return '—';
  let date: Date | null = null;
  if (ts instanceof Date) {
    date = ts;
  } else if (typeof ts === 'object' && ts !== null && 'toDate' in ts) {
    const maybeFn = (ts as { toDate?: () => Date }).toDate;
    if (typeof maybeFn === 'function') {
      date = maybeFn();
    }
  } else if (typeof ts === 'number' || typeof ts === 'string') {
    date = new Date(ts);
  }
  if (!date || Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function generateOrderNumber(): string {
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `DRM-${rand}`;
}

/**
 * Normalizes a Bangladesh phone input by removing spaces, dashes, and optional +88/88 prefix,
 * returning an 11-digit string (e.g. "01712345678") if valid, or null if invalid.
 */
export function normalizeBdMobile(raw: string): string | null {
  const cleaned = raw.replace(/[\s\-()]/g, '');
  let local = cleaned;
  if (local.startsWith('+880')) {
    local = `0${local.slice(4)}`;
  } else if (local.startsWith('880')) {
    local = `0${local.slice(3)}`;
  }
  if (/^01[3-9]\d{8}$/.test(local)) {
    return local;
  }
  return null;
}

/**
 * Converts a valid Bangladesh WhatsApp number into international digits format for wa.me (e.g., 8801712345678).
 */
export function toWhatsAppInternationalNumber(raw: string): string | null {
  const local = normalizeBdMobile(raw);
  if (!local) return null;
  return `88${local}`;
}

export function containsBengaliScript(text?: string): boolean {
  if (!text) return false;
  return /[\u0980-\u09FF]/.test(text);
}

export function resolveColorSwatch(label: string): string {
  const key = label.trim().toLowerCase();
  if (key.includes('coral') || key.includes('terracotta') || key.includes('red')) return '#D94A32';
  if (key.includes('teal') || key.includes('forest')) return '#0F5C58';
  if (key.includes('navy') || key.includes('blue')) return '#1E3A5F';
  if (key.includes('olive')) return '#556B2F';
  if (key.includes('black') || key.includes('charcoal')) return '#18181B';
  if (key.includes('gray') || key.includes('grey') || key.includes('slate') || key.includes('gunmetal')) return '#64748B';
  if (key.includes('espresso') || key.includes('brown')) return '#5C4033';
  if (key.includes('cognac') || key.includes('amber') || key.includes('tan') || key.includes('brass')) return '#B45309';
  if (key.includes('mint')) return '#6EE7B7';
  if (key.includes('beige') || key.includes('sand') || key.includes('stone')) return '#D6C7B2';
  if (key.includes('ivory') || key.includes('cream') || key.includes('white')) return '#F5F5F0';
  return '#0F5C58';
}
