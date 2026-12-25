import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';

const GATE_SESSION_KEY = 'martdubai_gate_seen_v1';

interface OpeningGateProps {
  storeName: string;
  logoUrl?: string;
  enabled: boolean;
}

/**
 * Luxury split-door grand opening curtain.
 * Plays once per browser session, respects prefers-reduced-motion and Admin toggle.
 */
export function OpeningGate({ storeName, logoUrl, enabled }: OpeningGateProps) {
  const [phase, setPhase] = useState<'idle' | 'hold' | 'open' | 'done'>('idle');

  useEffect(() => {
    if (!enabled) {
      setPhase('done');
      return;
    }

    try {
      if (sessionStorage.getItem(GATE_SESSION_KEY) === '1') {
        setPhase('done');
        return;
      }
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        sessionStorage.setItem(GATE_SESSION_KEY, '1');
        setPhase('done');
        return;
      }
      sessionStorage.setItem(GATE_SESSION_KEY, '1');
    } catch {
      // If sessionStorage is blocked, play safely once on mount
    }

    setPhase('hold');

    const openTimer = window.setTimeout(() => {
      setPhase('open');
    }, 520);

    const doneTimer = window.setTimeout(() => {
      setPhase('done');
    }, 1520);

    return () => {
      window.clearTimeout(openTimer);
      window.clearTimeout(doneTimer);
    };
  }, [enabled]);

  if (phase === 'idle' || phase === 'done') return null;

  const isOpening = phase === 'open';
  const [firstWord, ...restWords] = storeName.split('.');

  return (
    <div
      className={`fixed inset-0 z-[100] flex overflow-hidden ${
        isOpening ? 'pointer-events-none' : ''
      }`}
      aria-hidden={isOpening}
    >
      {/* Left Door */}
      <div
        className={`gate-panel-left relative flex h-full w-1/2 items-center justify-end overflow-hidden border-r border-amber-300/35 ${
          isOpening ? 'gate-open-left' : ''
        }`}
      >
        <div className="gate-surface-left absolute inset-0" />
        <div className="gate-arch-glow-left pointer-events-none absolute -right-24 top-1/2 h-96 w-96 -translate-y-1/2 rounded-full blur-3xl" />
      </div>

      {/* Right Door */}
      <div
        className={`gate-panel-right relative flex h-full w-1/2 items-center justify-start overflow-hidden border-l border-amber-300/35 ${
          isOpening ? 'gate-open-right' : ''
        }`}
      >
        <div className="gate-surface-right absolute inset-0" />
        <div className="gate-arch-glow-right pointer-events-none absolute -left-24 top-1/2 h-96 w-96 -translate-y-1/2 rounded-full blur-3xl" />
      </div>

      {/* Glowing Center Seam Line */}
      <div
        className={`gate-seam-glow pointer-events-none absolute inset-y-0 left-1/2 z-10 w-[2px] -translate-x-1/2 ${
          isOpening ? 'opacity-0 transition-opacity duration-300' : 'opacity-100'
        }`}
      />

      {/* Center Brand Crest */}
      <div
        className={`gate-crest pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-center px-6 text-center ${
          isOpening ? 'gate-crest-exit' : ''
        }`}
      >
        <div className="flex flex-col items-center gap-3 rounded-3xl border border-amber-200/30 bg-slate-950/65 px-8 py-6 shadow-[0_24px_80px_-16px_rgba(0,0,0,0.8)] backdrop-blur-md">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-300/40 bg-gradient-to-br from-amber-300/25 via-sky-400/20 to-blue-600/30 text-amber-200 shadow-inner">
            <Sparkles className="h-6 w-6" />
          </div>
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={storeName}
              className="h-12 w-auto max-w-[190px] object-contain brightness-110"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="font-logo text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {storeName.includes('.') ? (
                <>
                  {firstWord}
                  <span className="text-amber-300">.{restWords.join('.')}</span>
                </>
              ) : (
                storeName
              )}
            </div>
          )}
          <div className="text-[11px] font-semibold uppercase tracking-[0.28em] text-amber-200/85">
            Welcome to the Boutique
          </div>
        </div>
      </div>

      {/* Skip button */}
      {!isOpening && (
        <button
          type="button"
          onClick={() => {
            setPhase('open');
            window.setTimeout(() => setPhase('done'), 900);
          }}
          className="fixed bottom-6 right-6 z-30 rounded-full border border-white/25 bg-white/10 px-4 py-1.5 text-xs font-semibold text-white/90 backdrop-blur-md transition hover:bg-white/20"
        >
          Skip
        </button>
      )}
    </div>
  );
}
