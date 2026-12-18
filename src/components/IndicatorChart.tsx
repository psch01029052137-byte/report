"use client";

import { useState } from "react";
import { MacroIndicator } from "@/types/macro";

interface IndicatorChartProps {
  indicators: MacroIndicator[];
}

const SERIES_COLORS = [
  { stroke: "#4f46e5", dot: "fill-indigo-600", badge: "text-indigo-700", bg: "bg-indigo-600", tip: "fill-indigo-300" },
  { stroke: "#10b981", dot: "fill-emerald-500", badge: "text-emerald-700", bg: "bg-emerald-500", tip: "fill-emerald-300" },
  { stroke: "#f59e0b", dot: "fill-amber-500", badge: "text-amber-700", bg: "bg-amber-500", tip: "fill-amber-300" },
  { stroke: "#ec4899", dot: "fill-pink-500", badge: "text-pink-700", bg: "bg-pink-500", tip: "fill-pink-300" },
];

function formatValue(val: number, unit: string) {
  if (unit === "원") {
    return `${val.toLocaleString("ko-KR", { maximumFractionDigits: 1 })}원`;
  }
  if (unit === "pt") {
    return `${Math.round(val).toLocaleString("ko-KR")}pt`;
  }
  if (unit === "%") {
    return `${val.toFixed(2)}%`;
  }
  return `${val.toFixed(2)} (${unit})`;
}

export default function IndicatorChart({ indicators }: IndicatorChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (indicators.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-xs text-slate-400">
        비교할 지표를 1개 이상 선택해 주세요.
      </div>
    );
  }

  const isMulti = indicators.length > 1;
  const primary = indicators[0];
  const primaryPoints = primary.history ?? [];

  if (primaryPoints.length < 2) {
    return (
      <div className="h-44 flex items-center justify-center text-xs text-slate-400">
        시계열 데이터가 충분하지 않습니다.
      </div>
    );
  }

  const width = 760;
  const height = 240;
  const padLeft = 56;
  const padRight = 24;
  const padTop = 24;
  const padBottom = 34;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  // 단일 지표(실질·명목 GDP 포함) vs 다중 지표(정규화 인덱스 100 기준 비교)
  interface PlotSeries {
    id: string;
    label: string;
    unit: string;
    color: (typeof SERIES_COLORS)[number];
    values: (number | null)[];
    rawValues: (number | null)[];
  }

  const baseDates = primaryPoints.map((p) => p.date);
  const seriesList: PlotSeries[] = [];

  if (!isMulti) {
    seriesList.push({
      id: primary.id,
      label: primary.id === "gdp-growth" ? "실질 GDP 성장률" : primary.name,
      unit: primary.unit,
      color: SERIES_COLORS[0],
      values: primaryPoints.map((p) => p.value),
      rawValues: primaryPoints.map((p) => p.value),
    });

    if (primary.secondarySeries && primary.secondarySeries.history.length > 0) {
      const secMap = new Map(
        primary.secondarySeries.history.map((p) => [p.date, p.value])
      );
      const aligned = baseDates.map((d) => secMap.get(d) ?? null);
      if (aligned.some((v) => v !== null)) {
        seriesList.push({
          id: `${primary.id}-sec`,
          label: primary.secondarySeries.name,
          unit: primary.secondarySeries.unit,
          color: SERIES_COLORS[1],
          values: aligned,
          rawValues: aligned,
        });
      }
    }
  } else {
    // 다중 지표: 각 지표의 시계열을 baseDates 길이에 맞춰 비례 매핑 후 시작점=100 지수화
    indicators.slice(0, 4).forEach((ind, sIdx) => {
      const hist = ind.history ?? [];
      if (hist.length === 0) return;
      const rawAligned = baseDates.map((_, idx) => {
        const mappedIdx = Math.round(
          (idx / Math.max(1, baseDates.length - 1)) * (hist.length - 1)
        );
        return hist[mappedIdx]?.value ?? null;
      });
      const firstValid = rawAligned.find((v): v is number => v !== null && v !== 0) ?? 1;
      const indexed = rawAligned.map((v) =>
        v !== null ? Number(((v / firstValid) * 100).toFixed(2)) : null
      );
      seriesList.push({
        id: ind.id,
        label: ind.name,
        unit: ind.unit,
        color: SERIES_COLORS[sIdx % SERIES_COLORS.length],
        values: indexed,
        rawValues: rawAligned,
      });
    });
  }

  const allPlotVals = seriesList.flatMap((s) =>
    s.values.filter((v): v is number => v !== null)
  );
  const rawMin = Math.min(...allPlotVals);
  const rawMax = Math.max(...allPlotVals);
  const spread = rawMax - rawMin || 1;
  const minVal = rawMin - spread * 0.15;
  const maxVal = rawMax + spread * 0.15;

  const getX = (idx: number) =>
    padLeft + (idx / Math.max(1, baseDates.length - 1)) * innerW;
  const getY = (val: number) =>
    padTop + innerH - ((val - minVal) / (maxVal - minVal)) * innerH;

  const yTicks = [maxVal, (maxVal + minVal) / 2, minVal];
  const xLabelIndices = Array.from(
    new Set([0, Math.floor((baseDates.length - 1) / 2), baseDates.length - 1])
  );

  const activeIdx =
    hoveredIdx !== null && hoveredIdx < baseDates.length ? hoveredIdx : null;

  return (
    <div className="mt-4 pt-4 border-t border-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-bold text-slate-800">
            {isMulti
              ? `다중 지표 비교 (${seriesList.length}개 선택 · 시작점=100 기준)`
              : `${primary.name} 추이`}
          </span>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium">
            {seriesList.map((s) => (
              <span
                key={s.id}
                className={`inline-flex items-center gap-1.5 ${s.color.badge}`}
              >
                <span className={`w-2.5 h-2.5 rounded-full ${s.color.bg}`} />
                {s.label}
              </span>
            ))}
          </div>
        </div>

        <span className="text-[11px] text-slate-400">
          마우스를 올리면 날짜별 실제 수치가 표시됩니다
        </span>
      </div>

      <div className="relative w-full overflow-hidden rounded-xl bg-slate-50/70 border border-slate-200/80 p-2">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-56 sm:h-60 select-none overflow-visible"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id="macroAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* 가로 그리드 및 Y축 눈금 */}
          {yTicks.map((tick, idx) => {
            const y = getY(tick);
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeDasharray="3 3"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px]"
                >
                  {isMulti
                    ? tick.toFixed(0)
                    : primary.unit === "원" || primary.unit === "pt"
                    ? Math.round(tick).toLocaleString("ko-KR")
                    : tick.toFixed(1)}
                </text>
              </g>
            );
          })}

          {/* 단일 지표일 때 영역 그라데이션 */}
          {!isMulti && seriesList[0] && (
            <path
              d={`${seriesList[0].values
                .map((v, i) =>
                  v !== null
                    ? `${i === 0 ? "M" : "L"} ${getX(i).toFixed(1)} ${getY(
                        v
                      ).toFixed(1)}`
                    : ""
                )
                .filter(Boolean)
                .join(" ")} L ${getX(baseDates.length - 1).toFixed(1)} ${(
                padTop + innerH
              ).toFixed(1)} L ${getX(0).toFixed(1)} ${(
                padTop + innerH
              ).toFixed(1)} Z`}
              fill="url(#macroAreaGrad)"
            />
          )}

          {/* 각 시리즈 라인 및 포인트 */}
          {seriesList.map((s) => {
            const pathD = s.values
              .map((v, i) =>
                v !== null
                  ? { x: getX(i), y: getY(v), i }
                  : null
              )
              .filter((p): p is { x: number; y: number; i: number } => p !== null)
              .map(
                (p, idx) =>
                  `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`
              )
              .join(" ");

            return (
              <g key={s.id}>
                <path
                  d={pathD}
                  fill="none"
                  stroke={s.color.stroke}
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {s.values.map((v, i) =>
                  v !== null ? (
                    <circle
                      key={`${s.id}-${i}`}
                      cx={getX(i)}
                      cy={getY(v)}
                      r={activeIdx === i ? 5 : 2.5}
                      className={
                        activeIdx === i
                          ? `${s.color.dot} stroke-white stroke-2`
                          : s.color.dot
                      }
                    />
                  ) : null
                )}
              </g>
            );
          })}

          {/* X축 날짜 라벨 */}
          {xLabelIndices.map((idx) => (
            <text
              key={idx}
              x={getX(idx)}
              y={height - 10}
              textAnchor={
                idx === 0
                  ? "start"
                  : idx === baseDates.length - 1
                  ? "end"
                  : "middle"
              }
              className="fill-slate-500 text-[10px]"
            >
              {baseDates[idx]}
            </text>
          ))}

          {/* 호버 가이드라인 & 통합 툴팁 */}
          {activeIdx !== null && (
            <g>
              <line
                x1={getX(activeIdx)}
                y1={padTop}
                x2={getX(activeIdx)}
                y2={padTop + innerH}
                stroke="#6366f1"
                strokeWidth="1.2"
                strokeDasharray="4 3"
              />
              {(() => {
                const boxW = 210;
                const boxH = 26 + seriesList.length * 16;
                const xPos = getX(activeIdx);
                const boxX =
                  xPos + boxW + 14 > width ? xPos - boxW - 10 : xPos + 10;
                const boxY = padTop + 4;
                return (
                  <g transform={`translate(${boxX}, ${boxY})`}>
                    <rect
                      width={boxW}
                      height={boxH}
                      rx={8}
                      fill="#0f172a"
                      fillOpacity="0.93"
                    />
                    <text
                      x={10}
                      y={16}
                      className="fill-slate-300 text-[10px] font-medium"
                    >
                      {baseDates[activeIdx]}
                    </text>
                    {seriesList.map((s, sIdx) => {
                      const raw = s.rawValues[activeIdx];
                      return (
                        <text
                          key={s.id}
                          x={10}
                          y={33 + sIdx * 16}
                          className={`${s.color.tip} text-[11px] font-bold`}
                        >
                          {s.label.slice(0, 10)}:{" "}
                          {raw !== null ? formatValue(raw, s.unit) : "-"}
                        </text>
                      );
                    })}
                  </g>
                );
              })()}
            </g>
          )}

          {/* 호버 감지 영역 */}
          {baseDates.map((_, idx) => {
            const x = getX(idx);
            const prevX = idx === 0 ? padLeft : (getX(idx - 1) + x) / 2;
            const nextX =
              idx === baseDates.length - 1
                ? width - padRight
                : (x + getX(idx + 1)) / 2;
            return (
              <rect
                key={`hit-${idx}`}
                x={prevX}
                y={padTop}
                width={Math.max(4, nextX - prevX)}
                height={innerH}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoveredIdx(idx)}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}
