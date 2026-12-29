import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Minus,
  Plus,
  ShieldCheck,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { apiFetch, getVisitorSessionId, isStaticMode } from '../lib/api';
import { saveAbandonedCheckoutInFirebase } from '../lib/firebaseStore';
import {
  formatAED,
  formatAEDFull,
  type AbandonedCheckoutItem,
  type CartItem,
  type Order,
  type StoreSettings,
} from '../shared/types';

interface ServerQuote {
  items: Array<{
    productId: number;
    productTitle: string;
    productImage: string;
    variantId: number | null;
    variantName: string | null;
    bundleId: number | null;
    bundleLabel: string | null;
    packs: number;
    quantity: number;
    unitPriceFils: number;
    lineTotalFils: number;
    regularUnitPriceFils: number;
    bundleSavingsFils: number;
  }>;
  subtotalFils: number;
  bundleSavingsFils: number;
  discountFils: number;
  shippingFils: number;
  totalFils: number;
  couponCode: string | null;
  couponMessage: string | null;
  couponValid: boolean;
}

interface QuickCheckoutModalProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  settings: StoreSettings;
  onUpdatePacks: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onClearCart: () => void;
  onOrderPlaced: (order: Order) => void;
}

const UAE_EMIRATES = [
  'Dubai',
  'Abu Dhabi',
  'Sharjah',
  'Ajman',
  'Umm Al Quwain',
  'Ras Al Khaimah',
  'Fujairah',
] as const;

export function QuickCheckoutModal({
  open,
  onClose,
  items,
  settings,
  onUpdatePacks,
  onRemoveItem,
  onClearCart,
  onOrderPlaced,
}: QuickCheckoutModalProps) {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [emirate, setEmirate] = useState('');
  const [address, setAddress] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string>('');
  const [quote, setQuote] = useState<ServerQuote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  // Unique idempotency key per checkout session to block duplicate clicks
  const idempotencyRef = useRef<string>('');
  // Per-session abandoned checkout draft tracking (no reads needed, debounced writes)
  const abandonedIdRef = useRef<string>('');
  const abandonedCreatedRef = useRef<boolean>(false);
  const lastSavedSigRef = useRef<string>('');
  const abandonedInFlightRef = useRef<boolean>(false);

  useEffect(() => {
    if (open && !confirmedOrder) {
      const uid =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      idempotencyRef.current = uid;
      if (!abandonedIdRef.current) {
        abandonedIdRef.current = `ac-${uid}`;
        abandonedCreatedRef.current = false;
        lastSavedSigRef.current = '';
      }
      setError(null);
    }
    if (!open) {
      setConfirmedOrder(null);
      setError(null);
    }
  }, [open, confirmedOrder]);

  // Completely lock background page scrolling while the checkout modal is open (iOS, Android, tablet, desktop)
  useEffect(() => {
    if (!open) return;
    const scrollY = window.scrollY;
    const html = document.documentElement;
    const body = document.body;

    const prevHtmlOverflow = html.style.overflow;
    const prevHtmlOverscroll = html.style.overscrollBehavior;
    const prevHtmlScrollBehavior = html.style.scrollBehavior;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyPosition = body.style.position;
    const prevBodyTop = body.style.top;
    const prevBodyLeft = body.style.left;
    const prevBodyRight = body.style.right;
    const prevBodyWidth = body.style.width;
    const prevBodyOverscroll = body.style.overscrollBehavior;

    html.style.overflow = 'hidden';
    html.style.overscrollBehavior = 'none';
    body.style.overflow = 'hidden';
    body.style.overscrollBehavior = 'none';
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';

    return () => {
      html.style.overflow = prevHtmlOverflow;
      html.style.overscrollBehavior = prevHtmlOverscroll;
      body.style.overflow = prevBodyOverflow;
      body.style.overscrollBehavior = prevBodyOverscroll;
      body.style.position = prevBodyPosition;
      body.style.top = prevBodyTop;
      body.style.left = prevBodyLeft;
      body.style.right = prevBodyRight;
      body.style.width = prevBodyWidth;

      html.style.scrollBehavior = 'auto';
      window.scrollTo(0, scrollY);
      html.style.scrollBehavior = prevHtmlScrollBehavior;
    };
  }, [open]);

  const abandonedItems = useMemo<AbandonedCheckoutItem[]>(
    () =>
      items.slice(0, 20).map((it) => ({
        productId: it.productId,
        productTitle: it.title,
        productImage: it.imageUrl,
        variantName: it.variantName,
        bundleLabel: it.bundleLabel,
        packs: it.packs,
        lineTotalFils: it.lineTotalFils,
      })),
    [items],
  );

  const fallbackSubtotalForLead = useMemo(
    () => items.reduce((acc, it) => acc + it.lineTotalFils, 0),
    [items],
  );

  const saveDraftLead = useMemo(
    () => async (overrideStatus: 'abandoned' | 'recovered' = 'abandoned', orderNumber = '') => {
      if (isStaticMode()) return;
      const cleanName = fullName.trim();
      const cleanPhone = phone.trim();
      if (cleanName.length < 2 && cleanPhone.length < 5) return;
      if (!abandonedIdRef.current) {
        const uid =
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        abandonedIdRef.current = `ac-${uid}`;
      }
      const effectiveCoupon = (appliedCoupon || couponInput).trim().toUpperCase();
      const sub = quote ? quote.subtotalFils : fallbackSubtotalForLead;
      const itemCount = items.reduce((acc, it) => acc + Math.max(1, it.packs), 0);
      const sig = JSON.stringify([
        cleanName,
        cleanPhone,
        emirate.trim(),
        address.trim(),
        effectiveCoupon,
        sub,
        itemCount,
        abandonedItems.map((i) => `${i.productId}:${i.packs}:${i.lineTotalFils}`).join(','),
        overrideStatus,
        orderNumber,
      ]);
      if (sig === lastSavedSigRef.current) return;
      if (overrideStatus === 'abandoned' && abandonedInFlightRef.current) return;

      abandonedInFlightRef.current = true;
      const isNew = !abandonedCreatedRef.current;
      const ok = await saveAbandonedCheckoutInFirebase({
        checkoutId: abandonedIdRef.current,
        sessionId: getVisitorSessionId(),
        customerName: cleanName,
        customerPhone: cleanPhone,
        customerEmail: '',
        emirate: emirate.trim(),
        address: address.trim(),
        couponCode: effectiveCoupon,
        subtotalFils: sub,
        itemCount,
        items: abandonedItems,
        status: overrideStatus,
        recoveredOrderNumber: orderNumber,
        isNew,
      });
      abandonedInFlightRef.current = false;
      if (ok) {
        abandonedCreatedRef.current = true;
        lastSavedSigRef.current = sig;
      }
    },
    [fullName, phone, emirate, address, appliedCoupon, couponInput, quote, fallbackSubtotalForLead, items, abandonedItems],
  );

  // Debounced auto-save whenever shopper fills checkout info without submitting (2s debounce)
  useEffect(() => {
    if (!open || confirmedOrder || items.length === 0) return;
    const hasContact = fullName.trim().length >= 2 || phone.trim().length >= 5;
    if (!hasContact) return;
    const timer = window.setTimeout(() => {
      void saveDraftLead('abandoned');
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [open, confirmedOrder, items.length, fullName, phone, emirate, address, appliedCoupon, saveDraftLead]);

  const handleCloseWithCapture = () => {
    if (!confirmedOrder && items.length > 0) {
      void saveDraftLead('abandoned');
    }
    onClose();
  };

  // Escape key closes modal
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseWithCapture();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const quotePayload = useMemo(
    () =>
      items.map((it) => ({
        productId: it.productId,
        variantId: it.variantId,
        bundleId: it.bundleId,
        packs: it.packs,
      })),
    [items],
  );

  // Fetch authoritative server-side price/bundle/coupon calculation
  useEffect(() => {
    if (!open || confirmedOrder) return;
    if (quotePayload.length === 0 || isStaticMode()) {
      setQuote(null);
      setQuoting(false);
      return;
    }
    let cancelled = false;
    setQuoting(true);
    apiFetch<{ quote: ServerQuote }>('/api/checkout/quote', {
      method: 'POST',
      body: JSON.stringify({
        items: quotePayload,
        couponCode: appliedCoupon || null,
      }),
    })
      .then((res) => {
        if (!cancelled) {
          setQuote(res.quote);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to calculate total.');
        }
      })
      .finally(() => {
        if (!cancelled) setQuoting(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, confirmedOrder, quotePayload, appliedCoupon]);

  if (!open) return null;

  const handleApplyCoupon = () => {
    setAppliedCoupon(couponInput.trim().toUpperCase());
  };

  const handleRemoveCoupon = () => {
    setCouponInput('');
    setAppliedCoupon('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || items.length === 0) return;

    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();
    const cleanEmirate = emirate.trim();
    const cleanAddr = address.trim();

    if (cleanName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^\+?[\d\s\-()]{7,24}$/.test(cleanPhone)) {
      setError('Please enter a valid UAE phone number (e.g. 050 123 4567).');
      return;
    }
    if (!cleanEmirate) {
      setError('Please select your Emirate.');
      return;
    }
    if (!cleanAddr) {
      setError('Please enter your delivery address.');
      return;
    }

    const combinedAddress = `${cleanEmirate} — ${cleanAddr}`;

    const effectiveCoupon = (appliedCoupon || couponInput).trim().toUpperCase();
    if (effectiveCoupon && effectiveCoupon !== appliedCoupon) {
      setAppliedCoupon(effectiveCoupon);
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch<{ order: Order }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          customerName: cleanName,
          customerPhone: cleanPhone,
          deliveryAddress: combinedAddress,
          couponCode: effectiveCoupon || null,
          idempotencyKey: idempotencyRef.current,
          sessionId: getVisitorSessionId(),
          items: quotePayload,
        }),
      });
      setConfirmedOrder(res.order);
      if (abandonedCreatedRef.current && abandonedIdRef.current) {
        const recId = abandonedIdRef.current;
        const cleanName = fullName.trim();
        const cleanPhone = phone.trim();
        const effectiveCoupon = (appliedCoupon || couponInput).trim().toUpperCase();
        const sub = quote ? quote.subtotalFils : fallbackSubtotalForLead;
        const itemCount = items.reduce((acc, it) => acc + Math.max(1, it.packs), 0);
        void saveAbandonedCheckoutInFirebase({
          checkoutId: recId,
          sessionId: getVisitorSessionId(),
          customerName: cleanName,
          customerPhone: cleanPhone,
          customerEmail: '',
          emirate: emirate.trim(),
          address: address.trim(),
          couponCode: effectiveCoupon,
          subtotalFils: sub,
          itemCount,
          items: abandonedItems,
          status: 'recovered',
          recoveredOrderNumber: res.order.orderNumber,
          isNew: false,
        });
      }
      abandonedIdRef.current = '';
      abandonedCreatedRef.current = false;
      lastSavedSigRef.current = '';
      onOrderPlaced(res.order);
      onClearCart();
      setCouponInput('');
      setAppliedCoupon('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order could not be placed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const fallbackSubtotal = items.reduce((acc, it) => acc + it.lineTotalFils, 0);
  const displaySubtotal = quote ? quote.subtotalFils : fallbackSubtotal;
  const displayDiscount = quote ? quote.discountFils : 0;
  const displayShipping = quote ? quote.shippingFils : settings.shippingFeeFils;
  const displayTotal = quote ? quote.totalFils : Math.max(0, fallbackSubtotal + displayShipping);

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center overflow-hidden overscroll-contain bg-[#0A0A0A]/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-checkout-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleCloseWithCapture();
      }}
    >
      <div className="animate-modal-in flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-[var(--bg)] text-[var(--ink)] shadow-2xl sm:max-h-[90dvh] sm:rounded-3xl">
        {/* Header — Active Theme Header with Accent Border */}
        <div className="flex shrink-0 items-center justify-between border-b-2 border-[var(--accent-bright)] bg-[var(--header-solid)] px-4 py-4 text-white sm:px-5">
          <div className="min-w-0 pr-3">
            <h2 id="quick-checkout-title" className="font-editorial text-xl font-bold leading-tight text-white sm:text-2xl">
              {confirmedOrder ? 'Order Confirmed!' : 'Your Cart & COD Checkout'}
            </h2>
            {!confirmedOrder && (
              <p className="mt-0.5 text-xs font-medium text-[var(--accent-secondary)]">
                FREE Cash on Delivery · 3–5 Days · All 7 UAE Emirates
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleCloseWithCapture}
            aria-label="Close checkout"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/12 text-white transition hover:border-[var(--accent-bright)] hover:bg-[var(--accent-bright)] hover:text-[var(--accent-ink)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 [-webkit-overflow-scrolling:touch] sm:px-5">
          {confirmedOrder ? (
            <div className="py-4 text-center">
              <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-[#059669]">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <h3 className="font-editorial text-2xl font-bold text-[#0A0A0A] sm:text-3xl">
                Thank You, {confirmedOrder.customerName}!
              </h3>
              <p className="mt-1 text-sm font-medium text-[#475569]">
                Your Cash on Delivery order has been received and saved.
              </p>

              <div className="panel-3d mt-5 rounded-2xl p-4 text-left">
                <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">Order Number</div>
                    <div className="font-mono text-lg font-extrabold text-[var(--accent-depth)]">{confirmedOrder.orderNumber}</div>
                  </div>
                  <span className="rounded-lg bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-bold text-[var(--ink)] ring-1 ring-[var(--accent-bright)]">
                    {confirmedOrder.status}
                  </span>
                </div>

                <div className="mt-3 space-y-2 text-sm">
                  {confirmedOrder.items.map((it) => (
                    <div key={it.id} className="flex items-center justify-between gap-3">
                      <span className="text-[#334155]">
                        {it.quantity} × {it.productTitle}
                        {it.bundleLabel ? ` (${it.bundleLabel})` : ''}
                      </span>
                      <span className="tabular-nums font-bold">{formatAEDFull(it.lineTotalFils)}</span>
                    </div>
                  ))}
                  {confirmedOrder.discountFils > 0 && (
                    <div className="flex items-center justify-between text-[#059669]">
                      <span>Discount ({confirmedOrder.couponCode})</span>
                      <span className="tabular-nums font-bold">-{formatAEDFull(confirmedOrder.discountFils)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-[#475569]">
                    <span>Delivery</span>
                    <span className="font-bold text-[#059669]">
                      {confirmedOrder.shippingFils === 0 ? 'FREE' : formatAEDFull(confirmedOrder.shippingFils)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-200/80 pt-2 text-base font-extrabold text-[#0A0A0A]">
                    <span>Total to Pay on Delivery</span>
                    <span className="tabular-nums">{formatAEDFull(confirmedOrder.totalFils)}</span>
                  </div>
                </div>

                <div className="mt-4 rounded-xl bg-[#F4F6FA] p-3 text-xs text-[#334155]">
                  <div><strong>Phone:</strong> {confirmedOrder.customerPhone}</div>
                  <div className="mt-0.5"><strong>Address:</strong> {confirmedOrder.deliveryAddress}</div>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-[#F5B400]/15 bg-[#FAF9F6] p-3.5 text-center text-xs leading-relaxed text-[#0A0A0A]">
                Estimated delivery: <strong>3–5 business days</strong> across UAE · 7-day easy returns.
                Need help? Email{' '}
                <a
                  href={`mailto:${settings.contactEmail || 'Martdubaishop@gmail.com'}`}
                  className="font-bold underline"
                >
                  {settings.contactEmail || 'Martdubaishop@gmail.com'}
                </a>
                .
              </div>

              <button
                type="button"
                onClick={onClose}
                className="btn-3d mt-2.5 h-12 w-full rounded-2xl text-sm font-bold"
              >
                Continue Shopping
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-base font-bold text-[#475569]">Your cart is empty.</p>
              <button
                type="button"
                onClick={onClose}
                className="btn-3d mt-4 rounded-xl px-6 py-2.5 text-sm font-bold"
              >
                Browse Products
              </button>
            </div>
          ) : (
            <form id="quick-cod-form" onSubmit={handleSubmit} className="space-y-3.5">
              {/* Cart items summary */}
              <div className="space-y-2.5">
                {items.map((it) => {
                  const qItem = quote?.items.find(
                    (qi) => qi.productId === it.productId && qi.bundleId === it.bundleId && qi.variantId === it.variantId,
                  );
                  const lineTotal = qItem ? qItem.lineTotalFils : it.lineTotalFils;
                  const savings = qItem ? qItem.bundleSavingsFils : Math.max(0, it.regularTotalFils - it.lineTotalFils);
                  return (
                    <div key={it.key} className="flex items-center gap-3 rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] p-3 shadow-xs">
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[var(--surface-soft)] p-1">
                        {it.imageUrl ? (
                          <img
                            src={it.imageUrl}
                            alt={it.title}
                            className="h-full w-full rounded-lg object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <Tag className="h-5 w-5 text-[var(--ink-muted)]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-bold text-[var(--ink)]">{it.title}</div>
                        <div className="mt-0.5 truncate text-xs font-medium text-[var(--ink-secondary)]">
                          {it.bundleLabel ? it.bundleLabel : `${it.bundleQuantity} unit`}
                          {it.variantName ? ` · ${it.variantName}` : ''}
                        </div>
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="inline-flex items-center rounded-lg border border-[var(--ink-line)] bg-[var(--surface-soft)]">
                            <button
                              type="button"
                              onClick={() => onUpdatePacks(it.key, -1)}
                              aria-label="Decrease quantity"
                              className="flex h-7 w-7 items-center justify-center rounded-l-lg text-[var(--ink)] hover:bg-[var(--accent-soft)]"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-[26px] text-center text-xs font-bold text-[var(--ink)] tabular-nums">
                              {it.packs}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdatePacks(it.key, 1)}
                              aria-label="Increase quantity"
                              className="flex h-7 w-7 items-center justify-center rounded-r-lg text-[var(--ink)] hover:bg-[var(--accent-soft)]"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(it.key)}
                            aria-label="Remove item"
                            className="rounded-lg p-1 text-[var(--ink-muted)] transition hover:bg-red-50 hover:text-[var(--sale)]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="tabular-nums text-sm font-extrabold text-[var(--ink)]">{formatAEDFull(lineTotal)}</div>
                        {savings > 0 && (
                          <div className="mt-0.5 text-[11px] font-bold text-[var(--sale)]">
                            Save {formatAEDFull(savings)}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Coupon input */}
              <div className="panel-3d rounded-2xl p-3">
                <div className="flex items-center gap-2">
                  <Tag className="h-4 w-4 shrink-0 text-[var(--accent-depth)]" />
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (couponInput.trim()) handleApplyCoupon();
                      }
                    }}
                    placeholder="Coupon code (optional)"
                    className="h-9 flex-1 bg-transparent text-sm font-semibold uppercase tracking-wide outline-none placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-[var(--ink-muted)]"
                  />
                  {appliedCoupon ? (
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      className="rounded-lg bg-[var(--surface-soft)] px-3 py-1.5 text-xs font-bold text-[var(--ink)] hover:opacity-85"
                    >
                      Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      disabled={!couponInput.trim() || quoting}
                      className="rounded-lg bg-[var(--header-solid)] px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-[var(--accent-bright)] hover:text-[var(--accent-ink)] disabled:opacity-40"
                    >
                      Apply
                    </button>
                  )}
                </div>
                {quote?.couponMessage && (
                  <p className={`mt-1.5 text-xs font-semibold ${quote.couponValid ? 'text-[#059669]' : 'text-[var(--sale)]'}`}>
                    {quote.couponMessage}
                  </p>
                )}
              </div>

              {/* Delivery details with Emirates dropdown + unrestricted Address field */}
              <div className="space-y-3 rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] p-4 shadow-xs">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink)]">
                  Delivery Details <span className="text-[var(--sale)]">(Cash on Delivery)</span>
                </div>
                <div>
                  <label htmlFor="cod-name" className="mb-1 block text-xs font-bold text-[#334155]">
                    Full Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="cod-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Tariq Al Mansoori"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm font-medium outline-none transition focus:border-[#F5B400] focus:bg-white focus:ring-2 focus:ring-[#F5B400]/20"
                  />
                </div>
                <div>
                  <label htmlFor="cod-phone" className="mb-1 block text-xs font-bold text-[#334155]">
                    Phone Number <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="cod-phone"
                    type="tel"
                    required
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 050 123 4567"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm font-medium outline-none transition focus:border-[#F5B400] focus:bg-white focus:ring-2 focus:ring-[#F5B400]/20"
                  />
                </div>
                <div>
                  <label htmlFor="cod-emirate" className="mb-1 block text-xs font-bold text-[#334155]">
                    Emirate <span className="text-rose-600">*</span>
                  </label>
                  <select
                    id="cod-emirate"
                    required
                    value={emirate}
                    onChange={(e) => {
                      setEmirate(e.target.value);
                      if (error === 'Please select your Emirate.') setError(null);
                    }}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm font-medium text-[#0A0A0A] outline-none transition focus:border-[#F5B400] focus:bg-white focus:ring-2 focus:ring-[#F5B400]/20"
                  >
                    <option value="">Select your Emirate</option>
                    {UAE_EMIRATES.map((em) => (
                      <option key={em} value={em}>
                        {em}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="cod-address" className="mb-1 block text-xs font-bold text-[#334155]">
                    Delivery Address <span className="text-rose-600">*</span>
                  </label>
                  <textarea
                    id="cod-address"
                    required
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Enter your delivery address"
                    className="w-full resize-none rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-medium outline-none transition focus:border-[#F5B400] focus:bg-white focus:ring-2 focus:ring-[#F5B400]/20"
                  />
                </div>
              </div>

              {/* Trust strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200/70 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-800">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[#059669]" />
                  FREE Cash on Delivery ({formatAED(0)} fee)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Truck className="h-4 w-4 text-[#059669]" />
                  {displayShipping === 0 ? 'FREE Delivery' : `Delivery ${formatAEDFull(displayShipping)}`}
                </span>
              </div>

              {/* Totals */}
              <div className="panel-3d space-y-1.5 rounded-2xl px-4 py-3 text-sm">
                <div className="flex justify-between text-[#475569]">
                  <span>Subtotal</span>
                  <span className="tabular-nums font-bold text-[#0A0A0A]">{formatAEDFull(displaySubtotal)}</span>
                </div>
                {quote && quote.bundleSavingsFils > 0 && (
                  <div className="flex justify-between text-[#059669]">
                    <span>Bundle Savings</span>
                    <span className="tabular-nums font-bold">-{formatAEDFull(quote.bundleSavingsFils)}</span>
                  </div>
                )}
                {displayDiscount > 0 && (
                  <div className="flex justify-between text-[#059669]">
                    <span>Coupon Discount</span>
                    <span className="tabular-nums font-bold">-{formatAEDFull(displayDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#475569]">
                  <span>Delivery</span>
                  <span className="font-bold text-[#059669]">
                    {displayShipping === 0 ? `FREE (${formatAEDFull(0)})` : formatAEDFull(displayShipping)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200/80 pt-2 text-base font-extrabold text-[#0A0A0A]">
                  <span>Final Total</span>
                  <span className="tabular-nums">{formatAEDFull(displayTotal)}</span>
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700">
                  {error}
                </div>
              )}
            </form>
          )}
        </div>

        {/* Footer CTA */}
        {!confirmedOrder && items.length > 0 && (
          <div className="shrink-0 border-t border-[var(--ink-line)] bg-[var(--card-bg)] px-4 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.18)] sm:px-5">
            <button
              type="submit"
              form="quick-cod-form"
              disabled={submitting || quoting}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-bright)] text-sm font-black text-[var(--accent-ink)] shadow-md transition hover:bg-[var(--accent-hover)] disabled:opacity-55 sm:h-13 sm:text-base"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Confirming Order...
                </>
              ) : (
                <>
                  Confirm Order — <span className="tabular-nums">{formatAEDFull(displayTotal)}</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
