import { useEffect, useRef, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import './partner-sentence.css';

/* One word of a sentence the reader can turn: a native select laid over the word itself, so a
   phone shows its own wheel and a keyboard gets a plain menu. The page opens on a still sentence;
   afterwards the word turns in only when it changes. */
export function SentenceSlot({
  slot,
  name,
  text,
  value,
  onChange,
  children,
  end,
  disabled,
  spinning,
}: {
  slot: string;
  /** The word's question in full, so a screen reader in forms mode keeps the context. */
  name: string;
  text: string;
  value: string;
  onChange: (value: string) => void;
  /** The options. */
  children: ReactNode;
  /** The stop or comma after the word: it stays with the word when the line breaks. */
  end?: string;
  disabled?: boolean;
  spinning?: boolean;
}) {
  const word = useRef<HTMLSpanElement>(null);
  const shown = useRef(text);
  useEffect(() => {
    if (shown.current === text) return;
    shown.current = text;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    word.current?.animate(
      [
        { opacity: 0, transform: 'translateY(0.55em) rotateX(-55deg)', filter: 'blur(3px)' },
        { opacity: 1, transform: 'none', filter: 'none' },
      ],
      { duration: 460, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    );
  }, [text]);
  return (
    <label className="answer-slot" data-slot={slot} data-spinning={spinning || undefined}>
      <span className="answer-line" aria-hidden="true">
        <span className="answer-word" ref={word}>
          {text}
        </span>
      </span>
      {end && <span className="answer-end">{end}</span>}
      <ChevronDown className="answer-caret" aria-hidden="true" />
      <select
        value={value}
        disabled={disabled}
        aria-label={name}
        onChange={(event) => onChange(event.target.value)}
      >
        {children}
      </select>
    </label>
  );
}
