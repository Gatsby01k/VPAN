import { useRef } from 'react';
import { useLocale } from '../locale';
import { PartnerMessage, type DraftHandle } from '../components/PartnerMessage';
import { PaymentRoutePlanner } from '../components/PaymentRoutePlanner';
import { FutureScene } from '../edition/FutureScene';
import { PaymentChecks } from '../edition/PaymentChecks';
import { DealSimulator } from '../edition/DealSimulator';
import { ToolIndex } from '../edition/ToolIndex';
import '../counterpart-home.css';
import '../edition/tools.css';

/* The free tools, gathered on one page so that the home page can tell one story. Whatever is
   worked out here can be added to the message at the foot of the page and sent from it. */
export default function Tools() {
  const { t } = useLocale();
  const draftRef = useRef<DraftHandle>(null);
  return (
    <div className="counterpart-home tools-page">
      <ToolIndex here />
      <DealSimulator addDraft={(line) => draftRef.current?.add(line) ?? false} />
      <PaymentChecks />
      <div id="exchange" className="tools-route">
        <PaymentRoutePlanner />
      </div>
      <FutureScene />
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
      </section>
    </div>
  );
}
