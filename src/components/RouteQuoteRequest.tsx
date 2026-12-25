import { useRef, useState, type FormEvent } from 'react';
import { Arrow } from './Ink';
import { useLocale } from '../locale';
import { countries, label, regions } from '../network';
import { saveOpportunity, validOpportunityContact } from '../opportunitySubmission';
import { PartnerOffer } from '../edition/PartnerOffer';
import { ThreadTag, tagDay } from '../edition/ThreadTag';
import { requestReader, type Reader } from '../partnerOffers';
import { newThreadKey, rememberThread, threadPath } from '../threads';
import { routeCapabilities, type PaymentRoute } from '../paymentRoute';
import { telegramDraft } from '../telegram';
import { useTelegramDelivery } from '../useDelivery';
import { acquisition, allowsAttribution } from './acquisition';
import { NLink } from './NetworkLayout';
import './route-quote.css';

const businesses = [
  {
    id: 'store',
    en: 'Online merchant',
    ru: 'Интернет-магазин / мерчант',
    industry: 'commerce',
    companyType: 'merchant',
  },
  {
    id: 'psp',
    en: 'Payment provider or aggregator',
    ru: 'Платёжный провайдер или агрегатор',
    industry: 'payments',
    companyType: 'psp',
  },
  {
    id: 'fintech',
    en: 'Fintech platform',
    ru: 'Финтех-платформа',
    industry: 'payments',
    companyType: 'strategic',
  },
  {
    id: 'gaming',
    en: 'iGaming or betting operator',
    ru: 'Оператор iGaming или беттинга',
    industry: 'igaming',
    companyType: 'merchant',
  },
  {
    id: 'exchange',
    en: 'Exchange or OTC business',
    ru: 'Обменный или OTC-бизнес',
    industry: 'exchange',
    companyType: 'otc',
  },
  {
    id: 'other',
    en: 'Other business',
    ru: 'Другой бизнес',
    industry: 'other',
    companyType: 'strategic',
  },
] as const;

type Outcome =
  | { status: 'idle' | 'invalid' | 'sending' }
  | { status: 'unavailable' | 'draft'; text: string }
  | {
      status: 'received';
      reference: string;
      scope: string;
      thread: string;
      day: string;
      reader: Reader;
    };

type QuoteRequestProps =
  | {
      route: PaymentRoute;
      scope: string;
      context: string;
      entry: 'payment-atlas' | 'payment-route' | 'pix-fit-check' | 'provider-fit-check';
    }
  // Crypto has no country of its own, so the form asks for the market.
  | { route?: undefined; entry: 'crypto-fit-check'; scope: string; context: string; named: boolean }
  | { route?: undefined; entry?: undefined; costSummary?: string };

export function RouteQuoteRequest(props: QuoteRequestProps) {
  const { t, language } = useLocale();
  const manualDelivery = useTelegramDelivery();
  const entry = props.entry ?? 'payment-fee-check';
  const coins = props.entry === 'crypto-fit-check';
  const fitReview = coins || entry === 'pix-fit-check' || entry === 'provider-fit-check';
  const costSummary = props.route || props.entry ? undefined : props.costSummary;
  const needsIncorporation =
    (coins && !props.named) || (fitReview && props.route?.registration === 'foreign');
  const [outcome, setOutcome] = useState<Outcome>({ status: 'idle' });
  const pending = useRef(false);
  const lastRequest = useRef<{ signature: string; id: string; key: string } | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending.current) return;
    const fields = new FormData(event.currentTarget);
    const contact = String(fields.get('contact') ?? '').trim();
    const business = businesses.find(({ id }) => id === fields.get('business'));
    const note = String(fields.get('note') ?? '').trim();
    const incorporation = String(fields.get('incorporation') ?? '')
      .trim()
      .slice(0, 100);
    const route = props.route;
    const market = countries.find(({ id }) => id === (route?.countryId ?? fields.get('country')));
    if (
      !market ||
      !business ||
      (needsIncorporation && !incorporation) ||
      !validOpportunityContact(contact) ||
      fields.get('consent') !== 'on'
    ) {
      setOutcome({ status: 'invalid' });
      return;
    }
    const scope = props.route
      ? props.scope
      : label(market, language) +
        ' · ' +
        (coins ? props.scope : t('Payment acceptance', 'Приём платежей'));
    const request = fitReview
      ? t(
          'Please quote a written onboarding and settlement review for my company.',
          'Прошу оценить стоимость письменной проверки подключения и зачисления средств для моей компании.',
        )
      : route
        ? t(
            'Please quote a scoped payment provider shortlist.',
            'Прошу оценить стоимость подбора платёжных провайдеров.',
          )
        : t(
            'Please quote a search for an alternative PSP and a comparison of its costs.',
            'Прошу оценить стоимость поиска альтернативного PSP и сравнения его комиссий.',
          );
    const context = props.entry
      ? props.context
      : fields.has('includeFees')
        ? costSummary
        : undefined;
    const origin = incorporation
      ? t('Country of incorporation', 'Страна регистрации компании') + ' · ' + incorporation
      : '';
    const message = [scope, business[language], context, origin, note].filter(Boolean).join('\n');
    const text = [request, message, contact].join('\n');
    if (manualDelivery) {
      setOutcome({ status: 'draft', text });
      return;
    }
    const payload = {
      side: 'need',
      industry: business.industry,
      companyType: business.companyType,
      countries: [market.id],
      capabilities: route ? routeCapabilities(route.flow) : ['collections'],
      methods: route?.method ? [route.method] : [],
      contact,
      consent: true,
      message,
      commercialIntent: request,
      requestedService: fitReview ? 'psp-fit-review' : 'sourcing-quote',
      ...(fitReview ? { targetType: 'psp' } : {}),
      language,
      attribution: allowsAttribution()
        ? {
            source: 'website',
            ...acquisition(),
            entry,
          }
        : {},
    };
    const signature = JSON.stringify(payload);
    if (lastRequest.current?.signature !== signature)
      lastRequest.current = { signature, id: crypto.randomUUID(), key: newThreadKey() };
    pending.current = true;
    setOutcome({ status: 'sending' });
    try {
      const { key } = lastRequest.current;
      const saved = await saveOpportunity(payload, lastRequest.current.id, key);
      const at = new Date().toISOString();
      if (saved.thread) rememberThread({ reference: saved.reference, key, at });
      setOutcome({
        status: 'received',
        reference: saved.reference,
        scope,
        thread: saved.thread ? key : '',
        day: tagDay(at, language),
        reader: requestReader(payload),
      });
    } catch {
      setOutcome({ status: 'unavailable', text });
    } finally {
      pending.current = false;
    }
  };

  const busy = outcome.status === 'sending';
  if (outcome.status === 'received') {
    return (
      <div className="route-quote-outcome" role="status">
        {outcome.thread && <ThreadTag reference={outcome.reference} caption={outcome.day} />}
        <p>
          {t('Quote request received for review', 'Запрос стоимости принят на рассмотрение')} ·{' '}
          <strong>{outcome.reference}</strong>
        </p>
        <p>{outcome.scope}</p>
        {outcome.thread && (
          <p>
            <NLink className="pg-link" to={threadPath(outcome.thread)}>
              {t('Open your thread', 'Открыть вашу нить')}
              <Arrow />
            </NLink>
          </p>
        )}
        <PartnerOffer place="receipt" small {...outcome.reader} />
      </div>
    );
  }

  return (
    <>
      {outcome.status === 'draft' && (
        <div className="route-quote-outcome">
          <p>
            {t(
              'Review the draft, then press Send in the private Telegram chat.',
              'Проверьте черновик, затем нажмите «Отправить» в личном чате Telegram.',
            )}
          </p>
          <textarea
            aria-label={t('Quote request draft', 'Черновик запроса стоимости')}
            readOnly
            rows={6}
            value={outcome.text}
          />
          <div className="route-quote-actions">
            <a
              className="btn"
              href={telegramDraft(outcome.text).href}
              target="_blank"
              rel="noreferrer"
            >
              {t('Open Telegram', 'Открыть Telegram')}
              <Arrow way="out" />
            </a>
            <button
              type="button"
              className="pg-link"
              onClick={() => setOutcome({ status: 'idle' })}
            >
              {t('Edit request', 'Изменить запрос')}
            </button>
          </div>
        </div>
      )}
      <form className="route-quote-form" onSubmit={submit} hidden={outcome.status === 'draft'}>
        <fieldset disabled={busy}>
          <legend className="sr-only">
            {t('Details for a shortlist quote', 'Данные для оценки стоимости подбора')}
          </legend>
          <div className="route-input-grid">
            {!props.route && (
              <label>
                {t('Target market', 'Целевой рынок')}
                <select name="country" required defaultValue="">
                  <option value="" disabled>
                    {t('Choose a country', 'Выберите страну')}
                  </option>
                  {regions.map((region) => (
                    <optgroup key={region.id} label={label(region, language)}>
                      {countries
                        .filter((country) => country.region === region.id)
                        .map((country) => (
                          <option value={country.id} key={country.id}>
                            {label(country, language)}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </select>
              </label>
            )}
            {needsIncorporation && (
              <label>
                {t('Country of incorporation', 'Страна регистрации компании')}
                <input name="incorporation" autoComplete="country-name" maxLength={100} required />
              </label>
            )}
            <label>
              {t('Your business', 'Ваш бизнес')}
              <select name="business" required defaultValue="">
                <option value="" disabled>
                  {t('Choose a category', 'Выберите категорию')}
                </option>
                {businesses.map((business) => (
                  <option key={business.id} value={business.id}>
                    {business[language]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('Email or @Telegram username', 'Email или @имя в Telegram')}
              <input
                name="contact"
                required
                maxLength={180}
                autoCapitalize="none"
                spellCheck={false}
              />
            </label>
          </div>
          <label>
            {t(
              fitReview
                ? 'Business website or requirement (optional)'
                : 'Deal-breaker or deadline (optional)',
              fitReview
                ? 'Сайт бизнеса или особое условие (необязательно)'
                : 'Критичное требование или срок (необязательно)',
            )}
            <textarea name="note" rows={2} maxLength={500} />
          </label>
          {costSummary && (
            <label className="route-consent">
              <input type="checkbox" name="includeFees" />
              <span>{t('Attach my fee calculation', 'Приложить мой расчёт комиссий')}</span>
            </label>
          )}
          <label className="route-consent">
            <input type="checkbox" required name="consent" />
            <span>
              {t('I agree to the', 'Я принимаю')}{' '}
              <NLink to="/privacy">{t('privacy notice', 'политику конфиденциальности')}</NLink>
              {t(
                ' and can be contacted about this request.',
                ' и согласен на связь по этому запросу.',
              )}
            </span>
          </label>
          <button className="btn" type="submit" aria-busy={busy || undefined}>
            {busy
              ? t('Submitting…', 'Отправляем…')
              : manualDelivery
                ? t('Review Telegram message', 'Проверить сообщение для Telegram')
                : t('Request a quote', 'Запросить стоимость')}
            <Arrow />
          </button>
        </fieldset>
        {outcome.status === 'invalid' && (
          <p role="alert">
            {needsIncorporation
              ? t(
                  'Enter your country of incorporation, business category and a valid contact.',
                  'Укажите страну регистрации, категорию бизнеса и корректный контакт.',
                )
              : props.route
                ? t(
                    'Choose a business category and enter a valid email or @Telegram username.',
                    'Укажите категорию бизнеса и корректный email или @имя в Telegram.',
                  )
                : t(
                    'Choose a market and business category and enter a valid email or @Telegram username.',
                    'Укажите рынок, категорию бизнеса и корректный email или @имя в Telegram.',
                  )}
          </p>
        )}
        {outcome.status === 'unavailable' && (
          <div className="route-quote-outcome">
            <p role="alert">
              {t(
                'We could not confirm receipt. Retry or prepare a message for Telegram.',
                'Получение запроса не подтверждено. Повторите отправку или подготовьте сообщение для Telegram.',
              )}
            </p>
            <button
              type="button"
              className="pg-link"
              onClick={() => setOutcome({ status: 'draft', text: outcome.text })}
            >
              {t('Prepare Telegram message', 'Подготовить сообщение для Telegram')}
            </button>
          </div>
        )}
      </form>
    </>
  );
}
