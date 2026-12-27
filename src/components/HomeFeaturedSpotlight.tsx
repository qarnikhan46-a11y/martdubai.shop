import { useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Heart,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Truck,
} from 'lucide-react';
import { cleanProductExcerpt, decodeHtmlEntities } from '../lib/text';
import { formatAEDFull, type Product } from '../shared/types';

interface HomeFeaturedSpotlightProps {
  product: Product | undefined;
  isWishlisted: boolean;
  onToggleWishlist: (productId: number) => void;
  onAddAndCheckout: (payload: {
    product: Product;
    openCheckout: boolean;
    packs: number;
  }) => void;
  onOpenProduct: (slug: string) => void;
}

export function HomeFeaturedSpotlight({
  product,
  isWishlisted,
  onToggleWishlist,
  onAddAndCheckout,
  onOpenProduct,
}: HomeFeaturedSpotlightProps) {
  const [selectedImage, setSelectedImage] = useState(0);
  const [qty, setQty] = useState(1);
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
  const [copied, setCopied] = useState(false);

  if (!product) return null;

  const images = product.images.length > 0 ? product.images : [];
  const primaryImg = images[selectedImage]?.url || images[0]?.url || '';
  const onSale =
    product.salePriceFils !== null &&
    product.salePriceFils < product.regularPriceFils &&
    product.regularPriceFils > 0;
  const salePct = onSale
    ? Math.round(
        ((product.regularPriceFils - product.effectivePriceFils) / product.regularPriceFils) *
          100,
      )
    : 0;
  const shareUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/#product/${product.slug}` : '';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <section
      id="featured-spotlight"
      aria-label="Featured Product Spotlight"
      className="mx-auto w-full max-w-[1260px] px-4 py-8 sm:px-6 sm:py-12"
    >
      <div className="grid grid-cols-1 gap-8 rounded-[26px] border border-[var(--card-border)] bg-[var(--card-bg)] p-4 shadow-[0_18px_45px_-28px_rgba(0,0,0,0.16)] sm:p-8 lg:grid-cols-12 lg:items-center lg:gap-12 lg:p-10">
        {/* LEFT — Square Gallery with Prev & Theme Next Arrows + 4 Thumbnails */}
        <div className="lg:col-span-6">
          <div
            onMouseMove={(e) => {
              if (!primaryImg) return;
              const rect = e.currentTarget.getBoundingClientRect();
              setZoomOrigin({
                x: Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100)),
                y: Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100)),
              });
              setZoomActive(true);
            }}
            onMouseLeave={() => {
              setZoomActive(false);
              setZoomOrigin({ x: 50, y: 50 });
            }}
            className="relative flex aspect-square items-center justify-center overflow-hidden rounded-[22px] bg-[var(--surface-soft)]"
          >
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous image"
                  onClick={() =>
                    setSelectedImage((prev) => (prev - 1 + images.length) % images.length)
                  }
                  className="absolute left-3.5 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-xl bg-[var(--card-bg)] text-[var(--ink)] shadow-md transition hover:scale-105"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label="Next image"
                  onClick={() => setSelectedImage((prev) => (prev + 1) % images.length)}
                  className="absolute right-3.5 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-xl bg-[var(--accent-bright)] text-[var(--accent-ink)] shadow-md transition hover:scale-105 hover:bg-[var(--accent-hover)]"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}

            {primaryImg ? (
              <img
                src={primaryImg}
                alt={product.title}
                style={{
                  transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                  transform: zoomActive ? 'scale(2.1)' : 'scale(1)',
                }}
                onClick={() => onOpenProduct(product.slug)}
                className="h-full w-full cursor-zoom-in object-cover transition-transform duration-150 ease-out"
                referrerPolicy="no-referrer"
              />
            ) : (
              <ShoppingBag className="h-12 w-12 text-[var(--ink-muted)]" />
            )}
          </div>

          {images.length > 1 && (
            <div className="mt-4 grid grid-cols-4 gap-3">
              {images.slice(0, 4).map((im, idx) => (
                <button
                  key={im.id ?? idx}
                  type="button"
                  onClick={() => setSelectedImage(idx)}
                  className={`aspect-square overflow-hidden rounded-[14px] bg-[var(--surface-soft)] transition ${
                    selectedImage === idx
                      ? 'ring-2 ring-[var(--accent-bright)] ring-offset-2'
                      : 'opacity-75 ring-1 ring-black/10 hover:opacity-100'
                  }`}
                >
                  <img
                    src={im.url}
                    alt={im.altText || product.title}
                    className="h-full w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT — Clean Spotlight Info */}
        <div className="lg:col-span-6">
          <button
            type="button"
            onClick={() => onOpenProduct(product.slug)}
            className="text-left"
          >
            <h2 className="font-editorial text-3xl font-bold leading-tight text-[var(--ink)] transition hover:text-[var(--accent-depth)] sm:text-4xl">
              {decodeHtmlEntities(product.title)}
            </h2>
          </button>

          {/* Bold Theme Current Price + Sale Compare & Savings */}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className="tabular-nums text-2xl font-extrabold text-[var(--accent-depth)] sm:text-3xl">
              {formatAEDFull(product.effectivePriceFils)}
            </span>
            {onSale && (
              <>
                <span className="tabular-nums text-lg font-medium text-[var(--ink-muted)] line-through decoration-[var(--sale)] decoration-2 sm:text-xl">
                  {formatAEDFull(product.regularPriceFils)}
                </span>
                <span className="rounded-full bg-[var(--sale)] px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow-xs">
                  -{salePct}% OFF
                </span>
                <span className="rounded-full bg-[var(--sale)]/10 px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--sale)]">
                  Save {formatAEDFull(product.regularPriceFils - product.effectivePriceFils)}
                </span>
              </>
            )}
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-[15px]">
            {cleanProductExcerpt(product.shortDesc || product.description, 220)}
          </p>

          {/* Row: [ - | 1 | + ] + Theme Add To Cart + Circular Wishlist */}
          <div className="mt-6 flex w-full min-w-0 items-center gap-2 sm:gap-3">
            <div className="inline-flex h-11 shrink-0 items-center overflow-hidden rounded-xl border border-[var(--ink-line)] bg-[var(--card-bg)] sm:h-12">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="flex h-full w-8 items-center justify-center text-[var(--ink)] hover:bg-[var(--surface-soft)] sm:w-10"
              >
                <Minus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
              <span className="flex h-full min-w-[30px] items-center justify-center border-x border-[var(--ink-line)] px-1.5 text-xs font-bold text-[var(--ink)] tabular-nums sm:min-w-[38px] sm:px-2 sm:text-sm">
                {qty}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQty((q) => Math.min(20, q + 1))}
                className="flex h-full w-8 items-center justify-center text-[var(--ink)] hover:bg-[var(--surface-soft)] sm:w-10"
              >
                <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                onAddAndCheckout({ product, openCheckout: false, packs: qty })
              }
              className="btn-gold inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 px-3 text-xs font-extrabold sm:h-12 sm:px-6 sm:text-sm"
            >
              <span className="truncate">Add To Cart</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition sm:h-12 sm:w-12 ${
                isWishlisted
                  ? 'border-[var(--sale)] bg-[var(--sale)]/10 text-[var(--sale)]'
                  : 'border-[var(--ink-line)] bg-[var(--card-bg)] text-[var(--ink)] hover:border-[var(--accent-bright)]'
              }`}
            >
              <Heart className={`h-4 w-4 sm:h-5 sm:w-5 ${isWishlisted ? 'fill-current' : ''}`} />
            </button>
          </div>

          {/* Full-Width Solid Dark Buy with Cash on Delivery Button */}
          <button
            type="button"
            onClick={() => onAddAndCheckout({ product, openCheckout: true, packs: qty })}
            className="btn-black mt-4 flex h-13 w-full items-center justify-center gap-3 px-6 text-sm font-extrabold sm:text-[15px]"
          >
            <ShoppingCart className="h-5 w-5" />
            <span>Buy with Cash on Delivery</span>
          </button>

          {/* Divider + Share Row with Circular Theme Icons */}
          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[var(--ink-line)] pt-5">
            <span className="text-sm font-bold text-[var(--ink)]">Share :</span>
            <div className="flex items-center gap-2">
              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Share on Facebook"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent-bright)] text-xs font-black text-[var(--accent-ink)] transition hover:scale-110"
              >
                f
              </a>
              <a
                href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(product.title)}&url=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Share on X"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent-bright)] text-xs font-black text-[var(--accent-ink)] transition hover:scale-110"
              >
                𝕏
              </a>
              <a
                href={`https://pinterest.com/pin/create/button/?url=${encodeURIComponent(shareUrl)}&description=${encodeURIComponent(product.title)}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Share on Pinterest"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent-bright)] text-xs font-black text-[var(--accent-ink)] transition hover:scale-110"
              >
                P
              </a>
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy link"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--surface-soft)] text-[var(--ink)] transition hover:scale-110 hover:bg-[var(--accent-bright)] hover:text-[var(--accent-ink)]"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {/* Trust Mini-Grid */}
          <div className="mt-5 grid grid-cols-3 gap-2.5">
            <div className="flex flex-col items-center gap-1 rounded-xl border border-[var(--card-border)] bg-[var(--surface-soft)] px-2 py-3 text-center">
              <Truck className="h-4 w-4 text-[var(--accent-depth)]" />
              <span className="text-[10px] font-extrabold text-[var(--ink)] sm:text-[11px]">3–5 Days</span>
              <span className="text-[9px] text-[var(--ink-muted)] sm:text-[10px]">UAE Delivery</span>
            </div>
            <div className="flex flex-col items-center gap-1 rounded-xl border border-[var(--card-border)] bg-[var(--surface-soft)] px-2 py-3 text-center">
              <ShieldCheck className="h-4 w-4 text-[var(--accent-depth)]" />
              <span className="text-[10px] font-extrabold text-[var(--ink)] sm:text-[11px]">Pay on Door</span>
              <span className="text-[9px] text-[var(--ink-muted)] sm:text-[10px]">Cash on Delivery</span>
            </div>
            <div className="flex flex-col items-center gap-1 rounded-xl border border-[var(--card-border)] bg-[var(--surface-soft)] px-2 py-3 text-center">
              <RotateCcw className="h-4 w-4 text-[var(--accent-depth)]" />
              <span className="text-[10px] font-extrabold text-[var(--ink)] sm:text-[11px]">7-Day Return</span>
              <span className="text-[9px] text-[var(--ink-muted)] sm:text-[10px]">Easy Refund</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
