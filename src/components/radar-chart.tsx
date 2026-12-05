"use client";

type Axis = { id: string; label: string };
type Series = {
  id: string;
  label: string;
  values: number[];
  variant: "reference" | "data";
};

/** Radar chart with explicit SVG colors so it remains legible without global chart CSS. */
export default function RadarChart({
  title,
  axes,
  series,
  details,
}: {
  title: string;
  axes: Axis[];
  series: Series[];
  details?: (index: number) => string;
}) {
  if (axes.length < 3) return <p className="text-sm text-muted-foreground">Pas assez de compétences pour afficher le diagramme.</p>;

  const width = 560;
  const height = 440;
  const cx = width / 2;
  const cy = 205;
  const radius = 130;
  const labelRadius = 177;
  const angle = (index: number) => -Math.PI / 2 + (2 * Math.PI * index) / axes.length;
  const point = (index: number, value: number, r = radius) => {
    const theta = angle(index);
    const distance = r * Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0)) / 100;
    return { x: cx + Math.cos(theta) * distance, y: cy + Math.sin(theta) * distance };
  };
  const polygonPoints = (values: number[]) => axes.map((_, index) => {
    const p = point(index, values[index] ?? 0);
    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  }).join(" ");

  return (
    <figure className="min-w-0 rounded-2xl border border-[#dce3ed] bg-white p-4 sm:p-5" aria-label={title}>
      <figcaption className="mb-2 text-sm font-semibold text-[#26344f]">{title}</figcaption>
      <svg viewBox={`0 0 ${width} ${height}`} className="mx-auto block h-auto w-full max-w-[560px] overflow-visible" role="img" aria-labelledby="radar-title radar-desc">
        <title id="radar-title">{title}</title>
        <desc id="radar-desc">Diagramme radar comparant votre profil aux compétences attendues pour le métier.</desc>
        {[20, 40, 60, 80, 100].map((level) => (
          <polygon key={level} points={axes.map((_, i) => {
            const p = point(i, level);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          }).join(" ")} fill={level === 100 ? "#f8fafc" : "none"} stroke="#d8e0ec" strokeWidth="1" />
        ))}
        {axes.map((axis, i) => {
          const end = point(i, 100);
          const label = point(i, 100, labelRadius);
          const anchor = label.x < cx - 12 ? "end" : label.x > cx + 12 ? "start" : "middle";
          return <g key={axis.id}>
            <line x1={cx} y1={cy} x2={end.x} y2={end.y} stroke="#d8e0ec" strokeWidth="1" />
            <text x={label.x} y={label.y} textAnchor={anchor} dominantBaseline="middle" fill="#52617a" fontSize="12" fontWeight="600">
              {axis.label.length > 27 ? `${axis.label.slice(0, 25)}…` : axis.label}
            </text>
          </g>;
        })}
        <text x={cx + 7} y={cy - radius + 1} fill="#8792a3" fontSize="10">100</text>
        {series.map((item) => {
          const isProfile = item.variant === "data";
          const stroke = isProfile ? "#31579b" : "#d18a52";
          const fill = isProfile ? "rgba(63, 103, 177, 0.22)" : "rgba(209, 138, 82, 0.07)";
          return <g key={item.id}>
            <polygon points={polygonPoints(item.values)} fill={fill} stroke={stroke} strokeWidth={isProfile ? 3 : 2.5} strokeDasharray={isProfile ? undefined : "7 5"} strokeLinejoin="round" />
            {item.values.slice(0, axes.length).map((value, i) => {
              const p = point(i, value);
              return <circle key={`${item.id}-${axes[i].id}`} cx={p.x} cy={p.y} r={isProfile ? 4 : 3.5} fill={isProfile ? "#31579b" : "#fff"} stroke={stroke} strokeWidth="2" />;
            })}
          </g>;
        })}
      </svg>
      <div className="mt-1 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-[#5d687b]" aria-label="Légende">
        {series.map((item) => <span key={item.id} className="inline-flex items-center gap-2">
          <i className={`inline-block h-0.5 w-5 ${item.variant === "data" ? "bg-[#31579b]" : "border-t-2 border-dashed border-[#d18a52]"}`} />{item.label}
        </span>)}
      </div>
      {details && <ul className="sr-only">{axes.map((axis, index) => <li key={axis.id}>{axis.label}: {details(index)}</li>)}</ul>}
    </figure>
  );
}
