import { Fragment, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  CreditCard,
  Eye,
  Flame,
  Globe,
  Heart,
  History,
  Home,
  LayoutGrid,
  Loader2,
  Lock,
  Mail,
  MapPin,
  PackageSearch,
  Phone,
  Scale,
  Search,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Truck,
  X,
} from 'lucide-react';
import {
  apiFetch,
  buildWhatsAppUrl,
  isGitHubPagesWithoutApi,
  isStaticMode,
  sendVisitorEvent,
  sendVisitorHeartbeat,
  sendVisitorLeave,
  setStaticMode,
  StaticHostError,
  type StorefrontPayload,
} from './lib/api';
import {
  syncPixels,
  trackPixelAddToCart,
  trackPixelInitiateCheckout,
  trackPixelPageView,
  trackPixelPurchase,
  trackPixelViewContent,
} from './lib/pixels';
import {
  formatAED,
  formatAEDFull,
  setActiveCurrency,
  type Banner,
  type BundleOffer,
  type CartItem,
  type Category,
  type DealSection,
  type Order,
  type Product,
  type ProductReview,
  type ProductVariant,
  type StoreSettings,
} from './shared/types';
import { normalizeCartBundle } from './shared/bundles';
import { CURRENCY_CACHE_KEY, getCurrencyByCode } from './shared/currencies';
import {
  getLanguageOption,
  LANG_CACHE_KEY,
  STORE_LANGUAGES,
  translate,
  type StoreLanguage,
} from './shared/i18n';
import { getThemeById, syncThemeFavicon, THEME_CACHE_KEY } from './shared/themes';
import { CompareModal, CompareTray } from './components/CompareModal';
import { OrderTrackingModal } from './components/OrderTrackingModal';
import { ProductDetailView } from './components/ProductDetailView';
import { OfflineIndicator, PWAInstallBanner, PWAInstallButton, PwaRouteTracker } from './components/PWAInstall';
import { PriceRangeSlider } from './components/PriceRangeSlider';
import { QuickCheckoutModal } from './components/QuickCheckoutModal';
import { QuickViewModal } from './components/QuickViewModal';
import { DealCountdownBadge } from './components/UrgencyBar';
import { WishlistDrawer } from './components/WishlistDrawer';
import { PurpleBannerCarousel } from './components/PurpleBannerCarousel';
import { ShopByCollectionSection } from './components/ShopByCollectionSection';
import { HomeFeaturedSpotlight } from './components/HomeFeaturedSpotlight';
import { FloatingProductCard } from './components/FloatingProductCard';
import { CategoryShowcaseSection } from './components/CategoryShowcaseSection';
import { CommunityFeedbackSection } from './components/CommunityFeedbackSection';
import { WhyChooseAndReviewSection } from './components/WhyChooseAndReviewSection';
import { StoryAndJourneySection } from './components/StoryAndJourneySection';
import { AnnouncementBar } from './components/AnnouncementBar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { NewsletterSection } from './components/NewsletterSection';
import { PolicyModal, type PolicyKey } from './components/PolicyModal';
import { SalesPopup } from './components/SalesPopup';
import {
  resolveHomepageContent,
  resolvePolicyPages,
  resolveSocialLinks,
} from './data/homepageDefaults';

const WISHLIST_KEY = 'martdubai_wishlist_v1';
const RECENT_KEY = 'martdubai_recent_v1';

// Code-split the Shopify-style Admin Dashboard so the storefront stays fast
const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard })),
);

const BASE_PREFIX = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');

function stripBase(pathname: string): string {
  if (!BASE_PREFIX) return pathname || '/';
  if (pathname === BASE_PREFIX) return '/';
  if (pathname.startsWith(`${BASE_PREFIX}/`)) {
    return pathname.slice(BASE_PREFIX.length) || '/';
  }
  return pathname || '/';
}

function withBase(appPath: string): string {
  const normalized = appPath.startsWith('/') ? appPath : `/${appPath}`;
  return BASE_PREFIX ? `${BASE_PREFIX}${normalized}` : normalized;
}

function safeDecode(seg: string): string {
  try {
    return decodeURIComponent(seg);
  } catch {
    return seg;
  }
}

const STOREFRONT_CACHE_KEY = 'martdubai_sf_cache_v1';

function readCachedStorefront(): StorefrontPayload | null {
  try {
    const raw = localStorage.getItem(STOREFRONT_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StorefrontPayload;
    if (!parsed || !parsed.settings || !Array.isArray(parsed.products) || !Array.isArray(parsed.categories)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedStorefront(payload: StorefrontPayload): void {
  try {
    const raw = JSON.stringify(payload);
    // Skip caching if oversized (e.g. many inline base64 images) to avoid blocking or quota errors
    if (raw.length <= 1_800_000) {
      localStorage.setItem(STOREFRONT_CACHE_KEY, raw);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export default function App() {
  const initialCachedRef = useRef<StorefrontPayload | null | undefined>(undefined);
  if (initialCachedRef.current === undefined) {
    initialCachedRef.current = readCachedStorefront();
  }
  const [data, setData] = useState<StorefrontPayload | null>(initialCachedRef.current);
  const [loading, setLoading] = useState<boolean>(!initialCachedRef.current);
  const [error, setError] = useState<string | null>(null);

  const [view, setView] = useState<'home' | 'products' | 'categories' | 'product' | 'admin'>(() => {
    const p = stripBase(window.location.pathname);
    if (p === '/admin') return 'admin';
    if (p === '/products') return 'products';
    if (p === '/categories') return 'categories';
    if (p.startsWith('/product/')) return 'product';
    return 'home';
  });
  const [activeSlug, setActiveSlug] = useState<string | null>(() => {
    const p = stripBase(window.location.pathname);
    if (p.startsWith('/product/')) {
      return safeDecode(p.replace('/product/', '').split('/')[0] || '');
    }
    return null;
  });

  // Search, category filter, price range, sort, modals, nav dropdowns
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('category') || 'all';
  });
  const [minPriceInput, setMinPriceInput] = useState('');
  const [maxPriceInput, setMaxPriceInput] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'newest'>('featured');
  const [onlyOnSale, setOnlyOnSale] = useState(false);
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [trackingOpen, setTrackingOpen] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const [categoriesDropdownOpen, setCategoriesDropdownOpen] = useState(false);
  const [mobileCategoriesOpen, setMobileCategoriesOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem(WISHLIST_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x): x is number => typeof x === 'number') : [];
    } catch {
      return [];
    }
  });
  const [recentIds, setRecentIds] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x): x is number => typeof x === 'number').slice(0, 8) : [];
    } catch {
      return [];
    }
  });
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [lang, setLang] = useState<StoreLanguage>(() => {
    try {
      const saved = localStorage.getItem(LANG_CACHE_KEY);
      if (saved) return getLanguageOption(saved).code;
    } catch {
      // ignore storage errors
    }
    return 'en';
  });
  const [lastOrderBanner, setLastOrderBanner] = useState<Order | null>(null);
  const [mobileCatalogMode, setMobileCatalogMode] = useState<'swipe' | 'grid'>('grid');
  const [visibleCount, setVisibleCount] = useState(8);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const [cartToast, setCartToast] = useState<{ title: string; count: number } | null>(null);
  const [wishlistToast, setWishlistToast] = useState<{ added: boolean; title: string } | null>(null);
  const [waNotice, setWaNotice] = useState(false);
  const [addedFeedbackKey, setAddedFeedbackKey] = useState<string | null>(null);
  const [cartBump, setCartBump] = useState(false);
  const [storeReviews, setStoreReviews] = useState<ProductReview[]>([]);
  const [policyModalKey, setPolicyModalKey] = useState<PolicyKey | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const wishlistToastTimerRef = useRef<number | null>(null);
  const waNoticeTimerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const cartBumpTimerRef = useRef<number | null>(null);
  const catMenuRef = useRef<HTMLDivElement | null>(null);
  const mobileCatMenuRef = useRef<HTMLDivElement | null>(null);
  const langMenuRef = useRef<HTMLDivElement | null>(null);
  const desktopSearchRef = useRef<HTMLDivElement | null>(null);
  const mobileSearchRef = useRef<HTMLDivElement | null>(null);

  const t = useCallback((key: string) => translate(lang, key), [lang]);

  useEffect(() => {
    const meta = getLanguageOption(lang);
    document.documentElement.lang = meta.code;
    document.documentElement.dir = meta.dir;
    try {
      localStorage.setItem(LANG_CACHE_KEY, meta.code);
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  useEffect(() => {
    const onLangOutside = (e: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onLangOutside);
    return () => document.removeEventListener('mousedown', onLangOutside);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  const loadStoreReviews = useCallback(async () => {
    try {
      const res = await apiFetch<{ reviews: ProductReview[] }>('/api/reviews');
      setStoreReviews(Array.isArray(res.reviews) ? res.reviews : []);
    } catch {
      // non-blocking
    }
  }, []);

  useEffect(() => {
    loadStoreReviews();
  }, [loadStoreReviews]);

  // Close category dropdowns & live search preview on outside click or Escape
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (catMenuRef.current && !catMenuRef.current.contains(e.target as Node)) {
        setCategoriesDropdownOpen(false);
      }
      if (mobileCatMenuRef.current && !mobileCatMenuRef.current.contains(e.target as Node)) {
        setMobileCategoriesOpen(false);
      }
      const inDesktopSearch = desktopSearchRef.current?.contains(e.target as Node);
      const inMobileSearch = mobileSearchRef.current?.contains(e.target as Node);
      if (!inDesktopSearch && !inMobileSearch) {
        setSearchFocused(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCategoriesDropdownOpen(false);
        setMobileCategoriesOpen(false);
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // Persist wishlist & recently viewed locally (zero extra Firestore reads)
  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlistIds));
    } catch {
      // ignore storage errors
    }
  }, [wishlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(recentIds.slice(0, 8)));
    } catch {
      // ignore storage errors
    }
  }, [recentIds]);

  const toggleWishlist = useCallback(
    (productId: number) => {
      const prodTitle =
        data?.products.find((p) => p.id === productId)?.title?.replace(/&amp;/g, '&') || 'Product';
      const exists = wishlistIds.includes(productId);
      setWishlistIds((prev) =>
        prev.includes(productId) ? prev.filter((id) => id !== productId) : [productId, ...prev],
      );
      setCartToast(null);
      setWishlistToast({ added: !exists, title: prodTitle });
      if (wishlistToastTimerRef.current) window.clearTimeout(wishlistToastTimerRef.current);
      wishlistToastTimerRef.current = window.setTimeout(() => setWishlistToast(null), 2400);
    },
    [data, wishlistIds],
  );

  const toggleCompare = useCallback((productId: number) => {
    setCompareIds((prev) => {
      if (prev.includes(productId)) return prev.filter((id) => id !== productId);
      if (prev.length >= 3) return [...prev.slice(1), productId];
      return [...prev, productId];
    });
  }, []);

  // Cart convenience state (all totals, deals, bundles & coupons ALWAYS validated on server)
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('mds_uae_cart');
      const parsed: unknown = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? (parsed as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('mds_uae_cart', JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  const loadStorefront = useCallback(async () => {
    const loadFallback = async () => {
      const { STOREFRONT_FALLBACK } = await import('./data/storefrontFallback');
      setStaticMode(true);
      setData(STOREFRONT_FALLBACK);
      syncPixels(STOREFRONT_FALLBACK.settings.pixels);
      setError(null);
      if (STOREFRONT_FALLBACK.settings.websiteTitle && stripBase(window.location.pathname) === '/') {
        document.title = STOREFRONT_FALLBACK.settings.websiteTitle;
      }
    };

    if (isGitHubPagesWithoutApi()) {
      try {
        await loadFallback();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load store.');
      } finally {
        setLoading(false);
      }
      return;
    }

    try {
      const res = await apiFetch<StorefrontPayload>('/api/storefront');
      if (!res || !res.settings || !Array.isArray(res.products) || !Array.isArray(res.categories)) {
        throw new StaticHostError('Invalid storefront response from server.');
      }
      setStaticMode(false);
      const currMeta = getCurrencyByCode(res.settings.currency);
      const currLabel = res.settings.currencyLabel || currMeta.label;
      setActiveCurrency(currLabel, currMeta.decimals, currMeta.code);
      try {
        localStorage.setItem(CURRENCY_CACHE_KEY, JSON.stringify({ code: currMeta.code, label: currLabel, decimals: currMeta.decimals }));
      } catch {
        // Ignore storage errors
      }
      setData(res);
      writeCachedStorefront(res);
      const nextTheme = getThemeById(res.settings.activeThemeId);
      document.documentElement.dataset.theme = nextTheme.id;
      syncThemeFavicon(nextTheme.id);
      try {
        localStorage.setItem(THEME_CACHE_KEY, nextTheme.id);
      } catch {
        // Ignore storage errors
      }
      syncPixels(res.settings.pixels);
      setError(null);
      if (res.settings.websiteTitle && stripBase(window.location.pathname) === '/') {
        document.title = res.settings.websiteTitle;
      }
    } catch (err) {
      if (err instanceof StaticHostError) {
        try {
          await loadFallback();
          return;
        } catch {
          // fall through to error state below
        }
      }
      // Keep cached storefront visible if a background refresh fails transiently
      if (!readCachedStorefront()) {
        setError(err instanceof Error ? err.message : 'Unable to load store.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    try {
      const cached = localStorage.getItem(THEME_CACHE_KEY);
      if (cached) {
        const cachedTheme = getThemeById(cached);
        document.documentElement.dataset.theme = cachedTheme.id;
        syncThemeFavicon(cachedTheme.id);
      } else {
        syncThemeFavicon();
      }
      const cachedCurr = localStorage.getItem(CURRENCY_CACHE_KEY);
      if (cachedCurr) {
        const parsed = JSON.parse(cachedCurr) as { code?: string; label?: string; decimals?: number };
        if (parsed.label) setActiveCurrency(parsed.label, parsed.decimals ?? 2, parsed.code);
      }
    } catch {
      // Ignore storage errors
    }
    loadStorefront();
  }, [loadStorefront]);

  // Browser back/forward sync
  useEffect(() => {
    const onPop = () => {
      const p = stripBase(window.location.pathname);
      const params = new URLSearchParams(window.location.search);
      setCategoriesDropdownOpen(false);
      setMobileCategoriesOpen(false);
      if (p === '/admin') {
        setView('admin');
      } else if (p === '/products') {
        setSelectedCategory(params.get('category') || 'all');
        setActiveSlug(null);
        setView('products');
      } else if (p === '/categories') {
        setActiveSlug(null);
        setView('categories');
      } else if (p.startsWith('/product/')) {
        setActiveSlug(safeDecode(p.replace('/product/', '').split('/')[0] || ''));
        setView('product');
      } else {
        setActiveSlug(null);
        setView('home');
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = (
    nextView: 'home' | 'products' | 'categories' | 'product' | 'admin',
    slugOrOpts?: string | { category?: string },
  ) => {
    setCategoriesDropdownOpen(false);
    setMobileCategoriesOpen(false);
    if (nextView === 'admin') {
      window.history.pushState({}, '', withBase('/admin'));
      setView('admin');
      window.scrollTo({ top: 0 });
    } else if (nextView === 'products') {
      const cat =
        typeof slugOrOpts === 'object' && slugOrOpts?.category !== undefined
          ? slugOrOpts.category
          : 'all';
      setSelectedCategory(cat);
      const url = cat && cat !== 'all' ? `/products?category=${encodeURIComponent(cat)}` : '/products';
      window.history.pushState({}, '', withBase(url));
      setActiveSlug(null);
      setView('products');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (data?.settings.websiteTitle) document.title = `All Products — ${data.settings.storeName}`;
    } else if (nextView === 'categories') {
      window.history.pushState({}, '', withBase('/categories'));
      setActiveSlug(null);
      setView('categories');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (data?.settings.websiteTitle) document.title = `All Categories — ${data.settings.storeName}`;
    } else if (nextView === 'product' && typeof slugOrOpts === 'string' && slugOrOpts) {
      window.history.pushState({}, '', withBase(`/product/${encodeURIComponent(slugOrOpts)}`));
      setActiveSlug(slugOrOpts);
      setView('product');
      window.scrollTo({ top: 0 });
    } else {
      window.history.pushState({}, '', withBase('/'));
      setActiveSlug(null);
      setSelectedCategory('all');
      setView('home');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (data?.settings.websiteTitle) document.title = data.settings.websiteTitle;
    }
  };

  const activeProduct = useMemo(() => {
    if (!data || !activeSlug) return null;
    return data.products.find((p) => p.slug === activeSlug) || null;
  }, [data, activeSlug]);

  // Track recently viewed products in localStorage
  useEffect(() => {
    if (view !== 'product' || !activeProduct) return;
    setRecentIds((prev) => [activeProduct.id, ...prev.filter((id) => id !== activeProduct.id)].slice(0, 8));
  }, [view, activeProduct]);

  // Reset infinite scroll batch when switching categories or returning to catalog
  useEffect(() => {
    if (view === 'products') {
      setVisibleCount(8);
    }
  }, [view, selectedCategory]);

  // Progressive infinite scroll on All Products page
  useEffect(() => {
    if (view !== 'products') return;
    const node = loadMoreRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => prev + 8);
        }
      },
      { rootMargin: '240px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [view, visibleCount, selectedCategory, searchQuery, minPriceInput, maxPriceInput, onlyOnSale]);

  // Real-time first-party visitor tracking heartbeat
  useEffect(() => {
    if (!data || view === 'admin') return;
    const pageLabel =
      view === 'product' && activeProduct
        ? activeProduct.title
        : view === 'products'
          ? 'All Products'
          : view === 'categories'
            ? 'All Categories'
            : 'Home';
    const pathLabel =
      view === 'product' && activeSlug
        ? `/product/${activeSlug}`
        : view === 'products'
          ? '/products'
          : view === 'categories'
            ? '/categories'
            : '/';
    const prodId = view === 'product' && activeProduct ? activeProduct.id : null;

    if (!isStaticMode()) {
      sendVisitorHeartbeat({ page: pageLabel, path: pathLabel, productId: prodId, isNewPageView: true });
    }
    if (data.settings.pixels) {
      syncPixels(data.settings.pixels);
      trackPixelPageView(pathLabel);
      if (view === 'product' && activeProduct) {
        trackPixelViewContent({
          id: activeProduct.id,
          title: activeProduct.title,
          priceAed: activeProduct.effectivePriceFils / 100,
        });
      }
    }
    if (isStaticMode()) return;
    const interval = window.setInterval(() => {
      if (!document.hidden) {
        sendVisitorHeartbeat({ page: pageLabel, path: pathLabel, productId: prodId, isNewPageView: false });
      }
    }, 25000);
    const onUnload = () => sendVisitorLeave();
    window.addEventListener('pagehide', onUnload);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('pagehide', onUnload);
    };
  }, [data, view, activeSlug, activeProduct]);

  const addSelectionToCart = ({
    product,
    variant = null,
    bundle = null,
    openCheckout = true,
    packs = 1,
  }: {
    product: Product;
    variant?: ProductVariant | null;
    bundle?: BundleOffer | null;
    openCheckout?: boolean;
    packs?: number;
  }) => {
    const safePacks = Math.max(1, Math.floor(packs || 1));
    const unitRegular = variant ? variant.priceFils : product.effectivePriceFils;
    const effectiveBundle = normalizeCartBundle(bundle, unitRegular);
    const bundleQty = effectiveBundle ? effectiveBundle.quantity : 1;
    const lineTotal = effectiveBundle ? effectiveBundle.totalPriceFils : unitRegular;
    const key = `${product.id}:${variant?.id ?? 'base'}:${effectiveBundle?.id ?? 'single'}`;

    setCart((prev) => {
      const existing = prev.find((it) => it.key === key);
      if (existing) {
        return prev.map((it) => {
          if (it.key !== key) return it;
          const nextPacks = it.packs + safePacks;
          return {
            ...it,
            packs: nextPacks,
            lineTotalFils: lineTotal * nextPacks,
            regularTotalFils: unitRegular * bundleQty * nextPacks,
          };
        });
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          title: product.title,
          imageUrl: product.images[0]?.url || '',
          foilIndex: product.foilIndex,
          variantId: variant?.id ?? null,
          variantName: variant?.name ?? null,
          bundleId: effectiveBundle?.id ?? null,
          bundleLabel: effectiveBundle?.label ?? null,
          bundleQuantity: bundleQty,
          packs: safePacks,
          unitPriceFils: Math.round(lineTotal / bundleQty),
          lineTotalFils: lineTotal * safePacks,
          regularTotalFils: unitRegular * bundleQty * safePacks,
        },
      ];
    });

    setCartBump(false);
    window.requestAnimationFrame(() => setCartBump(true));
    if (cartBumpTimerRef.current) window.clearTimeout(cartBumpTimerRef.current);
    cartBumpTimerRef.current = window.setTimeout(() => setCartBump(false), 500);

    sendVisitorEvent(openCheckout ? 'checkout_open' : 'add_to_cart', window.location.pathname, product.id);
    trackPixelAddToCart({
      id: product.id,
      title: product.title,
      priceAed: lineTotal / 100,
      quantity: bundleQty,
    });
    if (openCheckout) {
      trackPixelInitiateCheckout({
        valueAed: lineTotal / 100,
        itemCount: bundleQty,
      });
      setCheckoutOpen(true);
    } else {
      setAddedFeedbackKey(String(product.id));
      if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = window.setTimeout(() => setAddedFeedbackKey(null), 1300);

      setCartToast({ title: product.title, count: bundleQty });
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setCartToast(null), 4000);
    }
  };

  const updateCartPacks = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((it) => {
          if (it.key !== key) return it;
          const nextPacks = it.packs + delta;
          if (nextPacks <= 0) return null;
          const perPackTotal = Math.round(it.lineTotalFils / it.packs);
          const perPackReg = Math.round(it.regularTotalFils / it.packs);
          return {
            ...it,
            packs: nextPacks,
            lineTotalFils: perPackTotal * nextPacks,
            regularTotalFils: perPackReg * nextPacks,
          };
        })
        .filter(Boolean) as CartItem[],
    );
  };

  const removeCartItem = (key: string) => {
    setCart((prev) => prev.filter((it) => it.key !== key));
  };

  const cartCount = useMemo(() => cart.reduce((s, it) => s + it.packs * it.bundleQuantity, 0), [cart]);

  // Admin view (lazy-loaded Shopify-style control center)
  if (view === 'admin') {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-slate-50">
            <Loader2 className="h-7 w-7 animate-spin text-slate-900" />
          </div>
        }
      >
        <AdminDashboard onBackToStore={() => navigate('home')} onStorefrontUpdated={loadStorefront} />
      </Suspense>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg,#F4F6FA)] text-[var(--ink,#0A0A0A)]">
        <div className="h-9 w-full bg-[var(--header-solid,#0A0A0A)]" />
        <div className="border-b border-black/10 bg-white/90">
          <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-3 sm:h-16 sm:px-6">
            <div className="h-6 w-36 animate-pulse rounded-lg bg-slate-200" />
            <div className="hidden h-9 flex-1 max-w-md animate-pulse rounded-full bg-slate-200 md:block" />
            <div className="flex items-center gap-2">
              <div className="h-9 w-9 animate-pulse rounded-full bg-slate-200" />
              <div className="h-9 w-9 animate-pulse rounded-full bg-slate-200" />
            </div>
          </div>
        </div>
        <div className="mx-auto max-w-[1440px] space-y-6 px-3 py-5 sm:px-6">
          <div className="h-[260px] w-full animate-pulse rounded-3xl bg-slate-200/80 sm:h-[360px]" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="overflow-hidden rounded-2xl bg-white p-3 shadow-xs">
                <div className="aspect-square w-full animate-pulse rounded-xl bg-slate-200" />
                <div className="mt-3 h-4 w-3/4 animate-pulse rounded bg-slate-200" />
                <div className="mt-2 h-4 w-1/2 animate-pulse rounded bg-slate-200" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F6FA] p-6 text-center text-[#0A0A0A]">
        <h1 className="font-display text-3xl font-extrabold">Store unavailable</h1>
        <p className="mt-2 text-sm text-[#475569]">{error || 'Please try again shortly.'}</p>
        <button
          type="button"
          onClick={loadStorefront}
          className="btn-3d mt-5 rounded-xl px-6 py-2.5 text-sm font-bold"
        >
          Retry
        </button>
      </div>
    );
  }

  const { settings, categories, banners, products, heroProducts = [], dealSections = [], bestSellerIds = [] } = data;
  const activeTheme = getThemeById(settings.activeThemeId);
  const gridDesktopCols = 'lg:grid-cols-4';
  void activeTheme;

  // Parse AED price range inputs to integer fils for exact comparison
  const minParsed = minPriceInput.trim() !== '' ? Number(minPriceInput) : NaN;
  const maxParsed = maxPriceInput.trim() !== '' ? Number(maxPriceInput) : NaN;
  const minPriceFils = Number.isFinite(minParsed) && minParsed >= 0 ? Math.round(minParsed * 100) : null;
  const maxPriceFils = Number.isFinite(maxParsed) && maxParsed >= 0 ? Math.round(maxParsed * 100) : null;

  // Active category metadata
  const currentCategoryObj =
    selectedCategory !== 'all' ? categories.find((c) => c.slug === selectedCategory) || null : null;

  // Filtered & sorted catalog (includes category, search, sale, AND price range filter)
  const filteredProducts = products
    .filter((p) => {
      const matchCat =
        selectedCategory === 'all' ||
        categories.find((c) => c.slug === selectedCategory)?.id === p.categoryId;
      const q = searchQuery.trim().toLowerCase();
      const matchSearch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.shortDesc.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q));
      const matchSale =
        !onlyOnSale ||
        (p.salePriceFils !== null && p.salePriceFils < p.regularPriceFils) ||
        dealSections.some((ds) => ds.items.some((it) => it.productId === p.id));
      const matchStock = !onlyInStock || !p.trackInventory || p.stockQty > 0;
      const matchMinPrice = minPriceFils === null || p.effectivePriceFils >= minPriceFils;
      const matchMaxPrice = maxPriceFils === null || p.effectivePriceFils <= maxPriceFils;
      return matchCat && matchSearch && matchSale && matchStock && matchMinPrice && matchMaxPrice;
    })
    .sort((a, b) => {
      if (sortBy === 'price-asc') return a.effectivePriceFils - b.effectivePriceFils;
      if (sortBy === 'price-desc') return b.effectivePriceFils - a.effectivePriceFils;
      if (sortBy === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      return Number(b.isFeatured) - Number(a.isFeatured);
    });

  const resetAllFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setMinPriceInput('');
    setMaxPriceInput('');
    setOnlyOnSale(false);
    setOnlyInStock(false);
    setSortBy('featured');
    if (view === 'products') {
      window.history.replaceState({}, '', withBase('/products'));
    }
  };

  // Best-selling products (real order ranking, fallback to featured products)
  const bestSellers: Product[] = (() => {
    const byId = new Map(products.map((p) => [p.id, p]));
    const ranked = bestSellerIds.map((id) => byId.get(id)).filter(Boolean) as Product[];
    if (ranked.length >= 3) return ranked.slice(0, 4);
    const seen = new Set(ranked.map((p) => p.id));
    for (const p of products) {
      if (!seen.has(p.id) && p.isFeatured) {
        ranked.push(p);
        seen.add(p.id);
      }
      if (ranked.length >= 4) break;
    }
    return ranked;
  })();

  const newArrivals: Product[] = [...products]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 4);

  const byIdMap = new Map(products.map((p) => [p.id, p]));
  const wishlistProducts = wishlistIds.map((id) => byIdMap.get(id)).filter(Boolean) as Product[];
  const compareProducts = compareIds.map((id) => byIdMap.get(id)).filter(Boolean) as Product[];
  const recentProducts = recentIds
    .filter((id) => !(view === 'product' && activeProduct?.id === id))
    .map((id) => byIdMap.get(id))
    .filter(Boolean) as Product[];

  const liveSearchQuery = searchQuery.trim().toLowerCase();
  const liveSearchMatches = liveSearchQuery
    ? products.filter(
        (p) =>
          p.title.toLowerCase().includes(liveSearchQuery) ||
          p.shortDesc.toLowerCase().includes(liveSearchQuery) ||
          (p.categoryName || '').toLowerCase().includes(liveSearchQuery) ||
          p.sku.toLowerCase().includes(liveSearchQuery) ||
          p.tags.some((tg) => tg.toLowerCase().includes(liveSearchQuery)),
      )
    : [];

  const renderLiveSearchDropdown = (mobile = false) => {
    if (!searchFocused || !liveSearchQuery) return null;
    return (
      <div
        className={`panel-3d absolute z-50 mt-1.5 overflow-hidden rounded-2xl text-[#0A0A0A] shadow-2xl ${
          mobile ? 'left-0 right-0 top-full' : 'right-0 top-full w-80'
        }`}
      >
        {liveSearchMatches.length === 0 ? (
          <div className="px-4 py-4 text-center text-xs font-medium text-[#64748B]">
            No products match &ldquo;{searchQuery.trim()}&rdquo;
          </div>
        ) : (
          <>
            <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
              {liveSearchMatches.slice(0, 6).map((mp) => (
                <button
                  key={mp.id}
                  type="button"
                  onClick={() => {
                    setSearchFocused(false);
                    navigate('product', mp.slug);
                  }}
                  className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition hover:bg-[#FFF8DC]/80"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-1">
                    {mp.images[0]?.url ? (
                      <img
                        src={mp.images[0].url}
                        alt={mp.title}
                        className="h-full w-full object-contain"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <ShoppingBag className="h-4 w-4 text-slate-300" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-[#0A0A0A]">{mp.title}</div>
                    <div className="truncate text-[10px] font-medium text-[#64748B]">
                      {mp.categoryName || settings.storeName}
                    </div>
                  </div>
                  <div className="shrink-0 tabular-nums text-xs font-extrabold text-[#F5B400]">
                    {formatAED(mp.effectivePriceFils)}
                  </div>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setSearchFocused(false);
                navigate('products', { category: selectedCategory });
              }}
              className="flex w-full items-center justify-center gap-1 border-t border-slate-200/80 bg-slate-50 px-3 py-2.5 text-xs font-bold text-[#B88400] transition hover:bg-[#FAF9F6]"
            >
              View all {liveSearchMatches.length} {liveSearchMatches.length === 1 ? 'result' : 'results'}
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </>
        )}
      </div>
    );
  };

  const renderRecentlyViewedStrip = () => {
    if (recentProducts.length === 0) return null;
    return (
      <section className="mx-auto max-w-[1320px] px-4 py-8 sm:px-6 sm:py-10">
        <div className="mb-5 flex items-end justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#B88400] sm:text-xs">
              <History className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span>Your History</span>
            </div>
            <h2 className="font-editorial mt-0.5 text-2xl font-bold text-[#0A0A0A] sm:text-3xl">
              Recently Viewed
            </h2>
          </div>
          <span className="shrink-0 text-[11px] font-semibold text-[#71717A] sm:hidden">Swipe →</span>
        </div>
        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-3 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4">
          {recentProducts.slice(0, 4).map((rp) => (
            <div key={rp.id} className="w-[56vw] max-w-[230px] shrink-0 snap-start sm:w-auto sm:max-w-none">
              <FloatingProductCard
                product={rp}
                compact
                isWishlisted={wishlistIds.includes(rp.id)}
                isCompared={compareIds.includes(rp.id)}
                justAdded={addedFeedbackKey === String(rp.id)}
                onOpenProduct={(slug) => navigate('product', slug)}
                onAddToCart={(prod) =>
                  addSelectionToCart({ product: prod, bundle: null, openCheckout: false })
                }
                onToggleWishlist={toggleWishlist}
                onToggleCompare={toggleCompare}
              />
            </div>
          ))}
        </div>
      </section>
    );
  };

  const renderProductCard = (
    product: Product,
    badgeOverride?: string,
    carousel = false,
  ) => (
    <div
      key={product.id}
      className={carousel ? 'w-[62vw] max-w-[248px] shrink-0 snap-start sm:w-auto sm:max-w-none' : 'w-full'}
    >
      <FloatingProductCard
        product={product}
        badgeOverride={badgeOverride}
        isWishlisted={wishlistIds.includes(product.id)}
        isCompared={compareIds.includes(product.id)}
        justAdded={addedFeedbackKey === String(product.id)}
        onOpenProduct={(slug) => navigate('product', slug)}
        onAddToCart={(prod) =>
          addSelectionToCart({
            product: prod,
            bundle: null,
            openCheckout: false,
          })
        }
        onToggleWishlist={toggleWishlist}
        onQuickView={(prod) => setQuickViewProduct(prod)}
        onToggleCompare={toggleCompare}
      />
    </div>
  );

  const orderedSections = [...settings.sections]
    .filter((s) => s.enabled)
    .sort((a, b) => a.order - b.order);

  const renderSection = (id: StoreSettings['sections'][number]['id']) => {
    switch (id) {
      case 'hero_slider':
        return null;

      case 'trust_strip':
        return (
          <section key={id} className="border-b border-slate-200/80 bg-white shadow-[0_6px_24px_-18px_rgba(15,23,42,0.18)]">
            <div className="mx-auto grid max-w-6xl grid-cols-3 divide-x divide-slate-200/70 px-2 py-2.5 sm:divide-x-0 sm:px-6 sm:py-3.5">
              <div className="flex flex-col items-center justify-center gap-1 px-1 text-center sm:flex-row sm:gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-[#059669] sm:h-8 sm:w-8">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <span className="text-[11px] font-bold leading-tight text-[#0A0A0A] sm:hidden">Free COD</span>
                <span className="hidden text-xs font-semibold leading-none text-[#0A0A0A] sm:inline">
                  {settings.codBadgeText} · {formatAED(0)} fee
                </span>
              </div>
              <div className="flex flex-col items-center justify-center gap-1 px-1 text-center sm:flex-row sm:gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FAF9F6] text-[#F5B400] sm:h-8 sm:w-8">
                  <Truck className="h-4 w-4" />
                </span>
                <span className="text-[11px] font-bold leading-tight text-[#0A0A0A] sm:hidden">
                  {settings.shippingFeeFils === 0 ? 'Free Delivery' : formatAED(settings.shippingFeeFils)}
                </span>
                <span className="hidden text-xs font-semibold leading-none text-[#0A0A0A] sm:inline">
                  {settings.shippingFeeFils === 0
                    ? settings.freeDeliveryLabel
                    : `UAE Delivery (${formatAED(settings.shippingFeeFils)})`}
                </span>
              </div>
              <div className="flex flex-col items-center justify-center gap-1 px-1 text-center sm:flex-row sm:gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-[#E11D48] sm:h-8 sm:w-8">
                  <Flame className="h-4 w-4" />
                </span>
                <span className="text-[11px] font-bold leading-tight text-[#0A0A0A] sm:hidden">Daily Deals</span>
                <span className="hidden text-xs font-semibold leading-none text-[#0A0A0A] sm:inline">
                  Multi-Buy Bundles &amp; Daily Deals
                </span>
              </div>
            </div>
          </section>
        );

      case 'banners':
        if (banners.length === 0 || searchQuery.trim()) return null;
        return (
          <section key={id} className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
            <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0">
              {banners.map((b: Banner) => (
                <div
                  key={b.id}
                  className="dark-card-3d flex w-[85vw] max-w-[380px] shrink-0 snap-start items-center justify-between gap-4 overflow-hidden rounded-2xl p-5 text-white sm:w-auto sm:max-w-none sm:p-6"
                >
                  <div className="min-w-0 flex-1">
                    {b.badgeText && (
                      <div className="inline-block rounded-md bg-[#FFC107]/25 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FFF2C2] ring-1 ring-[#C084FC]/35">
                        {b.badgeText}
                      </div>
                    )}
                    <h3 className="mt-2 font-display text-xl font-extrabold leading-snug text-white sm:text-2xl">
                      {b.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-300 sm:text-sm">{b.subtitle}</p>
                    <a
                      href={b.ctaLink || '#featured'}
                      className="btn-3d mt-4 inline-flex h-9 items-center rounded-xl px-4 text-xs font-bold sm:h-10"
                    >
                      {b.ctaLabel || 'Shop Now'}
                    </a>
                  </div>
                  {b.imageUrl && (
                    <img
                      src={b.imageUrl}
                      alt={b.title}
                      loading="lazy"
                      className="h-24 w-24 shrink-0 object-contain drop-shadow-[0_14px_20px_rgba(2,6,23,0.45)] sm:h-28 sm:w-28"
                      referrerPolicy="no-referrer"
                    />
                  )}
                </div>
              ))}
            </div>
          </section>
        );

      case 'deals':
        if (dealSections.length === 0 || searchQuery.trim()) return null;
        return (
          <div id="deals" key={id} className="space-y-9 py-8 sm:py-11">
            {dealSections.map((sec: DealSection) => {
              if (sec.items.length === 0) return null;
              return (
                <Fragment key={sec.id}>
                <section className="mx-auto max-w-6xl px-4 sm:px-6">
                  <div className="flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#E11D48] sm:text-xs">
                        <Flame className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                        <span className="truncate">Limited Deals ({sec.items.length}/{sec.slotLimit})</span>
                      </div>
                      <h2 className="mt-0.5 font-editorial text-2xl font-bold text-[#0A0A0A] sm:mt-1 sm:text-3xl">
                        {sec.title}
                      </h2>
                      {sec.subtitle && <p className="mt-0.5 hidden text-sm text-[#475569] sm:block">{sec.subtitle}</p>}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <DealCountdownBadge />
                      <span className="text-[11px] font-semibold text-[#64748B] sm:hidden">Swipe →</span>
                    </div>
                  </div>

                  <div className="no-scrollbar -mx-4 mt-5 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-3 sm:mx-0 sm:mt-6 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4">
                    {sec.items.map((item) => {
                      const prod = products.find((p) => p.id === item.productId);
                      if (!prod) return null;
                      return (
                        <div
                          key={item.id}
                          className="w-[62vw] max-w-[248px] shrink-0 snap-start sm:w-auto sm:max-w-none"
                        >
                          <FloatingProductCard
                            product={prod}
                            badgeOverride={item.badgeText || 'HOT DEAL'}
                            isWishlisted={wishlistIds.includes(prod.id)}
                            isCompared={compareIds.includes(prod.id)}
                            justAdded={addedFeedbackKey === String(prod.id)}
                            onOpenProduct={(slug) => navigate('product', slug)}
                            onAddToCart={(p) =>
                              addSelectionToCart({ product: p, bundle: null, openCheckout: false })
                            }
                            onToggleWishlist={toggleWishlist}
                            onQuickView={(p) => setQuickViewProduct(p)}
                            onToggleCompare={toggleCompare}
                          />
                        </div>
                      );
                    })}
                  </div>
                </section>
                </Fragment>
              );
            })}
          </div>
        );

      case 'categories':
        return (
          <Fragment key={id}>
          <section id="collections" className="border-y border-slate-200/70 bg-white/70 py-9 sm:py-12">
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
              <div className="flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#B88400] sm:text-xs">
                    Browse Collections
                  </div>
                  <h2 className="mt-0.5 font-editorial text-2xl font-bold text-[#0A0A0A] sm:mt-1 sm:text-3xl">
                    Shop by Category
                  </h2>
                  <p className="mt-1 hidden text-sm text-[#475569] sm:block">
                    Explore {categories.length} {categories.length === 1 ? 'category' : 'categories'} with Free Cash on Delivery across the UAE.
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-[11px] font-semibold text-[#64748B] sm:hidden">Swipe →</span>
                  <button
                    type="button"
                    onClick={() => navigate('categories')}
                    className="btn-3d-soft inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-[11px] font-bold sm:px-4 sm:text-xs"
                  >
                    All Categories
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {categories.length === 0 ? (
                <div className="panel-3d mt-5 rounded-2xl border-dashed p-8 text-center text-sm text-[#64748B]">
                  Categories added in Admin will appear here automatically.
                </div>
              ) : (
                <div className="no-scrollbar -mx-4 mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:mt-6 sm:grid sm:grid-cols-3 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4">
                  {categories.map((cat: Category) => {
                    const active = selectedCategory === cat.slug;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => navigate('products', { category: cat.slug })}
                        className={`card-3d group flex w-[44vw] max-w-[180px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl text-left sm:w-auto sm:max-w-none ${
                          active ? 'ring-2 ring-[#F5B400]' : ''
                        }`}
                      >
                        <div className="stage-3d-pedestal flex aspect-[4/3] w-full items-center justify-center overflow-hidden p-3.5 sm:p-5">
                          {cat.imageUrl ? (
                            <img
                              src={cat.imageUrl}
                              alt={cat.name}
                              loading="lazy"
                              className="h-full w-full object-contain transition-transform duration-300 ease-out group-hover:-translate-y-1 group-hover:scale-105"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#F5B400]/70 shadow-sm sm:h-16 sm:w-16">
                              <ShoppingBag className="h-6 w-6 sm:h-8 sm:w-8" />
                            </div>
                          )}
                          <span
                            className={`absolute right-2.5 top-2.5 z-10 rounded-md px-2 py-0.5 text-[10px] font-bold tabular-nums shadow-sm ${
                              active
                                ? 'bg-[#FFC107] text-[#0A0A0A]'
                                : 'bg-[#0A0A0A]/85 text-white'
                            }`}
                          >
                            {cat.productCount || 0}
                          </span>
                        </div>

                        <div className="flex flex-1 flex-col justify-between p-3.5 sm:p-4">
                          <div>
                            <div className="truncate text-xs font-extrabold leading-snug text-[#0A0A0A] transition group-hover:text-[#B88400] sm:whitespace-normal sm:text-base">
                              {cat.name}
                            </div>
                            {cat.description && (
                              <p className="mt-1 hidden line-clamp-2 text-xs leading-relaxed text-[#64748B] sm:block">
                                {cat.description}
                              </p>
                            )}
                          </div>
                          <div className="mt-2.5 flex items-center gap-1 text-[11px] font-bold text-[#B88400]">
                            <span>{active ? 'Selected' : 'Explore'}</span>
                            <span className="transition-transform group-hover:translate-x-1">→</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
          </Fragment>
        );

      case 'featured_products': {
        const previewProducts = products.slice(0, 8);
        const useMobileCarousel = mobileCatalogMode === 'swipe';
        return (
          <Fragment key={id}>
          <section id="featured" className="mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-12">
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#B88400] sm:text-xs">
                  Top Picks
                </div>
                <h2 className="mt-0.5 font-editorial text-2xl font-bold text-[#0A0A0A] sm:mt-1 sm:text-3xl">
                  Featured Products
                </h2>
                <p className="mt-0.5 text-xs text-[#475569] sm:mt-1 sm:text-sm">
                  Tap Add to Cart to keep shopping · FREE Cash on Delivery across the UAE.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMobileCatalogMode((m) => (m === 'swipe' ? 'grid' : 'swipe'))}
                  className="btn-3d-soft inline-flex h-9 shrink-0 items-center gap-1 rounded-xl px-3 text-[11px] font-bold sm:hidden"
                >
                  {mobileCatalogMode === 'swipe' ? (
                    <>
                      <LayoutGrid className="h-3.5 w-3.5" /> Grid
                    </>
                  ) : (
                    <>
                      <SlidersHorizontal className="h-3.5 w-3.5" /> Swipe
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('products', { category: 'all' })}
                  className="btn-3d-soft inline-flex h-9 shrink-0 items-center gap-1 rounded-xl px-3.5 text-[11px] font-bold sm:h-10 sm:px-4 sm:text-xs"
                >
                  {t('viewAll')} ({products.length})
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {useMobileCarousel ? (
              <>
                <div className="mt-3 flex justify-end sm:hidden">
                  <span className="text-[11px] font-semibold text-[#64748B]">{t('swipeProducts')}</span>
                </div>
                <div className={`no-scrollbar -mx-4 mt-2 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:mt-6 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 ${gridDesktopCols}`}>
                  {previewProducts.map((product) => renderProductCard(product, undefined, true))}
                </div>
              </>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 lg:gap-5">
                {previewProducts.map((product) => renderProductCard(product, undefined, false))}
              </div>
            )}

            {products.length > 0 && (
              <div className="mt-8 text-center">
                <button
                  type="button"
                  onClick={() => navigate('products', { category: 'all' })}
                  className="btn-3d inline-flex h-11 items-center gap-2 rounded-xl px-7 text-xs font-bold sm:text-sm"
                >
                  {t('browseAllWithFilters')}
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </section>
          </Fragment>
        );
      }

      case 'best_sellers':
        if (searchQuery.trim() || bestSellers.length === 0) return null;
        return (
          <Fragment key={id}>
          <section className="border-t border-slate-200/70 bg-white/65 py-9 sm:py-12">
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
              <div className="flex items-end justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#B88400] sm:text-xs">
                    <TrendingUp className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    {t('customerFavourites')}
                  </div>
                  <h2 className="mt-0.5 font-editorial text-2xl font-bold text-[#0A0A0A] sm:mt-1 sm:text-3xl">
                    {t('bestSellers')}
                  </h2>
                </div>
                <span className="shrink-0 text-[11px] font-semibold text-[#64748B] sm:hidden">{t('swipe')}</span>
              </div>
              <div className={`no-scrollbar -mx-4 mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:mt-6 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 ${gridDesktopCols}`}>
                {bestSellers.map((p) => renderProductCard(p, 'BEST SELLER', true))}
              </div>
            </div>
          </section>
          </Fragment>
        );

      case 'new_arrivals':
        if (searchQuery.trim() || newArrivals.length === 0) return null;
        return (
          <Fragment key={id}>
          <section className="mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-12">
            <div className="flex items-end justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#B88400] sm:text-xs">
                  <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  {t('justAdded')}
                </div>
                <h2 className="mt-0.5 font-editorial text-2xl font-bold text-[#0A0A0A] sm:mt-1 sm:text-3xl">
                  {t('newArrivals')}
                </h2>
              </div>
              <span className="shrink-0 text-[11px] font-semibold text-[#64748B] sm:hidden">{t('swipe')}</span>
            </div>
            <div className={`no-scrollbar -mx-4 mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:mt-6 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 ${gridDesktopCols}`}>
              {newArrivals.map((p) => renderProductCard(p, 'NEW', true))}
            </div>
          </section>
          </Fragment>
        );

      case 'story':
        return (
          <Fragment key={id}>
          <section id="story" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
            <div className="dark-card-3d grid grid-cols-1 items-center gap-6 overflow-hidden rounded-3xl p-6 text-white sm:p-9 md:grid-cols-12 md:gap-8 md:p-11">
              <div className="md:col-span-7">
                <div className="text-[11px] font-bold uppercase tracking-widest text-[#FFE07A] sm:text-xs">
                  Why Shop With {settings.storeName}
                </div>
                <h2
                  className="mt-2 font-display text-2xl font-extrabold leading-[1.14] text-white sm:text-4xl"
                  style={{ textWrap: 'balance' }}
                >
                  Fast UAE Delivery. Pay Only On Arrival.
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
                  {settings.footerAbout}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:gap-3.5 md:col-span-5">
                {[
                  { label: 'COD Fee', value: formatAED(0) },
                  { label: 'Delivery', value: settings.shippingFeeFils === 0 ? 'FREE' : formatAED(settings.shippingFeeFils) },
                  { label: 'Coverage', value: '7 Emirates' },
                  { label: 'Checkout', value: '20 Sec' },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl border border-white/15 bg-white/[0.08] p-4 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] backdrop-blur-sm"
                  >
                    <div className="font-display text-2xl font-extrabold text-white">{stat.value}</div>
                    <div className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-200">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
          </Fragment>
        );

      case 'cod_guarantee':
        return (
          <Fragment key={id}>
          <section className="mx-auto max-w-6xl px-4 pb-12 pt-3 sm:px-6 sm:pb-16 sm:pt-4">
            <div className="panel-3d flex flex-col items-center justify-between gap-4 rounded-3xl p-6 text-center sm:flex-row sm:p-8 sm:text-left">
              <div>
                <h3 className="font-display text-xl font-extrabold text-[#0A0A0A] sm:text-2xl">
                  Already Ordered? Track It Live.
                </h3>
                <p className="mt-1 text-xs text-[#475569] sm:text-sm">
                  Enter your order number and UAE phone number to check real-time dispatch updates.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTrackingOpen(true)}
                className="btn-3d inline-flex h-11 shrink-0 items-center gap-2 rounded-xl px-6 text-xs font-bold sm:h-12 sm:text-sm"
              >
                <PackageSearch className="h-4 w-4" />
                Track Order
              </button>
            </div>
          </section>
          </Fragment>
        );

      default:
        return null;
    }
  };

  const waUrl = buildWhatsAppUrl(settings.whatsapp.phone, settings.whatsapp.defaultMessage);
  const showFloatingWa = Boolean(
    settings.whatsapp.enabled || !settings.whatsapp.phone.trim(),
  );
  const handleWhatsAppUnconfigured = () => {
    setWaNotice(true);
    if (waNoticeTimerRef.current) window.clearTimeout(waNoticeTimerRef.current);
    waNoticeTimerRef.current = window.setTimeout(() => setWaNotice(false), 4500);
  };
  const homepageContent = resolveHomepageContent(settings);
  const socialLinks = resolveSocialLinks(settings);
  const policyPages = resolvePolicyPages(settings);

  const handleBannerCta = (ctaLink: string) => {
    const clean = (ctaLink || '').trim();
    if (clean.startsWith('http://') || clean.startsWith('https://')) {
      window.location.assign(clean);
      return;
    }
    if (clean === '#featured-products') {
      document.getElementById('featured-products')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (clean === '#shop-by-collection' || clean === '#collections') {
      document.getElementById('shop-by-collection')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (clean.startsWith('/products?category=')) {
      const catSlug = clean.slice('/products?category='.length).split('&')[0]?.trim();
      if (catSlug) {
        navigate('products', { category: decodeURIComponent(catSlug) });
        return;
      }
    }
    navigate('products', { category: 'all' });
  };

  return (
    <>
      <div className="storefront-shell flex min-h-screen flex-col overflow-x-clip bg-[var(--bg)] text-[var(--ink)]">
      {/* Slim Theme Header Announcement Bar */}
      <AnnouncementBar categoryCount={categories.length} />

      {/* Clean Sticky Header with Theme Active Pill */}
      <header className="glass-header sticky top-0 z-40 text-[var(--ink)]">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-1.5 px-3 sm:h-16 sm:gap-4 sm:px-6">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex min-w-0 shrink items-center gap-1.5 whitespace-nowrap focus:outline-none sm:shrink-0 sm:gap-2"
          >
            {settings.logoUrl ? (
              <img src={settings.logoUrl} alt={settings.storeName} className="h-7 w-auto max-w-[140px] object-contain sm:h-9 sm:max-w-none" referrerPolicy="no-referrer" />
            ) : (
              <span className="inline-flex min-w-0 items-center gap-1.5 sm:gap-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--header-solid)] text-[var(--logo-icon)] shadow-sm ring-1 ring-[var(--accent)]/40 transition-colors sm:h-9 sm:w-9">
                  <ShoppingBag className="h-4 w-4 sm:h-5 sm:w-5" />
                </span>
                <span className="font-logo truncate text-[13px] font-extrabold leading-none tracking-tight text-[var(--ink)] sm:text-lg lg:text-xl">
                  {settings.storeName.includes('.') ? (
                    <>
                      {settings.storeName.split('.')[0]}
                      <span className="text-[var(--accent)] transition-colors">.{settings.storeName.split('.').slice(1).join('.')}</span>
                    </>
                  ) : (
                    settings.storeName
                  )}
                </span>
              </span>
            )}
          </button>

          {/* Navigation */}
          <div className="hidden flex-1 items-center justify-center gap-4 md:flex lg:gap-6">
            <button
              type="button"
              onClick={() => navigate('home')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-extrabold transition lg:text-sm ${
                view === 'home'
                  ? 'bg-[var(--accent-bright)] text-[var(--accent-ink)] shadow-xs'
                  : 'text-[var(--ink)] hover:bg-[var(--accent-soft)]'
              }`}
            >
              <Home className="h-3.5 w-3.5" />
              {t('home')}
            </button>
            <button
              type="button"
              onClick={() => navigate('products', { category: 'all' })}
              className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition lg:text-sm ${
                view === 'products' && selectedCategory === 'all'
                  ? 'bg-[var(--accent-bright)] text-[var(--accent-ink)]'
                  : 'text-[var(--ink)] hover:bg-[var(--accent-soft)]'
              }`}
            >
              {t('allProducts')}
            </button>

            {/* All Categories live dropdown */}
            <div
              ref={catMenuRef}
              className="relative"
              onMouseEnter={() => setCategoriesDropdownOpen(true)}
              onMouseLeave={() => setCategoriesDropdownOpen(false)}
            >
              <div className="flex items-center">
                <button
                  type="button"
                  onClick={() => navigate('categories')}
                  className={`whitespace-nowrap text-xs font-semibold transition hover:text-[var(--accent-depth)] lg:text-sm ${
                    view === 'categories' || (view === 'products' && selectedCategory !== 'all')
                      ? 'font-bold text-[var(--accent-depth)]'
                      : 'text-[var(--ink-secondary)]'
                  }`}
                >
                  {t('allCategories')}
                </button>
                <button
                  type="button"
                  aria-label="Toggle categories menu"
                  aria-expanded={categoriesDropdownOpen}
                  onClick={() => setCategoriesDropdownOpen((v) => !v)}
                  className="ml-0.5 flex h-6 w-5 items-center justify-center text-[var(--ink-muted)] transition hover:text-[var(--accent-depth)]"
                >
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${
                      categoriesDropdownOpen ? 'rotate-180 text-[var(--accent)]' : ''
                    }`}
                  />
                </button>
              </div>

              {categoriesDropdownOpen && (
                <div className="absolute left-0 top-full z-50 pt-2">
                  <div className="panel-3d w-[440px] overflow-hidden rounded-2xl text-[var(--ink)] shadow-2xl">
                    <button
                      type="button"
                      onClick={() => navigate('categories')}
                      className="flex w-full items-center justify-between border-b border-[var(--ink-line)] bg-[var(--surface-soft)] px-4 py-3 text-left text-xs font-extrabold text-[var(--ink)] transition hover:bg-[var(--accent-soft)]"
                    >
                      <span>Explore All Collections ({categories.length})</span>
                      <ChevronRight className="h-3.5 w-3.5 text-[var(--accent-depth)]" />
                    </button>
                    <div className="grid max-h-80 grid-cols-2 gap-1 overflow-y-auto p-2">
                      {categories.length === 0 ? (
                        <div className="col-span-2 px-4 py-3 text-xs text-[var(--ink-muted)]">No categories yet</div>
                      ) : (
                        categories.map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => navigate('products', { category: cat.slug })}
                            className={`flex items-center gap-2.5 rounded-xl p-2 text-left transition hover:bg-[var(--accent-soft)] ${
                              selectedCategory === cat.slug && view === 'products'
                                ? 'bg-[var(--accent-soft)] ring-1 ring-[var(--accent-bright)]'
                                : ''
                            }`}
                          >
                            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-[var(--surface-soft)] ring-1 ring-black/6">
                              {cat.imageUrl ? (
                                <img
                                  src={cat.imageUrl}
                                  alt={cat.name}
                                  className="h-full w-full object-cover"
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                <span className="flex h-full w-full items-center justify-center text-[var(--accent-depth)]">
                                  <ShoppingBag className="h-4 w-4" />
                                </span>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-bold text-[var(--ink)]">{cat.name}</div>
                              <div className="text-[10px] font-medium text-[var(--ink-muted)] tabular-nums">
                                {cat.productCount || 0} items
                              </div>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setTrackingOpen(true)}
              className="whitespace-nowrap text-xs font-semibold text-[var(--ink-secondary)] transition hover:text-[var(--accent-depth)] lg:text-sm"
            >
              {t('trackOrder')}
            </button>

            <div ref={desktopSearchRef} className="relative w-full max-w-[175px] lg:max-w-[235px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchFocused(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setSearchFocused(false);
                    if (view !== 'products') {
                      navigate('products', { category: selectedCategory });
                    }
                  }
                }}
                placeholder={t('searchPlaceholder')}
                className="h-9 w-full rounded-xl border border-[var(--ink-line)] bg-[var(--surface-soft)] pl-9 pr-3 text-xs font-medium text-[var(--ink)] outline-none transition placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:bg-[var(--card-bg)] focus:ring-2 focus:ring-[var(--accent)]/15"
              />
              {renderLiveSearchDropdown(false)}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Compact Yellow Mobile App Install Button */}
            <PWAInstallButton variant="header" />

            {/* Multi-Language Switcher (EN / AR RTL / UR RTL / HI / FR / ES) */}
            <div ref={langMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setLangMenuOpen((v) => !v)}
                aria-label="Change language"
                aria-expanded={langMenuOpen}
                className="btn-3d-soft inline-flex h-8 shrink-0 items-center gap-1 rounded-xl px-2 text-[10px] font-bold sm:h-10 sm:px-3 sm:text-xs"
              >
                <Globe className="h-3.5 w-3.5 text-[var(--accent-depth)]" />
                <span className="uppercase">{lang}</span>
                <ChevronDown className={`hidden h-3 w-3 transition-transform sm:block ${langMenuOpen ? 'rotate-180' : ''}`} />
              </button>
              {langMenuOpen && (
                <div className="panel-3d absolute end-0 top-full z-50 mt-2 w-44 overflow-hidden rounded-2xl p-1 text-[var(--ink)] shadow-xl">
                  {STORE_LANGUAGES.map((opt) => (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => {
                        setLang(opt.code);
                        setLangMenuOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-start text-xs font-semibold transition hover:bg-[var(--accent-soft)] ${
                        lang === opt.code ? 'bg-[var(--accent-soft)] font-bold text-[var(--accent-depth)]' : 'text-[var(--ink)]'
                      }`}
                    >
                      <span>{opt.nativeLabel}</span>
                      <span className="text-[10px] uppercase text-[var(--ink-muted)]">{opt.code}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Wishlist Button */}
            <button
              type="button"
              onClick={() => setWishlistOpen(true)}
              aria-label="Open wishlist"
              title="Saved Wishlist"
              className="btn-3d-soft relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl sm:h-10 sm:w-10"
            >
              <Heart className={`h-4 w-4 ${wishlistIds.length > 0 ? 'fill-[var(--sale)] text-[var(--sale)]' : 'text-[var(--ink-secondary)]'}`} />
              {wishlistIds.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--sale)] px-1 text-[9px] font-bold text-white tabular-nums">
                  {wishlistIds.length}
                </span>
              )}
            </button>

            {/* Cart Button with Sale Badge */}
            <button
              type="button"
              onClick={() => setCheckoutOpen(true)}
              aria-label={`${t('cart')} (${cartCount})`}
              className="relative inline-flex h-8 w-8 shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-[var(--header-solid)] text-xs font-bold text-white shadow-sm transition hover:opacity-90 sm:h-10 sm:w-auto sm:gap-2 sm:px-4 sm:text-sm"
            >
              <ShoppingBag className="h-4 w-4 text-[var(--accent-secondary)]" />
              <span className="hidden sm:inline">{t('cart')}</span>
              <span
                className={`absolute -right-1 -top-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--sale)] px-1 text-[9px] font-black text-white tabular-nums sm:static sm:h-5 sm:min-w-[20px] sm:px-1.5 sm:text-[10px] ${
                  cartBump ? 'cart-badge-bounce' : ''
                }`}
              >
                {cartCount}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Search Bar + Quick Nav Links with tap-to-open Categories dropdown */}
        <div ref={mobileCatMenuRef} className="relative border-t border-slate-200/70 px-4 pb-2.5 pt-2 md:hidden">
          <div ref={mobileSearchRef} className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="search"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  setSearchFocused(false);
                  if (view !== 'products') {
                    navigate('products', { category: selectedCategory });
                  }
                }
              }}
              placeholder={t('searchPlaceholder')}
              className="h-9 w-full rounded-xl border border-slate-200 bg-[#F1F5F9] pl-9 pr-3 text-xs font-medium text-[#0A0A0A] outline-none placeholder:text-[#64748B] focus:border-[#F5B400] focus:bg-white"
            />
            {renderLiveSearchDropdown(true)}
          </div>
          <nav className="no-scrollbar mt-2 flex items-center gap-4 overflow-x-auto text-[11px] font-semibold text-[#475569]">
            <button
              type="button"
              onClick={() => navigate('home')}
              className={`shrink-0 whitespace-nowrap hover:text-[#B88400] ${view === 'home' ? 'font-bold text-[#B88400]' : ''}`}
            >
              {t('home')}
            </button>
            <button
              type="button"
              onClick={() => navigate('products', { category: 'all' })}
              className={`shrink-0 whitespace-nowrap hover:text-[#B88400] ${
                view === 'products' && selectedCategory === 'all' ? 'font-bold text-[#B88400]' : ''
              }`}
            >
              {t('allProducts')}
            </button>
            <button
              type="button"
              onClick={() => setMobileCategoriesOpen((v) => !v)}
              aria-expanded={mobileCategoriesOpen}
              className={`inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap hover:text-[#B88400] ${
                view === 'categories' || (view === 'products' && selectedCategory !== 'all') || mobileCategoriesOpen
                  ? 'font-bold text-[#B88400]'
                  : ''
              }`}
            >
              <span>{t('allCategories')}</span>
              <ChevronDown className={`h-3 w-3 transition-transform ${mobileCategoriesOpen ? 'rotate-180' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setTrackingOpen(true)}
              className="shrink-0 whitespace-nowrap hover:text-[#B88400]"
            >
              {t('trackOrder')}
            </button>
          </nav>

          {/* Mobile Categories Dropdown Panel */}
          {mobileCategoriesOpen && (
            <div className="panel-3d absolute left-3 right-3 top-full z-50 mt-1 overflow-hidden rounded-2xl text-[#0A0A0A]">
              <button
                type="button"
                onClick={() => navigate('categories')}
                className="flex w-full items-center justify-between border-b border-slate-200/70 bg-[#FAF9F6] px-4 py-2.5 text-left text-xs font-bold text-[#B88400]"
              >
                <span>Open All Categories Page</span>
                <ChevronRight className="h-4 w-4" />
              </button>
              <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => navigate('products', { category: cat.slug })}
                    className={`flex w-full items-center justify-between px-4 py-2.5 text-left text-xs font-semibold ${
                      selectedCategory === cat.slug && view === 'products'
                        ? 'bg-[#FAF9F6] font-bold text-[#B88400]'
                        : 'text-[#0A0A0A]'
                    }`}
                  >
                    <span className="truncate">{cat.name}</span>
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-[#475569] tabular-nums">
                      {cat.productCount || 0}
                    </span>
                  </button>
                ))}
                {categories.length === 0 && (
                  <div className="px-4 py-3 text-xs text-[#64748B]">No categories yet</div>
                )}
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Last order banner */}
      {lastOrderBanner && view === 'home' && (
        <div className="border-b border-emerald-200 bg-emerald-50 px-4 py-2.5 text-center text-xs font-bold text-emerald-900">
          Order <span className="font-mono">{lastOrderBanner.orderNumber}</span> confirmed! Pay {formatAEDFull(lastOrderBanner.totalFils)} on delivery.
          <button type="button" onClick={() => setLastOrderBanner(null)} className="ml-3 underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">
        {view === 'product' && activeProduct ? (
          <>
            <ProductDetailView
              product={activeProduct}
              relatedProducts={products.filter((p) => p.id !== activeProduct.id)}
              settings={settings}
              isWishlisted={wishlistIds.includes(activeProduct.id)}
              isCompared={compareIds.includes(activeProduct.id)}
              wishlistIds={wishlistIds}
              compareIds={compareIds}
              onToggleWishlist={toggleWishlist}
              onToggleCompare={toggleCompare}
              onBack={() => navigate('products', { category: 'all' })}
              onSelectProduct={(slug) => navigate('product', slug)}
              onAddAndCheckout={addSelectionToCart}
            />
            {renderRecentlyViewedStrip()}
          </>
        ) : view === 'product' ? (
          <div className="mx-auto max-w-2xl px-4 py-20 text-center">
            <h1 className="font-editorial text-3xl font-bold text-[#0A0A0A]">Product not found</h1>
            <button type="button" onClick={() => navigate('products', { category: 'all' })} className="btn-3d mt-5 rounded-xl px-6 py-2.5 text-sm font-bold">
              Browse All Products
            </button>
          </div>
        ) : view === 'products' ? (
          <section className="mx-auto max-w-[1320px] px-4 py-6 sm:px-6 sm:py-10">
            {/* Breadcrumb */}
            <nav className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#52525B]">
              <button type="button" onClick={() => navigate('home')} className="hover:text-[#B88400]">
                Home
              </button>
              <ChevronRight className="h-3.5 w-3.5" />
              <button
                type="button"
                onClick={() => navigate('products', { category: 'all' })}
                className={selectedCategory === 'all' ? 'font-bold text-[#0A0A0A]' : 'hover:text-[#B88400]'}
              >
                All Products
              </button>
              {currentCategoryObj && (
                <>
                  <ChevronRight className="h-3.5 w-3.5" />
                  <span className="font-bold text-[#0A0A0A]">{currentCategoryObj.name}</span>
                </>
              )}
            </nav>

            {/* Page Title */}
            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="font-editorial text-3xl font-bold tracking-tight text-[#0A0A0A] sm:text-4xl lg:text-[2.6rem]">
                  {currentCategoryObj ? currentCategoryObj.name : 'All Products'}
                </h1>
                <p className="mt-1.5 max-w-2xl text-xs text-[#52525B] sm:text-sm">
                  {currentCategoryObj?.description ||
                    'Explore our full UAE catalog with live price filtering and Cash on Delivery across all 7 Emirates.'}
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen((v) => !v)}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-[#F5B400]/25 bg-white px-4 text-xs font-bold text-[#0A0A0A] shadow-xs lg:hidden"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[#F5B400]" />
                  <span>{mobileFiltersOpen ? 'Hide Filters' : 'Filters'}</span>
                </button>
                <div className="inline-flex h-10 shrink-0 items-center rounded-full bg-[#FFF8DC] px-4 text-xs font-extrabold text-[#0A0A0A] tabular-nums">
                  {filteredProducts.length} {filteredProducts.length === 1 ? 'Product' : 'Products'}
                </div>
              </div>
            </div>

            {/* Modern 2-Column Layout: Sticky Left Sidebar Filter + Floating Product Grid */}
            <div className="mt-7 flex flex-col gap-7 lg:flex-row lg:items-start lg:gap-8">
              {/* LEFT SIDEBAR: Branded Filter Studio */}
              <aside
                className={`${
                  mobileFiltersOpen ? 'block' : 'hidden'
                } w-full shrink-0 lg:sticky lg:top-24 lg:block lg:w-[290px]`}
              >
                <div className="space-y-6 rounded-[24px] bg-white p-5 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.28)] ring-1 ring-[#F5B400]/12">
                  {/* Sidebar Header */}
                  <div className="flex items-center justify-between border-b border-[#F5B400]/12 pb-3.5">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFF8DC] text-[#F5B400]">
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                      </span>
                      <span className="text-sm font-extrabold text-[#0A0A0A]">Filters</span>
                    </div>
                    {(searchQuery.trim() ||
                      selectedCategory !== 'all' ||
                      minPriceInput.trim() ||
                      maxPriceInput.trim() ||
                      onlyOnSale ||
                      onlyInStock) && (
                      <button
                        type="button"
                        onClick={() => {
                          resetAllFilters();
                          setVisibleCount(9);
                        }}
                        className="text-[11px] font-bold text-[#B88400] hover:underline"
                      >
                        Reset All
                      </button>
                    )}
                  </div>

                  {/* Keyword Search */}
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#52525B]" />
                    <input
                      id="catalog-search"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setVisibleCount(9);
                      }}
                      placeholder="Search products..."
                      className="h-10 w-full rounded-xl border border-[#F5B400]/20 bg-[#FAF9F6] pl-9 pr-3 text-xs font-semibold text-[#0A0A0A] outline-none transition placeholder:text-[#71717A] focus:border-[#F5B400] focus:bg-white focus:ring-2 focus:ring-[#F5B400]/15"
                    />
                  </div>

                  {/* Live Histogram Price Range Filter */}
                  <div className="border-t border-[#F5B400]/10 pt-5">
                    <PriceRangeSlider
                      maxCatalogPrice={
                        products.length > 0
                          ? Math.max(...products.map((p) => p.regularPriceFils / 100), 100)
                          : 250
                      }
                      allPrices={products.map((p) => p.effectivePriceFils / 100)}
                      minValue={minPriceFils !== null ? Math.round(minPriceFils / 100) : null}
                      maxValue={maxPriceFils !== null ? Math.round(maxPriceFils / 100) : null}
                      resultCount={filteredProducts.length}
                      label={t('priceRange')}
                      onChange={(nextMin, nextMax) => {
                        setMinPriceInput(nextMin !== null ? String(nextMin) : '');
                        setMaxPriceInput(nextMax !== null ? String(nextMax) : '');
                        setVisibleCount(9);
                      }}
                    />
                  </div>

                  {/* Categories List with Item Counts */}
                  <div className="border-t border-[#F5B400]/10 pt-5">
                    <h3 className="mb-2.5 text-xs font-extrabold text-[#0A0A0A]">Collections</h3>
                    <div className="max-h-60 space-y-1 overflow-y-auto pr-1">
                      <button
                        type="button"
                        onClick={() => {
                          navigate('products', { category: 'all' });
                          setVisibleCount(9);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold transition ${
                          selectedCategory === 'all'
                            ? 'bg-[#FFC107] text-[#0A0A0A] shadow-xs'
                            : 'text-[#0A0A0A] hover:bg-[#FFF8DC]'
                        }`}
                      >
                        <span className="truncate">All Collections</span>
                        <span
                          className={`tabular-nums text-[10px] font-bold ${
                            selectedCategory === 'all' ? 'text-[#0A0A0A]/70' : 'text-[#52525B]'
                          }`}
                        >
                          {products.length}
                        </span>
                      </button>
                      {categories.map((cat) => {
                        const active = selectedCategory === cat.slug;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => {
                              navigate('products', { category: cat.slug });
                              setVisibleCount(9);
                            }}
                            className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold transition ${
                              active
                                ? 'bg-[#FFC107] text-[#0A0A0A] shadow-xs'
                                : 'text-[#0A0A0A] hover:bg-[#FFF8DC]'
                            }`}
                          >
                            <span className="truncate">{cat.name}</span>
                            <span
                              className={`tabular-nums text-[10px] font-bold ${
                                active ? 'text-[#0A0A0A]/70' : 'text-[#52525B]'
                              }`}
                            >
                              {cat.productCount || 0}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Availability Toggles */}
                  <div className="space-y-2.5 border-t border-[#F5B400]/10 pt-5">
                    <h3 className="text-xs font-extrabold text-[#0A0A0A]">Availability</h3>
                    <label className="flex cursor-pointer items-center justify-between rounded-xl bg-[#FAF9F6] px-3 py-2.5 text-xs font-bold text-[#0A0A0A] transition hover:bg-[#FFF8DC]">
                      <span>In Stock Only</span>
                      <input
                        type="checkbox"
                        checked={onlyInStock}
                        onChange={(e) => {
                          setOnlyInStock(e.target.checked);
                          setVisibleCount(9);
                        }}
                        className="h-4 w-4 accent-[#F5B400]"
                      />
                    </label>
                    <label className="flex cursor-pointer items-center justify-between rounded-xl bg-[#FAF9F6] px-3 py-2.5 text-xs font-bold text-[#0A0A0A] transition hover:bg-[#FFF8DC]">
                      <span>On Sale Only</span>
                      <input
                        type="checkbox"
                        checked={onlyOnSale}
                        onChange={(e) => {
                          setOnlyOnSale(e.target.checked);
                          setVisibleCount(9);
                        }}
                        className="h-4 w-4 accent-[#E53935]"
                      />
                    </label>
                  </div>

                  {/* Sort Order */}
                  <div className="border-t border-[#F5B400]/10 pt-5">
                    <label htmlFor="sidebar-sort" className="mb-2 block text-xs font-extrabold text-[#0A0A0A]">
                      Sort By
                    </label>
                    <select
                      id="sidebar-sort"
                      value={sortBy}
                      onChange={(e) => {
                        setSortBy(e.target.value as any);
                        setVisibleCount(9);
                      }}
                      className="h-10 w-full rounded-xl border border-[#F5B400]/20 bg-[#FAF9F6] px-3 text-xs font-bold text-[#0A0A0A] outline-none focus:border-[#F5B400] focus:bg-white"
                    >
                      <option value="featured">Featured First</option>
                      <option value="price-asc">Price: Low to High</option>
                      <option value="price-desc">Price: High to Low</option>
                      <option value="newest">Newest Arrivals</option>
                    </select>
                  </div>
                </div>
              </aside>

              {/* RIGHT CONTENT: Active Filter Chips + 4-Col Floating-Frame Product Grid */}
              <div className="min-w-0 flex-1">
                {/* Active Filter Chips Toolbar */}
                {(selectedCategory !== 'all' ||
                  searchQuery.trim() ||
                  minPriceInput.trim() ||
                  maxPriceInput.trim() ||
                  onlyOnSale ||
                  onlyInStock) && (
                  <div className="mb-5 flex flex-wrap items-center gap-2 rounded-2xl border border-black/8 bg-[#FAF9F6] px-3.5 py-2.5">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#71717A]">
                      Active:
                    </span>
                    {selectedCategory !== 'all' && (
                      <button
                        type="button"
                        onClick={() => navigate('products', { category: 'all' })}
                        className="inline-flex items-center gap-1 rounded-full bg-[#FFC107] px-3 py-1 text-[11px] font-bold text-[#0A0A0A] transition hover:bg-[#ffca28]"
                      >
                        <span>{currentCategoryObj?.name || selectedCategory}</span>
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    {searchQuery.trim() && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-[#0A0A0A] ring-1 ring-black/15"
                      >
                        <span>“{searchQuery.trim()}”</span>
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    {(minPriceInput.trim() || maxPriceInput.trim()) && (
                      <button
                        type="button"
                        onClick={() => {
                          setMinPriceInput('');
                          setMaxPriceInput('');
                        }}
                        className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-[#0A0A0A] ring-1 ring-black/15"
                      >
                        <span>
                          Dhs. {minPriceInput || '0'}–{maxPriceInput || 'Max'}
                        </span>
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    {onlyOnSale && (
                      <button
                        type="button"
                        onClick={() => setOnlyOnSale(false)}
                        className="inline-flex items-center gap-1 rounded-full bg-[#DC2626] px-3 py-1 text-[11px] font-bold text-white"
                      >
                        <span>On Sale</span>
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    {onlyInStock && (
                      <button
                        type="button"
                        onClick={() => setOnlyInStock(false)}
                        className="inline-flex items-center gap-1 rounded-full bg-[#0A0A0A] px-3 py-1 text-[11px] font-bold text-white"
                      >
                        <span>In Stock</span>
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        resetAllFilters();
                        setVisibleCount(12);
                      }}
                      className="ml-auto text-[11px] font-bold text-[#DC2626] hover:underline"
                    >
                      Clear all
                    </button>
                  </div>
                )}

                {filteredProducts.length > 0 ? (
                  <>
                    <div className="grid grid-cols-2 gap-3.5 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
                      {filteredProducts.slice(0, visibleCount).map((product) => (
                        <FloatingProductCard
                          key={product.id}
                          product={product}
                          isWishlisted={wishlistIds.includes(product.id)}
                          isCompared={compareIds.includes(product.id)}
                          justAdded={addedFeedbackKey === String(product.id)}
                          onOpenProduct={(slug) => navigate('product', slug)}
                          onAddToCart={(prod) =>
                            addSelectionToCart({
                              product: prod,
                              bundle: null,
                              openCheckout: false,
                            })
                          }
                          onToggleWishlist={toggleWishlist}
                          onQuickView={(prod) => setQuickViewProduct(prod)}
                          onToggleCompare={toggleCompare}
                        />
                      ))}
                    </div>

                    {visibleCount < filteredProducts.length && (
                      <div ref={loadMoreRef} className="mt-10 flex flex-col items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setVisibleCount((prev) => prev + 9)}
                          className="inline-flex h-11 items-center gap-2 rounded-full border border-[#F5B400]/30 bg-white px-7 text-xs font-extrabold text-[#0A0A0A] shadow-xs transition hover:border-[#F5B400] hover:bg-[#FFC107] hover:text-[#0A0A0A] sm:text-sm"
                        >
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Load More Products ({filteredProducts.length - visibleCount} remaining)
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="rounded-[24px] border border-dashed border-[#F5B400]/30 bg-white px-6 py-16 text-center">
                    <p className="font-editorial text-xl font-bold text-[#0A0A0A]">
                      No products match your filters
                    </p>
                    <p className="mt-1.5 text-xs text-[#52525B]">
                      Try widening your price range, switching collections, or clearing keywords.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        resetAllFilters();
                        setVisibleCount(9);
                      }}
                      className="purple-btn-primary mt-5 rounded-full px-7 py-2.5 text-xs font-bold"
                    >
                      Reset All Filters
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>
        ) : view === 'categories' ? (
          <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
            {/* Breadcrumb */}
            <nav className="flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
              <button type="button" onClick={() => navigate('home')} className="hover:text-[#B88400]">
                Home
              </button>
              <ChevronRight className="h-3.5 w-3.5" />
              <span className="font-bold text-[#0A0A0A]">All Categories</span>
            </nav>

            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="font-editorial text-3xl font-bold tracking-tight text-[#0A0A0A] sm:text-4xl">
                  All Categories
                </h1>
                <p className="mt-1 text-xs text-[#475569] sm:text-sm">
                  Tap any category to explore its products with Free Cash on Delivery across the UAE.
                </p>
              </div>
              <div className="panel-3d inline-flex shrink-0 items-center self-start rounded-xl px-3.5 py-1.5 text-xs font-bold text-[#B88400] tabular-nums sm:self-auto">
                {categories.length} {categories.length === 1 ? 'Category' : 'Categories'}
              </div>
            </div>

            {categories.length === 0 ? (
              <div className="panel-3d mt-8 rounded-2xl border-dashed p-12 text-center text-sm text-[#64748B]">
                Categories added in Admin will appear here automatically.
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
                {categories.map((cat: Category) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => navigate('products', { category: cat.slug })}
                    className="card-3d group flex flex-col overflow-hidden rounded-2xl text-left"
                  >
                    <div className="stage-3d-pedestal flex aspect-[4/3] w-full items-center justify-center overflow-hidden p-4 sm:p-6">
                      {cat.imageUrl ? (
                        <img
                          src={cat.imageUrl}
                          alt={cat.name}
                          loading="lazy"
                          className="h-full w-full object-contain transition-transform duration-300 ease-out group-hover:-translate-y-1 group-hover:scale-105"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-[#F5B400]/70 shadow-sm sm:h-16 sm:w-16">
                          <ShoppingBag className="h-7 w-7 sm:h-8 sm:w-8" />
                        </div>
                      )}
                      <span className="absolute right-2.5 top-2.5 z-10 rounded-md bg-[#0A0A0A]/85 px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                        {cat.productCount || 0} {(cat.productCount || 0) === 1 ? 'item' : 'items'}
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col justify-between p-3.5 sm:p-5">
                      <div>
                        <h2 className="text-sm font-extrabold leading-snug text-[#0A0A0A] transition group-hover:text-[#B88400] sm:text-lg">
                          {cat.name}
                        </h2>
                        {cat.description && (
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#64748B]">
                            {cat.description}
                          </p>
                        )}
                      </div>
                      <div className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-[#B88400]">
                        <span>Browse Products</span>
                        <span className="transition-transform group-hover:translate-x-1">→</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        ) : (
          <div className="pb-10 sm:pb-14">
            {/* 1. 4-SLIDE SOLID FULL-BLEED GOLD/WHITE/BLACK EDITORIAL BANNER */}
            <PurpleBannerCarousel
              banners={banners}
              products={products}
              onNavigateCta={handleBannerCta}
              onOpenProduct={(slug) => navigate('product', slug)}
            />

            <div className="space-y-6 sm:space-y-10">
            {/* 2. SHOP BY COLLECTION (Auto-Scroll + Touch/Mouse Drag) */}
            <ShopByCollectionSection
              categories={categories}
              configuredCards={homepageContent.collectionCards}
              onSelectCategory={(slug) =>
                slug === 'all'
                  ? navigate('products', { category: 'all' })
                  : navigate('products', { category: slug })
              }
            />

            {/* 3. TRENDING COLLECTION ROWS (Floating Cards Matching Reference) */}
            <CategoryShowcaseSection
              categories={categories}
              products={products}
              wishlistIds={wishlistIds}
              compareIds={compareIds}
              addedFeedbackKey={addedFeedbackKey}
              onOpenProduct={(slug) => navigate('product', slug)}
              onAddToCart={(prod) =>
                addSelectionToCart({ product: prod, bundle: null, openCheckout: false })
              }
              onToggleWishlist={toggleWishlist}
              onQuickView={(prod) => setQuickViewProduct(prod)}
              onToggleCompare={toggleCompare}
              onViewCategory={(slug) => navigate('products', { category: slug })}
            />

            {/* 4. SPECIFIC SINGLE FEATURED PRODUCT SPOTLIGHT (Exact Reference Layout) */}
            <HomeFeaturedSpotlight
              product={
                products.find((p) => p.id === (settings.featuredProductIds?.[0] ?? 1039)) ||
                products.find((p) => p.id === 1039) ||
                products[0]
              }
              isWishlisted={wishlistIds.includes(
                (
                  products.find((p) => p.id === (settings.featuredProductIds?.[0] ?? 1039)) ||
                  products.find((p) => p.id === 1039) ||
                  products[0]
                )?.id ?? -1,
              )}
              onToggleWishlist={toggleWishlist}
              onAddAndCheckout={({ product: prod, openCheckout, packs }) =>
                addSelectionToCart({
                  product: prod,
                  bundle: null,
                  openCheckout,
                  packs,
                })
              }
              onOpenProduct={(slug) => navigate('product', slug)}
            />

            {/* 5. COMMUNITY FEEDBACK (Genuine Firestore Reviews Only) */}
            <CommunityFeedbackSection
              reviews={storeReviews}
              heading={homepageContent.feedbackHeading}
              subtitle={homepageContent.feedbackSubtitle}
              facebookUrl={homepageContent.facebookUrl}
              onJumpToReviewForm={() =>
                document.getElementById('add-review')?.scrollIntoView({ behavior: 'smooth' })
              }
            />

            {/* 6. WHY CHOOSE US + TRUST CARD + RATINGS + INLINE ADD A REVIEW */}
            <WhyChooseAndReviewSection
              content={homepageContent}
              reviews={storeReviews}
              onShopAll={() => navigate('products', { category: 'all' })}
              onReviewSubmitted={loadStoreReviews}
            />

            {/* 7. OUR STORY + OUR JOURNEY */}
            <StoryAndJourneySection
              content={homepageContent}
              whatsapp={settings.whatsapp}
              onWhatsAppUnconfigured={handleWhatsAppUnconfigured}
              onShopNow={() => navigate('products', { category: 'all' })}
            />

            {/* Optional Active Deal Sections */}
            {dealSections.length > 0 && renderSection('deals')}

            {/* Recently Viewed Strip */}
            {renderRecentlyViewedStrip()}
            </div>
          </div>
        )}
      </main>

      {/* Theme-Aware Editorial Footer with Embedded Newsletter Card */}
      <footer id="contact" className="bg-[var(--footer-bg)] pb-20 text-white lg:pb-0">
        <div className="mx-auto max-w-[1320px] px-4 pb-12 pt-10 sm:px-6 lg:px-8">
          <NewsletterSection content={homepageContent} />

          {/* Exact 4-Column Footer Layout & Content */}
          <div className="mt-12 grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-12">
            {/* Column 1 — Brand */}
            <div>
              <button
                type="button"
                onClick={() => navigate('home')}
                className="inline-flex items-center gap-2.5 text-left transition hover:opacity-90"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--header-solid)] text-[var(--logo-icon)] ring-1 ring-[var(--accent)]/50 transition-colors">
                  <ShoppingBag className="h-5 w-5" />
                </span>
                <span className="font-logo text-2xl font-extrabold tracking-tight text-white">
                  martdubai<span className="text-[var(--accent-secondary)] transition-colors">.shop</span>
                </span>
              </button>
              <p className="mt-3 max-w-[260px] text-sm leading-relaxed text-white/75">
                Trending products, delivered across the UAE in 3–5 business days with a 7-day easy
                return policy.
              </p>
              <a
                href={`mailto:${settings.contactEmail || 'Martdubaishop@gmail.com'}`}
                className="mt-3 inline-block text-xs font-bold text-[var(--accent-secondary)] transition hover:underline"
              >
                {settings.contactEmail || 'Martdubaishop@gmail.com'}
              </a>
            </div>

            {/* Column 2 — SHOP */}
            <div>
              <div className="text-xs font-extrabold uppercase tracking-[0.12em] text-white">
                SHOP
              </div>
              <ul className="mt-4 space-y-2.5 text-sm font-medium text-white/80">
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('home')}
                    className={`inline-flex items-center gap-2 transition hover:text-white ${
                      view === 'home' ? 'font-bold text-[var(--accent-secondary)]' : ''
                    }`}
                  >
                    {view === 'home' && <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-bright)]" />}
                    Home
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('products', { category: 'all' })}
                    className="transition hover:text-white"
                  >
                    All Products
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setPolicyModalKey('contact')}
                    className="transition hover:text-white"
                  >
                    Contact
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('categories')}
                    className="transition hover:text-white"
                  >
                    All Collections
                  </button>
                </li>
              </ul>
            </div>

            {/* Column 3 — PRODUCTS */}
            <div>
              <div className="text-xs font-extrabold uppercase tracking-[0.12em] text-white">
                PRODUCTS
              </div>
              <ul className="mt-4 space-y-2.5 text-sm font-medium text-white/80">
                <li>
                  <button
                    type="button"
                    onClick={() => setPolicyModalKey('contact')}
                    className="transition hover:text-white"
                  >
                    Contact
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setPolicyModalKey('contact')}
                    className="transition hover:text-white"
                  >
                    Contact Information
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setPolicyModalKey('privacy')}
                    className="transition hover:text-white"
                  >
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setPolicyModalKey('refund')}
                    className="transition hover:text-white"
                  >
                    Refund Policy
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setPolicyModalKey('shipping')}
                    className="transition hover:text-white"
                  >
                    Shipping Policy
                  </button>
                </li>
              </ul>
            </div>

            {/* Column 4 — ABOUT */}
            <div>
              <div className="text-xs font-extrabold uppercase tracking-[0.12em] text-white">
                ABOUT
              </div>
              <p className="mt-4 text-sm leading-relaxed text-white/75">
                martdubai.shop is your online store for trending products in the UAE. Browse our
                collections and get your order delivered to your door, with Cash on Delivery
                available.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Subtle Admin Access Bar */}
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-white/60 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center gap-3">
              <span>{settings.footerCopyright}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('admin')}
                aria-label={t('admin')}
                title={t('admin')}
                className="flex h-7 w-7 items-center justify-center rounded-md text-white/30 transition hover:text-white/60 focus:outline-none focus-visible:text-white/75"
              >
                <Lock className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating Add-to-Cart Toast (positioned cleanly above WhatsApp button on mobile) */}
      {cartToast && (
        <div
          role="status"
          className={`fixed left-3 right-3 z-50 flex items-center justify-between gap-2 rounded-2xl border border-white/15 bg-[#0A0A0A]/95 px-3.5 py-2.5 text-white shadow-2xl backdrop-blur-md sm:bottom-6 sm:left-1/2 sm:right-auto sm:w-auto sm:min-w-[350px] sm:-translate-x-1/2 sm:px-4 sm:py-3 ${
            view === 'product'
              ? 'bottom-[calc(8.25rem+env(safe-area-inset-bottom))]'
              : 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))]'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
              <Check className="h-3.5 w-3.5 stroke-[3]" />
            </span>
            <span className="truncate text-xs font-semibold">
              Added to cart: {cartToast.title}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setCartToast(null);
                setCheckoutOpen(true);
              }}
              className="btn-3d rounded-lg px-3 py-1.5 text-[11px] font-bold"
            >
              View Cart ({cartCount})
            </button>
            <button
              type="button"
              onClick={() => setCartToast(null)}
              aria-label="Close notification"
              className="p-1 text-slate-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Floating Wishlist Feedback Toast */}
      {wishlistToast && !cartToast && (
        <div
          role="status"
          className={`fixed left-3 right-3 z-50 flex items-center justify-between gap-2 rounded-2xl border border-[var(--accent-bright)]/40 bg-[var(--header-solid)]/95 px-3.5 py-2.5 text-white shadow-2xl backdrop-blur-md sm:bottom-6 sm:left-1/2 sm:right-auto sm:w-auto sm:min-w-[330px] sm:-translate-x-1/2 sm:px-4 sm:py-3 ${
            view === 'product'
              ? 'bottom-[calc(8.25rem+env(safe-area-inset-bottom))]'
              : 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))]'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                wishlistToast.added ? 'bg-[var(--sale)] text-white' : 'bg-white/15 text-white'
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${wishlistToast.added ? 'fill-current' : ''}`} />
            </span>
            <span className="truncate text-xs font-semibold">
              {wishlistToast.added ? 'Saved to Wishlist: ' : 'Removed: '}
              {wishlistToast.title}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {wishlistToast.added && (
              <button
                type="button"
                onClick={() => {
                  setWishlistToast(null);
                  setWishlistOpen(true);
                }}
                className="rounded-full bg-[var(--accent-bright)] px-3 py-1.5 text-[11px] font-black text-[var(--accent-ink)] transition hover:bg-[var(--accent-hover)]"
              >
                View ({wishlistIds.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => setWishlistToast(null)}
              aria-label="Close notification"
              className="p-1 text-zinc-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Toast when WhatsApp button is clicked before admin adds a phone number */}
      {waNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(8.75rem+env(safe-area-inset-bottom))] right-3 z-50 max-w-[300px] rounded-2xl border border-[#25D366]/35 bg-[#0A0A0A] px-4 py-3 text-xs font-semibold text-white shadow-[0_18px_40px_-14px_rgba(0,0,0,0.45)] sm:right-4 lg:bottom-20 lg:right-5"
        >
          <div className="flex items-start gap-2.5">
            <span className="flex-1 leading-relaxed">
              WhatsApp number not added yet. Please enter your number in{' '}
              <span className="font-bold text-[#25D366]">Admin → WhatsApp</span>{' '}
              to connect this button.
            </span>
            <button
              type="button"
              onClick={() => setWaNotice(false)}
              aria-label="Close message"
              className="shrink-0 p-0.5 text-zinc-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Compact Circular WhatsApp Logo-Only Floating Button */}
      {showFloatingWa && (() => {
        const waClassName = `fixed right-3 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_8px_22px_-4px_rgba(37,211,102,0.65)] transition hover:scale-110 active:scale-95 sm:right-4 sm:h-13 sm:w-13 lg:bottom-5 ${
          view === 'product'
            ? 'bottom-[calc(8.75rem+env(safe-area-inset-bottom))]'
            : 'bottom-[calc(5rem+env(safe-area-inset-bottom))]'
        } ${
          settings.whatsapp.position === 'bottom-left'
            ? 'lg:left-5 lg:right-auto'
            : 'lg:right-5'
        }`;
        const waIcon = (
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="h-6 w-6 fill-current sm:h-7 sm:w-7"
          >
            <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.87 9.87 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91C21.96 6.45 17.5 2 12.04 2Zm5.82 14.01c-.25.7-1.45 1.34-2.01 1.42-.52.08-1.18.11-1.91-.12-.44-.14-1-.33-1.72-.64-3.03-1.31-5.01-4.36-5.16-4.56-.15-.2-1.23-1.64-1.23-3.13s.78-2.22 1.06-2.52c.28-.3.61-.38.81-.38.2 0 .4 0 .58.01.19.01.44-.07.69.53.25.6.85 2.08.93 2.23.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.32.39-.46.53-.15.15-.31.32-.13.62.18.3.78 1.29 1.68 2.09 1.15 1.03 2.13 1.35 2.43 1.5.3.15.48.13.66-.08.18-.2.76-.88.96-1.19.2-.3.4-.25.68-.15.28.1 1.76.83 2.06.98.3.15.5.23.58.35.08.13.08.73-.17 1.43Z" />
          </svg>
        );
        return waUrl ? (
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Chat on WhatsApp"
            title="WhatsApp"
            className={waClassName}
          >
            {waIcon}
          </a>
        ) : (
          <button
            type="button"
            onClick={handleWhatsAppUnconfigured}
            aria-label="WhatsApp Support"
            title="WhatsApp Support"
            className={waClassName}
          >
            {waIcon}
          </button>
        );
      })()}

      {/* Same-page Quick COD Checkout Popup */}
      <QuickCheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        items={cart}
        settings={settings}
        onUpdatePacks={updateCartPacks}
        onRemoveItem={removeCartItem}
        onClearCart={() => setCart([])}
        onOrderPlaced={(ord) => {
          setLastOrderBanner(ord);
          trackPixelPurchase({
            orderNumber: ord.orderNumber,
            valueAed: ord.totalFils / 100,
            itemCount: ord.items.reduce((sum, it) => sum + it.quantity, 0),
          });
        }}
      />

      {/* Floating Compare Tray */}
      <CompareTray
        products={compareProducts}
        onOpen={() => setCompareOpen(true)}
        onRemove={(id) => setCompareIds((prev) => prev.filter((x) => x !== id))}
        onClear={() => setCompareIds([])}
      />

      {/* Wishlist Drawer */}
      <WishlistDrawer
        open={wishlistOpen}
        onClose={() => setWishlistOpen(false)}
        products={wishlistProducts}
        onRemove={(id) => setWishlistIds((prev) => prev.filter((x) => x !== id))}
        onClear={() => setWishlistIds([])}
        onOpenProduct={(slug) => navigate('product', slug)}
        onAddToCart={(prod, openCheckout = false) =>
          addSelectionToCart({ product: prod, bundle: null, openCheckout })
        }
      />

      {/* Quick-View Popup */}
      <QuickViewModal
        product={quickViewProduct}
        settings={settings}
        isWishlisted={quickViewProduct ? wishlistIds.includes(quickViewProduct.id) : false}
        isCompared={quickViewProduct ? compareIds.includes(quickViewProduct.id) : false}
        onClose={() => setQuickViewProduct(null)}
        onToggleWishlist={toggleWishlist}
        onToggleCompare={toggleCompare}
        onOpenFullProduct={(slug) => navigate('product', slug)}
        onAddSelection={addSelectionToCart}
      />

      {/* Side-by-Side Compare Modal */}
      <CompareModal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        products={compareProducts}
        onRemove={(id) => setCompareIds((prev) => prev.filter((x) => x !== id))}
        onClear={() => setCompareIds([])}
        onOpenProduct={(slug) => navigate('product', slug)}
        onAddToCart={(prod, openCheckout) =>
          addSelectionToCart({ product: prod, bundle: null, openCheckout })
        }
      />

      {/* Order Tracking Modal */}
      <OrderTrackingModal open={trackingOpen} onClose={() => setTrackingOpen(false)} />

      {/* In-Page Footer Policy & Contact Modal */}
      <PolicyModal
        openKey={policyModalKey}
        settings={settings}
        policies={policyPages}
        onClose={() => setPolicyModalKey(null)}
      />

      {/* Bottom-left Sales Activity Popup (Admin-configurable, min 9s interval) */}
      <SalesPopup
        config={homepageContent.salesPopup}
        products={products}
        hidden={checkoutOpen || wishlistOpen || compareOpen || Boolean(quickViewProduct) || trackingOpen || Boolean(policyModalKey)}
        onOpenProduct={(slug) => navigate('product', slug)}
      />

      {/* Automatic Mobile & Tablet App Install Notification Suggestion */}
      <PWAInstallBanner
        hidden={checkoutOpen || wishlistOpen || compareOpen || Boolean(quickViewProduct) || trackingOpen || Boolean(policyModalKey)}
      />

      {/* Tracks installed app opens and exit pages for Admin -> App Installs */}
      <PwaRouteTracker
        currentPath={
          view === 'product' && activeSlug
            ? `/product/${activeSlug}`
            : view === 'products'
              ? '/products'
              : view === 'categories'
                ? '/categories'
                : '/'
        }
      />

        {/* Offline Status Pill */}
        <OfflineIndicator />
      </div>

      {/* Mobile & Tablet Bottom Dock Navigation — hoisted outside overflow-x-clip so it stays solid & visible on ALL pages */}
      <MobileBottomNav
        activeView={view}
        cartCount={cartCount}
        wishlistCount={wishlistIds.length}
        wishlistOpen={wishlistOpen}
        cartOpen={checkoutOpen}
        onHome={() => navigate('home')}
        onCollections={() => navigate('categories')}
        onShop={() => navigate('products', { category: 'all' })}
        onWishlist={() => setWishlistOpen(true)}
        onCart={() => setCheckoutOpen(true)}
      />
    </>
  );
}
