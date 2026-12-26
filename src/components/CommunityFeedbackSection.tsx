import { useState } from 'react';
import { ArrowRight, MessageSquare, Share2, Star, ThumbsUp } from 'lucide-react';
import type { ProductReview } from '../shared/types';

interface CommunityFeedbackSectionProps {
  reviews: ProductReview[];
  heading: string;
  subtitle: string;
  facebookUrl: string;
  onJumpToReviewForm: () => void;
}

const AVATAR_COLORS = [
  'bg-[#0A0A0A] text-[#FFC107]',
  'bg-[#FFC107] text-[#0A0A0A]',
  'bg-[#27272A] text-white',
];

function getInitials(name: string): string {
  const parts = (name || 'C').trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase().slice(0, 2) || 'C';
}

export function CommunityFeedbackSection({
  reviews,
  heading,
  subtitle,
  onJumpToReviewForm,
}: CommunityFeedbackSectionProps) {
  const approved = reviews.filter((r) => r.approved);
  const displayReviews = approved.slice(0, 3);
  const [likedIds, setLikedIds] = useState<number[]>([]);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const avgRating =
    approved.length > 0
      ? approved.reduce((sum, r) => sum + r.rating, 0) / approved.length
      : null;

  const toggleLike = (id: number) => {
    setLikedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleShare = (r: ProductReview) => {
    const shareText = `${r.authorName} rated MART DUBAI.SHOP ${r.rating}/5: "${r.comment}"`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareText).catch(() => {});
    }
    setCopiedId(r.id);
    window.setTimeout(() => setCopiedId((prev) => (prev === r.id ? null : prev)), 2000);
  };

  return (
    <section className="mx-auto w-full max-w-[1360px] px-4 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="gold-pill-badge inline-flex items-center rounded-full px-3.5 py-1 text-[10px] font-black uppercase tracking-wider">
            What Our Customers Say
          </span>
          <h2 className="font-editorial mt-2 text-2xl font-bold text-[#0A0A0A] sm:text-3xl">
            {heading}
          </h2>
          <p className="mt-1 text-xs text-[#52525B] sm:text-sm">{subtitle}</p>
        </div>

        {avgRating !== null && (
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#FFC107]/50 bg-[#FFFBEB] px-4 py-2">
              <div className="flex items-center text-[#FFC107]">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`h-4 w-4 ${s <= Math.round(avgRating) ? 'fill-current' : 'text-black/15'}`}
                  />
                ))}
              </div>
              <span className="text-sm font-black text-[#0A0A0A]">{avgRating.toFixed(1)}</span>
              <span className="text-xs font-medium text-[#52525B]">
                from {approved.length} {approved.length === 1 ? 'review' : 'reviews'}
              </span>
            </div>
          </div>
        )}
      </div>

      {displayReviews.length === 0 ? (
        <div className="luxe-card mt-5 flex flex-col items-center justify-center rounded-[22px] p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FFC107]/20 text-[#B88400]">
            <MessageSquare className="h-6 w-6" />
          </div>
          <h3 className="font-editorial mt-3 text-lg font-bold text-[#0A0A0A]">
            Be the first to share your experience
          </h3>
          <p className="mt-1 max-w-md text-xs text-[#52525B]">
            Only genuine, approved customer reviews appear here. Share your honest feedback below!
          </p>
          <button
            type="button"
            onClick={onJumpToReviewForm}
            className="btn-gold mt-4 inline-flex h-9 items-center gap-1.5 px-5 text-xs font-bold"
          >
            Write a Review
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          {displayReviews.map((review, idx) => {
            const liked = likedIds.includes(review.id);
            return (
              <article
                key={review.id}
                className="luxe-card flex flex-col rounded-[22px] p-5 transition hover:-translate-y-0.5 hover:border-[#FFC107]"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-black shadow-xs ${
                      AVATAR_COLORS[idx % AVATAR_COLORS.length]
                    }`}
                  >
                    {getInitials(review.authorName)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-bold text-[#0A0A0A]">
                      {review.authorName}
                    </h3>
                    <div className="mt-0.5 flex items-center text-[#FFC107]">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`h-3.5 w-3.5 ${s <= review.rating ? 'fill-current' : 'text-black/15'}`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <p className="mt-3 flex-1 text-xs leading-relaxed text-[#3F3F46] sm:text-[13px]">
                  {review.comment}
                </p>

                <div className="mt-4 flex items-center justify-between border-t border-black/8 pt-3">
                  <div className="flex items-center gap-3 text-[11px] font-bold text-[#71717A]">
                    <button
                      type="button"
                      onClick={() => toggleLike(review.id)}
                      className={`inline-flex items-center gap-1 transition hover:text-[#0A0A0A] ${
                        liked ? 'text-[#B88400]' : ''
                      }`}
                    >
                      <ThumbsUp className={`h-3.5 w-3.5 ${liked ? 'fill-current' : ''}`} />
                      {liked ? 'Helpful ✓' : 'Helpful'}
                    </button>
                    <button
                      type="button"
                      onClick={onJumpToReviewForm}
                      className="inline-flex items-center gap-1 transition hover:text-[#0A0A0A]"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      Reply
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShare(review)}
                      className="inline-flex items-center gap-1 transition hover:text-[#0A0A0A]"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      {copiedId === review.id ? 'Copied!' : 'Share'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
