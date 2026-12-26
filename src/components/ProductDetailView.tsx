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
import { cleanProductExcerpt, decodeHtmlEntities } from '../lib/text';
import { FloatingProductCard } from './FloatingProductCard';
import { ProductReviews } from './ProductReviews';
import { DeliveryEtaStrip } from './UrgencyBar';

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
  const activeBundles = product.bundles.filter((b) => b.isActive);
  const defaultBundle =
    activeBundles.find((b) => b.isPopular) || activeBundles[0] || null;

  const [selectedImage, setSelectedImage] = useState(0);
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
  const [qty, setQty] = useState(1);
  const [copiedShare, setCopiedShare] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const galleryRef = useRef<HTMLDivElement | null>(null);
  const [selectedBundleId, setSelectedBundleId] = useState<number | null>(
    defaultBundle?.id ?? null,
  );
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(
    product.variants.find((v) => v.isActive)?.id ?? null,
  );
  const [showStickyBar, setShowStickyBar] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setShowStickyBar(window.scrollY > 360);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setSelectedImage(0);
    setZoomActive(false);
    setZoomOrigin({ x: 50, y: 50 });
    setQty(1);
    const nextDefault =
      product.bundles.find((b) => b.isActive && b.isPopular) ||
      product.bundles.find((b) => b.isActive) ||
      null;
    setSelectedBundleId(nextDefault?.id ?? null);
    setSelectedVariantId(product.variants.find((v) => v.isActive)?.id ?? null);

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

  const selectedBundle =
    activeBundles.find((b) => b.id === selectedBundleId) || null;
  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) || null;

  const unitRegular = selectedVariant
    ? selectedVariant.priceFils
    : product.effectivePriceFils;
  const unitPriceTotal = selectedBundle
    ? selectedBundle.totalPriceFils
    : unitRegular;
  const unitItemQty = selectedBundle ? selectedBundle.quantity : 1;
  const totalSelectedItems = unitItemQty * qty;
  const totalLinePrice = unitPriceTotal * qty;
  const currentSavings = selectedBundle
    ? Math.max(0, unitRegular * totalSelectedItems - totalLinePrice)
    : 0;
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
    <div className="mx-auto max-w-[1200px] px-4 py-6 pb-28 sm:px-6 lg:py-10 lg:pb-12">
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

          {/* Price: Bold Gold Current + Red Highlighted Compare-At Price & Savings */}
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-black/8 bg-[#FAF9F6] px-4 py-3">
            <span className="tabular-nums text-3xl font-extrabold text-[#B88400]">
              {formatAEDFull(unitRegular)}
            </span>
            {onSale && (
              <>
                <span className="tabular-nums text-xl font-semibold text-[#71717A] line-through decoration-[#DC2626] decoration-2">
                  {formatAEDFull(product.regularPriceFils)}
                </span>
                <span className="inline-flex items-center rounded-full bg-[#DC2626] px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-white shadow-xs">
                  Save {formatAEDFull(product.regularPriceFils - product.effectivePriceFils)}
                  {salePct > 0 ? ` (-${salePct}%)` : ''}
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

          {/* Bundle Offers (if any) */}
          {activeBundles.length > 0 && (
            <div className="mt-6">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-bold text-[#0A0A0A]">Choose Bundle &amp; Save</span>
                <span className="text-xs font-semibold text-[#F5B400]">Bigger savings per pack</span>
              </div>
              <div className="space-y-2.5">
                {activeBundles.map((bundle) => {
                  const selected = selectedBundleId === bundle.id;
                  const unitPrice = Math.round(bundle.totalPriceFils / bundle.quantity);
                  const savings = Math.max(
                    0,
                    unitRegular * bundle.quantity - bundle.totalPriceFils,
                  );
                  return (
                    <button
                      key={bundle.id}
                      type="button"
                      onClick={() => setSelectedBundleId(bundle.id)}
                      aria-pressed={selected}
                      className={`relative flex w-full items-center justify-between gap-4 rounded-2xl border-2 p-3.5 text-left transition ${
                        selected
                          ? 'border-[#F5B400] bg-[#FAF9F6]'
                          : 'border-[#F5B400]/15 bg-white hover:border-[#F5B400]/45'
                      }`}
                    >
                      {bundle.isPopular && (
                        <span className="absolute -top-2.5 right-4 rounded-full bg-[#FFC107] px-2.5 py-0.5 text-[10px] font-black text-[#0A0A0A]">
                          {bundle.badgeText || 'Most Popular'}
                        </span>
                      )}
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                            selected
                              ? 'border-[#F5B400] bg-[#FFC107] text-[#0A0A0A]'
                              : 'border-[#F5B400]/30'
                          }`}
                        >
                          {selected && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <div>
                          <div className="text-sm font-bold text-[#0A0A0A]">{bundle.label}</div>
                          <div className="text-xs text-[#52525B]">
                            {formatAEDFull(unitPrice)} each
                            {savings > 0 && (
                              <span className="ml-2 font-bold text-[#059669]">
                                Save {formatAEDFull(savings)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="shrink-0 text-right tabular-nums">
                        <div className="text-base font-extrabold text-[#0A0A0A]">
                          {formatAEDFull(bundle.totalPriceFils)}
                        </div>
                        {savings > 0 && (
                          <div className="text-[11px] text-[#71717A] line-through">
                            {formatAEDFull(unitRegular * bundle.quantity)}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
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
                  bundle: selectedBundle,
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
                bundle: selectedBundle,
                openCheckout: true,
                packs: qty,
              })
            }
            className="mt-4 flex h-13 w-full items-center justify-center gap-3 rounded-xl bg-[#0A0A0A] px-6 text-sm font-extrabold text-white shadow-[0_14px_26px_-14px_rgba(0,0,0,0.6)] transition hover:bg-[#0A0A0A] disabled:opacity-45 sm:text-[15px]"
          >
            <ShoppingCart className="h-5 w-5 text-[#FFC107]" />
            <span>Buy with Cash on Delivery — {formatAEDFull(totalLinePrice)}</span>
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

      {/* Sticky Mobile Buy Bar (Royal Purple) */}
      {showStickyBar && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#F5B400]/15 bg-white/95 px-3 py-2.5 shadow-[0_-10px_28px_-12px_rgba(0,0,0,0.28)] backdrop-blur-md lg:hidden">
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
                  bundle: selectedBundle,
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
                  bundle: selectedBundle,
                  openCheckout: true,
                  packs: qty,
                })
              }
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#0A0A0A] px-4 text-xs font-bold text-white disabled:opacity-45"
            >
              <ShoppingCart className="h-3.5 w-3.5 text-[#FFC107]" />
              Buy COD
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
