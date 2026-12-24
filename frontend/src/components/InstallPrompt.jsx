import { createContext, useContext, useEffect, useState, useCallback } from 'react';

const DISMISS_KEY = 'vibeclub_install_banner_dismissed';
const InstallContext = createContext(null);

function checkStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

function checkIosSafari() {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return isIos && isSafari;
}

export function InstallPromptProvider({ children }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(checkStandalone);
  const [isIosSafari] = useState(checkIosSafari);
  const [iosModalOpen, setIosModalOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(
    () => typeof window !== 'undefined' && sessionStorage.getItem(DISMISS_KEY) === '1'
  );

  useEffect(() => {
    const mq = window.matchMedia?.('(display-mode: standalone)');
    const onMqChange = (e) => setIsStandalone(e.matches || window.navigator.standalone === true);
    mq?.addEventListener?.('change', onMqChange);

    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const onInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
      setIosModalOpen(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      mq?.removeEventListener?.('change', onMqChange);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const canInstall = !isStandalone && (Boolean(deferredPrompt) || isIosSafari);

  const promptInstall = useCallback(async () => {
    if (isStandalone) return;
    if (deferredPrompt) {
      deferredPrompt.prompt();
      try {
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          setDeferredPrompt(null);
        }
      } catch {
        setDeferredPrompt(null);
      }
      return;
    }
    if (isIosSafari) {
      setIosModalOpen(true);
    }
  }, [deferredPrompt, isIosSafari, isStandalone]);

  const dismissBanner = useCallback(() => {
    setBannerDismissed(true);
    sessionStorage.setItem(DISMISS_KEY, '1');
  }, []);

  return (
    <InstallContext.Provider
      value={{
        canInstall,
        isStandalone,
        isIosSafari,
        iosModalOpen,
        setIosModalOpen,
        bannerDismissed,
        dismissBanner,
        promptInstall,
      }}
    >
      {children}
      <IosInstallModal />
    </InstallContext.Provider>
  );
}

export function useInstallPrompt() {
  const ctx = useContext(InstallContext);
  if (!ctx) throw new Error('useInstallPrompt must be used inside InstallPromptProvider');
  return ctx;
}

export function IosInstallModal() {
  const { iosModalOpen, setIosModalOpen } = useInstallPrompt();
  if (!iosModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center"
      onClick={() => setIosModalOpen(false)}
    >
      <div
        className="w-full max-w-sm rounded-xl border border-line bg-surface p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-base font-semibold text-ink">Install VibeClub on iPhone</h2>
          <button
            onClick={() => setIosModalOpen(false)}
            className="rounded-lg p-1 text-muted hover:bg-canvas hover:text-ink"
            aria-label="Close"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <ol className="mt-4 space-y-3 text-sm text-muted">
          <li className="flex items-center gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
              1
            </span>
            <span>
              Tap the <strong className="font-semibold text-ink">Share</strong> button in Safari&apos;s toolbar.
            </span>
          </li>
          <li className="flex items-center gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
              2
            </span>
            <span>
              Scroll down and tap <strong className="font-semibold text-ink">Add to Home Screen</strong>.
            </span>
          </li>
          <li className="flex items-center gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
              3
            </span>
            <span>
              Tap <strong className="font-semibold text-ink">Add</strong> to launch VibeClub full-screen.
            </span>
          </li>
        </ol>
        <button
          onClick={() => setIosModalOpen(false)}
          className="mt-5 w-full rounded-lg bg-accent py-2 text-sm font-medium text-white hover:bg-accent-hover"
        >
          Got it
        </button>
      </div>
    </div>
  );
}

export function MobileInstallBanner() {
  const { canInstall, bannerDismissed, dismissBanner, promptInstall } = useInstallPrompt();
  if (!canInstall || bannerDismissed) return null;

  return (
    <div className="flex items-center justify-between gap-2 border-b border-line bg-accent-soft px-3 py-2 md:hidden">
      <div className="min-w-0">
        <div className="truncate text-xs font-semibold text-ink">Get the VibeClub app</div>
        <div className="truncate text-[11px] text-muted">Faster rooms, calls &amp; full-screen mode</div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          onClick={promptInstall}
          className="rounded-lg bg-accent px-2.5 py-1 text-xs font-medium text-white hover:bg-accent-hover"
        >
          Install
        </button>
        <button
          onClick={dismissBanner}
          aria-label="Dismiss install banner"
          className="rounded-lg p-1 text-muted hover:text-ink"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}
