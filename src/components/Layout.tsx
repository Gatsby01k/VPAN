import { EditorialRule, NavigationGlyph, SignatureArrow } from './ConnectionProtocol';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { NLink as Link } from './NetworkLayout';
import { ArrowUpRight, ChevronDown, CornerDownLeft, Globe2, Menu, Search } from 'lucide-react';
import { Brand, Dialog } from './UI';
import { documentLanguage, useLocale } from '../locale';
import {
  countries,
  label,
  paymentCostPath,
  providerFitPath,
  providerFitPaths,
  providerFitReviews,
  regions,
} from '../network';
import { pageSeo } from '../pageSeo';
import { paymentRouteLink } from '../paymentRoute';
import { paymentRfpPath } from '../paymentRfp';
import { useGrowth } from '../growth';
import { recordPage } from './acquisition';
import { PageTurnArt } from './PageTurnArt';
import { completePageNavigation, startPageTurn } from './pageTurn';
import { InstrumentGlyph, type Glyph } from '../edition/Glyphs';
import { startEditionMotion } from '../edition/motion';
import { savedThreads, threadsChanged } from '../threads';

function CommandMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { language, t } = useLocale();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const resultsId = useId();
  const items = [
    {
      title: t('Deal simulator', 'Расчёт сделки'),
      subtitle: t('Affiliate commissions and payout holds', 'Комиссии аффилиатов и условия выплат'),
      path: '/tools#deal',
    },
    {
      title: t('Check provider eligibility', 'Проверить подключение к PSP'),
      subtitle: t('Company and settlement requirements', 'Требования к юрлицу и зачислению'),
      path: providerFitPath,
    },
    ...providerFitReviews.map(({ country, method, path }) => ({
      title:
        label(
          countries.find(({ id }) => id === country),
          language,
        ) +
        ' · ' +
        method,
      subtitle: t('Provider onboarding check', 'Проверка подключения'),
      path,
    })),
    {
      title: t('Check PSP fees', 'Проверить комиссии PSP'),
      subtitle: t('Effective rate and quote comparison', 'Эффективная ставка и сравнение тарифов'),
      path: paymentCostPath,
    },
    {
      title: t('Payments 2030', 'Платежи 2030'),
      subtitle: t('How the money route gets shorter', 'Как сокращается путь денег'),
      path: '/tools#future',
    },
    {
      title: t('Payment provider RFP template', 'Шаблон RFP для платёжного провайдера'),
      subtitle: t('Compare proposals', 'Сравнить предложения'),
      path: paymentRfpPath,
    },
    {
      title: t('How the network works', 'Как работает сеть'),
      subtitle: t('Qualification and introductions', 'Проверка и знакомства'),
      path: '/network',
    },
    {
      title: t('Build a payment route', 'Собрать платёжный маршрут'),
      subtitle: t(
        'Market, payment methods and provider checks',
        'Страна, способы оплаты и проверка PSP',
      ),
      path: paymentRouteLink(),
    },
    {
      title: t('Write to us', 'Написать нам'),
      subtitle: t('Private partnership message', 'Личное сообщение о партнёрстве'),
      path: '/join',
    },
    {
      title: t('Industries', 'Отрасли'),
      subtitle: t('Your business context', 'Контекст бизнеса'),
      path: '/industries',
    },
    {
      title: t('Markets', 'Рынки'),
      subtitle: t('Asia / LATAM / Africa', 'Азия / Латинская Америка / Африка'),
      path: '/markets',
    },
    {
      title: t('Field notes', 'Материалы'),
      subtitle: t('Preparation for partnerships', 'Подготовка к партнёрству'),
      path: '/knowledge',
    },
    {
      title: t('About VlaDDoS Network', 'О VlaDDoS Network'),
      subtitle: t('Our principles', 'Наши принципы'),
      path: '/about',
    },
    {
      title: t('Start a conversation', 'Начать разговор'),
      subtitle: t('Direct contact', 'Прямой контакт'),
      path: '/contact',
    },
    ...regions.map((r) => ({
      title: t(r.en, r.ru),
      subtitle: t('Region / browse countries', 'Регион / страны'),
      path: '/markets?region=' + r.id,
    })),
    ...countries.map((c) => ({
      title: t(c.en, c.ru),
      subtitle:
        c.currency +
        ' / ' +
        t(regions.find((r) => r.id === c.region)!.en, regions.find((r) => r.id === c.region)!.ru),
      path: '/markets/' + c.id,
    })),
  ];
  const search = query.trim().toLocaleLowerCase();
  const filtered = items.filter((i) =>
    `${i.title} ${i.subtitle}`.toLocaleLowerCase().includes(search),
  );
  if (search) {
    const score = (item: (typeof items)[number]) => {
      const title = item.title.toLocaleLowerCase();
      return title === search ? 3 : title.startsWith(search) ? 2 : title.includes(search) ? 1 : 0;
    };
    filtered.sort((a, b) => score(b) - score(a));
  }
  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
    }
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
      onClose={onClose}
      title={t('Quick navigation', 'Быстрая навигация')}
      className="command-dialog counter-command"
    >
      <p className="command-eyebrow">{t('Quick navigation', 'Быстрая навигация')}</p>
      <div className="command-search">
        <Search size={20} />
        <input
          autoFocus
          data-autofocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((index) =>
                filtered.length
                  ? (index + (e.key === 'ArrowDown' ? 1 : -1) + filtered.length) % filtered.length
                  : 0,
              );
            }
            if (e.key === 'Enter' && filtered[active]) {
              e.preventDefault();
              go(filtered[active].path);
            }
          }}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={resultsId}
          aria-activedescendant={filtered[active] ? `${resultsId}-${active}` : undefined}
          placeholder={t('Where would you like to go?', 'Куда хотите перейти?')}
          aria-label={t('Search pages, regions and countries', 'Поиск страниц, регионов и стран')}
        />
        <kbd>ESC</kbd>
      </div>
      <div
        className="command-results"
        id={resultsId}
        role="listbox"
        aria-label={t('Destinations', 'Разделы')}
      >
        {filtered.length ? (
          filtered.map((i, index) => (
            <button
              key={i.path}
              id={`${resultsId}-${index}`}
              role="option"
              aria-selected={active === index}
              tabIndex={-1}
              onMouseEnter={() => setActive(index)}
              onClick={() => go(i.path)}
            >
              <span>
                <strong>{i.title}</strong>
                <small>{i.subtitle}</small>
              </span>
              <SignatureArrow />
            </button>
          ))
        ) : (
          <p className="empty-inline">
            {t(
              'No matches. Try a country or partner type.',
              'Нет совпадений. Попробуйте страну или тип партнёра.',
            )}
          </p>
        )}
      </div>
      <div className="command-footer">
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd> {t('Navigate', 'Выбрать')}
        </span>
        <span>
          <CornerDownLeft size={13} /> {t('Open', 'Открыть')}
        </span>
        <span className="command-count" role="status">
          {t('Results:', 'Найдено:')} {filtered.length}
        </span>
      </div>
    </Dialog>
  );
}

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
  const utilities = [
    ['/tools#deal', t('Deal simulator', 'Расчёт сделки')],
    [providerFitPath, t('Check providers', 'Проверить PSP')],
    [paymentRouteLink(), t('Plan a route', 'Спланировать платежи')],
    [paymentCostPath, t('Fee calculator', 'Калькулятор комиссий')],
    [paymentRfpPath, t('Compare PSP quotes', 'Сравнить предложения PSP')],
    ['/tools#future', t('Payments 2030', 'Платежи 2030')],
  ];
  const toolNotes: [Glyph, string][] = [
    ['scale', t('How a referral fee is shared', 'Как делится комиссия между партнёрами')],
    ['clasp', t('Who can sign with your company', 'Кто заключит договор с вашей компанией')],
    [
      'compass',
      t('Market, methods and checks in one plan', 'Рынок, методы и проверки в одном плане'),
    ],
    ['dial', t('Your effective rate and break-even', 'Эффективная и предельная ставка')],
    ['ledger', t('One request, replies side by side', 'Один запрос, ответы рядом')],
    ['globe', t('Cards, local rails, AI agents', 'Карты, местные системы, ИИ-агенты')],
  ];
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
                <ChevronDown size={14} aria-hidden="true" />
              </summary>
              <div className="ed-tools-panel">
                <p className="ed-tools-title" aria-hidden="true">
                  {t('Instruments', 'Инструменты')} <em>{t('free to use', 'бесплатно')}</em>
                </p>
                {utilities.map(([path, label], index) => (
                  <Link
                    key={path}
                    to={path}
                    animate={!path.includes('#')}
                    onClick={() => {
                      if (toolsMenu.current) toolsMenu.current.open = false;
                    }}
                  >
                    <InstrumentGlyph name={toolNotes[index][0]} />
                    <strong>{label}</strong>
                    <small>{toolNotes[index][1]}</small>
                  </Link>
                ))}
              </div>
            </details>
          </nav>
          <div className="counter-header-tools">
            <button
              className="counter-quick"
              onClick={() => setCommand(true)}
              aria-label={t('Open quick navigation', 'Открыть быструю навигацию')}
              aria-keyshortcuts="Meta+K Control+K"
            >
              <NavigationGlyph search />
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
              <Globe2 size={17} strokeWidth={1.55} aria-hidden="true" />
              {language.toUpperCase()}
            </Link>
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
              <SignatureArrow />
            </Link>
            <button
              className="counter-menu-toggle"
              onClick={() => setMenu(true)}
              aria-label={t('Open menu', 'Открыть меню')}
              aria-expanded={menu}
              aria-controls="mobile-navigation"
              aria-haspopup="dialog"
            >
              <Menu size={23} strokeWidth={1.6} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>
      <Dialog
        id="mobile-navigation"
        open={menu}
        onClose={() => setMenu(false)}
        title={t('Navigation', 'Навигация')}
        className="mobile-menu counter-menu"
      >
        <Brand />
        <button
          className="mobile-search"
          onClick={() => {
            setMenu(false);
            setCommand(true);
          }}
        >
          <Search size={18} />
          {t('Search the network', 'Поиск по сети')}
        </button>
        <div className="mobile-intents">
          <Link to={providerFitPath} onClick={() => setMenu(false)} animate={false}>
            {t('Check providers', 'Проверить PSP')}
            <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
          <Link to="/join" onClick={() => setMenu(false)}>
            {t('Write to us', 'Написать нам')}
            <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
          <Link to="/workspace" onClick={() => setMenu(false)}>
            {t('Workspace', 'Кабинет')}
            <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
        </div>
        <nav
          className="mobile-menu-links"
          aria-label={t('Mobile navigation', 'Мобильная навигация')}
        >
          {[
            ...links,
            ['/tools', t('Tools', 'Инструменты')],
            ['/industries', t('Industries', 'Отрасли')],
            ['/knowledge', t('Field notes', 'Материалы')],
            ['/contact', t('Contact', 'Контакты')],
          ].map(([path, label]) => (
            <div key={path}>
              <Link to={path} aria-current={currentPage(path)} onClick={() => setMenu(false)}>
                <i className="nav-eyelet" aria-hidden="true" />
                {label}
                <ArrowUpRight size={18} aria-hidden="true" />
              </Link>
            </div>
          ))}
        </nav>
        <nav className="mobile-utilities" aria-label={t('Tools', 'Инструменты')}>
          <strong>{t('Tools', 'Инструменты')}</strong>
          {utilities.slice(1).map(([path, label]) => (
            <Link key={path} to={path} onClick={() => setMenu(false)}>
              {label}
            </Link>
          ))}
        </nav>
      </Dialog>
      <CommandMenu open={command} onClose={() => setCommand(false)} />
    </>
  );
}

export function Footer() {
  const { t } = useLocale();
  return (
    <footer className="counter-footer counter-dark">
      <div className="counter-footer-inner">
        <div className="counter-footer-main">
          <div className="counter-footer-statement">
            <Brand />
            <p>
              {t('Good business starts', 'Хороший бизнес начинается')}
              <em>{t('with the right people.', 'с нужных людей.')}</em>
            </p>
            <a href="mailto:hello@vladdos.com">
              hello@vladdos.com
              <SignatureArrow />
            </a>
          </div>
          <nav aria-label={t('Footer navigation', 'Навигация в подвале')}>
            <div>
              <span className="folio">{t('EXPLORE', 'ИЗУЧИТЬ')}</span>
              <Link to="/network">{t('The network', 'Как работает сеть')}</Link>
              <Link to="/tools">{t('Free tools', 'Инструменты')}</Link>
              <Link to="/industries">{t('Industries', 'Индустрии')}</Link>
              <Link to="/markets">{t('Markets', 'Рынки')}</Link>
              <Link to="/about">{t('About us', 'О нас')}</Link>
            </div>
            <div>
              <span className="folio">{t('CONNECT', 'СВЯЗАТЬСЯ')}</span>
              <Link to="/join">
                {t('Write to us', 'Написать нам')}
                <SignatureArrow />
              </Link>
              <Link to="/contact">{t('Contact', 'Контакты')}</Link>
              <Link to="/knowledge">{t('Field notes', 'Материалы')}</Link>
            </div>
          </nav>
        </div>
        <EditorialRule />
        <div className="counter-footer-baseline">
          <span>© {new Date().getUTCFullYear()} VlaDDoS Network</span>
          <span className="counter-footer-geography">
            ASIA <i /> LATAM <i /> AFRICA
          </span>
          <div>
            <Link to="/privacy">{t('Privacy', 'Конфиденциальность')}</Link>
            <Link to="/terms">{t('Terms', 'Условия')}</Link>
            <button
              aria-label={t('Back to top', 'Вернуться наверх')}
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
              <SignatureArrow direction="up" />
            </button>
          </div>
        </div>
      </div>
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
    if (
      navigationType === 'PUSH' &&
      location.state?.providerFitFilter === true &&
      previous &&
      providerFitPaths.includes(previous.pathname) &&
      providerFitPaths.includes(location.pathname)
    )
      return;
    if (
      previous &&
      previous.pathname === location.pathname &&
      previous.hash === location.hash &&
      previous.search !== location.search
    )
      return;
    const scroll = () => {
      const changedPage = previous && previous.pathname !== location.pathname;
      if (changedPage) document.getElementById('main')?.focus({ preventScroll: true });
      const anchorId = location.hash.slice(1);
      const anchor = anchorId ? document.getElementById(anchorId) : null;
      if (anchor)
        anchor.scrollIntoView({
          behavior:
            changedPage || window.matchMedia('(prefers-reduced-motion: reduce)').matches
              ? 'instant'
              : 'smooth',
        });
      // A fragment that names no element (a shared calculation) opens a new page at its top.
      else if (!anchorId || changedPage) window.scrollTo({ top: 0, behavior: 'instant' });
      if (changedPage) completePageNavigation(previous.pathname, location.pathname);
    };
    if (previous?.pathname !== location.pathname && document.documentElement.dataset.pageTurn) {
      scroll();
      return;
    }
    const frame = requestAnimationFrame(scroll);
    return () => cancelAnimationFrame(frame);
  }, [location.pathname, location.hash, location.search, location.key, navigationType]);
  return <PageTurnArt />;
}
