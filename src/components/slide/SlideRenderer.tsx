"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  PresentationTheme,
  SLIDE_HEIGHT,
  SLIDE_WIDTH,
  Slide,
  SlideElement,
} from "@/types/presentation";
import { getFontStack } from "@/lib/themes/presets";
import { ChartSvg } from "./ChartSvg";
import { DiagramSvg } from "./DiagramSvg";

interface SlideRendererProps {
  slide: Slide;
  theme: PresentationTheme;
  slideIndex?: number;
  totalSlides?: number;
  interactiveCharts?: boolean;
}

function ThemeMotifBackdrop({
  theme,
  slideIndex,
  totalSlides,
}: {
  theme: PresentationTheme;
  slideIndex?: number;
  totalSlides?: number;
}) {
  const { palette, motif, typography } = theme;
  const monoStack = getFontStack(typography.monoFont);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {motif === "editorial-rule" && (
        <>
          <div
            style={{
              position: "absolute",
              top: 22,
              left: 48,
              right: 48,
              height: 1,
              backgroundColor: palette.border,
            }}
          />
          <div
            style={{
              position: "absolute",
              bottom: 24,
              left: 48,
              right: 48,
              height: 1,
              backgroundColor: palette.border,
            }}
          />
        </>
      )}

      {motif === "swiss-bar" && (
        <>
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: 12,
              height: "100%",
              backgroundColor: palette.accent,
            }}
          />
          <div
            style={{
              position: "absolute",
              top: 22,
              left: 32,
              right: 48,
              height: 1.5,
              backgroundColor: palette.border,
            }}
          />
        </>
      )}

      {motif === "midnight-frame" && (
        <div
          style={{
            position: "absolute",
            inset: 16,
            border: `1px solid ${palette.border}`,
            borderRadius: theme.geometry.cardRadius,
          }}
        />
      )}

      {motif === "botanical-band" && (
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 10,
            backgroundColor: palette.accent,
          }}
        />
      )}

      {motif === "blueprint-grid" && (
        <>
          <svg
            width={SLIDE_WIDTH}
            height={SLIDE_HEIGHT}
            viewBox={`0 0 ${SLIDE_WIDTH} ${SLIDE_HEIGHT}`}
            className="absolute inset-0 opacity-25"
          >
            <defs>
              <pattern
                id="bp-grid-pat"
                width="32"
                height="32"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 32 0 L 0 0 0 32"
                  fill="none"
                  stroke={palette.border}
                  strokeWidth="0.7"
                />
              </pattern>
            </defs>
            <rect width={SLIDE_WIDTH} height={SLIDE_HEIGHT} fill="url(#bp-grid-pat)" />
          </svg>
          <div
            style={{
              position: "absolute",
              inset: 14,
              border: `1px solid ${palette.border}`,
            }}
          />
        </>
      )}

      {slideIndex !== undefined && (
        <div
          style={{
            position: "absolute",
            bottom: 10,
            right: 48,
            fontSize: 10,
            fontFamily: monoStack,
            color: palette.inkMuted,
            letterSpacing: "0.04em",
          }}
        >
          {String(slideIndex + 1).padStart(2, "0")}
          {totalSlides ? ` / ${String(totalSlides).padStart(2, "0")}` : ""}
        </div>
      )}
    </div>
  );
}

function renderElement(
  el: SlideElement,
  theme: PresentationTheme,
  interactiveCharts: boolean
) {
  const baseStyle: React.CSSProperties = {
    position: "absolute",
    left: el.x,
    top: el.y,
    width: el.w,
    height: el.h,
    transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
    zIndex: el.zIndex ?? 1,
  };

  switch (el.type) {
    case "text": {
      const lines = el.text.split(/\r?\n/);
      return (
        <div
          key={el.id}
          className="slide-text-safe overflow-hidden"
          style={{
            ...baseStyle,
            fontFamily: getFontStack(el.fontFamily),
            fontSize: el.fontSize,
            fontWeight: el.fontWeight,
            fontStyle: el.italic ? "italic" : "normal",
            textDecoration: el.underline ? "underline" : "none",
            color: el.color,
            textAlign: el.align,
            lineHeight: el.lineHeight,
            backgroundColor: el.backgroundColor ?? "transparent",
            border: el.borderColor ? `1px solid ${el.borderColor}` : "none",
            borderRadius: el.borderRadius ?? 0,
            padding: el.padding ?? 6,
          }}
        >
          {el.bullets ? (
            <ul className="space-y-1.5 list-none m-0 p-0">
              {lines.map((line, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span
                    aria-hidden="true"
                    style={{ color: theme.palette.accent, flexShrink: 0 }}
                  >
                    •
                  </span>
                  <span className="flex-1">{line}</span>
                </li>
              ))}
            </ul>
          ) : (
            lines.map((line, i) => (
              <p key={i} className="m-0">
                {line || "\u00A0"}
              </p>
            ))
          )}
        </div>
      );
    }

    case "shape": {
      if (el.shapeType === "line") {
        return (
          <div
            key={el.id}
            style={{
              ...baseStyle,
              height: Math.max(2, el.strokeWidth || el.h),
              backgroundColor: el.stroke !== "transparent" ? el.stroke : el.fill,
              opacity: el.opacity ?? 1,
            }}
          />
        );
      }

      if (el.shapeType === "arrow") {
        return (
          <svg
            key={el.id}
            style={{ ...baseStyle, opacity: el.opacity ?? 1 }}
            viewBox={`0 0 ${Math.max(10, el.w)} ${Math.max(10, el.h)}`}
            preserveAspectRatio="none"
          >
            <path
              d={`M 0 ${el.h * 0.35} L ${el.w * 0.72} ${el.h * 0.35} L ${el.w * 0.72} 0 L ${el.w} ${el.h * 0.5} L ${el.w * 0.72} ${el.h} L ${el.w * 0.72} ${el.h * 0.65} L 0 ${el.h * 0.65} Z`}
              fill={el.fill}
              stroke={el.stroke}
              strokeWidth={el.strokeWidth}
            />
          </svg>
        );
      }

      return (
        <div
          key={el.id}
          style={{
            ...baseStyle,
            backgroundColor: el.fill,
            border:
              el.strokeWidth > 0 && el.stroke !== "transparent"
                ? `${el.strokeWidth}px solid ${el.stroke}`
                : "none",
            borderRadius:
              el.shapeType === "ellipse"
                ? "9999px"
                : el.shapeType === "roundRect"
                  ? `${el.borderRadius ?? theme.geometry.cardRadius}px`
                  : "0px",
            opacity: el.opacity ?? 1,
          }}
        />
      );
    }

    case "image": {
      return (
        <div
          key={el.id}
          style={{
            ...baseStyle,
            borderRadius: el.borderRadius ?? theme.geometry.elementRadius,
            overflow: "hidden",
            border: `1px solid ${theme.palette.border}`,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={el.src}
            alt={el.alt || "Изображение слайда"}
            className="w-full h-full block"
            style={{ objectFit: el.fit }}
          />
        </div>
      );
    }

    case "table": {
      return (
        <div
          key={el.id}
          style={{
            ...baseStyle,
            overflow: "hidden",
            borderRadius: theme.geometry.cardRadius,
            border: `1px solid ${el.borderColor}`,
          }}
        >
          <table
            className="w-full h-full border-collapse slide-text-safe"
            style={{
              fontFamily: getFontStack(theme.typography.bodyFont),
              fontSize: el.fontSize,
              color: el.textColor,
            }}
          >
            <thead>
              <tr>
                {el.headers.map((hdr, idx) => (
                  <th
                    key={idx}
                    className="text-left font-semibold px-3 py-2"
                    style={{
                      backgroundColor: el.headerBg,
                      color: el.headerColor,
                      borderBottom: `1px solid ${el.borderColor}`,
                      borderRight:
                        idx < el.headers.length - 1
                          ? `1px solid ${el.borderColor}`
                          : "none",
                    }}
                  >
                    {hdr}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {el.rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  style={{
                    backgroundColor: rIdx % 2 === 0 ? el.cellBg : el.altRowBg,
                  }}
                >
                  {el.headers.map((_, cIdx) => (
                    <td
                      key={cIdx}
                      className="px-3 py-2 align-top"
                      style={{
                        borderTop: `1px solid ${el.borderColor}`,
                        borderRight:
                          cIdx < el.headers.length - 1
                            ? `1px solid ${el.borderColor}`
                            : "none",
                      }}
                    >
                      {row[cIdx] ?? ""}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    case "chart": {
      return (
        <div key={el.id} style={baseStyle}>
          <ChartSvg
            element={el}
            theme={theme}
            interactive={interactiveCharts}
          />
        </div>
      );
    }

    case "diagram": {
      return (
        <div key={el.id} style={baseStyle}>
          <DiagramSvg element={el} theme={theme} />
        </div>
      );
    }
  }
}

export function SlideRenderer({
  slide,
  theme,
  slideIndex,
  totalSlides,
  interactiveCharts = true,
}: SlideRendererProps) {
  const bg = slide.background?.color || theme.palette.bg;

  return (
    <div
      className="relative overflow-hidden select-none"
      style={{
        width: SLIDE_WIDTH,
        height: SLIDE_HEIGHT,
        backgroundColor: bg,
        backgroundImage: slide.background?.imageDataUrl
          ? `url(${slide.background.imageDataUrl})`
          : undefined,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      {!slide.background?.color && (
        <ThemeMotifBackdrop
          theme={theme}
          slideIndex={slideIndex}
          totalSlides={totalSlides}
        />
      )}
      {slide.elements.map((el) =>
        renderElement(el, theme, interactiveCharts)
      )}
    </div>
  );
}

interface ScaledSlideFrameProps {
  slide: Slide;
  theme: PresentationTheme;
  slideIndex?: number;
  totalSlides?: number;
  interactiveCharts?: boolean;
  className?: string;
}

export function ScaledSlideFrame({
  slide,
  theme,
  slideIndex,
  totalSlides,
  interactiveCharts = false,
  className = "",
}: ScaledSlideFrameProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.32);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const update = () => {
      const width = node.clientWidth;
      if (width > 0) {
        setScale(width / SLIDE_WIDTH);
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      className={`relative w-full aspect-[16/9] overflow-hidden ${className}`}
    >
      <div
        style={{
          width: SLIDE_WIDTH,
          height: SLIDE_HEIGHT,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
      >
        <SlideRenderer
          slide={slide}
          theme={theme}
          slideIndex={slideIndex}
          totalSlides={totalSlides}
          interactiveCharts={interactiveCharts}
        />
      </div>
    </div>
  );
}
