import { ArrowUpRight } from 'lucide-react';
import { NLink as Link } from '../components/NetworkLayout';
import { useLocale } from '../locale';
import { countries, label, paymentMethodLabel, type Language } from '../network';
import { ThreadPoint } from './PageThread';
import './proof.css';

const sourceNoun = (count: number, language: Language) =>
  language === 'ru'
    ? ({ one: 'первоисточник', few: 'первоисточника', many: 'первоисточников' }[
        new Intl.PluralRules('ru').select(count) as 'one' | 'few' | 'many'
      ] ?? 'первоисточника')
    : count === 1
      ? 'primary source'
      : 'primary sources';

// "7 December 2026" and "7 декабря 2026", without the year suffix Russian dates otherwise carry.
const longDate = (value: string, language: Language) => {
  const date = new Date(value + 'T00:00:00Z');
  const day = new Intl.DateTimeFormat(language === 'ru' ? 'ru-RU' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(date);
  return `${day} ${date.getUTCFullYear()}`;
};

/* What the site already knows before anyone talks: three provider checks from the catalogue,
   read as a company from abroad reads them. Each is a brass-eyed tag on the page's thread with
   the count that matters, every provider's status and the sources behind it. The figures are
   counted at build time from the research data, so they move with it and cannot be overstated. */
export function ProofTags() {
  const { t, language } = useLocale();
  const { checks, sources, reviewed } = __EVIDENCE__;
  if (!checks.length) return null;
  const fits = {
    documented: t('Published model', 'Схема опубликована'),
    confirm: t('To confirm', 'Уточнить'),
    'local-entity-required': t('Local entity required', 'Нужно местное юрлицо'),
  };
  return (
    <section className="proof" aria-labelledby="proof-title">
      <header className="proof-head">
        <p className="proof-kicker">{t('Provider checks', 'Разборы провайдеров')}</p>
        <h2 id="proof-title">
          {t('Checked', 'Проверено')} <em>{t('at the source.', 'по первоисточникам.')}</em>
        </h2>
        <p className="proof-lead">
          {t(
            'Can a foreign company accept local payments? We answer from the providers’ own documentation, with a link behind every finding.',
            'Может ли иностранная компания принимать местные платежи? Отвечаем по документации самих провайдеров, со ссылкой на каждый вывод.',
          )}
        </p>
      </header>
      <ol className="proof-tags">
        {checks.map((check) => {
          const country = countries.find(({ id }) => id === check.country);
          const published = check.providers.filter(({ fit }) => fit === 'documented').length;
          return (
            <li key={check.id} className="proof-tag">
              <ThreadPoint kind="pass" />
              <article className="proof-card" aria-labelledby={'proof-' + check.id}>
                <h3 id={'proof-' + check.id} className="proof-where">
                  {label(country, language)} · {paymentMethodLabel(check.method, language)}
                </h3>
                <p className="proof-count">
                  <strong>{published}</strong> {t('of', 'из')} {check.providers.length}
                  <span>
                    {t(
                      'providers with a published model for a foreign company',
                      'провайдеров с опубликованной схемой для иностранной компании',
                    )}
                  </span>
                </p>
                <ul className="proof-fits">
                  {check.providers.map((provider) => (
                    <li key={provider.name} data-fit={provider.fit}>
                      <span>{provider.name}</span>
                      <span>{fits[provider.fit]}</span>
                    </li>
                  ))}
                </ul>
                <footer className="proof-foot">
                  <p>
                    {check.sources} {sourceNoun(check.sources, language)} ·{' '}
                    <time dateTime={check.reviewed}>{longDate(check.reviewed, language)}</time>
                  </p>
                  <Link to={check.path}>
                    {t('Open the check', 'Открыть разбор')}
                    <ArrowUpRight size={18} aria-hidden="true" />
                  </Link>
                </footer>
              </article>
            </li>
          );
        })}
      </ol>
      {sources > 0 && reviewed && (
        <p className="proof-total">
          <Link to="/markets">
            {sources} {sourceNoun(sources, language)}
          </Link>
          <span>
            {t(
              'Central banks, mobile operators and provider documentation, each linked where it is used. Last checked',
              'Центробанки, мобильные операторы и документация провайдеров, каждый со ссылкой там, где на него опираемся. Сверено',
            )}{' '}
            <time dateTime={reviewed}>{longDate(reviewed, language)}</time>.
          </span>
        </p>
      )}
      <ThreadPoint kind="rise" className="proof-rise" />
    </section>
  );
}
