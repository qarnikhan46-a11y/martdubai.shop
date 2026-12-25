import { useEffect } from 'react';
import { Printer, X } from 'lucide-react';
import {
  formatAEDFull,
  getActiveCurrencyLabel,
  type Order,
  type StoreSettings,
} from '../shared/types';

interface PrintableInvoiceProps {
  order: Order;
  settings: StoreSettings | null;
  onClose: () => void;
}

/**
 * In-page print-ready Invoice / Packing Slip modal.
 * Uses window.print() + @media print CSS (no window.open popup).
 */
export function PrintableInvoice({ order, settings, onClose }: PrintableInvoiceProps) {
  useEffect(() => {
    document.body.classList.add('printing-invoice-open');
    return () => {
      document.body.classList.remove('printing-invoice-open');
    };
  }, []);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[92svh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Toolbar (hidden when printing) */}
        <div className="no-print flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Invoice &amp; Packing Slip</h3>
            <p className="text-[11px] text-slate-500">Order {order.orderNumber}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#008060] px-4 py-2 text-xs font-bold text-white hover:bg-[#006e52]"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Invoice
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice"
              className="rounded-lg border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable Sheet */}
        <div id="printable-invoice" className="flex-1 overflow-y-auto bg-white p-6 text-slate-900 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-5">
            <div>
              {settings?.logoUrl ? (
                <img
                  src={settings.logoUrl}
                  alt={settings.storeName}
                  className="mb-2 h-10 w-auto max-w-[160px] object-contain"
                  referrerPolicy="no-referrer"
                />
              ) : null}
              <div className="text-2xl font-extrabold tracking-tight text-slate-900">
                {settings?.storeName || 'MART DUBAI.SHOP'}
              </div>
              {settings?.contactAddress && (
                <div className="mt-1 text-xs text-slate-600">{settings.contactAddress}</div>
              )}
              <div className="mt-0.5 text-xs text-slate-600">
                {[settings?.contactPhone, settings?.contactEmail].filter(Boolean).join(' · ')}
              </div>
            </div>

            <div className="text-left sm:text-right">
              <div className="text-xs font-bold uppercase tracking-widest text-slate-500">
                Tax Invoice / Packing Slip
              </div>
              <div className="mt-1 font-mono text-lg font-extrabold text-slate-900">
                {order.orderNumber}
              </div>
              <div className="mt-0.5 text-xs text-slate-600">
                Date: {new Date(order.createdAt).toLocaleDateString('en-AE', { day: 'numeric', month: 'short', year: 'numeric' })}
              </div>
              <div className="mt-1 inline-block rounded border border-slate-300 bg-slate-50 px-2 py-0.5 text-[11px] font-bold uppercase text-slate-800">
                {order.status}
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 p-3.5 text-xs">
              <div className="font-bold uppercase tracking-wider text-slate-500">Deliver To</div>
              <div className="mt-1.5 text-sm font-bold text-slate-900">{order.customerName}</div>
              <div className="mt-0.5 font-mono text-slate-700">{order.customerPhone}</div>
              <div className="mt-1 leading-relaxed text-slate-700">{order.deliveryAddress}</div>
            </div>
            <div className="rounded-lg border border-slate-200 p-3.5 text-xs">
              <div className="font-bold uppercase tracking-wider text-slate-500">Payment Method</div>
              <div className="mt-1.5 text-sm font-bold text-slate-900">{order.paymentMethod}</div>
              <div className="mt-1 text-slate-600">
                Collect <strong className="text-slate-900">{formatAEDFull(order.totalFils)}</strong> on delivery.
              </div>
              {order.couponCode && (
                <div className="mt-1 text-emerald-700">
                  Promo Applied: <strong>{order.couponCode}</strong>
                </div>
              )}
            </div>
          </div>

          <table className="mt-6 w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b-2 border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-2 pr-3 font-bold">Item</th>
                <th className="px-2 py-2 text-center font-bold">Qty</th>
                <th className="px-2 py-2 text-right font-bold">Unit Price</th>
                <th className="py-2 pl-2 text-right font-bold">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {order.items.map((it) => (
                <tr key={it.id}>
                  <td className="py-2.5 pr-3">
                    <div className="font-semibold text-slate-900">{it.productTitle}</div>
                    {(it.variantName || it.bundleLabel) && (
                      <div className="text-[11px] text-slate-500">
                        {[it.variantName, it.bundleLabel].filter(Boolean).join(' · ')}
                      </div>
                    )}
                  </td>
                  <td className="px-2 py-2.5 text-center font-bold tabular-nums">{it.quantity}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums text-slate-700">
                    {formatAEDFull(it.unitPriceFils)}
                  </td>
                  <td className="py-2.5 pl-2 text-right font-bold tabular-nums text-slate-900">
                    {formatAEDFull(it.lineTotalFils)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-5 flex justify-end">
            <div className="w-full max-w-xs space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="tabular-nums font-semibold">{formatAEDFull(order.subtotalFils)}</span>
              </div>
              {order.discountFils > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount {order.couponCode ? `(${order.couponCode})` : ''}</span>
                  <span className="tabular-nums font-semibold">-{formatAEDFull(order.discountFils)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Delivery Fee</span>
                <span className="tabular-nums font-semibold">
                  {order.shippingFils === 0 ? 'FREE' : formatAEDFull(order.shippingFils)}
                </span>
              </div>
              <div className="flex justify-between border-t-2 border-slate-900 pt-2 text-sm font-extrabold text-slate-900">
                <span>Total Due ({getActiveCurrencyLabel()})</span>
                <span className="tabular-nums">{formatAEDFull(order.totalFils)}</span>
              </div>
            </div>
          </div>

          <div className="mt-8 border-t border-slate-200 pt-4 text-center text-[11px] text-slate-500">
            Thank you for shopping with {settings?.storeName || 'MART DUBAI.SHOP'}. Please inspect your parcel upon delivery.
          </div>
        </div>
      </div>
    </div>
  );
}
