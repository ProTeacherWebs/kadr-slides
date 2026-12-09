"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  MagnifyingGlassMinus,
  MagnifyingGlassPlus,
  WarningCircle,
} from "@phosphor-icons/react";
import {
  PresentationTheme,
  SLIDE_HEIGHT,
  SLIDE_WIDTH,
  Slide,
  SlideElement,
  TableElement,
  TextElement,
} from "@/types/presentation";
import { getFontStack } from "@/lib/themes/presets";
import { checkElementOverflow, fitTextElement } from "@/lib/layout/overflow-engine";
import { ChartSvg } from "@/components/slide/ChartSvg";
import { DiagramSvg } from "@/components/slide/DiagramSvg";
import { clamp, cn } from "@/lib/utils";

type ResizeHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

interface SlideCanvasProps {
  slide: Slide;
  theme: PresentationTheme;
  slideIndex: number;
  totalSlides: number;
  selectedElementId: string | null;
  onSelectElement: (id: string | null) => void;
  onUpdateElementLive: (elementId: string, patch: Partial<SlideElement>) => void;
  onCommitElementChange: (elementId: string, patch: Partial<SlideElement>) => void;
  onCommitWholeElement: (element: SlideElement) => void;
}

interface InteractionState {
  kind: "drag" | "resize";
  handle?: ResizeHandle;
  elementId: string;
  startClientX: number;
  startClientY: number;
  origX: number;
  origY: number;
  origW: number;
  origH: number;
  latestX: number;
  latestY: number;
  latestW: number;
  latestH: number;
  moved: boolean;
}

const HANDLES: { id: ResizeHandle; cls: string; cursor: string }[] = [
  { id: "nw", cls: "-top-1.5 -left-1.5", cursor: "nwse-resize" },
  { id: "n", cls: "-top-1.5 left-1/2 -translate-x-1/2", cursor: "ns-resize" },
  { id: "ne", cls: "-top-1.5 -right-1.5", cursor: "nesw-resize" },
  { id: "e", cls: "top-1/2 -right-1.5 -translate-y-1/2", cursor: "ew-resize" },
  { id: "se", cls: "-bottom-1.5 -right-1.5", cursor: "nwse-resize" },
  { id: "s", cls: "-bottom-1.5 left-1/2 -translate-x-1/2", cursor: "ns-resize" },
  { id: "sw", cls: "-bottom-1.5 -left-1.5", cursor: "nesw-resize" },
  { id: "w", cls: "top-1/2 -left-1.5 -translate-y-1/2", cursor: "ew-resize" },
];

export function SlideCanvas({
  slide,
  theme,
  slideIndex,
  totalSlides,
  selectedElementId,
  onSelectElement,
  onUpdateElementLive,
  onCommitElementChange,
  onCommitWholeElement,
}: SlideCanvasProps) {
  const stageWrapperRef = useRef<HTMLDivElement>(null);
  const [fitScale, setFitScale] = useState(0.85);
  const [manualZoom, setManualZoom] = useState<number | null>(null);

  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [editingTextDraft, setEditingTextDraft] = useState("");
  const [editingCell, setEditingCell] = useState<{
    tableId: string;
    row: number; // -1 for header
    col: number;
    value: string;
  } | null>(null);

  const [snapGuides, setSnapGuides] = useState<{
    x: number | null;
    y: number | null;
  }>({ x: null, y: null });

  const interactionRef = useRef<InteractionState | null>(null);

  useEffect(() => {
    const el = stageWrapperRef.current;
    if (!el) return;
    const recalc = () => {
      const availW = Math.max(240, el.clientWidth - 32);
      const availH = Math.max(180, el.clientHeight - 32);
      const scaleW = availW / SLIDE_WIDTH;
      const scaleH = availH / SLIDE_HEIGHT;
      setFitScale(clamp(Math.min(scaleW, scaleH), 0.28, 1.35));
    };
    recalc();
    const ro = new ResizeObserver(recalc);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scale = manualZoom ?? fitScale;
  const selectedElement = useMemo(
    () => slide.elements.find((e) => e.id === selectedElementId) ?? null,
    [slide.elements, selectedElementId]
  );

  const selectedOverflow = useMemo(() => {
    if (!selectedElement || selectedElement.type !== "text") return null;
    return checkElementOverflow(selectedElement);
  }, [selectedElement]);

  const computeSnap = (
    x: number,
    y: number,
    w: number,
    h: number,
    activeId: string
  ): { x: number; y: number; guideX: number | null; guideY: number | null } => {
    const threshold = 6;
    const xTargets = [48, SLIDE_WIDTH / 2, SLIDE_WIDTH - 48];
    const yTargets = [44, SLIDE_HEIGHT / 2, SLIDE_HEIGHT - 44];

    for (const sib of slide.elements) {
      if (sib.id === activeId) continue;
      xTargets.push(sib.x, sib.x + sib.w / 2, sib.x + sib.w);
      yTargets.push(sib.y, sib.y + sib.h / 2, sib.y + sib.h);
    }

    let snappedX = x;
    let snappedY = y;
    let guideX: number | null = null;
    let guideY: number | null = null;

    const myXPoints = [
      { pos: x, offset: 0 },
      { pos: x + w / 2, offset: w / 2 },
      { pos: x + w, offset: w },
    ];

    for (const pt of myXPoints) {
      const match = xTargets.find((t) => Math.abs(t - pt.pos) <= threshold);
      if (match !== undefined) {
        snappedX = match - pt.offset;
        guideX = match;
        break;
      }
    }

    const myYPoints = [
      { pos: y, offset: 0 },
      { pos: y + h / 2, offset: h / 2 },
      { pos: y + h, offset: h },
    ];

    for (const pt of myYPoints) {
      const match = yTargets.find((t) => Math.abs(t - pt.pos) <= threshold);
      if (match !== undefined) {
        snappedY = match - pt.offset;
        guideY = match;
        break;
      }
    }

    return {
      x: Math.round(clamp(snappedX, 0, SLIDE_WIDTH - Math.min(w, 40))),
      y: Math.round(clamp(snappedY, 0, SLIDE_HEIGHT - Math.min(h, 24))),
      guideX,
      guideY,
    };
  };

  const handleElementPointerDown = (
    e: React.PointerEvent,
    el: SlideElement
  ) => {
    if (editingTextId === el.id) return;
    if (editingCell && editingCell.tableId === el.id) return;
    e.stopPropagation();
    onSelectElement(el.id);

    if (e.button !== 0) return;

    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture?.(e.pointerId);

    interactionRef.current = {
      kind: "drag",
      elementId: el.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: el.x,
      origY: el.y,
      origW: el.w,
      origH: el.h,
      latestX: el.x,
      latestY: el.y,
      latestW: el.w,
      latestH: el.h,
      moved: false,
    };
  };

  const handleResizePointerDown = (
    e: React.PointerEvent,
    el: SlideElement,
    handle: ResizeHandle
  ) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture?.(e.pointerId);

    interactionRef.current = {
      kind: "resize",
      handle,
      elementId: el.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: el.x,
      origY: el.y,
      origW: el.w,
      origH: el.h,
      latestX: el.x,
      latestY: el.y,
      latestW: el.w,
      latestH: el.h,
      moved: false,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent) => {
    const state = interactionRef.current;
    if (!state) return;

    const dx = (e.clientX - state.startClientX) / scale;
    const dy = (e.clientY - state.startClientY) / scale;
    if (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5) {
      state.moved = true;
    }
    if (!state.moved) return;

    if (state.kind === "drag") {
      const snapped = computeSnap(
        state.origX + dx,
        state.origY + dy,
        state.origW,
        state.origH,
        state.elementId
      );
      state.latestX = snapped.x;
      state.latestY = snapped.y;
      setSnapGuides({ x: snapped.guideX, y: snapped.guideY });
      onUpdateElementLive(state.elementId, { x: snapped.x, y: snapped.y });
      return;
    }

    const h = state.handle!;
    let nextX = state.origX;
    let nextY = state.origY;
    let nextW = state.origW;
    let nextH = state.origH;
    const minW = 48;
    const minH = 20;

    if (h.includes("e")) {
      nextW = Math.max(minW, Math.round(state.origW + dx));
    }
    if (h.includes("s")) {
      nextH = Math.max(minH, Math.round(state.origH + dy));
    }
    if (h.includes("w")) {
      const proposedW = Math.max(minW, Math.round(state.origW - dx));
      nextX = Math.round(state.origX + (state.origW - proposedW));
      nextW = proposedW;
    }
    if (h.includes("n")) {
      const proposedH = Math.max(minH, Math.round(state.origH - dy));
      nextY = Math.round(state.origY + (state.origH - proposedH));
      nextH = proposedH;
    }

    nextX = clamp(nextX, 0, SLIDE_WIDTH - minW);
    nextY = clamp(nextY, 0, SLIDE_HEIGHT - minH);
    nextW = clamp(nextW, minW, SLIDE_WIDTH - nextX);
    nextH = clamp(nextH, minH, SLIDE_HEIGHT - nextY);

    state.latestX = nextX;
    state.latestY = nextY;
    state.latestW = nextW;
    state.latestH = nextH;

    onUpdateElementLive(state.elementId, {
      x: nextX,
      y: nextY,
      w: nextW,
      h: nextH,
    });
  };

  const handleStagePointerUp = () => {
    const state = interactionRef.current;
    if (!state) return;
    interactionRef.current = null;
    setSnapGuides({ x: null, y: null });

    if (state.moved) {
      onCommitElementChange(state.elementId, {
        x: state.latestX,
        y: state.latestY,
        w: state.latestW,
        h: state.latestH,
      });
    }
  };

  const startTextInlineEdit = (el: TextElement) => {
    setEditingTextId(el.id);
    setEditingTextDraft(el.text);
  };

  const commitTextInlineEdit = (el: TextElement) => {
    setEditingTextId(null);
    if (editingTextDraft !== el.text) {
      onCommitElementChange(el.id, { text: editingTextDraft });
    }
  };

  const commitTableCellEdit = (tableEl: TableElement) => {
    if (!editingCell) return;
    const { row, col, value } = editingCell;
    setEditingCell(null);
    if (row === -1) {
      const nextHeaders = [...tableEl.headers];
      nextHeaders[col] = value;
      onCommitElementChange(tableEl.id, { headers: nextHeaders });
    } else {
      const nextRows = tableEl.rows.map((r, rIdx) =>
        rIdx === row
          ? r.map((cell, cIdx) => (cIdx === col ? value : cell))
          : r
      );
      onCommitElementChange(tableEl.id, { rows: nextRows });
    }
  };

  const bg = slide.background?.color || theme.palette.bg;

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[var(--surface-canvas)]">
      {/* Stage Viewport */}
      <div
        ref={stageWrapperRef}
        className="flex-1 relative overflow-auto flex items-center justify-center p-4"
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onClick={() => {
          setEditingTextId(null);
          setEditingCell(null);
          onSelectElement(null);
        }}
      >
        <div
          style={{
            width: SLIDE_WIDTH * scale,
            height: SLIDE_HEIGHT * scale,
          }}
          className="relative shrink-0 shadow-md border border-[var(--border-hairline)] bg-white"
        >
          <div
            data-testid="editor-slide-stage"
            style={{
              width: SLIDE_WIDTH,
              height: SLIDE_HEIGHT,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
              backgroundColor: bg,
              backgroundImage: slide.background?.imageDataUrl
                ? `url(${slide.background.imageDataUrl})`
                : undefined,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
            className="relative overflow-hidden select-none"
          >
            {/* Theme Motif Layer */}
            {!slide.background?.color && (
              <div className="pointer-events-none absolute inset-0">
                {theme.motif === "editorial-rule" && (
                  <>
                    <div
                      style={{
                        position: "absolute",
                        top: 22,
                        left: 48,
                        right: 48,
                        height: 1,
                        backgroundColor: theme.palette.border,
                      }}
                    />
                    <div
                      style={{
                        position: "absolute",
                        bottom: 24,
                        left: 48,
                        right: 48,
                        height: 1,
                        backgroundColor: theme.palette.border,
                      }}
                    />
                  </>
                )}
                {theme.motif === "swiss-bar" && (
                  <div
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: 12,
                      height: "100%",
                      backgroundColor: theme.palette.accent,
                    }}
                  />
                )}
                {theme.motif === "midnight-frame" && (
                  <div
                    style={{
                      position: "absolute",
                      inset: 16,
                      border: `1px solid ${theme.palette.border}`,
                      borderRadius: theme.geometry.cardRadius,
                    }}
                  />
                )}
                {theme.motif === "botanical-band" && (
                  <div
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      right: 0,
                      height: 10,
                      backgroundColor: theme.palette.accent,
                    }}
                  />
                )}
                {theme.motif === "blueprint-grid" && (
                  <div
                    style={{
                      position: "absolute",
                      inset: 14,
                      border: `1px solid ${theme.palette.border}`,
                    }}
                  />
                )}
                <div
                  style={{
                    position: "absolute",
                    bottom: 10,
                    right: 48,
                    fontSize: 10,
                    fontFamily: getFontStack(theme.typography.monoFont),
                    color: theme.palette.inkMuted,
                  }}
                >
                  {String(slideIndex + 1).padStart(2, "0")} /{" "}
                  {String(totalSlides).padStart(2, "0")}
                </div>
              </div>
            )}

            {/* Magnetic Alignment Guides */}
            {snapGuides.x !== null && (
              <div
                style={{
                  position: "absolute",
                  left: snapGuides.x,
                  top: 0,
                  bottom: 0,
                  width: 1,
                  backgroundColor: "#1A56DB",
                  zIndex: 45,
                }}
              />
            )}
            {snapGuides.y !== null && (
              <div
                style={{
                  position: "absolute",
                  top: snapGuides.y,
                  left: 0,
                  right: 0,
                  height: 1,
                  backgroundColor: "#1A56DB",
                  zIndex: 45,
                }}
              />
            )}

            {/* Interactive Slide Elements */}
            {slide.elements.map((el) => {
              const isSelected = el.id === selectedElementId;
              const isEditingText = editingTextId === el.id && el.type === "text";

              return (
                <div
                  key={el.id}
                  data-element-id={el.id}
                  data-element-type={el.type}
                  onPointerDown={(e) => handleElementPointerDown(e, el)}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (el.type === "text") {
                      startTextInlineEdit(el);
                    }
                  }}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    position: "absolute",
                    left: el.x,
                    top: el.y,
                    width: el.w,
                    height: el.h,
                    zIndex: (el.zIndex ?? 1) + (isSelected ? 20 : 0),
                  }}
                  className={cn(
                    "group cursor-move",
                    isSelected && "outline outline-2 outline-[var(--accent)]"
                  )}
                >
                  {el.type === "text" &&
                    (isEditingText ? (
                      <textarea
                        autoFocus
                        data-testid="inline-text-editor"
                        value={editingTextDraft}
                        onChange={(e) => setEditingTextDraft(e.target.value)}
                        onBlur={() => commitTextInlineEdit(el)}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") {
                            e.preventDefault();
                            commitTextInlineEdit(el);
                          }
                        }}
                        onPointerDown={(e) => e.stopPropagation()}
                        className="w-full h-full resize-none bg-white/90 text-left focus:outline-none slide-text-safe"
                        style={{
                          fontFamily: getFontStack(el.fontFamily),
                          fontSize: el.fontSize,
                          fontWeight: el.fontWeight,
                          fontStyle: el.italic ? "italic" : "normal",
                          color: el.color,
                          textAlign: el.align,
                          lineHeight: el.lineHeight,
                          padding: el.padding ?? 6,
                          borderRadius: el.borderRadius ?? 0,
                        }}
                      />
                    ) : (
                      <div
                        className="w-full h-full overflow-hidden slide-text-safe"
                        style={{
                          fontFamily: getFontStack(el.fontFamily),
                          fontSize: el.fontSize,
                          fontWeight: el.fontWeight,
                          fontStyle: el.italic ? "italic" : "normal",
                          textDecoration: el.underline ? "underline" : "none",
                          color: el.color,
                          textAlign: el.align,
                          lineHeight: el.lineHeight,
                          backgroundColor: el.backgroundColor ?? "transparent",
                          border: el.borderColor
                            ? `1px solid ${el.borderColor}`
                            : "none",
                          borderRadius: el.borderRadius ?? 0,
                          padding: el.padding ?? 6,
                        }}
                      >
                        {el.bullets ? (
                          <ul className="space-y-1.5 list-none m-0 p-0">
                            {el.text.split(/\r?\n/).map((line, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span style={{ color: theme.palette.accent }}>•</span>
                                <span className="flex-1">{line}</span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          el.text.split(/\r?\n/).map((line, idx) => (
                            <p key={idx} className="m-0">
                              {line || "\u00A0"}
                            </p>
                          ))
                        )}
                      </div>
                    ))}

                  {el.type === "shape" &&
                    (el.shapeType === "line" ? (
                      <div
                        className="w-full"
                        style={{
                          height: Math.max(2, el.strokeWidth || el.h),
                          backgroundColor:
                            el.stroke !== "transparent" ? el.stroke : el.fill,
                          opacity: el.opacity ?? 1,
                        }}
                      />
                    ) : el.shapeType === "arrow" ? (
                      <svg
                        className="w-full h-full"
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
                    ) : (
                      <div
                        className="w-full h-full"
                        style={{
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
                    ))}

                  {el.type === "image" && (
                    <div
                      className="w-full h-full overflow-hidden"
                      style={{
                        borderRadius: el.borderRadius ?? theme.geometry.elementRadius,
                        border: `1px solid ${theme.palette.border}`,
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={el.src}
                        alt={el.alt || "Изображение"}
                        className="w-full h-full block pointer-events-none"
                        style={{ objectFit: el.fit }}
                      />
                    </div>
                  )}

                  {el.type === "table" && (
                    <div
                      className="w-full h-full overflow-hidden"
                      style={{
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
                            {el.headers.map((hdr, cIdx) => {
                              const isCellEditing =
                                editingCell?.tableId === el.id &&
                                editingCell.row === -1 &&
                                editingCell.col === cIdx;
                              return (
                                <th
                                  key={cIdx}
                                  onDoubleClick={(ev) => {
                                    ev.stopPropagation();
                                    setEditingCell({
                                      tableId: el.id,
                                      row: -1,
                                      col: cIdx,
                                      value: hdr,
                                    });
                                  }}
                                  className="text-left font-semibold px-3 py-2"
                                  style={{
                                    backgroundColor: el.headerBg,
                                    color: el.headerColor,
                                    borderBottom: `1px solid ${el.borderColor}`,
                                    borderRight:
                                      cIdx < el.headers.length - 1
                                        ? `1px solid ${el.borderColor}`
                                        : "none",
                                  }}
                                >
                                  {isCellEditing ? (
                                    <input
                                      autoFocus
                                      value={editingCell.value}
                                      onChange={(ev) =>
                                        setEditingCell({
                                          ...editingCell,
                                          value: ev.target.value,
                                        })
                                      }
                                      onBlur={() => commitTableCellEdit(el)}
                                      onKeyDown={(ev) => {
                                        if (ev.key === "Enter" || ev.key === "Escape") {
                                          commitTableCellEdit(el);
                                        }
                                      }}
                                      onPointerDown={(ev) => ev.stopPropagation()}
                                      className="w-full bg-white text-black px-1 rounded-[2px] focus:outline-none"
                                    />
                                  ) : (
                                    hdr
                                  )}
                                </th>
                              );
                            })}
                          </tr>
                        </thead>
                        <tbody>
                          {el.rows.map((row, rIdx) => (
                            <tr
                              key={rIdx}
                              style={{
                                backgroundColor:
                                  rIdx % 2 === 0 ? el.cellBg : el.altRowBg,
                              }}
                            >
                              {el.headers.map((_, cIdx) => {
                                const isCellEditing =
                                  editingCell?.tableId === el.id &&
                                  editingCell.row === rIdx &&
                                  editingCell.col === cIdx;
                                const cellVal = row[cIdx] ?? "";
                                return (
                                  <td
                                    key={cIdx}
                                    onDoubleClick={(ev) => {
                                      ev.stopPropagation();
                                      setEditingCell({
                                        tableId: el.id,
                                        row: rIdx,
                                        col: cIdx,
                                        value: cellVal,
                                      });
                                    }}
                                    className="px-3 py-2 align-top"
                                    style={{
                                      borderTop: `1px solid ${el.borderColor}`,
                                      borderRight:
                                        cIdx < el.headers.length - 1
                                          ? `1px solid ${el.borderColor}`
                                          : "none",
                                    }}
                                  >
                                    {isCellEditing ? (
                                      <input
                                        autoFocus
                                        value={editingCell.value}
                                        onChange={(ev) =>
                                          setEditingCell({
                                            ...editingCell,
                                            value: ev.target.value,
                                          })
                                        }
                                        onBlur={() => commitTableCellEdit(el)}
                                        onKeyDown={(ev) => {
                                          if (ev.key === "Enter" || ev.key === "Escape") {
                                            commitTableCellEdit(el);
                                          }
                                        }}
                                        onPointerDown={(ev) => ev.stopPropagation()}
                                        className="w-full bg-white text-black px-1 rounded-[2px] focus:outline-none"
                                      />
                                    ) : (
                                      cellVal
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {el.type === "chart" && (
                    <ChartSvg element={el} theme={theme} interactive={false} />
                  )}

                  {el.type === "diagram" && (
                    <DiagramSvg element={el} theme={theme} />
                  )}

                  {/* 8 Resize Handles */}
                  {isSelected &&
                    !isEditingText &&
                    HANDLES.map((h) => (
                      <div
                        key={h.id}
                        data-resize-handle={h.id}
                        onPointerDown={(e) => handleResizePointerDown(e, el, h.id)}
                        style={{ cursor: h.cursor }}
                        className={cn(
                          "absolute w-3 h-3 bg-white border-2 border-[var(--accent)] rounded-[2px] z-30",
                          h.cls
                        )}
                      />
                    ))}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Stage Status Bar */}
      <div className="h-9 px-3 bg-white border-t border-[var(--border-hairline)] flex items-center justify-between gap-3 text-xs text-[var(--ink-secondary)] shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          {selectedElement ? (
            <span className="font-mono tabular-nums truncate">
              X:{Math.round(selectedElement.x)} Y:{Math.round(selectedElement.y)} ·{" "}
              {Math.round(selectedElement.w)}×{Math.round(selectedElement.h)}
            </span>
          ) : (
            <span className="truncate">
              Клик — выбор · Двойной клик по тексту или таблице — правка
            </span>
          )}

          {selectedElement?.type === "text" && selectedOverflow?.overflows && (
            <button
              type="button"
              onClick={() => {
                const fitted = fitTextElement(selectedElement);
                onCommitWholeElement(fitted.element);
              }}
              className="inline-flex items-center gap-1 text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-[3px] font-medium hover:bg-amber-100 cursor-pointer shrink-0"
            >
              <WarningCircle size={13} />
              <span>Текст переполнен · Автоподгон</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setManualZoom(null)}
            className={cn(
              "px-2 h-6 rounded-[3px] text-[11px] font-medium cursor-pointer",
              manualZoom === null
                ? "bg-[var(--surface-subtle)] text-[var(--ink-primary)]"
                : "hover:bg-[var(--surface-canvas)]"
            )}
          >
            Подогнать
          </button>
          <button
            type="button"
            aria-label="Уменьшить масштаб"
            onClick={() => setManualZoom(clamp(scale - 0.1, 0.3, 1.5))}
            className="w-6 h-6 inline-flex items-center justify-center rounded-[3px] hover:bg-[var(--surface-canvas)] cursor-pointer"
          >
            <MagnifyingGlassMinus size={14} />
          </button>
          <span className="font-mono tabular-nums w-11 text-center">
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            aria-label="Увеличить масштаб"
            onClick={() => setManualZoom(clamp(scale + 0.1, 0.3, 1.5))}
            className="w-6 h-6 inline-flex items-center justify-center rounded-[3px] hover:bg-[var(--surface-canvas)] cursor-pointer"
          >
            <MagnifyingGlassPlus size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
