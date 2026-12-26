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
    <div className="mx-auto w-full max-w-[1360px] space-y-6 px-4 sm:px-6">
      {/* Row 1: Why Choose Us + Comparison Table + Shopping You Can Count On */}
      <section
        id="why-choose-us"
        className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5"
      >
        <div className="luxe-card grid grid-cols-1 gap-5 rounded-[24px] p-5 sm:p-7 md:grid-cols-12 lg:col-span-8">
          <div className="flex flex-col justify-center md:col-span-5">
            <span className="gold-pill-badge inline-flex w-fit items-center rounded-full px-3.5 py-1 text-[10px] font-black uppercase tracking-wider">
              {content.whyBadge}
            </span>
            <h2 className="font-editorial mt-3 text-2xl font-bold leading-tight text-[#0A0A0A] sm:text-3xl">
              {content.whyHeading}
            </h2>
            <p className="mt-2.5 text-xs leading-relaxed text-[#52525B] sm:text-sm">
              {content.whyDescription}
            </p>
            <button
              type="button"
              onClick={onShopAll}
              className="btn-gold mt-5 inline-flex h-10 w-fit items-center gap-2 px-6 text-xs font-extrabold sm:h-11 sm:text-sm"
            >
              {content.whyCtaLabel}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="overflow-hidden rounded-2xl border border-black/10 bg-[#FAF9F6] md:col-span-7">
            <table className="w-full text-left text-xs sm:text-[13px]">
              <thead>
                <tr className="border-b border-black/10 bg-[#FFF8DC] text-[10px] font-black uppercase tracking-wider text-[#0A0A0A] sm:text-[11px]">
                  <th className="px-3.5 py-3 sm:px-4">Feature</th>
                  <th className="px-2 py-3 text-center">Our Store</th>
                  <th className="px-2 py-3 text-center">Others</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/8">
                {content.whyRows.map((row, idx) => (
                  <tr key={`${row.feature}-${idx}`} className="bg-white transition hover:bg-[#FFFDF5]">
                    <td className="px-3.5 py-3 font-semibold text-[#18181B] sm:px-4">
                      {row.feature}
                    </td>
                    <td className="px-2 py-3 text-center">
                      <span
                        className={`mx-auto inline-flex h-6 w-6 items-center justify-center rounded-full ${
                          row.ours
                            ? 'bg-[#FFC107] text-[#0A0A0A]'
                            : 'bg-[#E53935]/15 text-[#E53935]'
                        }`}
                      >
                        {row.ours ? (
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                        ) : (
                          <X className="h-3.5 w-3.5 stroke-[3]" />
                        )}
                      </span>
                    </td>
                    <td className="px-2 py-3 text-center">
                      <span
                        className={`mx-auto inline-flex h-6 w-6 items-center justify-center rounded-full ${
                          row.others
                            ? 'bg-[#FFC107]/25 text-[#0A0A0A]'
                            : 'bg-[#E53935] text-white'
                        }`}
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

        {/* Right Trust Panel: Shopping You Can Count On */}
        <div className="luxe-card flex flex-col justify-center rounded-[24px] bg-gradient-to-br from-white via-[#FFFDF5] to-[#FFF4CC] p-6 text-center lg:col-span-4">
          <h3 className="font-editorial text-xl font-bold text-[#0A0A0A] sm:text-2xl">
            Shopping you can count on
          </h3>
          <div className="mt-6 grid grid-cols-3 gap-3">
            {[
              { icon: Truck, label: '3–5 Days Delivery' },
              { icon: ShieldCheck, label: 'Cash on Delivery' },
              { icon: RotateCcw, label: '7-Day Returns' },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="flex flex-col items-center gap-2">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FFC107]/25 text-[#0A0A0A]">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-[11px] font-bold leading-tight text-[#18181B]">
                  {label}
                </span>
              </div>
            ))}
          </div>
          <a
            href="mailto:Martdubaishop@gmail.com"
            className="mt-6 inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#52525B] hover:text-[#0A0A0A]"
          >
            <Mail className="h-3.5 w-3.5 text-[#B88400]" />
            Martdubaishop@gmail.com
          </a>
        </div>
      </section>

      {/* Row 2: Customer Ratings Summary + Recent Feedbacks + Inline Add a Review */}
      <section
        id="add-review"
        className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5"
      >
        {/* Left: Real Rating Summary */}
        <div className="luxe-card flex flex-col justify-center rounded-[24px] p-6 lg:col-span-4">
          <span className="gold-pill-badge inline-flex w-fit items-center rounded-full px-3.5 py-1 text-[10px] font-black uppercase tracking-wider">
            What Our Customers Say
          </span>
          <h3 className="font-editorial mt-3 text-xl font-bold text-[#0A0A0A]">
            Customer Ratings
          </h3>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-display text-5xl font-extrabold text-[#0A0A0A] tabular-nums">
              {avgRating !== null ? avgRating.toFixed(1) : '—'}
            </span>
            <span className="text-lg font-bold text-[#71717A]">/5</span>
          </div>
          <div className="mt-2 flex items-center gap-1 text-[#FFC107]">
            {[1, 2, 3, 4, 5].map((s) => (
              <Star
                key={s}
                className={`h-5 w-5 ${
                  avgRating !== null && s <= Math.round(avgRating)
                    ? 'fill-current'
                    : 'text-black/15'
                }`}
              />
            ))}
          </div>
          <p className="mt-2 text-xs font-medium text-[#52525B]">
            {approved.length > 0
              ? `Based on ${approved.length} verified ${approved.length === 1 ? 'review' : 'reviews'}`
              : 'Be the first to rate MART DUBAI.SHOP'}
          </p>
        </div>

        {/* Center: Approved Recent Feedbacks */}
        <div className="luxe-card flex flex-col rounded-[24px] p-6 lg:col-span-4">
          <h3 className="font-editorial text-xl font-bold text-[#0A0A0A]">
            Trending Feedbacks
          </h3>
          {approved.length === 0 ? (
            <div className="mt-4 flex flex-1 items-center justify-center rounded-xl border border-dashed border-black/15 bg-[#FAF9F6] p-5 text-center text-xs text-[#52525B]">
              No reviews yet — be the first to share your experience!
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {approved.slice(0, 2).map((r) => (
                <div
                  key={`trend-${r.id}`}
                  className="rounded-xl border border-black/8 bg-[#FAF9F6] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-[#0A0A0A]">
                      {r.authorName}
                    </span>
                    <span className="flex items-center text-[#FFC107]">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`h-3 w-3 ${s <= r.rating ? 'fill-current' : 'text-black/15'}`}
                        />
                      ))}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-[#3F3F46]">{r.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Add a Review Form */}
        <div className="luxe-card rounded-[24px] p-6 lg:col-span-4">
          <h3 className="font-editorial text-xl font-bold text-[#0A0A0A]">Add a Review</h3>
          <form onSubmit={handleSubmit} className="mt-3 space-y-2.5" noValidate>
            <div>
              <span className="text-[11px] font-bold text-[#3F3F46]">
                Add Your Rating <span className="text-[#E53935]">*</span>
              </span>
              <div className="mt-1 flex items-center gap-1">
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
                      className={`h-5 w-5 ${
                        star <= activeStar
                          ? 'fill-[#FFC107] text-[#FFC107]'
                          : 'fill-transparent text-black/20'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                required
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Your Name *"
                maxLength={80}
                className="h-9 w-full rounded-xl border border-black/15 bg-[#FAF9F6] px-3 text-xs text-[#0A0A0A] outline-none focus:border-[#FFC107] focus:bg-white"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com *"
                maxLength={160}
                className="h-9 w-full rounded-xl border border-black/15 bg-[#FAF9F6] px-3 text-xs text-[#0A0A0A] outline-none focus:border-[#FFC107] focus:bg-white"
              />
            </div>

            <textarea
              rows={2}
              required
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Write your review here... *"
              maxLength={800}
              className="w-full resize-none rounded-xl border border-black/15 bg-[#FAF9F6] px-3 py-2 text-xs text-[#0A0A0A] outline-none focus:border-[#FFC107] focus:bg-white"
            />

            {error && (
              <p className="rounded-lg bg-rose-50 px-3 py-1.5 text-[11px] font-semibold text-rose-700">
                {error}
              </p>
            )}
            {success && (
              <p className="flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                Submitted for approval. Thank you!
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-gold inline-flex h-9 w-full items-center justify-center gap-1.5 text-xs font-extrabold disabled:opacity-55"
            >
              <Send className="h-3.5 w-3.5" />
              {submitting ? 'Submitting...' : 'Submit'}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
