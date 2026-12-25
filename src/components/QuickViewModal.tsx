import { useEffect, useState } from 'react';
import {
  Check,
  ExternalLink,
  Heart,
  MessageCircle,
  Scale,
  ShoppingBag,
  ShoppingCart,
  X,
  Zap,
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
import { getLowStockLabel } from './UrgencyBar';

interface QuickViewModalProps {
  product: Product | null;
  settings: StoreSettings;
  isWishlisted: boolean;
  isCompared: boolean;
  onClose: () => void;
  onToggleWishlist: (productId: number) => void;
  onToggleCompare: (productId: number) => void;
  onOpenFullProduct: (slug: string) => void;
  onAddSelection: (payload: {
    product: Product;
    variant: ProductVariant | null;
    bundle: BundleOffer | null;
    openCheckout: boolean;
  }) => void;
}

export function QuickViewModal({
  product,
  settings,
  isWishlisted,
  isCompared,
  onClose,
  onToggleWishlist,
  onToggleCompare,
  onOpenFullProduct,
  onAddSelection,
}: QuickViewModalProps) {
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [selectedBundleId, setSelectedBundleId] = useState<number | null>(null);

  useEffect(() => {
    if (!product) return;
    const activeBundles = product.bundles.filter((b) => b.isActive);
    const defaultBundle = activeBundles.find((b) => b.isPopular) || activeBundles[0] || null;
    setSelectedBundleId(defaultBundle?.id ?? null);
    setSelectedVariantId(product.variants.find((v) => v.isActive)?.id ?? null);
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [product, onClose]);

  if (!product) return null;

  const activeVariants = product.variants.filter((v) => v.isActive);
  const activeBundles = product.bundles.filter((b) => b.isActive);
  const selectedVariant = activeVariants.find((v) => v.id === selectedVariantId) || null;
  const selectedBundle = activeBundles.find((b) => b.id === selectedBundleId) || null;

  const unitPrice = selectedVariant ? selectedVariant.priceFils : product.effectivePriceFils;
  const currentTotal = selectedBundle ? selectedBundle.totalPriceFils : unitPrice;
  const currentQty = selectedBundle ? selectedBundle.quantity : 1;
  const inStock = !product.trackInventory || product.stockQty >= currentQty;
  const onSale = product.salePriceFils !== null && product.salePriceFils < product.regularPriceFils;
  const lowStock = getLowStockLabel(product);

  const waMessage = [
    `Hello ${settings.storeName}, I want to order:`,
    `• Product: ${product.title}`,
    selectedVariant ? `• Option: ${selectedVariant.name}` : null,
    selectedBundle ? `• Bundle: ${selectedBundle.label}` : null,
    `• Total: ${formatAEDFull(currentTotal)} (Cash on Delivery)`,
    `• Link: ${window.location.href}`,
  ]
    .filter(Boolean)
    .join('\n');
  const waHref =
    buildWhatsAppUrl(settings.whatsapp.phone, waMessage) ||
    `https://wa.me/?text=${encodeURIComponent(waMessage)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B132B]/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view ${product.title}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-modal-in relative flex max-h-[92svh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-[#F4F6FA] text-[#0F172A] shadow-2xl sm:grid sm:grid-cols-12 sm:rounded-3xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick view"
          className="btn-3d-soft absolute right-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-xl"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Image side */}
        <div className="stage-3d-pedestal relative flex aspect-[4/3] items-center justify-center p-6 sm:col-span-5 sm:aspect-auto sm:min-h-[340px]">
          {onSale && (
            <span className="absolute left-3 top-3 rounded-md bg-[#E11D48] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              Sale
            </span>
          )}
          {product.images[0]?.url ? (
            <img
              src={product.images[0].url}
              alt={product.title}
              className="max-h-56 w-full object-contain sm:max-h-72"
              referrerPolicy="no-referrer"
            />
          ) : (
            <ShoppingBag className="h-14 w-14 text-slate-300" />
          )}
        </div>

        {/* Details side */}
        <div className="flex flex-1 flex-col overflow-y-auto bg-white p-5 sm:col-span-7 sm:p-6">
          <div className="pr-8">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
              {product.categoryName || settings.storeName}
            </div>
            <h2 className="mt-1 font-display text-xl font-extrabold leading-snug text-[#0F172A] sm:text-2xl">
              {product.title}
            </h2>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <span className={`tabular-nums text-2xl font-extrabold ${onSale && !selectedBundle ? 'text-[#E11D48]' : 'text-[#0F172A]'}`}>
              {formatAEDFull(currentTotal)}
            </span>
            {onSale && !selectedBundle && (
              <>
                <span className="tabular-nums text-sm text-[#94A3B8] line-through">
                  {formatAEDFull(product.regularPriceFils)}
                </span>
                <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-extrabold text-[#E11D48]">
                  Save {formatAEDFull(product.regularPriceFils - product.effectivePriceFils)}
                </span>
              </>
            )}
            <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-[#059669]">
              {inStock ? 'In stock' : 'Out of stock'}
            </span>
            {lowStock && (
              <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                {lowStock}
              </span>
            )}
          </div>

          {(product.shortDesc || product.description) && (
            <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-[#475569] sm:text-sm">
              {product.shortDesc || product.description}
            </p>
          )}

          {activeVariants.length > 1 && (
            <div className="mt-4">
              <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Option
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeVariants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVariantId(v.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      selectedVariantId === v.id ? 'btn-3d' : 'btn-3d-soft'
                    }`}
                  >
                    {v.name} · {formatAED(v.priceFils)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeBundles.length > 0 && (
            <div className="mt-4 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Bundle Offer
              </div>
              {activeBundles.slice(0, 3).map((b) => {
                const selected = selectedBundleId === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBundleId(b.id)}
                    className={`flex w-full items-center justify-between rounded-xl border-2 px-3 py-2 text-left text-xs transition ${
                      selected
                        ? 'border-[#1D4ED8] bg-blue-50/70'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <span className="flex items-center gap-2 font-bold text-[#0F172A]">
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                          selected ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white' : 'border-slate-300'
                        }`}
                      >
                        {selected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                      </span>
                      {b.label}
                    </span>
                    <span className="tabular-nums font-extrabold text-[#0F172A]">
                      {formatAEDFull(b.totalPriceFils)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!inStock}
              onClick={() => {
                onAddSelection({
                  product,
                  variant: selectedVariant,
                  bundle: selectedBundle,
                  openCheckout: true,
                });
                onClose();
              }}
              className="btn-3d flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold disabled:opacity-45 sm:text-sm"
            >
              <Zap className="h-4 w-4" />
              Buy Now (COD)
            </button>
            <button
              type="button"
              disabled={!inStock}
              onClick={() => {
                onAddSelection({
                  product,
                  variant: selectedVariant,
                  bundle: selectedBundle,
                  openCheckout: false,
                });
                onClose();
              }}
              className="btn-3d-soft flex h-11 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold disabled:opacity-45"
            >
              <ShoppingCart className="h-4 w-4 text-[#1D4ED8]" />
              Add to Cart
            </button>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-3 text-xs font-bold text-white shadow-sm transition hover:bg-[#1fb959]"
            >
              <MessageCircle className="h-4 w-4" />
              Order on WhatsApp
            </a>
            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
              className={`btn-3d-soft flex h-10 w-10 items-center justify-center rounded-xl ${
                isWishlisted ? 'text-rose-600' : ''
              }`}
            >
              <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-rose-500 text-rose-500' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => onToggleCompare(product.id)}
              aria-label={isCompared ? 'Remove from compare' : 'Add to compare'}
              className={`btn-3d-soft flex h-10 w-10 items-center justify-center rounded-xl ${
                isCompared ? 'ring-2 ring-[#1D4ED8]' : ''
              }`}
            >
              <Scale className={`h-4 w-4 ${isCompared ? 'text-[#1D4ED8]' : ''}`} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onOpenFullProduct(product.slug);
              onClose();
            }}
            className="mt-4 inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#1D4ED8] hover:underline"
          >
            View Full Product Details &amp; Zoom
            <ExternalLink className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
