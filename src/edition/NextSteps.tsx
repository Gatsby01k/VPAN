import { SignatureArrow } from '../components/ConnectionProtocol';
import { NLink as Link } from '../components/NetworkLayout';
import { useLocale } from '../locale';
import { Kept } from './Kept';

export type NextStep = { to: string; title: string; text: string };

/** Where to go from here: up to three pages that carry the same work on. `all` is the list they
    come from. */
export function NextSteps({
  steps,
  title,
  all,
}: {
  steps: NextStep[];
  title?: string;
  all?: { to: string; title: string };
}) {
  const { t } = useLocale();
  return (
    <nav className="pg-next" aria-labelledby="next-steps-title">
      <header>
        <h2 id="next-steps-title">{title ?? t('Next on the thread', 'Дальше по нити')}</h2>
        {all && (
          <Link to={all.to} className="pg-link">
            {all.title}
          </Link>
        )}
      </header>
      <ul>
        {steps.map(({ to, title, text }) => (
          <li key={to}>
            <Link to={to}>
              <strong>
                <Kept>{title}</Kept>
              </strong>
              <span>
                <Kept>{text}</Kept>
              </span>
              <SignatureArrow />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
