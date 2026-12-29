import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { Icon } from './Icon';

interface Props {
  title: string;
  onClose: () => void;
  children: ComponentChildren;
  /** `sheet` rises from the bottom on phones; `cinema` is a full dark screen. */
  look?: 'sheet' | 'cinema';
}

/**
 * Built on <dialog>, so focus trapping, Escape, the Android back button and
 * making the page behind inert are the browser's job.
 */
export const Dialog = ({ title, onClose, children, look = 'sheet' }: Props) => {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => ref.current?.showModal(), []);

  const close = () => {
    const dialog = ref.current;
    if (!dialog || dialog.classList.contains('closing')) return;
    dialog.classList.add('closing');
    Promise.allSettled(dialog.getAnimations().map((a) => a.finished)).then(() => dialog.close());
  };

  return (
    <dialog
      ref={ref}
      class={look}
      aria-label={title}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <header>
        <h2>{title}</h2>
        <button type="button" class="round" aria-label="Close" onClick={close}>
          <Icon name="close" />
        </button>
      </header>
      {children}
    </dialog>
  );
};
