import { useLocale } from '../locale';
import { longDate } from '../wording';
import { Kept } from './Kept';
import { say, type Fee } from './railData';

/** What a payment system charges the merchant, and the day the site last read it at the source. */
export function FeeTerms({ fee }: { fee: Fee }) {
  const { t, language } = useLocale();
  return (
    <>
      <Kept>{say(fee.terms, language)}</Kept>
      <p className="pg-note">
        {t('Checked on', 'Сверено')}{' '}
        <time dateTime={fee.checked}>{longDate(fee.checked, language)}</time>
      </p>
    </>
  );
}
