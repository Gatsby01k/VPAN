import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { NLink as Link } from '../components/NetworkLayout';
import { useLocale } from '../locale';
import { countries, label, paymentMethodLabel, type Language } from '../network';
import type { FitEntity } from '../providerFit';
import { counted, longDate } from '../wording';
import { ThreadPoint } from './PageThread';
import { SentenceSlot } from './SentenceSlot';
import './proof.css';

const sourceNoun = (count: number, language: Language) =>
  counted(
    count,
    language,
    ['primary source', 'primary sources'],
    ['первоисточник', 'первоисточника', 'первоисточников'],
  );

type Check = (typeof __EVIDENCE__.checks)[number];
/** What each provider publishes for a company registered there or abroad. */
const readAs = (check: Check, entity: FitEntity) =>
  check.providers.map(({ name, fit, local }) => ({ name, fit: entity === 'local' ? local : fit }));
const publishedFor = (check: Check, entity: FitEntity) =>
  readAs(check, entity).filter(({ fit }) => fit === 'documented').length;

/* Each check is a brass-eyed tag with the count that matters, every provider's status and the
   sources behind it. On the home page the page's thread runs through all three. */
export function CheckTags({
  threaded,
  entity = 'foreign',
  turned,
}: {
  threaded?: boolean;
  entity?: FitEntity;
  /** The reader has changed the company, so the figures turn over instead of just standing. */
  turned?: boolean;
}) {
  const { t, language } = useLocale();
  const fits = {
    documented: t('Published model', 'Схема опубликована'),
    confirm: t('To confirm', 'Уточнить'),
    'local-entity-required': t('Local entity required', 'Нужно местное юрлицо'),
  };
  return (
    <ol className="proof-tags" data-turned={turned || undefined}>
      {__EVIDENCE__.checks.map((check) => {
        const country = countries.find(({ id }) => id === check.country);
        return (
          <li key={check.id} className="proof-tag">
            {threaded && <ThreadPoint kind="pass" />}
            <article className="proof-card" aria-labelledby={'proof-' + check.id}>
              <h3 id={'proof-' + check.id} className="proof-where">
                {label(country, language)} · {paymentMethodLabel(check.method, language)}
              </h3>
              <p className="proof-count" key={entity}>
                <strong>{publishedFor(check, entity)}</strong> {t('of', 'из')}{' '}
                {check.providers.length}
                <span>
                  {entity === 'local'
                    ? t(
                        'providers with a published model for a local company',
                        'провайдеров с опубликованной схемой для местной компании',
                      )
                    : t(
                        'providers with a published model for a foreign company',
                        'провайдеров с опубликованной схемой для иностранной компании',
                      )}
                </span>
              </p>
              <ul className="proof-fits">
                {readAs(check, entity).map(({ name, fit }) => (
                  <li key={name} data-fit={fit}>
                    <span>{name}</span>
                    <span key={fit}>{fits[fit]}</span>
                  </li>
                ))}
              </ul>
              <footer className="proof-foot">
                <p>
                  {check.sources} {sourceNoun(check.sources, language)},{' '}
                  <time dateTime={check.reviewed}>{longDate(check.reviewed, language)}</time>
                </p>
                <Link to={check.path + (entity === 'local' ? '?entity=local' : '')}>
                  {t('Open the check', 'Открыть разбор')}
                  <ArrowUpRight size={18} aria-hidden="true" />
                </Link>
              </footer>
            </article>
          </li>
        );
      })}
    </ol>
  );
}

/* What the site already knows before anyone talks: three provider checks from the catalogue. The
   reader says where the company is registered and the tags answer for it. The figures are counted
   at build time from the research data, so they move with it and cannot be overstated. */
export function ProofTags() {
  const { t, language } = useLocale();
  const [entity, setEntity] = useState<FitEntity>('foreign');
  const [turned, setTurned] = useState(false);
  const { checks, sources, reviewed } = __EVIDENCE__;
  if (!checks.length) return null;
  return (
    <section className="proof" aria-labelledby="proof-title">
      <header className="proof-head">
        <p className="proof-kicker">{t('Provider checks', 'Разборы провайдеров')}</p>
        <h2 id="proof-title">
          {t('Checked', 'Проверено')} <em>{t('at the source.', 'по первоисточникам.')}</em>
        </h2>
        <p className="proof-lead">
          {t(
            'Which providers can take you on? We answer from their own documentation, with a link behind every finding.',
            'Какие провайдеры вас подключат? Отвечаем по их собственной документации, со ссылкой на каждый вывод.',
          )}
        </p>
        <p className="answer-sentence proof-setup">
          {t('My company is registered ', 'Моя компания зарегистрирована ')}
          <SentenceSlot
            slot="entity"
            name={t('Where is your company registered?', 'Где зарегистрирована компания?')}
            text={
              entity === 'local'
                ? t('in that country', 'в той же стране')
                : t('abroad', 'за рубежом')
            }
            value={entity}
            onChange={(value) => {
              setEntity(value as FitEntity);
              setTurned(true);
            }}
            end="."
          >
            <option value="foreign">{t('Abroad', 'За рубежом')}</option>
            <option value="local">{t('In that country', 'В той же стране')}</option>
          </SentenceSlot>
        </p>
        <p className="sr-only" role="status">
          {turned &&
            checks
              .map(
                (check) =>
                  `${label(
                    countries.find(({ id }) => id === check.country),
                    language,
                  )}: ${publishedFor(check, entity)} ${t('of', 'из')} ${check.providers.length}`,
              )
              .join(', ')}
        </p>
      </header>
      <CheckTags threaded entity={entity} turned={turned} />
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
