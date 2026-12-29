import { createStore } from './store';

interface ToastMessage {
  text: string;
  action?: { label: string; run: () => void };
  /** Stay until dismissed or acted on. */
  sticky?: boolean;
}

export const toasts = createStore<ToastMessage | null>(null);
let timer = 0;

export const toast = (message: ToastMessage | null) => {
  clearTimeout(timer);
  toasts.set(message);
  if (message && !message.sticky) timer = window.setTimeout(() => toasts.set(null), message.action ? 6000 : 3000);
};
