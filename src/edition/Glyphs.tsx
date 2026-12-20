/* Engraved line glyphs drawn on a 48 px plate: brass outline, fuchsia cord accent. */
export type Glyph = 'clasp' | 'ledger' | 'compass' | 'globe' | 'scale' | 'dial';

const plates: Record<Glyph, { brass: string; cord?: string; dots?: [number, number][] }> = {
  clasp: {
    brass: 'M14 10h10a8 8 0 0 1 0 16h-6M34 38H24a8 8 0 0 1 0-16h6M18 26v6m12-16v6M10 18h4m20 12h4',
    cord: 'M6 34c6 0 6-6 12-6m12-8c6 0 6-6 12-6',
  },
  ledger: {
    brass: 'M12 8h20l6 6v26H12Zm20 0v6h6M17 18h9m-9 6h16m-9 6h9m-16 0h4m-4 6h16',
    cord: 'M8 6c4 6 2 12 8 14',
    dots: [[17, 30]],
  },
  compass: {
    brass:
      'M24 6a18 18 0 1 0 0 36 18 18 0 0 0 0-36Zm0 4v4m0 20v4m14-14h-4M14 24h-4m4.5-9.5 2.8 2.8m13.4 13.4 2.8 2.8',
    cord: 'm24 24 6-11-3 13-3-2-6 11 3-13Z',
  },
  globe: {
    brass:
      'M24 6a18 18 0 1 0 0 36 18 18 0 0 0 0-36Zm-18 18h36M24 6c-6 5-8 11-8 18s2 13 8 18c6-5 8-11 8-18S30 11 24 6ZM9 15h30M9 33h30',
    cord: 'M11 28c6-6 12 4 18-4s8-6 10-4',
  },
  scale: {
    brass:
      'M24 8v30m-10 2h20M12 14h24M12 14 6 28h12Zm24 0-6 14h12ZM6 28a6 4 0 0 0 12 0m12 0a6 4 0 0 0 12 0',
    cord: 'M24 8c-3-4 3-6 0-2',
    dots: [[24, 12]],
  },
  dial: {
    brass: 'M8 32a16 16 0 0 1 32 0M12 32h4m16 0h4M24 16v4m-11 1 3 3m19-3-3 3M10 38h28',
    cord: 'm24 32 7-10',
    dots: [[24, 32]],
  },
};

export function InstrumentGlyph({ name }: { name: Glyph }) {
  const plate = plates[name];
  return (
    <svg className="ed-glyph" viewBox="0 0 48 48" fill="none" aria-hidden="true" focusable="false">
      <circle className="ed-glyph-ring" cx="24" cy="24" r="23" />
      <path className="ed-glyph-brass" d={plate.brass} />
      {plate.cord && <path className="ed-glyph-cord" d={plate.cord} pathLength="1" />}
      {plate.dots?.map(([x, y]) => (
        <circle key={x + '-' + y} className="ed-glyph-dot" cx={x} cy={y} r="1.6" />
      ))}
    </svg>
  );
}
