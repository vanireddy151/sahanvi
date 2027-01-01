// A small woven pattern for each saree type, drawn from how that weave looks:
// ikat diamonds, temple borders, buttas, checks. Used wherever a category has
// no photograph of its own.
const cloths = {
  "Kanjivaram Silks": ["#8c1239", "#e0b15c", "temple"],
  Pochampally: ["#1d3f72", "#f3e9dc", "ikat"],
  "Banaras Silks": ["#2c1f6e", "#d9a95b", "butta"],
  "Gadwal Pattu": ["#0d5c4d", "#e3b25a", "temple"],
  "Mysore Silk": ["#a8175f", "#edc778", "stripe"],
  "Paithani Silk": ["#5b1a72", "#f0b845", "butta"],
  "Paithani Yellow": ["#e0a100", "#8c1239", "butta"],
  "Jamdani Silk": ["#dfe3ea", "#35507a", "butta"],
  "Muga Silk": ["#b98534", "#6d1f26", "stripe"],
  Tussar: ["#c4a071", "#5c3421", "check"],
  Organza: ["#e8c3d2", "#9b2c64", "butta"],
  Ikkat: ["#a3221f", "#f5e6cf", "ikat"],
  "Patola Silk": ["#7a1020", "#f0c14d", "ikat"],
  "Patan Patola": ["#14532d", "#f3d9b0", "ikat"],
  "Chanderi Silk": ["#a9c6bd", "#7f5a22", "butta"],
  "Kota Silk": ["#f0d9a4", "#b5483a", "check"],
  "Linen Silk": ["#b9bfa6", "#4b5340", "stripe"],
  "Kora Silk": ["#f1e7d4", "#a8175f", "stripe"],
  "Semi Kota": ["#9ec3dc", "#22507a", "check"],
  "Soft Silk": ["#c2476f", "#f3cf8e", "temple"],
  "Uppada Silk": ["#135a7a", "#e9bd66", "butta"],
  Kalamkari: ["#eadfc8", "#7c2d1a", "butta"],
  "Sahanvi Vintage": ["#4a1d2e", "#c99a4e", "temple"]
};

const motifs = {
  ikat: (c) => (
    <>
      <path d="M20 2 38 20 20 38 2 20Z" fill="none" stroke={c} strokeWidth="3" strokeDasharray="3 1.4" />
      <path d="M20 12 28 20 20 28 12 20Z" fill={c} />
    </>
  ),
  butta: (c) => (
    <>
      <path d="M20 8c7 5 8 13 0 21-8-8-7-16 0-21Z" fill={c} />
      <path d="M11 20c-2 5 2 10 9 11 7-1 11-6 9-11" fill="none" stroke={c} strokeWidth="1.6" />
      <circle cx="0" cy="0" r="2" fill={c} /><circle cx="40" cy="0" r="2" fill={c} />
      <circle cx="0" cy="40" r="2" fill={c} /><circle cx="40" cy="40" r="2" fill={c} />
    </>
  ),
  temple: (c) => <><circle cx="10" cy="10" r="2.2" fill={c} /><circle cx="30" cy="30" r="2.2" fill={c} /></>,
  check: (c) => <path d="M0 10h40M0 30h40M10 0v40M30 0v40" stroke={c} strokeWidth="1.4" />,
  stripe: (c) => <path d="M8 0v40M12 0v40M30 0v40" stroke={c} strokeWidth="1.4" />
};

export default function Weave({ type }) {
  const [ground, thread, motif] = cloths[type] || cloths["Kanjivaram Silks"];
  const id = `weave-${type.replace(/\W/g, "")}`;
  return (
    <svg className="sv-weave" viewBox="0 0 200 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <pattern id={id} width="40" height="40" patternUnits="userSpaceOnUse">{motifs[motif](thread)}</pattern>
        <pattern id={`${id}-t`} width="20" height="22" patternUnits="userSpaceOnUse" y="172"><path d="M0 22 10 0 20 22Z" fill={thread} /></pattern>
      </defs>
      <rect width="200" height="240" fill={ground} />
      <rect width="200" height="172" fill={`url(#${id})`} />
      <rect y="172" width="200" height="22" fill={`url(#${id}-t)`} />
      <rect y="194" width="200" height="34" fill={thread} />
      <path d="M0 203h200M0 219h200" stroke={ground} strokeWidth="1.5" />
      <path d="M0 211h200" stroke={ground} strokeWidth="6" strokeDasharray="6 4" />
      <rect y="228" width="200" height="12" fill={ground} />
    </svg>
  );
}
