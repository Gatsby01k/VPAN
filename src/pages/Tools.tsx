import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useLocale } from '../locale';
import { PartnerMessage, type DraftHandle } from '../components/PartnerMessage';
import { PaymentRoutePlanner } from '../components/PaymentRoutePlanner';
import { PageThread, ThreadPoint } from '../edition/PageThread';
import { FutureScene } from '../edition/FutureScene';
import { PaymentChecks } from '../edition/PaymentChecks';
import { DealSimulator } from '../edition/DealSimulator';
import '../counterpart-home.css';
import '../edition/tools.css';

/* The free tools, gathered on one page so that the home page can tell one story. Whatever is
   worked out here can be added to the message at the foot of the page and sent from it. */
export default function Tools() {
  const { t } = useLocale();
  const { hash, search } = useLocation();
  const draftRef = useRef<DraftHandle>(null);
  const planner = useRef<HTMLDetailsElement>(null);
  const arrived = useRef(false);
  useEffect(() => {
    if (
      planner.current &&
      (['#forge', '#exchange', '#route-quote'].includes(hash) ||
        new URLSearchParams(search).has('routeMarket'))
    )
      planner.current.open = true;
    if (arrived.current) return;
    arrived.current = true;
    // A link from another page arrives before this page has rendered: bring its section in.
    const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
    target?.scrollIntoView({ behavior: 'instant' });
  }, [hash, search]);
  const contents = [
    ['#deal', t('Deal simulator', 'Расчёт сделки')],
    ['#checks', t('Provider checks', 'Проверка PSP')],
    ['#exchange', t('Route plan', 'План платежей')],
    ['#future', t('Payments 2030', 'Платежи 2030')],
  ];
  return (
    <div className="counterpart-home thread-home tools-page">
      <header className="tools-cover">
        <p className="world-label">{t('Tools · free to use', 'Инструменты · бесплатно')}</p>
        <h1>
          {t('Do the maths', 'Посчитайте')} <em>{t('before the call.', 'до звонка.')}</em>
        </h1>
        <p className="tools-cover-lead">
          {t(
            'Model a referral fee, check who can sign with your company, plan a payment route and see where payments are heading. Then send the result in one message.',
            'Рассчитайте комиссию, проверьте, кто подпишет договор с вашей компанией, спланируйте платежи и посмотрите, куда они движутся. Результат отправьте одним сообщением.',
          )}
        </p>
        <nav className="tools-contents" aria-label={t('On this page', 'На этой странице')}>
          {contents.map(([href, label], index) => (
            <a key={href} href={href}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              {label}
            </a>
          ))}
        </nav>
        <ThreadPoint kind="origin" bare className="tools-origin" />
      </header>
      <DealSimulator addDraft={(line) => draftRef.current?.add(line) ?? false} />
      <PaymentChecks />
      <div className="thread-under">
        <ThreadPoint kind="dive" />
        <details ref={planner} id="exchange" className="vn-planner">
          <summary>{t('Payment route planner', 'Планирование платежей')}</summary>
          <PaymentRoutePlanner />
        </details>
        <FutureScene />
      </div>
      <section className="tools-write" id="write" aria-labelledby="tools-write-title">
        <div className="tools-write-head">
          <p className="world-label">{t('One message', 'Одно сообщение')}</p>
          <h2 id="tools-write-title">
            {t('Send us', 'Отправьте нам')} <em>{t('the result.', 'результат.')}</em>
          </h2>
          <p>
            {t(
              'Add the calculation, name the market and the partner you need. Both sides approve each introduction.',
              'Добавьте расчёт, назовите рынок и нужного партнёра. Знакомим только с согласия обеих сторон.',
            )}
          </p>
        </div>
        <PartnerMessage cover draftRef={draftRef} />
        <ThreadPoint kind="end" className="tools-end" />
      </section>
      <PageThread />
    </div>
  );
}
