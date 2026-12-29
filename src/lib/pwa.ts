/** Installing, updating and running as an app. */
import { createStore } from './store';
import { toast } from './toast';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const installer = createStore({
  /** Opens the browser's install dialog, when it offers one. */
  prompt: undefined as (() => Promise<void>) | undefined,
  installed: matchMedia('(display-mode: standalone)').matches || !!(navigator as { standalone?: boolean }).standalone,
  /** iOS has no install dialog; it needs instructions instead. */
  ios: /iPhone|iPad/.test(navigator.userAgent),
});

const offerUpdate = (worker: ServiceWorker) =>
  toast({
    text: 'A new version is ready',
    sticky: true,
    action: {
      label: 'Update',
      run: () => {
        navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
        worker.postMessage('activate');
      },
    },
  });

export const initPwa = () => {
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installer.set({
      ...installer.get(),
      prompt: async () => {
        const { outcome } = await (e as InstallPromptEvent).prompt();
        installer.set({ ...installer.get(), prompt: undefined, installed: outcome === 'accepted' });
      },
    });
  });

  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js');
      if (registration.waiting) offerUpdate(registration.waiting);
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        // With no controller this is the first install, not an update.
        worker?.addEventListener('statechange', () => worker.state === 'installed' && registration.waiting && navigator.serviceWorker.controller && offerUpdate(worker));
      });
      // An installed app can stay open for days.
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void registration.update().catch(() => undefined));
    } catch {
      /* private mode or blocked: the app works without it */
    }
  });
};
