import { useRef, useState, type ReactNode } from 'react';
import { Arrow, Sign } from '../components/Ink';
import { useLocale } from '../locale';
import { plain } from '../wording';
import { ChapterHead } from './PageCover';
import { TornEdges } from './TornEdges';
import '../pages/provider-fit.css';

/* The end of a provider check: the same questions put to the providers in writing, by us for a
   fixed fee or by the reader with the list to download. The request opens where it is asked for. */
export function WrittenCheck({
  scope,
  brief,
  file,
  children,
}: {
  /** What the price will be for, in one line. */
  scope: string;
  /** The questions as a text to send to a provider, and the name of that file. */
  brief: string;
  file: string;
  /** The request form. */
  children: ReactNode;
}) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLElement>(null);
  return (
    <section className="pg-band pg-cloth fit-offer" aria-labelledby="fit-offer-title">
      <TornEdges />
      <ChapterHead
        n="02"
        label={t('Written check', 'Письменная проверка')}
        id="fit-offer-title"
        title={t('Get it', 'Получите ответы')}
        accent={t('in writing.', 'письменно.')}
        lead={t(
          'We agree a fixed fee, ask providers who can contract with you and compare written replies on settlement, pricing and reserves.',
          'Согласуем фиксированную стоимость, узнаем, кто заключит договор с вашим юрлицом, и сравним письменные ответы по зачислению, комиссиям и резервам.',
        )}
      >
        <button
          type="button"
          className="btn"
          onClick={() => {
            setOpen(true);
            requestAnimationFrame(() => {
              panel.current?.focus({ preventScroll: true });
              panel.current?.scrollIntoView({ block: 'start' });
            });
          }}
          aria-expanded={open}
          aria-controls="fit-request"
        >
          {t('Request a review quote', 'Узнать стоимость проверки')}
          <Arrow way="down" />
        </button>
        <a
          className="pg-link"
          href={`data:text/plain;charset=utf-8,${encodeURIComponent(plain(brief))}`}
          download={file}
        >
          <Sign name="download" />
          {t('Download questions for a PSP', 'Скачать вопросы для PSP')}
        </a>
      </ChapterHead>
      <section
        className="route-quote fit-request sheet"
        id="fit-request"
        ref={panel}
        tabIndex={-1}
        aria-labelledby="fit-request-title"
        hidden={!open}
      >
        <h3 id="fit-request-title">
          {t('Request an onboarding review', 'Запросить проверку подключения')}
        </h3>
        <p>
          {scope}. {t('The price request is free.', 'Запрос стоимости бесплатный.')}
        </p>
        {open && children}
      </section>
    </section>
  );
}
