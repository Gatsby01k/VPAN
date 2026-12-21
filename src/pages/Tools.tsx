import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useLocale } from '../locale';
import { PartnerMessage, type DraftHandle } from '../components/PartnerMessage';
import { PaymentRoutePlanner } from '../components/PaymentRoutePlanner';
import { PageThread, ThreadPoint } from '../edition/PageThread';
import { FutureScene } from '../edition/FutureScene';
import { PaymentChecks } from '../edition/PaymentChecks';
import { DealSimulator } from '../edition/DealSimulator';
import { ToolSuite } from '../edition/ToolSuite';
import { paymentRouteId } from '../paymentRoute';
import '../counterpart-home.css';
import '../edition/tools.css';

/* The free tools, gathered on one page so that the home page can tell one story. Whatever is
   worked out here can be added to the message at the foot of the page and sent from it. */
export default function Tools() {
  const { t } = useLocale();
  const { hash, search } = useLocation();
  const draftRef = useRef<DraftHandle>(null);
  const arrived = useRef(false);
  useEffect(() => {
    if (arrived.current) return;
    arrived.current = true;
    // A link from another page arrives before this page has rendered: bring its section in. A
    // planned route without an anchor opens on the planner.
    const id = hash
      ? decodeURIComponent(hash.slice(1))
      : new URLSearchParams(search).has('routeMarket')
        ? paymentRouteId
        : '';
    if (id) document.getElementById(id)?.scrollIntoView({ behavior: 'instant' });
  }, [hash, search]);
  return (
    <div className="counterpart-home thread-home tools-page">
      <header className="tools-cover">
        <p className="world-label">
          {t('Tools · free, no sign-up', 'Инструменты · бесплатно, без регистрации')}
        </p>
        <h1>
          {t('Do the maths', 'Посчитайте')} <em>{t('before the call.', 'до звонка.')}</em>
        </h1>
        <p className="tools-cover-lead">
          {t(
            'Six tools for payment decisions, each built on your own figures and handing back a file you can forward. Your numbers stay in your browser; send the result in one message when you are ready.',
            'Шесть инструментов для платёжных решений: каждый считает на ваших цифрах и отдаёт файл, который можно переслать. Цифры остаются в браузере, а результат можно отправить одним сообщением.',
          )}
        </p>
        <nav className="tools-suite" aria-label={t('The tools', 'Инструменты')}>
          <ToolSuite here />
        </nav>
        <ThreadPoint kind="origin" bare className="tools-origin" />
      </header>
      <DealSimulator addDraft={(line) => draftRef.current?.add(line) ?? false} />
      <PaymentChecks />
      <div className="thread-under">
        <ThreadPoint kind="dive" />
        <div id="exchange" className="tools-route">
          <PaymentRoutePlanner />
        </div>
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
