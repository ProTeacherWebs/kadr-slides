"use client";

import React, { useState } from "react";
import { ChartElement, PresentationTheme } from "@/types/presentation";
import { getFontStack } from "@/lib/themes/presets";

interface ChartSvgProps {
  element: ChartElement;
  theme: PresentationTheme;
  interactive?: boolean;
}

export function ChartSvg({
  element,
  theme,
  interactive = true,
}: ChartSvgProps) {
  const [hovered, setHovered] = useState<{
    label: string;
    seriesName: string;
    value: number;
    x: number;
    y: number;
  } | null>(null);

  const w = Math.max(220, element.w);
  const h = Math.max(160, element.h);
  const { palette, typography, geometry } = theme;
  const fontStack = getFontStack(typography.bodyFont);
  const headingStack = getFontStack(typography.headingFont);

  const labels = element.labels.length > 0 ? element.labels : ["Нет данных"];
  const series =
    element.series.length > 0
      ? element.series
      : [{ name: "Значение", values: [0], color: palette.accent }];

  const colors = series.map(
    (s, idx) => s.color || palette.chartColors[idx % palette.chartColors.length]
  );

  const titleH = element.title ? 34 : 10;
  const legendH = element.showLegend ? 28 : 10;
  const padL = 46;
  const padR = 20;
  const padT = titleH + 12;
  const padB = legendH + 28;
  const plotW = Math.max(80, w - padL - padR);
  const plotH = Math.max(60, h - padT - padB);

  const allValues = series.flatMap((s) => s.values);
  const rawMax = Math.max(1, ...allValues, 0);
  const maxVal = Math.ceil(rawMax * 1.15);

  const isRadial =
    element.chartType === "pie" || element.chartType === "donut";

  const renderCartesian = () => {
    const ticks = 4;
    const gridLines = Array.from({ length: ticks + 1 }, (_, i) => {
      const ratio = i / ticks;
      const yPos = padT + plotH - ratio * plotH;
      const val = Math.round(ratio * maxVal);
      return { yPos, val };
    });

    const catCount = labels.length;
    const catWidth = plotW / Math.max(1, catCount);

    return (
      <>
        {gridLines.map((g, i) => (
          <g key={i}>
            <line
              x1={padL}
              y1={g.yPos}
              x2={padL + plotW}
              y2={g.yPos}
              stroke={palette.border}
              strokeWidth={1}
              strokeDasharray={i === 0 ? undefined : "3 3"}
              opacity={i === 0 ? 0.9 : 0.65}
            />
            <text
              x={padL - 8}
              y={g.yPos + 4}
              textAnchor="end"
              fill={palette.inkMuted}
              fontSize={10}
              fontFamily={fontStack}
            >
              {g.val}
            </text>
          </g>
        ))}

        {labels.map((lbl, idx) => {
          const cx = padL + idx * catWidth + catWidth / 2;
          return (
            <text
              key={idx}
              x={cx}
              y={padT + plotH + 18}
              textAnchor="middle"
              fill={palette.inkMuted}
              fontSize={11}
              fontFamily={fontStack}
            >
              {lbl.length > 12 ? `${lbl.slice(0, 11)}…` : lbl}
            </text>
          );
        })}

        {element.chartType === "bar" &&
          labels.map((lbl, catIdx) => {
            const groupW = Math.min(catWidth * 0.72, series.length * 36);
            const barW = Math.max(
              8,
              (groupW - (series.length - 1) * 4) / Math.max(1, series.length)
            );
            const groupLeft = padL + catIdx * catWidth + (catWidth - groupW) / 2;

            return series.map((s, sIdx) => {
              const val = s.values[catIdx] ?? 0;
              const barH = Math.max(2, (val / maxVal) * plotH);
              const bx = groupLeft + sIdx * (barW + 4);
              const by = padT + plotH - barH;
              const barRadius = Math.min(4, geometry.elementRadius);

              return (
                <g key={`${catIdx}-${sIdx}`}>
                  <rect
                    x={bx}
                    y={by}
                    width={barW}
                    height={barH}
                    rx={barRadius}
                    fill={colors[sIdx]}
                    onMouseEnter={() =>
                      interactive &&
                      setHovered({
                        label: lbl,
                        seriesName: s.name,
                        value: val,
                        x: bx + barW / 2,
                        y: by,
                      })
                    }
                    onMouseLeave={() => interactive && setHovered(null)}
                    className={interactive ? "cursor-pointer transition-opacity hover:opacity-85" : ""}
                  />
                  {element.showValues && (
                    <text
                      x={bx + barW / 2}
                      y={by - 5}
                      textAnchor="middle"
                      fill={palette.ink}
                      fontSize={10}
                      fontWeight={600}
                      fontFamily={fontStack}
                    >
                      {val}
                    </text>
                  )}
                </g>
              );
            });
          })}

        {(element.chartType === "line" || element.chartType === "area") &&
          series.map((s, sIdx) => {
            const points = labels.map((lbl, catIdx) => {
              const val = s.values[catIdx] ?? 0;
              const px = padL + catIdx * catWidth + catWidth / 2;
              const py = padT + plotH - (val / maxVal) * plotH;
              return { px, py, val, lbl };
            });

            const linePath = points
              .map((p, idx) => `${idx === 0 ? "M" : "L"}${p.px},${p.py}`)
              .join(" ");

            const areaPath =
              points.length > 0
                ? `${linePath} L${points[points.length - 1].px},${padT + plotH} L${points[0].px},${padT + plotH} Z`
                : "";

            return (
              <g key={sIdx}>
                {element.chartType === "area" && areaPath && (
                  <path
                    d={areaPath}
                    fill={colors[sIdx]}
                    opacity={0.18}
                  />
                )}
                {linePath && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke={colors[sIdx]}
                    strokeWidth={2.5}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                )}
                {points.map((p, pIdx) => (
                  <g key={pIdx}>
                    <circle
                      cx={p.px}
                      cy={p.py}
                      r={4.5}
                      fill={palette.surface}
                      stroke={colors[sIdx]}
                      strokeWidth={2.2}
                      onMouseEnter={() =>
                        interactive &&
                        setHovered({
                          label: p.lbl,
                          seriesName: s.name,
                          value: p.val,
                          x: p.px,
                          y: p.py,
                        })
                      }
                      onMouseLeave={() => interactive && setHovered(null)}
                      className={interactive ? "cursor-pointer" : ""}
                    />
                    {element.showValues && (
                      <text
                        x={p.px}
                        y={p.py - 9}
                        textAnchor="middle"
                        fill={palette.ink}
                        fontSize={10}
                        fontWeight={600}
                        fontFamily={fontStack}
                      >
                        {p.val}
                      </text>
                    )}
                  </g>
                ))}
              </g>
            );
          })}
      </>
    );
  };

  const renderRadial = () => {
    const firstSeries = series[0];
    const values = labels.map((_, idx) => Math.max(0, firstSeries.values[idx] ?? 0));
    const total = values.reduce((acc, v) => acc + v, 0) || 1;
    const cx = w * 0.38;
    const cy = padT + plotH / 2;
    const r = Math.max(36, Math.min(plotW * 0.34, plotH * 0.45));
    const innerR = element.chartType === "donut" ? r * 0.54 : 0;

    let currentAngle = -Math.PI / 2;

    const slices = values.map((val, idx) => {
      const sliceAngle = (val / total) * Math.PI * 2;
      const start = currentAngle;
      const end = currentAngle + sliceAngle;
      currentAngle = end;

      const x1 = cx + r * Math.cos(start);
      const y1 = cy + r * Math.sin(start);
      const x2 = cx + r * Math.cos(end);
      const y2 = cy + r * Math.sin(end);
      const largeArc = sliceAngle > Math.PI ? 1 : 0;

      let d: string;
      if (innerR > 0) {
        const ix1 = cx + innerR * Math.cos(end);
        const iy1 = cy + innerR * Math.sin(end);
        const ix2 = cx + innerR * Math.cos(start);
        const iy2 = cy + innerR * Math.sin(start);
        d = `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${innerR} ${innerR} 0 ${largeArc} 0 ${ix2} ${iy2} Z`;
      } else {
        d = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
      }

      const mid = start + sliceAngle / 2;
      const tx = cx + (r * 0.72) * Math.cos(mid);
      const ty = cy + (r * 0.72) * Math.sin(mid);
      const sliceColor = palette.chartColors[idx % palette.chartColors.length];
      const pct = Math.round((val / total) * 100);

      return { d, val, pct, tx, ty, color: sliceColor, label: labels[idx] };
    });

    const legendX = cx + r + 28;
    const legendStartY = Math.max(padT + 14, cy - (slices.length * 22) / 2);

    return (
      <>
        {slices.map((sl, idx) => (
          <path
            key={idx}
            d={sl.d}
            fill={sl.color}
            stroke={palette.surface}
            strokeWidth={2}
            onMouseEnter={() =>
              interactive &&
              setHovered({
                label: sl.label,
                seriesName: firstSeries.name,
                value: sl.val,
                x: sl.tx,
                y: sl.ty,
              })
            }
            onMouseLeave={() => interactive && setHovered(null)}
            className={interactive ? "cursor-pointer transition-opacity hover:opacity-85" : ""}
          />
        ))}
        {element.showValues &&
          slices.map((sl, idx) =>
            sl.pct >= 6 ? (
              <text
                key={`v-${idx}`}
                x={sl.tx}
                y={sl.ty + 4}
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize={10}
                fontWeight={700}
                fontFamily={fontStack}
                pointerEvents="none"
              >
                {sl.pct}%
              </text>
            ) : null
          )}
        {slices.map((sl, idx) => (
          <g key={`l-${idx}`} transform={`translate(${legendX}, ${legendStartY + idx * 24})`}>
            <rect width={10} height={10} rx={2} fill={sl.color} y={-9} />
            <text
              x={16}
              y={0}
              fill={palette.ink}
              fontSize={12}
              fontFamily={fontStack}
            >
              {sl.label}: {sl.val}
            </text>
          </g>
        ))}
      </>
    );
  };

  return (
    <div
      className="w-full h-full relative select-none"
      style={{
        backgroundColor: palette.surface,
        border: `${geometry.borderWidth}px solid ${palette.border}`,
        borderRadius: `${geometry.cardRadius}px`,
      }}
    >
      <svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${w} ${h}`}
        className="block overflow-visible"
      >
        {element.title && (
          <text
            x={16}
            y={24}
            fill={palette.ink}
            fontSize={14}
            fontWeight={700}
            fontFamily={headingStack}
          >
            {element.title}
          </text>
        )}

        {isRadial ? renderRadial() : renderCartesian()}

        {!isRadial && element.showLegend && (
          <g transform={`translate(${padL}, ${h - 14})`}>
            {series.map((s, idx) => (
              <g key={idx} transform={`translate(${idx * 120}, 0)`}>
                <rect width={10} height={10} rx={2} fill={colors[idx]} y={-9} />
                <text
                  x={15}
                  y={0}
                  fill={palette.inkMuted}
                  fontSize={11}
                  fontFamily={fontStack}
                >
                  {s.name}
                </text>
              </g>
            ))}
          </g>
        )}

        {hovered && (
          <g
            transform={`translate(${Math.min(w - 136, Math.max(12, hovered.x - 60))}, ${Math.max(8, hovered.y - 44)})`}
            pointerEvents="none"
          >
            <rect
              width={124}
              height={36}
              rx={4}
              fill={palette.ink}
              opacity={0.94}
            />
            <text
              x={8}
              y={14}
              fill={palette.bg}
              fontSize={10}
              fontFamily={fontStack}
            >
              {hovered.label}
            </text>
            <text
              x={8}
              y={28}
              fill={palette.bg}
              fontSize={11}
              fontWeight={700}
              fontFamily={fontStack}
            >
              {hovered.seriesName}: {hovered.value}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}
