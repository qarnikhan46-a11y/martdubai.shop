import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  ShoppingCart,
  Truck,
  Zap,
} from 'lucide-react';
import { translate, type StoreLanguage } from '../shared/i18n';
import { getThemeById } from '../shared/themes';
import {
  formatAED,
  formatAEDFull,
  type BundleOffer,
  type Product,
  type StoreSettings,
} from '../shared/types';

interface HeroSliderProps {
  products: Product[];
  settings: StoreSettings;
  lang?: StoreLanguage;
  onViewProduct: (slug: string) => void;
  onQuickBuy: (product: Product, bundle: BundleOffer | null, openCheckout: boolean) => void;
}

export function HeroSlider({ products, settings, lang = 'en', onViewProduct, onQuickBuy }: HeroSliderProps) {
  const t = (key: string) => translate(lang, key);
  // Strictly render ONLY the products selected by the store owner for the Hero Banner (supports any count: 1, 5, 8, 10, 12+)
  const slides = products;
  const [activeIdx, setActiveIdx] = useState(0);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const touchStartX = useRef<number | null>(null);
  const thumbsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (activeIdx >= slides.length && slides.length > 0) {
      setActiveIdx(0);
    }
  }, [activeIdx, slides.length]);

  useEffect(() => {
    const container = thumbsRef.current;
    if (!container) return;
    const activeBtn = container.querySelector<HTMLButtonElement>(`[data-slide-idx="${activeIdx}"]`);
    if (activeBtn) {
      const targetLeft = activeBtn.offsetLeft - container.clientWidth / 2 + activeBtn.clientWidth / 2;
      container.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
    }
  }, [activeIdx]);

  if (slides.length === 0) return null;

  const currentIdx = Math.min(activeIdx, slides.length - 1);
  const product = slides[currentIdx];
  const popularBundle =
    product.bundles.find((b) => b.isActive && b.isPopular) ||
    product.bundles.find((b) => b.isActive) ||
    null;
  const primaryImage = product.images[0]?.url || '';
  const unitPrice = product.effectivePriceFils;
  const onSale = product.salePriceFils !== null && product.salePriceFils < product.regularPriceFils;
  const discountPct =
    onSale && product.regularPriceFils > 0
      ? Math.round(((product.regularPriceFils - unitPrice) / product.regularPriceFils) * 100)
      : 0;
  const inStock = !product.trackInventory || product.stockQty > 0;
  const activeTheme = getThemeById(settings.activeThemeId);
  const heroLayout = activeTheme.heroLayout;
  const isCentered = heroLayout === 'centered';
  const isReversed = heroLayout === 'split-left';
  const isEditorial = heroLayout === 'editorial';

  const go = (delta: number) => {
    setActiveIdx((prev) => (prev + delta + slides.length) % slides.length);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = touchStartX.current - endX;
    touchStartX.current = null;
    if (Math.abs(diff) > 42 && slides.length > 1) {
      go(diff > 0 ? 1 : -1);
    }
  };

  const handlePedestalMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (typeof window !== 'undefined' && !window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 10, ry: x * 12 });
  };

  const handlePedestalLeave = () => {
    setTilt({ rx: 0, ry: 0 });
  };

  return (
    <section
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      aria-label="Featured Hero Products"
      className="hero-stage-3d relative overflow-hidden text-white"
    >
      {/* Subtle architectural perspective grid floor */}
      <div aria-hidden="true" className="hero-grid-floor pointer-events-none absolute inset-0 opacity-75" />

      {/* Decorative soft ambient 3D light sphere (theme-aware) */}
      <div
        aria-hidden="true"
        style={{ backgroundColor: 'rgba(var(--stage-glow-rgb), 0.22)' }}
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full blur-3xl sm:h-96 sm:w-96"
      />

      <div className="relative z-10 mx-auto max-w-6xl px-4 pb-4 pt-5 sm:px-6 sm:pb-6 sm:pt-7 lg:py-8">
        {/* Symmetrical inner-stage arrows so they stay balanced on wide desktops */}
        {slides.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Previous hero product"
              className="btn-3d-glass absolute left-2 top-[40%] z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full md:flex lg:-left-3"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Next hero product"
              className="btn-3d-glass absolute right-2 top-[40%] z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full md:flex lg:-right-3"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}

        {/* Dynamic 3D Hero Layout driven by Design Studio theme */}
        <div
          className={
            isCentered
              ? 'mx-auto flex max-w-3xl flex-col items-center gap-4 text-center sm:gap-5 md:px-12'
              : 'grid grid-cols-12 items-center gap-4 sm:gap-7 md:px-10 lg:gap-10 lg:px-8'
          }
        >
          {/* Copy, Price & Tactile 3D CTAs */}
          <div
            className={
              isCentered
                ? 'order-2 flex w-full min-w-0 flex-col items-center justify-center'
                : isReversed
                  ? 'col-span-7 flex min-w-0 flex-col justify-center sm:col-span-7 md:order-2'
                  : 'col-span-7 flex min-w-0 flex-col justify-center sm:col-span-7'
            }
          >
            <div
              className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-semibold tracking-wide text-blue-200 sm:text-xs ${
                isCentered ? 'justify-center' : ''
              }`}
            >
              <span className="truncate uppercase tracking-[0.12em]">
                {product.categoryName || t('featuredPick')}
              </span>
              <span className="text-white/30">·</span>
              <span className="tabular-nums text-white/80">
                {String(currentIdx + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
              </span>
              {onSale && (
                <span className="rounded-md bg-[#E11D48] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white shadow-sm sm:text-[10px]">
                  {discountPct >= 5 ? `-${discountPct}%` : t('sale')}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => onViewProduct(product.slug)}
              className={`mt-1.5 font-display font-extrabold leading-[1.12] tracking-[-0.025em] text-white transition hover:opacity-90 sm:mt-2 ${
                isCentered
                  ? 'text-center text-[1.4rem] sm:text-[2.3rem] lg:text-[2.75rem]'
                  : isEditorial
                    ? 'text-start text-[1.35rem] sm:text-[2.35rem] lg:text-[2.95rem]'
                    : 'text-start text-[1.28rem] sm:text-[2.15rem] lg:text-[2.65rem]'
              }`}
              style={{ textWrap: 'balance' }}
            >
              <span className="line-clamp-2">{product.title}</span>
            </button>

            <p
              className={`mt-2 hidden max-w-lg text-sm leading-relaxed text-slate-200/85 sm:line-clamp-2 sm:text-[0.95rem] ${
                isCentered ? 'text-center' : ''
              }`}
            >
              {product.shortDesc || product.description}
            </p>

            {/* Price row */}
            <div
              className={`mt-2.5 flex flex-wrap items-baseline gap-2 sm:mt-4 sm:gap-2.5 ${
                isCentered ? 'justify-center' : ''
              }`}
            >
              <span className="tabular-nums text-lg font-extrabold tracking-tight text-white sm:text-2xl lg:text-[1.85rem]">
                {formatAEDFull(unitPrice)}
              </span>
              {onSale && (
                <>
                  <span className="tabular-nums text-[11px] text-slate-300/65 line-through sm:text-sm">
                    {formatAEDFull(product.regularPriceFils)}
                  </span>
                  <span className="rounded-md bg-rose-500/25 px-2 py-0.5 text-[10px] font-bold text-rose-200 ring-1 ring-rose-400/35 sm:text-xs">
                    {t('save')} {formatAEDFull(product.regularPriceFils - unitPrice)}
                  </span>
                </>
              )}
              {popularBundle && popularBundle.savingsFils > 0 && (
                <span className="hidden rounded-md bg-emerald-500/20 px-2 py-0.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30 sm:inline">
                  {t('save')} {formatAED(popularBundle.savingsFils)} / {popularBundle.quantity}
                </span>
              )}
            </div>

            {/* Tactile 3D CTAs */}
            <div
              className={`mt-3 flex flex-wrap items-center gap-2 sm:mt-5 sm:gap-2.5 ${
                isCentered ? 'justify-center' : ''
              }`}
            >
              <button
                type="button"
                disabled={!inStock}
                onClick={() => onQuickBuy(product, null, false)}
                className="btn-3d inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-3.5 text-[11px] font-bold disabled:opacity-45 sm:h-11 sm:px-5 sm:text-sm"
              >
                <ShoppingCart className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span>{t('addToCart')}</span>
              </button>
              <button
                type="button"
                disabled={!inStock}
                onClick={() => onQuickBuy(product, null, true)}
                className="btn-3d-glass inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-3 text-[11px] font-bold disabled:opacity-45 sm:h-11 sm:px-4 sm:text-sm"
              >
                <Zap className="h-3.5 w-3.5 text-blue-300 sm:h-4 sm:w-4" />
                <span>{t('buyNow')}</span>
              </button>
            </div>

            {/* Subtle store assurances */}
            <div
              className={`mt-3.5 hidden items-center gap-5 text-xs font-medium text-slate-200/80 sm:flex ${
                isCentered ? 'justify-center' : ''
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                {settings.codBadgeText}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Truck className="h-4 w-4 text-blue-300" />
                {settings.shippingFeeFils === 0
                  ? settings.freeDeliveryLabel
                  : `${t('delivery')} ${formatAED(settings.shippingFeeFils)}`}
              </span>
            </div>
          </div>

          {/* Interactive 3D Floating Studio Pedestal */}
          <div
            className={
              isCentered
                ? 'order-1 flex w-full flex-col items-center justify-center'
                : isReversed
                  ? 'col-span-5 flex flex-col items-start justify-center sm:col-span-5 md:order-1 md:items-center'
                  : 'col-span-5 flex flex-col items-end justify-center sm:col-span-5 md:items-center'
            }
          >
            <div
              className={`relative flex w-full flex-col items-center ${
                isCentered
                  ? 'max-w-[160px] sm:max-w-[205px] lg:max-w-[230px]'
                  : isEditorial
                    ? 'max-w-[156px] sm:max-w-[240px] lg:max-w-[295px]'
                    : 'max-w-[144px] sm:max-w-[215px] lg:max-w-[260px]'
              }`}
            >
              <button
                type="button"
                onClick={() => onViewProduct(product.slug)}
                onMouseMove={handlePedestalMove}
                onMouseLeave={handlePedestalLeave}
                style={{
                  transform: `perspective(1000px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                }}
                className="hero-pedestal-3d group relative flex aspect-square w-full items-center justify-center rounded-3xl p-3 sm:p-5 lg:p-6"
                aria-label={`View ${product.title}`}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-2 rounded-2xl border border-white/10"
                />
                {primaryImage ? (
                  <img
                    key={product.id}
                    src={primaryImage}
                    alt={product.images[0]?.altText || product.title}
                    style={{ transform: 'translateZ(26px)' }}
                    className="animate-burst-pop h-full w-full object-contain drop-shadow-[0_18px_24px_rgba(2,6,23,0.48)] transition-transform duration-300 group-hover:scale-105"
                    referrerPolicy="no-referrer"
                  />
                ) : product.foilIndex !== null ? (
                  <span className={`foil-pack foil-f${product.foilIndex} h-[86%]`} />
                ) : null}
              </button>
              {/* Soft elliptical 3D floor shadow */}
              <div
                aria-hidden="true"
                className="hero-pedestal-shadow mt-2 h-3 w-[74%] rounded-full sm:mt-3 sm:h-4"
              />
            </div>
          </div>
        </div>

        {/* Sleek frosted-glass scrollable showcase rail (supports 8-10+ hero products cleanly) */}
        {slides.length > 1 && (
          <div className="mt-4 rounded-2xl border border-white/12 bg-white/[0.06] p-2.5 backdrop-blur-md sm:mt-6 sm:p-3">
            <div className="mb-2 flex items-center justify-between px-1 text-[10px] font-semibold tracking-wide text-slate-300 sm:text-xs">
              <span>
                {t('featuredPick')} ({currentIdx + 1} / {slides.length})
              </span>
              <span className="text-blue-200">{t('swipeProducts')}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => go(-1)}
                aria-label="Previous slide"
                className="btn-3d-glass flex h-8 w-8 shrink-0 items-center justify-center rounded-full md:hidden"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <div
                ref={thumbsRef}
                className="no-scrollbar flex max-w-full flex-1 items-stretch gap-2 overflow-x-auto pb-0.5 sm:gap-2.5"
              >
                {slides.map((p, idx) => {
                  const isActive = idx === currentIdx;
                  return (
                    <button
                      key={p.id}
                      data-slide-idx={idx}
                      type="button"
                      onClick={() => setActiveIdx(idx)}
                      aria-pressed={isActive}
                      aria-label={`Show ${p.title}`}
                      title={p.title}
                      className={`flex w-[148px] shrink-0 items-center gap-2.5 rounded-xl border px-2 py-1.5 text-start transition-all duration-200 sm:w-[180px] sm:px-2.5 sm:py-2 ${
                        isActive
                          ? 'border-blue-400/80 bg-white/18 shadow-[0_6px_18px_-8px_rgba(59,130,246,0.65),inset_0_1px_0_rgba(255,255,255,0.28)]'
                          : 'border-white/10 bg-white/[0.04] opacity-80 hover:border-white/25 hover:bg-white/10 hover:opacity-100'
                      }`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg p-1 sm:h-10 sm:w-10 ${
                          isActive ? 'bg-white/95 shadow-sm' : 'bg-white/12'
                        }`}
                      >
                        {p.images[0]?.url ? (
                          <img
                            src={p.images[0].url}
                            alt={p.title}
                            className="h-full w-full object-contain"
                            referrerPolicy="no-referrer"
                          />
                        ) : p.foilIndex !== null ? (
                          <span className={`foil-pack foil-f${p.foilIndex} h-full`} />
                        ) : (
                          <span className="text-[10px] font-bold">{idx + 1}</span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block truncate text-[11px] font-bold sm:text-xs ${
                            isActive ? 'text-white' : 'text-slate-200'
                          }`}
                        >
                          {p.title}
                        </span>
                        <span
                          className={`block tabular-nums text-[10px] font-semibold ${
                            isActive ? 'text-blue-200' : 'text-slate-400'
                          }`}
                        >
                          {formatAEDFull(p.effectivePriceFils)}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => go(1)}
                aria-label="Next slide"
                className="btn-3d-glass flex h-8 w-8 shrink-0 items-center justify-center rounded-full md:hidden"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
