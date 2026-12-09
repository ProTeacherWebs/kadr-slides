export const SLIDE_WIDTH = 960;
export const SLIDE_HEIGHT = 540;
export const MIN_SLIDES = 3;
export const MAX_SLIDES = 20;

export type AiProviderId = "auto" | "gemini" | "groq";
export type ResolvedProvider = "gemini" | "groq" | "local";
export type GenerationMode = "preserve" | "rework";

export interface ProviderTelemetry {
  providerUsed: ResolvedProvider;
  modelUsed: string;
  fallbackTriggered: boolean;
  fallbackReason?: string;
  attemptedProviders: ResolvedProvider[];
}

export type SlideLayoutId =
  | "title"
  | "section"
  | "two-column"
  | "three-column"
  | "big-metric"
  | "quote"
  | "comparison"
  | "timeline"
  | "chart-focus"
  | "table-focus"
  | "diagram-flow"
  | "image-split"
  | "freeform";

export type ThemeMotif =
  | "editorial-rule"
  | "swiss-bar"
  | "midnight-frame"
  | "botanical-band"
  | "blueprint-grid";

export interface PresentationTheme {
  id: string;
  name: string;
  description: string;
  isCustom?: boolean;
  palette: {
    bg: string;
    surface: string;
    surfaceAlt: string;
    ink: string;
    inkMuted: string;
    accent: string;
    accentSoft: string;
    border: string;
    chartColors: string[];
  };
  typography: {
    headingFont: string;
    bodyFont: string;
    monoFont: string;
    headingWeight: number;
    titleSize: number;
    headingSize: number;
    bodySize: number;
    pdfFontRole: "sans" | "serif" | "mono";
  };
  geometry: {
    cardRadius: number;
    elementRadius: number;
    borderWidth: number;
    shadowStyle: "none" | "subtle" | "crisp";
  };
  motif: ThemeMotif;
}

export interface BaseElement {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation?: number;
  zIndex?: number;
}

export type TextRole =
  | "title"
  | "subtitle"
  | "heading"
  | "body"
  | "metric"
  | "quote"
  | "caption";

export interface TextElement extends BaseElement {
  type: "text";
  role?: TextRole;
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: 400 | 500 | 600 | 700 | 800;
  italic?: boolean;
  underline?: boolean;
  color: string;
  align: "left" | "center" | "right";
  lineHeight: number;
  bullets?: boolean;
  backgroundColor?: string;
  borderColor?: string;
  borderRadius?: number;
  padding?: number;
}

export type ShapeType = "rect" | "roundRect" | "ellipse" | "line" | "arrow";

export interface ShapeElement extends BaseElement {
  type: "shape";
  shapeType: ShapeType;
  fill: string;
  stroke: string;
  strokeWidth: number;
  opacity?: number;
  borderRadius?: number;
}

export interface ImageElement extends BaseElement {
  type: "image";
  src: string;
  alt: string;
  fit: "cover" | "contain";
  borderRadius?: number;
}

export interface TableElement extends BaseElement {
  type: "table";
  headers: string[];
  rows: string[][];
  headerBg: string;
  headerColor: string;
  cellBg: string;
  altRowBg: string;
  textColor: string;
  borderColor: string;
  fontSize: number;
}

export type ChartType = "bar" | "line" | "area" | "pie" | "donut";

export interface ChartSeries {
  name: string;
  values: number[];
  color?: string;
}

export interface ChartElement extends BaseElement {
  type: "chart";
  chartType: ChartType;
  title: string;
  labels: string[];
  series: ChartSeries[];
  showLegend: boolean;
  showValues: boolean;
}

export type DiagramType = "flow" | "process" | "hierarchy" | "cycle";

export interface DiagramNode {
  id: string;
  label: string;
  sublabel?: string;
  color?: string;
}

export interface DiagramEdge {
  from: string;
  to: string;
  label?: string;
}

export interface DiagramElement extends BaseElement {
  type: "diagram";
  diagramType: DiagramType;
  title?: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

export type SlideElement =
  | TextElement
  | ShapeElement
  | ImageElement
  | TableElement
  | ChartElement
  | DiagramElement;

export interface SlideBackgroundOverride {
  color?: string;
  imageDataUrl?: string;
}

export interface Slide {
  id: string;
  layout: SlideLayoutId;
  title: string;
  notes?: string;
  background?: SlideBackgroundOverride;
  elements: SlideElement[];
  overflowAdapted?: boolean;
}

export interface Deck {
  id: string;
  title: string;
  themeId: string;
  customTheme?: PresentationTheme;
  slides: Slide[];
  createdAt: string;
  updatedAt: string;
  sourceKind?: "prompt" | "text" | "docx" | "pdf" | "pptx" | "sample";
  lastProviderMeta?: ProviderTelemetry;
}

export interface SlideContentDraft {
  layout: SlideLayoutId;
  title: string;
  subtitle?: string;
  eyebrow?: string;
  body?: string;
  bullets?: string[];
  columns?: { heading: string; items: string[] }[];
  metrics?: { value: string; label: string; delta?: string }[];
  quote?: { text: string; author: string };
  timelineSteps?: { period: string; title: string; detail: string }[];
  table?: { headers: string[]; rows: string[][] };
  chart?: {
    chartType: ChartType;
    title: string;
    labels: string[];
    series: ChartSeries[];
  };
  diagram?: {
    diagramType: DiagramType;
    title?: string;
    nodes: DiagramNode[];
    edges: DiagramEdge[];
  };
  image?: { src: string; alt: string };
  notes?: string;
}

export interface AppSettings {
  preferredProvider: AiProviderId;
}

export type AiEditScope = "element" | "slide" | "deck";

export interface AiEditProposal {
  scope: AiEditScope;
  command: string;
  summary: string;
  affectedSlideIds: string[];
  beforeSlides: Slide[];
  afterSlides: Slide[];
  providerMeta: ProviderTelemetry;
}
