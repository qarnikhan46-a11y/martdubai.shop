import { useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, Mail } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { HomepageContentConfig } from '../shared/types';

interface NewsletterSectionProps {
  content: HomepageContentConfig;
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function NewsletterSection({ content }: NewsletterSectionProps) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const clean = email.trim().toLowerCase();
    if (!EMAIL_RE.test(clean)) {
      setFeedback({ type: 'err', text: 'Please enter a valid email address.' });
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ ok: boolean; duplicate?: boolean; message?: string }>('/api/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: clean }),
      });
      setFeedback({
        type: 'ok',
        text: res.message || (res.duplicate ? 'You are already subscribed!' : 'Thank you for subscribing!'),
      });
      if (!res.duplicate) setEmail('');
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Subscription failed. Please try again.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="relative overflow-hidden rounded-[26px] border border-white/15 px-6 py-9 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.65)] sm:px-10 sm:py-11 lg:px-14"
      style={{
        background:
          'radial-gradient(ellipse 46% 110% at 8% 18%, rgba(var(--accent-rgb), 0.24) 0%, rgba(var(--accent-rgb), 0.06) 44%, transparent 72%), linear-gradient(120deg, var(--header-solid) 0%, var(--footer-bg) 100%)',
      }}
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        {/* Left heading block */}
        <div className="max-w-lg">
          <div className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.14em] text-[var(--accent-secondary)]">
            <span className="h-2 w-2 rounded-full bg-[var(--accent-bright)]" />
            NEWSLETTER
          </div>
          <h2 className="font-display mt-2.5 text-2xl font-black tracking-tight text-white sm:text-3xl lg:text-[34px]">
            {content.newsletterHeading || 'Join our community'}
          </h2>
          <p className="mt-2 text-sm text-white/80">
            {content.newsletterSubtitle || 'Get new arrivals and exclusive offers straight to your inbox.'}
          </p>
        </div>

        {/* Right rounded pill input + theme accent Subscribe button */}
        <div className="w-full max-w-[520px]">
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.08] p-1.5 backdrop-blur-sm transition focus-within:border-[var(--accent-bright)]"
            noValidate
          >
            <div className="flex min-w-0 flex-1 items-center gap-2.5 pl-3.5 pr-1">
              <Mail className="h-4 w-4 shrink-0 text-white/75" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={content.newsletterPlaceholder || 'Your email address'}
                maxLength={160}
                className="h-10 w-full min-w-0 bg-transparent text-sm font-medium text-white outline-none placeholder:text-white/60"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--accent-bright)] px-5 text-sm font-bold text-[var(--accent-ink)] transition hover:bg-[var(--accent-hover)] disabled:opacity-60 sm:px-6"
            >
              <span>{loading ? 'Joining...' : content.newsletterButtonLabel || 'Subscribe'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 pl-2">
            <p className="text-xs text-white/65">No spam. Unsubscribe anytime.</p>
            {feedback && (
              <p
                className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                  feedback.type === 'ok' ? 'text-[var(--accent-secondary)]' : 'text-rose-300'
                }`}
              >
                {feedback.type === 'ok' && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
                {feedback.text}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
