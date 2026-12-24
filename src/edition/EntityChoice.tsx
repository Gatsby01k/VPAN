import { useLocale } from '../locale';
import type { FitEntity } from '../providerFit';
import './choice.css';

/** Where the reader's company is registered, asked as one sentence the reader finishes. */
export function EntityChoice({
  name,
  entity,
  onChange,
}: {
  /** Keeps two such questions on one page apart. */
  name: string;
  entity: FitEntity;
  onChange: (entity: FitEntity) => void;
}) {
  const { t } = useLocale();
  return (
    <div className="choice" role="radiogroup" aria-labelledby={name + '-label'}>
      <span id={name + '-label'}>
        {t('My company is registered', 'Моя компания зарегистрирована')}
      </span>
      {(['foreign', 'local'] as const).map((where) => (
        <label key={where}>
          <input
            type="radio"
            className="sr-only"
            name={name}
            value={where}
            checked={entity === where}
            onChange={() => onChange(where)}
          />
          <span>
            {where === 'foreign'
              ? t('abroad', 'за рубежом')
              : t('in that country', 'в той же стране')}
          </span>
        </label>
      ))}
    </div>
  );
}
