import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Heart,
  Minus,
  Plus,
  RotateCcw,
  Scale,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Truck,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  formatAED,
  formatAEDFull,
  type BundleOffer,
  type Product,
  type ProductVariant,
  type StoreSettings,
} from '../shared/types';
import {
  DEFAULT_BUNDLE_TIERS,
  getEffectiveProductBundles,
  normalizeCartBundle,
} from '../shared/bundles';
import { cleanProductExcerpt, decodeHtmlEntities } from '../lib/text';
import { FloatingProductCard } from './FloatingProductCard';
import { ProductReviews } from './ProductReviews';
import { DeliveryEtaStrip } from './UrgencyBar';

function PackStackGlyph({ count, active }: { count: number; active: boolean }) {
  const clamped = Math.min(4, Math.max(1, Math.round(count)));
  return (
    <span
      aria-hidden="true"
      className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors"
      style={{
        backgroundColor: active ? 'var(--accent-bright)' : 'var(--surface-soft)',
        color: active ? 'var(--accent-ink)' : 'var(--ink-secondary)',
      }}
    >
      {clamped === 1 ? (
        <span className="h-4 w-3.5 rounded-[3px] border-[1.75px] border-current" />
      ) : (
        <span className="relative h-5 w-5">
          {Array.from({ length: clamped }).map((_, idx) => {
            const spread = clamped === 2 ? 4 : clamped === 3 ? 3 : 2.2;
            const offset = idx * spread - ((clamped - 1) * spread) / 2;
            return (
              <span
                key={idx}
                className="absolute left-1/2 top-1/2 h-4 w-3 rounded-[2.5px] border-[1.5px] border-current"
                style={{
                  backgroundColor: active ? 'var(--accent-bright)' : 'var(--card-bg)',
                  transform: `translate(calc(-50% + ${offset}px), calc(-50% - ${offset * 0.45}px))`,
                  zIndex: idx + 1,
                }}
              />
            );
          })}
        </span>
      )}
    </span>
  );
}

interface ProductDetailViewProps {
  product: Product;
  relatedProducts: Product[];
  settings: StoreSettings;
  isWishlisted?: boolean;
  isCompared?: boolean;
  wishlistIds?: number[];
  compareIds?: number[];
  onToggleWishlist?: (productId: number) => void;
  onToggleCompare?: (productId: number) => void;
  onBack: () => void;
  onSelectProduct: (slug: string) => void;
  onAddAndCheckout: (payload: {
    product: Product;
    variant: ProductVariant | null;
    bundle: BundleOffer | null;
    openCheckout: boolean;
    packs?: number;
  }) => void;
}

export function ProductDetailView({
  product,
  relatedProducts,
  settings,
  isWishlisted = false,
  isCompared = false,
  wishlistIds = [],
  compareIds = [],
  onToggleWishlist,
  onToggleCompare,
  onBack,
  onSelectProduct,
  onAddAndCheckout,
}: ProductDetailViewProps) {
  const initialVariant = product.variants.find((v) => v.isActive) ?? null;
  const initialBundleInfo = getEffectiveProductBundles(
    product,
    initialVariant ? initialVariant.priceFils : product.effectivePriceFils,
  );
  const initialBundle = initialBundleInfo.isDefault
    ? initialBundleInfo.bundles[0] || null
    : initialBundleInfo.bundles.find((b) => b.isPopular) ||
      initialBundleInfo.bundles[0] ||
      null;

  const [selectedImage, setSelectedImage] = useState(0);
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
  const [qty, setQty] = useState(1);
  const [copiedShare, setCopiedShare] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const galleryRef = useRef<HTMLDivElement | null>(null);
  const [selectedBundleId, setSelectedBundleId] = useState<number | null>(
    initialBundle?.id ?? null,
  );
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(
    initialVariant?.id ?? null,
  );
  const [showStickyBar] = useState(true);

  useEffect(() => {
    setSelectedImage(0);
    setZoomActive(false);
    setZoomOrigin({ x: 50, y: 50 });
    setQty(1);
    const nextVariant = product.variants.find((v) => v.isActive) ?? null;
    const nextInfo = getEffectiveProductBundles(
      product,
      nextVariant ? nextVariant.priceFils : product.effectivePriceFils,
    );
    const nextDefault = nextInfo.isDefault
      ? nextInfo.bundles[0] || null
      : nextInfo.bundles.find((b) => b.isPopular) || nextInfo.bundles[0] || null;
    setSelectedBundleId(nextDefault?.id ?? null);
    setSelectedVariantId(nextVariant?.id ?? null);

    document.title = product.seoTitle || `${product.title} | ${settings.storeName}`;
    const desc = document.querySelector('meta[name="description"]');
    if (desc && product.seoDescription) {
      desc.setAttribute('content', product.seoDescription);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [product, settings.storeName]);

  useEffect(() => {
    setZoomActive(false);
    setZoomOrigin({ x: 50, y: 50 });
  }, [selectedImage]);

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) || null;
  const unitRegular = selectedVariant
    ? selectedVariant.priceFils
    : product.effectivePriceFils;

  const { bundles: activeBundles, isDefault: isDefaultBundles } =
    getEffectiveProductBundles(product, unitRegular);
  const selectedBundle =
    activeBundles.find((b) => b.id === selectedBundleId) ||
    activeBundles[0] ||
    null;
  const cartBundle = normalizeCartBundle(selectedBundle, unitRegular);

  const unitPriceTotal = selectedBundle
    ? selectedBundle.totalPriceFils
    : unitRegular;
  const unitItemQty = selectedBundle ? selectedBundle.quantity : 1;
  const selectedUnitPrice =
    unitItemQty > 0 ? Math.round(unitPriceTotal / unitItemQty) : unitRegular;
  const totalSelectedItems = unitItemQty * qty;
  const totalLinePrice = unitPriceTotal * qty;
  const regularTotalLine = unitRegular * totalSelectedItems;
  const currentSavings = selectedBundle
    ? Math.max(0, regularTotalLine - totalLinePrice)
    : 0;
  const selectedDiscountPct =
    regularTotalLine > 0 && currentSavings > 0
      ? Math.round((currentSavings / regularTotalLine) * 100)
      : 0;
  const maxDiscountPct = activeBundles.reduce((maxPct, b) => {
    const reg = unitRegular * b.quantity;
    if (reg <= 0 || b.totalPriceFils >= reg) return maxPct;
    return Math.max(maxPct, Math.round(((reg - b.totalPriceFils) / reg) * 100));
  }, 0);
  const nextUpgradeBundle =
    activeBundles.find((b) => b.quantity > unitItemQty && b.totalPriceFils < unitRegular * b.quantity) ||
    null;
  const nextUpgradeUnitSave = nextUpgradeBundle
    ? Math.max(
        0,
        selectedUnitPrice - Math.round(nextUpgradeBundle.totalPriceFils / nextUpgradeBundle.quantity),
      )
    : 0;
  const savingsMeterPct =
    maxDiscountPct > 0 ? Math.min(100, Math.round((selectedDiscountPct / maxDiscountPct) * 100)) : 0;

  const inStock = !product.trackInventory || product.stockQty >= totalSelectedItems;
  const maxPacks = product.trackInventory
    ? Math.max(1, Math.floor(product.stockQty / unitItemQty))
    : 20;
  const onSale =
    product.salePriceFils !== null &&
    product.salePriceFils < product.regularPriceFils;
  const salePct =
    onSale && product.regularPriceFils > 0
      ? Math.round(
          ((product.regularPriceFils - product.effectivePriceFils) /
            product.regularPriceFils) *
            100,
        )
      : 0;
  const bundlePriceActive = Boolean(
    selectedBundle && selectedBundle.quantity > 1 && selectedUnitPrice < unitRegular,
  );
  const heroCompareAtFils = bundlePriceActive
    ? onSale && product.regularPriceFils > unitRegular
      ? product.regularPriceFils
      : unitRegular
    : onSale
      ? product.regularPriceFils
      : 0;
  const heroSaveFils =
    heroCompareAtFils > selectedUnitPrice
      ? heroCompareAtFils - selectedUnitPrice
      : 0;
  const heroSavePct =
    heroCompareAtFils > 0 && heroSaveFils > 0
      ? Math.round((heroSaveFils / heroCompareAtFils) * 100)
      : 0;

  const primaryImg =
    product.images[selectedImage]?.url || product.images[0]?.url || '';

  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
  const encodedShareUrl = encodeURIComponent(shareUrl);
  const encodedTitle = encodeURIComponent(product.title);

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 pb-40 sm:px-6 sm:pb-36 lg:py-10 lg:pb-12">
      {/* Clean Back Navigation */}
      <button
        type="button"
        onClick={onBack}
        className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#F5B400]/20 bg-white px-4 py-2 text-xs font-bold text-[#0A0A0A] shadow-xs transition hover:border-[#F5B400] hover:bg-[#FAF9F6] sm:text-sm"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Store
      </button>

      {/* Main Spotlight 2-Column Layout matching reference design in Royal Purple */}
      <div className="grid grid-cols-1 gap-8 rounded-[28px] bg-white p-4 shadow-[0_18px_45px_-28px_rgba(0,0,0,0.28)] ring-1 ring-[#F5B400]/10 sm:p-7 lg:grid-cols-12 lg:items-start lg:gap-10 lg:p-9">
        {/* LEFT COLUMN: Large Square Gallery + Inner Arrows + Thumbnails */}
        <div className="lg:col-span-6">
          <div
            ref={galleryRef}
            onMouseEnter={(e) => {
              if (!primaryImg) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
              const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
              setZoomOrigin({ x, y });
              setZoomActive(true);
            }}
            onMouseMove={(e) => {
              if (!primaryImg) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
              const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
              setZoomOrigin({ x, y });
              if (!zoomActive) setZoomActive(true);
            }}
            onMouseLeave={() => {
              setZoomActive(false);
              setZoomOrigin({ x: 50, y: 50 });
            }}
            onTouchStart={(e) => {
              const t = e.touches[0];
              if (!t || !primaryImg) return;
              touchStartX.current = t.clientX;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = Math.min(100, Math.max(0, ((t.clientX - rect.left) / rect.width) * 100));
              const y = Math.min(100, Math.max(0, ((t.clientY - rect.top) / rect.height) * 100));
              setZoomOrigin({ x, y });
              setZoomActive(true);
            }}
            onTouchMove={(e) => {
              const t = e.touches[0];
              if (!t || !primaryImg) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = Math.min(100, Math.max(0, ((t.clientX - rect.left) / rect.width) * 100));
              const y = Math.min(100, Math.max(0, ((t.clientY - rect.top) / rect.height) * 100));
              setZoomOrigin({ x, y });
              if (!zoomActive) setZoomActive(true);
            }}
            onTouchEnd={() => {
              touchStartX.current = null;
              setZoomActive(false);
              setZoomOrigin({ x: 50, y: 50 });
            }}
            onTouchCancel={() => {
              touchStartX.current = null;
              setZoomActive(false);
              setZoomOrigin({ x: 50, y: 50 });
            }}
            className={`relative flex aspect-square touch-none items-center justify-center overflow-hidden rounded-[22px] bg-[#FAF9F6] ring-1 ring-[#F5B400]/10 ${
              primaryImg ? 'cursor-zoom-in' : ''
            }`}
          >
            {onSale && salePct > 0 && (
              <span className="pointer-events-none absolute left-4 top-4 z-20 rounded-full bg-[#FFC107] px-3 py-1 text-xs font-black text-[#0A0A0A] shadow-sm">
                -{salePct}%
              </span>
            )}

            {primaryImg && (
              <span className="pointer-events-none absolute bottom-3.5 left-3.5 z-20 inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A]/75 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                {zoomActive ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
                <span>{zoomActive ? 'Zooming' : 'Hover / touch to zoom'}</span>
              </span>
            )}

            {product.images.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous image"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedImage(
                      (prev) => (prev - 1 + product.images.length) % product.images.length,
                    );
                  }}
                  className="absolute left-3.5 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-xl bg-white text-[#0A0A0A] shadow-md transition hover:scale-105 hover:bg-[#FAF9F6]"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label="Next image"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedImage((prev) => (prev + 1) % product.images.length);
                  }}
                  className="absolute right-3.5 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-xl bg-[#FFC107] text-[#0A0A0A] shadow-md transition hover:scale-105 hover:brightness-105"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}

            {primaryImg ? (
              <img
                src={primaryImg}
                alt={product.images[selectedImage]?.altText || product.title}
                style={{
                  transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                  transform: zoomActive ? 'scale(2.35)' : 'scale(1)',
                }}
                className="h-full w-full select-none object-cover transition-transform duration-150 ease-out will-change-transform"
                draggable={false}
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-sm font-bold text-[#B88400]/60">
                <ShoppingBag className="h-10 w-10" />
                <span>No image</span>
              </div>
            )}
          </div>

          {/* 4+ Rounded Square Thumbnail Strip */}
          {product.images.length > 1 && (
            <div className="no-scrollbar mt-4 grid grid-cols-4 gap-3 sm:gap-3.5">
              {product.images.slice(0, 8).map((im, idx) => (
                <button
                  key={im.id ?? idx}
                  type="button"
                  onClick={() => setSelectedImage(idx)}
                  aria-label={`View image ${idx + 1}`}
                  className={`aspect-square overflow-hidden rounded-[14px] bg-[#FAF9F6] transition ${
                    selectedImage === idx
                      ? 'ring-2 ring-[#FFC107] ring-offset-2'
                      : 'opacity-75 ring-1 ring-[#F5B400]/12 hover:opacity-100'
                  }`}
                >
                  <img
                    src={im.url}
                    alt={im.altText}
                    className="h-full w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Clean Spotlight Info & Controls matching reference */}
        <div className="flex flex-col justify-center lg:col-span-6 lg:pt-4">
          {product.categoryName && (
            <div className="mb-2 text-xs font-semibold tracking-wide text-[#F5B400]">
              {product.categoryName}
            </div>
          )}

          {/* Title (No stock badge shown to customers) */}
          <h1
            className="font-editorial text-2xl font-extrabold leading-tight tracking-tight text-[#0A0A0A] sm:text-3xl lg:text-[2.2rem]"
            style={{ textWrap: 'balance' }}
          >
            {decodeHtmlEntities(product.title)}
          </h1>

          {/* Price: Updates live with active bundle tier */}
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-[var(--ink-line)] bg-[var(--surface-soft)] px-4 py-3">
            <div className="flex items-baseline gap-1.5">
              <span className="tabular-nums text-3xl font-extrabold text-[var(--ink)]">
                {formatAEDFull(selectedUnitPrice)}
              </span>
              {bundlePriceActive && (
                <span className="text-xs font-semibold text-[var(--ink-muted)]">/ item</span>
              )}
            </div>
            {heroCompareAtFils > selectedUnitPrice && (
              <>
                <span className="tabular-nums text-lg font-semibold text-[var(--ink-muted)] line-through decoration-[var(--sale)] decoration-2">
                  {formatAEDFull(heroCompareAtFils)}
                </span>
                <span
                  className="inline-flex items-center rounded-md px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-white"
                  style={{ backgroundColor: 'var(--sale)' }}
                >
                  Save {formatAEDFull(heroSaveFils)} ({heroSavePct}% off)
                </span>
              </>
            )}
          </div>

          {/* Concise Description */}
          <p className="mt-4 text-sm leading-relaxed text-[#3F3F46] sm:text-[15px]">
            {cleanProductExcerpt(product.shortDesc || product.description, 260)}
          </p>

          {/* Variants (if any) */}
          {product.variants.filter((v) => v.isActive).length > 1 && (
            <div className="mt-5">
              <div className="mb-2 text-xs font-bold text-[#0A0A0A]">Option</div>
              <div className="flex flex-wrap gap-2">
                {product.variants
                  .filter((v) => v.isActive)
                  .map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(v.id)}
                      className={`rounded-full px-4 py-2 text-xs font-bold transition sm:text-sm ${
                        selectedVariantId === v.id
                          ? 'bg-[#FFC107] text-[#0A0A0A] shadow-sm'
                          : 'border border-[#F5B400]/25 bg-white text-[#0A0A0A] hover:border-[#F5B400]'
                      }`}
                    >
                      {v.name} · {formatAED(v.priceFils)}
                    </button>
                  ))}
              </div>
            </div>
          )}

          {/* 4-Tier Bundle & Save Section (auto-generated on every product when no custom bundles exist) */}
          {activeBundles.length > 0 && (
            <section
              aria-label="Bundle offers"
              className="mt-6 rounded-2xl border border-[var(--ink-line)] bg-[var(--card-bg)] p-4 sm:p-5"
            >
              <div className="mb-3.5 flex items-baseline justify-between gap-3">
                <h2 className="text-sm font-extrabold tracking-tight text-[var(--ink)] sm:text-[15px]">
                  Bundle &amp; Save
                </h2>
                <span className="text-xs font-medium text-[var(--ink-muted)]">
                  {maxDiscountPct > 0 ? `Up to ${maxDiscountPct}% off per item` : 'Multi-pack pricing'}
                </span>
              </div>

              <div className="space-y-2.5" role="radiogroup" aria-label="Select bundle tier">
                {activeBundles.map((bundle, idx) => {
                  const selected = selectedBundle?.id === bundle.id;
                  const unitPrice = Math.round(bundle.totalPriceFils / bundle.quantity);
                  const regularForTier = unitRegular * bundle.quantity;
                  const savings = Math.max(0, regularForTier - bundle.totalPriceFils);
                  const tierPct =
                    regularForTier > 0 && savings > 0
                      ? Math.round((savings / regularForTier) * 100)
                      : 0;
                  const spec = isDefaultBundles ? DEFAULT_BUNDLE_TIERS[idx] : null;
                  const subtitle = spec
                    ? spec.subtitle
                    : bundle.quantity > 1
                      ? `${bundle.quantity} items included`
                      : 'Standard price';
                  const ribbonText =
                    bundle.badgeText || (bundle.isPopular ? 'Most Popular' : '');
                  const showRibbon = Boolean(
                    ribbonText && (bundle.isPopular || (isDefaultBundles && idx === activeBundles.length - 1)),
                  );

                  return (
                    <button
                      key={bundle.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        setSelectedBundleId(bundle.id);
                        setQty(1);
                      }}
                      className="group relative flex w-full items-center justify-between gap-2.5 rounded-xl border px-3 py-3 text-left transition-all duration-150 sm:gap-3.5 sm:px-4 sm:py-3.5"
                      style={{
                        backgroundColor: selected ? 'var(--accent-soft)' : 'var(--card-bg)',
                        borderColor: selected ? 'var(--accent-bright)' : 'var(--ink-line)',
                        boxShadow: selected
                          ? '0 0 0 1px var(--accent-bright)'
                          : 'none',
                      }}
                    >
                      {showRibbon && (
                        <span
                          className="pointer-events-none absolute -top-2.5 right-3 rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wide shadow-xs"
                          style={{
                            backgroundColor: bundle.isPopular
                              ? 'var(--accent-bright)'
                              : 'var(--header-solid)',
                            color: bundle.isPopular
                              ? 'var(--accent-ink)'
                              : '#ffffff',
                          }}
                        >
                          {ribbonText}
                        </span>
                      )}

                      <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                        <span
                          aria-hidden="true"
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors"
                          style={{
                            borderColor: selected
                              ? 'var(--accent-bright)'
                              : 'var(--ink-muted)',
                            backgroundColor: selected
                              ? 'var(--accent-bright)'
                              : 'transparent',
                            color: 'var(--accent-ink)',
                          }}
                        >
                          {selected && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>

                        <PackStackGlyph count={bundle.quantity} active={selected} />

                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[13px] font-bold text-[var(--ink)] sm:text-sm">
                            {bundle.label}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-[var(--ink-muted)] sm:text-xs">
                            <span className="truncate">{subtitle}</span>
                            {tierPct > 0 && (
                              <span
                                className="shrink-0 font-bold"
                                style={{ color: 'var(--cod)' }}
                              >
                                · Save {formatAED(savings)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 text-right tabular-nums">
                        <div className="text-[13px] font-extrabold text-[var(--ink)] sm:text-[15px]">
                          {formatAEDFull(unitPrice)}
                          <span className="ml-0.5 text-[10px] font-medium text-[var(--ink-muted)]">
                            /ea
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-end gap-1.5 text-[11px]">
                          {savings > 0 && (
                            <span className="text-[var(--ink-muted)] line-through">
                              {formatAED(regularForTier)}
                            </span>
                          )}
                          <span className="font-semibold text-[var(--ink-secondary)]">
                            {formatAED(bundle.totalPriceFils)}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Savings Progress Strip */}
              {maxDiscountPct > 0 && (
                <div className="mt-3.5 border-t border-[var(--ink-line)] pt-3">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-semibold text-[var(--ink-secondary)]">
                      {currentSavings > 0 ? (
                        <>
                          Saving{' '}
                          <span className="font-extrabold tabular-nums" style={{ color: 'var(--cod)' }}>
                            {formatAEDFull(currentSavings)} ({selectedDiscountPct}%)
                          </span>{' '}
                          on {totalSelectedItems} items
                        </>
                      ) : nextUpgradeBundle && nextUpgradeUnitSave > 0 ? (
                        <>
                          Add {nextUpgradeBundle.quantity - unitItemQty} more to save{' '}
                          <span className="font-bold text-[var(--ink)] tabular-nums">
                            {formatAEDFull(nextUpgradeUnitSave)}/ea
                          </span>
                        </>
                      ) : (
                        'Select a bundle to unlock instant unit savings'
                      )}
                    </span>
                    <span className="shrink-0 font-bold tabular-nums text-[var(--ink-muted)]">
                      {selectedDiscountPct}% / {maxDiscountPct}%
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-soft)]">
                    <div
                      className="h-full rounded-full transition-all duration-200 ease-out"
                      style={{
                        width: `${savingsMeterPct}%`,
                        backgroundColor:
                          savingsMeterPct >= 100 ? 'var(--cod)' : 'var(--accent-bright)',
                      }}
                    />
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Row: [ - | 1 | + ] Stepper + Pill Add To Cart + Circular Wishlist Heart */}
          <div className="mt-6 flex w-full min-w-0 items-center gap-2 sm:gap-3">
            <div className="inline-flex h-11 shrink-0 items-center overflow-hidden rounded-xl border border-[#0A0A0A]/20 bg-white sm:h-12">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                className="flex h-full w-8 items-center justify-center text-[#0A0A0A] transition hover:bg-[#FAF9F6] sm:w-10"
              >
                <Minus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
              <span className="flex h-full min-w-[30px] items-center justify-center border-x border-[#0A0A0A]/12 px-1.5 text-xs font-bold text-[#0A0A0A] tabular-nums sm:min-w-[38px] sm:px-2 sm:text-sm">
                {qty}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQty((prev) => Math.min(maxPacks, prev + 1))}
                className="flex h-full w-8 items-center justify-center text-[#0A0A0A] transition hover:bg-[#FAF9F6] sm:w-10"
              >
                <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={!inStock}
              onClick={() =>
                onAddAndCheckout({
                  product,
                  variant: selectedVariant,
                  bundle: cartBundle,
                  openCheckout: false,
                  packs: qty,
                })
              }
              className="purple-btn-primary inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-extrabold disabled:opacity-45 sm:h-12 sm:gap-2 sm:px-6 sm:text-[15px]"
            >
              <ShoppingBag className="h-4 w-4 shrink-0" />
              <span className="truncate">{inStock ? 'Add To Cart' : 'Out of Stock'}</span>
            </button>

            {onToggleWishlist && (
              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                title={isWishlisted ? 'Saved in Wishlist' : 'Save to Wishlist'}
                aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition sm:h-12 sm:w-12 ${
                  isWishlisted
                    ? 'border-[#DC2626] bg-[#DC2626]/10 text-[#DC2626]'
                    : 'border-[#0A0A0A]/20 bg-white text-[#0A0A0A] hover:border-[#F5B400] hover:text-[#B88400]'
                }`}
              >
                <Heart className={`h-4 w-4 sm:h-5 sm:w-5 ${isWishlisted ? 'fill-current' : ''}`} />
              </button>
            )}
          </div>

          {/* Full-width Deep Purple Cash on Delivery Button matching screenshot */}
          <button
            type="button"
            disabled={!inStock}
            onClick={() =>
              onAddAndCheckout({
                product,
                variant: selectedVariant,
                bundle: cartBundle,
                openCheckout: true,
                packs: qty,
              })
            }
            className="mt-4 flex h-13 w-full items-center justify-center gap-3 rounded-xl px-6 text-sm font-extrabold text-white shadow-[0_14px_26px_-14px_rgba(0,0,0,0.45)] transition hover:brightness-110 disabled:opacity-45 sm:text-[15px]"
            style={{ backgroundColor: 'var(--header-solid)' }}
          >
            <ShoppingCart className="h-5 w-5" style={{ color: 'var(--logo-icon)' }} />
            <span>
              Buy with Cash on Delivery — {formatAEDFull(totalLinePrice)}
            </span>
          </button>

          {currentSavings > 0 && (
            <p className="mt-2 text-xs font-bold text-[#059669]">
              You save {formatAEDFull(currentSavings)} automatically at checkout.
            </p>
          )}

          {/* Secondary Utility: Compare Button (No WhatsApp button) */}
          {onToggleCompare && (
            <div className="mt-3 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onToggleCompare(product.id)}
                title={isCompared ? 'Added to Compare' : 'Compare Product'}
                aria-label={isCompared ? 'Remove from compare' : 'Add to compare'}
                className={`inline-flex h-10 items-center justify-center gap-2 rounded-full border px-5 text-xs font-bold transition sm:text-sm ${
                  isCompared
                    ? 'border-[#F5B400] bg-[#FFC107] text-[#0A0A0A]'
                    : 'border-[#F5B400]/25 bg-white text-[#0A0A0A] hover:border-[#F5B400] hover:bg-[#FAF9F6]'
                }`}
              >
                <Scale className="h-4 w-4" />
                <span>{isCompared ? 'Added to Compare' : 'Compare This Product'}</span>
              </button>
            </div>
          )}

          {/* Divider + Share Row (No WhatsApp share link) */}
          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[#F5B400]/15 pt-5">
            <span className="text-sm font-bold text-[#0A0A0A]">Share :</span>
            <div className="flex items-center gap-2">
              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodedShareUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Share on Facebook"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFC107] text-xs font-black text-[#0A0A0A] transition hover:scale-110 hover:bg-[#FFC107] hover:text-[#0A0A0A]"
              >
                f
              </a>
              <a
                href={`https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedShareUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Share on X"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFC107] text-xs font-black text-[#0A0A0A] transition hover:scale-110 hover:bg-[#FFC107] hover:text-[#0A0A0A]"
              >
                𝕏
              </a>
              <a
                href={`https://pinterest.com/pin/create/button/?url=${encodedShareUrl}&description=${encodedTitle}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Share on Pinterest"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFC107] text-xs font-black text-[#0A0A0A] transition hover:scale-110 hover:bg-[#FFC107] hover:text-[#0A0A0A]"
              >
                P
              </a>
              <button
                type="button"
                onClick={handleCopyShareLink}
                aria-label="Copy product link"
                title={copiedShare ? 'Link copied' : 'Copy link'}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFF2C2] text-[#0A0A0A] transition hover:scale-110 hover:bg-[#FFC107] hover:text-[#0A0A0A]"
              >
                {copiedShare ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {/* Delivery ETA + Trust Strip */}
          <div className="mt-5">
            <DeliveryEtaStrip product={product} />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2.5 rounded-2xl bg-[#FAF9F6] p-4 ring-1 ring-[#F5B400]/10 sm:grid-cols-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#0A0A0A]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#059669]" />
              <span>Cash on Delivery</span>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold text-[#0A0A0A]">
              <Truck className="h-4 w-4 shrink-0 text-[#F5B400]" />
              <span>3–5 Days Delivery</span>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold text-[#0A0A0A]">
              <RotateCcw className="h-4 w-4 shrink-0 text-[#F5B400]" />
              <span>7-Day Easy Returns</span>
            </div>
          </div>
        </div>
      </div>

      {/* Full Description / Details Section */}
      {(product.description && product.shortDesc && product.description !== product.shortDesc) ||
      product.ingredients ||
      product.allergensHas ? (
        <div className="mt-8 rounded-[24px] bg-white p-6 shadow-xs ring-1 ring-[#F5B400]/10 sm:p-8">
          <h2 className="font-editorial text-xl font-bold text-[#0A0A0A] sm:text-2xl">
            Product Details
          </h2>
          {product.description && product.description !== product.shortDesc && (
            <p className="mt-3 max-w-[75ch] text-sm leading-relaxed text-[#3F3F46] sm:text-[15px]">
              {product.description}
            </p>
          )}
          {product.ingredients && (
            <p className="mt-3 max-w-[75ch] text-sm leading-relaxed text-[#3F3F46]">
              {product.ingredients}
            </p>
          )}
          {(product.allergensHas || product.allergensMay) && (
            <p className="mt-3 text-sm text-[#3F3F46]">
              {product.allergensHas && (
                <span>
                  <strong className="text-[#0A0A0A]">Contains:</strong> {product.allergensHas}.{' '}
                </span>
              )}
              {product.allergensMay && (
                <span>
                  <strong className="text-[#0A0A0A]">May contain:</strong> {product.allergensMay}.
                </span>
              )}
            </p>
          )}
        </div>
      ) : null}

      {/* Customer Reviews */}
      <ProductReviews product={product} />

      {/* You May Also Like — Compact Vertical Grid with Small Thumbnails & Quick Actions */}
      {relatedProducts.length > 0 && (
        <div className="mt-14 border-t border-[#F5B400]/12 pt-10 sm:mt-16 sm:pt-12">
          <div className="mb-7 flex flex-col items-center text-center sm:mb-9">
            <div className="relative inline-flex items-center px-5 py-2 sm:px-7 sm:py-2.5">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-0 top-0 w-14 border-b-2 border-l-2 border-[#FFC107] sm:w-24"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-1.5 right-0 top-0 border-r-2 border-[#FFC107]"
              />
              <span
                aria-hidden="true"
                className="mr-2.5 inline-block h-2 w-2 shrink-0 rounded-full bg-[#DC2626] sm:h-2.5 sm:w-2.5"
              />
              <h2 className="font-editorial text-2xl font-bold text-[#0A0A0A] sm:text-3xl">
                You May Also Like
              </h2>
            </div>
            <p className="mt-2 text-xs text-[#52525B] sm:text-sm">
              Handpicked essentials paired with this item — Cash on Delivery across UAE
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4 lg:gap-6">
            {relatedProducts.slice(0, 8).map((rp) => (
              <FloatingProductCard
                key={rp.id}
                product={rp}
                isWishlisted={wishlistIds.includes(rp.id)}
                isCompared={compareIds.includes(rp.id)}
                onOpenProduct={onSelectProduct}
                onAddToCart={(prod) =>
                  onAddAndCheckout({
                    product: prod,
                    variant: null,
                    bundle: null,
                    openCheckout: false,
                    packs: 1,
                  })
                }
                onToggleWishlist={onToggleWishlist}
                onToggleCompare={onToggleCompare}
              />
            ))}
          </div>
        </div>
      )}

      {/* Sticky Mobile Buy Bar (positioned cleanly above MobileBottomNav on mobile) */}
      {showStickyBar && (
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 border-t border-[#F5B400]/20 bg-white px-3 py-2 shadow-[0_-8px_22px_-12px_rgba(0,0,0,0.2)] sm:py-2.5 lg:hidden">
          <div className="mx-auto flex max-w-xl items-center gap-2.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#FAF9F6] ring-1 ring-[#F5B400]/12">
              {primaryImg ? (
                <img
                  src={primaryImg}
                  alt={product.title}
                  className="h-full w-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <ShoppingBag className="h-5 w-5 text-[#F5B400]/50" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[11px] font-bold text-[#0A0A0A]">
                {product.title}
              </div>
              <div className="tabular-nums text-sm font-extrabold text-[#F5B400]">
                {formatAEDFull(totalLinePrice)}
              </div>
            </div>
            <button
              type="button"
              disabled={!inStock}
              onClick={() =>
                onAddAndCheckout({
                  product,
                  variant: selectedVariant,
                  bundle: cartBundle,
                  openCheckout: false,
                  packs: qty,
                })
              }
              aria-label="Add to cart"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#F5B400]/30 bg-white text-[#F5B400] disabled:opacity-45"
            >
              <ShoppingBag className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={!inStock}
              onClick={() =>
                onAddAndCheckout({
                  product,
                  variant: selectedVariant,
                  bundle: cartBundle,
                  openCheckout: true,
                  packs: qty,
                })
              }
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-bold text-white disabled:opacity-45"
              style={{ backgroundColor: 'var(--header-solid)' }}
            >
              <ShoppingCart className="h-3.5 w-3.5" style={{ color: 'var(--logo-icon)' }} />
              Buy COD
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
