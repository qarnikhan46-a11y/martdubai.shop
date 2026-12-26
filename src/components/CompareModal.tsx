import { useEffect } from 'react';
import { CreditCard, Scale, ShoppingBag, ShoppingCart, Trash2, X } from 'lucide-react';
import { formatAEDFull, type Product } from '../shared/types';

interface CompareModalProps {
  open: boolean;
  onClose: () => void;
  products: Product[];
  onRemove: (productId: number) => void;
  onClear: () => void;
  onOpenProduct: (slug: string) => void;
  onAddToCart: (product: Product, openCheckout: boolean) => void;
}

export function CompareTray({
  products,
  onOpen,
  onRemove,
  onClear,
}: {
  products: Product[];
  onOpen: () => void;
  onRemove: (productId: number) => void;
  onClear: () => void;
}) {
  if (products.length === 0) return null;

  return (
    <div className="fixed bottom-4 left-3 z-40 flex max-w-[calc(100vw-72px)] items-center gap-2 rounded-2xl border border-white/15 bg-[#0A0A0A]/95 px-3 py-2 text-white shadow-2xl backdrop-blur-md sm:bottom-5 sm:left-5 sm:px-3.5">
      <Scale className="h-4 w-4 shrink-0 text-[#FFE07A]" />
      <div className="flex items-center gap-1.5">
        {products.map((p) => (
          <div
            key={p.id}
            className="group relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-0.5"
          >
            {p.images[0]?.url ? (
              <img
                src={p.images[0].url}
                alt={p.title}
                className="h-full w-full object-contain"
                referrerPolicy="no-referrer"
              />
            ) : (
              <ShoppingBag className="h-3.5 w-3.5 text-slate-400" />
            )}
            <button
              type="button"
              onClick={() => onRemove(p.id)}
              aria-label={`Remove ${p.title} from compare`}
              className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-[9px] text-white"
            >
              ×
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={onOpen}
        className="btn-3d whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-bold sm:px-3"
      >
        Compare ({products.length})
      </button>
      <button
        type="button"
        onClick={onClear}
        aria-label="Clear compare list"
        className="p-1 text-slate-400 hover:text-white"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function CompareModal({
  open,
  onClose,
  products,
  onRemove,
  onClear,
  onOpenProduct,
  onAddToCart,
}: CompareModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0A0A0A]/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Compare products side by side"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-modal-in flex max-h-[92svh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl bg-[#F5F5F3] text-[#0A0A0A] shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between border-b-2 border-[#FFC107] bg-[#0A0A0A] px-4 py-4 text-white sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Scale className="h-5 w-5 shrink-0 text-[#FFC107]" />
            <div className="min-w-0">
              <h2 className="font-editorial truncate text-lg font-bold leading-tight text-white">
                Compare Products
              </h2>
              <p className="text-[11px] font-medium text-[#FFC107]">
                Side-by-side comparison (up to 3 items)
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {products.length > 0 && (
              <button
                type="button"
                onClick={onClear}
                className="rounded-xl bg-white/12 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#DC2626]"
              >
                Clear All
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close comparison"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/12 text-white transition hover:border-[#FFC107] hover:bg-[#FFC107] hover:text-[#0A0A0A]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4 sm:p-5">
          {products.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-bold text-[#475569]">No products selected to compare.</p>
              <p className="mt-1 text-xs text-[#64748B]">
                Tap the scale icon on any product card to compare up to 3 items side by side.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-separate border-spacing-2 text-left text-xs">
                <thead>
                  <tr>
                    <th className="w-28 align-bottom p-2 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                      Feature
                    </th>
                    {products.map((p) => (
                      <th key={p.id} className="panel-3d rounded-2xl p-3 align-top">
                        <div className="relative flex flex-col">
                          <button
                            type="button"
                            onClick={() => onRemove(p.id)}
                            aria-label={`Remove ${p.title}`}
                            className="absolute right-0 top-0 rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onOpenProduct(p.slug);
                              onClose();
                            }}
                            className="stage-3d-pedestal mx-auto mb-2.5 flex h-24 w-24 items-center justify-center rounded-xl p-2"
                          >
                            {p.images[0]?.url ? (
                              <img
                                src={p.images[0].url}
                                alt={p.title}
                                className="h-full w-full object-contain"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <ShoppingBag className="h-8 w-8 text-slate-300" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onOpenProduct(p.slug);
                              onClose();
                            }}
                            className="line-clamp-2 text-left text-xs font-extrabold text-[#0A0A0A] hover:text-[#B88400]"
                          >
                            {p.title}
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="p-2 font-bold text-[#475569]">Price</td>
                    {products.map((p) => (
                      <td key={p.id} className="panel-3d rounded-xl p-3 tabular-nums text-sm font-extrabold text-[#F5B400]">
                        {formatAEDFull(p.effectivePriceFils)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-2 font-bold text-[#475569]">Discount</td>
                    {products.map((p) => {
                      const onSale = p.salePriceFils !== null && p.salePriceFils < p.regularPriceFils;
                      const pct =
                        onSale && p.regularPriceFils > 0
                          ? Math.round(((p.regularPriceFils - p.effectivePriceFils) / p.regularPriceFils) * 100)
                          : 0;
                      return (
                        <td key={p.id} className="panel-3d rounded-xl p-3 font-bold">
                          {pct > 0 ? (
                            <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[#E11D48]">-{pct}% OFF</span>
                          ) : (
                            <span className="text-[#94A3B8]">Standard</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="p-2 font-bold text-[#475569]">Category</td>
                    {products.map((p) => (
                      <td key={p.id} className="panel-3d rounded-xl p-3 font-semibold text-[#334155]">
                        {p.categoryName || 'General'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-2 font-bold text-[#475569]">Availability</td>
                    {products.map((p) => {
                      const inStock = !p.trackInventory || p.stockQty > 0;
                      return (
                        <td key={p.id} className="panel-3d rounded-xl p-3 font-bold">
                          <span className={inStock ? 'text-[#059669]' : 'text-rose-600'}>
                            {inStock
                              ? p.trackInventory
                                ? `In stock (${p.stockQty})`
                                : 'In stock'
                              : 'Sold Out'}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="p-2 font-bold text-[#475569]">Bundles</td>
                    {products.map((p) => (
                      <td key={p.id} className="panel-3d rounded-xl p-3 font-semibold text-[#334155]">
                        {p.bundles.filter((b) => b.isActive).length || 'Single pack'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-2 font-bold text-[#475569]">Options</td>
                    {products.map((p) => (
                      <td key={p.id} className="panel-3d rounded-xl p-3 font-semibold text-[#334155]">
                        {p.variants.filter((v) => v.isActive).length > 1
                          ? p.variants
                              .filter((v) => v.isActive)
                              .map((v) => v.name)
                              .join(', ')
                          : 'Standard'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-2 font-bold text-[#475569]">Action</td>
                    {products.map((p) => {
                      const inStock = !p.trackInventory || p.stockQty > 0;
                      return (
                        <td key={p.id} className="panel-3d rounded-xl p-3">
                          <div className="flex flex-col gap-1.5">
                            <button
                              type="button"
                              disabled={!inStock}
                              onClick={() => {
                                onAddToCart(p, true);
                                onClose();
                              }}
                              className="btn-3d inline-flex h-9 w-full items-center justify-center gap-1 rounded-lg text-[11px] font-bold disabled:opacity-45"
                            >
                              <CreditCard className="h-3.5 w-3.5" />
                              Buy Now (COD)
                            </button>
                            <button
                              type="button"
                              disabled={!inStock}
                              onClick={() => onAddToCart(p, false)}
                              className="btn-3d-soft inline-flex h-9 w-full items-center justify-center gap-1 rounded-lg text-[11px] font-bold disabled:opacity-45"
                            >
                              <ShoppingCart className="h-3 w-3 text-[#F5B400]" />
                              Add to Cart
                            </button>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
