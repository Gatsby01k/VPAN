import { SignatureArrow } from './ConnectionProtocol';
import { useEffect, useRef, type ReactNode } from 'react';
import { NLink as Link } from './NetworkLayout';
import { X } from 'lucide-react';
import { useLocale } from '../locale';

export function Brand({ compact = false }: { compact?: boolean }) {
  const { t } = useLocale();
  return (
    <Link
      to="/"
      className="brand"
      aria-label={
        compact
          ? t('VlaDDoS Network — home', 'VlaDDoS Network — на главную')
          : t('VlaDDoS Network — home', 'VlaDDoS Network — на главную')
      }
    >
      <span className="editorial-brand-mark" aria-hidden="true" />
      <span className="editorial-brand-caption">NETWORK</span>
    </Link>
  );
}

export function Action({
  to,
  children,
  secondary = false,
  className = '',
}: {
  to: string;
  children: ReactNode;
  secondary?: boolean;
  className?: string;
}) {
  return (
    <Link to={to} className={`action ${secondary ? 'action-secondary' : ''} ${className}`}>
      <span>{children}</span>
      <span className="action-icon">
        <SignatureArrow />
      </span>
    </Link>
  );
}

export function Reveal({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return <div className={className}>{children}</div>;
}

export function Eyebrow({ children, number }: { children: ReactNode; number?: string }) {
  return (
    <div className="eyebrow">
      <span className="signal-dot" />
      {number && <span className="eyebrow-index">{number} /</span>}
      <span>{children}</span>
    </div>
  );
}

export function PageHeading({
  eyebrow,
  title,
  accent,
  description,
}: {
  eyebrow: string;
  title: string;
  accent: string;
  description: string;
}) {
  return (
    <section className="page-heading wrap">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h1 className="display">
        <span>{title}</span>
        {accent && (
          <>
            {' '}
            <span className="display-accent accent">{accent}</span>
          </>
        )}
      </h1>
      <div className="page-heading-bottom">
        <p>{description}</p>
      </div>
    </section>
  );
}

let modalLocks = 0;
let originalOverflow = '';
export function Dialog({
  open,
  onClose,
  title,
  children,
  className = '',
  id,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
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
          <X size={21} />
        </button>
        {open && children}
      </div>
    </dialog>
  );
}

export function Spotlight({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`spotlight ${className}`}>{children}</div>;
}
