import { useEffect, useRef, useState } from 'react';
import { Sign } from '../components/Ink';
import { useLocale } from '../locale';
import type { Can } from '../stage/spray';
import type { LivingPlate } from '../stage/plate';
import { stillPage, whenIdle } from './living-plate';
import './wall.css';

/* The end of every page: the boy has just put the network's tag on the cloth and holds out the can.
   Anyone can spray over the wall and take the picture with them. The page is whole without it, so
   the paint and the living drawing are fetched only when the wall comes near. */
const cans = [
  { name: ['Pink', 'Розовый'], ink: '#ff006d' },
  { name: ['Cream', 'Кремовый'], ink: '#f8efe1' },
  { name: ['Gold', 'Золотой'], ink: '#e9b14c' },
] as const;

export function Wall() {
  const { t } = useLocale();
  const wall = useRef<HTMLDivElement>(null);
  const boy = useRef<HTMLImageElement>(null);
  const sheet = useRef<HTMLCanvasElement>(null);
  const can = useRef<Can>(null);
  const [colour, setColour] = useState(0);
  const [used, setUsed] = useState(false);
  // On a touch screen the wall must not catch a finger that only wants to scroll.
  const [holding, setHolding] = useState(false);

  useEffect(() => {
    const box = wall.current!;
    let gone = false;
    let cancel: (() => void) | undefined;
    let living: LivingPlate | null = null;
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        cancel = whenIdle(async () => {
          const { openCan } = await import('../stage/spray');
          if (gone) return;
          can.current = openCan(sheet.current!, cans[0].ink, setUsed);
          box.dataset.ready = '';
          if (stillPage()) return;
          const { playPlate } = await import('../stage/plate');
          living = gone ? null : await playPlate(boy.current!, 'wall', 2).catch(() => null);
          if (gone) living?.stop();
        });
      },
      { rootMargin: '50% 0px' },
    );
    near.observe(box);
    return () => {
      gone = true;
      near.disconnect();
      cancel?.();
      can.current?.stop();
      living?.stop();
    };
  }, []);

  async function save() {
    const { printWall } = await import('../stage/spray');
    const print = await printWall(wall.current!, sheet.current!);
    if (!print) return;
    const file = new File([print], 'vladdos-wall.png', { type: 'image/png' });
    // A phone hands the picture to its own share sheet.
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] }).catch(() => {});
      return;
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 4000);
  }

  return (
    <div className="wall" ref={wall} data-holding={holding || undefined}>
      <i className="brush wall-brush" data-shape="a" aria-hidden="true" />
      <img
        className="wall-tag"
        src="/assets/vladdos-tag.svg"
        alt=""
        width={1000}
        height={519}
        loading="lazy"
        decoding="async"
        data-reveal
      />
      <div className="wall-boy">
        <img
          ref={boy}
          src="/assets/film/wall-boy.webp"
          srcSet="/assets/film/wall-boy-s.webp 544w, /assets/film/wall-boy.webp 918w"
          sizes="(max-width: 740px) 62vw, 33vw"
          alt=""
          width={918}
          height={1288}
          loading="lazy"
          decoding="async"
        />
      </div>
      <canvas className="wall-paint" ref={sheet} aria-hidden="true" />
      <div className="wall-play">
        <p>
          <strong>{t('Your turn.', 'Ваш ход.')}</strong>{' '}
          <span className="wall-hint">{t('Hold and spray.', 'Зажмите и рисуйте.')}</span>
        </p>
        <button
          type="button"
          className="btn btn-quiet wall-take"
          aria-pressed={holding}
          onClick={() => setHolding((on) => !on)}
        >
          {holding ? t('Put the can down', 'Положить баллон') : t('Take the can', 'Взять баллон')}
        </button>
        <div className="wall-cans" role="group" aria-label={t('Paint', 'Краска')}>
          {cans.map(({ name, ink }, i) => (
            <button
              key={ink}
              type="button"
              aria-pressed={i === colour}
              aria-label={t(name[0], name[1])}
              style={{ color: ink }}
              onClick={() => {
                setColour(i);
                can.current?.colour(ink);
              }}
            />
          ))}
        </div>
        <button
          type="button"
          className="btn btn-quiet"
          aria-label={t('Save the picture', 'Сохранить картинку')}
          onClick={() => void save()}
        >
          <Sign name="download" />
          {t('Save', 'Сохранить')}
        </button>
        {used && (
          <button type="button" className="wall-wipe" onClick={() => can.current?.wipe()}>
            {t('Wipe', 'Стереть')}
          </button>
        )}
      </div>
    </div>
  );
}
