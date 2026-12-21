import type { ComponentType } from 'react';
import { NLink as Link } from '../components/NetworkLayout';
import { SettlementCalculator } from '../components/SettlementCalculator';
import { railSheets, say, type Rail, type Trace } from '../edition/railData';
import { SourceLink } from '../edition/SourceLink';
import { useLocale } from '../locale';
import { countries, label } from '../network';

/* The pictures inside the guides. Each one shows what its section says, with the same example
   figures, so nothing here claims more than the text beside it. */

/** One number finds one payment: which one to ask the payer for, by payment system. */
function PaymentNumbers() {
  const { t, language } = useLocale();
  const rows = countries.flatMap((market) =>
    (railSheets[market.id]?.rails ?? [])
      .filter((rail): rail is Rail & { trace: Trace } => !!rail.trace)
      .map((rail) => ({ market, rail, trace: rail.trace })),
  );
  return (
    <figure className="note-numbers">
      <figcaption>
        <b>{t('One number finds the payment.', 'Платёж находят по одному номеру.')}</b>{' '}
        {t(
          'Ask the payer for it first, then look for it in your provider’s report.',
          'Сначала попросите его у плательщика, затем найдите в отчёте провайдера.',
        )}
      </figcaption>
      <ul>
        {rows.map(({ market, rail, trace }) => (
          <li key={market.id + rail.method}>
            <p className="note-numbers-rail">
              <Link to={'/markets/' + market.id}>{rail.method}</Link>
              <span>{label(market, language)}</span>
            </p>
            <div>
              <p className="note-numbers-id">
                <strong>{trace.id}</strong>
                {trace.form && <span>{say(trace.form, language)}</span>}
              </p>
              <p>{say(trace.where, language)}</p>
              <SourceLink source={trace.source} />
            </div>
          </li>
        ))}
      </ul>
    </figure>
  );
}

/** The worked example: the same payment on the order, in the provider's report and in the payout. */
function MatchSlips() {
  const { t } = useLocale();
  const slips = [
    {
      name: t('Your order', 'Ваш заказ'),
      id: 'ORD-102',
      rows: [[t('Paid', 'Оплачено'), '$100']],
    },
    {
      name: t('PSP report', 'Отчёт PSP'),
      id: 'TX-540',
      rows: [
        [t('Payment', 'Платёж'), '$100'],
        [t('Fee', 'Комиссия'), '−$3'],
        [t('Net', 'К выплате'), '$97'],
      ],
    },
    {
      name: t('Payout report', 'Отчёт о выплате'),
      id: t('Batch ID', 'Номер пакета'),
      rows: [[t('This payment', 'Этот платёж'), '$97']],
    },
  ];
  return (
    <figure className="note-slips">
      <ol>
        {slips.map(({ name, id, rows }) => (
          <li key={name}>
            <p>{name}</p>
            <strong>{id}</strong>
            <dl>
              {rows.map(([what, sum]) => (
                <div key={what}>
                  <dt>{what}</dt>
                  <dd>{sum}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ol>
      <figcaption>
        {t(
          'A fictitious payment on one thread: the order, the report and the payout agree.',
          'Условный платёж на одной нити: заказ, отчёт и выплата сходятся.',
        )}
      </figcaption>
    </figure>
  );
}

/** From creation to settlement, with the question to put to a provider at every step. */
function PaymentLife() {
  const { t } = useLocale();
  const steps = [
    [
      t('Created', 'Создан'),
      t('Which ID is yours and which is theirs?', 'Какой номер ваш, а какой их?'),
    ],
    [
      t('Approved', 'Подтверждён'),
      t('How does the customer confirm the payment?', 'Как клиент подтверждает платёж?'),
    ],
    [
      t('Reported', 'Получен ответ'),
      t('What if the callback never arrives?', 'Что, если уведомление не придёт?'),
    ],
    [
      t('Settled', 'Рассчитан'),
      t('Which line of the report is this payment?', 'Какая строка отчёта — этот платёж?'),
    ],
  ];
  const endings = [
    t('Pending', 'Ожидает'),
    t('Duplicate', 'Повтор'),
    t('Failed', 'Неуспешный'),
    t('Reversed', 'Возврат'),
  ];
  return (
    <figure className="note-life">
      <ol>
        {steps.map(([name, question]) => (
          <li key={name}>
            <strong>{name}</strong>
            <span>{question}</span>
          </li>
        ))}
      </ol>
      <figcaption>
        <b>{t('Test the other endings too:', 'Проверьте и другие исходы:')}</b>
        <span>
          {endings.map((ending) => (
            <i key={ending}>{ending}</i>
          ))}
        </span>
      </figcaption>
    </figure>
  );
}

/** The same introduction twice: as a favour and as a brief. */
function BriefBeforeAfter() {
  const { t } = useLocale();
  return (
    <figure className="note-letters">
      <blockquote data-letter="weak">
        <p>
          {t(
            'I know someone who needs a PSP. Want their number?',
            'Есть знакомый, ему нужен PSP. Скинуть номер?',
          )}
        </p>
      </blockquote>
      <blockquote data-letter="strong">
        <p>
          {t(
            'Head of payments at a marketplace in Brazil.',
            'Руководитель платежей маркетплейса в Бразилии.',
          )}{' '}
          <mark>{t('Who', 'Кто')}</mark>
        </p>
        <p>
          {t(
            'Takes Pix now and wants to pay sellers by Pix too.',
            'Принимает Pix и хочет выплачивать продавцам тоже через Pix.',
          )}{' '}
          <mark>{t('What for', 'Зачем')}</mark>
        </p>
        <p>
          {t(
            'Expects your message and agreed to share the contact.',
            'Ждёт вашего сообщения и разрешил передать контакт.',
          )}{' '}
          <mark>{t('Permission', 'Согласие')}</mark>
        </p>
      </blockquote>
      <figcaption>
        {t(
          'A made-up example. The second one can be answered today.',
          'Вымышленный пример. На второе письмо можно ответить сегодня.',
        )}
      </figcaption>
    </figure>
  );
}

export const noteFigures: Record<string, ComponentType | undefined> = {
  'payment-reconciliation-checklist#identifiers': PaymentNumbers,
  'payment-reconciliation-checklist#settlement-example': MatchSlips,
  'payment-reconciliation-checklist#payout-calculator': SettlementCalculator,
  'payment-partner-evaluation#integration': PaymentLife,
  'affiliate-introduction-brief#fit': BriefBeforeAfter,
};
