import { useEffect, useId, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Arrow, Sign } from './Ink';
import { useGrowth } from '../growth';
import { useLocale } from '../locale';
import { label } from '../network';
import { findPlaces, foundPart, placeKinds, quickPlaces } from '../quickSearch';
import { startPageTurn } from './pageTurn';
import { Dialog } from './UI';

function Found({ title, query }: { title: string; query: string }) {
  const part = query.trim() && foundPart(title, query);
  if (!part) return title;
  return (
    <>
      {title.slice(0, part[0])}
      <mark>{title.slice(...part)}</mark>
      {title.slice(part[1])}
    </>
  );
}

/* One line to type in and everything the site can open under it. */
export function QuickSearch({
  open,
  near,
  onClose,
}: {
  open: boolean;
  near: boolean;
  onClose: () => void;
}) {
  const { language, t } = useLocale();
  const { articles } = useGrowth().data;
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const resultsId = useId();
  const places = useMemo(() => quickPlaces(language, articles), [language, articles]);
  const found = findPlaces(places, query);
  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActive(0);
  }, [open]);
  useEffect(() => {
    if (open)
      document.getElementById(`${resultsId}-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, query, open, resultsId]);
  const go = (path: string) => {
    onClose();
    const url = new URL(path, 'https://local.invalid');
    if (language === 'ru') url.searchParams.set('lang', 'ru');
    const target = url.pathname + url.search + url.hash;
    if (!startPageTurn(url.pathname, () => navigate(target))) navigate(target);
  };
  return (
    <Dialog
      open={open}
      near={near}
      onClose={onClose}
      title={t('Search', 'Поиск')}
      className="quick-sheet"
    >
      <label className="quick-field">
        <Sign name="search" />
        <input
          autoFocus
          data-autofocus
          type="text"
          enterKeyHint="go"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              const step = event.key === 'ArrowDown' ? 1 : -1;
              setActive((index) =>
                found.length ? (index + step + found.length) % found.length : 0,
              );
            }
            if (event.key === 'Enter' && found[active]) {
              event.preventDefault();
              go(found[active].path);
            }
          }}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={resultsId}
          aria-activedescendant={found[active] ? `${resultsId}-${active}` : undefined}
          placeholder={t('Country, method or tool', 'Страна, метод, инструмент')}
          aria-label={t(
            'Search countries, payment methods, tools and pages',
            'Поиск по странам, методам оплаты, инструментам и страницам',
          )}
        />
      </label>
      <div
        className="quick-results"
        id={resultsId}
        role="listbox"
        aria-label={t('Results', 'Результаты')}
      >
        {found.map((place, index) => (
          <button
            key={place.path}
            id={`${resultsId}-${index}`}
            type="button"
            role="option"
            aria-selected={active === index}
            tabIndex={-1}
            onPointerMove={() => setActive(index)}
            onClick={() => go(place.path)}
          >
            <strong>
              <Found title={place.title} query={query} />
            </strong>
            <span>{place.note}</span>
            <em>{label(placeKinds[place.kind], language)}</em>
          </button>
        ))}
      </div>
      {!found.length && (
        <div className="quick-none">
          <p>
            {t('Nothing here by that name.', 'По этому запросу ничего нет.')}{' '}
            <em>{t('Ask us directly.', 'Спросите нас напрямую.')}</em>
          </p>
          <button type="button" className="btn" onClick={() => go('/join')}>
            {t('Write to us', 'Написать нам')}
            <Arrow />
          </button>
        </div>
      )}
      <p className="sr-only" role="status">
        {t('Results:', 'Найдено:')} {found.length}
      </p>
    </Dialog>
  );
}
