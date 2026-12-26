import { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  Loader2,
  MessageSquarePlus,
  Search,
  Star,
  ThumbsUp,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { Product, ProductReview } from '../shared/types';

interface ProductReviewsProps {
  product: Product;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent',
};

function StarRow({
  value,
  size = 'sm',
  interactive = false,
  onChange,
}: {
  value: number;
  size?: 'sm' | 'md' | 'lg';
  interactive?: boolean;
  onChange?: (n: number) => void;
}) {
  const iconCls =
    size === 'lg' ? 'h-7 w-7' : size === 'md' ? 'h-5 w-5' : 'h-4 w-4';
  return (
    <div className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = n <= value;
        if (interactive) {
          return (
            <button
              key={n}
              type="button"
              onClick={() => onChange?.(n)}
              aria-label={`Rate ${n} star${n === 1 ? '' : 's'}`}
              className="rounded-lg p-1 transition hover:scale-110 focus:outline-none focus:ring-2 focus:ring-[#F5B400]/30"
            >
              <Star
                className={`${iconCls} ${
                  filled ? 'fill-[#FFC107] text-[#FFC107]' : 'text-[#D4D4D0]'
                }`}
              />
            </button>
          );
        }
        return (
          <Star
            key={n}
            className={`${iconCls} ${
              filled ? 'fill-[#FFC107] text-[#FFC107]' : 'text-[#E5E5E0]'
            }`}
          />
        );
      })}
    </div>
  );
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'C';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ProductReviews({ product }: ProductReviewsProps) {
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [authorName, setAuthorName] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedOk, setSubmittedOk] = useState(false);

  // Interactive filtering & sorting (real data only)
  const [starFilter, setStarFilter] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'highest' | 'lowest'>('newest');
  // Session-local helpful toggle state (no fabricated global counts)
  const [helpfulIds, setHelpfulIds] = useState<number[]>([]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setSubmittedOk(false);
    setErrorMsg(null);
    setStarFilter(null);
    setSearchQuery('');
    apiFetch<{ reviews: ProductReview[] }>(`/api/reviews?productId=${product.id}`)
      .then((res) => {
        if (active) setReviews(Array.isArray(res.reviews) ? res.reviews : []);
      })
      .catch(() => {
        if (active) setReviews([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [product.id]);

  const stats = useMemo(() => {
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let total = 0;
    for (const r of reviews) {
      const clamped = Math.min(5, Math.max(1, Math.round(r.rating || 5)));
      counts[clamped] += 1;
      total += clamped;
    }
    const avg = reviews.length > 0 ? total / reviews.length : 0;
    return { counts, avg, totalCount: reviews.length };
  }, [reviews]);

  const visibleReviews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = reviews.filter((r) => {
      if (starFilter !== null && Math.round(r.rating) !== starFilter) return false;
      if (q) {
        const hay = `${r.authorName} ${r.comment}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...filtered].sort((a, b) => {
      if (sortBy === 'highest') return b.rating - a.rating;
      if (sortBy === 'lowest') return a.rating - b.rating;
      return String(b.createdAt).localeCompare(String(a.createdAt));
    });
  }, [reviews, starFilter, searchQuery, sortBy]);

  const toggleHelpful = (id: number) => {
    setHelpfulIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (authorName.trim().length < 2) {
      setErrorMsg('Please enter your name (at least 2 characters).');
      return;
    }
    if (comment.trim().length < 5) {
      setErrorMsg('Please share a short comment (at least 5 characters).');
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({
          productId: product.id,
          productTitle: product.title,
          rating,
          authorName: authorName.trim(),
          comment: comment.trim(),
        }),
      });
      setAuthorName('');
      setComment('');
      setRating(5);
      setFormOpen(false);
      setSubmittedOk(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not submit review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="customer-reviews"
      className="mt-14 border-t border-[#F5B400]/12 pt-10 sm:mt-16 sm:pt-12"
    >
      {/* Editorial Section Heading */}
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF2C2]/80 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[#0A0A0A]">
            <BadgeCheck className="h-3.5 w-3.5 text-[#F5B400]" />
            Verified Customer Feedback
          </span>
          <h2 className="mt-2 font-editorial text-2xl font-bold text-[#0A0A0A] sm:text-3xl">
            Reviews &amp; Ratings
          </h2>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormOpen((o) => !o);
            setSubmittedOk(false);
            setErrorMsg(null);
          }}
          className="purple-btn-primary inline-flex h-11 items-center gap-2 rounded-full px-6 text-xs font-bold sm:text-sm"
        >
          {formOpen ? (
            <>
              <X className="h-4 w-4" />
              Close Form
            </>
          ) : (
            <>
              <MessageSquarePlus className="h-4 w-4" />
              Write a Review
            </>
          )}
        </button>
      </div>

      {/* Top 2-Column Rating Summary & 5★–1★ Interactive Histogram Card */}
      <div className="grid grid-cols-1 gap-6 rounded-[26px] bg-white p-5 shadow-[0_18px_42px_-28px_rgba(0,0,0,0.28)] ring-1 ring-[#F5B400]/12 sm:p-7 lg:grid-cols-12 lg:items-center lg:gap-8">
        {/* Left: Average Score Block */}
        <div className="flex flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-[#FAF9F6] to-[#FFF2C2]/55 p-6 text-center lg:col-span-4">
          <div className="font-editorial text-5xl font-black tracking-tight text-[#0A0A0A] tabular-nums">
            {stats.totalCount > 0 ? stats.avg.toFixed(1) : '—'}
          </div>
          <div className="mt-2">
            <StarRow
              value={stats.totalCount > 0 ? Math.round(stats.avg) : 0}
              size="md"
            />
          </div>
          <p className="mt-2 text-xs font-semibold text-[#3F3F46]">
            {stats.totalCount > 0
              ? `Based on ${stats.totalCount} verified ${stats.totalCount === 1 ? 'review' : 'reviews'}`
              : 'No reviews yet — be the first to share your experience'}
          </p>
        </div>

        {/* Right: Interactive 5★–1★ Breakdown Bars */}
        <div className="space-y-2.5 lg:col-span-8">
          <div className="mb-1 flex items-center justify-between text-xs font-semibold text-[#52525B]">
            <span>Rating Breakdown</span>
            {starFilter !== null && (
              <button
                type="button"
                onClick={() => setStarFilter(null)}
                className="font-bold text-[#B88400] hover:underline"
              >
                Clear filter
              </button>
            )}
          </div>
          {[5, 4, 3, 2, 1].map((star) => {
            const count = stats.counts[star] || 0;
            const pct = stats.totalCount > 0 ? Math.round((count / stats.totalCount) * 100) : 0;
            const active = starFilter === star;
            return (
              <button
                key={star}
                type="button"
                onClick={() => setStarFilter((prev) => (prev === star ? null : star))}
                className={`group flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition ${
                  active
                    ? 'bg-[#FFF2C2]/60 ring-1 ring-[#F5B400]/40'
                    : 'hover:bg-[#FAF9F6]'
                }`}
              >
                <span className="inline-flex w-12 shrink-0 items-center gap-1 text-xs font-bold text-[#0A0A0A]">
                  <span>{star}</span>
                  <Star className="h-3.5 w-3.5 fill-[#FFC107] text-[#FFC107]" />
                </span>
                <div className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-[#ECECE7]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#FFC107] to-[#E0A300] transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-16 shrink-0 text-right text-xs font-semibold tabular-nums text-[#3F3F46]">
                  {pct}% ({count})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Confirmation Banner */}
      {submittedOk && (
        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-900 sm:text-sm">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <span>
            Thank you for your feedback! Your review was submitted and will appear publicly once
            approved by our store team.
          </span>
        </div>
      )}

      {/* Collapsible Write a Review Drawer */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="mt-5 space-y-5 rounded-[24px] border border-[#F5B400]/20 bg-white p-5 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.28)] sm:p-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F5B400]/10 pb-3">
            <div>
              <h3 className="font-editorial text-lg font-extrabold text-[#0A0A0A]">
                Share Your Experience
              </h3>
              <p className="text-xs text-[#52525B]">
                Reviewing <strong className="text-[#0A0A0A]">{product.title}</strong>
              </p>
            </div>
            <span className="rounded-full bg-[#FAF9F6] px-3 py-1 text-xs font-bold text-[#B88400]">
              {RATING_LABELS[rating]}
            </span>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#0A0A0A]">
              Your Rating
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <StarRow value={rating} size="lg" interactive onChange={setRating} />
              <span className="text-xs font-bold text-[#3F3F46]">
                {rating} / 5 — {RATING_LABELS[rating]}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#0A0A0A]">
                Your Name *
              </label>
              <input
                type="text"
                maxLength={80}
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="e.g. Ayesha K."
                className="h-11 w-full rounded-xl border border-[#F5B400]/20 bg-[#FAF9F6]/50 px-4 text-sm text-[#0A0A0A] outline-none transition focus:border-[#F5B400] focus:bg-white focus:ring-2 focus:ring-[#F5B400]/15"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#0A0A0A]">
              Your Review *
            </label>
            <textarea
              rows={4}
              maxLength={800}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="How was the product quality, packaging, and 3–5 day UAE delivery?"
              className="w-full rounded-xl border border-[#F5B400]/20 bg-[#FAF9F6]/50 p-4 text-sm text-[#0A0A0A] outline-none transition focus:border-[#F5B400] focus:bg-white focus:ring-2 focus:ring-[#F5B400]/15"
            />
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="h-10 rounded-full border border-[#F5B400]/25 bg-white px-5 text-xs font-bold text-[#0A0A0A] transition hover:bg-[#FAF9F6]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="purple-btn-primary inline-flex h-10 items-center gap-2 rounded-full px-6 text-xs font-bold disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Submit Review
            </button>
          </div>
        </form>
      )}

      {/* Interactive Filter, Search & Sort Toolbar (shown when reviews exist) */}
      {!loading && reviews.length > 0 && (
        <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-[#F5B400]/12 bg-white p-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setStarFilter(null)}
              className={`h-8 shrink-0 rounded-full px-3.5 text-xs font-bold transition ${
                starFilter === null
                  ? 'bg-[#FFC107] text-[#0A0A0A]'
                  : 'bg-[#FAF9F6] text-[#0A0A0A] hover:bg-[#FFF2C2]'
              }`}
            >
              All ({reviews.length})
            </button>
            {[5, 4, 3, 2, 1].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStarFilter((prev) => (prev === s ? null : s))}
                className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-bold transition ${
                  starFilter === s
                    ? 'bg-[#FFC107] text-[#0A0A0A]'
                    : 'bg-[#FAF9F6] text-[#0A0A0A] hover:bg-[#FFF2C2]'
                }`}
              >
                {s}★ ({stats.counts[s] || 0})
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-52">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search reviews..."
                className="h-9 w-full rounded-full border border-[#F5B400]/20 bg-[#FAF9F6]/50 pl-8 pr-3 text-xs text-[#0A0A0A] outline-none focus:border-[#F5B400] focus:bg-white"
              />
            </div>
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'newest' | 'highest' | 'lowest')
              }
              aria-label="Sort reviews"
              className="h-9 rounded-full border border-[#F5B400]/20 bg-white px-3 text-xs font-bold text-[#0A0A0A] outline-none focus:border-[#F5B400]"
            >
              <option value="newest">Newest</option>
              <option value="highest">Highest Rated</option>
              <option value="lowest">Lowest Rated</option>
            </select>
          </div>
        </div>
      )}

      {/* Review Cards Grid / Loading / Empty State */}
      {loading ? (
        <div className="mt-6 flex items-center justify-center gap-2 rounded-2xl bg-white py-10 text-xs font-semibold text-[#52525B] ring-1 ring-[#F5B400]/10">
          <Loader2 className="h-4 w-4 animate-spin text-[#F5B400]" />
          Loading customer reviews...
        </div>
      ) : visibleReviews.length > 0 ? (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visibleReviews.map((rev) => {
            const markedHelpful = helpfulIds.includes(rev.id);
            return (
              <article
                key={rev.id}
                className="flex flex-col rounded-[22px] bg-white p-5 shadow-[0_12px_30px_-20px_rgba(0,0,0,0.22)] ring-1 ring-[#F5B400]/12 transition hover:ring-[#F5B400]/30"
              >
                {/* Header: Avatar + Author + Verified + Date */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FFC107] to-[#E0A300] text-xs font-extrabold text-white shadow-xs">
                      {getInitials(rev.authorName)}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-extrabold text-[#0A0A0A]">
                        {rev.authorName}
                      </div>
                      <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                        <BadgeCheck className="h-3.5 w-3.5" />
                        <span>Verified Customer</span>
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] font-medium text-[#71717A]">
                    {new Date(rev.createdAt).toLocaleDateString('en-AE', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>

                {/* Rating Stars */}
                <div className="mt-3">
                  <StarRow value={rev.rating} />
                </div>

                {/* Review Body */}
                <p className="mt-2.5 flex-1 text-sm leading-relaxed text-[#3F3F46]">
                  {rev.comment}
                </p>

                {/* Session-local Helpful toggle (zero fabricated counters) */}
                <div className="mt-4 flex items-center justify-between border-t border-[#F5B400]/10 pt-3">
                  <button
                    type="button"
                    onClick={() => toggleHelpful(rev.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition ${
                      markedHelpful
                        ? 'bg-[#FFC107] text-[#0A0A0A]'
                        : 'bg-[#FAF9F6] text-[#0A0A0A] hover:bg-[#FFF2C2]'
                    }`}
                  >
                    <ThumbsUp className="h-3.5 w-3.5" />
                    <span>{markedHelpful ? 'Helpful ✓' : 'Helpful'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : reviews.length > 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-[#F5B400]/25 bg-white px-6 py-10 text-center">
          <p className="text-sm font-bold text-[#0A0A0A]">
            No reviews match your current filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setStarFilter(null);
              setSearchQuery('');
            }}
            className="mt-3 text-xs font-bold text-[#B88400] hover:underline"
          >
            Show all reviews
          </button>
        </div>
      ) : (
        <div className="mt-6 rounded-2xl border border-dashed border-[#F5B400]/25 bg-white px-6 py-10 text-center">
          <p className="font-editorial text-lg font-bold text-[#0A0A0A]">
            Be the first to review this product
          </p>
          <p className="mt-1 text-xs text-[#52525B]">
            Share your thoughts on quality and 3–5 day UAE delivery to help fellow shoppers.
          </p>
          <button
            type="button"
            onClick={() => setFormOpen(true)}
            className="purple-btn-primary mt-4 inline-flex h-10 items-center gap-2 rounded-full px-5 text-xs font-bold"
          >
            <MessageSquarePlus className="h-4 w-4" />
            Write the First Review
          </button>
        </div>
      )}
    </section>
  );
}
