export type ProductCategory =
  | 'gents-winter'
  | 'ladies-winter'
  | 'kids-winter'
  | 'boys-fashion'
  | 'girls-fashion'
  | 'baby-collection'
  | 'home-decor'
  | 'electronics-gadgets'
  | 'jewelry-accessories'
  | 'couple-combo'
  | 'seasonal-product'
  | 'bag-collection'
  | 'other-categories';

export type DeliveryZone = 'inside_dhaka' | 'sub_dhaka' | 'outside_dhaka';

export interface Product {
  id: string;
  name: string;
  nameEn?: string;
  sku: string;
  category: ProductCategory;
  subcategory?: string;
  price: number;
  discountPrice?: number;
  stock: number;
  description: string;
  imageUrl?: string;
  images?: string[];
  svgKey?: string;
  variants?: string[];
  sizes?: string[];
  colors?: string[];
  featured?: boolean;
  badge?: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StoreSettings {
  storeName?: string;
  storeLogoUrl?: string;
  storeContactNumber?: string;
  storeAddress?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  youtubeUrl?: string;
  whatsappNumber: string;
  insideDhakaCharge: number;
  subDhakaCharge?: number;
  outsideDhakaCharge: number;
  returnPolicyRule1: string;
  returnPolicyRule2: string;
  returnPolicyRule3: string;
  orderContactInfo: string;
  seoTitle?: string;
  seoDescription?: string;
  ogImageUrl?: string;
  updatedAt?: unknown;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type LocalOrderStatus = 'Pending' | 'Confirmed' | 'Shipped' | 'Delivered';

export const LOCAL_ORDER_STATUSES: LocalOrderStatus[] = [
  'Pending',
  'Confirmed',
  'Shipped',
  'Delivered',
];

export interface LocalWhatsAppDraft {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  deliveryZoneLabel: string;
  address: string;
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  itemCount: number;
  createdAtIso: string;
  status?: LocalOrderStatus;
  statusUpdatedAtIso?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  variant: string;
  size: string;
  color: string;
}

export const DEFAULT_WHATSAPP_NUMBER = '+8801336729379';

export const DEFAULT_STORE_LOGO_URL =
  '/assets/aistudio/WhatsApp_Image_2026-12-06_at_10.18.50_PM_a865788c.jpeg';

export const DEFAULT_DELIVERY_CHARGES: Record<DeliveryZone, number> = {
  inside_dhaka: 80,
  sub_dhaka: 100,
  outside_dhaka: 130,
};

export const DELIVERY_ZONE_OPTIONS: {
  id: DeliveryZone;
  labelEn: string;
  descriptionEn: string;
  defaultCharge: number;
}[] = [
  {
    id: 'inside_dhaka',
    labelEn: 'Inside Dhaka City',
    descriptionEn: 'Express doorstep delivery across Dhaka Metro',
    defaultCharge: 80,
  },
  {
    id: 'sub_dhaka',
    labelEn: 'Sub Dhaka',
    descriptionEn: 'Savar, Gazipur, Narayanganj & Keraniganj',
    defaultCharge: 100,
  },
  {
    id: 'outside_dhaka',
    labelEn: 'Outside Dhaka City',
    descriptionEn: 'Nationwide courier delivery across Bangladesh',
    defaultCharge: 130,
  },
];

export const RETURN_POLICY_STATEMENT_BN =
  'ডেলিভারি ম্যান দাঁড়িয়ে থাকা অবস্থায় প্রোডাক্টটি চেক করে নিতে হবে, প্রোডাক্ট এর কোন ত্রুটি বের হলে তখনই রিটার্ন করতে পারবেন। ডেলিভারি ম্যান চলে যাওয়ার পর প্রোডাক্টটি রিটার্ন অথবা পরিবর্তন করে নিতে চাইলে অতিরিক্ত ডেলিভারি চার্জ প্রদান করতে হবে।';

export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  SKU_PATTERN: /^[A-Za-z0-9_-]+$/,
  BD_PHONE_PATTERN: /^01[3-9]\d{8}$/,
  WHATSAPP_PHONE_PATTERN: /^(\+?880|0)?1[3-9]\d{8}$/,
  PRODUCT_NAME_MAX: 120,
  SUBCATEGORY_MAX: 60,
  BADGE_MAX: 24,
  SKU_MAX: 32,
  DESCRIPTION_MAX: 5000,
  IMAGE_URL_MAX: 150000,
  PRODUCT_IMAGES_MAX: 6,
  VARIANTS_MAX: 10,
  REVIEW_COMMENT_MAX: 600,
  AUTHOR_NAME_MAX: 80,
  FULL_NAME_MAX: 100,
  PHONE_MAX: 24,
  ADDRESS_MAX: 300,
  DELIVERY_NOTE_MAX: 300,
  POLICY_RULE_MAX: 600,
  CONTACT_INFO_MAX: 300,
  SOCIAL_URL_MAX: 300,
  SEO_TITLE_MAX: 120,
  SEO_DESCRIPTION_MAX: 320,
} as const;

export const PRODUCT_BADGE_OPTIONS = [
  'New Arrival',
  'Best Seller',
  'Hot Deal',
  'Limited Edition',
  'Trending',
  'Featured',
] as const;

export const FIXED_CATEGORIES: ProductCategory[] = [
  'gents-winter',
  'ladies-winter',
  'kids-winter',
  'boys-fashion',
  'girls-fashion',
  'baby-collection',
  'home-decor',
  'electronics-gadgets',
  'jewelry-accessories',
  'couple-combo',
  'seasonal-product',
  'bag-collection',
  'other-categories',
];

export const CATEGORY_LABELS: Record<ProductCategory | 'all', string> = {
  all: 'All Products',
  'gents-winter': 'Gents Winter',
  'ladies-winter': 'Ladies Winter',
  'kids-winter': 'Kids Winter',
  'boys-fashion': 'Boys Fashion',
  'girls-fashion': 'Girls Fashion',
  'baby-collection': 'Baby Collection',
  'home-decor': 'Home & Decor',
  'electronics-gadgets': 'Electronics & Gadgets',
  'jewelry-accessories': 'Jewelry & Accessories',
  'couple-combo': 'Couple & Combo',
  'seasonal-product': 'Seasonal Product',
  'bag-collection': 'Bag Collection',
  'other-categories': 'Other Categories',
};

export const CATEGORY_SUBCATEGORIES: Record<ProductCategory, string[]> = {
  'gents-winter': ['Jacket & Hoodie', 'Sweater & Knit', 'Shawl & Thermal'],
  'ladies-winter': ['Cardigan & Coat', 'Winter Shawl', 'Woolen Kurti'],
  'kids-winter': ['Kids Hoodie Set', 'Winter Jacket', 'Warm Fleece'],
  'boys-fashion': ['Shirts & Overshirts', 'Panjabi & Polo', 'Denim & Chinos'],
  'girls-fashion': ['Kurti & Three-Piece', 'Tops & Tunics', 'Party Wear'],
  'baby-collection': ['Rompers & Sets', 'Soft Blankets', 'Baby Care'],
  'home-decor': ['Table Lamps', 'Bed Throws & Cushions', 'Wall & Tableware'],
  'electronics-gadgets': ['Audio & Headphones', 'Smart Speakers', 'Desk Gadgets'],
  'jewelry-accessories': ['Watches & Bracelets', 'Perfume & Fragrance', 'Minimal Jewelry'],
  'couple-combo': ['Couple T-Shirts', 'Matching Winter Combo', 'Gift Sets'],
  'seasonal-product': ['Festive Edition', 'Monsoon & Summer', 'Limited Seasonal'],
  'bag-collection': ['Leather Tote Bags', 'Backpacks', 'Travel & Crossbody'],
  'other-categories': ['Footwear', 'Skincare & Beauty', 'Everyday Essentials'],
};

export const DEFAULT_RETURN_POLICY_RULES = {
  rule1:
    'ডেলিভারি ম্যান দাঁড়িয়ে থাকা অবস্থায় প্রোডাক্টটি চেক করে নিতে হবে, প্রোডাক্ট এর কোন ত্রুটি বের হলে তখনই রিটার্ন করতে পারবেন।',
  rule2:
    'ডেলিভারি ম্যান চলে যাওয়ার পর প্রোডাক্টটি রিটার্ন অথবা পরিবর্তন করে নিতে চাইলে অতিরিক্ত ডেলিভারি চার্জ প্রদান করতে হবে।',
  rule3:
    'Verify customer name, delivery zone, mobile number, and full delivery address before sending on WhatsApp.',
} as const;

export const ADMIN_EMAIL = 'rayhanchowdhuryrifat32@gmail.com';

export function normalizeCategoryKey(raw: string): ProductCategory {
  if ((FIXED_CATEGORIES as string[]).includes(raw)) {
    return raw as ProductCategory;
  }
  const legacyMap: Record<string, ProductCategory> = {
    home: 'home-decor',
    kitchen: 'home-decor',
    apparel: 'boys-fashion',
    audio: 'electronics-gadgets',
    electronics: 'electronics-gadgets',
    accessories: 'bag-collection',
    watches: 'jewelry-accessories',
    fragrance: 'jewelry-accessories',
    lifestyle: 'couple-combo',
    footwear: 'other-categories',
    beauty: 'other-categories',
  };
  return legacyMap[raw] || 'other-categories';
}

export function getEffectivePrice(product: Pick<Product, 'price' | 'discountPrice'>): number {
  if (
    typeof product.discountPrice === 'number' &&
    product.discountPrice > 0 &&
    product.discountPrice < product.price
  ) {
    return product.discountPrice;
  }
  return product.price;
}

export function getProductGallery(product: Pick<Product, 'imageUrl' | 'images'>): string[] {
  const list: string[] = [];
  if (Array.isArray(product.images)) {
    for (const url of product.images) {
      if (typeof url === 'string' && url.trim() && !list.includes(url.trim())) {
        list.push(url.trim());
      }
    }
  }
  if (product.imageUrl && product.imageUrl.trim() && !list.includes(product.imageUrl.trim())) {
    list.unshift(product.imageUrl.trim());
  }
  return list;
}
