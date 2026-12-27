import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Mail,
  RotateCcw,
  Send,
  ShieldCheck,
  Star,
  Truck,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { HomepageContentConfig, ProductReview } from '../shared/types';

interface WhyChooseAndReviewSectionProps {
  content: HomepageContentConfig;
  reviews: ProductReview[];
  onShopAll: () => void;
  onReviewSubmitted: () => void;
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function WhyChooseAndReviewSection({
  content,
  reviews,
  onShopAll,
  onReviewSubmitted,
}: WhyChooseAndReviewSectionProps) {
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [authorName, setAuthorName] = useState('');
  const [email, setEmail] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const approved = reviews.filter((r) => r.approved);
  const avgRating =
    approved.length > 0
      ? approved.reduce((sum, r) => sum + r.rating, 0) / approved.length
      : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    const cleanName = authorName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanComment = comment.trim();

    if (cleanName.length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (cleanComment.length < 5) {
      setError('Please write a short review (at least 5 characters).');
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({
          productId: 0,
          productTitle: 'Store Experience',
          rating,
          authorName: cleanName,
          email: cleanEmail,
          requireEmail: true,
          comment: cleanComment,
        }),
      });
      setSuccess(true);
      setAuthorName('');
      setEmail('');
      setComment('');
      setRating(5);
      onReviewSubmitted();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not submit your review. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const activeStar = hoverRating ?? rating;

  return (
    <div className="mx-auto w-full max-w-[1180px] space-y-6 px-4 sm:px-6">
      {/* Row 1: Why Shop With Us? (Full-Width Dedicated Section) */}
      <section id="why-choose-us" className="luxe-card rounded-[24px] p-6 sm:p-8 lg:p-10">
        <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-12 lg:gap-10">
          <div className="flex flex-col justify-center md:col-span-5">
            <span className="gold-pill-badge inline-flex w-fit items-center rounded-full px-3.5 py-1 text-[10px] font-black uppercase tracking-wider">
              {content.whyBadge}
            </span>
            <h2 className="font-editorial mt-3 text-2xl font-bold leading-tight text-[var(--ink)] sm:text-3xl lg:text-4xl">
              {content.whyHeading}
            </h2>
            <p className="mt-3 text-xs leading-relaxed text-[var(--ink-secondary)] sm:text-sm">
              {content.whyDescription}
            </p>
            <button
              type="button"
              onClick={onShopAll}
              className="btn-gold mt-5 inline-flex h-11 w-fit items-center gap-2 px-6 text-xs font-extrabold sm:text-sm"
            >
              {content.whyCtaLabel}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="overflow-hidden rounded-2xl border border-black/10 bg-[var(--surface-soft)] md:col-span-7">
            <table className="w-full text-left text-xs sm:text-[13px]">
              <thead>
                <tr className="border-b border-black/10 bg-[var(--accent-soft)] text-[10px] font-black uppercase tracking-wider text-[var(--ink)] sm:text-[11px]">
                  <th className="px-4 py-3.5">Feature</th>
                  <th className="px-3 py-3.5 text-center">Our Store</th>
                  <th className="px-3 py-3.5 text-center">Others</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/8">
                {content.whyRows.map((row, idx) => (
                  <tr key={`${row.feature}-${idx}`} className="bg-[var(--card-bg)] transition hover:bg-[var(--accent-soft)]/50">
                    <td className="px-4 py-3.5 font-semibold text-[var(--ink)]">
                      {row.feature}
                    </td>
                    <td className="px-3 py-3.5 text-center">
                      <span
                        className="mx-auto inline-flex h-6 w-6 items-center justify-center rounded-full"
                        style={
                          row.ours
                            ? { backgroundColor: 'var(--accent-bright)', color: 'var(--accent-ink)' }
                            : { backgroundColor: 'rgba(220,38,38,0.14)', color: 'var(--sale)' }
                        }
                      >
                        {row.ours ? (
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                        ) : (
                          <X className="h-3.5 w-3.5 stroke-[3]" />
                        )}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-center">
                      <span
                        className="mx-auto inline-flex h-6 w-6 items-center justify-center rounded-full"
                        style={
                          row.others
                            ? { backgroundColor: 'var(--accent-soft)', color: 'var(--ink)' }
                            : { backgroundColor: 'var(--sale)', color: '#ffffff' }
                        }
                      >
                        {row.others ? (
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                        ) : (
                          <X className="h-3.5 w-3.5 stroke-[3]" />
                        )}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Row 2: Shopping You Can Count On (Full-Width Dedicated Section) */}
      <section
        className="luxe-card rounded-[24px] p-6 text-center sm:p-8 lg:p-10"
        style={{
          background:
            'linear-gradient(135deg, var(--card-bg) 0%, var(--accent-soft) 100%)',
        }}
      >
        <h3 className="font-editorial text-2xl font-bold text-[var(--ink)] sm:text-3xl">
          Shopping you can count on
        </h3>
        <div className="mx-auto mt-6 grid max-w-3xl grid-cols-1 gap-5 sm:grid-cols-3 sm:gap-6">
          {[
            { icon: Truck, label: '3–5 Days Delivery', sub: 'Across all 7 UAE Emirates' },
            { icon: ShieldCheck, label: 'Cash on Delivery', sub: 'Pay securely at your doorstep' },
            { icon: RotateCcw, label: '7-Day Returns', sub: 'Easy exchange & refund policy' },
          ].map(({ icon: Icon, label, sub }) => (
            <div key={label} className="flex flex-col items-center gap-2 rounded-2xl border border-black/8 bg-[var(--card-bg)] p-4 shadow-xs">
              <span
                className="flex h-12 w-12 items-center justify-center rounded-full"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-depth)' }}
              >
                <Icon className="h-5 w-5" />
              </span>
              <span className="text-sm font-extrabold text-[var(--ink)]">{label}</span>
              <span className="text-xs text-[var(--ink-muted)]">{sub}</span>
            </div>
          ))}
        </div>
        <a
          href="mailto:Martdubaishop@gmail.com"
          className="mt-6 inline-flex items-center justify-center gap-2 text-xs font-bold text-[var(--ink-secondary)] hover:text-[var(--ink)] sm:text-sm"
        >
          <Mail className="h-4 w-4 text-[var(--accent-depth)]" />
          Martdubaishop@gmail.com
        </a>
      </section>

      {/* Row 3: Customer Ratings (Full-Width Dedicated Section) */}
      <section className="luxe-card rounded-[24px] p-6 text-center sm:p-8 lg:p-10">
        <span className="gold-pill-badge inline-flex w-fit items-center rounded-full px-3.5 py-1 text-[10px] font-black uppercase tracking-wider">
          What Our Customers Say
        </span>
        <h3 className="font-editorial mt-3 text-2xl font-bold text-[var(--ink)] sm:text-3xl">
          Customer Ratings
        </h3>
        <div className="mt-4 flex items-baseline justify-center gap-1.5">
          <span className="font-display text-5xl font-extrabold text-[var(--ink)] tabular-nums sm:text-6xl">
            {avgRating !== null ? avgRating.toFixed(1) : '—'}
          </span>
          <span className="text-xl font-bold text-[var(--ink-muted)]">/5</span>
        </div>
        <div className="mt-3 flex items-center justify-center gap-1.5 text-[var(--accent-bright)]">
          {[1, 2, 3, 4, 5].map((s) => (
            <Star
              key={s}
              className={`h-6 w-6 ${
                avgRating !== null && s <= Math.round(avgRating)
                  ? 'fill-current'
                  : 'text-black/15'
              }`}
            />
          ))}
        </div>
        <p className="mt-2.5 text-xs font-medium text-[var(--ink-secondary)] sm:text-sm">
          {approved.length > 0
            ? `Based on ${approved.length} verified ${approved.length === 1 ? 'review' : 'reviews'}`
            : 'Be the first to rate MART DUBAI.SHOP'}
        </p>
      </section>

      {/* Row 4: Trending Feedbacks (Full-Width Dedicated Section) */}
      <section className="luxe-card rounded-[24px] p-6 sm:p-8 lg:p-10">
        <h3 className="font-editorial text-2xl font-bold text-[var(--ink)] sm:text-3xl">
          Trending Feedbacks
        </h3>
        {approved.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-black/15 bg-[var(--surface-soft)] p-6 text-center text-sm text-[var(--ink-secondary)]">
            No reviews yet — be the first to share your experience!
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {approved.slice(0, 4).map((r) => (
              <div
                key={`trend-${r.id}`}
                className="rounded-2xl border border-black/8 bg-[var(--surface-soft)] p-4 sm:p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-extrabold text-[var(--ink)]">
                    {r.authorName}
                  </span>
                  <span className="flex shrink-0 items-center text-[var(--accent-bright)]">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`h-3.5 w-3.5 ${s <= r.rating ? 'fill-current' : 'text-black/15'}`}
                      />
                    ))}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)] sm:text-sm">
                  {r.comment}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Row 5: Add a Review Form (Full-Width Dedicated Section) */}
      <section id="add-review" className="luxe-card rounded-[24px] p-6 sm:p-8 lg:p-10">
        <div className="mx-auto max-w-2xl">
          <h3 className="font-editorial text-2xl font-bold text-[var(--ink)] sm:text-3xl">
            Add a Review
          </h3>
          <p className="mt-1 text-xs text-[var(--ink-secondary)] sm:text-sm">
            Share your honest shopping experience with MART DUBAI.SHOP.
          </p>
          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
            <div>
              <span className="text-xs font-bold text-[var(--ink)]">
                Add Your Rating <span className="text-[var(--sale)]">*</span>
              </span>
              <div className="mt-1.5 flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(null)}
                    onClick={() => setRating(star)}
                    aria-label={`Rate ${star} stars`}
                    className="rounded p-0.5 transition-transform hover:scale-110"
                  >
                    <Star
                      className={`h-6 w-6 ${
                        star <= activeStar
                          ? 'fill-[var(--accent-bright)] text-[var(--accent-bright)]'
                          : 'fill-transparent text-black/20'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Your Name *"
                maxLength={80}
                className="h-11 w-full rounded-xl border border-black/15 bg-[var(--surface-soft)] px-4 text-sm text-[var(--ink)] outline-none focus:border-[var(--accent)] focus:bg-white"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com *"
                maxLength={160}
                className="h-11 w-full rounded-xl border border-black/15 bg-[var(--surface-soft)] px-4 text-sm text-[var(--ink)] outline-none focus:border-[var(--accent)] focus:bg-white"
              />
            </div>

            <textarea
              rows={3}
              required
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Write your review here... *"
              maxLength={800}
              className="w-full resize-none rounded-xl border border-black/15 bg-[var(--surface-soft)] px-4 py-3 text-sm text-[var(--ink)] outline-none focus:border-[var(--accent)] focus:bg-white"
            />

            {error && (
              <p className="rounded-lg bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700">
                {error}
              </p>
            )}
            {success && (
              <p className="flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Submitted for approval. Thank you!
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-gold inline-flex h-11 w-full items-center justify-center gap-2 text-sm font-extrabold disabled:opacity-55 sm:w-auto sm:px-10"
            >
              <Send className="h-4 w-4" />
              {submitting ? 'Submitting...' : 'Submit Review'}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
