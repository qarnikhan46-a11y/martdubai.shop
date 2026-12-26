import { useEffect } from 'react';
import { Heart, ShoppingBag, ShoppingCart, Trash2, X } from 'lucide-react';
import { decodeHtmlEntities } from '../lib/text';
import { formatAEDFull, type Product } from '../shared/types';

interface WishlistDrawerProps {
  open: boolean;
  onClose: () => void;
  products: Product[];
  onRemove: (productId: number) => void;
  onClear: () => void;
  onOpenProduct: (slug: string) => void;
  onAddToCart: (product: Product, openCheckout?: boolean) => void;
}

export function WishlistDrawer({
  open,
  onClose,
  products,
  onRemove,
  onClear,
  onOpenProduct,
  onAddToCart,
}: WishlistDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const moveAllToCart = () => {
    products.forEach((p) => {
      const inStock = !p.trackInventory || p.stockQty > 0;
      if (inStock) onAddToCart(p, false);
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0A0A0A]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Saved Wishlist"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-md flex-col bg-[#F5F5F3] text-[#0A0A0A] shadow-2xl">
        {/* Crisp Jet Black Header with Gold Border */}
        <div className="flex items-center justify-between border-b-2 border-[#FFC107] bg-[#0A0A0A] px-4 py-4 text-white sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5 pr-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#DC2626] text-white">
              <Heart className="h-4 w-4 fill-current" />
            </span>
            <div className="min-w-0">
              <h2 className="font-editorial truncate text-xl font-bold leading-tight text-white">
                Saved Wishlist
              </h2>
              <p className="text-[11px] font-medium text-[#FFC107]">
                {products.length} {products.length === 1 ? 'item' : 'items'} saved on this device
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wishlist"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/12 text-white transition hover:border-[#FFC107] hover:bg-[#FFC107] hover:text-[#0A0A0A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4">
          {products.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#DC2626]/10 text-[#DC2626]">
                <Heart className="h-8 w-8" />
              </div>
              <p className="font-editorial mt-4 text-lg font-bold text-[#0A0A0A]">
                Your wishlist is empty
              </p>
              <p className="mt-1.5 max-w-[250px] text-xs leading-relaxed text-[#52525B]">
                Tap the heart icon on any product to save your favourites here for quick checkout later.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 rounded-full bg-[#FFC107] px-7 py-2.5 text-xs font-black text-[#0A0A0A] shadow-sm transition hover:bg-[#ffca28]"
              >
                Explore Store
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {products.map((p) => {
                const inStock = !p.trackInventory || p.stockQty > 0;
                const onSale = p.salePriceFils !== null && p.salePriceFils < p.regularPriceFils;
                const pct =
                  onSale && p.regularPriceFils > 0
                    ? Math.round(((p.regularPriceFils - p.effectivePriceFils) / p.regularPriceFils) * 100)
                    : 0;
                const title = decodeHtmlEntities(p.title);
                return (
                  <div
                    key={p.id}
                    className="flex items-start gap-3 rounded-2xl border border-black/8 bg-white p-3 shadow-xs"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onOpenProduct(p.slug);
                        onClose();
                      }}
                      className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#F5F5F3]"
                    >
                      {onSale && pct > 0 && (
                        <span className="absolute left-1 top-1 z-10 rounded-full bg-[#DC2626] px-1.5 py-0.5 text-[9px] font-black text-white">
                          -{pct}%
                        </span>
                      )}
                      {p.images[0]?.url ? (
                        <img
                          src={p.images[0].url}
                          alt={title}
                          className="h-full w-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <ShoppingBag className="h-6 w-6 text-[#71717A]" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => {
                          onOpenProduct(p.slug);
                          onClose();
                        }}
                        className="font-editorial line-clamp-2 text-left text-sm font-bold leading-snug text-[#0A0A0A] transition hover:text-[#B88400]"
                      >
                        {title}
                      </button>

                      <div className="mt-1 flex flex-wrap items-baseline gap-1.5">
                        <span className="tabular-nums text-sm font-extrabold text-[#0A0A0A]">
                          {formatAEDFull(p.effectivePriceFils)}
                        </span>
                        {onSale && (
                          <span className="tabular-nums text-xs text-[#71717A] line-through decoration-[#DC2626]/75">
                            {formatAEDFull(p.regularPriceFils)}
                          </span>
                        )}
                      </div>

                      <div className="mt-2.5 flex items-center gap-2">
                        <button
                          type="button"
                          disabled={!inStock}
                          onClick={() => onAddToCart(p, false)}
                          className="inline-flex h-8 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#FFC107] px-3 text-[11px] font-black text-[#0A0A0A] transition hover:bg-[#ffca28] disabled:opacity-45 sm:flex-initial sm:px-4"
                        >
                          <ShoppingCart className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{inStock ? 'Add to Cart' : 'Sold Out'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemove(p.id)}
                          aria-label={`Remove ${title} from wishlist`}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-black/12 bg-white text-[#71717A] transition hover:border-[#DC2626] hover:bg-red-50 hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        {products.length > 0 && (
          <div className="space-y-2 border-t border-black/10 bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={moveAllToCart}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#0A0A0A] text-xs font-extrabold text-white shadow-sm transition hover:bg-[#222222]"
            >
              <ShoppingCart className="h-4 w-4 text-[#FFC107]" />
              Move All In-Stock to Cart ({products.filter((p) => !p.trackInventory || p.stockQty > 0).length})
            </button>
            <button
              type="button"
              onClick={onClear}
              className="w-full rounded-full py-2 text-[11px] font-bold text-[#DC2626] transition hover:bg-red-50"
            >
              Clear Wishlist
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
