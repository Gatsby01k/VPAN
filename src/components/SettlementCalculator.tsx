import { useState } from 'react';
import { useLocale } from '../locale';
import { label } from '../network';
import { reconcileSettlement, settlementExample } from '../reconciliation';
import './settlement-calculator.css';
import { bound } from '../wording';

const fields = {
  gross: { en: 'Gross sales', ru: 'Сумма продаж' },
  refunds: { en: 'Refunds', ru: 'Возвраты' },
  fees: { en: 'Fees', ru: 'Комиссии' },
  adjustments: { en: 'Signed adjustments (+/−)', ru: 'Корректировки со знаком (+/−)' },
  payout: { en: 'Payout reported by PSP', ru: 'Выплата по отчёту PSP' },
  bank: { en: 'Bank credit (optional)', ru: 'Зачисление в банк (необязательно)' },
};

export function SettlementCalculator() {
  const { language, t } = useLocale();
  const [amounts, setAmounts] = useState(settlementExample);
  const result = reconcileSettlement(amounts);
  const formatter = new Intl.NumberFormat(language === 'ru' ? 'ru-RU' : 'en-GB', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const format = (amount: number) => formatter.format(amount / 100);
  // The first figure that disagrees is where to look; the ones after it only follow from it.
  const verdict = !result
    ? null
    : result.payoutDifference
      ? t(
          `The PSP paid ${format(Math.abs(result.payoutDifference))} ${result.payoutDifference < 0 ? 'less' : 'more'} than its own report adds up to.`,
          `PSP выплатил на ${format(Math.abs(result.payoutDifference))} ${result.payoutDifference < 0 ? 'меньше' : 'больше'}, чем даёт его же отчёт.`,
        )
      : result.bankDifference === null
        ? t(
            'The report adds up. Wait for the bank credit.',
            'Отчёт сходится. Ждём зачисления в банк.',
          )
        : result.bankDifference
          ? t(
              `The report adds up. The bank credited ${format(Math.abs(result.bankDifference))} ${result.bankDifference < 0 ? 'less' : 'more'} than the PSP paid out.`,
              `Отчёт сходится. Банк зачислил на ${format(Math.abs(result.bankDifference))} ${result.bankDifference < 0 ? 'меньше' : 'больше'}, чем выплатил PSP.`,
            )
          : t('Everything agrees. Close the batch.', 'Всё сходится. Пакет можно закрывать.');
  return (
    <div className="settlement-calculator">
      <p id="settlement-input-help">
        {t(
          'Enter totals for the same batch and currency. Use 0 for any fees, refunds or adjustments that do not apply. Leave the bank credit blank if the deposit has not appeared.',
          'Введите суммы по одному пакету и в одной валюте. Если комиссий, возвратов или корректировок нет, введите 0. Если деньги ещё не поступили, оставьте поле зачисления пустым.',
        )}
      </p>
      <noscript>
        {t(
          'Enable JavaScript to recalculate the example.',
          'Включите JavaScript, чтобы пересчитать пример.',
        )}
      </noscript>
      <div
        className="settlement-inputs"
        role="group"
        aria-describedby="settlement-input-help"
        aria-label={t('Settlement calculation inputs', 'Данные для расчёта выплаты')}
      >
        {(Object.keys(fields) as (keyof typeof fields)[]).map((key) => (
          <label key={key}>
            {bound(label(fields[key], language))}
            <input
              type="text"
              inputMode={key === 'adjustments' ? 'text' : 'decimal'}
              autoComplete="off"
              maxLength={14}
              value={amounts[key]}
              onChange={(event) => setAmounts({ ...amounts, [key]: event.target.value })}
            />
          </label>
        ))}
      </div>
      <button className="text-link" type="button" onClick={() => setAmounts(settlementExample)}>
        {t('Restore the example', 'Восстановить пример')}
      </button>
      <div className="settlement-results" aria-live="polite">
        {verdict && <p className="settlement-verdict">{verdict}</p>}
        {result ? (
          <dl>
            <div>
              <dt>{t('Expected net payout', 'Ожидаемая выплата')}</dt>
              <dd data-result="expected">{format(result.expected)}</dd>
            </div>
            <div>
              <dt>{t('PSP payout minus expected', 'Выплата PSP минус ожидаемая')}</dt>
              <dd data-result="psp">{format(result.payoutDifference)}</dd>
            </div>
            <div>
              <dt>{t('Bank credit minus PSP payout', 'Зачисление в банк минус выплата PSP')}</dt>
              <dd data-result="bank">
                {result.bankDifference === null
                  ? t('Awaiting bank credit', 'Ожидается зачисление')
                  : format(result.bankDifference)}
              </dd>
            </div>
          </dl>
        ) : (
          <p>
            {t(
              'Use numerals, up to two decimal places, and no thousands separators. Only adjustments can have a negative sign.',
              'Введите числа с точностью до двух знаков после запятой. Разделители тысяч не нужны. Отрицательный знак допустим только для корректировок.',
            )}
          </p>
        )}
      </div>
      <p>
        {t(
          'Calculations stay in this browser tab. Start with test totals or figures you can share internally.',
          'Расчёт выполняется в этой вкладке. Для первого прогона используйте тестовые суммы.',
        )}
      </p>
    </div>
  );
}
