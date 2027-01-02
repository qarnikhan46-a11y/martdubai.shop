import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_STORE_SETTINGS } from '../data/defaultSettings';
import { resolveBundleOffer } from '../shared/bundles';
import {
  computeComebackExpiryIso,
  computeTieredComebackDiscountFils,
  DEFAULT_COMEBACK_BASE_DISCOUNT_FILS,
  DEFAULT_COMEBACK_EXPIRY_DAYS,
  DEFAULT_COMEBACK_MIN_ORDER_FILS,
  DEFAULT_COMEBACK_STEP_BONUS_FILS,
  DEFAULT_COMEBACK_STEP_FILS,
  formatTieredSavingsMessage,
  generateComebackCode,
  normalizePhoneDigits,
} from '../shared/comebackCoupon';
import { extractPixelId, type PixelPlatform } from '../shared/pixels';
import {
  formatAEDFull,
  type AbandonedCheckout,
  type AbandonedCheckoutItem,
  type AbandonedCheckoutStatus,
  type AnalyticsSummary,
  type Banner,
  type BundleOffer,
  type Category,
  type Customer,
  type DealSection,
  type DealSectionItem,
  type DiscountCode,
  type LiveVisitorsSnapshot,
  type NewsletterSubscriber,
  type Order,
  type OrderItem,
  type OrderStatus,
  type Product,
  type ProductImage,
  type ProductReview,
  type ProductVariant,
  type PwaBrowserName,
  type PwaInstallDeviceType,
  type PwaInstallPlatform,
  type PwaInstallRecord,
  type PwaInstallSource,
  type PwaInstallStatus,
  type StoreSettings,
} from '../shared/types';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

function toIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'object' && val !== null && 'seconds' in val) {
    return new Date(Number((val as { seconds: number }).seconds) * 1000).toISOString();
  }
  return new Date().toISOString();
}

let _idSeq = 0;
function nextNumericId(): number {
  _idSeq = (_idSeq + 1) % 900;
  const base = Math.floor(Date.now() / 1000) % 800000;
  return Math.max(1, base * 1000 + _idSeq + Math.floor(Math.random() * 99));
}

function slugify(text: string): string {
  return (text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120) || `item-${Date.now()}`;
}

export function normalizePhoneForTrack(phone: string): string {
  const digits = (phone || '').replace(/[^\d]/g, '');
  if (digits.startsWith('00971')) return digits.slice(5);
  if (digits.startsWith('971')) return digits.slice(3);
  if (digits.startsWith('0')) return digits.slice(1);
  return digits;
}

export async function computeTrackKey(orderNumber: string, phone: string): Promise<string> {
  const raw = `${orderNumber.trim().toUpperCase()}:${normalizePhoneForTrack(phone)}`;
  const buf = new TextEncoder().encode(raw);
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function computeEmailHash(email: string): Promise<string> {
  const raw = email.trim().toLowerCase();
  const buf = new TextEncoder().encode(`newsletter:${raw}`);
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function computePhoneHash(phone: string): Promise<string> {
  const digits = normalizePhoneDigits(phone);
  const buf = new TextEncoder().encode(`comeback:${digits}`);
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function ensureComebackCouponForOrder(params: {
  customerName: string;
  customerPhone: string;
  sourceOrderNumber: string;
  expiryDays?: number | null;
  forceNew?: boolean;
}): Promise<{ discount: DiscountCode; alreadyExisted: boolean }> {
  const cleanPhoneDigits = normalizePhoneDigits(params.customerPhone);
  if (cleanPhoneDigits.length < 7) {
    throw new Error('Customer phone number is required to generate a comeback coupon.');
  }
  const cleanOrderNum = String(params.sourceOrderNumber || '').trim().toUpperCase().slice(0, 40);
  const phoneHash = await computePhoneHash(params.customerPhone);

  // Query prior comeback coupons for this customer so repeat orders get a fresh varied name code
  const priorByPhoneSnap = await getDocs(
    query(collection(db, 'discounts'), where('customerPhoneHash', '==', phoneHash), limit(50)),
  );
  const prevCount = priorByPhoneSnap.size;

  // Dedupe by orderNumber (unless admin explicitly requests a brand-new code via forceNew)
  if (!params.forceNew && cleanOrderNum) {
    const existingForOrder = priorByPhoneSnap.docs.find(
      (d) => String(d.data().sourceOrderNumber || '').trim().toUpperCase() === cleanOrderNum,
    );
    if (existingForOrder) {
      const existing = existingForOrder.data() as DiscountCode;
      return {
        discount: { ...existing, createdAt: toIso(existing.createdAt) },
        alreadyExisted: true,
      };
    }
  }

  let variationIndex = prevCount;
  let code = generateComebackCode(params.customerName, variationIndex);
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const check = await getDoc(doc(db, 'discounts', code));
    if (!check.exists()) break;
    variationIndex += 1;
    code = generateComebackCode(params.customerName, variationIndex);
  }

  const nowIso = new Date().toISOString();
  const expiresAt = computeComebackExpiryIso(params.expiryDays ?? DEFAULT_COMEBACK_EXPIRY_DAYS);
  const cleanName = String(params.customerName || 'VIP Customer').trim().slice(0, 120);

  const cleanOrderNumSafe = cleanOrderNum || null;
  const payload = {
    id: nextNumericId(),
    code,
    type: 'tiered_comeback' as const,
    value: DEFAULT_COMEBACK_BASE_DISCOUNT_FILS,
    minOrderFils: DEFAULT_COMEBACK_MIN_ORDER_FILS,
    maxDiscountFils: null,
    tierStepFils: DEFAULT_COMEBACK_STEP_FILS,
    tierBonusFils: DEFAULT_COMEBACK_STEP_BONUS_FILS,
    isComebackCoupon: true,
    customerName: cleanName,
    customerPhoneHash: phoneHash,
    sourceOrderNumber: cleanOrderNumSafe,
    whatsappSentAt: null,
    expiresAt,
    usageLimit: 1,
    usedCount: 0,
    scope: 'all' as const,
    scopeIds: [] as number[],
    isActive: true,
    createdAt: nowIso,
    updatedAt: serverTimestamp(),
  };

  await setDoc(doc(db, 'discounts', code), payload);
  return {
    discount: { ...payload, createdAt: nowIso },
    alreadyExisted: false,
  };
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function stripUndefined<T extends Record<string, any>>(obj: T): T {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out as T;
}

function sanitizeProductForDoc(p: Product) {
  const regularPriceFils = Math.max(0, Math.round(Number(p.regularPriceFils) || 0));
  const salePriceFils =
    p.salePriceFils !== null && p.salePriceFils !== undefined && Number.isFinite(Number(p.salePriceFils))
      ? Math.max(0, Math.round(Number(p.salePriceFils)))
      : null;
  const effectivePriceFils =
    salePriceFils !== null && salePriceFils < regularPriceFils ? salePriceFils : regularPriceFils;

  return stripUndefined({
    id: Math.max(1, Math.round(Number(p.id) || nextNumericId())),
    title: String(p.title || '').trim().slice(0, 180),
    slug: String(p.slug || slugify(p.title)).trim().slice(0, 200),
    sku: String(p.sku || '').trim().slice(0, 80),
    shortDesc: String(p.shortDesc || '').trim().slice(0, 500),
    description: String(p.description || '').slice(0, 6000),
    ingredients: String(p.ingredients || '').slice(0, 2000),
    allergensHas: String(p.allergensHas || '').slice(0, 500),
    allergensMay: String(p.allergensMay || '').slice(0, 500),
    categoryId:
      p.categoryId !== null && p.categoryId !== undefined && Number.isFinite(Number(p.categoryId)) && Number(p.categoryId) > 0
        ? Math.round(Number(p.categoryId))
        : null,
    regularPriceFils,
    salePriceFils,
    effectivePriceFils,
    stockQty: Math.max(0, Math.round(Number(p.stockQty) || 0)),
    trackInventory: Boolean(p.trackInventory),
    status: (['active', 'draft', 'archived'].includes(p.status) ? p.status : 'active') as Product['status'],
    isFeatured: Boolean(p.isFeatured),
    showInHero: Boolean(p.showInHero),
    heroSortOrder: Math.max(0, Math.round(Number(p.heroSortOrder) || 0)),
    tags: Array.isArray(p.tags) ? p.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 30) : [],
    coat: String(p.coat || '').slice(0, 160),
    stageColor: String(p.stageColor || '#1D4ED8').slice(0, 40),
    proteinLabel: String(p.proteinLabel || '').slice(0, 60),
    seoTitle: String(p.seoTitle || '').slice(0, 200),
    seoDescription: String(p.seoDescription || '').slice(0, 400),
    sortOrder: Math.max(0, Math.round(Number(p.sortOrder) || 0)),
    images: (Array.isArray(p.images) ? p.images : []).slice(0, 10).map((img, i) => ({
      id: Math.max(1, Math.round(Number(img.id) || i + 1)),
      productId: Math.max(1, Math.round(Number(p.id) || 1)),
      url: String(img.url || '').trim().slice(0, 200000),
      altText: String(img.altText || p.title || '').slice(0, 160),
      isPrimary: i === 0 ? true : Boolean(img.isPrimary),
      sortOrder: i,
    })),
    variants: (Array.isArray(p.variants) ? p.variants : []).slice(0, 30).map((v, i) => ({
      id: Math.max(1, Math.round(Number(v.id) || i + 1)),
      productId: Math.max(1, Math.round(Number(p.id) || 1)),
      name: String(v.name || 'Standard').slice(0, 120),
      sku: String(v.sku || '').slice(0, 80),
      priceFils: Math.max(0, Math.round(Number(v.priceFils) || effectivePriceFils)),
      stockQty: Math.max(0, Math.round(Number(v.stockQty) || 0)),
      isActive: v.isActive !== false,
      sortOrder: i,
    })),
    bundles: (Array.isArray(p.bundles) ? p.bundles : []).slice(0, 20).map((b, i) => ({
      id: Math.max(1, Math.round(Number(b.id) || i + 1)),
      productId: Math.max(1, Math.round(Number(p.id) || 1)),
      label: String(b.label || `${b.quantity || 1} Pack`).slice(0, 120),
      quantity: Math.max(1, Math.round(Number(b.quantity) || 1)),
      totalPriceFils: Math.max(0, Math.round(Number(b.totalPriceFils) || 0)),
      unitPriceFils: Math.max(0, Math.round(Number(b.unitPriceFils) || 0)),
      savingsFils: Math.max(0, Math.round(Number(b.savingsFils) || 0)),
      badgeText: String(b.badgeText || '').slice(0, 60),
      isPopular: Boolean(b.isPopular),
      isActive: b.isActive !== false,
      sortOrder: i,
    })),
    foilIndex: p.foilIndex !== null && p.foilIndex !== undefined ? Math.max(0, Math.round(Number(p.foilIndex))) : null,
    createdAt: typeof p.createdAt === 'string' ? p.createdAt : new Date().toISOString(),
    updatedAt: serverTimestamp(),
  });
}

function hydrateDealSections(
  sections: DealSection[],
  products: Product[],
): DealSection[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  return sections
    .map((sec) => {
      const items: DealSectionItem[] = (Array.isArray(sec.items) ? sec.items : [])
        .map((it) => {
          const prod = byId.get(it.productId);
          if (!prod || prod.status !== 'active') return null;
          const finalDealPriceFils =
            it.dealPriceFils !== null && it.dealPriceFils !== undefined && it.dealPriceFils >= 0
              ? it.dealPriceFils
              : prod.effectivePriceFils;
          return {
            ...it,
            productTitle: prod.title,
            productSlug: prod.slug,
            productImage: prod.images[0]?.url || it.productImage || '',
            regularPriceFils: prod.regularPriceFils,
            effectivePriceFils: prod.effectivePriceFils,
            finalDealPriceFils,
            savingsFils: Math.max(0, prod.regularPriceFils - finalDealPriceFils),
            stageColor: prod.stageColor,
            foilIndex: prod.foilIndex,
            inStock: !prod.trackInventory || prod.stockQty > 0,
          };
        })
        .filter(Boolean) as DealSectionItem[];
      items.sort((a, b) => (a.slotIndex || 0) - (b.slotIndex || 0));
      return {
        ...sec,
        items,
        isFull: items.length >= (sec.slotLimit || 10),
      };
    })
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
}

function docToProduct(raw: any): Product {
  return {
    ...raw,
    createdAt: toIso(raw.createdAt),
    updatedAt: toIso(raw.updatedAt),
    images: Array.isArray(raw.images) ? raw.images : [],
    variants: Array.isArray(raw.variants) ? raw.variants : [],
    bundles: Array.isArray(raw.bundles) ? raw.bundles : [],
    tags: Array.isArray(raw.tags) ? raw.tags : [],
  } as Product;
}

function docToOrder(raw: any): Order {
  return {
    ...raw,
    createdAt: toIso(raw.createdAt),
    updatedAt: toIso(raw.updatedAt),
    items: Array.isArray(raw.items) ? raw.items : [],
    history: Array.isArray(raw.history) ? raw.history : [],
  } as Order;
}

function docToSettings(raw: any): { settings: StoreSettings; heroProductIds: number[] } {
  const { updatedAt: _u, heroProductIds, ...rest } = raw || {};
  const merged: StoreSettings = {
    ...DEFAULT_STORE_SETTINGS,
    ...rest,
    sections: Array.isArray(rest.sections) ? rest.sections : DEFAULT_STORE_SETTINGS.sections,
    whatsapp: rest.whatsapp || DEFAULT_STORE_SETTINGS.whatsapp,
    pixels: rest.pixels || DEFAULT_STORE_SETTINGS.pixels,
    openingGateEnabled: rest.openingGateEnabled !== false,
    featuredProductIds: Array.isArray(rest.featuredProductIds)
      ? rest.featuredProductIds.map((id: any) => Number(id)).filter((n: number) => Number.isFinite(n) && n > 0).slice(0, 2)
      : [],
    homepageContent: rest.homepageContent || undefined,
    socialLinks: rest.socialLinks || undefined,
    policyPages: rest.policyPages || undefined,
  };
  return {
    settings: merged,
    heroProductIds: Array.isArray(heroProductIds)
      ? heroProductIds.map((id) => Number(id)).filter((n) => Number.isFinite(n))
      : [],
  };
}

// Short-lived in-memory read cache + in-flight deduplication so parallel admin endpoints
// share a single Firestore collection scan (cutting reads by ~70% and speeding up load).
const _readCache = new Map<string, { ts: number; data: unknown }>();
const _inFlight = new Map<string, Promise<unknown>>();
const ADMIN_CACHE_TTL_MS = 15_000;

export function invalidateFirebaseReadCache(prefix?: string): void {
  if (!prefix) {
    _readCache.clear();
    return;
  }
  for (const key of _readCache.keys()) {
    if (key.startsWith(prefix)) _readCache.delete(key);
  }
}

async function getCachedSnapshot<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const cached = _readCache.get(key);
  if (cached && now - cached.ts < ttlMs) {
    return cached.data as T;
  }
  const existing = _inFlight.get(key);
  if (existing) {
    return (await existing) as T;
  }
  const promise = loader()
    .then((data) => {
      _readCache.set(key, { ts: Date.now(), data });
      return data;
    })
    .finally(() => {
      _inFlight.delete(key);
    });
  _inFlight.set(key, promise);
  return (await promise) as T;
}

const getCachedOrdersSnap = () =>
  getCachedSnapshot('col:orders', ADMIN_CACHE_TTL_MS, () =>
    getDocs(query(collection(db, 'orders'), limit(200))),
  );
const getCachedProductsSnap = () =>
  getCachedSnapshot('col:products', ADMIN_CACHE_TTL_MS, () =>
    getDocs(query(collection(db, 'products'), limit(200))),
  );
const getCachedCategoriesSnap = () =>
  getCachedSnapshot('col:categories', ADMIN_CACHE_TTL_MS, () =>
    getDocs(query(collection(db, 'categories'), limit(100))),
  );
const getCachedDealsSnap = () =>
  getCachedSnapshot('col:dealSections', ADMIN_CACHE_TTL_MS, () =>
    getDocs(query(collection(db, 'dealSections'), limit(50))),
  );
const getCachedBannersSnap = () =>
  getCachedSnapshot('col:banners', ADMIN_CACHE_TTL_MS, () =>
    getDocs(query(collection(db, 'banners'), limit(50))),
  );
const getCachedSettingsSnap = () =>
  getCachedSnapshot('doc:settings', ADMIN_CACHE_TTL_MS, () =>
    getDoc(doc(db, 'store', 'settings')),
  );
const getCachedDiscountsSnap = () =>
  getCachedSnapshot('col:discounts', ADMIN_CACHE_TTL_MS, () =>
    getDocs(query(collection(db, 'discounts'), limit(300))),
  );

export async function fetchStorefrontFromFirebase() {
  return getCachedSnapshot('storefront', 5_000, async () => {
  try {
    const [settingsSnap, catSnap, prodSnap, banSnap, dealSnap] = await Promise.all([
      getCachedSettingsSnap(),
      getCachedCategoriesSnap(),
      getCachedProductsSnap(),
      getCachedBannersSnap(),
      getCachedDealsSnap(),
    ]);

    if (!settingsSnap.exists()) {
      const { STOREFRONT_FALLBACK } = await import('../data/storefrontFallback');
      return {
        ...STOREFRONT_FALLBACK,
        _needsSeed: true,
      };
    }

    const { settings, heroProductIds } = docToSettings(settingsSnap.data());
    const allProducts = prodSnap.docs
      .map((d) => docToProduct(d.data()))
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    const activeProducts = allProducts.filter((p) => p.status === 'active');

    const categories: Category[] = catSnap.docs
      .map((d) => {
        const c = d.data() as Category;
        return {
          ...c,
          productCount: activeProducts.filter((p) => p.categoryId === c.id).length,
        };
      })
      .filter((c) => c.isActive !== false)
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

    const banners: Banner[] = banSnap.docs
      .map((d) => d.data() as Banner)
      .filter((b) => b.isActive !== false)
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

    const rawDeals: DealSection[] = dealSnap.docs
      .map((d) => ({
        ...(d.data() as DealSection),
        createdAt: toIso(d.data().createdAt),
        updatedAt: toIso(d.data().updatedAt),
      }))
      .filter((s) => s.isActive !== false);
    const dealSections = hydrateDealSections(rawDeals, activeProducts);

    let heroProducts: Product[] = [];
    if (heroProductIds.length > 0) {
      const byId = new Map(activeProducts.map((p) => [p.id, p]));
      heroProducts = heroProductIds.map((id) => byId.get(id)).filter(Boolean) as Product[];
    } else {
      heroProducts = activeProducts
        .filter((p) => p.showInHero)
        .sort((a, b) => (a.heroSortOrder || 0) - (b.heroSortOrder || 0));
      if (heroProducts.length === 0) heroProducts = activeProducts.slice(0, 6);
    }

    const bestSellerIds = activeProducts.filter((p) => p.isFeatured).map((p) => p.id);

    return {
      settings,
      categories,
      banners,
      products: activeProducts,
      heroProducts,
      dealSections,
      bestSellerIds,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'store/settings');
  }
  });
}

export async function seedInitialStoreToFirebase(): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Only the verified store owner can initialize store data.');
  }

  const { STOREFRONT_FALLBACK } = await import('../data/storefrontFallback');
  const batch = writeBatch(db);
  const heroIds = STOREFRONT_FALLBACK.heroProducts.map((p) => p.id);

  batch.set(doc(db, 'store', 'settings'), {
    ...STOREFRONT_FALLBACK.settings,
    heroProductIds: heroIds,
    updatedAt: serverTimestamp(),
  });

  for (const c of STOREFRONT_FALLBACK.categories) {
    batch.set(doc(db, 'categories', String(c.id)), {
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description || '',
      imageUrl: c.imageUrl || '',
      sortOrder: c.sortOrder || 0,
      isActive: c.isActive !== false,
      updatedAt: serverTimestamp(),
    });
  }

  for (const p of STOREFRONT_FALLBACK.products) {
    batch.set(doc(db, 'products', String(p.id)), sanitizeProductForDoc(p));
  }

  for (const b of STOREFRONT_FALLBACK.banners) {
    batch.set(doc(db, 'banners', String(b.id)), {
      id: b.id,
      title: b.title,
      subtitle: b.subtitle || '',
      imageUrl: b.imageUrl || '',
      ctaLabel: b.ctaLabel || 'Shop Now',
      ctaLink: b.ctaLink || '/products',
      badgeText: b.badgeText || '',
      bgColor: b.bgColor || '#0B132B',
      isActive: b.isActive !== false,
      sortOrder: b.sortOrder || 0,
      updatedAt: serverTimestamp(),
    });
  }

  for (const ds of STOREFRONT_FALLBACK.dealSections) {
    batch.set(doc(db, 'dealSections', String(ds.id)), {
      id: ds.id,
      title: ds.title,
      subtitle: ds.subtitle || '',
      slotLimit: ds.slotLimit || 10,
      sortOrder: ds.sortOrder || 0,
      isActive: ds.isActive !== false,
      items: (ds.items || []).map((it) => ({
        id: it.id,
        sectionId: ds.id,
        productId: it.productId,
        slotIndex: it.slotIndex || 1,
        dealPriceFils: it.dealPriceFils ?? null,
        badgeText: it.badgeText || '',
      })),
      createdAt: ds.createdAt || new Date().toISOString(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'store/settings');
  }
}

export async function replaceCatalogWithShopifyImport(): Promise<{
  deletedProducts: number;
  deletedCategories: number;
  importedProducts: number;
  importedCategories: number;
}> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Only the verified store owner can replace the store catalog.');
  }

  const [oldProdSnap, oldCatSnap] = await Promise.all([
    getDocs(query(collection(db, 'products'), limit(200))),
    getDocs(query(collection(db, 'categories'), limit(100))),
  ]);

  // Delete all old products and categories in safe batches
  const deleteOps: Array<{ ref: ReturnType<typeof doc> }> = [
    ...oldProdSnap.docs.map((d) => ({ ref: d.ref })),
    ...oldCatSnap.docs.map((d) => ({ ref: d.ref })),
  ];

  for (let i = 0; i < deleteOps.length; i += 400) {
    const b = writeBatch(db);
    for (const op of deleteOps.slice(i, i + 400)) {
      b.delete(op.ref);
    }
    await b.commit();
  }

  // Write the exact 8 categories and 39 imported products + updated store settings
  const { STOREFRONT_FALLBACK } = await import('../data/storefrontFallback');
  const writeBatch1 = writeBatch(db);
  for (const c of STOREFRONT_FALLBACK.categories) {
    writeBatch1.set(doc(db, 'categories', String(c.id)), {
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description || '',
      imageUrl: c.imageUrl || '',
      sortOrder: c.sortOrder || 0,
      isActive: c.isActive !== false,
      updatedAt: serverTimestamp(),
    });
  }
  for (const p of STOREFRONT_FALLBACK.products) {
    writeBatch1.set(doc(db, 'products', String(p.id)), sanitizeProductForDoc(p));
  }

  const heroIds = STOREFRONT_FALLBACK.heroProducts.map((p) => p.id);
  writeBatch1.set(doc(db, 'store', 'settings'), {
    ...STOREFRONT_FALLBACK.settings,
    contactPhone: '',
    whatsapp: { enabled: true, phone: '', defaultMessage: 'Hi MART DUBAI.SHOP, I have a question about a product.', position: 'bottom-right' },
    heroProductIds: heroIds,
    updatedAt: serverTimestamp(),
  });

  try {
    await writeBatch1.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'products');
  }

  return {
    deletedProducts: oldProdSnap.size,
    deletedCategories: oldCatSnap.size,
    importedProducts: STOREFRONT_FALLBACK.products.length,
    importedCategories: STOREFRONT_FALLBACK.categories.length,
  };
}

export interface CsvImportRow {
  title: string;
  slug?: string;
  sku?: string;
  description?: string;
  category?: string;
  regularPriceAed: number;
  salePriceAed?: number | null;
  stockQty?: number;
  tags?: string[];
  imageUrls: string[];
  status?: Product['status'];
}

export async function importProductsFromCsvRows(rows: CsvImportRow[]): Promise<{
  importedProducts: number;
  createdCategories: number;
  skippedRows: number;
}> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Only the verified store owner can import products.');
  }
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('No valid product rows found in the CSV file.');
  }

  const [catSnap, prodSnap] = await Promise.all([
    getDocs(query(collection(db, 'categories'), limit(100))),
    getDocs(query(collection(db, 'products'), limit(200))),
  ]);

  const catBySlug = new Map<string, Category>();
  let maxCatSort = 0;
  for (const d of catSnap.docs) {
    const c = d.data() as Category;
    catBySlug.set(slugify(c.slug || c.name), c);
    if ((c.sortOrder || 0) > maxCatSort) maxCatSort = c.sortOrder || 0;
  }

  const existingProdBySlug = new Map<string, Product>();
  let maxProdSort = 0;
  for (const d of prodSnap.docs) {
    const p = docToProduct(d.data());
    existingProdBySlug.set(slugify(p.slug || p.title), p);
    if ((p.sortOrder || 0) > maxProdSort) maxProdSort = p.sortOrder || 0;
  }

  const ops: Array<{ ref: ReturnType<typeof doc>; data: Record<string, any> }> = [];
  let createdCategories = 0;
  let importedProducts = 0;
  let skippedRows = 0;

  for (const row of rows) {
    const title = String(row.title || '').trim();
    if (!title) {
      skippedRows += 1;
      continue;
    }

    let categoryId: number | null = null;
    const rawCat = String(row.category || '').trim();
    if (rawCat) {
      const catSlug = slugify(rawCat);
      let existingCat = catBySlug.get(catSlug);
      if (!existingCat) {
        maxCatSort += 1;
        const newCatId = nextNumericId();
        existingCat = {
          id: newCatId,
          name: rawCat.slice(0, 120),
          slug: catSlug,
          description: `Curated ${rawCat} products delivered across the UAE.`,
          imageUrl: row.imageUrls[0] || '',
          sortOrder: maxCatSort,
          isActive: true,
        };
        catBySlug.set(catSlug, existingCat);
        ops.push({
          ref: doc(db, 'categories', String(newCatId)),
          data: {
            id: existingCat.id,
            name: existingCat.name,
            slug: existingCat.slug,
            description: existingCat.description,
            imageUrl: existingCat.imageUrl,
            sortOrder: existingCat.sortOrder,
            isActive: true,
            updatedAt: serverTimestamp(),
          },
        });
        createdCategories += 1;
      }
      categoryId = existingCat.id;
    }

    const pSlug = slugify(row.slug || title);
    const existingProd = existingProdBySlug.get(pSlug);
    const prodId = existingProd ? existingProd.id : nextNumericId();
    const regularPriceFils = Math.max(0, Math.round((Number(row.regularPriceAed) || 0) * 100));
    const salePriceFils =
      row.salePriceAed !== null && row.salePriceAed !== undefined && Number(row.salePriceAed) > 0 && Number(row.salePriceAed) < Number(row.regularPriceAed)
        ? Math.round(Number(row.salePriceAed) * 100)
        : null;
    const effectivePriceFils = salePriceFils !== null ? salePriceFils : regularPriceFils;
    const cleanImages = (row.imageUrls || [])
      .map((u) => String(u || '').trim())
      .filter(Boolean)
      .slice(0, 10)
      .map((url, idx) => ({
        id: idx + 1,
        productId: prodId,
        url,
        altText: title.slice(0, 160),
        isPrimary: idx === 0,
        sortOrder: idx,
      }));

    maxProdSort += 1;
    const productObj: Product = {
      id: prodId,
      title: title.slice(0, 180),
      slug: pSlug,
      sku: String(row.sku || existingProd?.sku || '').trim().slice(0, 80),
      shortDesc: existingProd?.shortDesc || String(row.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 220),
      description: String(row.description || existingProd?.description || '').slice(0, 6000),
      ingredients: existingProd?.ingredients || '',
      allergensHas: existingProd?.allergensHas || '',
      allergensMay: existingProd?.allergensMay || '',
      categoryId: categoryId ?? existingProd?.categoryId ?? null,
      regularPriceFils,
      salePriceFils,
      effectivePriceFils,
      stockQty: Number.isFinite(Number(row.stockQty)) ? Math.max(0, Math.round(Number(row.stockQty))) : existingProd?.stockQty ?? 50,
      trackInventory: true,
      status: row.status && ['active', 'draft', 'archived'].includes(row.status) ? row.status : 'active',
      isFeatured: existingProd?.isFeatured ?? importedProducts < 8,
      showInHero: existingProd?.showInHero ?? false,
      heroSortOrder: existingProd?.heroSortOrder ?? 0,
      tags: Array.isArray(row.tags) && row.tags.length > 0 ? row.tags.slice(0, 30) : existingProd?.tags || [],
      coat: existingProd?.coat || '',
      stageColor: existingProd?.stageColor || '#F5F5F3',
      proteinLabel: existingProd?.proteinLabel || '',
      seoTitle: existingProd?.seoTitle || title.slice(0, 160),
      seoDescription: existingProd?.seoDescription || '',
      sortOrder: existingProd?.sortOrder ?? maxProdSort,
      images: cleanImages.length > 0 ? cleanImages : existingProd?.images || [],
      variants: existingProd?.variants || [],
      bundles: existingProd?.bundles || [],
      foilIndex: existingProd?.foilIndex ?? null,
      createdAt: existingProd?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    ops.push({
      ref: doc(db, 'products', String(prodId)),
      data: sanitizeProductForDoc(productObj),
    });
    importedProducts += 1;
  }

  for (let i = 0; i < ops.length; i += 350) {
    const b = writeBatch(db);
    for (const op of ops.slice(i, i + 350)) {
      b.set(op.ref, op.data);
    }
    try {
      await b.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'products');
    }
  }

  return { importedProducts, createdCategories, skippedRows };
}

export async function computeQuoteFromFirebase(
  rawItems: Array<{ productId: number; variantId: number | null; bundleId: number | null; packs: number }>,
  couponCode?: string | null,
) {
  const [settingsSnap, prodSnap] = await Promise.all([
    getDoc(doc(db, 'store', 'settings')),
    getDocs(query(collection(db, 'products'), limit(200))),
  ]);

  const settings = settingsSnap.exists()
    ? docToSettings(settingsSnap.data()).settings
    : DEFAULT_STORE_SETTINGS;

  let products: Product[];
  if (prodSnap.docs.length > 0) {
    products = prodSnap.docs.map((d) => docToProduct(d.data()));
  } else {
    const { STOREFRONT_FALLBACK } = await import('../data/storefrontFallback');
    products = STOREFRONT_FALLBACK.products;
  }
  const byId = new Map(products.map((p) => [p.id, p]));

  const items: Array<{
    productId: number;
    productTitle: string;
    productImage: string;
    variantId: number | null;
    variantName: string | null;
    bundleId: number | null;
    bundleLabel: string | null;
    packs: number;
    quantity: number;
    unitPriceFils: number;
    lineTotalFils: number;
    regularUnitPriceFils: number;
    bundleSavingsFils: number;
  }> = [];

  let subtotalFils = 0;
  let bundleSavingsFils = 0;

  for (const r of rawItems) {
    const prod = byId.get(Number(r.productId));
    if (!prod) continue;
    const packs = Math.max(1, Math.min(50, Math.round(Number(r.packs) || 1)));
    const variant = r.variantId ? prod.variants.find((v) => v.id === Number(r.variantId)) || null : null;
    const unitRegular = variant ? variant.priceFils : prod.effectivePriceFils;
    const bundle = resolveBundleOffer(prod, r.bundleId, unitRegular);
    const qtyPerPack = bundle ? bundle.quantity : 1;
    const packPrice = bundle ? bundle.totalPriceFils : unitRegular;
    const lineTotal = packPrice * packs;
    const regularTotal = unitRegular * qtyPerPack * packs;
    const saved = Math.max(0, regularTotal - lineTotal);

    subtotalFils += lineTotal;
    bundleSavingsFils += saved;

    items.push({
      productId: prod.id,
      productTitle: prod.title,
      productImage: prod.images[0]?.url || '',
      variantId: variant?.id ?? null,
      variantName: variant?.name ?? null,
      bundleId: bundle?.id ?? null,
      bundleLabel: bundle?.label ?? null,
      packs,
      quantity: qtyPerPack * packs,
      unitPriceFils: Math.round(packPrice / qtyPerPack),
      lineTotalFils: lineTotal,
      regularUnitPriceFils: unitRegular,
      bundleSavingsFils: saved,
    });
  }

  let discountFils = 0;
  let appliedCode: string | null = null;
  let couponMessage: string | null = null;
  let couponValid = false;
  let freeDeliveryFromCoupon = false;

  const cleanCode = (couponCode || '').trim().toUpperCase();
  if (cleanCode && !/^[A-Z0-9_-]{1,40}$/.test(cleanCode)) {
    couponMessage = 'Invalid coupon code format (use letters, numbers, - or _).';
  } else if (cleanCode) {
    try {
      const discSnap = await getDoc(doc(db, 'discounts', cleanCode));
      if (!discSnap.exists()) {
        couponMessage = `Coupon "${cleanCode}" not found.`;
      } else {
        const disc = discSnap.data() as DiscountCode;
        let expired = false;
        if (disc.expiresAt) {
          const expRaw = String(disc.expiresAt).trim();
          const expMs = /^\d{4}-\d{2}-\d{2}$/.test(expRaw)
            ? new Date(`${expRaw}T23:59:59.999Z`).getTime()
            : new Date(expRaw).getTime();
          expired = Number.isFinite(expMs) && expMs < Date.now();
        }
        const overLimit =
          disc.usageLimit !== null &&
          disc.usageLimit !== undefined &&
          Number(disc.usageLimit) > 0 &&
          Number(disc.usedCount || 0) >= Number(disc.usageLimit);

        // Enforce scope (all / products / categories) cleanly & count eligible product selections
        const scope = disc.scope || 'all';
        const scopeIds = Array.isArray(disc.scopeIds) ? disc.scopeIds.map((x) => Number(x)) : [];
        let eligibleItems = items;
        if (scope === 'products' && scopeIds.length > 0) {
          eligibleItems = items.filter((it) => scopeIds.includes(Number(it.productId)));
        } else if (scope === 'categories' && scopeIds.length > 0) {
          eligibleItems = items.filter((it) => {
            const p = byId.get(it.productId);
            return p?.categoryId !== null && p?.categoryId !== undefined && scopeIds.includes(Number(p.categoryId));
          });
        }
        const eligibleSubtotalFils = eligibleItems.reduce((sum, it) => sum + it.lineTotalFils, 0);
        const eligibleProductCount = eligibleItems.reduce((sum, it) => sum + Math.max(1, Number(it.packs) || 1), 0);

        const effectiveMinOrderFils =
          disc.type === 'tiered_comeback'
            ? Math.max(100, Number(disc.minOrderFils) || DEFAULT_COMEBACK_MIN_ORDER_FILS)
            : Number(disc.minOrderFils) || 0;

        if (!disc.isActive) {
          couponMessage = `Coupon "${disc.code}" is currently disabled.`;
        } else if (expired) {
          couponMessage = `Coupon "${disc.code}" has expired.`;
        } else if (overLimit) {
          couponMessage = `Coupon "${disc.code}" has already been used.`;
        } else if (eligibleSubtotalFils <= 0) {
          couponMessage = `Coupon "${disc.code}" does not apply to items in your cart.`;
        } else if (eligibleSubtotalFils < effectiveMinOrderFils) {
          if (disc.type === 'tiered_comeback') {
            const baseOff = Math.max(0, Number(disc.value) || DEFAULT_COMEBACK_BASE_DISCOUNT_FILS);
            couponMessage = `Add ${formatAEDFull(effectiveMinOrderFils - eligibleSubtotalFils)} more to reach ${formatAEDFull(effectiveMinOrderFils)}+ and unlock ${formatAEDFull(baseOff)} OFF + FREE Delivery with "${disc.code}".`;
          } else {
            couponMessage = `Minimum order of ${formatAEDFull(effectiveMinOrderFils)} required for "${disc.code}".`;
          }
        } else {
          if (disc.type === 'tiered_comeback') {
            const tierOpts = {
              minOrderFils: effectiveMinOrderFils,
              baseDiscountFils: Number(disc.value) || DEFAULT_COMEBACK_BASE_DISCOUNT_FILS,
              stepFils: Number(disc.tierStepFils) || DEFAULT_COMEBACK_STEP_FILS,
              stepBonusFils: Number(disc.tierBonusFils ?? DEFAULT_COMEBACK_STEP_BONUS_FILS),
              itemCount: eligibleProductCount,
            };
            discountFils = computeTieredComebackDiscountFils(eligibleSubtotalFils, tierOpts);
            if (disc.maxDiscountFils && Number(disc.maxDiscountFils) > 0) {
              discountFils = Math.min(discountFils, Math.round(Number(disc.maxDiscountFils)));
            }
            appliedCode = disc.code;
            couponValid = true;
            freeDeliveryFromCoupon = true;
            couponMessage = formatTieredSavingsMessage(disc.code, eligibleSubtotalFils, discountFils, disc.expiresAt, tierOpts);
          } else {
            if (disc.type === 'percent') {
              discountFils = Math.round((eligibleSubtotalFils * Math.min(100, Math.max(0, Number(disc.value) || 0))) / 100);
            } else {
              discountFils = Math.min(eligibleSubtotalFils, Math.max(0, Math.round(Number(disc.value) || 0)));
            }
            if (disc.maxDiscountFils && Number(disc.maxDiscountFils) > 0) {
              discountFils = Math.min(discountFils, Math.round(Number(disc.maxDiscountFils)));
            }
            appliedCode = disc.code;
            couponValid = true;
            couponMessage = `Coupon ${disc.code} applied! You save ${formatAEDFull(discountFils)}.`;
          }
        }
      }
    } catch (err) {
      couponMessage = err instanceof Error ? `Could not verify coupon: ${err.message}` : 'Could not verify coupon.';
    }
  }

  const shippingFils = freeDeliveryFromCoupon ? 0 : Math.max(0, Math.round(settings.shippingFeeFils || 0));
  const totalFils = Math.max(0, subtotalFils - discountFils + shippingFils);

  return {
    items,
    subtotalFils,
    bundleSavingsFils,
    discountFils,
    shippingFils,
    totalFils,
    couponCode: appliedCode,
    couponMessage,
    couponValid,
  };
}

export async function placeOrderInFirebase(payload: {
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  couponCode?: string | null;
  items: Array<{ productId: number; variantId: number | null; bundleId: number | null; packs: number }>;
}): Promise<Order> {
  const quote = await computeQuoteFromFirebase(payload.items, payload.couponCode);
  if (quote.items.length === 0) {
    throw new Error('Your cart is empty.');
  }

  const orderIdNum = nextNumericId();
  const orderDocId = String(orderIdNum);
  const now = new Date();
  const yy = String(now.getFullYear()).slice(2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  const orderNumber = `MDS-${yy}${mm}${dd}-${rand}`;
  const cleanName = payload.customerName.trim().slice(0, 120);
  const cleanPhone = payload.customerPhone.trim().slice(0, 40);
  const cleanAddr = payload.deliveryAddress.trim().slice(0, 500);
  const trackKey = await computeTrackKey(orderNumber, cleanPhone);
  const nowIso = now.toISOString();

  const orderItems: OrderItem[] = quote.items.map((it, idx) => ({
    id: idx + 1,
    orderId: orderIdNum,
    productId: it.productId,
    productTitle: it.productTitle,
    productImage: it.productImage,
    variantId: it.variantId,
    variantName: it.variantName,
    bundleId: it.bundleId,
    bundleLabel: it.bundleLabel,
    quantity: it.quantity,
    unitPriceFils: it.unitPriceFils,
    lineTotalFils: it.lineTotalFils,
    regularUnitPriceFils: it.regularUnitPriceFils,
  }));

  const history = [
    {
      id: 1,
      orderId: orderIdNum,
      fromStatus: null,
      toStatus: 'Pending' as OrderStatus,
      note: 'Cash on Delivery order placed.',
      changedBy: 'Customer',
      createdAt: nowIso,
    },
  ];

  const batch = writeBatch(db);
  batch.set(doc(db, 'orders', orderDocId), {
    id: orderIdNum,
    orderNumber,
    trackKey,
    customerName: cleanName,
    customerPhone: cleanPhone,
    deliveryAddress: cleanAddr,
    paymentMethod: 'Cash on Delivery',
    status: 'Pending',
    subtotalFils: quote.subtotalFils,
    discountFils: quote.discountFils,
    shippingFils: quote.shippingFils,
    totalFils: quote.totalFils,
    couponCode: quote.couponCode || null,
    notes: '',
    isArchived: false,
    items: orderItems,
    history,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'orderTrack', trackKey), {
    orderId: orderDocId,
    orderNumber,
    status: 'Pending',
    paymentMethod: 'Cash on Delivery',
    subtotalFils: quote.subtotalFils,
    discountFils: quote.discountFils,
    shippingFils: quote.shippingFils,
    totalFils: quote.totalFils,
    couponCode: quote.couponCode || null,
    items: orderItems,
    history: [{ toStatus: 'Pending', createdAt: nowIso }],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (quote.couponValid && quote.couponCode) {
    batch.update(doc(db, 'discounts', quote.couponCode), {
      usedCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    if (quote.couponValid && quote.couponCode) {
      const msg = String((err as { message?: string; code?: string })?.message || '').toLowerCase();
      if (msg.includes('permission') || msg.includes('failed-precondition')) {
        throw new Error(`Coupon "${quote.couponCode}" is no longer available (already used or expired). Please remove it and try again.`);
      }
    }
    handleFirestoreError(err, OperationType.WRITE, `orders/${orderDocId}`);
  }

  return {
    id: orderIdNum,
    orderNumber,
    customerId: null,
    customerName: cleanName,
    customerPhone: cleanPhone,
    deliveryAddress: cleanAddr,
    status: 'Pending',
    subtotalFils: quote.subtotalFils,
    discountFils: quote.discountFils,
    shippingFils: quote.shippingFils,
    totalFils: quote.totalFils,
    couponCode: quote.couponCode || null,
    paymentMethod: 'Cash on Delivery',
    notes: '',
    isArchived: false,
    createdAt: nowIso,
    updatedAt: nowIso,
    items: orderItems,
    history,
  };
}

export async function trackOrderInFirebase(orderNumber: string, phone: string) {
  const cleanNum = orderNumber.trim().toUpperCase();
  const cleanPhone = phone.trim();
  if (!cleanNum || !cleanPhone) {
    throw new Error('Please enter both Order Number and Phone Number.');
  }
  const trackKey = await computeTrackKey(cleanNum, cleanPhone);
  try {
    const snap = await getDoc(doc(db, 'orderTrack', trackKey));
    if (!snap.exists()) {
      throw new Error('Order not found. Check your order number and phone number.');
    }
    const raw = snap.data();
    return {
      order: {
        orderNumber: raw.orderNumber,
        status: raw.status as OrderStatus,
        createdAt: toIso(raw.createdAt),
        totalFils: raw.totalFils,
        subtotalFils: raw.subtotalFils,
        discountFils: raw.discountFils,
        shippingFils: raw.shippingFils,
        paymentMethod: raw.paymentMethod,
        couponCode: raw.couponCode || null,
        items: Array.isArray(raw.items) ? raw.items : [],
        history: Array.isArray(raw.history) ? raw.history : [],
      },
    };
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Order not found')) throw err;
    handleFirestoreError(err, OperationType.GET, `orderTrack/${trackKey}`);
  }
}

export async function pingVisitorInFirebase(payload: {
  sessionId: string;
  page: string;
  path: string;
  productId?: number | null;
}) {
  const sid = (payload.sessionId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  if (!sid) return;
  try {
    await setDoc(doc(db, 'visitors', sid), {
      sessionId: sid,
      page: String(payload.page || 'Home').slice(0, 140),
      path: String(payload.path || '/').slice(0, 240),
      productId: payload.productId ? Math.max(1, Math.round(payload.productId)) : null,
      isActive: true,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking heartbeat
  }
}

export async function saveAbandonedCheckoutInFirebase(payload: {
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
  status: 'abandoned' | 'recovered';
  recoveredOrderNumber?: string;
  isNew: boolean;
}): Promise<boolean> {
  const cid = (payload.checkoutId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const sid = (payload.sessionId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || 'anon';
  if (!cid) return false;

  const customerName = String(payload.customerName || '').trim().slice(0, 120);
  const customerPhone = String(payload.customerPhone || '').trim().slice(0, 40);
  const customerEmail = String(payload.customerEmail || '').trim().slice(0, 160);
  if (customerName.length < 2 && customerPhone.length < 5 && customerEmail.length < 4) {
    return false;
  }

  const safeItems: AbandonedCheckoutItem[] = (payload.items || []).slice(0, 20).map((it) => ({
    productId: Math.max(0, Math.round(Number(it.productId) || 0)),
    productTitle: String(it.productTitle || '').slice(0, 160),
    productImage: String(it.productImage || '').slice(0, 600),
    variantName: it.variantName ? String(it.variantName).slice(0, 80) : null,
    bundleLabel: it.bundleLabel ? String(it.bundleLabel).slice(0, 80) : null,
    packs: Math.max(1, Math.min(500, Math.round(Number(it.packs) || 1))),
    lineTotalFils: Math.max(0, Math.min(50000000, Math.round(Number(it.lineTotalFils) || 0))),
  }));

  const fields = {
    checkoutId: cid,
    sessionId: sid,
    customerName,
    customerPhone,
    customerEmail,
    emirate: String(payload.emirate || '').trim().slice(0, 60),
    address: String(payload.address || '').trim().slice(0, 500),
    couponCode: String(payload.couponCode || '').trim().toUpperCase().slice(0, 40),
    subtotalFils: Math.max(0, Math.min(50000000, Math.round(Number(payload.subtotalFils) || 0))),
    itemCount: Math.max(0, Math.min(500, Math.round(Number(payload.itemCount) || 0))),
    items: safeItems,
    status: payload.status,
    recoveredOrderNumber: String(payload.recoveredOrderNumber || '').trim().slice(0, 40),
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = doc(db, 'abandonedCheckouts', cid);
    if (payload.isNew) {
      await setDoc(ref, {
        ...fields,
        status: 'abandoned',
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, fields);
    }
    return true;
  } catch {
    // Non-blocking background lead capture
    return false;
  }
}

export async function recordPwaInstallCreateInFirebase(payload: {
  installId: string;
  platform: PwaInstallPlatform;
  deviceType: PwaInstallDeviceType;
  browser: PwaBrowserName;
  source: PwaInstallSource;
  installPage: string;
  isAppUser: boolean;
}): Promise<boolean> {
  const id = (payload.installId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  if (!id) return false;
  const page = (String(payload.installPage || '/').trim() || '/').slice(0, 200);
  try {
    await setDoc(doc(db, 'pwaInstalls', id), {
      installId: id,
      platform: payload.platform,
      deviceType: payload.deviceType,
      browser: payload.browser,
      source: payload.source,
      installPage: page,
      lastPage: page,
      exitPage: page,
      status: 'active',
      isAppUser: Boolean(payload.isAppUser),
      sessionsCount: 1,
      installedAt: serverTimestamp(),
      lastSeenAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}

export async function recordPwaInstallHeartbeatInFirebase(payload: {
  installId: string;
  lastPage: string;
  exitPage?: string;
  isAppUser?: boolean;
  incrementSession?: boolean;
  status?: 'active' | 'uninstalled';
}): Promise<boolean> {
  const id = (payload.installId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  if (!id) return false;
  const lastPage = (String(payload.lastPage || '/').trim() || '/').slice(0, 200);
  const exitPage = (String(payload.exitPage || lastPage).trim() || '/').slice(0, 200);
  const nextStatus: 'active' | 'uninstalled' =
    payload.status === 'uninstalled' ? 'uninstalled' : 'active';
  const patch: Record<string, unknown> = {
    lastPage,
    exitPage,
    status: nextStatus,
    lastSeenAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (typeof payload.isAppUser === 'boolean') {
    patch.isAppUser = payload.isAppUser;
  }
  if (payload.incrementSession) {
    patch.sessionsCount = increment(1);
  }
  try {
    await updateDoc(doc(db, 'pwaInstalls', id), patch);
    return true;
  } catch {
    return false;
  }
}

export async function markPwaUninstalledInFirebase(
  installId: string,
  lastPage: string,
): Promise<boolean> {
  return recordPwaInstallHeartbeatInFirebase({
    installId,
    lastPage,
    exitPage: lastPage,
    isAppUser: false,
    incrementSession: false,
    status: 'uninstalled',
  });
}

function buildCustomersFromOrders(orders: Order[], q = ''): Customer[] {
  const map = new Map<string, Customer>();
  let nextId = 1;
  for (const o of orders) {
    const key = normalizePhoneForTrack(o.customerPhone) || o.customerPhone;
    let c = map.get(key);
    if (!c) {
      c = {
        id: nextId++,
        fullName: o.customerName,
        phone: o.customerPhone,
        address: o.deliveryAddress,
        totalOrders: 0,
        totalSpentFils: 0,
        firstOrderAt: o.createdAt,
        lastOrderAt: o.createdAt,
        isReturning: false,
        orders: [],
      };
      map.set(key, c);
    }
    c.totalOrders += 1;
    if (o.status !== 'Cancelled' && o.status !== 'Failed') {
      c.totalSpentFils += o.totalFils;
    }
    if (!c.firstOrderAt || o.createdAt < c.firstOrderAt) c.firstOrderAt = o.createdAt;
    if (!c.lastOrderAt || o.createdAt > c.lastOrderAt) c.lastOrderAt = o.createdAt;
    c.orders?.push(o);
  }
  let list = Array.from(map.values()).map((c) => ({ ...c, isReturning: c.totalOrders > 1 }));
  const clean = q.trim().toLowerCase();
  if (clean) {
    list = list.filter(
      (c) =>
        c.fullName.toLowerCase().includes(clean) ||
        c.phone.toLowerCase().includes(clean) ||
        c.address.toLowerCase().includes(clean),
    );
  }
  return list.sort((a, b) => b.totalSpentFils - a.totalSpentFils);
}

function buildAnalyticsFromOrders(
  orders: Order[],
  products: Product[],
  categories: Category[],
  range: string,
  customFrom?: string,
  customTo?: string,
): AnalyticsSummary {
  const now = new Date();
  let start = new Date(now);
  let end = new Date(now);

  if (range === 'today') {
    start.setHours(0, 0, 0, 0);
  } else if (range === 'yesterday') {
    start.setDate(now.getDate() - 1);
    start.setHours(0, 0, 0, 0);
    end = new Date(start);
    end.setHours(23, 59, 59, 999);
  } else if (range === '7d') {
    start.setDate(now.getDate() - 6);
    start.setHours(0, 0, 0, 0);
  } else if (range === '90d') {
    start.setDate(now.getDate() - 89);
    start.setHours(0, 0, 0, 0);
  } else if (range === 'custom' && customFrom && customTo) {
    start = new Date(customFrom);
    end = new Date(customTo);
    end.setHours(23, 59, 59, 999);
  } else {
    start.setDate(now.getDate() - 29);
    start.setHours(0, 0, 0, 0);
  }

  const inRange = orders.filter((o) => {
    const t = new Date(o.createdAt).getTime();
    return t >= start.getTime() && t <= end.getTime();
  });

  const validOrders = inRange.filter((o) => o.status !== 'Cancelled' && o.status !== 'Failed');
  const totalSalesFils = validOrders.reduce((s, o) => s + o.totalFils, 0);
  const totalOrders = inRange.length;
  const uniquePhones = new Set(inRange.map((o) => normalizePhoneForTrack(o.customerPhone)));
  const totalProductsSold = validOrders.reduce(
    (s, o) => s + o.items.reduce((is, it) => is + (it.quantity || 0), 0),
    0,
  );

  const seriesMap = new Map<string, { salesFils: number; orders: number }>();
  for (const o of inRange) {
    const day = o.createdAt.slice(0, 10);
    const cur = seriesMap.get(day) || { salesFils: 0, orders: 0 };
    cur.orders += 1;
    if (o.status !== 'Cancelled' && o.status !== 'Failed') cur.salesFils += o.totalFils;
    seriesMap.set(day, cur);
  }

  const prodMap = new Map<string, { productId: number | null; title: string; units: number; revenueFils: number }>();
  const prodById = new Map(products.map((p) => [p.id, p]));
  const catById = new Map(categories.map((c) => [c.id, c.name]));
  const catMap = new Map<string, { units: number; revenueFils: number }>();

  for (const o of validOrders) {
    for (const it of o.items) {
      const pk = String(it.productId ?? it.productTitle);
      const pv = prodMap.get(pk) || {
        productId: it.productId,
        title: it.productTitle,
        units: 0,
        revenueFils: 0,
      };
      pv.units += it.quantity || 0;
      pv.revenueFils += it.lineTotalFils || 0;
      prodMap.set(pk, pv);

      const prod = it.productId ? prodById.get(it.productId) : null;
      const catName = (prod?.categoryId && catById.get(prod.categoryId)) || 'General';
      const cv = catMap.get(catName) || { units: 0, revenueFils: 0 };
      cv.units += it.quantity || 0;
      cv.revenueFils += it.lineTotalFils || 0;
      catMap.set(catName, cv);
    }
  }

  return {
    range,
    from: start.toISOString(),
    to: end.toISOString(),
    totalSalesFils,
    totalOrders,
    totalCustomers: uniquePhones.size,
    averageOrderValueFils: validOrders.length ? Math.round(totalSalesFils / validOrders.length) : 0,
    conversionRate: 0,
    totalProductsSold,
    pendingOrders: inRange.filter((o) => o.status === 'Pending').length,
    deliveredOrders: inRange.filter((o) => o.status === 'Delivered').length,
    cancelledOrders: inRange.filter((o) => o.status === 'Cancelled').length,
    revenueSeries: Array.from(seriesMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, v]) => ({ date, salesFils: v.salesFils, orders: v.orders })),
    bestSellingProducts: Array.from(prodMap.values()).sort((a, b) => b.revenueFils - a.revenueFils).slice(0, 8),
    topCategories: Array.from(catMap.entries())
      .map(([category, v]) => ({ category, ...v }))
      .sort((a, b) => b.revenueFils - a.revenueFils)
      .slice(0, 6),
    sessionsCount: uniquePhones.size,
  };
}

export async function handleFirebaseApiRequest<T = any>(
  rawUrl: string,
  options: RequestInit = {},
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const parsedUrl = new URL(rawUrl, 'https://local.invalid');
  const pathname = parsedUrl.pathname;
  const search = parsedUrl.searchParams;
  let body: Record<string, any> = {};
  if (options.body && typeof options.body === 'string') {
    try {
      const parsed = JSON.parse(options.body);
      body = parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      body = {};
    }
  }
  // Invalidate cached snapshots immediately on any mutation so admin & storefront see fresh writes
  if (method !== 'GET' && !pathname.startsWith('/api/checkout/')) {
    invalidateFirebaseReadCache();
  }

  // ---- PUBLIC ENDPOINTS ----
  if (pathname === '/api/storefront' && method === 'GET') {
    return (await fetchStorefrontFromFirebase()) as T;
  }

  if (pathname === '/api/checkout/quote' && method === 'POST') {
    const quote = await computeQuoteFromFirebase(body.items || [], body.couponCode || null);
    return { quote } as T;
  }

  if (pathname === '/api/orders' && method === 'POST') {
    const order = await placeOrderInFirebase({
      customerName: body.customerName || '',
      customerPhone: body.customerPhone || '',
      deliveryAddress: body.deliveryAddress || '',
      couponCode: body.couponCode || null,
      items: body.items || [],
    });
    return { order } as T;
  }

  if (pathname === '/api/orders/track' && method === 'GET') {
    return (await trackOrderInFirebase(search.get('orderNumber') || '', search.get('phone') || '')) as T;
  }

  if (pathname === '/api/reviews' && method === 'GET') {
    const pidParam = search.get('productId');
    const pid = pidParam ? Number(pidParam) : null;
    try {
      const snap = await getDocs(
        query(collection(db, 'reviews'), where('approved', '==', true), limit(150)),
      );
      const reviews: ProductReview[] = snap.docs
        .map((d) => {
          const r = d.data();
          return {
            id: Number(r.id) || 0,
            productId: Number(r.productId) || 0,
            productTitle: String(r.productTitle || ''),
            rating: Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5))),
            authorName: String(r.authorName || ''),
            comment: String(r.comment || ''),
            approved: Boolean(r.approved),
            createdAt: toIso(r.createdAt),
            updatedAt: toIso(r.updatedAt),
          };
        })
        .filter((r) => (pid && Number.isFinite(pid) ? r.productId === pid : true))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return { reviews } as T;
    } catch {
      return { reviews: [] } as T;
    }
  }

  if (pathname === '/api/reviews' && method === 'POST') {
    const productId = Math.round(Number(body.productId ?? 0));
    const rating = Math.round(Number(body.rating));
    const authorName = String(body.authorName || '').trim().slice(0, 80);
    const email = String(body.email || '').trim().toLowerCase().slice(0, 160);
    const comment = String(body.comment || '').trim().slice(0, 800);
    const productTitle = String(body.productTitle || 'Store Experience').trim().slice(0, 180);

    if (!Number.isFinite(productId) || productId < 0) {
      throw new Error('Invalid product selected for review.');
    }
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      throw new Error('Please choose a rating between 1 and 5 stars.');
    }
    if (authorName.length < 2) {
      throw new Error('Please enter your name (at least 2 characters).');
    }
    if (email && !EMAIL_RE.test(email)) {
      throw new Error('Please enter a valid email address.');
    }
    if (body.requireEmail && !EMAIL_RE.test(email)) {
      throw new Error('Please enter a valid email address.');
    }
    if (comment.length < 5) {
      throw new Error('Please write a short review (at least 5 characters).');
    }

    const id = nextNumericId();
    const idStr = String(id);
    const payload = {
      id,
      productId,
      productTitle,
      rating,
      authorName,
      comment,
      approved: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'reviews', idStr), payload);
      if (email && EMAIL_RE.test(email)) {
        batch.set(doc(db, 'reviewContacts', idStr), {
          reviewId: idStr,
          email,
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `reviews/${id}`);
    }
    return {
      ok: true,
      review: {
        ...payload,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    } as T;
  }

  // ---- NEWSLETTER (PII-isolated, SHA-256 doc ID prevents duplicates) ----
  if (pathname === '/api/newsletter' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase().slice(0, 160);
    if (!EMAIL_RE.test(email)) {
      throw new Error('Please enter a valid email address.');
    }
    const subId = await computeEmailHash(email);
    try {
      await setDoc(doc(db, 'newsletterSubscribers', subId), {
        email,
        createdAt: serverTimestamp(),
      });
      return { ok: true, duplicate: false, message: 'Thank you for subscribing!' } as T;
    } catch (err: any) {
      const msg = String(err?.message || err?.code || '').toLowerCase();
      // Since update/overwrite is denied by rules, a permission-denied on an existing hash ID means already subscribed.
      if (msg.includes('permission') || msg.includes('already-exists')) {
        return { ok: true, duplicate: true, message: 'You are already subscribed to our community!' } as T;
      }
      handleFirestoreError(err, OperationType.CREATE, `newsletterSubscribers/${subId}`);
    }
  }

  // ---- ADMIN UPLOAD (compressed data URL <= 190KB or HTTPS URL hint) ----
  if (pathname === '/api/admin/upload' && method === 'POST') {
    const dataUrl = String(body.dataUrl || '');
    if (dataUrl.length > 190000) {
      throw new Error('Image is too large for Firestore (max ~140 KB). Please paste an HTTPS image URL instead.');
    }
    return { url: dataUrl } as T;
  }

  // ---- ADMIN ORDERS ----
  if (pathname === '/api/admin/orders' && method === 'GET') {
    try {
      const snap = await getCachedOrdersSnap();
      let orders = snap.docs
        .map((d) => docToOrder(d.data()))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      const showArchived = search.get('archived') === '1';
      orders = orders.filter((o) => (showArchived ? o.isArchived : !o.isArchived));
      const status = search.get('status');
      if (status && status !== 'all') orders = orders.filter((o) => o.status === status);
      const q = (search.get('q') || '').trim().toLowerCase();
      if (q) {
        orders = orders.filter(
          (o) =>
            o.orderNumber.toLowerCase().includes(q) ||
            o.customerName.toLowerCase().includes(q) ||
            o.customerPhone.toLowerCase().includes(q) ||
            o.deliveryAddress.toLowerCase().includes(q),
        );
      }
      const from = search.get('from');
      const to = search.get('to');
      if (from) orders = orders.filter((o) => o.createdAt.slice(0, 10) >= from);
      if (to) orders = orders.filter((o) => o.createdAt.slice(0, 10) <= to);
      return { orders } as T;
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'orders');
    }
  }

  const orderStatusMatch = pathname.match(/^\/api\/admin\/orders\/(\d+)\/status$/);
  if (orderStatusMatch && method === 'PATCH') {
    const id = orderStatusMatch[1];
    const ref = doc(db, 'orders', id);
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Order not found.');
    const raw = snap.data();
    const cur = docToOrder(raw);
    const nextStatus = body.status as OrderStatus;
    const nowIso = new Date().toISOString();
    const nextHistory = [
      ...(cur.history || []),
      {
        id: (cur.history?.length || 0) + 1,
        orderId: cur.id,
        fromStatus: cur.status,
        toStatus: nextStatus,
        note: String(body.note || `Updated to ${nextStatus}`).slice(0, 200),
        changedBy: auth.currentUser?.email || 'Admin',
        createdAt: nowIso,
      },
    ].slice(-80);
    const batch = writeBatch(db);
    batch.update(ref, { status: nextStatus, history: nextHistory, updatedAt: serverTimestamp() });
    if (raw.trackKey) {
      batch.update(doc(db, 'orderTrack', raw.trackKey), {
        status: nextStatus,
        history: nextHistory.map((h) => ({ toStatus: h.toStatus, createdAt: h.createdAt })),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${id}`);
    }

    let comebackCoupon: DiscountCode | null = null;
    let comebackAlreadyExisted = false;
    if (nextStatus === 'Delivered' && cur.customerPhone) {
      try {
        const res = await ensureComebackCouponForOrder({
          customerName: cur.customerName,
          customerPhone: cur.customerPhone,
          sourceOrderNumber: cur.orderNumber,
        });
        comebackCoupon = res.discount;
        comebackAlreadyExisted = res.alreadyExisted;
      } catch (err) {
        console.warn('Could not auto-create comeback coupon on delivery:', err);
      }
    }

    return {
      order: { ...cur, status: nextStatus, history: nextHistory, updatedAt: nowIso },
      comebackCoupon,
      comebackAlreadyExisted,
    } as T;
  }

  const orderNotesMatch = pathname.match(/^\/api\/admin\/orders\/(\d+)\/notes$/);
  if (orderNotesMatch && method === 'PATCH') {
    const id = orderNotesMatch[1];
    const ref = doc(db, 'orders', id);
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Order not found.');
    const cur = docToOrder(snap.data());
    const notes = String(body.notes || '').slice(0, 1000);
    await updateDoc(ref, { notes, updatedAt: serverTimestamp() });
    return { order: { ...cur, notes, updatedAt: new Date().toISOString() } } as T;
  }

  const orderArchiveMatch = pathname.match(/^\/api\/admin\/orders\/(\d+)\/archive$/);
  if (orderArchiveMatch && method === 'PATCH') {
    const id = orderArchiveMatch[1];
    await updateDoc(doc(db, 'orders', id), { isArchived: Boolean(body.archived), updatedAt: serverTimestamp() });
    return { ok: true } as T;
  }

  const orderDelMatch = pathname.match(/^\/api\/admin\/orders\/(\d+)$/);
  if (orderDelMatch && method === 'DELETE') {
    const id = orderDelMatch[1];
    const ref = doc(db, 'orders', id);
    const snap = await getDoc(ref);
    const batch = writeBatch(db);
    batch.delete(ref);
    if (snap.exists() && snap.data().trackKey) {
      batch.delete(doc(db, 'orderTrack', snap.data().trackKey));
    }
    await batch.commit();
    return { ok: true } as T;
  }

  // ---- ADMIN PRODUCTS ----
  if (pathname === '/api/admin/products' && method === 'GET') {
    const snap = await getCachedProductsSnap();
    const products = snap.docs
      .map((d) => docToProduct(d.data()))
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    return { products } as T;
  }

  if (pathname === '/api/admin/products' && method === 'POST') {
    const id = nextNumericId();
    const images: ProductImage[] = Array.isArray(body.images)
      ? body.images.slice(0, 10).map((img: any, i: number) => ({
          id: i + 1,
          productId: id,
          url: String(img.url || img).trim(),
          altText: String(img.altText || body.title || ''),
          isPrimary: i === 0,
          sortOrder: i,
        }))
      : [];
    const prodData = sanitizeProductForDoc({
      ...body,
      id,
      slug: body.slug || slugify(body.title),
      images,
      variants: Array.isArray(body.variants) ? body.variants : [],
      bundles: Array.isArray(body.bundles) ? body.bundles : [],
      createdAt: new Date().toISOString(),
    } as Product);
    await setDoc(doc(db, 'products', String(id)), prodData);
    return { product: docToProduct(prodData) } as T;
  }

  const prodMatch = pathname.match(/^\/api\/admin\/products\/(\d+)$/);
  if (prodMatch && method === 'PUT') {
    const id = Number(prodMatch[1]);
    const ref = doc(db, 'products', String(id));
    const existing = await getDoc(ref);
    const prev = existing.exists() ? docToProduct(existing.data()) : ({} as Product);
    const prodData = sanitizeProductForDoc({
      ...prev,
      ...body,
      id,
      slug: body.slug || prev.slug || slugify(body.title || prev.title),
      variants: Array.isArray(body.variants) ? body.variants : prev.variants || [],
      bundles: Array.isArray(body.bundles) ? body.bundles : prev.bundles || [],
    } as Product);
    await setDoc(ref, prodData);
    return { product: docToProduct(prodData) } as T;
  }
  if (prodMatch && method === 'DELETE') {
    await deleteDoc(doc(db, 'products', prodMatch[1]));
    return { ok: true } as T;
  }

  // ---- ADMIN CATEGORIES ----
  if (pathname === '/api/admin/categories' && method === 'GET') {
    const [catSnap, prodSnap] = await Promise.all([
      getCachedCategoriesSnap(),
      getCachedProductsSnap(),
    ]);
    const prods = prodSnap.docs.map((d) => docToProduct(d.data()));
    const categories: Category[] = catSnap.docs
      .map((d) => {
        const c = d.data() as Category;
        return { ...c, productCount: prods.filter((p) => p.categoryId === c.id).length };
      })
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    return { categories } as T;
  }

  if (pathname === '/api/admin/categories' && method === 'POST') {
    const id = nextNumericId();
    const payload = {
      id,
      name: String(body.name || '').trim().slice(0, 120),
      slug: slugify(body.slug || body.name),
      description: String(body.description || '').slice(0, 500),
      imageUrl: String(body.imageUrl || '').slice(0, 200000),
      sortOrder: Math.max(0, Math.round(Number(body.sortOrder) || 0)),
      isActive: body.isActive !== false,
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'categories', String(id)), payload);
    return { category: payload } as T;
  }

  const catMatch = pathname.match(/^\/api\/admin\/categories\/(\d+)$/);
  if (catMatch && method === 'PUT') {
    const id = Number(catMatch[1]);
    const payload = {
      id,
      name: String(body.name || '').trim().slice(0, 120),
      slug: slugify(body.slug || body.name),
      description: String(body.description || '').slice(0, 500),
      imageUrl: String(body.imageUrl || '').slice(0, 200000),
      sortOrder: Math.max(0, Math.round(Number(body.sortOrder) || 0)),
      isActive: body.isActive !== false,
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'categories', String(id)), payload);
    return { category: payload } as T;
  }
  if (catMatch && method === 'DELETE') {
    await deleteDoc(doc(db, 'categories', catMatch[1]));
    return { ok: true } as T;
  }

  // ---- ADMIN DISCOUNTS ----
  if (pathname === '/api/admin/discounts' && method === 'GET') {
    const snap = await getCachedDiscountsSnap();
    const discounts = snap.docs
      .map((d) => ({
        ...(d.data() as DiscountCode),
        createdAt: toIso(d.data().createdAt),
      }))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    return { discounts } as T;
  }

  if (pathname === '/api/admin/discounts/comeback' && method === 'POST') {
    const res = await ensureComebackCouponForOrder({
      customerName: String(body.customerName || 'VIP Customer'),
      customerPhone: String(body.customerPhone || ''),
      sourceOrderNumber: String(body.orderNumber || ''),
      expiryDays: body.expiryDays ? Number(body.expiryDays) : DEFAULT_COMEBACK_EXPIRY_DAYS,
      forceNew: Boolean(body.forceNew),
    });
    return res as T;
  }

  const discWaMatch = pathname.match(/^\/api\/admin\/discounts\/(\d+)\/whatsapp-sent$/);
  if (discWaMatch && method === 'POST') {
    const id = Number(discWaMatch[1]);
    const snap = await getDocs(query(collection(db, 'discounts'), limit(300)));
    const found = snap.docs.find((d) => d.data().id === id);
    if (!found) throw new Error('Discount not found.');
    const sentAt = new Date().toISOString();
    await updateDoc(found.ref, {
      whatsappSentAt: sentAt,
      updatedAt: serverTimestamp(),
    });
    return { ok: true, whatsappSentAt: sentAt } as T;
  }

  if (pathname === '/api/admin/discounts' && method === 'POST') {
    const id = nextNumericId();
    const code = String(body.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 40);
    if (!code) throw new Error('Valid coupon code is required.');
    const discType =
      body.type === 'tiered_comeback'
        ? 'tiered_comeback'
        : body.type === 'fixed'
          ? 'fixed'
          : 'percent';
    const isComeback = discType === 'tiered_comeback' || Boolean(body.isComebackCoupon);
    const payload = {
      id,
      code,
      type: discType,
      value: Math.max(1, Math.round(Number(body.value) || (discType === 'tiered_comeback' ? DEFAULT_COMEBACK_BASE_DISCOUNT_FILS : 10))),
      minOrderFils: Math.max(0, Math.round(Number(body.minOrderFils) || (discType === 'tiered_comeback' ? DEFAULT_COMEBACK_MIN_ORDER_FILS : 0))),
      maxDiscountFils: body.maxDiscountFils ? Math.max(0, Math.round(Number(body.maxDiscountFils))) : null,
      tierStepFils: discType === 'tiered_comeback' ? Math.max(100, Math.round(Number(body.tierStepFils) || DEFAULT_COMEBACK_STEP_FILS)) : null,
      tierBonusFils: discType === 'tiered_comeback' ? Math.max(0, Math.round(Number(body.tierBonusFils ?? DEFAULT_COMEBACK_STEP_BONUS_FILS))) : null,
      isComebackCoupon: isComeback,
      customerName: body.customerName ? String(body.customerName).trim().slice(0, 120) : null,
      customerPhoneHash: body.customerPhoneHash ? String(body.customerPhoneHash).trim().slice(0, 128) : null,
      sourceOrderNumber: body.sourceOrderNumber ? String(body.sourceOrderNumber).trim().toUpperCase().slice(0, 40) : null,
      whatsappSentAt: null,
      expiresAt: body.expiresAt || (discType === 'tiered_comeback' ? computeComebackExpiryIso(DEFAULT_COMEBACK_EXPIRY_DAYS) : null),
      usageLimit: body.usageLimit ? Math.max(0, Math.round(Number(body.usageLimit))) : discType === 'tiered_comeback' ? 1 : null,
      usedCount: 0,
      scope: ['all', 'products', 'categories'].includes(body.scope) ? body.scope : 'all',
      scopeIds: Array.isArray(body.scopeIds) ? body.scopeIds.map(Number) : [],
      isActive: body.isActive !== false,
      createdAt: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'discounts', code), payload);
    return { discount: payload } as T;
  }

  const discMatch = pathname.match(/^\/api\/admin\/discounts\/(\d+)$/);
  if (discMatch && (method === 'PUT' || method === 'DELETE')) {
    const id = Number(discMatch[1]);
    const snap = await getDocs(query(collection(db, 'discounts'), limit(300)));
    const found = snap.docs.find((d) => d.data().id === id);
    if (!found) throw new Error('Discount not found.');
    if (method === 'DELETE') {
      await deleteDoc(found.ref);
      return { ok: true } as T;
    }
    const newCode = String(body.code || found.id).trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 40);
    const prev = found.data();
    const discType =
      body.type === 'tiered_comeback'
        ? 'tiered_comeback'
        : body.type === 'fixed'
          ? 'fixed'
          : 'percent';
    const payload = {
      id,
      code: newCode,
      type: discType,
      value: Math.max(1, Math.round(Number(body.value) || prev.value || 10)),
      minOrderFils: Math.max(0, Math.round(Number(body.minOrderFils) || 0)),
      maxDiscountFils: body.maxDiscountFils ? Math.max(0, Math.round(Number(body.maxDiscountFils))) : null,
      tierStepFils:
        discType === 'tiered_comeback'
          ? Math.max(100, Math.round(Number(body.tierStepFils) || Number(prev.tierStepFils) || DEFAULT_COMEBACK_STEP_FILS))
          : null,
      tierBonusFils:
        discType === 'tiered_comeback'
          ? Math.max(0, Math.round(Number(body.tierBonusFils ?? prev.tierBonusFils ?? DEFAULT_COMEBACK_STEP_BONUS_FILS)))
          : null,
      isComebackCoupon: discType === 'tiered_comeback' || Boolean(prev.isComebackCoupon),
      customerName: body.customerName !== undefined ? (body.customerName ? String(body.customerName).trim().slice(0, 120) : null) : (prev.customerName ?? null),
      customerPhoneHash: prev.customerPhoneHash ?? null,
      sourceOrderNumber: prev.sourceOrderNumber ?? null,
      whatsappSentAt: prev.whatsappSentAt ?? null,
      expiresAt: body.expiresAt || null,
      usageLimit: body.usageLimit ? Math.max(0, Math.round(Number(body.usageLimit))) : null,
      usedCount: Number(prev.usedCount) || 0,
      scope: ['all', 'products', 'categories'].includes(body.scope) ? body.scope : 'all',
      scopeIds: Array.isArray(body.scopeIds) ? body.scopeIds.map(Number) : [],
      isActive: body.isActive !== false,
      createdAt: toIso(prev.createdAt),
      updatedAt: serverTimestamp(),
    };
    if (newCode !== found.id) await deleteDoc(found.ref);
    await setDoc(doc(db, 'discounts', newCode), payload);
    return { discount: payload } as T;
  }

  // ---- ADMIN BUNDLES (stored inside parent product docs) ----
  if (pathname === '/api/admin/bundles' && method === 'GET') {
    const snap = await getCachedProductsSnap();
    const bundles: BundleOffer[] = [];
    for (const d of snap.docs) {
      const p = docToProduct(d.data());
      for (const b of p.bundles) {
        bundles.push({ ...b, productTitle: p.title, productId: p.id });
      }
    }
    return { bundles } as T;
  }

  if (pathname === '/api/admin/bundles' && method === 'POST') {
    const productId = Number(body.productId);
    const ref = doc(db, 'products', String(productId));
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Product not found.');
    const p = docToProduct(snap.data());
    const qty = Math.max(1, Math.round(Number(body.quantity) || 1));
    const total = Math.max(0, Math.round(Number(body.totalPriceFils) || 0));
    const nextBundle: BundleOffer = {
      id: nextNumericId(),
      productId,
      label: String(body.label || `${qty} Pack`).slice(0, 120),
      quantity: qty,
      totalPriceFils: total,
      unitPriceFils: Math.round(total / qty),
      savingsFils: Math.max(0, p.effectivePriceFils * qty - total),
      badgeText: String(body.badgeText || '').slice(0, 60),
      isPopular: Boolean(body.isPopular),
      isActive: body.isActive !== false,
      sortOrder: p.bundles.length,
    };
    await setDoc(ref, sanitizeProductForDoc({ ...p, bundles: [...p.bundles, nextBundle] }));
    return { bundle: nextBundle } as T;
  }

  const bundleMatch = pathname.match(/^\/api\/admin\/bundles\/(\d+)$/);
  if (bundleMatch && (method === 'PUT' || method === 'DELETE')) {
    const bid = Number(bundleMatch[1]);
    const snap = await getDocs(query(collection(db, 'products'), limit(200)));
    const foundDoc = snap.docs.find((d) => (d.data().bundles || []).some((b: any) => b.id === bid));
    if (!foundDoc) throw new Error('Bundle not found.');
    const p = docToProduct(foundDoc.data());
    const nextBundles =
      method === 'DELETE'
        ? p.bundles.filter((b) => b.id !== bid)
        : p.bundles.map((b) => {
            if (b.id !== bid) return b;
            const qty = Math.max(1, Math.round(Number(body.quantity) || b.quantity));
            const total = Math.max(0, Math.round(Number(body.totalPriceFils) ?? b.totalPriceFils));
            return {
              ...b,
              ...body,
              id: bid,
              productId: p.id,
              quantity: qty,
              totalPriceFils: total,
              unitPriceFils: Math.round(total / qty),
              savingsFils: Math.max(0, p.effectivePriceFils * qty - total),
            };
          });
    await setDoc(foundDoc.ref, sanitizeProductForDoc({ ...p, bundles: nextBundles }));
    return { ok: true } as T;
  }

  // ---- ADMIN DEALS ----
  if (pathname === '/api/admin/deals' && method === 'GET') {
    const [dSnap, pSnap] = await Promise.all([
      getCachedDealsSnap(),
      getCachedProductsSnap(),
    ]);
    const products = pSnap.docs.map((d) => docToProduct(d.data()));
    const rawDeals = dSnap.docs.map((d) => ({
      ...(d.data() as DealSection),
      createdAt: toIso(d.data().createdAt),
      updatedAt: toIso(d.data().updatedAt),
    }));
    return { dealSections: hydrateDealSections(rawDeals, products) } as T;
  }

  if (pathname === '/api/admin/deals' && method === 'POST') {
    const id = nextNumericId();
    const payload = {
      id,
      title: String(body.title || 'New Deal').slice(0, 140),
      subtitle: String(body.subtitle || '').slice(0, 300),
      slotLimit: Math.max(1, Math.min(100, Math.round(Number(body.slotLimit) || 10))),
      sortOrder: Math.max(0, Math.round(Number(body.sortOrder) || 0)),
      isActive: body.isActive !== false,
      items: [],
      createdAt: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'dealSections', String(id)), payload);
    return { dealSection: payload } as T;
  }

  const dealMatch = pathname.match(/^\/api\/admin\/deals\/(\d+)$/);
  if (dealMatch && method === 'PUT') {
    const id = Number(dealMatch[1]);
    const ref = doc(db, 'dealSections', String(id));
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Deal section not found.');
    const prev = snap.data();
    await setDoc(ref, {
      id,
      title: String(body.title ?? prev.title).slice(0, 140),
      subtitle: String(body.subtitle ?? prev.subtitle ?? '').slice(0, 300),
      slotLimit: Math.max(1, Math.min(100, Math.round(Number(body.slotLimit ?? prev.slotLimit) || 10))),
      sortOrder: Math.max(0, Math.round(Number(body.sortOrder ?? prev.sortOrder) || 0)),
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : Boolean(prev.isActive),
      items: Array.isArray(prev.items) ? prev.items : [],
      createdAt: toIso(prev.createdAt),
      updatedAt: serverTimestamp(),
    });
    return { ok: true } as T;
  }
  if (dealMatch && method === 'DELETE') {
    await deleteDoc(doc(db, 'dealSections', dealMatch[1]));
    return { ok: true } as T;
  }

  const dealAddItemMatch = pathname.match(/^\/api\/admin\/deals\/(\d+)\/items$/);
  if (dealAddItemMatch && method === 'POST') {
    const secId = Number(dealAddItemMatch[1]);
    const ref = doc(db, 'dealSections', String(secId));
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Deal section not found.');
    const prev = snap.data();
    const curItems = Array.isArray(prev.items) ? prev.items : [];
    const nextItem = {
      id: nextNumericId(),
      sectionId: secId,
      productId: Number(body.productId),
      slotIndex: Math.max(1, Math.round(Number(body.slotIndex) || curItems.length + 1)),
      dealPriceFils: body.dealPriceFils !== null && body.dealPriceFils !== undefined ? Math.max(0, Math.round(Number(body.dealPriceFils))) : null,
      badgeText: String(body.badgeText || '').slice(0, 40),
    };
    await setDoc(ref, { ...prev, items: [...curItems, nextItem], updatedAt: serverTimestamp() });
    return { item: nextItem } as T;
  }

  const dealItemMatch = pathname.match(/^\/api\/admin\/deals\/(\d+)\/items\/(\d+)$/);
  if (dealItemMatch && (method === 'PUT' || method === 'DELETE')) {
    const secId = Number(dealItemMatch[1]);
    const itemId = Number(dealItemMatch[2]);
    const ref = doc(db, 'dealSections', String(secId));
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Deal section not found.');
    const prev = snap.data();
    const curItems = Array.isArray(prev.items) ? prev.items : [];
    const nextItems =
      method === 'DELETE'
        ? curItems.filter((it: any) => it.id !== itemId)
        : curItems.map((it: any) =>
            it.id === itemId
              ? {
                  ...it,
                  slotIndex: Math.max(1, Math.round(Number(body.slotIndex ?? it.slotIndex) || 1)),
                  dealPriceFils:
                    body.dealPriceFils !== undefined
                      ? body.dealPriceFils === null
                        ? null
                        : Math.max(0, Math.round(Number(body.dealPriceFils)))
                      : it.dealPriceFils,
                  badgeText: String(body.badgeText ?? it.badgeText ?? '').slice(0, 40),
                }
              : it,
          );
    await setDoc(ref, { ...prev, items: nextItems, updatedAt: serverTimestamp() });
    return { ok: true } as T;
  }

  // ---- ADMIN SETTINGS, BANNERS, HERO PRODUCTS, PIXELS ----
  if (pathname === '/api/admin/settings' && method === 'GET') {
    const [sSnap, bSnap] = await Promise.all([
      getCachedSettingsSnap(),
      getCachedBannersSnap(),
    ]);
    const settings = sSnap.exists()
      ? docToSettings(sSnap.data()).settings
      : DEFAULT_STORE_SETTINGS;
    const banners = bSnap.docs
      .map((d) => d.data() as Banner)
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    return { settings, banners } as T;
  }

  const pickSettings = (s: StoreSettings, heroIds: number[]) =>
    stripUndefined({
      storeName: String(s.storeName || 'MART DUBAI.SHOP').slice(0, 100),
      websiteTitle: String(s.websiteTitle || s.storeName || '').slice(0, 160),
      logoUrl: String(s.logoUrl || '').slice(0, 200000),
      announcementEnabled: Boolean(s.announcementEnabled),
      announcementText: String(s.announcementText || '').slice(0, 300),
      contactEmail: String(s.contactEmail || '').slice(0, 160),
      contactPhone: String(s.contactPhone || '').slice(0, 40),
      contactAddress: String(s.contactAddress || '').slice(0, 300),
      footerAbout: String(s.footerAbout || '').slice(0, 600),
      footerCopyright: String(s.footerCopyright || '').slice(0, 200),
      currency: String(s.currency || 'AED').slice(0, 10),
      currencyLabel: String(s.currencyLabel || 'AED').slice(0, 16),
      shippingFeeFils: Math.max(0, Math.round(Number(s.shippingFeeFils) || 0)),
      freeDeliveryLabel: String(s.freeDeliveryLabel || '').slice(0, 120),
      codBadgeText: String(s.codBadgeText || '').slice(0, 120),
      sections: Array.isArray(s.sections) ? s.sections.slice(0, 24) : [],
      whatsapp: s.whatsapp || { enabled: false, phone: '', defaultMessage: '', position: 'bottom-right' },
      pixels: s.pixels || DEFAULT_STORE_SETTINGS.pixels,
      heroProductIds: heroIds.slice(0, 40),
      featuredProductIds: Array.isArray(s.featuredProductIds)
        ? s.featuredProductIds.map((id) => Math.round(Number(id))).filter((n) => Number.isFinite(n) && n > 0).slice(0, 2)
        : [],
      homepageContent: s.homepageContent ? stripUndefined(s.homepageContent as any) : undefined,
      socialLinks: s.socialLinks ? stripUndefined(s.socialLinks as any) : undefined,
      policyPages: s.policyPages ? stripUndefined(s.policyPages as any) : undefined,
      activeThemeId: String(s.activeThemeId || 'gold-obsidian').slice(0, 40),
      openingGateEnabled: s.openingGateEnabled !== false,
      updatedAt: serverTimestamp(),
    });

  if (pathname === '/api/admin/settings' && method === 'PUT') {
    const ref = doc(db, 'store', 'settings');
    const snap = await getDoc(ref);
    const prev = snap.exists() ? docToSettings(snap.data()) : { settings: DEFAULT_STORE_SETTINGS, heroProductIds: [] };
    const nextSettings = { ...prev.settings, ...body };
    await setDoc(ref, pickSettings(nextSettings, prev.heroProductIds));
    return { settings: nextSettings } as T;
  }

  if (pathname === '/api/admin/hero-products' && method === 'PUT') {
    const ref = doc(db, 'store', 'settings');
    const snap = await getDoc(ref);
    const prev = snap.exists() ? docToSettings(snap.data()) : { settings: DEFAULT_STORE_SETTINGS, heroProductIds: [] };
    const ids: number[] = Array.isArray(body.productIds)
      ? body.productIds.map((id: any) => Math.round(Number(id))).filter((n: number) => Number.isFinite(n) && n > 0).slice(0, 40)
      : [];
    await setDoc(ref, pickSettings(prev.settings, ids));
    return { ok: true, productIds: ids } as T;
  }

  if (pathname === '/api/admin/featured-products' && method === 'PUT') {
    const ref = doc(db, 'store', 'settings');
    const snap = await getDoc(ref);
    const prev = snap.exists() ? docToSettings(snap.data()) : { settings: DEFAULT_STORE_SETTINGS, heroProductIds: [] };
    const ids: number[] = Array.isArray(body.productIds)
      ? body.productIds.map((id: any) => Math.round(Number(id))).filter((n: number) => Number.isFinite(n) && n > 0).slice(0, 2)
      : [];
    const nextSettings = { ...prev.settings, featuredProductIds: ids };
    await setDoc(ref, pickSettings(nextSettings, prev.heroProductIds));
    return { ok: true, productIds: ids } as T;
  }

  if (pathname === '/api/admin/pixels' && method === 'PUT') {
    const ref = doc(db, 'store', 'settings');
    const snap = await getDoc(ref);
    const prev = snap.exists() ? docToSettings(snap.data()) : { settings: DEFAULT_STORE_SETTINGS, heroProductIds: [] };
    const nextPixels = structuredClone(prev.settings.pixels);
    const platforms: PixelPlatform[] = ['meta', 'tiktok', 'google', 'gtm', 'snapchat', 'pinterest'];
    for (const p of platforms) {
      const cfg = body[p];
      if (!cfg) continue;
      if (typeof cfg.rawCode === 'string' && cfg.rawCode.trim()) {
        const res = extractPixelId(p, cfg.rawCode);
        if (!res.valid || !res.id) throw new Error(`${p.toUpperCase()}: ${res.error || 'Invalid pixel code or ID.'}`);
        nextPixels[p] = { enabled: Boolean(cfg.enabled), pixelId: res.id };
      } else {
        nextPixels[p] = { enabled: Boolean(cfg.enabled), pixelId: nextPixels[p].pixelId };
      }
    }
    if (Array.isArray(body.custom)) {
      nextPixels.custom = body.custom.map((item: any) => {
        const res = extractPixelId(item.platform, item.rawCode || item.pixelId || '');
        if (!res.valid || !res.id) throw new Error(`${item.name}: ${res.error || 'Invalid pixel code.'}`);
        return {
          id: item.id || crypto.randomUUID(),
          name: String(item.name || item.platform).slice(0, 80),
          platform: item.platform,
          pixelId: res.id,
          enabled: Boolean(item.enabled),
        };
      });
    }
    const nextSettings = { ...prev.settings, pixels: nextPixels };
    await setDoc(ref, pickSettings(nextSettings, prev.heroProductIds));
    return { settings: nextSettings, pixels: nextPixels } as T;
  }

  if (pathname === '/api/admin/banners' && method === 'POST') {
    const id = nextNumericId();
    const payload = {
      id,
      title: String(body.title || '').slice(0, 160),
      subtitle: String(body.subtitle || '').slice(0, 320),
      imageUrl: String(body.imageUrl || '').slice(0, 200000),
      ctaLabel: String(body.ctaLabel || 'Shop Now').slice(0, 80),
      ctaLink: String(body.ctaLink || '/products').slice(0, 400),
      badgeText: String(body.badgeText || '').slice(0, 60),
      bgColor: String(body.bgColor || '#0B132B').slice(0, 40),
      isActive: body.isActive !== false,
      sortOrder: Math.max(0, Math.round(Number(body.sortOrder) || 0)),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'banners', String(id)), payload);
    return { banner: payload } as T;
  }

  const banMatch = pathname.match(/^\/api\/admin\/banners\/(\d+)$/);
  if (banMatch && method === 'PUT') {
    const id = Number(banMatch[1]);
    const payload = {
      id,
      title: String(body.title || '').slice(0, 160),
      subtitle: String(body.subtitle || '').slice(0, 320),
      imageUrl: String(body.imageUrl || '').slice(0, 200000),
      ctaLabel: String(body.ctaLabel || 'Shop Now').slice(0, 80),
      ctaLink: String(body.ctaLink || '/products').slice(0, 400),
      badgeText: String(body.badgeText || '').slice(0, 60),
      bgColor: String(body.bgColor || '#0B132B').slice(0, 40),
      isActive: body.isActive !== false,
      sortOrder: Math.max(0, Math.round(Number(body.sortOrder) || 0)),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'banners', String(id)), payload);
    return { banner: payload } as T;
  }
  if (banMatch && method === 'DELETE') {
    await deleteDoc(doc(db, 'banners', banMatch[1]));
    return { ok: true } as T;
  }

  // ---- ADMIN CUSTOMERS ----
  if (pathname === '/api/admin/customers' && method === 'GET') {
    const snap = await getCachedOrdersSnap();
    const orders = snap.docs.map((d) => docToOrder(d.data()));
    return { customers: buildCustomersFromOrders(orders, search.get('q') || '') } as T;
  }

  const custMatch = pathname.match(/^\/api\/admin\/customers\/(\d+)$/);
  if (custMatch && method === 'GET') {
    const snap = await getCachedOrdersSnap();
    const orders = snap.docs.map((d) => docToOrder(d.data()));
    const list = buildCustomersFromOrders(orders);
    const found = list.find((c) => c.id === Number(custMatch[1]));
    if (!found) throw new Error('Customer not found.');
    return { customer: found } as T;
  }

  // ---- ADMIN ANALYTICS ----
  if (pathname === '/api/admin/analytics' && method === 'GET') {
    const [oSnap, pSnap, cSnap] = await Promise.all([
      getCachedOrdersSnap(),
      getCachedProductsSnap(),
      getCachedCategoriesSnap(),
    ]);
    const orders = oSnap.docs.map((d) => docToOrder(d.data()));
    const products = pSnap.docs.map((d) => docToProduct(d.data()));
    const categories = cSnap.docs.map((d) => d.data() as Category);
    const analytics = buildAnalyticsFromOrders(
      orders,
      products,
      categories,
      search.get('range') || '30d',
      search.get('from') || undefined,
      search.get('to') || undefined,
    );
    return { analytics } as T;
  }

  // ---- ADMIN VISITORS ----
  if (pathname === '/api/admin/visitors' && method === 'GET') {
    const snap = await getDocs(query(collection(db, 'visitors'), limit(100)));
    const cutoff = Date.now() - 120_000;
    const active = snap.docs
      .map((d) => {
        const v = d.data();
        return {
          sessionId: v.sessionId,
          currentPage: v.page || 'Home',
          currentPath: v.path || '/',
          productTitle: null,
          trafficSource: 'Direct',
          deviceType: 'Web',
          country: 'UAE',
          lastSeenAt: toIso(v.updatedAt),
          ms: new Date(toIso(v.updatedAt)).getTime(),
        };
      })
      .filter((v) => v.ms >= cutoff);

    const visitors: LiveVisitorsSnapshot = {
      activeCount: active.length,
      homepageCount: active.filter((v) => v.currentPath === '/').length,
      productPageCount: active.filter((v) => v.currentPath.startsWith('/product/')).length,
      mostViewedProducts: [],
      activeSessions: active.map(({ ms: _ms, ...rest }) => rest),
      updatedAt: new Date().toISOString(),
    };
    return { visitors } as T;
  }

  // ---- ADMIN ABANDONED CHECKOUTS (PII-protected, Admin-only) ----
  if (pathname === '/api/admin/abandoned-checkouts' && method === 'GET') {
    try {
      const snap = await getDocs(query(collection(db, 'abandonedCheckouts'), limit(200)));
      const checkouts: AbandonedCheckout[] = snap.docs
        .map((d) => {
          const r = d.data();
          const st = String(r.status || 'abandoned');
          const status: AbandonedCheckoutStatus =
            st === 'contacted' || st === 'recovered' ? st : 'abandoned';
          return {
            checkoutId: String(r.checkoutId || d.id),
            sessionId: String(r.sessionId || ''),
            customerName: String(r.customerName || ''),
            customerPhone: String(r.customerPhone || ''),
            customerEmail: String(r.customerEmail || ''),
            emirate: String(r.emirate || ''),
            address: String(r.address || ''),
            couponCode: String(r.couponCode || ''),
            subtotalFils: Number(r.subtotalFils) || 0,
            itemCount: Number(r.itemCount) || 0,
            items: Array.isArray(r.items) ? (r.items as AbandonedCheckoutItem[]) : [],
            status,
            recoveredOrderNumber: String(r.recoveredOrderNumber || ''),
            createdAt: toIso(r.createdAt),
            updatedAt: toIso(r.updatedAt),
          };
        })
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return { checkouts } as T;
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'abandonedCheckouts');
    }
  }

  const abMatch = pathname.match(/^\/api\/admin\/abandoned-checkouts\/([a-zA-Z0-9_-]+)$/);
  if (abMatch && (method === 'PATCH' || method === 'PUT')) {
    const rawStatus = String(body.status || 'abandoned');
    const status: AbandonedCheckoutStatus =
      rawStatus === 'contacted' || rawStatus === 'recovered' ? rawStatus : 'abandoned';
    try {
      await updateDoc(doc(db, 'abandonedCheckouts', abMatch[1]), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `abandonedCheckouts/${abMatch[1]}`);
    }
    return { ok: true } as T;
  }
  if (abMatch && method === 'DELETE') {
    try {
      await deleteDoc(doc(db, 'abandonedCheckouts', abMatch[1]));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `abandonedCheckouts/${abMatch[1]}`);
    }
    return { ok: true } as T;
  }

  // ---- ADMIN PWA INSTALL ANALYTICS (Admin-only) ----
  if (pathname === '/api/admin/pwa-installs' && method === 'GET') {
    try {
      const snap = await getDocs(query(collection(db, 'pwaInstalls'), limit(500)));
      const installs: PwaInstallRecord[] = snap.docs
        .map((d) => {
          const r = d.data();
          const st = String(r.status || 'active');
          const status: PwaInstallStatus =
            st === 'inactive' || st === 'uninstalled' ? st : 'active';
          const plat = String(r.platform || 'other');
          const platform: PwaInstallPlatform =
            plat === 'android' || plat === 'ios' || plat === 'desktop' ? plat : 'other';
          const dt = String(r.deviceType || 'mobile');
          const deviceType: PwaInstallDeviceType =
            dt === 'tablet' || dt === 'desktop' ? dt : 'mobile';
          const src = String(r.source || 'standalone_open');
          const source: PwaInstallSource =
            src === 'header_button' || src === 'install_banner' || src === 'browser_prompt'
              ? src
              : 'standalone_open';
          const br = String(r.browser || 'Other');
          const browser: PwaBrowserName =
            br === 'Chrome' || br === 'Safari' || br === 'Edge' || br === 'Samsung' || br === 'Firefox'
              ? br
              : 'Other';
          return {
            installId: String(r.installId || d.id),
            platform,
            deviceType,
            browser,
            source,
            installPage: String(r.installPage || '/'),
            lastPage: String(r.lastPage || '/'),
            exitPage: String(r.exitPage || r.lastPage || '/'),
            status,
            isAppUser: Boolean(r.isAppUser),
            sessionsCount: Math.max(1, Number(r.sessionsCount) || 1),
            installedAt: toIso(r.installedAt),
            lastSeenAt: toIso(r.lastSeenAt),
            updatedAt: toIso(r.updatedAt),
          };
        })
        .sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt));
      return { installs } as T;
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'pwaInstalls');
    }
  }

  const pwaMatch = pathname.match(/^\/api\/admin\/pwa-installs\/([a-zA-Z0-9_-]+)$/);
  if (pwaMatch && (method === 'PATCH' || method === 'PUT')) {
    const rawStatus = String(body.status || 'active');
    const status: PwaInstallStatus =
      rawStatus === 'inactive' || rawStatus === 'uninstalled' ? rawStatus : 'active';
    try {
      await updateDoc(doc(db, 'pwaInstalls', pwaMatch[1]), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `pwaInstalls/${pwaMatch[1]}`);
    }
    return { ok: true } as T;
  }
  if (pwaMatch && method === 'DELETE') {
    try {
      await deleteDoc(doc(db, 'pwaInstalls', pwaMatch[1]));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `pwaInstalls/${pwaMatch[1]}`);
    }
    return { ok: true } as T;
  }

  // ---- ADMIN REVIEWS (with private contact emails merged admin-only) ----
  if (pathname === '/api/admin/reviews' && method === 'GET') {
    try {
      const [revSnap, contactSnap] = await Promise.all([
        getDocs(query(collection(db, 'reviews'), limit(200))),
        getDocs(query(collection(db, 'reviewContacts'), limit(200))).catch(() => null),
      ]);
      const emailById = new Map<string, string>();
      if (contactSnap) {
        for (const d of contactSnap.docs) {
          const data = d.data();
          if (data?.email) emailById.set(d.id, String(data.email));
        }
      }
      const reviews: ProductReview[] = revSnap.docs
        .map((d) => {
          const r = d.data();
          return {
            id: Number(r.id) || Number(d.id) || 0,
            productId: Number(r.productId) || 0,
            productTitle: String(r.productTitle || ''),
            rating: Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5))),
            authorName: String(r.authorName || ''),
            email: emailById.get(d.id) || undefined,
            comment: String(r.comment || ''),
            approved: Boolean(r.approved),
            createdAt: toIso(r.createdAt),
            updatedAt: toIso(r.updatedAt),
          };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return { reviews } as T;
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'reviews');
    }
  }

  const revMatch = pathname.match(/^\/api\/admin\/reviews\/(\d+)$/);
  if (revMatch && method === 'PATCH') {
    try {
      const ref = doc(db, 'reviews', revMatch[1]);
      const snap = await getDoc(ref);
      if (!snap.exists()) throw new Error('Review not found.');
      const cur = snap.data();
      await updateDoc(ref, {
        approved: body.approved !== undefined ? Boolean(body.approved) : Boolean(cur.approved),
        rating: body.rating !== undefined ? Math.min(5, Math.max(1, Math.round(Number(body.rating) || 5))) : Number(cur.rating) || 5,
        authorName: body.authorName !== undefined ? String(body.authorName).trim().slice(0, 80) : String(cur.authorName || ''),
        comment: body.comment !== undefined ? String(body.comment).trim().slice(0, 800) : String(cur.comment || ''),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reviews/${revMatch[1]}`);
    }
    return { ok: true } as T;
  }
  if (revMatch && method === 'PUT') {
    try {
      await updateDoc(doc(db, 'reviews', revMatch[1]), {
        approved: Boolean(body.approved),
        rating: Math.min(5, Math.max(1, Math.round(Number(body.rating) || 5))),
        authorName: String(body.authorName || '').trim().slice(0, 80),
        comment: String(body.comment || '').trim().slice(0, 800),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reviews/${revMatch[1]}`);
    }
    return { ok: true } as T;
  }
  if (revMatch && method === 'DELETE') {
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'reviews', revMatch[1]));
      batch.delete(doc(db, 'reviewContacts', revMatch[1]));
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `reviews/${revMatch[1]}`);
    }
    return { ok: true } as T;
  }

  // ---- ADMIN NEWSLETTER SUBSCRIBERS ----
  if (pathname === '/api/admin/newsletter' && method === 'GET') {
    try {
      const snap = await getDocs(query(collection(db, 'newsletterSubscribers'), limit(500)));
      const subscribers: NewsletterSubscriber[] = snap.docs
        .map((d) => ({
          id: d.id,
          email: String(d.data().email || ''),
          createdAt: toIso(d.data().createdAt),
        }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return { subscribers } as T;
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'newsletterSubscribers');
    }
  }

  const newsDelMatch = pathname.match(/^\/api\/admin\/newsletter\/([a-zA-Z0-9_-]+)$/);
  if (newsDelMatch && method === 'DELETE') {
    try {
      await deleteDoc(doc(db, 'newsletterSubscribers', newsDelMatch[1]));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `newsletterSubscribers/${newsDelMatch[1]}`);
    }
    return { ok: true } as T;
  }

  if (pathname === '/api/admin/change-password' && method === 'POST') {
    throw new Error('Admin sign-in is now managed securely via your authorized Google account. Please manage your password in your Google Account settings.');
  }

  throw new Error(`Unsupported Firebase action: ${method} ${pathname}`);
}
