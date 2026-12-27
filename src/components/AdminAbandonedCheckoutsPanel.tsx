import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Loader2,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  UserX,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import {
  formatAEDFull,
  type AbandonedCheckout,
  type AbandonedCheckoutStatus,
} from '../shared/types';

const STATUS_META: Record<
  AbandonedCheckoutStatus,
  { label: string; badgeClass: string }
> = {
  abandoned: {
    label: 'Incomplete',
    badgeClass: 'bg-amber-100 text-amber-900 ring-1 ring-amber-300',
  },
  contacted: {
    label: 'Contacted',
    badgeClass: 'bg-blue-100 text-blue-900 ring-1 ring-blue-300',
  },
  recovered: {
    label: 'Recovered',
    badgeClass: 'bg-emerald-100 text-emerald-900 ring-1 ring-emerald-300',
  },
};

export function AdminAbandonedCheckoutsPanel({
  token,
  notify,
}: {
  token: string;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const [checkouts, setCheckouts] = useState<AbandonedCheckout[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | AbandonedCheckoutStatus>('all');
  const [search, setSearch] = useState('');

  const loadCheckouts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ checkouts: AbandonedCheckout[] }>(
        '/api/admin/abandoned-checkouts',
        {},
        token,
      );
      setCheckouts(Array.isArray(res.checkouts) ? res.checkouts : []);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load abandoned checkouts.', true);
    } finally {
      setLoading(false);
    }
  }, [token, notify]);

  useEffect(() => {
    loadCheckouts();
  }, [loadCheckouts]);

  const counts = useMemo(() => {
    const abandoned = checkouts.filter((c) => c.status === 'abandoned');
    const contacted = checkouts.filter((c) => c.status === 'contacted');
    const recovered = checkouts.filter((c) => c.status === 'recovered');
    const potentialFils = [...abandoned, ...contacted].reduce(
      (sum, c) => sum + (c.subtotalFils || 0),
      0,
    );
    return {
      total: checkouts.length,
      abandoned: abandoned.length,
      contacted: contacted.length,
      recovered: recovered.length,
      potentialFils,
    };
  }, [checkouts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return checkouts.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!q) return true;
      const itemText = c.items.map((it) => it.productTitle).join(' ').toLowerCase();
      return (
        c.customerName.toLowerCase().includes(q) ||
        c.customerPhone.toLowerCase().includes(q) ||
        c.customerEmail.toLowerCase().includes(q) ||
        c.emirate.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q) ||
        c.recoveredOrderNumber.toLowerCase().includes(q) ||
        itemText.includes(q)
      );
    });
  }, [checkouts, statusFilter, search]);

  const updateStatus = async (id: string, nextStatus: AbandonedCheckoutStatus) => {
    setBusyId(id);
    try {
      await apiFetch(
        `/api/admin/abandoned-checkouts/${id}`,
        { method: 'PATCH', body: JSON.stringify({ status: nextStatus }) },
        token,
      );
      setCheckouts((prev) =>
        prev.map((c) => (c.checkoutId === id ? { ...c, status: nextStatus } : c)),
      );
      notify(`Marked as ${STATUS_META[nextStatus].label}.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Status update failed.', true);
    } finally {
      setBusyId(null);
    }
  };

  const deleteLead = async (id: string) => {
    setBusyId(id);
    try {
      await apiFetch(`/api/admin/abandoned-checkouts/${id}`, { method: 'DELETE' }, token);
      setCheckouts((prev) => prev.filter((c) => c.checkoutId !== id));
      setConfirmDeleteId(null);
      notify('Abandoned checkout deleted.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', true);
    } finally {
      setBusyId(null);
    }
  };

  const copyLead = (c: AbandonedCheckout) => {
    const lines = [
      c.customerName ? `Name: ${c.customerName}` : '',
      c.customerPhone ? `Phone: ${c.customerPhone}` : '',
      c.customerEmail ? `Email: ${c.customerEmail}` : '',
      c.emirate || c.address ? `Address: ${[c.emirate, c.address].filter(Boolean).join(' — ')}` : '',
      c.items.length > 0
        ? `Cart: ${c.items.map((it) => `${it.packs}x ${it.productTitle}`).join(', ')}`
        : '',
      `Est. Total: ${formatAEDFull(c.subtotalFils)}`,
    ].filter(Boolean);
    navigator.clipboard
      ?.writeText(lines.join('\n'))
      .then(() => notify('Customer details copied.'))
      .catch(() => notify('Could not copy details.', true));
  };

  const exportCsv = () => {
    const rows = [
      ['Status', 'Name', 'Phone', 'Email', 'Emirate', 'Address', 'Coupon', 'Subtotal', 'Items', 'Recovered Order', 'Last Updated'],
      ...filtered.map((c) => [
        c.status,
        c.customerName,
        c.customerPhone,
        c.customerEmail,
        c.emirate,
        c.address,
        c.couponCode,
        formatAEDFull(c.subtotalFils),
        c.items.map((it) => `${it.packs}x ${it.productTitle}`).join(' | '),
        c.recoveredOrderNumber,
        new Date(c.updatedAt).toLocaleString('en-AE'),
      ]),
    ];
    const csv = rows
      .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mart-dubai-abandoned-checkouts.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <UserX className="h-5 w-5 text-amber-600" />
            Abandoned Checkouts
          </h2>
          <p className="text-sm text-slate-500">
            Customers who entered their name, phone, email, or address at checkout without completing the order.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadCheckouts}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={exportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0A0A0A] px-3 text-xs font-bold text-[#FFC107] hover:bg-black/85 disabled:opacity-45"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800">Incomplete</div>
          <div className="mt-1 text-2xl font-black text-amber-950 tabular-nums">{counts.abandoned}</div>
        </div>
        <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-blue-800">Contacted</div>
          <div className="mt-1 text-2xl font-black text-blue-950 tabular-nums">{counts.contacted}</div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">Recovered</div>
          <div className="mt-1 text-2xl font-black text-emerald-950 tabular-nums">{counts.recovered}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Open Cart Value</div>
          <div className="mt-1 text-xl font-black text-slate-900 tabular-nums sm:text-2xl">
            {formatAEDFull(counts.potentialFils)}
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: `All (${counts.total})` },
              { id: 'abandoned', label: `Incomplete (${counts.abandoned})` },
              { id: 'contacted', label: `Contacted (${counts.contacted})` },
              { id: 'recovered', label: `Recovered (${counts.recovered})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                statusFilter === f.id
                  ? 'bg-[#0A0A0A] text-[#FFC107]'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, email..."
            className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 text-xs outline-none focus:border-slate-900"
          />
        </div>
      </div>

      {/* Leads List */}
      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-14 text-sm text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading incomplete checkouts...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-12 text-center">
          <ShoppingBag className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm font-bold text-slate-700">No abandoned checkouts found</p>
          <p className="mt-1 text-xs text-slate-500">
            Whenever a shopper types their name, phone, or email in checkout without placing an order, they will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((c) => {
            const meta = STATUS_META[c.status];
            const busy = busyId === c.checkoutId;
            return (
              <div
                key={c.checkoutId}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-slate-300"
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  {/* Customer Info */}
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-slate-900">
                        {c.customerName || 'Unnamed shopper'}
                      </span>
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${meta.badgeClass}`}>
                        {meta.label}
                      </span>
                      {c.recoveredOrderNumber && (
                        <span className="rounded bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-700">
                          Order {c.recoveredOrderNumber}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <Clock className="h-3 w-3" />
                        {new Date(c.updatedAt).toLocaleString('en-AE')}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-700">
                      {c.customerPhone && (
                        <a
                          href={`tel:${c.customerPhone.replace(/\s+/g, '')}`}
                          className="inline-flex items-center gap-1.5 font-bold text-slate-900 hover:underline"
                        >
                          <Phone className="h-3.5 w-3.5 text-emerald-600" />
                          {c.customerPhone}
                        </a>
                      )}
                      {c.customerEmail && (
                        <a
                          href={`mailto:${c.customerEmail}`}
                          className="inline-flex items-center gap-1.5 font-semibold text-blue-700 hover:underline"
                        >
                          <Mail className="h-3.5 w-3.5" />
                          {c.customerEmail}
                        </a>
                      )}
                      {(c.emirate || c.address) && (
                        <span className="inline-flex items-center gap-1.5 text-slate-600">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="truncate max-w-md">
                            {[c.emirate, c.address].filter(Boolean).join(' — ')}
                          </span>
                        </span>
                      )}
                    </div>

                    {/* Items snapshot */}
                    {c.items.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {c.items.map((it, idx) => (
                          <div
                            key={`${c.checkoutId}-it-${idx}`}
                            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px]"
                          >
                            {it.productImage && (
                              <img
                                src={it.productImage}
                                alt=""
                                className="h-6 w-6 rounded object-cover"
                                referrerPolicy="no-referrer"
                              />
                            )}
                            <span className="max-w-[200px] truncate font-semibold text-slate-800">
                              {it.packs}× {it.productTitle}
                              {it.variantName ? ` (${it.variantName})` : ''}
                            </span>
                            <span className="font-bold text-slate-600 tabular-nums">
                              {formatAEDFull(it.lineTotalFils)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Subtotal + Actions */}
                  <div className="flex shrink-0 flex-col items-start gap-2 border-t border-slate-100 pt-3 lg:items-end lg:border-t-0 lg:pt-0">
                    <div className="lg:text-right">
                      <div className="text-[11px] font-semibold text-slate-400">
                        {c.itemCount} {c.itemCount === 1 ? 'item' : 'items'}
                        {c.couponCode ? ` · Code: ${c.couponCode}` : ''}
                      </div>
                      <div className="text-lg font-black text-slate-900 tabular-nums">
                        {formatAEDFull(c.subtotalFils)}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => copyLead(c)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Copy className="h-3.5 w-3.5" /> Copy
                      </button>

                      {c.status !== 'recovered' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            updateStatus(c.checkoutId, c.status === 'contacted' ? 'abandoned' : 'contacted')
                          }
                          className={`inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold transition disabled:opacity-50 ${
                            c.status === 'contacted'
                              ? 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                              : 'bg-[#0A0A0A] text-[#FFC107] hover:bg-black/85'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {c.status === 'contacted' ? 'Reopen' : 'Mark Contacted'}
                        </button>
                      )}

                      {confirmDeleteId === c.checkoutId ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => deleteLead(c.checkoutId)}
                            className="h-8 rounded-lg bg-red-600 px-2.5 text-[11px] font-bold text-white hover:bg-red-700"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="h-8 rounded-lg border border-slate-200 px-2 text-[11px] font-semibold text-slate-600"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setConfirmDeleteId(c.checkoutId)}
                          title="Delete lead"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
