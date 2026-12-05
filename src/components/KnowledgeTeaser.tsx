import { NLink as Link } from './NetworkLayout';
import { useGrowth } from '../growth';
import { useLocale } from '../locale';
import { FieldNotebook } from './FieldNotebook';
import { paymentRfpPath } from '../paymentRfp';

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
    <section className="field-shelf" aria-labelledby="field-shelf-title">
      <FieldNotebook />
      <div className="field-shelf-copy">
        <p className="world-label">{t('Field notes', 'Полевые заметки')}</p>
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
