import { useState } from 'react';
import { Loader2, PackageSearch, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatAEDFull, type OrderItem, type OrderStatus } from '../shared/types';

interface TrackedOrder {
  orderNumber: string;
  status: OrderStatus;
  createdAt: string;
  totalFils: number;
  subtotalFils: number;
  discountFils: number;
  shippingFils: number;
  paymentMethod: string;
  couponCode: string | null;
  items: OrderItem[];
  history: Array<{ toStatus: OrderStatus; createdAt: string }>;
}

const STATUS_BADGE: Record<string, string> = {
  Pending: 'bg-amber-100 text-amber-800',
  Confirmed: 'bg-[#FFF2C2] text-[#0A0A0A]',
  Processing: 'bg-indigo-100 text-indigo-800',
  Shipped: 'bg-amber-200 text-amber-950',
  'Out for Delivery': 'bg-cyan-100 text-cyan-800',
  Delivered: 'bg-emerald-100 text-emerald-800',
  Cancelled: 'bg-red-100 text-red-700',
  Failed: 'bg-rose-100 text-rose-800',
};

export function OrderTrackingModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrackedOrder | null>(null);

  if (!open) return null;

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const q = new URLSearchParams({
        orderNumber: orderNumber.trim(),
        phone: phone.trim(),
      });
      const res = await apiFetch<{ order: TrackedOrder }>(`/api/orders/track?${q.toString()}`);
      setResult(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order not found.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0A]/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-modal-in w-full max-w-md overflow-hidden rounded-3xl bg-[#F5F5F3] text-[#0A0A0A] shadow-2xl">
        <div className="flex items-center justify-between border-b-2 border-[#FFC107] bg-[#0A0A0A] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <PackageSearch className="h-5 w-5 text-[#FFC107]" />
            <h2 className="font-editorial text-xl font-bold leading-none text-white">Track Your Order</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order tracking"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/12 text-white transition hover:border-[#FFC107] hover:bg-[#FFC107] hover:text-[#0A0A0A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[80svh] overflow-y-auto p-5">
          <form onSubmit={handleTrack} className="panel-3d space-y-3 rounded-2xl p-4">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#334155]">Order Number</label>
              <input
                type="text"
                required
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
                placeholder="e.g. MDS-261223-4821"
                className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 font-mono text-sm font-bold uppercase outline-none transition focus:border-[#F5B400] focus:bg-white focus:ring-2 focus:ring-[#F5B400]/20"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#334155]">Phone Number</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 050 123 4567"
                className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm font-medium outline-none transition focus:border-[#F5B400] focus:bg-white focus:ring-2 focus:ring-[#F5B400]/20"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="btn-3d flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold disabled:opacity-50"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Check Status
            </button>
          </form>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700">
              {error}
            </div>
          )}

          {result && (
            <div className="panel-3d mt-5 rounded-2xl p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-extrabold text-[#F5B400]">{result.orderNumber}</span>
                <span className={`rounded-lg px-2.5 py-1 text-xs font-bold ${STATUS_BADGE[result.status] || 'bg-slate-100 text-slate-800'}`}>
                  {result.status}
                </span>
              </div>
              <div className="mt-3 space-y-1.5 border-t border-slate-200/80 pt-3 text-xs">
                {result.items.map((it) => (
                  <div key={it.id} className="flex justify-between text-[#334155]">
                    <span>{it.quantity} × {it.productTitle}</span>
                    <span className="tabular-nums font-bold text-[#0A0A0A]">{formatAEDFull(it.lineTotalFils)}</span>
                  </div>
                ))}
                <div className="flex justify-between border-t border-slate-200/80 pt-2 text-sm font-extrabold text-[#0A0A0A]">
                  <span>Total (COD)</span>
                  <span className="tabular-nums">{formatAEDFull(result.totalFils)}</span>
                </div>
              </div>
              {result.history.length > 0 && (
                <div className="mt-4 border-t border-slate-200/80 pt-3">
                  <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Status Timeline
                  </div>
                  <div className="space-y-2">
                    {result.history.map((h, i) => (
                      <div key={i} className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#0A0A0A]">{h.toStatus}</span>
                        <span className="text-[#64748B]">{new Date(h.createdAt).toLocaleString('en-AE')}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
