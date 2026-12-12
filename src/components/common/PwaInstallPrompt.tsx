import { Download, Smartphone, X } from 'lucide-react';
import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'nine7even_pwa_dismissed_v1';

export function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return window.localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [isIosHint, setIsIosHint] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as { standalone?: boolean }).standalone);
    if (isStandalone || dismissed) return;

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    const ua = window.navigator.userAgent.toLowerCase();
    const isIos = /iphone|ipad|ipod/.test(ua) && !/crios|fxios/.test(ua);
    if (isIos) {
      queueMicrotask(() => setIsIosHint(true));
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, [dismissed]);

  if (dismissed || (!deferredPrompt && !isIosHint)) return null;

  const dismiss = () => {
    setDismissed(true);
    setDeferredPrompt(null);
    setIsIosHint(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const result = await deferredPrompt.userChoice;
    if (result.outcome === 'accepted') {
      dismiss();
    }
  };

  return (
    <div
      role="region"
      aria-label="Install NINE7EVEN app"
      className="fixed right-4 bottom-20 left-4 z-40 flex items-center justify-between gap-3 rounded-xs border border-brand-black/15 bg-brand-black px-4 py-3 text-xs text-brand-white shadow-lg sm:left-auto sm:max-w-sm md:bottom-6"
    >
      <div className="flex items-center gap-2.5">
        <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
        <div>
          <p className="font-display font-bold uppercase">Install NINE7EVEN®</p>
          <p className="text-[11px] text-brand-white/75">
            {deferredPrompt
              ? 'Add to your home screen for instant drop access.'
              : 'Tap Share → Add to Home Screen in Safari.'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {deferredPrompt && (
          <button
            type="button"
            onClick={() => void handleInstall()}
            className="font-display inline-flex cursor-pointer items-center gap-1 rounded-xs bg-brand-white px-2.5 py-1.5 text-[11px] font-bold uppercase text-brand-black"
          >
            <Download className="h-3 w-3" aria-hidden="true" />
            <span>Install</span>
          </button>
        )}
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss install banner"
          className="cursor-pointer p-1 text-brand-white/70 hover:text-brand-white"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
