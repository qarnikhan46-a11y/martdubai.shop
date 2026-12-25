import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Zap,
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

interface ProductDetailViewProps {
  product: Product;
  relatedProducts: Product[];
  settings: StoreSettings;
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

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-10">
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
              if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
                const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
                setZoomOrigin({ x, y });
                setZoomActive(true);
              }
            }}
            onMouseMove={(e) => {
              if (!primaryImg) return;
              if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
                const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
                setZoomOrigin({ x, y });
                if (!zoomActive) setZoomActive(true);
              }
            }}
            onMouseLeave={() => {
              setZoomActive(false);
              setZoomOrigin({ x: 50, y: 50 });
            }}
            onClick={(e) => {
              if (!primaryImg) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
              const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
              setZoomOrigin({ x, y });
              setZoomActive((prev) => !prev);
            }}
            onTouchStart={(e) => {
              touchStartX.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (touchStartX.current === null || product.images.length <= 1) return;
              const diff = touchStartX.current - (e.changedTouches[0]?.clientX ?? touchStartX.current);
              touchStartX.current = null;
              if (Math.abs(diff) > 40) {
                setSelectedImage((prev) =>
                  (prev + (diff > 0 ? 1 : -1) + product.images.length) % product.images.length,
                );
              }
            }}
            className={`panel-3d stage-3d-pedestal relative flex aspect-square items-center justify-center overflow-hidden rounded-3xl p-6 sm:p-10 ${
              primaryImg ? (zoomActive ? 'cursor-zoom-out' : 'cursor-zoom-in') : ''
            }`}
          >
            {onSale && (
              <span className="pointer-events-none absolute left-3 top-3 z-20 rounded-md bg-[#E11D48] px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-white shadow-sm sm:left-4 sm:top-4">
                Sale
              </span>
            )}
            {primaryImg && (
              <span className="pointer-events-none absolute bottom-3.5 left-3.5 z-20 inline-flex items-center gap-1.5 rounded-lg bg-[#0B132B]/75 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-sm transition">
                {zoomActive ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
                <span>{zoomActive ? 'Zoomed' : 'Hover to zoom'}</span>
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

          {/* Price */}
          <div className="mt-3.5 flex flex-wrap items-baseline gap-3">
            <span className="tabular-nums text-3xl font-extrabold text-[#0F172A]">
              {formatAEDFull(unitRegular)}
            </span>
            {onSale && (
              <span className="tabular-nums text-base font-medium text-[#94A3B8] line-through">
                {formatAEDFull(product.regularPriceFils)}
              </span>
            )}
            <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-bold text-[#059669]">
              {inStock
                ? product.trackInventory
                  ? `In stock (${product.stockQty})`
                  : 'In stock'
                : 'Out of stock'}
            </span>
          </div>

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

      {/* Related products */}
      {relatedProducts.length > 0 && (
        <div className="mt-12 border-t border-slate-200/80 pt-8 sm:mt-14 sm:pt-10">
          <div className="flex items-end justify-between gap-2">
            <h2 className="font-display text-2xl font-extrabold text-[#0F172A] sm:text-3xl">You May Also Like</h2>
            <span className="text-[11px] font-semibold text-[#64748B] sm:hidden">Swipe →</span>
          </div>
          <div className="no-scrollbar -mx-4 mt-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-3 sm:mx-0 sm:mt-5 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 md:grid-cols-4">
            {relatedProducts.slice(0, 4).map((rp) => (
              <button
                key={rp.id}
                type="button"
                onClick={() => onSelectProduct(rp.slug)}
                className="card-3d group flex w-[50vw] max-w-[198px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl text-left sm:w-auto sm:max-w-none"
              >
                <div className="stage-3d-pedestal flex aspect-square items-center justify-center p-4 sm:p-5">
                  {rp.images[0]?.url ? (
                    <img
                      src={rp.images[0].url}
                      alt={rp.title}
                      loading="lazy"
                      className="h-full w-full object-contain transition-transform duration-300 ease-out group-hover:-translate-y-1 group-hover:scale-105"
                      referrerPolicy="no-referrer"
                    />
                  ) : rp.foilIndex !== null ? (
                    <span className={`foil-pack foil-f${rp.foilIndex} h-[85%]`} />
                  ) : null}
                </div>
                <div className="p-3.5 sm:p-4">
                  <div className="truncate text-xs font-bold text-[#0F172A] transition group-hover:text-[#1D4ED8] sm:text-sm">{rp.title}</div>
                  <div className="mt-1 tabular-nums text-xs font-extrabold text-[#1D4ED8] sm:text-sm">
                    {formatAED(rp.effectivePriceFils)}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
