import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, EyeOff, Loader2, RefreshCw, Star, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { ProductReview } from '../shared/types';

export function AdminReviewsPanel({
  token,
  notify,
}: {
  token: string;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved'>('all');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ reviews: ProductReview[] }>('/api/admin/reviews', {}, token);
      setReviews(Array.isArray(res.reviews) ? res.reviews : []);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load reviews.', true);
    } finally {
      setLoading(false);
    }
  }, [token, notify]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const toggleApprove = async (rev: ProductReview, nextApproved: boolean) => {
    setBusyId(rev.id);
    try {
      await apiFetch(
        `/api/admin/reviews/${rev.id}`,
        { method: 'PATCH', body: JSON.stringify({ approved: nextApproved }) },
        token,
      );
      setReviews((prev) =>
        prev.map((r) => (r.id === rev.id ? { ...r, approved: nextApproved } : r)),
      );
      notify(nextApproved ? 'Review approved and published live.' : 'Review hidden from storefront.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed.', true);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: number) => {
    setBusyId(id);
    try {
      await apiFetch(`/api/admin/reviews/${id}`, { method: 'DELETE' }, token);
      setReviews((prev) => prev.filter((r) => r.id !== id));
      setConfirmDeleteId(null);
      notify('Review deleted.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', true);
    } finally {
      setBusyId(null);
    }
  };

  const pendingCount = reviews.filter((r) => !r.approved).length;
  const approvedCount = reviews.filter((r) => r.approved).length;

  const filtered = reviews.filter((r) => {
    if (filter === 'pending') return !r.approved;
    if (filter === 'approved') return r.approved;
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Customer Reviews</h2>
          <p className="text-sm text-slate-500">
            Approve genuine reviews before they show publicly on product pages.
          </p>
        </div>
        <button
          type="button"
          onClick={loadReviews}
          disabled={loading}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Filter buttons */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all' as const, label: `All (${reviews.length})` },
          { id: 'pending' as const, label: `Pending (${pendingCount})` },
          { id: 'approved' as const, label: `Approved (${approvedCount})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              filter === item.id
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-14 text-sm text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading customer reviews...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white py-14 text-center text-sm text-slate-500">
          No {filter === 'all' ? '' : filter} reviews found yet.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((rev) => {
            const busy = busyId === rev.id;
            return (
              <div
                key={rev.id}
                className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                        rev.approved
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {rev.approved ? 'Approved' : 'Pending'}
                    </span>
                    <div className="inline-flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`h-3.5 w-3.5 ${
                            n <= rev.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-xs font-bold text-slate-900">{rev.authorName}</span>
                    <span className="text-xs text-slate-400">
                      · {new Date(rev.createdAt).toLocaleString('en-AE')}
                    </span>
                  </div>
                  {rev.productTitle && (
                    <div className="text-xs font-semibold text-blue-700">
                      Product: {rev.productTitle}
                    </div>
                  )}
                  <p className="text-sm leading-relaxed text-slate-700">{rev.comment}</p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {rev.approved ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => toggleApprove(rev, false)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <EyeOff className="h-3.5 w-3.5" />
                      Hide
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => toggleApprove(rev, true)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve
                    </button>
                  )}

                  {confirmDeleteId === rev.id ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDelete(rev.id)}
                        className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmDeleteId(rev.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
