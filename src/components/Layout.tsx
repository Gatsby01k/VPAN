import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { Arrow, Sign, ToolSign } from './Ink';
import { NLink as Link } from './NetworkLayout';
import { QuickSearch } from './QuickSearch';
import { SiteMenu } from './SiteMenu';
import { Brand } from './UI';
import { documentLanguage, useLocale } from '../locale';
import { label, providerFitPaths, regions } from '../network';
import { pageSeo } from '../pageSeo';
import { paymentRouteId } from '../paymentRoute';
import { useGrowth } from '../growth';
import { countOutbound, recordPage } from './acquisition';
import { PageTurnArt } from './PageTurnArt';
import { completePageNavigation } from './pageTurn';
import { enterPlace, holdPlace, notePlace, openPlace, startPlaces } from './readerPlace';
import { Kept } from '../edition/Kept';
import { Wall } from '../edition/Wall';
import { startEditionMotion } from '../edition/motion';
import { savedThreads, threadsChanged } from '../threads';
import { toolPath, toolSuite } from '../toolSuite';
import './footer.css';
import './site-menu.css';

export function Header() {
  const { language, t } = useLocale();
  const location = useLocation();
  const otherLanguage = language === 'en' ? 'ru' : 'en';
  // Static HTML is shared by parameterized URLs. Add visit-specific context after hydration.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const languageParams = new URLSearchParams(hydrated ? location.search : '');
  languageParams.delete('lang');
  if (otherLanguage === 'ru') languageParams.set('lang', otherLanguage);
  const [menu, setMenu] = useState(false);
  const [command, setCommand] = useState(false);
  const [near, setNear] = useState<'menu' | 'search'>();
  const toolsMenu = useRef<HTMLDetailsElement>(null);
  // A request sent from this browser keeps its thread one click away.
  const [thread, setThread] = useState('');
  useEffect(() => {
    const sync = () => setThread(savedThreads()[0]?.key || '');
    sync();
    window.addEventListener(threadsChanged, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(threadsChanged, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  const currentPage = (path: string) =>
    path.startsWith('/#')
      ? location.pathname === '/' && location.hash === path.slice(1)
        ? 'location'
        : undefined
      : location.pathname === path || location.pathname.startsWith(`${path}/`)
        ? 'page'
        : undefined;
  useEffect(() => {
    setMenu(false);
    if (toolsMenu.current) toolsMenu.current.open = false;
  }, [location.pathname, location.hash, location.search]);
  useEffect(() => {
    const dismiss = (event: Event) => {
      const panel = toolsMenu.current;
      if (panel?.open && !panel.contains(event.target as Node)) panel.open = false;
    };
    const key = (e: KeyboardEvent) => {
      const panel = toolsMenu.current;
      if (e.key === 'Escape' && panel?.open) {
        panel.open = false;
        panel.querySelector('summary')?.focus();
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (panel) panel.open = false;
        setMenu(false);
        setCommand((v) => !v);
      }
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    window.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
      window.removeEventListener('keydown', key);
    };
  }, []);
  const links = [
    ['/network', t('Network', 'Сеть')],
    ['/markets', t('Markets', 'Рынки')],
    ['/about', t('About', 'О нас')],
  ];
  const languageLink = (
    <Link
      className="counter-language"
      to={{
        pathname: location.pathname,
        search: languageParams.toString(),
        hash: hydrated ? location.hash : '',
      }}
      hrefLang={otherLanguage}
      replace
      aria-label={t('Switch to Russian', 'Переключить на английский')}
    >
      <Sign name="globe" />
      {language.toUpperCase()}
    </Link>
  );
  return (
    <>
      <a
        className="skip-link"
        href="#main"
        onClick={() => document.getElementById('main')?.focus({ preventScroll: true })}
      >
        {t('Skip to content', 'Перейти к содержимому')}
      </a>
      <header className="counter-header">
        <div className="counter-header-inner">
          <Brand />
          <nav className="counter-nav" aria-label={t('Main navigation', 'Основная навигация')}>
            {links.map(([path, label]) => (
              <Link key={path} to={path} aria-current={currentPage(path)}>
                {label}
              </Link>
            ))}
            <details ref={toolsMenu} className="counter-tools">
              <summary>
                {t('Tools', 'Инструменты')}
                <Sign name="chevron" />
              </summary>
              <div className="ed-tools-panel">
                <p className="ed-tools-title" aria-hidden="true">
                  {t('Instruments', 'Инструменты')} <em>{t('free to use', 'бесплатно')}</em>
                </p>
                {toolSuite.map((tool) => (
                  <Link
                    key={tool.id}
                    to={toolPath(tool)}
                    animate={!('hash' in tool)}
                    onClick={() => {
                      if (toolsMenu.current) toolsMenu.current.open = false;
                    }}
                  >
                    <ToolSign name={tool.sign} />
                    <strong>{label(tool.name, language)}</strong>
                    <small>
                      <Kept>{t(tool.line.en, tool.line.ru)}</Kept>
                    </small>
                  </Link>
                ))}
              </div>
            </details>
          </nav>
          <div className="counter-header-tools">
            <button
              className="counter-quick"
              onPointerDown={() => setNear('search')}
              onClick={() => setCommand(true)}
              aria-label={t('Search', 'Поиск')}
              aria-keyshortcuts="Meta+K Control+K"
            >
              <Sign name="search" />
            </button>
            <Link
              className="counter-thread"
              to="/workspace"
              aria-current={currentPage('/workspace')}
              data-live={thread ? '' : undefined}
            >
              <i aria-hidden="true" />
              {t('Workspace', 'Кабинет')}
            </Link>
            {languageLink}
            <Link
              className="btn counter-header-brief"
              to="/join"
              aria-current={currentPage('/join')}
              onClick={(event) => {
                if (
                  event.button !== 0 ||
                  event.altKey ||
                  event.ctrlKey ||
                  event.metaKey ||
                  event.shiftKey
                )
                  return;
                const field = document.querySelector<HTMLTextAreaElement>(
                  '.vn-letter textarea[name="message"]',
                );
                if (!field) return;
                event.preventDefault();
                field.focus({ preventScroll: true });
                field.scrollIntoView({ block: 'center', behavior: 'instant' });
              }}
              data-magnetic=""
            >
              {t('Get in touch', 'Связаться')}
              <Arrow />
            </Link>
            <button
              className="counter-menu-toggle"
              onPointerDown={() => setNear('menu')}
              onClick={() => setMenu(true)}
              aria-label={t('Open menu', 'Открыть меню')}
              aria-expanded={menu}
              aria-controls="site-menu"
              aria-haspopup="dialog"
            >
              <Sign name="menu" />
            </button>
          </div>
        </div>
      </header>
      <SiteMenu
        open={menu}
        near={near === 'menu'}
        onClose={() => setMenu(false)}
        onSearch={() => {
          setMenu(false);
          setCommand(true);
        }}
        here={location.pathname}
        live={Boolean(thread)}
      >
        {languageLink}
      </SiteMenu>
      <QuickSearch open={command} near={near === 'search'} onClose={() => setCommand(false)} />
    </>
  );
}

/* The page ends on the black cloth: where to go next in four short lists, then the wall with the
   network's tag. */
export function Footer() {
  const { language, t } = useLocale();
  return (
    <footer className="counter-footer cloth">
      <i className="torn" data-at="head" aria-hidden="true" />
      <div className="counter-footer-inner">
        <div className="foot-top">
          <p className="foot-line">
            {t('Good business starts', 'Хороший бизнес начинается')}{' '}
            <em>{t('with the right people.', 'с нужных людей.')}</em>
          </p>
          <div className="foot-direct">
            <Link className="btn" to="/join">
              {t('Write to us', 'Написать нам')}
              <Arrow />
            </Link>
            <a href="mailto:hello@vladdos.com">hello@vladdos.com</a>
          </div>
        </div>
        <nav className="foot-nav" aria-label={t('Footer navigation', 'Навигация в подвале')}>
          <div>
            <h2>{t('Tools', 'Инструменты')}</h2>
            <ul>
              {toolSuite.map((tool) => (
                <li key={tool.id}>
                  <Link to={toolPath(tool)}>{label(tool.name, language)}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2>{t('Markets', 'Рынки')}</h2>
            <ul>
              {regions.map((region) => (
                <li key={region.id}>
                  <Link to={'/markets?region=' + region.id}>{label(region, language)}</Link>
                </li>
              ))}
              <li>
                <Link to="/markets">{t('All markets', 'Все рынки')}</Link>
              </li>
            </ul>
          </div>
          <div>
            <h2>{t('Network', 'Сеть')}</h2>
            <ul>
              <li>
                <Link to="/network">{t('How it works', 'Как это работает')}</Link>
              </li>
              <li>
                <Link to="/industries">{t('Industries', 'Индустрии')}</Link>
              </li>
              <li>
                <Link to="/knowledge">{t('Field notes', 'Материалы')}</Link>
              </li>
              <li>
                <Link to="/about">{t('About us', 'О нас')}</Link>
              </li>
            </ul>
          </div>
          <div>
            <h2>{t('Yours', 'Ваше')}</h2>
            <ul>
              <li>
                <Link to="/workspace">{t('Workspace', 'Кабинет')}</Link>
              </li>
              <li>
                <Link to="/find-a-partner">{t('Find a partner', 'Найти партнёра')}</Link>
              </li>
              <li>
                <Link to="/contact">{t('Contact', 'Контакты')}</Link>
              </li>
            </ul>
          </div>
        </nav>
        <div className="foot-base">
          <span>© {new Date().getUTCFullYear()} VlaDDoS Network</span>
          <Link to="/privacy">{t('Privacy', 'Конфиденциальность')}</Link>
          <Link to="/terms">{t('Terms', 'Условия')}</Link>
          <button
            type="button"
            onClick={() => {
              window.scrollTo({
                top: 0,
                behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
                  ? 'instant'
                  : 'smooth',
              });
              document.getElementById('main')?.focus({ preventScroll: true });
            }}
          >
            {t('Back to top', 'Наверх')}
            <Arrow way="up" />
          </button>
        </div>
      </div>
      <Wall />
    </footer>
  );
}

function updatePageHead(seo: ReturnType<typeof pageSeo>) {
  const { title, description, type, indexable, public: page } = seo;
  const head = document.head;
  const update = (
    tag: 'meta' | 'link' | 'script',
    identity: Record<string, string>,
    value: string | undefined,
  ) => {
    const selector =
      tag +
      Object.entries(identity)
        .map(([key, entry]) => `[${key}="${entry}"]`)
        .join('');
    let element = head.querySelector(selector);
    if (value === undefined) {
      element?.remove();
      return;
    }
    if (!element) {
      element = document.createElement(tag);
      for (const [key, entry] of Object.entries(identity)) element.setAttribute(key, entry);
      head.appendChild(element);
    }
    if (tag === 'script') {
      if (element.textContent !== value) element.textContent = value;
    } else {
      const attribute = tag === 'meta' ? 'content' : 'href';
      if (element.getAttribute(attribute) !== value) element.setAttribute(attribute, value);
    }
  };
  document.title = title;
  update('meta', { name: 'description' }, description);
  update('meta', { property: 'og:description' }, description);
  update('meta', { property: 'og:title' }, title);
  update('meta', { property: 'og:type' }, type);
  update('meta', { name: 'robots' }, indexable ? undefined : 'noindex, nofollow');
  update('link', { rel: 'canonical' }, page?.canonical);
  for (const hreflang of ['en', 'ru', 'pt-MZ', 'x-default'] as const)
    update('link', { rel: 'alternate', hreflang }, page?.alternates[hreflang]);
  update('meta', { property: 'og:url' }, page?.canonical);
  update('meta', { property: 'og:image' }, page?.image);
  update('meta', { property: 'og:locale' }, page?.locale);
  update('meta', { name: 'twitter:card' }, page && 'summary_large_image');
  update('meta', { name: 'twitter:title' }, page && title);
  update('meta', { name: 'twitter:description' }, page && description);
  update(
    'script',
    { type: 'application/ld+json', id: 'vladdos-page-schema' },
    page && JSON.stringify(page.structuredData),
  );
}

export function RouteEffects() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const language = documentLanguage(location.pathname, location.search);
  const { data } = useGrowth();
  const previousScrollLocation = useRef<typeof location | null>(null);
  useEffect(() => startEditionMotion(), []);
  useEffect(() => startPlaces(), []);
  useEffect(() => countOutbound(), []);
  useEffect(() => {
    updatePageHead(pageSeo(location.pathname, language, data));
  }, [location.pathname, language, data]);
  useEffect(() => {
    const timer = window.setTimeout(() => recordPage(location.pathname), 100);
    return () => clearTimeout(timer);
  }, [location.pathname]);
  useLayoutEffect(() => {
    const previous = previousScrollLocation.current;
    previousScrollLocation.current = location;
    const left = enterPlace(location);
    const changedPage = previous !== null && previous.pathname !== location.pathname;
    const backTo = navigationType === 'POP' ? left : undefined;
    // A planned route opens on the planner even when its link names no place.
    const planned = new URLSearchParams(location.search).has('routeMarket') ? paymentRouteId : '';
    const anchorId = location.hash.slice(1) || planned;
    if (!previous) return openPlace(left, anchorId);
    if (changedPage) {
      const filtered =
        navigationType === 'PUSH' &&
        location.state?.providerFitFilter === true &&
        providerFitPaths.includes(previous.pathname) &&
        providerFitPaths.includes(location.pathname);
      if (filtered) return notePlace();
      document.getElementById('main')?.focus({ preventScroll: true });
      if (backTo !== undefined) holdPlace(backTo);
      else {
        // A fragment that names no element (a shared calculation) opens a new page at its top.
        window.scrollTo({ top: 0, behavior: 'instant' });
        if (anchorId) holdPlace(anchorId);
      }
      notePlace();
      completePageNavigation(previous.pathname, location.pathname);
      return;
    }
    // A tool that writes its answers into the address leaves the reader where they are; a link to
    // the page already open takes them to its top.
    const answered =
      previous.hash === location.hash
        ? previous.search !== location.search
        : navigationType === 'REPLACE';
    if (answered) return notePlace();
    const frame = requestAnimationFrame(() => {
      const anchor = location.hash ? document.getElementById(location.hash.slice(1)) : null;
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (anchor) anchor.scrollIntoView({ behavior: still ? 'instant' : 'smooth' });
      else if (!location.hash) window.scrollTo({ top: backTo ?? 0, behavior: 'instant' });
      notePlace();
    });
    return () => cancelAnimationFrame(frame);
  }, [location.pathname, location.hash, location.search, location.key, navigationType]);
  return <PageTurnArt />;
}
