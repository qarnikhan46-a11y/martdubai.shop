import { useEffect, useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const mq = window.matchMedia?.('(display-mode: standalone)').matches;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return Boolean(mq || nav.standalone);
}

function detectIOS(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  const isIOSDevice = /iPad|iPhone|iPod/.test(ua);
  const isIPadOS = ua.includes('Mac') && 'ontouchend' in document;
  return isIOSDevice || isIPadOS;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(detectStandalone);
  const [isIOS] = useState<boolean>(detectIOS);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowIOSGuide(false);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const canInstall = !isInstalled && (Boolean(deferredPrompt) || isIOS);

  const triggerInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return {
    isInstalled,
    isIOS,
    canInstall,
    showIOSGuide,
    setShowIOSGuide,
    triggerInstall,
  };
}

export function PWAInstallButton({
  variant = 'footer',
  className = '',
}: {
  variant?: 'header' | 'footer';
  className?: string;
}) {
  const { isInstalled, canInstall, showIOSGuide, setShowIOSGuide, triggerInstall } = usePWAInstall();

  if (isInstalled || !canInstall) return null;

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={triggerInstall}
          title="Install App"
          aria-label="Install App"
          className={`btn-3d-soft inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-xs font-bold sm:h-10 sm:px-3 ${className}`}
        >
          <Download className="h-3.5 w-3.5 text-[#F5B400]" />
          <span className="hidden lg:inline">Install App</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={triggerInstall}
          className={`inline-flex items-center gap-2 rounded-xl border border-[#FFC107]/35 bg-[#FFC107]/15 px-3.5 py-2 text-xs font-bold text-[#FFF8DC] transition hover:bg-[#FFC107]/25 ${className}`}
        >
          <Smartphone className="h-4 w-4 text-[#FFE07A]" />
          <span>Install Mobile App</span>
        </button>
      )}

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-[#0A0A0A]/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Install on iPhone or iPad"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowIOSGuide(false);
          }}
        >
          <div className="animate-modal-in w-full max-w-sm rounded-t-3xl bg-white p-5 text-[#0A0A0A] shadow-2xl sm:rounded-3xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-extrabold">Install on iPhone / iPad</h3>
                <p className="mt-1 text-xs text-[#475569]">
                  Add MART DUBAI.SHOP to your Home Screen for one-tap fast shopping.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close install guide"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="mt-4 space-y-2.5 text-xs font-semibold text-[#334155]">
              <li className="flex items-center gap-2.5 rounded-xl bg-slate-50 p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#FFF2C2] text-[#F5B400]">
                  1
                </span>
                <span className="inline-flex flex-wrap items-center gap-1">
                  Tap the <Share className="inline h-3.5 w-3.5 text-[#F5B400]" /> Share button in Safari
                </span>
              </li>
              <li className="flex items-center gap-2.5 rounded-xl bg-slate-50 p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#FFF2C2] text-[#F5B400]">
                  2
                </span>
                <span>Scroll down and choose &ldquo;Add to Home Screen&rdquo;</span>
              </li>
              <li className="flex items-center gap-2.5 rounded-xl bg-slate-50 p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#FFF2C2] text-[#F5B400]">
                  3
                </span>
                <span>Tap &ldquo;Add&rdquo; in the top corner to launch like an app</span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="btn-3d mt-4 h-11 w-full rounded-xl text-sm font-bold"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  if (online) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 z-[65] flex -translate-x-1/2 items-center gap-2 rounded-full border border-amber-300/60 bg-[#0A0A0A]/95 px-4 py-2 text-xs font-bold text-amber-200 shadow-2xl backdrop-blur-md"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-300" />
      <span className="whitespace-nowrap">You are offline — showing saved view</span>
    </div>
  );
}
