import { formatWhole } from "@/lib/lifts";

export type ChartPoint = { label: string; value: number };

export function TrendChart({ points, caption }: { points: ChartPoint[]; caption: string }) {
  if (points.length === 0) return null;
  const width = 320;
  const height = 168;
  const pad = { left: 44, right: 12, top: 16, bottom: 28 };
  const values = points.map((point) => point.value);
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const span = max - min;
  min -= span * 0.12;
  max += span * 0.12;
  const innerWidth = width - pad.left - pad.right;
  const innerHeight = height - pad.top - pad.bottom;
  const xAt = (index: number) => pad.left + (points.length === 1 ? innerWidth / 2 : (index / (points.length - 1)) * innerWidth);
  const yAt = (value: number) => pad.top + (1 - (value - min) / (max - min)) * innerHeight;
  const line = points.map((point, index) => `${index === 0 ? "M" : "L"} ${xAt(index).toFixed(1)} ${yAt(point.value).toFixed(1)}`).join(" ");
  const last = points[points.length - 1];
  const first = points[0];
  const rising = last.value >= first.value;
  const labelIndexes = points.length <= 4 ? points.map((_, index) => index) : [0, Math.floor((points.length - 1) / 2), points.length - 1];

  return (
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={caption} className="h-44 w-full">
      <line x1={pad.left} x2={width - pad.right} y1={yAt(max)} y2={yAt(max)} className="stroke-foreground/15" />
      <line x1={pad.left} x2={width - pad.right} y1={yAt(min)} y2={yAt(min)} className="stroke-foreground/15" />
      {formatWhole(Math.min(...values)) === formatWhole(Math.max(...values)) ? (
        <text x={pad.left - 6} y={yAt(values[0] ?? 0) + 4} textAnchor="end" className="fill-muted-foreground text-[10px]">
          {formatWhole(values[0] ?? 0)}
        </text>
      ) : (
        <>
          <text x={pad.left - 6} y={yAt(max) + 4} textAnchor="end" className="fill-muted-foreground text-[10px]">
            {formatWhole(Math.max(...values))}
          </text>
          <text x={pad.left - 6} y={yAt(min) + 4} textAnchor="end" className="fill-muted-foreground text-[10px]">
            {formatWhole(Math.min(...values))}
          </text>
        </>
      )}
      <path d={line} fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="stroke-foreground" />
      {points.map((point, index) => {
        const lastPoint = index === points.length - 1;
        return (
          <circle
            key={`${point.label}-${index}`}
            cx={xAt(index)}
            cy={yAt(point.value)}
            r={lastPoint ? 4.5 : 3}
            className={lastPoint ? (rising ? "fill-emerald-400" : "fill-rose-400") : "fill-foreground"}
          />
        );
      })}
      {labelIndexes.map((index) => (
        <text key={index} x={xAt(index)} y={height - 8} textAnchor="middle" className="fill-muted-foreground text-[10px]">
          {points[index]?.label}
        </text>
      ))}
    </svg>
  );
}

export function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const width = 72;
  const height = 28;
  const d = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * width;
      const y = height - ((value - min) / span) * (height - 4) - 2;
      return `${index === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
  const rising = values[values.length - 1] >= values[0];
  return (
    <svg viewBox={`0 0 ${width} ${height}`} aria-hidden className="h-7 w-16 shrink-0">
      <path d={d} fill="none" strokeWidth="2" strokeLinecap="round" className={rising ? "stroke-emerald-400" : "stroke-rose-400"} />
    </svg>
  );
}
