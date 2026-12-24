import { useEffect, useRef, type ReactNode } from 'react';
import { useLocale } from '../locale';
import { startFilm } from '../stage/film';

/* The page the film plays on: paper below, the canvas over it, the text on top. */
export function Film({ children }: { children: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const { language } = useLocale();
  useEffect(() => startFilm(host.current!), [language]);
  return (
    <div className="counterpart-home film" ref={host}>
      {children}
    </div>
  );
}
