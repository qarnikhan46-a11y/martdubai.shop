export type ProductStatus = 'active' | 'draft' | 'archived';

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled'
  | 'Failed';

export const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Failed',
];

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
  productCount?: number;
}

export interface ProductImage {
  id: number;
  productId: number;
  url: string;
  altText: string;
  isPrimary: boolean;
  sortOrder: number;
}

export interface ProductVariant {
  id: number;
  productId: number;
  name: string;
  sku: string;
  priceFils: number;
  stockQty: number;
  isActive: boolean;
  sortOrder: number;
}

export interface BundleOffer {
  id: number;
  productId: number;
  productTitle?: string;
  label: string;
  quantity: number;
  totalPriceFils: number;
  unitPriceFils: number;
  savingsFils: number;
  badgeText: string;
  isPopular: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface Product {
  id: number;
  title: string;
  slug: string;
  sku: string;
  shortDesc: string;
  description: string;
  ingredients: string;
  allergensHas: string;
  allergensMay: string;
  categoryId: number | null;
  categoryName?: string;
  regularPriceFils: number;
  salePriceFils: number | null;
  effectivePriceFils: number;
  stockQty: number;
  trackInventory: boolean;
  status: ProductStatus;
  isFeatured: boolean;
  showInHero: boolean;
  heroSortOrder: number;
  tags: string[];
  coat: string;
  stageColor: string;
  proteinLabel: string;
  seoTitle: string;
  seoDescription: string;
  sortOrder: number;
  images: ProductImage[];
  variants: ProductVariant[];
  bundles: BundleOffer[];
  foilIndex: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface Banner {
  id: number;
  title: string;
  subtitle: string;
  imageUrl: string;
  ctaLabel: string;
  ctaLink: string;
  badgeText: string;
  bgColor: string;
  isActive: boolean;
  sortOrder: number;
}

export interface DealSectionItem {
  id: number;
  sectionId: number;
  productId: number;
  slotIndex: number;
  dealPriceFils: number | null;
  badgeText: string;
  productTitle: string;
  productSlug: string;
  productImage: string;
  regularPriceFils: number;
  effectivePriceFils: number;
  finalDealPriceFils: number;
  savingsFils: number;
  stageColor: string;
  foilIndex: number | null;
  inStock: boolean;
}

export interface DealSection {
  id: number;
  title: string;
  subtitle: string;
  slotLimit: number;
  sortOrder: number;
  isActive: boolean;
  items: DealSectionItem[];
  isFull: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HomepageSectionConfig {
  id:
    | 'banners'
    | 'hero_slider'
    | 'trust_strip'
    | 'shop_by_collection'
    | 'featured_two'
    | 'community_feedback'
    | 'why_choose_us'
    | 'add_review'
    | 'our_story'
    | 'our_journey'
    | 'newsletter'
    | 'deals'
    | 'categories'
    | 'featured_products'
    | 'best_sellers'
    | 'new_arrivals'
    | 'story'
    | 'cod_guarantee';
  label: string;
  enabled: boolean;
  order: number;
}

export interface WhyChooseRow {
  feature: string;
  ours: boolean;
  others: boolean;
}

export interface JourneyStep {
  step: string;
  title: string;
  description: string;
}

export interface CollectionCardConfig {
  title: string;
  slug: string;
  imageUrl: string;
  badgeNumber: number;
}

export interface SalesPopupItem {
  productId: number;
  timeLabel: string;
  badgeText: string;
  location?: string;
}

export interface SalesPopupConfig {
  enabled: boolean;
  intervalSeconds: number; // minimum 9 seconds between cards
  durationSeconds: number; // how long each card stays visible
  items: SalesPopupItem[];
}

export interface HomepageContentConfig {
  whyBadge: string;
  whySubtitle: string;
  whyHeading: string;
  whyDescription: string;
  whyCtaLabel: string;
  whyRows: WhyChooseRow[];
  storyBadge: string;
  storyHeading: string;
  storyHighlight: string;
  storyBody: string;
  storyCtaLabel: string;
  storyImageUrl: string;
  journeyBadge: string;
  journeyHeading: string;
  journeyDescription: string;
  journeySteps: JourneyStep[];
  facebookUrl: string;
  feedbackHeading: string;
  feedbackSubtitle: string;
  newsletterHeading: string;
  newsletterSubtitle: string;
  newsletterPlaceholder: string;
  newsletterButtonLabel: string;
  collectionCards: CollectionCardConfig[];
  salesPopup?: SalesPopupConfig;
}

export interface SocialLinksConfig {
  facebook: string;
  instagram: string;
  youtube: string;
  tiktok: string;
  x: string;
}

export interface PolicyPagesConfig {
  privacy: string;
  refund: string;
  shipping: string;
}

export interface WhatsAppSettings {
  enabled: boolean;
  phone: string;
  defaultMessage: string;
  position: 'bottom-right' | 'bottom-left';
}

export interface PixelPlatformConfig {
  enabled: boolean;
  pixelId: string;
}

export interface CustomPixelItem {
  id: string;
  name: string;
  platform: 'meta' | 'tiktok' | 'google' | 'gtm' | 'snapchat' | 'pinterest';
  pixelId: string;
  enabled: boolean;
}

export interface PixelSettings {
  meta: PixelPlatformConfig;
  tiktok: PixelPlatformConfig;
  google: PixelPlatformConfig;
  gtm: PixelPlatformConfig;
  snapchat: PixelPlatformConfig;
  pinterest: PixelPlatformConfig;
  custom: CustomPixelItem[];
}

export interface StoreSettings {
  storeName: string;
  websiteTitle: string;
  logoUrl: string;
  announcementEnabled: boolean;
  announcementText: string;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  footerAbout: string;
  footerCopyright: string;
  currency: string;
  currencyLabel: string;
  shippingFeeFils: number;
  freeDeliveryLabel: string;
  codBadgeText: string;
  sections: HomepageSectionConfig[];
  whatsapp: WhatsAppSettings;
  pixels: PixelSettings;
  activeThemeId?: string;
  openingGateEnabled?: boolean;
  featuredProductIds?: number[];
  homepageContent?: HomepageContentConfig;
  socialLinks?: SocialLinksConfig;
  policyPages?: PolicyPagesConfig;
}

export interface ProductReview {
  id: number;
  productId: number;
  productTitle: string;
  rating: number;
  authorName: string;
  email?: string;
  comment: string;
  approved: boolean;
  verified?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  createdAt: string;
}

export type AbandonedCheckoutStatus = 'abandoned' | 'contacted' | 'recovered';

export interface AbandonedCheckoutItem {
  productId: number;
  productTitle: string;
  productImage: string;
  variantName: string | null;
  bundleLabel: string | null;
  packs: number;
  lineTotalFils: number;
}

export interface AbandonedCheckout {
  checkoutId: string;
  sessionId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  emirate: string;
  address: string;
  couponCode: string;
  subtotalFils: number;
  itemCount: number;
  items: AbandonedCheckoutItem[];
  status: AbandonedCheckoutStatus;
  recoveredOrderNumber: string;
  createdAt: string;
  updatedAt: string;
}

export type PwaInstallPlatform = 'android' | 'ios' | 'desktop' | 'other';
export type PwaInstallDeviceType = 'mobile' | 'tablet' | 'desktop';
export type PwaInstallSource = 'header_button' | 'install_banner' | 'browser_prompt' | 'standalone_open';
export type PwaInstallStatus = 'active' | 'inactive' | 'uninstalled';
export type PwaBrowserName = 'Chrome' | 'Safari' | 'Edge' | 'Samsung' | 'Firefox' | 'Other';

export interface PwaInstallRecord {
  installId: string;
  platform: PwaInstallPlatform;
  deviceType: PwaInstallDeviceType;
  browser: PwaBrowserName;
  source: PwaInstallSource;
  installPage: string;
  lastPage: string;
  exitPage: string;
  status: PwaInstallStatus;
  isAppUser: boolean;
  sessionsCount: number;
  installedAt: string;
  lastSeenAt: string;
  updatedAt: string;
}

export interface DiscountCode {
  id: number;
  code: string;
  type: 'percent' | 'fixed' | 'tiered_comeback';
  value: number; // percent (1-100), fixed fils, or base discount fils at minOrderFils for tiered_comeback
  minOrderFils: number;
  maxDiscountFils: number | null;
  expiresAt: string | null;
  usageLimit: number | null;
  usedCount: number;
  scope: 'all' | 'products' | 'categories';
  scopeIds: number[];
  isActive: boolean;
  tierStepFils?: number | null;
  tierBonusFils?: number | null;
  isComebackCoupon?: boolean;
  customerName?: string | null;
  customerPhoneHash?: string | null;
  sourceOrderNumber?: string | null;
  whatsappSentAt?: string | null;
  createdAt: string;
}

export interface CartItem {
  key: string;
  productId: number;
  title: string;
  imageUrl: string;
  foilIndex: number | null;
  variantId: number | null;
  variantName: string | null;
  bundleId: number | null;
  bundleLabel: string | null;
  bundleQuantity: number; // pieces per bundle
  packs: number; // how many of this selection
  unitPriceFils: number; // estimated display unit price; ALWAYS recomputed on server
  lineTotalFils: number;
  regularTotalFils: number;
}

export interface OrderItem {
  id: number;
  orderId: number;
  productId: number | null;
  productTitle: string;
  productImage: string;
  variantId: number | null;
  variantName: string | null;
  bundleId: number | null;
  bundleLabel: string | null;
  quantity: number;
  unitPriceFils: number;
  lineTotalFils: number;
  regularUnitPriceFils: number;
}

export interface OrderStatusHistoryItem {
  id: number;
  orderId: number;
  fromStatus: string | null;
  toStatus: OrderStatus;
  note: string;
  changedBy: string;
  createdAt: string;
}

export interface Order {
  id: number;
  orderNumber: string;
  customerId: number | null;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  status: OrderStatus;
  subtotalFils: number;
  discountFils: number;
  shippingFils: number;
  totalFils: number;
  couponCode: string | null;
  paymentMethod: string;
  notes: string;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  history?: OrderStatusHistoryItem[];
}

export interface Customer {
  id: number;
  fullName: string;
  phone: string;
  address: string;
  totalOrders: number;
  totalSpentFils: number;
  firstOrderAt: string | null;
  lastOrderAt: string | null;
  isReturning: boolean;
  orders?: Order[];
}

export interface AnalyticsSummary {
  range: string;
  from: string;
  to: string;
  totalSalesFils: number;
  totalOrders: number;
  totalCustomers: number;
  averageOrderValueFils: number;
  conversionRate: number;
  totalProductsSold: number;
  pendingOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  revenueSeries: Array<{ date: string; salesFils: number; orders: number }>;
  bestSellingProducts: Array<{ productId: number | null; title: string; units: number; revenueFils: number }>;
  topCategories: Array<{ category: string; units: number; revenueFils: number }>;
  sessionsCount: number;
}

export interface LiveVisitorsSnapshot {
  activeCount: number;
  homepageCount: number;
  productPageCount: number;
  mostViewedProducts: Array<{ productId: number; title: string; views: number; activeNow: number }>;
  activeSessions: Array<{
    sessionId: string;
    currentPage: string;
    currentPath: string;
    productTitle: string | null;
    trafficSource: string;
    deviceType: string;
    country: string;
    lastSeenAt: string;
  }>;
  updatedAt: string;
}

let _activeCurrencyCode = 'AED';
let _activeCurrencyLabel = 'AED';
let _activeCurrencyDecimals = 2;

export function setActiveCurrency(label: string, decimals = 2, code?: string): void {
  const clean = String(label || 'AED').trim();
  if (clean) _activeCurrencyLabel = clean;
  if (code && /^[A-Z]{3}$/i.test(code.trim())) {
    _activeCurrencyCode = code.trim().toUpperCase();
  } else if (/^[A-Z]{3}$/i.test(clean)) {
    _activeCurrencyCode = clean.toUpperCase();
  }
  _activeCurrencyDecimals = Number.isFinite(decimals) && decimals >= 0 && decimals <= 3 ? decimals : 2;
}

export function getActiveCurrencyCode(): string {
  return _activeCurrencyCode;
}

export function getActiveCurrencyLabel(): string {
  return _activeCurrencyLabel;
}

export function formatAED(fils: number): string {
  const val = (Number(fils) || 0) / 100;
  const fixed = val.toFixed(_activeCurrencyDecimals);
  return `${_activeCurrencyLabel} ${fixed.replace(/\.00$/, '')}`;
}

export function formatAEDFull(fils: number): string {
  const val = (Number(fils) || 0) / 100;
  return `${_activeCurrencyLabel} ${val.toFixed(_activeCurrencyDecimals)}`;
}
