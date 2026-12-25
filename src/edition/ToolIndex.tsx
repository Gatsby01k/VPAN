import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { NLink as Link } from '../components/NetworkLayout';
import { useLocale } from '../locale';
import { label } from '../network';
import type { LivingPlate } from '../stage/plate';
import { toolPath, toolSuite } from '../toolSuite';
import { Kept } from './Kept';
import { stillPage, whenIdle } from './living-plate';
import './tool-index.css';

/* The six tools as an index in large type. The plate of the tool in question stands beside the
   list while it passes: the row in the middle of the window chooses it, and so does the hand. The
   home page closes with it and the tools page opens with it. */
const plateOf = (art: string) => art.match(/pages\/(.+)-800\.webp$/)![1];

export function ToolIndex({
  here = false,
  children,
}: {
  /** On the tools page itself: the index is its cover, and the tools that live there are anchors. */
  here?: boolean;
  children?: ReactNode;
}) {
  const { t, language } = useLocale();
  const Title = here ? 'h1' : 'h2';
  // The row in question, and the plate beside the list: the last one asked for that has come in.
  const [active, setActive] = useState(0);
  const [shown, setShown] = useState(0);
  // A plate is a heavy picture. At rest the page has one; each of the others is fetched when the
  // reader stops at its row or comes to the row above it.
  const [asked, setAsked] = useState<readonly number[]>([0]);
  const [moved, setMoved] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const living = useRef<LivingPlate>(null);

  useEffect(() => {
    const setOff = () => setMoved(!stillPage());
    addEventListener('scroll', setOff, { once: true, passive: true });
    return () => removeEventListener('scroll', setOff);
  }, []);

  useEffect(() => {
    // A reader who flies past a row does not need its plate.
    if (!asked.includes(active)) {
      const rest = setTimeout(() => setAsked([...asked, active]), 120);
      return () => clearTimeout(rest);
    }
    let gone = false;
    const image = stage.current!.querySelectorAll('img')[active];
    image.decode().then(
      () => {
        if (gone) return;
        setShown(active);
        const next = active + 1;
        if (moved && next < toolSuite.length && !asked.includes(next)) setAsked([...asked, next]);
      },
      () => {},
    );
    return () => void (gone = true);
  }, [active, asked, moved]);

  useEffect(() => {
    const rows = [...list.current!.children];
    const middle = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) setActive(rows.indexOf(entry.target));
      },
      // On a tall window the plate covers the upper third, so the line lies just under the middle.
      { rootMargin: innerWidth < innerHeight * 1.25 ? '-53% 0px -39% 0px' : '-48% 0px -48% 0px' },
    );
    rows.forEach((row) => middle.observe(row));
    return () => middle.disconnect();
  }, []);

  useEffect(() => {
    if (stillPage()) return;
    const box = stage.current!;
    let gone = false;
    let cancel: (() => void) | undefined;
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        cancel = whenIdle(async () => {
          const { isPlate, playPlate } = await import('../stage/plate');
          const image = box.querySelector<HTMLImageElement>('[data-active]');
          const name = image?.dataset.plate;
          if (gone || !image || !isPlate(name)) return;
          const plate = await playPlate(image, name, 0.6);
          if (gone) return plate?.stop();
          living.current = plate;
          // The reader may have moved on while the first plate was being prepared.
          box.dispatchEvent(new Event('vn:plate-ready'));
        });
      },
      { rootMargin: '60% 0px' },
    );
    near.observe(box);
    return () => {
      gone = true;
      near.disconnect();
      cancel?.();
      living.current?.stop();
      living.current = null;
    };
  }, []);

  useEffect(() => {
    const box = stage.current!;
    let gone = false;
    const show = async () => {
      const image = box.querySelector<HTMLImageElement>('[data-active]');
      if (!image || !living.current) return;
      await image.decode().catch(() => {});
      const name = image.dataset.plate as Parameters<LivingPlate['show']>[0];
      if (!gone) living.current?.show(name, image);
    };
    void show();
    box.addEventListener('vn:plate-ready', show);
    return () => {
      gone = true;
      box.removeEventListener('vn:plate-ready', show);
    };
  }, [shown]);

  return (
    <section
      className="tools-index"
      data-here={here ? '' : undefined}
      aria-labelledby="tools-index-title"
    >
      <div className="tools-stage" ref={stage} aria-hidden="true">
        <div className="tools-plate">
          {toolSuite.map((tool, i) => (
            <img
              key={tool.id}
              data-plate={plateOf(tool.art)}
              data-active={i === shown ? '' : undefined}
              src={asked.includes(i) ? tool.art : undefined}
              srcSet={
                asked.includes(i)
                  ? `${tool.art.replace('-800', '-1100')} 1100w, ${tool.art.replace('-800', '')} 1536w`
                  : undefined
              }
              // A phone shows it at 200vw; the middle size is sharp enough there.
              sizes="(max-width: 740px) 85vw, (max-aspect-ratio: 5/4) 200vw, 150vh"
              width={1536}
              height={1024}
              alt=""
              loading={here || i ? 'eager' : 'lazy'}
              fetchPriority={here && !i ? 'high' : undefined}
              decoding="async"
            />
          ))}
        </div>
        <i className="torn" data-at="foot" />
      </div>
      <div className="tools-words">
        <header className="tools-index-head">
          <p className="tools-kicker">{t('Free, no sign-up', 'Бесплатно, без регистрации')}</p>
          <Title id="tools-index-title">
            {here ? t('Do the maths', 'Посчитайте') : t('Before the first', 'До первого')}{' '}
            <em>{here ? t('before the call.', 'до звонка.') : t('conversation.', 'разговора.')}</em>
          </Title>
          <p className="tools-index-lead">
            {t(
              'Six tools that work on your own figures and hand back a file you can forward. Your numbers stay in your browser.',
              'Шесть инструментов считают на ваших цифрах и отдают файл, который можно переслать. Цифры остаются в браузере.',
            )}
          </p>
        </header>
        <nav aria-label={t('The tools', 'Инструменты')}>
          <ol className="tools-list" ref={list}>
            {toolSuite.map((tool, i) => {
              const common = {
                className: 'suite-card',
                onPointerEnter: (event: PointerEvent) =>
                  event.pointerType === 'mouse' && setActive(i),
                onFocus: () => setActive(i),
                children: (
                  <>
                    <strong className="suite-name">{label(tool.name, language)}</strong>
                    <ArrowUpRight className="suite-arrow" aria-hidden="true" />
                    <span className="suite-question">
                      <Kept>{t(tool.question.en, tool.question.ru)}</Kept>
                    </span>
                    <span className="suite-gives">{t(tool.gives.en, tool.gives.ru)}</span>
                  </>
                ),
              };
              return (
                <li key={tool.id} data-active={i === active ? '' : undefined}>
                  {here && 'hash' in tool ? (
                    <a href={'#' + tool.hash} {...common} />
                  ) : (
                    <Link to={toolPath(tool)} {...common} />
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
        {children}
      </div>
    </section>
  );
}
