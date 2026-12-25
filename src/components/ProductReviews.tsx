import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, MessageSquarePlus, Star } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { Product, ProductReview } from '../shared/types';

interface ProductReviewsProps {
  product: Product;
}

function StarRow({
  value,
  size = 'sm',
  interactive = false,
  onChange,
}: {
  value: number;
  size?: 'sm' | 'lg';
  interactive?: boolean;
  onChange?: (n: number) => void;
}) {
  const iconCls = size === 'lg' ? 'h-6 w-6' : 'h-4 w-4';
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
              className="rounded p-0.5 transition hover:scale-110 focus:outline-none"
            >
              <Star
                className={`${iconCls} ${
                  filled ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                }`}
              />
            </button>
          );
        }
        return (
          <Star
            key={n}
            className={`${iconCls} ${
              filled ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
            }`}
          />
        );
      })}
    </div>
  );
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

  useEffect(() => {
    let active = true;
    setLoading(true);
    setSubmittedOk(false);
    setErrorMsg(null);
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

  const avgRating =
    reviews.length > 0
      ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length
      : 0;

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
    <section className="mt-12 border-t border-slate-200/80 pt-8 sm:mt-14 sm:pt-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8] sm:text-xs">
            Verified Feedback
          </div>
          <h2 className="mt-0.5 font-display text-2xl font-extrabold text-[#0F172A] sm:text-3xl">
            Customer Reviews
          </h2>
          {reviews.length > 0 ? (
            <div className="mt-2 flex items-center gap-2.5 text-sm">
              <StarRow value={Math.round(avgRating)} />
              <span className="font-bold tabular-nums text-[#0F172A]">
                {avgRating.toFixed(1)}
              </span>
              <span className="text-[#64748B]">
                ({reviews.length} {reviews.length === 1 ? 'review' : 'reviews'})
              </span>
            </div>
          ) : (
            <p className="mt-1 text-xs text-[#64748B] sm:text-sm">
              Be the first customer to review this product.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setFormOpen((o) => !o);
            setSubmittedOk(false);
            setErrorMsg(null);
          }}
          className="btn-3d-soft inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold sm:text-sm"
        >
          <MessageSquarePlus className="h-4 w-4 text-[#1D4ED8]" />
          {formOpen ? 'Cancel' : 'Write a Review'}
        </button>
      </div>

      {submittedOk && (
        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-900 sm:text-sm">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <span>
            Thank you! Your review was submitted and will appear publicly once approved by our store team.
          </span>
        </div>
      )}

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="panel-3d mt-5 space-y-4 rounded-2xl p-5 sm:p-6"
        >
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#475569]">
              Your Rating
            </label>
            <StarRow value={rating} size="lg" interactive onChange={setRating} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#475569]">
                Your Name
              </label>
              <input
                type="text"
                maxLength={80}
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="e.g. Ayesha K."
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#475569]">
              Your Review
            </label>
            <textarea
              rows={3}
              maxLength={800}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Tell other shoppers about quality, delivery, and packaging..."
              className="w-full rounded-xl border border-slate-200 bg-white p-3.5 text-sm outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
            />
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="btn-3d-soft h-10 rounded-xl px-4 text-xs font-bold"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-3d inline-flex h-10 items-center gap-2 rounded-xl px-5 text-xs font-bold disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Submit Review
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="mt-6 flex items-center gap-2 text-xs text-[#64748B]">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading reviews...
        </div>
      ) : reviews.length > 0 ? (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {reviews.map((rev) => (
            <article key={rev.id} className="panel-3d flex flex-col gap-2.5 rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <StarRow value={rev.rating} />
                <span className="text-[11px] font-medium text-[#64748B]">
                  {new Date(rev.createdAt).toLocaleDateString('en-AE', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-[#334155]">{rev.comment}</p>
              <div className="mt-auto pt-1 text-xs font-bold text-[#0F172A]">
                {rev.authorName}
              </div>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}
