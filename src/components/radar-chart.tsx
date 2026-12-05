"use client";

import { useId, useState, type PointerEvent } from "react";

export type RadarAxis = { id: string; label: string };
export type RadarSeries = { id: string; label: string; values: number[]; variant: "data" | "reference" };

// Diagramme de Kiviat en SVG, sans dépendance : valeurs de 0 à 100 sur chaque axe.
const width = 460;
const height = 390;
const cx = width / 2;
const cy = 195;
const radius = 120;
const rings = [25, 50, 75, 100];
const lineHeight = 14;

function angleOf(index: number, count: number) {
  return -Math.PI / 2 + (2 * Math.PI * index) / count;
}

function pointAt(index: number, count: number, value: number) {
  const angle = angleOf(index, count);
  const distance = (radius * Math.min(100, Math.max(0, value))) / 100;
  return { x: cx + distance * Math.cos(angle), y: cy + distance * Math.sin(angle) };
}

function polygon(values: number[]) {
  return values
    .map((value, index) => {
      const { x, y } = pointAt(index, values.length, value);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

function wrap(label: string, max = 16) {
  const lines: string[] = [];
  for (const word of label.split(" ")) {
    const last = lines.at(-1);
    if (last !== undefined && `${last} ${word}`.length <= max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

const percent = (value: number) => `${Math.round(value)} %`;

function LineKey({ variant }: { variant: RadarSeries["variant"] }) {
  return (
    <svg aria-hidden="true" width="20" height="10" className="shrink-0">
      <line x1="1" y1="5" x2="19" y2="5" strokeWidth="2" strokeLinecap="round"
        strokeDasharray={variant === "reference" ? "4 3" : undefined}
        className={variant === "data" ? "stroke-chart-cv" : "stroke-chart-target"} />
      {variant === "data" && <circle cx="10" cy="5" r="3" className="fill-chart-cv" />}
    </svg>
  );
}

export default function RadarChart({
  title,
  axes,
  series,
  details,
}: {
  title: string;
  axes: RadarAxis[];
  series: RadarSeries[];
  /** Ligne ajoutée à l'infobulle et au nom accessible de l'axe. */
  details?: (axisIndex: number) => string | null;
}) {
  const id = useId();
  const [active, setActive] = useState<number | null>(null);
  const count = axes.length;
  const data = series.find(({ variant }) => variant === "data") ?? series[0];

  // Le survol cible l'axe le plus proche : inutile de viser un point de 8 px.
  function track(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * width - cx;
    const y = ((event.clientY - box.top) / box.height) * height - cy;
    if (Math.hypot(x, y) > radius + 70) {
      setActive(null);
      return;
    }
    const turn = (Math.atan2(y, x) + Math.PI / 2 + 2 * Math.PI) % (2 * Math.PI);
    setActive(Math.round((turn / (2 * Math.PI)) * count) % count);
  }

  const anchor = active === null || !data ? null : pointAt(active, count, data.values[active] ?? 0);
  const extra = active === null ? null : details?.(active) ?? null;

  return (
    <figure className="min-w-0">
      <figcaption id={`${id}-title`} className="text-sm font-semibold">{title}</figcaption>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Légende">
        {series.map((item) => (
          <li key={item.id} className="flex items-center gap-1.5">
            <LineKey variant={item.variant} />
            {item.label}
          </li>
        ))}
      </ul>
      <div className="relative mx-auto mt-1 w-full max-w-[460px]">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full select-none" role="list"
          aria-labelledby={`${id}-title`} onPointerMove={track} onPointerLeave={() => setActive(null)}>
          {rings.map((ring) => (
            <polygon key={ring} points={polygon(axes.map(() => ring))} strokeWidth="1" className="fill-none stroke-border" />
          ))}
          {axes.map((axis, index) => {
            const end = pointAt(index, count, 100);
            return (
              <line key={axis.id} x1={cx} y1={cy} x2={end.x} y2={end.y} strokeWidth="1"
                className={index === active ? "stroke-muted-foreground" : "stroke-border"} />
            );
          })}
          {[50, 100].map((ring) => (
            <text key={ring} x={cx + 5} y={cy - (radius * ring) / 100 + 12} strokeWidth="3" paintOrder="stroke"
              className="fill-muted-foreground stroke-card text-[10px]">
              {percent(ring)}
            </text>
          ))}
          {series.filter(({ variant }) => variant === "reference").map((item) => (
            <polygon key={item.id} points={polygon(item.values)} strokeWidth="2" strokeDasharray="5 4" strokeLinejoin="round"
              className="fill-none stroke-chart-target" />
          ))}
          {series.filter(({ variant }) => variant === "data").map((item) => (
            <g key={item.id}>
              <polygon points={polygon(item.values)} strokeWidth="2" strokeLinejoin="round" className="fill-chart-cv/15 stroke-chart-cv" />
              {item.values.map((value, index) => {
                const { x, y } = pointAt(index, count, value);
                return (
                  <circle key={axes[index]?.id ?? index} cx={x} cy={y} r={index === active ? 6 : 4} strokeWidth="2"
                    className="fill-chart-cv stroke-card" />
                );
              })}
            </g>
          ))}
          {axes.map((axis, index) => {
            const angle = angleOf(index, count);
            const cos = Math.cos(angle);
            const sin = Math.sin(angle);
            const lines = wrap(axis.label);
            const x = cx + (radius + 14) * cos;
            const y = cy + (radius + 14) * sin;
            const firstLine = sin < -0.3 ? y - (lines.length - 1) * lineHeight - 2
              : sin > 0.3 ? y + 10
                : y - ((lines.length - 1) * lineHeight) / 2 + 4;
            const values = series.map((item) => `${item.label} ${percent(item.values[index] ?? 0)}`).join(", ");
            const detail = details?.(index);
            return (
              <g key={axis.id} role="listitem" tabIndex={0} className="outline-none"
                aria-label={`${axis.label} : ${values}${detail ? `. ${detail}` : ""}`}
                onFocus={() => setActive(index)} onBlur={() => setActive(null)}>
                <text x={x} y={firstLine} textAnchor={cos > 0.3 ? "start" : cos < -0.3 ? "end" : "middle"}
                  className={`text-[12px] ${index === active ? "fill-foreground font-semibold" : "fill-muted-foreground"}`}>
                  {lines.map((line, lineIndex) => (
                    <tspan key={lineIndex} x={x} dy={lineIndex === 0 ? 0 : lineHeight}>{line}</tspan>
                  ))}
                </text>
              </g>
            );
          })}
        </svg>
        {anchor && active !== null && (
          <div aria-hidden="true" style={{ left: `${(anchor.x / width) * 100}%`, top: `${(anchor.y / height) * 100}%` }}
            className={`pointer-events-none absolute z-10 w-max max-w-[15rem] rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-md ${
              anchor.x < width * 0.3 ? "translate-x-3" : anchor.x > width * 0.7 ? "-translate-x-[calc(100%+12px)]" : "-translate-x-1/2"
            } ${anchor.y < height * 0.42 ? "translate-y-3" : "-translate-y-[calc(100%+12px)]"}`}>
            <p className="font-medium text-muted-foreground">{axes[active]?.label}</p>
            <ul className="mt-1 grid gap-0.5">
              {series.map((item) => (
                <li key={item.id} className="flex items-center gap-2">
                  <LineKey variant={item.variant} />
                  <strong className="text-sm text-foreground tabular-nums">{percent(item.values[active] ?? 0)}</strong>
                  <span className="text-muted-foreground">{item.label}</span>
                </li>
              ))}
            </ul>
            {extra && <p className="mt-1 text-muted-foreground">{extra}</p>}
          </div>
        )}
      </div>
    </figure>
  );
}
