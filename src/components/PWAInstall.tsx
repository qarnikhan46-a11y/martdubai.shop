import { useEffect, useRef, useState } from 'react';
import { Download, MoreVertical, Share, Smartphone, WifiOff, X } from 'lucide-react';
import {
  markPwaUninstalledInFirebase,
  recordPwaInstallCreateInFirebase,
  recordPwaInstallHeartbeatInFirebase,
} from '../lib/firebaseStore';
import type {
  PwaBrowserName,
  PwaInstallDeviceType,
  PwaInstallPlatform,
  PwaInstallSource,
} from '../shared/types';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'martdubai_pwa_banner_dismissed_at';
const DISMISS_COOLDOWN_MS = 3 * 24 * 60 * 60 * 1000; // 3 days
const INSTALL_ID_KEY = 'martdubai_pwa_install_id';
const INSTALL_RECORDED_KEY = 'martdubai_pwa_install_recorded';
const INSTALL_STATUS_KEY = 'martdubai_pwa_status';
const INSTALLED_AT_KEY = 'martdubai_pwa_installed_at_ms';
const SESSION_SYNCED_KEY = 'martdubai_pwa_session_synced';
const UNINSTALL_GRACE_MS = 10_000;

let sharedDeferredPrompt: BeforeInstallPromptEvent | null = null;
let pendingInstallSource: PwaInstallSource | null = null;
const promptListeners = new Set<(e: BeforeInstallPromptEvent | null) => void>();

function notifyPromptListeners() {
  for (const fn of promptListeners) {
    fn(sharedDeferredPrompt);
  }
}

function getOrCreateInstallId(): string {
  try {
    const existing = localStorage.getItem(INSTALL_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{6,100}$/.test(existing)) return existing;
    const uid =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/[^a-zA-Z0-9]/g, '').slice(0, 20)
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    const next = `pwa-${uid}`;
    localStorage.setItem(INSTALL_ID_KEY, next);
    return next;
  } catch {
    return `pwa-${Date.now().toString(36)}`;
  }
}

function detectInstallMetadata(): {
  platform: PwaInstallPlatform;
  deviceType: PwaInstallDeviceType;
  browser: PwaBrowserName;
} {
  if (typeof window === 'undefined') {
    return { platform: 'other', deviceType: 'desktop', browser: 'Other' };
  }
  const ua = window.navigator.userAgent;
  const isIPadOS = ua.includes('Mac') && 'ontouchend' in document;
  const isIOS = /iPad|iPhone|iPod/.test(ua) || isIPadOS;
  const isAndroid = /Android/i.test(ua);

  const platform: PwaInstallPlatform = isAndroid
    ? 'android'
    : isIOS
      ? 'ios'
      : /Windows|Macintosh|Linux|CrOS/i.test(ua)
        ? 'desktop'
        : 'other';

  const w = window.innerWidth;
  const deviceType: PwaInstallDeviceType =
    /iPad/i.test(ua) || isIPadOS || (isAndroid && !/Mobile/i.test(ua)) || (w >= 640 && w < 1024)
      ? 'tablet'
      : /iPhone|iPod|Android.*Mobile|Mobile/i.test(ua) || w < 640
        ? 'mobile'
        : 'desktop';

  let browser: PwaBrowserName = 'Other';
  if (/SamsungBrowser/i.test(ua)) browser = 'Samsung';
  else if (/Edg/i.test(ua)) browser = 'Edge';
  else if (/Firefox|FxiOS/i.test(ua)) browser = 'Firefox';
  else if (/Chrome|CriOS/i.test(ua)) browser = 'Chrome';
  else if (/Safari/i.test(ua)) browser = 'Safari';

  return { platform, deviceType, browser };
}

function normalizeCurrentPage(): string {
  if (typeof window === 'undefined') return '/';
  const raw = window.location.pathname || '/';
  return raw.slice(0, 200);
}

function setLocalInstallState(status: 'active' | 'uninstalled', recordedAtMs?: number) {
  try {
    localStorage.setItem(INSTALL_RECORDED_KEY, '1');
    localStorage.setItem(INSTALL_STATUS_KEY, status);
    if (typeof recordedAtMs === 'number') {
      localStorage.setItem(INSTALLED_AT_KEY, String(recordedAtMs));
    }
  } catch {
    // Ignore storage errors
  }
}

async function reportUninstallIfPreviouslyInstalled(): Promise<void> {
  if (typeof window === 'undefined' || detectStandalone()) return;
  let recorded = false;
  let localStatus = '';
  let installedAtMs = 0;
  try {
    recorded = localStorage.getItem(INSTALL_RECORDED_KEY) === '1';
    localStatus = localStorage.getItem(INSTALL_STATUS_KEY) || '';
    installedAtMs = Number(localStorage.getItem(INSTALLED_AT_KEY) || 0);
  } catch {
    return;
  }
  if (!recorded) return;
  if (localStatus === 'uninstalled') return;
  if (installedAtMs > 0 && Date.now() - installedAtMs < UNINSTALL_GRACE_MS) return;

  const installId = getOrCreateInstallId();
  const ok = await markPwaUninstalledInFirebase(installId, normalizeCurrentPage());
  if (ok) {
    setLocalInstallState('uninstalled');
  }
}

async function ensureInstallRecordCreated(source: PwaInstallSource, isAppUser: boolean): Promise<void> {
  const installId = getOrCreateInstallId();
  let alreadyRecorded = false;
  let localStatus = '';
  try {
    alreadyRecorded = localStorage.getItem(INSTALL_RECORDED_KEY) === '1';
    localStatus = localStorage.getItem(INSTALL_STATUS_KEY) || '';
  } catch {
    alreadyRecorded = false;
  }

  if (alreadyRecorded) {
    const updated = await recordPwaInstallHeartbeatInFirebase({
      installId,
      lastPage: normalizeCurrentPage(),
      exitPage: normalizeCurrentPage(),
      isAppUser,
      incrementSession: localStatus === 'uninstalled',
      status: 'active',
    });
    if (updated) {
      setLocalInstallState('active', Date.now());
      return;
    }
    // Fallback: record was deleted in Admin or missing — recreate cleanly
  }

  const meta = detectInstallMetadata();
  const ok = await recordPwaInstallCreateInFirebase({
    installId,
    platform: meta.platform,
    deviceType: meta.deviceType,
    browser: meta.browser,
    source,
    installPage: normalizeCurrentPage(),
    isAppUser,
  });
  if (ok) {
    setLocalInstallState('active', Date.now());
    try {
      sessionStorage.setItem(SESSION_SYNCED_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    sharedDeferredPrompt = e as BeforeInstallPromptEvent;
    notifyPromptListeners();
    // On Chrome/Edge/Samsung, beforeinstallprompt ONLY fires when the PWA is NOT currently installed.
    // Wait briefly to avoid false positives during install animation, then mark uninstalled.
    window.setTimeout(() => {
      if (!detectStandalone()) {
        void reportUninstallIfPreviouslyInstalled();
      }
    }, 1500);
  });
  window.addEventListener('appinstalled', () => {
    const source: PwaInstallSource = pendingInstallSource || 'browser_prompt';
    pendingInstallSource = null;
    sharedDeferredPrompt = null;
    notifyPromptListeners();
    void ensureInstallRecordCreated(source, true);
  });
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

function detectMobileOrTablet(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  const isTouchUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const isIPadOS = ua.includes('Mac') && 'ontouchend' in document;
  const isNarrowScreen = window.innerWidth < 1024;
  return isTouchUA || isIPadOS || isNarrowScreen;
}

function wasBannerDismissedRecently(): boolean {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts < DISMISS_COOLDOWN_MS;
  } catch {
    return false;
  }
}

function markBannerDismissed(): void {
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    // Ignore storage errors
  }
}

export function usePWAInstall(source: PwaInstallSource = 'header_button') {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    sharedDeferredPrompt,
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(detectStandalone);
  const [isIOS] = useState<boolean>(detectIOS);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    const listener = (e: BeforeInstallPromptEvent | null) => setDeferredPrompt(e);
    promptListeners.add(listener);

    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowGuide(false);
    };
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      promptListeners.delete(listener);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const canPromptNative = Boolean(deferredPrompt);

  const triggerInstall = async (): Promise<'installed' | 'dismissed' | 'guide'> => {
    if (deferredPrompt) {
      pendingInstallSource = source;
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      sharedDeferredPrompt = null;
      notifyPromptListeners();
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
        void ensureInstallRecordCreated(source, true);
        return 'installed';
      }
      pendingInstallSource = null;
      return 'dismissed';
    }
    setShowGuide(true);
    return 'guide';
  };

  return {
    isInstalled,
    isIOS,
    canPromptNative,
    showGuide,
    setShowGuide,
    triggerInstall,
  };
}

/**
 * Tracks installed-app sessions and exit pages (last page viewed when hiding/closing the app)
 * with minimal Firestore writes (1 session open + exit page only on hide/close).
 */
export function PwaRouteTracker({ currentPath }: { currentPath: string }) {
  const latestPathRef = useRef<string>(currentPath || '/');
  const lastReportedExitRef = useRef<string>('');

  useEffect(() => {
    latestPathRef.current = (currentPath || '/').slice(0, 200);
  }, [currentPath]);

  useEffect(() => {
    const standalone = detectStandalone();

    // Non-standalone browser tab: verify whether a previously installed PWA was removed
    if (!standalone) {
      const checkTimer = window.setTimeout(async () => {
        if (detectStandalone()) return;
        const nav = navigator as Navigator & {
          getInstalledRelatedApps?: () => Promise<Array<{ platform?: string; url?: string }>>;
        };
        if (typeof nav.getInstalledRelatedApps === 'function') {
          try {
            const apps = await nav.getInstalledRelatedApps();
            if (Array.isArray(apps) && apps.length === 0) {
              await reportUninstallIfPreviouslyInstalled();
            }
          } catch {
            // Ignore unsupported/blocked browser API errors
          }
        }
      }, 2200);
      return () => window.clearTimeout(checkTimer);
    }

    const installId = getOrCreateInstallId();
    let alreadyRecorded = false;
    let sessionSynced = false;
    let localStatus = '';
    try {
      alreadyRecorded = localStorage.getItem(INSTALL_RECORDED_KEY) === '1';
      sessionSynced = sessionStorage.getItem(SESSION_SYNCED_KEY) === '1';
      localStatus = localStorage.getItem(INSTALL_STATUS_KEY) || '';
    } catch {
      // Ignore storage errors
    }

    if (!alreadyRecorded || localStatus === 'uninstalled') {
      void ensureInstallRecordCreated('standalone_open', true);
    } else if (!sessionSynced) {
      try {
        sessionStorage.setItem(SESSION_SYNCED_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      void recordPwaInstallHeartbeatInFirebase({
        installId,
        lastPage: latestPathRef.current,
        exitPage: latestPathRef.current,
        isAppUser: true,
        incrementSession: true,
        status: 'active',
      });
    }

    const reportExit = () => {
      const exitPage = latestPathRef.current || '/';
      if (exitPage === lastReportedExitRef.current) return;
      lastReportedExitRef.current = exitPage;
      void recordPwaInstallHeartbeatInFirebase({
        installId,
        lastPage: exitPage,
        exitPage,
        isAppUser: true,
        incrementSession: false,
        status: 'active',
      });
    };

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') reportExit();
    };
    window.addEventListener('pagehide', reportExit);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', reportExit);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return null;
}

function InstallGuideModal({
  open,
  isIOS,
  onClose,
}: {
  open: boolean;
  isIOS: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-[#0A0A0A]/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Install MART DUBAI App"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-modal-in w-full max-w-sm rounded-t-3xl bg-white p-5 text-[#0A0A0A] shadow-2xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={`${import.meta.env.BASE_URL}pwa-192x192.png`}
              alt="MART DUBAI"
              className="h-12 w-12 shrink-0 rounded-2xl shadow-sm"
            />
            <div>
              <h3 className="font-display text-base font-extrabold leading-tight">
                {isIOS ? 'Install on iPhone / iPad' : 'Install MART DUBAI App'}
              </h3>
              <p className="mt-0.5 text-xs text-[#475569]">
                Add to your Home Screen for one-tap shopping.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install guide"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isIOS ? (
          <ol className="mt-4 space-y-2.5 text-xs font-semibold text-[#334155]">
            <li className="flex items-center gap-2.5 rounded-xl bg-amber-50/70 p-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#FFC107] text-[11px] font-black text-[#0A0A0A]">
                1
              </span>
              <span className="inline-flex flex-wrap items-center gap-1">
                Tap the <Share className="inline h-3.5 w-3.5 text-[#0A0A0A]" /> <strong>Share</strong> button in Safari
              </span>
            </li>
            <li className="flex items-center gap-2.5 rounded-xl bg-amber-50/70 p-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#FFC107] text-[11px] font-black text-[#0A0A0A]">
                2
              </span>
              <span>Scroll down and choose &ldquo;Add to Home Screen&rdquo;</span>
            </li>
            <li className="flex items-center gap-2.5 rounded-xl bg-amber-50/70 p-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#FFC107] text-[11px] font-black text-[#0A0A0A]">
                3
              </span>
              <span>Tap &ldquo;Add&rdquo; to open like a real app</span>
            </li>
          </ol>
        ) : (
          <ol className="mt-4 space-y-2.5 text-xs font-semibold text-[#334155]">
            <li className="flex items-center gap-2.5 rounded-xl bg-amber-50/70 p-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#FFC107] text-[11px] font-black text-[#0A0A0A]">
                1
              </span>
              <span className="inline-flex flex-wrap items-center gap-1">
                Tap your browser menu <MoreVertical className="inline h-3.5 w-3.5 text-[#0A0A0A]" />
              </span>
            </li>
            <li className="flex items-center gap-2.5 rounded-xl bg-amber-50/70 p-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#FFC107] text-[11px] font-black text-[#0A0A0A]">
                2
              </span>
              <span>Select <strong>Install app</strong> or <strong>Add to Home screen</strong></span>
            </li>
          </ol>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-4 h-11 w-full rounded-xl bg-[#FFC107] text-sm font-black text-[#0A0A0A] shadow-sm transition hover:brightness-95"
        >
          Got it
        </button>
      </div>
    </div>
  );
}

/**
 * Compact header install button (replaces footer install button).
 * Hides automatically once the app is running installed in standalone mode.
 */
export function PWAInstallButton({
  className = '',
}: {
  variant?: 'header' | 'footer';
  className?: string;
}) {
  const { isInstalled, isIOS, showGuide, setShowGuide, triggerInstall } = usePWAInstall('header_button');

  if (isInstalled) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => void triggerInstall()}
        title="Install Mobile App"
        aria-label="Install Mobile App"
        className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-xl bg-[#FFC107] px-2 text-[10px] font-black text-[#0A0A0A] shadow-xs transition hover:brightness-95 active:scale-95 sm:h-10 sm:gap-1.5 sm:px-3 sm:text-xs ${className}`}
      >
        <Download className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />
        <span className="hidden sm:inline">Install App</span>
      </button>

      <InstallGuideModal
        open={showGuide}
        isIOS={isIOS}
        onClose={() => setShowGuide(false)}
      />
    </>
  );
}

/**
 * Automatic install notification suggestion banner for Mobile & Tablet visitors.
 * Slides in cleanly below the sticky header so it never blocks bottom nav, WhatsApp, or SalesPopup.
 */
export function PWAInstallBanner({ hidden = false }: { hidden?: boolean }) {
  const { isInstalled, isIOS, showGuide, setShowGuide, triggerInstall } = usePWAInstall('install_banner');
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (isInstalled) return;
    if (!detectMobileOrTablet()) return;
    if (wasBannerDismissedRecently()) return;

    const timer = window.setTimeout(() => {
      if (!detectStandalone() && !wasBannerDismissedRecently()) {
        setVisible(true);
      }
    }, 2200);

    return () => window.clearTimeout(timer);
  }, [isInstalled]);

  if (isInstalled || (!visible && !showGuide) || (hidden && !showGuide)) return null;

  const handleDismiss = () => {
    setVisible(false);
    markBannerDismissed();
  };

  const handleInstall = async () => {
    const result = await triggerInstall();
    if (result === 'installed' || result === 'dismissed') {
      setVisible(false);
      if (result === 'dismissed') markBannerDismissed();
    } else {
      setVisible(false);
    }
  };

  return (
    <>
      {visible && !hidden && (
        <div
          role="region"
          aria-label="Install MART DUBAI App notification"
          className="animate-modal-in fixed inset-x-3 top-[calc(3.75rem+0.5rem)] z-[60] flex items-center gap-3 rounded-2xl border border-[#FFC107]/60 bg-[#0A0A0A]/95 p-3 text-white shadow-[0_18px_40px_-14px_rgba(0,0,0,0.55)] backdrop-blur-md sm:inset-x-auto sm:right-4 sm:top-[calc(4.25rem+0.5rem)] sm:w-[360px] lg:hidden"
        >
          <img
            src={`${import.meta.env.BASE_URL}pwa-192x192.png`}
            alt="MART DUBAI"
            className="h-11 w-11 shrink-0 rounded-xl shadow-sm"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs font-black text-white">
              <Smartphone className="h-3.5 w-3.5 shrink-0 text-[#FFC107]" />
              <span className="truncate">Install MART DUBAI App</span>
            </div>
            <p className="mt-0.5 truncate text-[11px] font-medium text-white/70">
              Faster access &amp; smooth mobile shopping
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleInstall()}
            className="shrink-0 rounded-xl bg-[#FFC107] px-3 py-1.5 text-xs font-black text-[#0A0A0A] shadow-xs transition hover:brightness-95 active:scale-95"
          >
            Install
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss install suggestion"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white/60 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <InstallGuideModal
        open={showGuide}
        isIOS={isIOS}
        onClose={() => setShowGuide(false)}
      />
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
