import { useRef, useState, type FormEvent } from 'react';
import { useLocale } from '../locale';
import { saveOpportunity, validOpportunityContact } from '../opportunitySubmission';
import { routeCapabilities, type PaymentRoute } from '../paymentRoute';
import { telegramDraft } from '../telegram';
import { useTelegramDelivery } from '../useDelivery';
import { acquisition, allowsAttribution } from './acquisition';
import { NLink } from './NetworkLayout';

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
  | { status: 'received'; reference: string; scope: string };

export function RouteQuoteRequest({
  route,
  scope,
  registration,
  fromAtlas,
}: {
  route: PaymentRoute;
  scope: string;
  registration: string;
  fromAtlas: boolean;
}) {
  const { t, language } = useLocale();
  const manualDelivery = useTelegramDelivery();
  const [outcome, setOutcome] = useState<Outcome>({ status: 'idle' });
  const pending = useRef(false);
  const lastRequest = useRef<{ signature: string; id: string } | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending.current) return;
    const fields = new FormData(event.currentTarget);
    const contact = String(fields.get('contact') ?? '').trim();
    const business = businesses.find(({ id }) => id === fields.get('business'));
    const note = String(fields.get('note') ?? '').trim();
    if (!business || !validOpportunityContact(contact) || fields.get('consent') !== 'on') {
      setOutcome({ status: 'invalid' });
      return;
    }
    const request = t(
      'Please quote a scoped payment provider shortlist.',
      'Прошу оценить стоимость подбора платёжных провайдеров.',
    );
    const message = [scope, business[language], registration, note].filter(Boolean).join('\n');
    const text = [request, message, contact].join('\n');
    if (manualDelivery) {
      setOutcome({ status: 'draft', text });
      return;
    }
    const payload = {
      side: 'need',
      industry: business.industry,
      companyType: business.companyType,
      countries: [route.countryId],
      capabilities: routeCapabilities(route.flow),
      methods: route.method ? [route.method] : [],
      contact,
      consent: true,
      message,
      commercialIntent: request,
      requestedService: 'sourcing-quote',
      language,
      attribution: allowsAttribution()
        ? {
            source: 'website',
            ...acquisition(),
            entry: fromAtlas ? 'payment-atlas' : 'payment-route',
          }
        : {},
    };
    const signature = JSON.stringify(payload);
    if (lastRequest.current?.signature !== signature)
      lastRequest.current = { signature, id: crypto.randomUUID() };
    pending.current = true;
    setOutcome({ status: 'sending' });
    try {
      const reference = await saveOpportunity(payload, lastRequest.current.id);
      setOutcome({ status: 'received', reference, scope });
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
        <p>
          {t('Quote request received for review', 'Запрос стоимости принят на рассмотрение')} ·{' '}
          <strong>{outcome.reference}</strong>
        </p>
        <p>{outcome.scope}</p>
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
              className="route-primary"
              href={telegramDraft(outcome.text).href}
              target="_blank"
              rel="noreferrer"
            >
              {t('Open Telegram', 'Открыть Telegram')}
            </a>
            <button
              type="button"
              className="text-link"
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
              'Deal-breaker or deadline (optional)',
              'Критичное требование или срок (необязательно)',
            )}
            <textarea name="note" rows={2} maxLength={500} />
          </label>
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
          <button className="route-primary" type="submit">
            {busy
              ? t('Submitting…', 'Отправляем…')
              : manualDelivery
                ? t('Review Telegram message', 'Проверить сообщение для Telegram')
                : t('Request a quote', 'Запросить стоимость')}
          </button>
        </fieldset>
        {outcome.status === 'invalid' && (
          <p role="alert">
            {t(
              'Choose a business category and enter a valid email or @Telegram username.',
              'Укажите категорию бизнеса и корректный email или @имя в Telegram.',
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
              className="text-link"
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
