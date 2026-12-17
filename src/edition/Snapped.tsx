/* The 404 plate: a brass eyelet stands in for the zero, and the fuchsia cord that should run
   through it has snapped. The two frayed ends drift towards each other and never quite meet. */
export function SnappedThread() {
  return (
    <div className="ed-404" aria-hidden="true">
      <span>4</span>
      <svg viewBox="0 0 400 300" focusable="false">
        <defs>
          <linearGradient id="ed-404-brass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f1cf94" />
            <stop offset="0.38" stopColor="#b07a39" />
            <stop offset="0.62" stopColor="#e3b06b" />
            <stop offset="1" stopColor="#6d4519" />
          </linearGradient>
        </defs>
        <circle className="ed-404-engrave" cx="200" cy="150" r="124" />
        <circle className="ed-404-ring" cx="200" cy="150" r="104" stroke="url(#ed-404-brass)" />
        <circle className="ed-404-engrave" cx="200" cy="150" r="88" />
        {[0, 60, 120, 180, 240, 300].map((angle) => (
          <circle
            key={angle}
            className="ed-404-rivet"
            cx={200 + 104 * Math.cos((angle * Math.PI) / 180)}
            cy={150 + 104 * Math.sin((angle * Math.PI) / 180)}
            r="3.2"
          />
        ))}
        <g className="ed-404-end ed-404-end-a">
          <path
            className="ed-404-cord"
            d="M-10 250C60 250 80 160 150 150S180 140 188 146"
            pathLength={1}
          />
          <path className="ed-404-twist" d="M-10 250C60 250 80 160 150 150S180 140 188 146" />
          <path className="ed-404-fray" d="m188 146 9-5m-9 5 10 1m-10-1 8 6" />
        </g>
        <g className="ed-404-end ed-404-end-b">
          <path
            className="ed-404-cord"
            d="M410 60C340 60 320 140 250 152S220 158 212 154"
            pathLength={1}
          />
          <path className="ed-404-twist" d="M410 60C340 60 320 140 250 152S220 158 212 154" />
          <path className="ed-404-fray" d="m212 154-9 5m9-5-10-1m10 1-8-6" />
        </g>
      </svg>
      <span>4</span>
    </div>
  );
}
