"use client";

import React from "react";
import { DiagramEdge, DiagramElement, PresentationTheme } from "@/types/presentation";
import { getFontStack } from "@/lib/themes/presets";

interface DiagramSvgProps {
  element: DiagramElement;
  theme: PresentationTheme;
}

export function DiagramSvg({ element, theme }: DiagramSvgProps) {
  const w = Math.max(240, element.w);
  const h = Math.max(140, element.h);
  const { palette, geometry, typography } = theme;
  const headingFont = getFontStack(typography.headingFont);
  const bodyFont = getFontStack(typography.bodyFont);
  const nodes = element.nodes.length > 0 ? element.nodes : [];
  const count = Math.max(1, nodes.length);

  const markerId = `arrow-${element.id.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  interface PositionedNode {
    id: string;
    label: string;
    sublabel?: string;
    color: string;
    x: number;
    y: number;
    nw: number;
    nh: number;
  }

  const positioned: PositionedNode[] = (() => {
    const padX = 24;
    const padY = element.title ? 44 : 24;
    const usableW = w - padX * 2;
    const usableH = h - padY - 24;

    if (element.diagramType === "hierarchy" && count >= 2) {
      const nw = Math.min(200, Math.floor((usableW - (count - 2) * 16) / Math.max(1, count - 1)));
      const nh = Math.min(82, Math.floor(usableH * 0.38));
      const root: PositionedNode = {
        id: nodes[0].id,
        label: nodes[0].label,
        sublabel: nodes[0].sublabel,
        color: nodes[0].color || palette.accent,
        x: w / 2 - nw / 2,
        y: padY,
        nw,
        nh,
      };
      const children = nodes.slice(1);
      const childGap = 16;
      const totalCW = children.length * nw + (children.length - 1) * childGap;
      const startX = (w - totalCW) / 2;
      const childY = padY + nh + Math.max(32, usableH - nh * 2);
      const rest: PositionedNode[] = children.map((n, idx) => ({
        id: n.id,
        label: n.label,
        sublabel: n.sublabel,
        color: n.color || palette.chartColors[(idx + 1) % palette.chartColors.length],
        x: startX + idx * (nw + childGap),
        y: Math.min(h - nh - 16, childY),
        nw,
        nh,
      }));
      return [root, ...rest];
    }

    if (element.diagramType === "cycle" && count >= 3) {
      const nw = Math.min(170, Math.floor(usableW * 0.28));
      const nh = Math.min(72, Math.floor(usableH * 0.28));
      const cx = w / 2;
      const cy = padY + usableH / 2;
      const rx = Math.max(60, usableW / 2 - nw / 2 - 10);
      const ry = Math.max(48, usableH / 2 - nh / 2 - 8);
      return nodes.map((n, idx) => {
        const angle = -Math.PI / 2 + (idx / count) * Math.PI * 2;
        return {
          id: n.id,
          label: n.label,
          sublabel: n.sublabel,
          color: n.color || palette.chartColors[idx % palette.chartColors.length],
          x: cx + rx * Math.cos(angle) - nw / 2,
          y: cy + ry * Math.sin(angle) - nh / 2,
          nw,
          nh,
        };
      });
    }

    // Default horizontal flow / process
    const gap = Math.min(34, Math.max(14, Math.floor(usableW * 0.04)));
    const nw = Math.max(96, Math.floor((usableW - (count - 1) * gap) / count));
    const nh = Math.min(130, Math.max(74, Math.floor(usableH * 0.56)));
    const startX = (w - (nw * count + gap * (count - 1))) / 2;
    const nodeY = padY + (usableH - nh) / 2;

    return nodes.map((n, idx) => ({
      id: n.id,
      label: n.label,
      sublabel: n.sublabel,
      color: n.color || palette.chartColors[idx % palette.chartColors.length],
      x: startX + idx * (nw + gap),
      y: nodeY,
      nw,
      nh,
    }));
  })();

  const nodeById = new Map(positioned.map((n) => [n.id, n]));
  const edgesToDraw: DiagramEdge[] =
    element.edges.length > 0
      ? element.edges
      : positioned.slice(0, -1).map((n, idx) => ({
          from: n.id,
          to: positioned[idx + 1].id,
        }));

  return (
    <div
      className="w-full h-full relative select-none"
      style={{
        backgroundColor: palette.surface,
        border: `${geometry.borderWidth}px solid ${palette.border}`,
        borderRadius: `${geometry.cardRadius}px`,
      }}
    >
      <svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} className="block">
        <defs>
          <marker
            id={markerId}
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill={palette.inkMuted} />
          </marker>
        </defs>

        {element.title && (
          <text
            x={20}
            y={26}
            fill={palette.ink}
            fontSize={14}
            fontWeight={700}
            fontFamily={headingFont}
          >
            {element.title}
          </text>
        )}

        {edgesToDraw.map((edge, idx) => {
          const from = nodeById.get(edge.from);
          const to = nodeById.get(edge.to);
          if (!from || !to) return null;

          let x1 = from.x + from.nw;
          let y1 = from.y + from.nh / 2;
          let x2 = to.x;
          let y2 = to.y + to.nh / 2;

          if (element.diagramType === "hierarchy" || Math.abs(to.y - from.y) > from.nh * 0.7) {
            x1 = from.x + from.nw / 2;
            y1 = from.y + from.nh;
            x2 = to.x + to.nw / 2;
            y2 = to.y;
          } else if (to.x < from.x) {
            x1 = from.x;
            x2 = to.x + to.nw;
          }

          return (
            <g key={`e-${idx}`}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={palette.inkMuted}
                strokeWidth={1.8}
                markerEnd={`url(#${markerId})`}
              />
              {edge.label && (
                <text
                  x={(x1 + x2) / 2}
                  y={(y1 + y2) / 2 - 6}
                  textAnchor="middle"
                  fill={palette.inkMuted}
                  fontSize={10}
                  fontFamily={bodyFont}
                >
                  {edge.label}
                </text>
              )}
            </g>
          );
        })}

        {positioned.map((node, idx) => (
          <g key={node.id}>
            <rect
              x={node.x}
              y={node.y}
              width={node.nw}
              height={node.nh}
              rx={geometry.cardRadius}
              fill={palette.bg}
              stroke={node.color}
              strokeWidth={2}
            />
            <rect
              x={node.x}
              y={node.y}
              width={node.nw}
              height={6}
              rx={Math.min(2, geometry.cardRadius)}
              fill={node.color}
            />
            <text
              x={node.x + node.nw / 2}
              y={node.y + (node.sublabel ? node.nh * 0.46 : node.nh * 0.56)}
              textAnchor="middle"
              fill={palette.ink}
              fontSize={13}
              fontWeight={700}
              fontFamily={headingFont}
            >
              {node.label.length > 20 ? `${node.label.slice(0, 19)}…` : node.label}
            </text>
            {node.sublabel && (
              <text
                x={node.x + node.nw / 2}
                y={node.y + node.nh * 0.72}
                textAnchor="middle"
                fill={palette.inkMuted}
                fontSize={11}
                fontFamily={bodyFont}
              >
                {node.sublabel.length > 24
                  ? `${node.sublabel.slice(0, 23)}…`
                  : node.sublabel}
              </text>
            )}
            <text
              x={node.x + 8}
              y={node.y + 20}
              fill={node.color}
              fontSize={9}
              fontWeight={700}
              fontFamily={getFontStack(typography.monoFont)}
            >
              {String(idx + 1).padStart(2, "0")}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
