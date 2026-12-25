import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  MessageCircle,
  PackageCheck,
  Scale,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { buildWhatsAppUrl } from '../lib/api';
import {
  formatAED,
  formatAEDFull,
  type BundleOffer,
  type Product,
  type ProductVariant,
  type StoreSettings,
} from '../shared/types';
import { ProductReviews } from './ProductReviews';
import { DeliveryEtaStrip, getLowStockLabel } from './UrgencyBar';

interface ProductDetailViewProps {
  product: Product;
  relatedProducts: Product[];
  settings: StoreSettings;
  isWishlisted?: boolean;
  isCompared?: boolean;
  onToggleWishlist?: (productId: number) => void;
  onToggleCompare?: (productId: number) => void;
  onBack: () => void;
  onSelectProduct: (slug: string) => void;
  onAddAndCheckout: (payload: {
    product: Product;
    variant: ProductVariant | null;
    bundle: BundleOffer | null;
    openCheckout: boolean;
  }) => void;
}

export function ProductDetailView({
  product,
  relatedProducts,
  settings,
  isWishlisted = false,
  isCompared = false,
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
      setShowStickyBar(window.scrollY > 320);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setSelectedImage(0);
    setZoomActive(false);
    setZoomOrigin({ x: 50, y: 50 });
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
  const currentTotal = selectedBundle
    ? selectedBundle.totalPriceFils
    : unitRegular;
  const currentQty = selectedBundle ? selectedBundle.quantity : 1;
  const currentSavings = selectedBundle
    ? Math.max(0, unitRegular * currentQty - currentTotal)
    : 0;
  const inStock = !product.trackInventory || product.stockQty >= currentQty;
  const onSale =
    product.salePriceFils !== null &&
    product.salePriceFils < product.regularPriceFils;

  const primaryImg =
    product.images[selectedImage]?.url || product.images[0]?.url || '';
  const lowStock = getLowStockLabel(product);

  const waMessage = [
    `Hello ${settings.storeName}, I want to order:`,
    `• Product: ${product.title}`,
    selectedVariant ? `• Option: ${selectedVariant.name}` : null,
    selectedBundle ? `• Bundle: ${selectedBundle.label}` : null,
    `• Price: ${formatAEDFull(currentTotal)} (Cash on Delivery)`,
    `• Link: ${window.location.href}`,
  ]
    .filter(Boolean)
    .join('\n');
  const waOrderHref =
    buildWhatsAppUrl(settings.whatsapp.phone, waMessage) ||
    `https://wa.me/?text=${encodeURIComponent(waMessage)}`;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-28 sm:px-6 lg:py-10 lg:pb-10">
      <button
        type="button"
        onClick={onBack}
        className="btn-3d-soft mb-6 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold sm:text-sm"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Store
      </button>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Large Multi-Image 3D Gallery (supports up to 10 images with swipe & arrows) */}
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
            className={`panel-3d stage-3d-pedestal relative flex aspect-square touch-none items-center justify-center overflow-hidden rounded-3xl p-6 sm:p-10 ${
              primaryImg ? 'cursor-zoom-in' : ''
            }`}
          >
            {onSale && (
              <span className="pointer-events-none absolute left-3 top-3 z-20 rounded-md bg-[#E11D48] px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-white shadow-sm sm:left-4 sm:top-4">
                {product.regularPriceFils > 0
                  ? `-${Math.round(((product.regularPriceFils - product.effectivePriceFils) / product.regularPriceFils) * 100)}% OFF`
                  : 'Sale'}
              </span>
            )}
            {primaryImg && (
              <span className="pointer-events-none absolute bottom-3.5 left-3.5 z-20 inline-flex items-center gap-1.5 rounded-lg bg-[#0B132B]/75 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-sm transition">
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
                    setSelectedImage((prev) => (prev - 1 + product.images.length) % product.images.length);
                  }}
                  className="btn-3d-soft absolute left-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full"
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
                  className="btn-3d-soft absolute right-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
                <span className="pointer-events-none absolute bottom-3.5 right-3.5 z-20 rounded-lg bg-[#0B132B]/80 px-2.5 py-1 text-[11px] font-bold text-white tabular-nums backdrop-blur-sm">
                  {selectedImage + 1} / {product.images.length}
                </span>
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
                className="h-full w-full select-none object-contain transition-transform duration-150 ease-out will-change-transform"
                draggable={false}
                referrerPolicy="no-referrer"
              />
            ) : product.foilIndex !== null ? (
              <span className={`foil-pack foil-f${product.foilIndex} h-[82%]`} />
            ) : (
              <div className="text-sm font-bold text-[#94A3B8]">No image</div>
            )}
          </div>

          {product.images.length > 1 && (
            <div className="no-scrollbar mt-3.5 flex gap-2.5 overflow-x-auto pb-1">
              {product.images.map((im, idx) => (
                <button
                  key={im.id ?? idx}
                  type="button"
                  onClick={() => setSelectedImage(idx)}
                  aria-label={`View image ${idx + 1}`}
                  className={`panel-3d h-16 w-16 shrink-0 overflow-hidden rounded-2xl p-1.5 transition sm:h-20 sm:w-20 ${
                    selectedImage === idx
                      ? 'border-[#1D4ED8] ring-2 ring-[#1D4ED8]/30'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  <img
                    src={im.url}
                    alt={im.altText}
                    className="h-full w-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Elevated Purchase Module */}
        <div className="panel-3d rounded-3xl p-5 sm:p-7 lg:col-span-6">
          <div className="text-xs font-bold uppercase tracking-widest text-[#1D4ED8]">
            {product.categoryName || settings.storeName}
            {product.proteinLabel ? ` · ${product.proteinLabel}` : ''}
          </div>
          <h1
            className="mt-2 font-display text-2xl font-extrabold leading-[1.12] text-[#0F172A] sm:text-3xl lg:text-[2.25rem]"
            style={{ textWrap: 'balance' }}
          >
            {product.title}
          </h1>

          {/* Price (Sale + Crossed-out Original + Save Amount) */}
          <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
            <span className={`tabular-nums text-3xl font-extrabold ${onSale ? 'text-[#E11D48]' : 'text-[#0F172A]'}`}>
              {formatAEDFull(unitRegular)}
            </span>
            {onSale && (
              <>
                <span className="tabular-nums text-lg font-medium text-[#94A3B8] line-through">
                  {formatAEDFull(product.regularPriceFils)}
                </span>
                <span className="rounded-md bg-rose-50 px-2.5 py-0.5 text-xs font-extrabold text-[#E11D48]">
                  Save {formatAEDFull(product.regularPriceFils - product.effectivePriceFils)}
                  {product.regularPriceFils > 0
                    ? ` (-${Math.round(((product.regularPriceFils - product.effectivePriceFils) / product.regularPriceFils) * 100)}%)`
                    : ''}
                </span>
              </>
            )}
            <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-bold text-[#059669]">
              {inStock
                ? product.trackInventory
                  ? `In stock (${product.stockQty})`
                  : 'In stock'
                : 'Out of stock'}
            </span>
            {lowStock && (
              <span className="rounded-md bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-800">
                {lowStock}
              </span>
            )}
          </div>

          <DeliveryEtaStrip product={product} />

          <p className="mt-4 text-sm leading-relaxed text-[#475569] sm:text-base">
            {product.description || product.shortDesc}
          </p>

          {/* Variants */}
          {product.variants.filter((v) => v.isActive).length > 1 && (
            <div className="mt-5">
              <div className="mb-2 text-xs font-bold uppercase tracking-wider text-[#64748B]">
                Option
              </div>
              <div className="flex flex-wrap gap-2">
                {product.variants
                  .filter((v) => v.isActive)
                  .map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(v.id)}
                      className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
                        selectedVariantId === v.id
                          ? 'btn-3d'
                          : 'btn-3d-soft'
                      }`}
                    >
                      {v.name} · {formatAED(v.priceFils)}
                    </button>
                  ))}
              </div>
            </div>
          )}

          {/* Quantity Bundle Offers */}
          {activeBundles.length > 0 && (
            <div className="mt-6">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                  Choose Your Bundle &amp; Save
                </span>
                <span className="text-xs font-semibold text-[#1D4ED8]">
                  More packs = bigger savings
                </span>
              </div>

              <div className="space-y-3">
                {activeBundles.map((bundle) => {
                  const selected = selectedBundleId === bundle.id;
                  const unitPrice = Math.round(bundle.totalPriceFils / bundle.quantity);
                  const savings = Math.max(0, unitRegular * bundle.quantity - bundle.totalPriceFils);
                  return (
                    <button
                      key={bundle.id}
                      type="button"
                      onClick={() => setSelectedBundleId(bundle.id)}
                      aria-pressed={selected}
                      className={`relative flex w-full items-center justify-between gap-4 rounded-2xl border-2 p-4 text-left transition ${
                        selected
                          ? bundle.isPopular
                            ? 'border-[#1D4ED8] bg-blue-50/70 shadow-sm'
                            : 'border-[#0F172A] bg-slate-50 shadow-sm'
                          : bundle.isPopular
                            ? 'border-blue-200 bg-white hover:border-[#1D4ED8]'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      {bundle.isPopular && (
                        <span className="absolute -top-2.5 right-4 rounded-md bg-[#1D4ED8] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm">
                          {bundle.badgeText || 'Most Popular'}
                        </span>
                      )}

                      <div className="flex items-center gap-3.5">
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                            selected
                              ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                              : 'border-slate-300'
                          }`}
                        >
                          {selected && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#0F172A]">
                            <span>{bundle.label}</span>
                            {!bundle.isPopular && bundle.badgeText && (
                              <span className="text-xs font-bold text-[#059669]">
                                · {bundle.badgeText}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-xs font-medium text-[#64748B]">
                            {formatAEDFull(unitPrice)} each
                            {savings > 0 && (
                              <span className="ml-2 font-bold text-[#059669]">
                                Save {formatAEDFull(savings)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <div className="tabular-nums text-lg font-extrabold text-[#0F172A]">
                          {formatAEDFull(bundle.totalPriceFils)}
                        </div>
                        {savings > 0 && (
                          <div className="tabular-nums text-xs font-medium text-[#94A3B8] line-through">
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

          {/* Tactile 3D Action Buttons */}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              disabled={!inStock}
              onClick={() =>
                onAddAndCheckout({
                  product,
                  variant: selectedVariant,
                  bundle: selectedBundle,
                  openCheckout: true,
                })
              }
              className="btn-3d flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl px-6 text-base font-bold disabled:opacity-45"
            >
              <Zap className="h-5 w-5" />
              <span>Buy Now — {formatAEDFull(currentTotal)}</span>
            </button>
            <button
              type="button"
              disabled={!inStock}
              onClick={() =>
                onAddAndCheckout({
                  product,
                  variant: selectedVariant,
                  bundle: selectedBundle,
                  openCheckout: false,
                })
              }
              className="btn-3d-soft flex h-14 items-center justify-center gap-2 rounded-2xl px-6 text-sm font-bold disabled:opacity-45"
            >
              <ShoppingBag className="h-4 w-4 text-[#1D4ED8]" />
              Add to Cart
            </button>
          </div>

          {/* 1-Tap WhatsApp Order + Wishlist + Compare */}
          <div className="mt-3 flex items-center gap-2.5">
            <a
              href={waOrderHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-4 text-sm font-bold text-white shadow-md transition hover:bg-[#1fb959]"
            >
              <MessageCircle className="h-5 w-5" />
              <span>Order on WhatsApp</span>
            </a>
            {onToggleWishlist && (
              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                title={isWishlisted ? 'Saved in Wishlist' : 'Save to Wishlist'}
                aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                className={`btn-3d-soft flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                  isWishlisted ? 'ring-2 ring-rose-300' : ''
                }`}
              >
                <Heart className={`h-5 w-5 ${isWishlisted ? 'fill-rose-500 text-rose-500' : ''}`} />
              </button>
            )}
            {onToggleCompare && (
              <button
                type="button"
                onClick={() => onToggleCompare(product.id)}
                title={isCompared ? 'Added to Compare' : 'Compare Product'}
                aria-label={isCompared ? 'Remove from compare' : 'Add to compare'}
                className={`btn-3d-soft flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                  isCompared ? 'ring-2 ring-[#1D4ED8]' : ''
                }`}
              >
                <Scale className={`h-5 w-5 ${isCompared ? 'text-[#1D4ED8]' : ''}`} />
              </button>
            )}
          </div>

          {currentSavings > 0 && (
            <p className="mt-2.5 text-center text-xs font-bold text-[#059669] sm:text-left">
              You save {formatAEDFull(currentSavings)} on this bundle · Validated automatically at checkout.
            </p>
          )}

          {/* UAE Trust Indicators */}
          <div className="mt-6 grid grid-cols-1 gap-2.5 rounded-2xl border border-slate-200/80 bg-[#F4F6FA] p-4 sm:grid-cols-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#0F172A]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#059669]" />
              <span>{settings.codBadgeText}</span>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold text-[#0F172A]">
              <Truck className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
              <span>
                {settings.shippingFeeFils === 0
                  ? settings.freeDeliveryLabel
                  : `Shipping ${formatAED(settings.shippingFeeFils)}`}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold text-[#0F172A]">
              <PackageCheck className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
              <span>All 7 Emirates</span>
            </div>
          </div>

          {/* Product Specifications & Notes */}
          {(product.ingredients || product.allergensHas) && (
            <div className="mt-6 space-y-3 border-t border-slate-200/80 pt-5 text-sm">
              {product.ingredients && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                    Product Details
                  </h3>
                  <p className="mt-1 leading-relaxed text-[#334155]">{product.ingredients}</p>
                </div>
              )}
              {(product.allergensHas || product.allergensMay) && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                    Allergens
                  </h3>
                  <p className="mt-1 text-[#334155]">
                    {product.allergensHas && (
                      <span>
                        <strong>Contains:</strong> {product.allergensHas}.{' '}
                      </span>
                    )}
                    {product.allergensMay && (
                      <span>
                        <strong>May contain:</strong> {product.allergensMay}.
                      </span>
                    )}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Customer Reviews */}
      <ProductReviews product={product} />

      {/* Related products — Unique edge-to-edge showcase */}
      {relatedProducts.length > 0 && (
        <div className="mt-12 border-t border-slate-200/80 pt-8 sm:mt-14 sm:pt-10">
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#1D4ED8]">
                Handpicked Pairings
              </div>
              <h2 className="mt-0.5 font-display text-2xl font-extrabold text-[#0F172A] sm:text-3xl">
                You May Also Like
              </h2>
            </div>
            <span className="text-xs font-semibold text-[#64748B]">
              {Math.min(4, relatedProducts.length)} {Math.min(4, relatedProducts.length) === 1 ? 'pick' : 'picks'}
            </span>
          </div>

          {relatedProducts.length === 1 ? (() => {
            const rp = relatedProducts[0];
            const rpOnSale = rp.salePriceFils !== null && rp.salePriceFils < rp.regularPriceFils;
            const rpSaveFils = rpOnSale ? rp.regularPriceFils - rp.effectivePriceFils : 0;
            const rpSavePct = rpOnSale && rp.regularPriceFils > 0 ? Math.round((rpSaveFils / rp.regularPriceFils) * 100) : 0;
            const rpInStock = !rp.trackInventory || rp.stockQty > 0;
            const rpImg = rp.images[0]?.url;

            return (
              <div className="card-3d group mt-5 overflow-hidden rounded-xl sm:grid sm:grid-cols-12 sm:items-stretch">
                {/* Full-bleed edge-to-edge image */}
                <button
                  type="button"
                  onClick={() => onSelectProduct(rp.slug)}
                  className="relative block aspect-[16/10] w-full overflow-hidden bg-slate-900 text-left sm:col-span-5 sm:aspect-auto sm:min-h-[240px]"
                >
                  {rpImg ? (
                    <img
                      src={rpImg}
                      alt={rp.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                      referrerPolicy="no-referrer"
                    />
                  ) : rp.foilIndex !== null ? (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950 p-6">
                      <span className={`foil-pack foil-f${rp.foilIndex} h-44`} />
                    </div>
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-slate-800">
                      <ShoppingBag className="h-12 w-12 text-slate-500" />
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
                  <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                    {rpOnSale && rpSavePct > 0 && (
                      <span className="rounded-md bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white shadow">
                        -{rpSavePct}% OFF
                      </span>
                    )}
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow ${
                        rpInStock ? 'bg-emerald-600/90' : 'bg-slate-700/90'
                      }`}
                    >
                      {rpInStock ? 'In Stock' : 'Sold Out'}
                    </span>
                  </div>
                </button>

                {/* Crisp info & actions side */}
                <div className="flex flex-col justify-between gap-4 p-5 sm:col-span-7 sm:p-6">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                      <span>{rp.categoryName || 'Featured Pick'}</span>
                      <span className="text-[#64748B]">• Free COD</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectProduct(rp.slug)}
                      className="mt-1.5 block text-left font-display text-xl font-extrabold leading-snug text-[#0F172A] transition group-hover:text-[#1D4ED8] sm:text-2xl"
                    >
                      {rp.title}
                    </button>
                    {rp.shortDesc && (
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#475569] sm:text-sm">
                        {rp.shortDesc}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-baseline gap-2.5">
                      <span className="tabular-nums text-xl font-extrabold text-[#1D4ED8] sm:text-2xl">
                        {formatAED(rp.effectivePriceFils)}
                      </span>
                      {rpOnSale && (
                        <>
                          <span className="tabular-nums text-sm font-semibold text-[#64748B] line-through">
                            {formatAED(rp.regularPriceFils)}
                          </span>
                          <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                            Save {formatAED(rpSaveFils)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={!rpInStock}
                      onClick={() =>
                        onAddAndCheckout({
                          product: rp,
                          variant: null,
                          bundle: null,
                          openCheckout: false,
                        })
                      }
                      className="btn-3d inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl px-5 text-xs font-bold disabled:opacity-45 sm:flex-none sm:text-sm"
                    >
                      <ShoppingBag className="h-4 w-4" />
                      {rpInStock ? 'Add to Cart' : 'Out of Stock'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectProduct(rp.slug)}
                      className="btn-3d-soft inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold sm:text-sm"
                    >
                      View Details
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })() : (
            <div className="mt-5 grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4">
              {relatedProducts.slice(0, 4).map((rp) => {
                const rpOnSale = rp.salePriceFils !== null && rp.salePriceFils < rp.regularPriceFils;
                const rpSaveFils = rpOnSale ? rp.regularPriceFils - rp.effectivePriceFils : 0;
                const rpSavePct = rpOnSale && rp.regularPriceFils > 0 ? Math.round((rpSaveFils / rp.regularPriceFils) * 100) : 0;
                const rpInStock = !rp.trackInventory || rp.stockQty > 0;
                const rpImg = rp.images[0]?.url;

                return (
                  <article
                    key={rp.id}
                    className="card-3d group flex flex-col overflow-hidden rounded-xl"
                  >
                    {/* Edge-to-edge full-bleed photo (no wasted glass padding) */}
                    <button
                      type="button"
                      onClick={() => onSelectProduct(rp.slug)}
                      className="relative block aspect-[4/3] w-full overflow-hidden bg-slate-900 text-left"
                    >
                      {rpImg ? (
                        <img
                          src={rpImg}
                          alt={rp.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                          referrerPolicy="no-referrer"
                        />
                      ) : rp.foilIndex !== null ? (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950 p-4">
                          <span className={`foil-pack foil-f${rp.foilIndex} h-[88%]`} />
                        </div>
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-slate-800">
                          <ShoppingBag className="h-8 w-8 text-slate-500" />
                        </div>
                      )}
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />

                      {/* Corner badges */}
                      <div className="absolute left-2 top-2 flex flex-wrap gap-1">
                        {rpOnSale && rpSavePct > 0 && (
                          <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white shadow">
                            -{rpSavePct}%
                          </span>
                        )}
                      </div>
                      <span
                        className={`absolute bottom-2 left-2 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white backdrop-blur-xs ${
                          rpInStock ? 'bg-emerald-600/85' : 'bg-slate-800/85'
                        }`}
                      >
                        {rpInStock ? 'COD Ready' : 'Sold Out'}
                      </span>
                    </button>

                    {/* Rich details + quick Add to Cart */}
                    <div className="flex flex-1 flex-col p-3 sm:p-3.5">
                      <div className="truncate text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                        {rp.categoryName || 'Featured'}
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectProduct(rp.slug)}
                        className="mt-0.5 line-clamp-2 min-h-[2.2rem] text-left text-xs font-bold leading-snug text-[#0F172A] transition group-hover:text-[#1D4ED8] sm:text-sm"
                      >
                        {rp.title}
                      </button>

                      <div className="mt-2 flex flex-wrap items-baseline gap-1.5">
                        <span className="tabular-nums text-sm font-extrabold text-[#1D4ED8] sm:text-base">
                          {formatAED(rp.effectivePriceFils)}
                        </span>
                        {rpOnSale && (
                          <span className="tabular-nums text-[11px] font-medium text-[#64748B] line-through">
                            {formatAED(rp.regularPriceFils)}
                          </span>
                        )}
                      </div>

                      {rpOnSale && rpSaveFils > 0 && (
                        <div className="mt-0.5 text-[10px] font-bold text-rose-600">
                          Save {formatAED(rpSaveFils)}
                        </div>
                      )}

                      <div className="mt-auto flex items-center gap-1.5 pt-3">
                        <button
                          type="button"
                          disabled={!rpInStock}
                          onClick={() =>
                            onAddAndCheckout({
                              product: rp,
                              variant: null,
                              bundle: null,
                              openCheckout: false,
                            })
                          }
                          className="btn-3d inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg px-2 text-[11px] font-bold disabled:opacity-45 sm:h-9 sm:text-xs"
                        >
                          <ShoppingBag className="h-3.5 w-3.5" />
                          <span>{rpInStock ? 'Add' : 'Out'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectProduct(rp.slug)}
                          aria-label={`View ${rp.title}`}
                          className="btn-3d-soft inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:h-9 sm:w-9"
                        >
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Sticky Mobile Buy Bar */}
      {showStickyBar && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/95 px-3 py-2.5 shadow-[0_-10px_28px_-12px_rgba(15,23,42,0.28)] backdrop-blur-md lg:hidden">
          <div className="mx-auto flex max-w-xl items-center gap-2.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-1">
              {primaryImg ? (
                <img
                  src={primaryImg}
                  alt={product.title}
                  className="h-full w-full object-contain"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <ShoppingBag className="h-5 w-5 text-slate-300" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[11px] font-bold text-[#0F172A]">{product.title}</div>
              <div className="tabular-nums text-sm font-extrabold text-[#1D4ED8]">
                {formatAEDFull(currentTotal)}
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
                })
              }
              aria-label="Add to cart"
              className="btn-3d-soft flex h-10 w-10 shrink-0 items-center justify-center rounded-xl disabled:opacity-45"
            >
              <ShoppingBag className="h-4 w-4 text-[#1D4ED8]" />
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
                })
              }
              className="btn-3d inline-flex h-10 shrink-0 items-center gap-1 rounded-xl px-4 text-xs font-bold disabled:opacity-45"
            >
              <Zap className="h-3.5 w-3.5" />
              Buy Now
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
