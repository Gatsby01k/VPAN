import { NLink as Link } from './NetworkLayout';
import { useGrowth } from '../growth';
import { useLocale } from '../locale';
import { FieldNotebook } from './FieldNotebook';
import { paymentRfpPath } from '../paymentRfp';
import { Folio } from '../edition/Typeset';

export function KnowledgeTeaser({ market = '' }: { market?: string }) {
  const { data } = useGrowth();
  const { t } = useLocale();
  const guides = (
    market
      ? [
          ...data.articles.filter((g) => g.market === market),
          ...data.articles.filter((g) => !g.market),
        ]
      : data.articles
  ).slice(0, 3);
  const rfpLink = market ? `${paymentRfpPath}?country=${market}` : paymentRfpPath;
  return (
    <section
      className="field-shelf"
      id={market ? undefined : 'field-notes'}
      aria-labelledby="field-shelf-title"
      data-index-label={market ? undefined : 'Field notes|Материалы'}
      data-index-n={market ? undefined : '08'}
    >
      <FieldNotebook />
      <div className="field-shelf-copy">
        {market ? (
          <p className="world-label">{t('Field notes', 'Полевые заметки')}</p>
        ) : (
          <Folio n="08">{t('Field notes', 'Полевые заметки')}</Folio>
        )}
        <h2 id="field-shelf-title">
          {t('Before the first', 'До первого')} <em>{t('conversation.', 'разговора.')}</em>
        </h2>
        <ul className="field-shelf-index">
          <li>
            <Link to={rfpLink}>
              {market
                ? t(
                    'Prepare a PSP request for this market',
                    'Подготовить запрос PSP для этого рынка',
                  )
                : t('Payment provider RFP template', 'Шаблон RFP для платёжного провайдера')}
            </Link>
          </li>
          {guides.map((guide) => (
            <li key={guide.slug}>
              <Link to={'/knowledge/' + guide.slug}>{t(guide.title, guide.titleRu)}</Link>
            </li>
          ))}
        </ul>
        <Link className="field-library-link" to="/knowledge">
          {t('All field notes', 'Все материалы')}
        </Link>
      </div>
    </section>
  );
}
