"use client";

import { useState, useMemo } from "react";
import { BarChart3, TrendingUp } from "lucide-react";
import { formatCurrency } from "@/lib/format";

interface ChartSeries {
  name: string;
  color: string;
  data: number[];
}

interface SalesChartProps {
  labels: string[];
  series: ChartSeries[];
}

function niceStep(maxVal: number): number {
  if (maxVal <= 0) return 5000;
  const rough = maxVal / 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rough)));
  const normalized = rough / magnitude;
  if (normalized <= 1) return magnitude;
  if (normalized <= 2) return 2 * magnitude;
  if (normalized <= 2.5) return 2.5 * magnitude;
  if (normalized <= 5) return 5 * magnitude;
  return 10 * magnitude;
}

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function SalesChart({ labels, series }: SalesChartProps) {
  const [mode, setMode] = useState<"area" | "bars">("area");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [hidden, setHidden] = useState<Record<string, boolean>>({});

  const visibleSeries = useMemo(
    () => series.filter((s) => !hidden[s.name]),
    [series, hidden]
  );

  // Séries composantes pour les barres empilées (Gaz + Accessoires)
  const barSeries = useMemo(() => {
    const components = series.slice(1).filter((s) => !hidden[s.name]);
    return components.length > 0 ? components : visibleSeries.slice(0, 1);
  }, [series, hidden, visibleSeries]);

  const total7Days = useMemo(() => {
    const primary = series[0]?.data ?? [];
    return primary.reduce((a, b) => a + b, 0);
  }, [series]);

  const avgPerDay = labels.length > 0 ? Math.round(total7Days / labels.length) : 0;

  const width = 660;
  const height = 250;
  const padLeft = 56;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const rawMax = useMemo(() => {
    if (mode === "bars") {
      const stacked = labels.map((_, idx) =>
        barSeries.reduce((sum, s) => sum + (s.data[idx] ?? 0), 0)
      );
      return Math.max(...stacked, 10000);
    }
    const vals = visibleSeries.flatMap((s) => s.data);
    return Math.max(...vals, 10000);
  }, [mode, labels, barSeries, visibleSeries]);

  const step = niceStep(rawMax);
  const maxValue = step * 4;
  const yTicks = [0, step, step * 2, step * 3, maxValue];

  const xFor = (idx: number) => {
    if (mode === "bars") {
      const colW = plotW / Math.max(labels.length, 1);
      return padLeft + colW * idx + colW / 2;
    }
    return labels.length <= 1
      ? padLeft + plotW / 2
      : padLeft + (idx / (labels.length - 1)) * plotW;
  };

  const yFor = (val: number) => padTop + plotH - (Math.max(0, val) / maxValue) * plotH;

  function toggleSeries(name: string) {
    setHidden((prev) => ({ ...prev, [name]: !prev[name] }));
  }

  return (
    <div className="space-y-4">
      {/* Bandeau résumé + switch Courbes / Barres */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-1.5">
            <span className="text-[11px] text-slate-500 block">Cumul 7 jours</span>
            <span className="text-sm font-bold text-slate-900">
              {formatCurrency(total7Days)}
            </span>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-1.5">
            <span className="text-[11px] text-slate-500 block">Moyenne / jour</span>
            <span className="text-sm font-bold text-slate-900">
              {formatCurrency(avgPerDay)}
            </span>
          </div>
        </div>

        <div className="inline-flex rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setMode("area")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
              mode === "area" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-700"
            }`}
          >
            <TrendingUp className="h-3.5 w-3.5" />
            Courbes
          </button>
          <button
            type="button"
            onClick={() => setMode("bars")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
              mode === "bars" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-700"
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Barres
          </button>
        </div>
      </div>

      {/* Légende interactive */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {series.map((s) => {
          const isHidden = !!hidden[s.name];
          return (
            <button
              key={s.name}
              type="button"
              onClick={() => toggleSeries(s.name)}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 transition-all cursor-pointer ${
                isHidden
                  ? "border-slate-200 bg-slate-50 text-slate-400 line-through"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 shadow-2xs"
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: isHidden ? "#cbd5e1" : s.color }}
              />
              <span className="font-medium">{s.name}</span>
            </button>
          );
        })}
      </div>

      {/* Zone graphique + Tooltip flottant */}
      <div className="relative w-full">
        {hoveredIdx !== null && (
          <div
            className="pointer-events-none absolute top-2 z-20 rounded-xl bg-slate-900/95 text-white px-3.5 py-2.5 text-xs shadow-lg border border-slate-700/80 min-w-[190px] transition-all duration-100"
            style={{
              left: `${Math.min(Math.max((xFor(hoveredIdx) / width) * 100, 14), 68)}%`,
            }}
          >
            <p className="font-semibold text-slate-200 border-b border-slate-700 pb-1 mb-1.5">
              Journée du {labels[hoveredIdx]}
            </p>
            <div className="space-y-1">
              {series.map((s) => (
                <div key={s.name} className="flex items-center justify-between gap-4">
                  <span className="inline-flex items-center gap-1.5 text-slate-300">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: s.color }}
                    />
                    {s.name}
                  </span>
                  <span className="font-bold text-white">
                    {formatCurrency(s.data[hoveredIdx] ?? 0)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto min-w-[460px]"
            role="img"
            aria-label="Évolution des ventes sur 7 jours"
          >
            <defs>
              {series.map((s, idx) => (
                <linearGradient
                  key={s.name}
                  id={`area-grad-${idx}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor={s.color} stopOpacity={idx === 0 ? 0.18 : 0.08} />
                  <stop offset="100%" stopColor={s.color} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>

            {/* Grille horizontale */}
            {yTicks.map((tick) => {
              const y = yFor(tick);
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke={tick === 0 ? "#cbd5e1" : "#f1f5f9"}
                    strokeWidth={1}
                  />
                  <text
                    x={padLeft - 10}
                    y={y + 3.5}
                    textAnchor="end"
                    fontSize="10.5"
                    fill="#64748b"
                  >
                    {tick === 0 ? "0" : `${Math.round(tick / 1000)}k`}
                  </text>
                </g>
              );
            })}

            {/* Colonne de survol */}
            {hoveredIdx !== null && (
              <rect
                x={xFor(hoveredIdx) - (plotW / Math.max(labels.length, 1)) * 0.36}
                y={padTop}
                width={(plotW / Math.max(labels.length, 1)) * 0.72}
                height={plotH}
                rx={8}
                fill="#f1f5f9"
                opacity={0.75}
              />
            )}

            {/* MODE COURBES LISSÉES */}
            {mode === "area" &&
              visibleSeries.map((s) => {
                const origIdx = series.findIndex((item) => item.name === s.name);
                const pts = s.data.map((val, idx) => ({
                  x: xFor(idx),
                  y: yFor(val),
                }));
                const linePath = buildSmoothPath(pts);
                const areaPath =
                  pts.length > 0
                    ? `${linePath} L ${pts[pts.length - 1].x} ${padTop + plotH} L ${pts[0].x} ${padTop + plotH} Z`
                    : "";

                return (
                  <g key={s.name}>
                    <path d={areaPath} fill={`url(#area-grad-${origIdx})`} />
                    <path
                      d={linePath}
                      fill="none"
                      stroke={s.color}
                      strokeWidth={origIdx === 0 ? 2.75 : 2}
                      strokeDasharray={origIdx === 1 ? "6 3" : undefined}
                      strokeLinecap="round"
                    />
                    {pts.map((pt, idx) => (
                      <circle
                        key={`${s.name}-${idx}`}
                        cx={pt.x}
                        cy={pt.y}
                        r={hoveredIdx === idx ? 5 : 3.2}
                        fill={hoveredIdx === idx ? s.color : "#ffffff"}
                        stroke={s.color}
                        strokeWidth={2}
                      />
                    ))}
                  </g>
                );
              })}

            {/* MODE BARRES EMPILÉES */}
            {mode === "bars" &&
              labels.map((label, idx) => {
                const barWidth = Math.min(34, (plotW / Math.max(labels.length, 1)) * 0.48);
                let cumulative = 0;
                return (
                  <g key={`bar-${label}`}>
                    {barSeries.map((s, sIdx) => {
                      const val = s.data[idx] ?? 0;
                      const yBottom = yFor(cumulative);
                      cumulative += val;
                      const yTop = yFor(cumulative);
                      const h = Math.max(0, yBottom - yTop);
                      if (h <= 0) return null;
                      return (
                        <rect
                          key={`${s.name}-${idx}`}
                          x={xFor(idx) - barWidth / 2}
                          y={yTop}
                          width={barWidth}
                          height={h}
                          rx={sIdx === barSeries.length - 1 ? 5 : 2}
                          fill={s.color}
                          opacity={hoveredIdx === null || hoveredIdx === idx ? 0.92 : 0.45}
                        />
                      );
                    })}
                  </g>
                );
              })}

            {/* Étiquettes axe X */}
            {labels.map((label, idx) => (
              <text
                key={label}
                x={xFor(idx)}
                y={height - 10}
                textAnchor="middle"
                fontSize="11"
                fill={hoveredIdx === idx ? "#0f172a" : "#64748b"}
                fontWeight={hoveredIdx === idx ? 700 : 500}
              >
                {label}
              </text>
            ))}

            {/* Zones interactives */}
            {labels.map((label, idx) => {
              const sliceW = plotW / Math.max(labels.length, 1);
              return (
                <rect
                  key={`hit-${label}`}
                  x={xFor(idx) - sliceW / 2}
                  y={padTop}
                  width={sliceW}
                  height={plotH}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                />
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
}
