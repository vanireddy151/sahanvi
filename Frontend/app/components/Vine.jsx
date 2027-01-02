// A climbing stem of leaves for the edge of the banner.
const curve = ([a, b, c, d], t) => {
  const mix = (k) => (1 - t) ** 3 * a[k] + 3 * (1 - t) ** 2 * t * b[k] + 3 * (1 - t) * t * t * c[k] + t ** 3 * d[k];
  const turn = (k) => 3 * (1 - t) ** 2 * (b[k] - a[k]) + 6 * (1 - t) * t * (c[k] - b[k]) + 3 * t * t * (d[k] - c[k]);
  return { x: mix(0), y: mix(1), angle: (Math.atan2(turn(1), turn(0)) * 180) / Math.PI };
};

// Rounded, so the server and the browser draw exactly the same thing.
const near = (value) => Math.round(value * 10) / 10;

function Stem({ points, leaves, size, className }) {
  const [a, b, c, d] = points;
  return (
    <g className={className}>
      <path d={`M${a}C${b} ${c} ${d}`} strokeWidth="4" />
      {Array.from({ length: leaves }, (_, index) => {
        const t = 0.1 + (index / (leaves - 1)) * 0.9;
        const { x, y, angle } = curve(points, t);
        const side = index === leaves - 1 ? 0 : index % 2 ? 42 : -42;
        return <path key={index} d="M0 0C16-20 54-22 84 0 54 18 16 16 0 0ZM8 0C30-3 50-3 68 0" transform={`translate(${near(x)} ${near(y)}) rotate(${near(angle + side)}) scale(${near(size * (1.15 - t * 0.35))})`} />;
      })}
    </g>
  );
}

export default function Vine() {
  return (
    <svg className="sv-banner-vine" viewBox="0 0 320 720" preserveAspectRatio="xMaxYMax meet" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <Stem className="is-far" points={[[330, 720], [300, 560], [190, 430], [300, 150]]} leaves={13} size={1} />
      <Stem points={[[280, 730], [270, 520], [110, 400], [180, 60]]} leaves={17} size={1.1} />
    </svg>
  );
}
