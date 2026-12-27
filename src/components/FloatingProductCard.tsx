import { Check, Eye, Heart, Scale, ShoppingBag } from 'lucide-react';
import { cleanProductExcerpt, decodeHtmlEntities } from '../lib/text';
import { formatAED, type Product } from '../shared/types';

interface FloatingProductCardProps {
  product: Product;
  isWishlisted?: boolean;
  isCompared?: boolean;
  justAdded?: boolean;
  badgeOverride?: string;
  compact?: boolean;
  onOpenProduct: (slug: string) => void;
  onAddToCart: (product: Product) => void;
  onToggleWishlist?: (productId: number) => void;
  onQuickView?: (product: Product) => void;
  onToggleCompare?: (productId: number) => void;
}

export function FloatingProductCard({
  product,
  isWishlisted = false,
  isCompared = false,
  justAdded = false,
  badgeOverride,
  compact = false,
  onOpenProduct,
  onAddToCart,
  onToggleWishlist,
  onQuickView,
  onToggleCompare,
}: FloatingProductCardProps) {
  const img = product.images[0]?.url || '';
  const hoverImg = product.images[1]?.url || '';
  const hasSale =
    product.salePriceFils !== null &&
    product.salePriceFils < product.regularPriceFils &&
    product.regularPriceFils > 0;
  const discountPct = hasSale
    ? Math.round(
        ((product.regularPriceFils - product.effectivePriceFils) /
          product.regularPriceFils) *
          100,
      )
    : 0;
  const savingsFils = hasSale
    ? product.regularPriceFils - product.effectivePriceFils
    : 0;
  const inStock = !product.trackInventory || product.stockQty > 0;
  const cleanTitle = decodeHtmlEntities(product.title);
  const cleanExcerpt = cleanProductExcerpt(product.shortDesc || product.description, 88);

  const saleBadge = hasSale && discountPct >= 1 ? `-${discountPct}%` : hasSale ? 'SALE' : '';
  const badgeText = badgeOverride || saleBadge;
  const isRedBadge =
    !badgeOverride ||
    badgeOverride.toUpperCase().includes('DEAL') ||
    badgeOverride.toUpperCase().includes('SALE') ||
    badgeOverride.toUpperCase().includes('HOT') ||
    badgeOverride.startsWith('-');

  return (
    <article className="group relative flex h-full min-w-0 flex-col overflow-hidden pt-3">
      {/* Protruding Elevated Rounded-Square Product Image (exact reference style) */}
      <div className={`relative z-10 ${compact ? 'mx-2 -mb-6' : 'mx-2.5 -mb-7 sm:mx-3.5 sm:-mb-8'}`}>
        <div
          className={`relative overflow-hidden bg-[var(--surface-soft)] shadow-[0_14px_30px_-16px_rgba(0,0,0,0.22)] ring-1 ring-black/6 transition-all duration-300 ease-out group-hover:-translate-y-1.5 group-hover:shadow-[0_22px_38px_-18px_rgba(0,0,0,0.28)] ${
            compact
              ? 'rounded-[18px] p-2'
              : 'rounded-[20px] p-2 sm:rounded-[24px] sm:p-2.5'
          }`}
        >
          <button
            type="button"
            onClick={() => onOpenProduct(product.slug)}
            aria-label={`View ${cleanTitle}`}
            className={`relative block aspect-square w-full overflow-hidden bg-[var(--card-bg)] ${
              compact ? 'rounded-[13px]' : 'rounded-[14px] sm:rounded-[17px]'
            }`}
          >
            {img ? (
              <>
                <img
                  src={img}
                  alt={cleanTitle}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className={`h-full w-full object-cover transition-all duration-500 ease-out ${
                    hoverImg
                      ? 'group-hover:scale-105 group-hover:opacity-0'
                      : 'group-hover:scale-108'
                  }`}
                />
                {hoverImg && (
                  <img
                    src={hoverImg}
                    alt={`${cleanTitle} alternate view`}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 h-full w-full scale-105 object-cover opacity-0 transition-all duration-500 ease-out group-hover:scale-100 group-hover:opacity-100"
                  />
                )}
              </>
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-[var(--surface-soft)] text-[var(--ink-muted)]">
                <ShoppingBag className="h-8 w-8" />
              </div>
            )}
            {!inStock && (
              <span className="absolute inset-x-0 bottom-0 bg-[var(--header-solid)]/85 py-1 text-center text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-xs">
                Sold Out
              </span>
            )}
          </button>

          {/* Top-left Sale/Highlight Badge */}
          {badgeText && (
            <span
              className={`pointer-events-none absolute rounded-full px-2.5 py-0.5 text-[10px] font-black tracking-wide shadow-sm ${
                compact ? 'left-3 top-3' : 'left-3.5 top-3.5 sm:left-4 sm:top-4 sm:px-3 sm:py-1 sm:text-[11px]'
              } ${
                isRedBadge
                  ? 'bg-[var(--sale)] text-white'
                  : badgeOverride === 'BEST SELLER'
                    ? 'bg-[var(--header-solid)] text-[var(--accent-secondary)]'
                    : 'bg-[var(--accent-bright)] text-[var(--accent-ink)]'
              }`}
            >
              {badgeText}
            </span>
          )}

          {/* Top-right Always-Visible Wishlist Heart + Optional Hover Quick Controls */}
          {(onToggleWishlist || (!compact && (onQuickView || onToggleCompare))) && (
            <div
              className={`absolute z-10 flex flex-col gap-1.5 ${
                compact ? 'right-3 top-3' : 'right-3.5 top-3.5 sm:right-4 sm:top-4'
              }`}
            >
              {onToggleWishlist && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleWishlist(product.id);
                  }}
                  aria-pressed={isWishlisted}
                  aria-label={isWishlisted ? `Remove ${cleanTitle} from wishlist` : `Add ${cleanTitle} to wishlist`}
                  title={isWishlisted ? 'Saved in Wishlist' : 'Add to Wishlist'}
                  className={`flex items-center justify-center rounded-full border shadow-sm transition-all duration-200 hover:scale-105 ${
                    compact ? 'h-7 w-7' : 'h-7 w-7 sm:h-8 sm:w-8'
                  } ${
                    isWishlisted
                      ? 'border-[var(--sale)] bg-[var(--sale)] text-white'
                      : 'border-black/10 bg-white/95 text-[var(--ink)] hover:border-[var(--sale)] hover:bg-[var(--sale)] hover:text-white'
                  }`}
                >
                  <Heart className={`${compact ? 'h-3.5 w-3.5' : 'h-3.5 w-3.5 sm:h-4 sm:w-4'} ${isWishlisted ? 'fill-current' : ''}`} />
                </button>
              )}
              {!compact && onQuickView && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onQuickView(product);
                  }}
                  aria-label={`Quick view ${cleanTitle}`}
                  title="Quick View"
                  className="hidden h-7 w-7 items-center justify-center rounded-full border border-black/10 bg-white/95 text-[var(--ink)] opacity-0 shadow-sm transition hover:border-[var(--accent-bright)] hover:bg-[var(--accent-bright)] hover:text-[var(--accent-ink)] group-hover:opacity-100 sm:flex sm:h-8 sm:w-8"
                >
                  <Eye className="h-3.5 w-3.5" />
                </button>
              )}
              {!compact && onToggleCompare && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleCompare(product.id);
                  }}
                  aria-label={isCompared ? 'Remove from compare' : 'Compare product'}
                  title={isCompared ? 'Comparing' : 'Compare'}
                  className={`hidden h-7 w-7 items-center justify-center rounded-full border shadow-sm transition sm:flex sm:h-8 sm:w-8 ${
                    isCompared
                      ? 'border-[var(--header-solid)] bg-[var(--header-solid)] text-[var(--accent-secondary)] opacity-100'
                      : 'border-black/10 bg-white/95 text-[var(--ink)] opacity-0 hover:border-[var(--accent-bright)] hover:bg-[var(--accent-bright)] hover:text-[var(--accent-ink)] group-hover:opacity-100'
                  }`}
                >
                  <Scale className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Theme-Aware Card Body */}
      <div
        className={`flex min-w-0 flex-1 flex-col overflow-hidden border border-[var(--card-border)] bg-[var(--card-bg)] shadow-xs transition-all duration-300 group-hover:border-[var(--accent-bright)]/60 ${
          compact
            ? 'rounded-[18px] px-2.5 pb-3 pt-8 sm:px-3 sm:pb-3.5 sm:pt-9'
            : 'rounded-[20px] px-2.5 pb-3.5 pt-9 sm:rounded-[26px] sm:px-4 sm:pb-5 sm:pt-12'
        }`}
      >
        <button
          type="button"
          onClick={() => onOpenProduct(product.slug)}
          className={`font-editorial line-clamp-2 w-full text-center font-semibold leading-snug text-[var(--ink)] transition hover:text-[var(--accent-depth)] ${
            compact ? 'min-h-[2.4em] text-[12px] sm:text-[13px]' : 'min-h-[2.5em] text-[13px] sm:text-[17px]'
          }`}
        >
          {cleanTitle}
        </button>

        {!compact && cleanExcerpt && (
          <p className="mt-1.5 line-clamp-2 min-h-[2.5em] w-full text-center text-[10px] leading-relaxed text-[var(--ink-secondary)] sm:mt-2 sm:text-xs">
            {cleanExcerpt}
          </p>
        )}

        {/* Bottom Price + Sale Savings Highlight + Theme Add-to-Cart Button */}
        <div className={`mt-auto flex min-w-0 items-end justify-between gap-1.5 sm:gap-2 ${compact ? 'pt-2.5' : 'pt-3.5 sm:pt-5'}`}>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5 overflow-hidden">
            {!compact && hasSale && savingsFils > 0 && (
              <span className="hidden w-fit rounded-md bg-[var(--sale)]/10 px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--sale)] sm:inline-block">
                Save {formatAED(savingsFils)}
              </span>
            )}
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-1 gap-y-0.5 sm:gap-x-1.5">
              <span
                className={`tabular-nums font-extrabold leading-tight text-[var(--ink)] ${
                  compact ? 'text-[12px] sm:text-[13px]' : 'text-[13px] sm:text-[17px]'
                }`}
              >
                {formatAED(product.effectivePriceFils)}
              </span>
              {hasSale && (
                <span
                  className={`tabular-nums font-medium leading-tight text-[var(--ink-muted)] line-through decoration-[var(--sale)]/75 decoration-[1.5px] ${
                    compact ? 'text-[9px] sm:text-[10px]' : 'text-[10px] sm:text-xs'
                  }`}
                >
                  {formatAED(product.regularPriceFils)}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={!inStock}
            onClick={(e) => {
              e.stopPropagation();
              onAddToCart(product);
            }}
            aria-label={inStock ? `Add ${cleanTitle} to cart` : `${cleanTitle} sold out`}
            title={inStock ? 'Add to Cart' : 'Out of Stock'}
            className={`flex shrink-0 items-center justify-center rounded-xl border transition-all duration-200 disabled:opacity-45 ${
              compact ? 'h-8 w-8' : 'h-8 w-8 sm:h-10 sm:w-10'
            } ${
              justAdded
                ? 'border-[var(--cod)] bg-[var(--cod)] text-white'
                : 'border-[var(--accent-bright)] bg-[var(--card-bg)] text-[var(--accent-depth)] hover:border-[var(--accent-bright)] hover:bg-[var(--accent-bright)] hover:text-[var(--accent-ink)]'
            }`}
          >
            {justAdded ? <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <ShoppingBag className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
          </button>
        </div>
      </div>
    </article>
  );
}
