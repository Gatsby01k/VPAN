import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Download } from 'lucide-react';
import marketContext from '../../shared/market-context.json';
import { NLink } from '../components/NetworkLayout';
import { ThreadLink } from '../components/Editorial';
import { useLocale } from '../locale';
import { countries, label, paymentCostPath, paymentMethodLabel, providerFitLink } from '../network';
import { evidenceStates, rfpChecks, rfpFlows } from '../paymentRfp';
import { PageCover } from '../edition/PageCover';

type EvidenceState = keyof typeof evidenceStates;
type Flow = (typeof rfpFlows)[number]['id'];
type Review = { state: EvidenceState; reference: string };
type Assessment = Record<string, Review>;
const emptyReview: Review = { state: 'pending', reference: '' };
const providers = ['A', 'B'] as const;
const downloadText = (text: string) => 'data:text/plain;charset=utf-8,' + encodeURIComponent(text);

export function PaymentRfp() {
  const { language, t } = useLocale();
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const prefill = params.get('country') || '';
  const prefillMethod = params.get('method') || '';
  const prefillFlow = params.get('flow') || '';
  const [countryId, setCountry] = useState('');
  const [method, setMethod] = useState('');
  const [flow, setFlow] = useState<Flow>('collections');
  const [scopedAssessments, setScopedAssessments] = useState<Record<string, Assessment>>({});
  useEffect(() => {
    const market = countries.find((country) => country.id === prefill);
    setCountry(market?.id ?? '');
    setMethod(market?.methods.includes(prefillMethod) ? prefillMethod : '');
    setFlow(rfpFlows.find((entry) => entry.id === prefillFlow)?.id ?? 'collections');
  }, [prefill, prefillFlow, prefillMethod]);

  const country = countries.find((entry) => entry.id === countryId);
  const context = marketContext[countryId as keyof typeof marketContext];
  const flowLabel = label(
    rfpFlows.find((entry) => entry.id === flow),
    language,
  );
  const countryLabel = country ? `${label(country, language)} (${country.currency})` : '________';
  const methodLabel = method ? paymentMethodLabel(method, language) : '________';
  const scopeKey = JSON.stringify([countryId, method, flow]);
  const assessment = scopedAssessments[scopeKey] ?? {};
  const providerLabel = (provider: string) => t('Provider', 'Провайдер') + ' ' + provider;
  const reviewFor = (provider: string, criterion: string) =>
    assessment[`${provider}-${criterion}`] ?? emptyReview;
  const updateReview = (provider: string, criterion: string, update: Partial<Review>) => {
    const key = `${provider}-${criterion}`;
    setScopedAssessments((previous) => ({
      ...previous,
      [scopeKey]: {
        ...previous[scopeKey],
        [key]: { ...(previous[scopeKey]?.[key] ?? emptyReview), ...update },
      },
    }));
  };
  const scopeLines = [
    `${t('Market and local currency', 'Рынок и местная валюта')} — ${countryLabel}`,
    `${t('Payment flow', 'Сценарий платежа')} — ${flowLabel}`,
    `${t('Local payment method', 'Локальный метод')} — ${methodLabel}`,
  ];
  const template = [
    t('Request for proposal for a payment provider', 'Запрос предложения у платёжного провайдера'),
    '',
    ...scopeLines,
    t('Company and business category — ________', 'Компания и категория бизнеса — ________'),
    t(
      'Monthly volume, transaction count and average amount — ________',
      'Месячный оборот, число операций и средний чек — ________',
    ),
    t(
      'Requested settlement currency and launch date — ________',
      'Валюта расчётов и дата запуска — ________',
    ),
    '',
    ...(context ? [t(context.focus, context.focusRu), ''] : []),
    ...rfpChecks.map(
      (check, index) =>
        `${index + 1}. ${label(check.title, language)}\n${label(check.question, language)}`,
    ),
  ].join('\n');
  const comparison = [
    t('Payment provider comparison', 'Сравнение платёжных провайдеров'),
    ...scopeLines,
    '',
    ...rfpChecks.map((check) =>
      [
        label(check.title, language),
        ...providers.map((provider) => {
          const { state, reference } = reviewFor(provider, check.id);
          const note = state !== 'pending' && reference.trim();
          return `${providerLabel(provider)} — ${label(evidenceStates[state], language)}${note ? ` (${note})` : ''}`;
        }),
      ].join('\n'),
    ),
  ].join('\n');
  const suffix = `${countryId || 'template'}-${language}.txt`;
  const briefParams = new URLSearchParams({
    targetType: 'psp',
    capabilities: flow === 'both' ? 'collections,payouts' : flow,
  });
  if (country) briefParams.set('country', country.id);
  if (method) briefParams.set('methods', method);

  return (
    <>
      <PageCover
        art="rfp"
        folio={t('Payment operations', 'Платёжные операции')}
        title={t('RFP template', 'Шаблон RFP')}
        accent={t('for PSPs.', 'для PSP.')}
        lead={t(
          'Prepare a request for proposal (RFP) for your target market. Give two payment service providers the same requirements, then compare the evidence they supply.',
          'Подготовьте запрос предложения (RFP) под ваш рынок. Передайте двум платёжным провайдерам одинаковые требования и сравните, чем они подтвердят свои ответы.',
        )}
      />
      <div className="wrap rfp-workbench">
        <section aria-labelledby="rfp-scope">
          <h2 id="rfp-scope">{t('Prepare the request', 'Подготовьте запрос')}</h2>
          <div className="rfp-fields">
            <label>
              {t('Market', 'Рынок')}
              <select
                value={countryId}
                onChange={(event) => {
                  setCountry(event.target.value);
                  setMethod('');
                }}
              >
                <option value="">{t('Choose a country', 'Выберите страну')}</option>
                {countries.map((entry) => (
                  <option value={entry.id} key={entry.id}>
                    {label(entry, language)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('Payment flow', 'Сценарий платежа')}
              <select value={flow} onChange={(event) => setFlow(event.target.value as Flow)}>
                {rfpFlows.map((entry) => (
                  <option value={entry.id} key={entry.id}>
                    {label(entry, language)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('Local payment method', 'Локальный метод оплаты')}
              <select
                value={method}
                disabled={!country}
                onChange={(event) => setMethod(event.target.value)}
              >
                <option value="">{t('Leave open', 'Оставить открытым')}</option>
                {country?.methods.map((entry) => (
                  <option value={entry} key={entry}>
                    {paymentMethodLabel(entry, language)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {country && context && (
            <aside className="rfp-context" aria-label={t('Market context', 'Контекст рынка')}>
              <p>{t(context.focus, context.focusRu)}</p>
              <ThreadLink to={`/markets/${country.id}`} variant="utility">
                {t('Read the market profile', 'Изучить рынок')}
              </ThreadLink>
            </aside>
          )}
          <div className="rfp-export">
            <a className="action" href={downloadText(template)} download={`psp-rfp-${suffix}`}>
              {t('Download RFP template', 'Скачать шаблон RFP')}{' '}
              <Download aria-hidden="true" size={18} />
            </a>
          </div>
        </section>
        <section aria-labelledby="rfp-compare">
          <h2 id="rfp-compare">{t('Compare two PSP proposals', 'Сравните два предложения PSP')}</h2>
          <p>
            {t(
              'Ask both providers for the same documents and demonstrations. Only record evidence as reviewed after checking it against your requirements.',
              'Запросите у обоих провайдеров одинаковые документы и демонстрации. Отмечайте подтверждение как проверенное после сверки с вашими требованиями.',
            )}
          </p>
          <ol className="rfp-criteria">
            {rfpChecks.map((check) => (
              <li key={check.id}>
                <h3>{label(check.title, language)}</h3>
                <p>{label(check.question, language)}</p>
                <div className="rfp-fields rfp-provider-fields">
                  {providers.map((provider) => {
                    const review = reviewFor(provider, check.id);
                    const scope = `${providerLabel(provider)} — ${label(check.title, language)}`;
                    const reference = t('Evidence reference or note', 'Подтверждение или заметка');
                    return (
                      <div className="rfp-provider" key={provider}>
                        <label>
                          {providerLabel(provider)}
                          <select
                            aria-label={scope}
                            value={review.state}
                            onChange={(event) =>
                              updateReview(provider, check.id, {
                                state: event.target.value as EvidenceState,
                              })
                            }
                          >
                            {Object.entries(evidenceStates).map(([id, state]) => (
                              <option value={id} key={id}>
                                {label(state, language)}
                              </option>
                            ))}
                          </select>
                        </label>
                        {review.state !== 'pending' && (
                          <label>
                            {reference}
                            <input
                              aria-label={`${reference} — ${scope}`}
                              value={review.reference}
                              maxLength={180}
                              onChange={(event) =>
                                updateReview(provider, check.id, { reference: event.target.value })
                              }
                            />
                          </label>
                        )}
                      </div>
                    );
                  })}
                </div>
              </li>
            ))}
          </ol>
          <ul className="rfp-summary" aria-live="polite">
            {providers.map((provider) => {
              const verified = rfpChecks.filter(
                (check) => reviewFor(provider, check.id).state === 'evidenced',
              ).length;
              const gaps = rfpChecks.filter(
                (check) => reviewFor(provider, check.id).state === 'gap',
              ).length;
              return (
                <li key={provider}>
                  <strong>{providerLabel(provider)}</strong> {t('Evidence reviewed', 'Проверено')}{' '}
                  {verified}/{rfpChecks.length} ·{' '}
                  {t('Requirements unmet', 'Критериев не выполнено')} {gaps}
                </li>
              );
            })}
          </ul>
          <div className="rfp-export">
            <a
              className="action action-secondary"
              href={downloadText(comparison)}
              download={`psp-comparison-${suffix}`}
            >
              {t('Download comparison', 'Скачать сравнение')}{' '}
              <Download aria-hidden="true" size={18} />
            </a>
          </div>
          <p>
            {t(
              'Download a copy to keep your assessments and notes after you leave this page.',
              'Скачайте копию, чтобы сохранить оценки и заметки после ухода со страницы.',
            )}
          </p>
        </section>
        <section className="rfp-example" aria-labelledby="rfp-example-heading">
          <h2 id="rfp-example-heading">
            {t('Worked example for two Pix quotes', 'Пример сравнения двух предложений по Pix')}
          </h2>
          <p>
            {t(
              'Suppose both providers quote Pix acceptance for a Brazilian checkout. Provider A supplies a checkout test and a BRL settlement report that maps a payment to an order. Provider B lists Pix and a lower fee but supplies no report. Record the available evidence for A and request the same report from B before comparing the settlement terms and total cost.',
              'Допустим, два PSP предлагают приём Pix для бразильского интернет-магазина. Первый даёт тест оплаты и отчёт по расчётам в BRL, который связывает платёж с заказом. Второй указывает Pix и более низкую комиссию, но не предоставляет отчёт. Зафиксируйте подтверждения первого и запросите такой же отчёт у второго, прежде чем сравнивать расчёты и полную стоимость.',
            )}
          </p>
          <p>
            {t(
              'If a required method, the merchant entity, or the settlement arrangement is still open, resolve it before choosing a proposal. Evidence counts show progress through the checklist.',
              'Если обязательный метод, юрлицо мерчанта или схема расчётов ещё не подтверждены, уточните их до выбора предложения. Счётчик показывает, по скольким пунктам проверены подтверждения.',
            )}
          </p>
          <ul className="rfp-reading">
            <li>
              <NLink to={providerFitLink(country?.id, method || undefined)} animate={false}>
                {t('Check provider eligibility first', 'Проверить возможность подключения')}
              </NLink>
            </li>
            <li>
              <NLink to={paymentCostPath} animate={false}>
                {t(
                  'Compare actual PSP costs on your volume',
                  'Сравнить комиссии PSP на вашем обороте',
                )}
              </NLink>
            </li>
            <li>
              <NLink to="/markets/brazil">
                {t('Pix acceptance in Brazil', 'Приём Pix в Бразилии')}
              </NLink>
            </li>
            <li>
              <NLink to="/knowledge/payment-partner-evaluation">
                {t('PSP due diligence guide', 'Гайд по проверке PSP')}
              </NLink>
            </li>
            <li>
              <NLink to="/knowledge/payment-reconciliation-checklist#note-payout-calculator">
                {t(
                  'Test a PSP payout with the reconciliation calculator',
                  'Проверить выплату PSP в калькуляторе сверки',
                )}
              </NLink>
            </li>
          </ul>
          <ThreadLink to={`/find-a-partner?${briefParams}`}>
            {t('Use this scope to find a PSP', 'Найти PSP по этим требованиям')}
          </ThreadLink>
        </section>
      </div>
    </>
  );
}
