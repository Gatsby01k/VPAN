import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Sign } from './Ink';
import { NLink as Link } from './NetworkLayout';
import { useLocale } from '../locale';

export function Brand() {
  const { t } = useLocale();
  return (
    <Link
      to="/"
      className="brand"
      aria-label={t('VlaDDoS Network — home', 'VlaDDoS Network — на главную')}
    >
      <span className="editorial-brand-mark" aria-hidden="true" />
      <span className="editorial-brand-caption">NETWORK</span>
    </Link>
  );
}

let modalLocks = 0;
let originalOverflow = '';
export function Dialog({
  open,
  near = false,
  onClose,
  title,
  children,
  className = '',
  id,
}: {
  open: boolean;
  /** A finger is already on the button that opens it. */
  near?: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // The inside is built once, while the finger is still down, and kept: the press only shows it.
  const [built, setBuilt] = useState(false);
  if ((open || near) && !built) setBuilt(true);
  const { t } = useLocale();
  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-autofocus], [autofocus]')?.focus();
    if (modalLocks++ === 0) {
      originalOverflow = document.documentElement.style.overflow;
      document.documentElement.style.overflow = 'hidden';
    }
    return () => {
      dialog.close();
      if (--modalLocks === 0) document.documentElement.style.overflow = originalOverflow;
    };
  }, [open]);
  return (
    <dialog
      ref={ref}
      id={id}
      className={`dialog ${className}`}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dialog-inner">
        <button
          type="button"
          className="dialog-close"
          onClick={onClose}
          aria-label={t('Close', 'Закрыть')}
        >
          <Sign name="close" />
        </button>
        {built && children}
      </div>
    </dialog>
  );
}
