import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Loader2,
  MapPin,
  Minus,
  Pencil,
  Phone,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  User,
  X,
} from 'lucide-react';
import { apiFetch, getVisitorSessionId, isStaticMode } from '../lib/api';
import { saveAbandonedCheckoutInFirebase } from '../lib/firebaseStore';
import {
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

type CheckoutStep = 1 | 2 | 3;

const CHECKOUT_STEPS: Array<{ id: CheckoutStep; label: string }> = [
  { id: 1, label: 'Products' },
  { id: 2, label: 'Details' },
  { id: 3, label: 'Confirm' },
];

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
  const [step, setStep] = useState<CheckoutStep>(1);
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
      setStep(1);
    }
    if (!open) {
      setConfirmedOrder(null);
      setError(null);
      setStep(1);
    }
  }, [open, confirmedOrder]);

  // Completely lock background page scrolling while checkout modal is open (iOS, Android, tablet, desktop)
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

  const validateDetails = (): boolean => {
    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();
    const cleanEmirate = emirate.trim();
    const cleanAddr = address.trim();

    if (cleanName.length < 2) {
      setError('Please enter your full name.');
      return false;
    }
    if (!/^\+?[\d\s\-()]{7,24}$/.test(cleanPhone)) {
      setError('Please enter a valid UAE phone number (e.g. 050 123 4567).');
      return false;
    }
    if (!cleanEmirate) {
      setError('Please select your Emirate.');
      return false;
    }
    if (!cleanAddr) {
      setError('Please enter your delivery address.');
      return false;
    }
    setError(null);
    return true;
  };

  const goToStep = (target: CheckoutStep) => {
    if (target === 1) {
      setError(null);
      setStep(1);
      return;
    }
    if (target === 2) {
      setError(null);
      setStep(2);
      return;
    }
    if (target === 3) {
      if (validateDetails()) {
        setStep(3);
      } else {
        setStep(2);
      }
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (submitting || items.length === 0) return;

    if (!validateDetails()) {
      setStep(2);
      return;
    }

    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();
    const cleanEmirate = emirate.trim();
    const cleanAddr = address.trim();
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
        const sub = quote ? quote.subtotalFils : fallbackSubtotalForLead;
        const itemCount = items.reduce((acc, it) => acc + Math.max(1, it.packs), 0);
        void saveAbandonedCheckoutInFirebase({
          checkoutId: recId,
          sessionId: getVisitorSessionId(),
          customerName: cleanName,
          customerPhone: cleanPhone,
          customerEmail: '',
          emirate: cleanEmirate,
          address: cleanAddr,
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
  const totalUnits = items.reduce((acc, it) => acc + it.packs * it.bundleQuantity, 0);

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
      <div className="animate-modal-in flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-[var(--bg)] text-[var(--ink)] shadow-2xl sm:max-h-[90dvh] sm:rounded-3xl">
        {/* Header + 3-Step Indicator */}
        <div className="shrink-0 border-b-2 border-[var(--accent-bright)] bg-[var(--header-solid)] px-4 pb-3 pt-3.5 text-white sm:px-5">
          <div className="flex items-center justify-between gap-3">
            <h2 id="quick-checkout-title" className="font-editorial truncate text-lg font-bold leading-tight text-white sm:text-xl">
              {confirmedOrder ? 'Order Confirmed!' : 'COD Checkout'}
            </h2>
            <button
              type="button"
              onClick={handleCloseWithCapture}
              aria-label="Close checkout"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/12 text-white transition hover:border-[var(--accent-bright)] hover:bg-[var(--accent-bright)] hover:text-[var(--accent-ink)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 3-Step Progress Switcher */}
          {!confirmedOrder && items.length > 0 && (
            <div className="mt-3 grid grid-cols-3 gap-1.5" role="tablist" aria-label="Checkout steps">
              {CHECKOUT_STEPS.map((s) => {
                const isActive = step === s.id;
                const isCompleted = step > s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => goToStep(s.id)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-[11px] font-bold transition ${
                      isActive
                        ? 'bg-[var(--accent-bright)] text-[var(--accent-ink)]'
                        : isCompleted
                          ? 'bg-white/15 text-white hover:bg-white/25'
                          : 'bg-white/8 text-white/60 hover:bg-white/12 hover:text-white/85'
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-black ${
                        isActive
                          ? 'bg-[#0A0A0A] text-[#FFC107]'
                          : isCompleted
                            ? 'bg-emerald-400 text-[#0A0A0A]'
                            : 'bg-white/15 text-white/75'
                      }`}
                    >
                      {isCompleted ? <Check className="h-2.5 w-2.5 stroke-[3]" /> : s.id}
                    </span>
                    <span className="truncate">{s.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Body — Compact per-step layout designed to fit without scrolling */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3.5 [-webkit-overflow-scrolling:touch] sm:px-5 sm:py-4">
          {confirmedOrder ? (
            <div className="py-2 text-center">
              <div className="mx-auto mb-2.5 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-[#059669]">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h3 className="font-editorial text-2xl font-bold text-[#0A0A0A]">
                Thank You, {confirmedOrder.customerName}!
              </h3>
              <p className="mt-1 text-xs font-medium text-[#475569] sm:text-sm">
                Your Cash on Delivery order has been saved.
              </p>

              <div className="panel-3d mt-4 rounded-2xl p-3.5 text-left">
                <div className="flex items-center justify-between border-b border-slate-200/80 pb-2.5">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">Order Number</div>
                    <div className="font-mono text-base font-extrabold text-[var(--accent-depth)]">{confirmedOrder.orderNumber}</div>
                  </div>
                  <span className="rounded-lg bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink)] ring-1 ring-[var(--accent-bright)]">
                    {confirmedOrder.status}
                  </span>
                </div>

                <div className="mt-2.5 space-y-1.5 text-xs sm:text-sm">
                  {confirmedOrder.items.slice(0, 4).map((it) => (
                    <div key={it.id} className="flex items-center justify-between gap-2">
                      <span className="truncate text-[#334155]">
                        {it.quantity} × {it.productTitle}
                      </span>
                      <span className="shrink-0 tabular-nums font-bold">{formatAEDFull(it.lineTotalFils)}</span>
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
                  <div className="flex items-center justify-between border-t border-slate-200/80 pt-2 text-sm font-extrabold text-[#0A0A0A] sm:text-base">
                    <span>Total on Delivery</span>
                    <span className="tabular-nums">{formatAEDFull(confirmedOrder.totalFils)}</span>
                  </div>
                </div>

                <div className="mt-3 rounded-xl bg-[#F4F6FA] p-2.5 text-xs text-[#334155]">
                  <div><strong>Phone:</strong> {confirmedOrder.customerPhone}</div>
                  <div className="mt-0.5 truncate"><strong>Address:</strong> {confirmedOrder.deliveryAddress}</div>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="btn-3d mt-4 h-11 w-full rounded-full text-sm font-bold"
              >
                Continue Shopping
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-10 text-center">
              <ShoppingBag className="mx-auto mb-2.5 h-9 w-9 text-slate-300" />
              <p className="text-base font-bold text-[#475569]">Your cart is empty.</p>
              <button
                type="button"
                onClick={onClose}
                className="btn-3d mt-4 rounded-full px-6 py-2.5 text-sm font-bold"
              >
                Browse Products
              </button>
            </div>
          ) : (
            <form id="quick-cod-form" onSubmit={handleSubmit} className="space-y-3">
              {/* STEP 1: PRODUCTS + COUPON + TOTALS */}
              {step === 1 && (
                <>
                  <div className="max-h-[250px] space-y-2 overflow-y-auto pr-0.5 [-webkit-overflow-scrolling:touch] sm:max-h-[290px]">
                    {items.map((it) => {
                      const qItem = quote?.items.find(
                        (qi) => qi.productId === it.productId && qi.bundleId === it.bundleId && qi.variantId === it.variantId,
                      );
                      const lineTotal = qItem ? qItem.lineTotalFils : it.lineTotalFils;
                      const savings = qItem ? qItem.bundleSavingsFils : Math.max(0, it.regularTotalFils - it.lineTotalFils);
                      return (
                        <div key={it.key} className="flex items-center gap-2.5 rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] p-2.5 shadow-xs">
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[var(--surface-soft)]">
                            {it.imageUrl ? (
                              <img
                                src={it.imageUrl}
                                alt={it.title}
                                className="h-full w-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <Tag className="h-4 w-4 text-[var(--ink-muted)]" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-bold text-[var(--ink)] sm:text-sm">{it.title}</div>
                            <div className="mt-0.5 flex items-center gap-2">
                              <div className="inline-flex items-center rounded-lg border border-[var(--ink-line)] bg-[var(--surface-soft)]">
                                <button
                                  type="button"
                                  onClick={() => onUpdatePacks(it.key, -1)}
                                  aria-label="Decrease quantity"
                                  className="flex h-6 w-6 items-center justify-center rounded-l-lg text-[var(--ink)] hover:bg-[var(--accent-soft)]"
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                                <span className="min-w-[22px] text-center text-[11px] font-bold text-[var(--ink)] tabular-nums">
                                  {it.packs}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onUpdatePacks(it.key, 1)}
                                  aria-label="Increase quantity"
                                  className="flex h-6 w-6 items-center justify-center rounded-r-lg text-[var(--ink)] hover:bg-[var(--accent-soft)]"
                                >
                                  <Plus className="h-3 w-3" />
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => onRemoveItem(it.key)}
                                aria-label="Remove item"
                                className="rounded-lg p-1 text-[var(--ink-muted)] transition hover:bg-red-50 hover:text-[var(--sale)]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <div className="tabular-nums text-xs font-extrabold text-[var(--ink)] sm:text-sm">{formatAEDFull(lineTotal)}</div>
                            {savings > 0 && (
                              <div className="text-[10px] font-bold text-[var(--sale)]">
                                Save {formatAEDFull(savings)}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Coupon Code Input inside Step 1 */}
                  <div className="panel-3d rounded-2xl p-2.5">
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
                        className="h-8 flex-1 bg-transparent text-xs font-semibold uppercase tracking-wide outline-none placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-[var(--ink-muted)] sm:text-sm"
                      />
                      {appliedCoupon ? (
                        <button
                          type="button"
                          onClick={handleRemoveCoupon}
                          className="rounded-lg bg-[var(--surface-soft)] px-3 py-1.5 text-[11px] font-bold text-[var(--ink)] hover:opacity-85"
                        >
                          Remove
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleApplyCoupon}
                          disabled={!couponInput.trim() || quoting}
                          className="rounded-lg bg-[var(--header-solid)] px-3.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-[var(--accent-bright)] hover:text-[var(--accent-ink)] disabled:opacity-40"
                        >
                          Apply
                        </button>
                      )}
                    </div>
                    {quote?.couponMessage && (
                      <p className={`mt-1 text-[11px] font-semibold ${quote.couponValid ? 'text-[#059669]' : 'text-[var(--sale)]'}`}>
                        {quote.couponMessage}
                      </p>
                    )}
                  </div>

                  {/* Compact Totals */}
                  <div className="panel-3d space-y-1 rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm">
                    <div className="flex justify-between text-[#475569]">
                      <span>Subtotal ({totalUnits} {totalUnits === 1 ? 'item' : 'items'})</span>
                      <span className="tabular-nums font-bold text-[#0A0A0A]">{formatAEDFull(displaySubtotal)}</span>
                    </div>
                    {displayDiscount > 0 && (
                      <div className="flex justify-between text-[#059669]">
                        <span>Coupon Discount</span>
                        <span className="tabular-nums font-bold">-{formatAEDFull(displayDiscount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-[#475569]">
                      <span>Delivery</span>
                      <span className="tabular-nums font-bold text-[#059669]">
                        {displayShipping === 0 ? 'FREE' : formatAEDFull(displayShipping)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-slate-200/80 pt-1.5 text-sm font-extrabold text-[#0A0A0A] sm:text-base">
                      <span>Total</span>
                      <span className="tabular-nums">{formatAEDFull(displayTotal)}</span>
                    </div>
                  </div>
                </>
              )}

              {/* STEP 2: DELIVERY DETAILS (NO EMAIL FIELD) */}
              {step === 2 && (
                <div className="space-y-3 rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] p-4 shadow-xs">
                  <div>
                    <label htmlFor="cod-name" className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[#334155]">
                      <User className="h-3.5 w-3.5 text-[#B88400]" />
                      Full Name <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="cod-name"
                      type="text"
                      required
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (error === 'Please enter your full name.') setError(null);
                      }}
                      placeholder="e.g. Tariq Al Mansoori"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm font-medium outline-none transition focus:border-[#F5B400] focus:bg-white focus:ring-2 focus:ring-[#F5B400]/20 sm:h-11"
                    />
                  </div>
                  <div>
                    <label htmlFor="cod-phone" className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[#334155]">
                      <Phone className="h-3.5 w-3.5 text-[#B88400]" />
                      Phone Number <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="cod-phone"
                      type="tel"
                      required
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        if (error?.includes('phone')) setError(null);
                      }}
                      placeholder="e.g. 050 123 4567"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm font-medium outline-none transition focus:border-[#F5B400] focus:bg-white focus:ring-2 focus:ring-[#F5B400]/20 sm:h-11"
                    />
                  </div>
                  <div>
                    <label htmlFor="cod-emirate" className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[#334155]">
                      <MapPin className="h-3.5 w-3.5 text-[#B88400]" />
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
                      className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm font-medium text-[#0A0A0A] outline-none transition focus:border-[#F5B400] focus:bg-white focus:ring-2 focus:ring-[#F5B400]/20 sm:h-11"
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
                      onChange={(e) => {
                        setAddress(e.target.value);
                        if (error === 'Please enter your delivery address.') setError(null);
                      }}
                      placeholder="Building / Villa, Street, Area"
                      className="w-full resize-none rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2 text-sm font-medium outline-none transition focus:border-[#F5B400] focus:bg-white focus:ring-2 focus:ring-[#F5B400]/20"
                    />
                  </div>
                </div>
              )}

              {/* STEP 3: REVIEW & CONFIRM ORDER */}
              {step === 3 && (
                <div className="space-y-3">
                  {/* Customer Delivery Summary Card */}
                  <div className="rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] p-3.5 shadow-xs">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
                        Delivering To
                      </span>
                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#B88400] hover:underline"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </button>
                    </div>
                    <div className="text-sm font-bold text-[#0A0A0A]">{fullName.trim()}</div>
                    <div className="mt-0.5 text-xs font-medium text-[#475569]">{phone.trim()}</div>
                    <div className="mt-0.5 text-xs text-[#475569]">
                      {emirate.trim()} — {address.trim()}
                    </div>
                  </div>

                  {/* Items Quick Preview */}
                  <div className="rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] p-3.5 shadow-xs">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
                        Items ({totalUnits})
                      </span>
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#B88400] hover:underline"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </button>
                    </div>
                    <div className="space-y-1.5 text-xs">
                      {items.slice(0, 3).map((it) => {
                        const qItem = quote?.items.find(
                          (qi) => qi.productId === it.productId && qi.bundleId === it.bundleId && qi.variantId === it.variantId,
                        );
                        return (
                          <div key={it.key} className="flex items-center justify-between gap-2">
                            <span className="truncate text-[#334155]">
                              {it.packs} × {it.title}
                            </span>
                            <span className="shrink-0 tabular-nums font-bold text-[#0A0A0A]">
                              {formatAEDFull(qItem ? qItem.lineTotalFils : it.lineTotalFils)}
                            </span>
                          </div>
                        );
                      })}
                      {items.length > 3 && (
                        <div className="text-[11px] font-medium text-[var(--ink-muted)]">
                          +{items.length - 3} more {items.length - 3 === 1 ? 'product' : 'products'}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Payment & Final Total */}
                  <div className="panel-3d space-y-1.5 rounded-2xl px-4 py-3 text-xs sm:text-sm">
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
                        <span>Coupon Discount ({appliedCoupon})</span>
                        <span className="tabular-nums font-bold">-{formatAEDFull(displayDiscount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-[#475569]">
                      <span>Delivery</span>
                      <span className="tabular-nums font-bold text-[#059669]">
                        {displayShipping === 0 ? 'FREE' : formatAEDFull(displayShipping)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-slate-200/80 pt-2 text-base font-extrabold text-[#0A0A0A]">
                      <span>Final Total</span>
                      <span className="tabular-nums">{formatAEDFull(displayTotal)}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200/70 bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-800">
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
                      Pay Cash on Delivery
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Truck className="h-3.5 w-3.5 text-[#059669]" />
                      3–5 Days UAE
                    </span>
                  </div>
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700">
                  {error}
                </div>
              )}
            </form>
          )}
        </div>

        {/* Sticky Safe-Area Footer Navigation */}
        {!confirmedOrder && items.length > 0 && (
          <div className="shrink-0 border-t border-[var(--ink-line)] bg-[var(--card-bg)] px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.18)] sm:px-5">
            {step === 1 && (
              <button
                type="button"
                onClick={() => goToStep(2)}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-bright)] text-sm font-black text-[var(--accent-ink)] shadow-md transition hover:bg-[var(--accent-hover)]"
              >
                Next: Delivery Details
                <ArrowRight className="h-4 w-4" />
              </button>
            )}

            {step === 2 && (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className="inline-flex h-12 shrink-0 items-center justify-center gap-1 rounded-full border border-black/15 bg-white px-4 text-xs font-bold text-[#0A0A0A] transition hover:bg-[#F3F4F6]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => goToStep(3)}
                  className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[var(--accent-bright)] text-sm font-black text-[var(--accent-ink)] shadow-md transition hover:bg-[var(--accent-hover)]"
                >
                  Next: Confirm Order
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}

            {step === 3 && (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => goToStep(2)}
                  disabled={submitting}
                  className="inline-flex h-12 shrink-0 items-center justify-center gap-1 rounded-full border border-black/15 bg-white px-4 text-xs font-bold text-[#0A0A0A] transition hover:bg-[#F3F4F6] disabled:opacity-50"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </button>
                <button
                  type="submit"
                  form="quick-cod-form"
                  disabled={submitting || quoting}
                  className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[var(--accent-bright)] text-sm font-black text-[var(--accent-ink)] shadow-md transition hover:bg-[var(--accent-hover)] disabled:opacity-55"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Confirming...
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
        )}
      </div>
    </div>
  );
}
