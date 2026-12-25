import { useEffect } from 'react';
import { Heart, ShoppingBag, ShoppingCart, Trash2, X } from 'lucide-react';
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
      className="fixed inset-0 z-50 flex justify-end bg-[#0B132B]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Saved Wishlist"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-md flex-col bg-[#F4F6FA] text-[#0F172A] shadow-2xl">
        <div className="hero-stage-3d flex items-center justify-between px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <Heart className="h-5 w-5 fill-rose-400 text-rose-300" />
            <div>
              <h2 className="font-display text-lg font-extrabold leading-tight text-white">
                Saved Wishlist
              </h2>
              <p className="text-[11px] font-medium text-blue-200/90">
                {products.length} {products.length === 1 ? 'item' : 'items'} saved on this device
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wishlist"
            className="btn-3d-glass flex h-9 w-9 items-center justify-center rounded-xl"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {products.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-50 text-rose-400">
                <Heart className="h-8 w-8" />
              </div>
              <p className="mt-4 text-sm font-bold text-[#0F172A]">Your wishlist is empty</p>
              <p className="mt-1 max-w-[240px] text-xs text-[#64748B]">
                Tap the heart icon on any product to save it here for quick access later.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="btn-3d mt-5 rounded-xl px-6 py-2.5 text-xs font-bold"
              >
                Explore Store
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {products.map((p) => {
                const inStock = !p.trackInventory || p.stockQty > 0;
                const onSale = p.salePriceFils !== null && p.salePriceFils < p.regularPriceFils;
                return (
                  <div key={p.id} className="panel-3d flex items-center gap-3 rounded-2xl p-3">
                    <button
                      type="button"
                      onClick={() => {
                        onOpenProduct(p.slug);
                        onClose();
                      }}
                      className="stage-3d-pedestal flex h-18 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl p-1.5"
                    >
                      {p.images[0]?.url ? (
                        <img
                          src={p.images[0].url}
                          alt={p.title}
                          className="h-full w-full object-contain"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <ShoppingBag className="h-6 w-6 text-slate-300" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => {
                          onOpenProduct(p.slug);
                          onClose();
                        }}
                        className="line-clamp-2 text-left text-xs font-bold text-[#0F172A] hover:text-[#1D4ED8]"
                      >
                        {p.title}
                      </button>
                      <div className="mt-1 flex items-baseline gap-1.5">
                        <span className="tabular-nums text-sm font-extrabold text-[#1D4ED8]">
                          {formatAEDFull(p.effectivePriceFils)}
                        </span>
                        {onSale && (
                          <span className="tabular-nums text-[11px] text-[#94A3B8] line-through">
                            {formatAEDFull(p.regularPriceFils)}
                          </span>
                        )}
                      </div>
                      <div className="mt-2 flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={!inStock}
                          onClick={() => onAddToCart(p, false)}
                          className="btn-3d inline-flex h-8 items-center gap-1 rounded-lg px-3 text-[11px] font-bold disabled:opacity-45"
                        >
                          <ShoppingCart className="h-3 w-3" />
                          {inStock ? 'Add to Cart' : 'Sold Out'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemove(p.id)}
                          aria-label={`Remove ${p.title} from wishlist`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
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

        {products.length > 0 && (
          <div className="space-y-2 border-t border-slate-200/80 bg-white p-4">
            <button
              type="button"
              onClick={moveAllToCart}
              className="btn-3d flex h-11 w-full items-center justify-center gap-2 rounded-xl text-xs font-bold"
            >
              <ShoppingCart className="h-4 w-4" />
              Move All In-Stock to Cart ({products.filter((p) => !p.trackInventory || p.stockQty > 0).length})
            </button>
            <button
              type="button"
              onClick={onClear}
              className="w-full rounded-xl py-2 text-[11px] font-bold text-[#64748B] transition hover:text-rose-600"
            >
              Clear Wishlist
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
