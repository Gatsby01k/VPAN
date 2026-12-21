import { InstrumentGlyph } from '../edition/Glyphs';
import { useLocale } from '../locale';
import { countries, label } from '../network';
import { toolPath, toolSuite } from '../toolSuite';
import { NavigationGlyph } from './ConnectionProtocol';
import { NLink as Link } from './NetworkLayout';
import { Brand, Dialog } from './UI';
import type { CSSProperties, ReactNode } from 'react';

/* The menu a phone opens. The cord drops from the corner through an eyelet for every page and
   stops, on its chip, at the page being read. */
export function SiteMenu({
  open,
  onClose,
  onSearch,
  here,
  live,
  children,
}: {
  open: boolean;
  onClose: () => void;
  onSearch: () => void;
  /** The address being read, without its query. */
  here: string;
  /** A request sent from this browser is on its way. */
  live: boolean;
  /** The link to the page in the other language. */
  children: ReactNode;
}) {
  const { language, t } = useLocale();
  const links: [path: string, name: string, count?: number][] = [
    ['/network', t('Network', 'Сеть')],
    ['/markets', t('Markets', 'Рынки'), countries.length],
    ['/about', t('About', 'О нас')],
    ['/industries', t('Industries', 'Индустрии')],
    ['/knowledge', t('Field notes', 'Материалы')],
    ['/contact', t('Contact', 'Контакты')],
    ['/tools', t('Tools', 'Инструменты'), toolSuite.length],
  ];
  const inTools = toolSuite.some(
    (tool) => !('hash' in tool) && (here === tool.to || here.startsWith(tool.to + '/')),
  );
  const at = links.findIndex(
    ([path]) => here === path || here.startsWith(path + '/') || (path === '/tools' && inTools),
  );
  return (
    <Dialog
      id="site-menu"
      open={open}
      onClose={onClose}
      title={t('Menu', 'Меню')}
      className="menu-sheet"
    >
      {/* The logo may lead to the page that is already open: the menu closes all the same. */}
      <div
        className="menu-head"
        onClick={(event) => (event.target as Element).closest('a') && onClose()}
      >
        <Brand />
        <button type="button" onClick={onSearch} aria-label={t('Search', 'Поиск')}>
          <NavigationGlyph search />
        </button>
        {children}
      </div>
      <div className="menu-body">
        <nav
          className="menu-links"
          aria-label={t('Main navigation', 'Основная навигация')}
          style={{ '--at': at } as CSSProperties}
        >
          <span className="menu-cord" aria-hidden="true">
            <span>
              <svg viewBox="-20 -20 40 40">
                <circle r="18.4" fill="#f7ead2" stroke="#1d0f12" strokeWidth="1.8" />
                <circle
                  r="15.4"
                  fill="none"
                  stroke="#e0005f"
                  strokeWidth="5.4"
                  strokeDasharray="8.06"
                />
                <circle r="11.6" fill="#17100e" stroke="#e0b056" strokeWidth="1.4" />
                <path d="M-5.6-5.4h4L.4 2.7 3-5.4h2.8L1.5 6.2h-2.7Z" fill="#f3cd7d" />
              </svg>
            </span>
          </span>
          {links.map(([path, name, count], index) => (
            <Link
              key={path}
              to={path}
              aria-current={index === at ? (here === path ? 'page' : 'true') : undefined}
              onClick={onClose}
              style={{ '--n': index } as CSSProperties}
            >
              <span>
                {name}
                {count && <sup>{count}</sup>}
              </span>
              <i aria-hidden="true" />
            </Link>
          ))}
        </nav>
        <nav className="menu-tools" aria-label={t('Tools', 'Инструменты')}>
          {toolSuite.map((tool) => (
            <Link key={tool.id} to={toolPath(tool)} onClick={onClose} animate={!('hash' in tool)}>
              <InstrumentGlyph name={tool.glyph} />
              {label(tool.name, language)}
            </Link>
          ))}
        </nav>
      </div>
      <div className="menu-foot">
        <Link className="btn" to="/join" onClick={onClose}>
          {t('Write to us', 'Написать нам')}
        </Link>
        <Link className="btn btn-quiet" to="/workspace" onClick={onClose}>
          {live && <i aria-hidden="true" />}
          {t('Workspace', 'Кабинет')}
        </Link>
      </div>
    </Dialog>
  );
}
