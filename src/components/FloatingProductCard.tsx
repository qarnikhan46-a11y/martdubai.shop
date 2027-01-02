import { Check, Eye, Heart, Plus, Scale, ShoppingBag, Star } from 'lucide-react';
import { cleanProductExcerpt, decodeHtmlEntities } from '../lib/text';
import { formatAED, type Product } from '../shared/types';

interface FloatingProductCardProps {
  product: Product;
  isWishlisted?: boolean;
  isCompared?: boolean;
  justAdded?: boolean;
  badgeOverride?: string;
  compact?: boolean;
  layout?: 'grid' | 'list';
  ratingAvg?: number;
  ratingCount?: number;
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
  layout = 'grid',
  ratingAvg,
  ratingCount = 0,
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
  const inStock = !product.trackInventory || product.stockQty > 0;
  const cleanTitle = decodeHtmlEntities(product.title);
  const cleanExcerpt = cleanProductExcerpt(product.shortDesc || product.description, 100);
  const hasRealRating = typeof ratingAvg === 'number' && ratingAvg > 0 && ratingCount > 0;

  // Clean "After" style percentage discount badge (e.g. "30% off")
  const saleBadge = hasSale && discountPct >= 1 ? `${discountPct}% off` : hasSale ? 'Sale' : '';
  const badgeText = badgeOverride || saleBadge;
  const isRedBadge =
    !badgeOverride ||
    badgeOverride.toUpperCase().includes('DEAL') ||
    badgeOverride.toUpperCase().includes('SALE') ||
    badgeOverride.toUpperCase().includes('HOT') ||
    badgeOverride.toLowerCase().includes('off') ||
    badgeOverride.startsWith('-');

  if (layout === 'list') {
    return (
      <article className="group relative flex min-w-0 items-stretch gap-3.5 rounded-[22px] border border-[var(--card-border)] bg-[var(--card-bg)] p-2.5 shadow-[0_8px_24px_-18px_rgba(0,0,0,0.18)] transition hover:border-[var(--accent-bright)]/60 sm:gap-5 sm:p-3.5">
        <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-[16px] bg-[var(--surface-soft)] sm:h-36 sm:w-36">
          <button
            type="button"
            onClick={() => onOpenProduct(product.slug)}
            aria-label={`View ${cleanTitle}`}
            className="block h-full w-full"
          >
            {img ? (
              <img
                src={img}
                alt={cleanTitle}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[var(--ink-muted)]">
                <ShoppingBag className="h-7 w-7" />
              </div>
            )}
          </button>

          {badgeText && (
            <span
              className={`pointer-events-none absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-bold tracking-tight shadow-xs ${
                isRedBadge
                  ? 'bg-[#DC2626] text-white'
                  : badgeOverride === 'BEST SELLER'
                    ? 'bg-[var(--header-solid)] text-[var(--accent-secondary)]'
                    : 'bg-[var(--accent-bright)] text-[var(--accent-ink)]'
              }`}
            >
              {badgeText}
            </span>
          )}

          {!inStock && (
            <span className="absolute inset-x-0 bottom-0 bg-[#0A0A0A]/80 py-0.5 text-center text-[9px] font-bold uppercase tracking-wider text-white">
              Sold Out
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={() => onOpenProduct(product.slug)}
              className="line-clamp-2 text-left text-sm font-semibold leading-snug text-[var(--ink)] transition hover:text-[var(--accent-depth)] sm:text-base"
            >
              {cleanTitle}
            </button>
            {onToggleWishlist && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleWishlist(product.id);
                }}
                aria-pressed={isWishlisted}
                aria-label={isWishlisted ? `Remove ${cleanTitle} from wishlist` : `Add ${cleanTitle} to wishlist`}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--ink)] transition hover:bg-black/5"
              >
                <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-[#DC2626] text-[#DC2626]' : ''}`} />
              </button>
            )}
          </div>

          {cleanExcerpt && (
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
              {cleanExcerpt}
            </p>
          )}

          <div className="mt-auto flex items-end justify-between gap-2 pt-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span
                  className={`tabular-nums text-sm font-extrabold sm:text-base ${
                    hasSale ? 'text-[#DC2626]' : 'text-[var(--ink)]'
                  }`}
                >
                  {formatAED(product.effectivePriceFils)}
                </span>
                {hasSale && (
                  <span className="tabular-nums text-xs font-medium text-[var(--ink-muted)] line-through">
                    {formatAED(product.regularPriceFils)}
                  </span>
                )}
              </div>
              {hasRealRating && (
                <div className="mt-0.5 flex items-center gap-1 text-[11px] text-[var(--ink-secondary)] tabular-nums">
                  <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
                  <span className="font-semibold text-[var(--ink)]">{ratingAvg.toFixed(1)}</span>
                  <span className="text-[var(--ink-muted)]">({ratingCount})</span>
                </div>
              )}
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
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full shadow-[0_6px_16px_-6px_rgba(0,0,0,0.28)] ring-1 transition-all duration-200 disabled:opacity-40 sm:h-10 sm:w-10 ${
                justAdded
                  ? 'bg-[#10B981] text-white ring-[#10B981]'
                  : 'bg-white text-[#0A0A0A] ring-black/10 hover:bg-[#FFC107] hover:ring-[#FFC107]'
              }`}
            >
              {justAdded ? <Check className="h-4 w-4 stroke-[2.5]" /> : <Plus className="h-4 w-4 stroke-[2.25]" />}
            </button>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group relative flex h-full min-w-0 flex-col overflow-hidden pt-3">
      {/* Protruding Elevated Rounded-Square Product Image — preserves exact storefront card size & rhythm */}
      <div className={`relative z-10 ${compact ? 'mx-2 -mb-6' : 'mx-2.5 -mb-7 sm:mx-3.5 sm:-mb-8'}`}>
        <div
          className={`relative overflow-hidden bg-[var(--surface-soft)] shadow-[0_14px_30px_-16px_rgba(0,0,0,0.20)] ring-1 ring-black/6 transition-all duration-300 ease-out group-hover:-translate-y-1 group-hover:shadow-[0_22px_38px_-18px_rgba(0,0,0,0.26)] ${
            compact
              ? 'rounded-[18px] p-1.5'
              : 'rounded-[20px] p-1.5 sm:rounded-[24px] sm:p-2'
          }`}
        >
          <button
            type="button"
            onClick={() => onOpenProduct(product.slug)}
            aria-label={`View ${cleanTitle}`}
            className={`relative block aspect-square w-full overflow-hidden bg-[var(--card-bg)] ${
              compact ? 'rounded-[13px]' : 'rounded-[15px] sm:rounded-[18px]'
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
                      : 'group-hover:scale-106'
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
              <span className="absolute inset-x-0 bottom-0 bg-[#0A0A0A]/80 py-1 text-center text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-xs">
                Sold Out
              </span>
            )}
          </button>

          {/* Top-left Percentage Discount Badge ("30% off") */}
          {badgeText && (
            <span
              className={`pointer-events-none absolute rounded-full font-bold tracking-tight shadow-xs ${
                compact
                  ? 'left-3 top-3 px-2 py-0.5 text-[10px]'
                  : 'left-3 top-3 px-2.5 py-0.5 text-[10px] sm:left-3.5 sm:top-3.5 sm:px-2.5 sm:py-1 sm:text-[11px]'
              } ${
                isRedBadge
                  ? 'bg-[#DC2626] text-white'
                  : badgeOverride === 'BEST SELLER'
                    ? 'bg-[var(--header-solid)] text-[var(--accent-secondary)]'
                    : 'bg-[var(--accent-bright)] text-[var(--accent-ink)]'
              }`}
            >
              {badgeText}
            </span>
          )}

          {/* Top-right Minimal Wishlist Heart (+ desktop hover quick view/compare) */}
          {(onToggleWishlist || (!compact && (onQuickView || onToggleCompare))) && (
            <div
              className={`absolute z-10 flex flex-col gap-1.5 ${
                compact ? 'right-2.5 top-2.5' : 'right-3 top-3 sm:right-3.5 sm:top-3.5'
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
                  className={`flex items-center justify-center rounded-full shadow-xs transition-all duration-200 hover:scale-105 ${
                    compact ? 'h-7 w-7' : 'h-7 w-7 sm:h-8 sm:w-8'
                  } ${
                    isWishlisted
                      ? 'bg-white text-[#DC2626] ring-1 ring-[#DC2626]/20'
                      : 'bg-white/90 text-[#111111] ring-1 ring-black/8 hover:text-[#DC2626]'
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
                  className="hidden h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#111111] opacity-0 shadow-xs ring-1 ring-black/8 transition hover:bg-[#FFC107] hover:text-[#0A0A0A] group-hover:opacity-100 sm:flex sm:h-8 sm:w-8"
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
                  className={`hidden h-7 w-7 items-center justify-center rounded-full shadow-xs ring-1 transition sm:flex sm:h-8 sm:w-8 ${
                    isCompared
                      ? 'bg-[#0A0A0A] text-[#FFC107] opacity-100 ring-[#0A0A0A]'
                      : 'bg-white/90 text-[#111111] opacity-0 ring-black/8 hover:bg-[#FFC107] hover:text-[#0A0A0A] group-hover:opacity-100'
                  }`}
                >
                  <Scale className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          {/* Bottom-right Floating Circular "+" Quick Add-to-Cart Button ("After" signature control) */}
          <button
            type="button"
            disabled={!inStock}
            onClick={(e) => {
              e.stopPropagation();
              onAddToCart(product);
            }}
            aria-label={inStock ? `Add ${cleanTitle} to cart` : `${cleanTitle} sold out`}
            title={inStock ? 'Add to Cart' : 'Out of Stock'}
            className={`absolute z-10 flex items-center justify-center rounded-full shadow-[0_8px_18px_-4px_rgba(0,0,0,0.28)] ring-1 transition-all duration-200 hover:scale-105 active:scale-95 disabled:opacity-45 ${
              compact
                ? 'bottom-3 right-3 h-8 w-8'
                : 'bottom-3 right-3 h-8 w-8 sm:bottom-3.5 sm:right-3.5 sm:h-9 sm:w-9'
            } ${
              justAdded
                ? 'bg-[#10B981] text-white ring-[#10B981]'
                : 'bg-white text-[#111111] ring-black/8 hover:bg-[#FFC107] hover:text-[#0A0A0A] hover:ring-[#FFC107]'
            }`}
          >
            {justAdded ? (
              <Check className="h-4 w-4 stroke-[2.5]" />
            ) : (
              <Plus className="h-4 w-4 stroke-[2.25]" />
            )}
          </button>
        </div>
      </div>

      {/* Minimal Left-Aligned "After" Card Body */}
      <div
        className={`flex min-w-0 flex-1 flex-col overflow-hidden border border-[var(--card-border)] bg-[var(--card-bg)] shadow-xs transition-all duration-300 group-hover:border-[var(--accent-bright)]/55 ${
          compact
            ? 'rounded-[18px] px-3 pb-3 pt-8 sm:px-3.5 sm:pb-3.5 sm:pt-9'
            : 'rounded-[20px] px-3 pb-3.5 pt-9 text-left sm:rounded-[26px] sm:px-4 sm:pb-4.5 sm:pt-11'
        }`}
      >
        <button
          type="button"
          onClick={() => onOpenProduct(product.slug)}
          className={`line-clamp-2 w-full text-left font-medium leading-snug text-[var(--ink)] transition hover:text-[var(--accent-depth)] ${
            compact ? 'min-h-[2.3em] text-[12px] sm:text-[13px]' : 'min-h-[2.4em] text-[13px] sm:text-[15px]'
          }`}
        >
          {cleanTitle}
        </button>

        {/* Clean Price Line: Crimson bold sale price + muted strikethrough */}
        <div className="mt-1.5 flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5 sm:mt-2">
          <span
            className={`tabular-nums font-bold leading-tight ${
              hasSale ? 'text-[#DC2626]' : 'text-[var(--ink)]'
            } ${compact ? 'text-[13px] sm:text-[14px]' : 'text-[14px] sm:text-[16px]'}`}
          >
            {formatAED(product.effectivePriceFils)}
          </span>
          {hasSale && (
            <span
              className={`tabular-nums font-normal leading-tight text-[var(--ink-muted)] line-through ${
                compact ? 'text-[10px] sm:text-[11px]' : 'text-[11px] sm:text-[12px]'
              }`}
            >
              {formatAED(product.regularPriceFils)}
            </span>
          )}
        </div>

        {/* Real Rating Line (shown ONLY when real approved reviews exist) */}
        {hasRealRating && (
          <div className="mt-1 flex items-center gap-1 text-[11px] leading-none text-[var(--ink-secondary)] tabular-nums sm:mt-1.5 sm:text-xs">
            <Star className="h-3 w-3 shrink-0 fill-[#111111] text-[#111111] sm:h-3.5 sm:w-3.5" />
            <span className="font-semibold text-[var(--ink)]">{ratingAvg.toFixed(1)}</span>
            <span className="text-[var(--ink-muted)]">({ratingCount})</span>
          </div>
        )}
      </div>
    </article>
  );
}
