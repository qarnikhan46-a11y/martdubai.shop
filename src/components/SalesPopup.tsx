import { useEffect, useMemo, useState } from 'react';
import { Clock, MapPin, ShoppingBag, X } from 'lucide-react';
import { formatAED, type Product, type SalesPopupConfig } from '../shared/types';

interface SalesPopupProps {
  config?: SalesPopupConfig;
  products: Product[];
  hidden?: boolean;
  onOpenProduct: (slug: string) => void;
}

export function SalesPopup({ config, products, hidden = false, onOpenProduct }: SalesPopupProps) {
  const [dismissed, setDismissed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [visible, setVisible] = useState(false);

  const entries = useMemo(() => {
    if (!config?.enabled || !Array.isArray(config.items) || config.items.length === 0) return [];
    const byId = new Map<number, Product>();
    for (const p of products) {
      if (p.status === 'active') byId.set(p.id, p);
    }
    return config.items
      .map((item) => {
        const prod = byId.get(Number(item.productId));
        if (!prod) return null;
        return {
          product: prod,
          timeLabel: (item.timeLabel || 'Recently').trim(),
          badgeText: (item.badgeText || 'Popular Pick').trim(),
          location: (item.location || '').trim(),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [config, products]);

  // Strictly enforce minimum 9 seconds gap between popup displays
  const gapMs = Math.max(9, Math.round(Number(config?.intervalSeconds) || 10)) * 1000;
  const durationMs = Math.min(8, Math.max(4, Math.round(Number(config?.durationSeconds) || 5))) * 1000;

  useEffect(() => {
    if (dismissed || hidden || entries.length === 0) {
      setVisible(false);
      return;
    }

    let showTimer: number | null = null;
    let hideTimer: number | null = null;
    let cancelled = false;

    const scheduleNext = (delay: number) => {
      showTimer = window.setTimeout(() => {
        if (cancelled) return;
        setVisible(true);
        hideTimer = window.setTimeout(() => {
          if (cancelled) return;
          setVisible(false);
          setActiveIndex((prev) => (prev + 1) % entries.length);
          scheduleNext(gapMs);
        }, durationMs);
      }, delay);
    };

    // Wait briefly on initial page load before first card
    scheduleNext(3500);

    return () => {
      cancelled = true;
      if (showTimer !== null) window.clearTimeout(showTimer);
      if (hideTimer !== null) window.clearTimeout(hideTimer);
    };
  }, [dismissed, hidden, entries.length, gapMs, durationMs]);

  if (dismissed || hidden || !visible || entries.length === 0) return null;

  const current = entries[activeIndex % entries.length];
  if (!current) return null;

  const imgUrl = current.product.images?.[0]?.url || '';

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-sales-popup fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] left-3 z-40 w-[calc(100vw-1.5rem)] max-w-[325px] sm:left-4 lg:bottom-5 lg:left-5"
    >
      <div className="relative flex items-center gap-3 overflow-hidden rounded-2xl border border-black/10 bg-white p-2.5 pr-8 shadow-[0_18px_40px_-14px_rgba(0,0,0,0.32)]">
        {/* Subtle left theme accent bar */}
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-1"
          style={{ backgroundColor: 'var(--accent-bright)' }}
        />

        <button
          type="button"
          onClick={() => onOpenProduct(current.product.slug)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-black/6 bg-[var(--surface-soft)]">
            {imgUrl ? (
              <img
                src={imgUrl}
                alt={current.product.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <ShoppingBag className="h-5 w-5 text-slate-400" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="rounded px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide"
                style={{
                  backgroundColor: 'var(--accent-bright)',
                  color: 'var(--accent-ink)',
                }}
              >
                {current.badgeText}
              </span>
              {current.location && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-500">
                  <MapPin className="h-2.5 w-2.5" />
                  {current.location}
                </span>
              )}
            </div>
            <p className="mt-1 truncate text-xs font-extrabold text-[var(--ink)]">
              {current.product.title}
            </p>
            <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px]">
              <span className="font-black text-[var(--sale)] tabular-nums">
                {formatAED(current.product.effectivePriceFils)}
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-slate-500">
                <Clock className="h-2.5 w-2.5" />
                {current.timeLabel}
              </span>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Close popup"
          className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-800"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
