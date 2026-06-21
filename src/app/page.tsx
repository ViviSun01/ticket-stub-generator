"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

/** Per-line text layout mode */
type TextLayout = "vertical" | "grid" | "random";

interface TicketOverrides {
  numberSize?: number;
  textSize?: number;
  lineHeight?: number;
  letterSpacing?: number;
  textOffsetX?: number;
  textOffsetY?: number;
  ticketBg?: string;
  textColor?: string;
  numberFont?: string;
  textFont?: string;
}

interface TicketData {
  id: string;
  number: string;
  photo: string | null;
  titleLine1: string;
  titleLine1Layout: TextLayout;
  titleLine2: string;
  titleLine2Layout: TextLayout;
  name: string;
  nameLayout: TextLayout;
  mirroredName: boolean;
  qrCode: string | null;
  useGlobalStyle: boolean;
  overrides: TicketOverrides;
}

interface LayoutConfig {
  columns: number;
  rows: number;
  stubWidth: number; // mm
  stubHeight: number; // mm
  gap: number; // px between tickets
  showQR: boolean;
  borderRadius: number; // px
  photoRatio: number; // photo height as fraction of ticket (0.3-0.8)
  numberSize: number; // px
  textSize: number; // px
  qrGap: number; // gap between photo and QR row (px within ticket)
  qrSize: number; // QR code width as % of ticket width (4-20)
  lineHeight: number; // 1.0 - 3.0
  letterSpacing: number; // px, -2 to 10
  textOffsetX: number; // px, -20 to 20
  textOffsetY: number; // px, -20 to 20
}

interface ColorConfig {
  pageBg: string;
  ticketBg: string;
  textColor: string;
  accentColor: string;
}

interface FontConfig {
  numberFont: string;
  textFont: string;
  customFonts: { name: string; dataUrl: string }[];
}

type ViewMode = "single" | "batch";

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const uid = () => Math.random().toString(36).slice(2, 9);

const createEmptyTicket = (index: number): TicketData => ({
  id: uid(),
  number: String(index + 1).padStart(2, "0"),
  photo: null,
  titleLine1: "",
  titleLine1Layout: "vertical",
  titleLine2: "",
  titleLine2Layout: "vertical",
  name: "",
  nameLayout: "vertical",
  mirroredName: true,
  qrCode: null,
  useGlobalStyle: true,
  overrides: {},
});

const DEFAULT_LAYOUT: LayoutConfig = {
  columns: 4,
  rows: 2,
  stubWidth: 60,
  stubHeight: 100,
  gap: 12,
  showQR: true,
  borderRadius: 4,
  photoRatio: 0.55,
  numberSize: 22,
  textSize: 10,
  qrGap: 6,
  qrSize: 8,
  lineHeight: 1.3,
  letterSpacing: 0.5,
  textOffsetX: 0,
  textOffsetY: 0,
};

const DEFAULT_COLORS: ColorConfig = {
  pageBg: "#0a0a0a",
  ticketBg: "#ffffff",
  textColor: "#1a1a1a",
  accentColor: "#d4a853",
};

const SYSTEM_FONTS = [
  "JetBrains Mono",
  "Noto Sans SC",
  "PingFang SC",
  "Microsoft YaHei",
  "SimSun",
  "serif",
  "sans-serif",
  "monospace",
];

const TEXT_LAYOUT_OPTIONS: { value: TextLayout; label: string; icon: string }[] = [
  { value: "vertical", label: "竖排", icon: "↕" },
  { value: "grid", label: "网格", icon: "⊞" },
  { value: "random", label: "随机", icon: "✦" },
];

const fileToDataURL = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

/* ------------------------------------------------------------------ */
/*  Custom Font Loader                                                 */
/* ------------------------------------------------------------------ */

function useCustomFonts(initial: FontConfig) {
  const [fonts, setFonts] = useState(initial);
  const addFont = useCallback(async (file: File) => {
    const name = file.name.replace(/\.[^.]+$/, "");
    const dataUrl = await fileToDataURL(file);
    setFonts((prev) => ({ ...prev, customFonts: [...prev.customFonts, { name, dataUrl }] }));
  }, []);
  useEffect(() => {
    fonts.customFonts.forEach((cf) => {
      const fontFace = new FontFace(cf.name, `url(${cf.dataUrl})`);
      fontFace.load().then((loaded) => document.fonts.add(loaded)).catch(() => {});
    });
  }, [fonts.customFonts]);
  return { fonts, setFonts, addFont };
}

/* ------------------------------------------------------------------ */
/*  Color Picker                                                       */
/* ------------------------------------------------------------------ */

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Label className="text-xs text-[#aaa] shrink-0">{label}</Label>
      <div className="flex items-center gap-2">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="w-7 h-7 rounded border border-[#333] bg-transparent cursor-pointer" />
        <Input value={value} onChange={(e) => onChange(e.target.value)} className="bg-[#1a1a1a] border-[#333] h-7 text-xs w-20 font-mono" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Deterministic pseudo-random                                         */
/* ------------------------------------------------------------------ */

function seededRandom(seed: number): () => number {
  let s = Math.abs(seed) || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/* ------------------------------------------------------------------ */
/*  TextBlock — renders a single text with a chosen layout             */
/* ------------------------------------------------------------------ */

function TextBlock({
  text,
  layout,
  color,
  fontFamily,
  fontSize,
  seed,
  mirror,
  lineHeight,
  letterSpacing,
  offsetX,
  offsetY,
}: {
  text: string;
  layout: TextLayout;
  color: string;
  fontFamily: string;
  fontSize: number;
  seed: number;
  mirror?: boolean;
  lineHeight: number;
  letterSpacing: number;
  offsetX: number;
  offsetY: number;
}) {
  if (!text) return null;

  const wrapperStyle: React.CSSProperties = {
    transform: `translate(${offsetX}px, ${offsetY}px)`,
  };

  if (layout === "vertical") {
    const lines = text.split("\n");
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "row-reverse",
          gap: `${fontSize * 0.8}px`,
          transform: mirror ? `scaleX(-1) translate(${-offsetX}px, ${offsetY}px)` : `translate(${offsetX}px, ${offsetY}px)`,
        }}
      >
        {lines.map((line, li) => (
          <span
            key={li}
            style={{
              color,
              fontFamily,
              fontSize,
              writingMode: "vertical-rl",
              textOrientation: "mixed",
              letterSpacing: `${letterSpacing}px`,
              lineHeight,
              display: "inline-block",
            }}
          >
            {line}
          </span>
        ))}
      </div>
    );
  }

  if (layout === "grid") {
    const lines = text.split("\n");
    const cellSize = Math.max(fontSize * lineHeight + letterSpacing, fontSize * 1.5);
    return (
      <div style={wrapperStyle}>
        <div className="flex flex-col" style={{ gap: `${fontSize * 0.6}px` }}>
          {lines.map((line, li) => {
            const chars = line.split("");
            return (
              <div
                key={li}
                className="grid"
                style={{
                  gridTemplateColumns: `repeat(auto-fill, ${cellSize}px)`,
                  gridAutoRows: `${cellSize}px`,
                  gap: `${Math.max(letterSpacing, 0)}px`,
                }}
              >
                {chars.map((ch, i) => (
                  <span key={i} className="flex items-center justify-center" style={{ color, fontFamily, fontSize, lineHeight }}>
                    {ch}
                  </span>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // random — 忽略换行，所有字符一起散落
  const chars = text.replace(/\n/g, "").split("");
  const rand = seededRandom(seed);
  const positions = chars.map(() => ({
    xPct: rand() * 80 + 2,
    yPct: rand() * 80 + 2,
    rot: (rand() - 0.5) * 40,
  }));
  return (
    <div className="relative" style={{ minHeight: fontSize * 3, ...wrapperStyle }}>
      {chars.map((ch, i) => (
        <span
          key={i}
          className="absolute"
          style={{
            left: `${positions[i].xPct}%`,
            top: `${positions[i].yPct}%`,
            color,
            fontFamily,
            fontSize,
            lineHeight,
            letterSpacing: `${letterSpacing}px`,
            transform: `rotate(${positions[i].rot}deg)`,
            transformOrigin: "center center",
          }}
        >
          {ch}
        </span>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  LayoutModePicker — small 3-button row                              */
/* ------------------------------------------------------------------ */

function LayoutModePicker({ value, onChange }: { value: TextLayout; onChange: (v: TextLayout) => void }) {
  return (
    <div className="flex gap-0.5 bg-[#1a1a1a] rounded p-0.5">
      {TEXT_LAYOUT_OPTIONS.map((opt) => (
        <button
          key={opt.value}
          className={`text-[10px] px-2 py-1 rounded transition-colors ${
            value === opt.value ? "bg-[#d4a853] text-black font-medium" : "text-[#888] hover:text-white"
          }`}
          onClick={() => onChange(opt.value)}
          title={opt.label}
        >
          {opt.icon} {opt.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  TicketStub Component                                               */
/* ------------------------------------------------------------------ */

function TicketStub({
  ticket,
  layout,
  colors,
  fonts,
  isSelected,
  onClick,
}: {
  ticket: TicketData;
  layout: LayoutConfig;
  colors: ColorConfig;
  fonts: FontConfig;
  isSelected: boolean;
  onClick: () => void;
}) {
  // Resolve overrides vs global
  const effectiveNumberFont = ticket.useGlobalStyle ? fonts.numberFont : (ticket.overrides.numberFont ?? fonts.numberFont);
  const effectiveTextFont = ticket.useGlobalStyle ? fonts.textFont : (ticket.overrides.textFont ?? fonts.textFont);
  const numberFontSize = ticket.useGlobalStyle ? layout.numberSize : (ticket.overrides.numberSize ?? layout.numberSize);
  const textFontSize = ticket.useGlobalStyle ? layout.textSize : (ticket.overrides.textSize ?? layout.textSize);
  const effectiveLineHeight = ticket.useGlobalStyle ? layout.lineHeight : (ticket.overrides.lineHeight ?? layout.lineHeight);
  const effectiveLetterSpacing = ticket.useGlobalStyle ? layout.letterSpacing : (ticket.overrides.letterSpacing ?? layout.letterSpacing);
  const effectiveOffsetX = ticket.useGlobalStyle ? layout.textOffsetX : (ticket.overrides.textOffsetX ?? layout.textOffsetX);
  const effectiveOffsetY = ticket.useGlobalStyle ? layout.textOffsetY : (ticket.overrides.textOffsetY ?? layout.textOffsetY);
  const effectiveTicketBg = ticket.useGlobalStyle ? colors.ticketBg : (ticket.overrides.ticketBg ?? colors.ticketBg);
  const effectiveTextColor = ticket.useGlobalStyle ? colors.textColor : (ticket.overrides.textColor ?? colors.textColor);

  const photoPct = layout.photoRatio * 100;

  return (
    <div
      onClick={onClick}
      className="relative cursor-pointer"
      style={{
        width: "100%",
        aspectRatio: `${layout.stubWidth} / ${layout.stubHeight}`,
        borderRadius: `${layout.borderRadius}px`,
      }}
    >
      {/* Selection ring */}
      {isSelected && (
        <div
          className="absolute -inset-[3px] rounded-lg border-2 z-10 pointer-events-none"
          style={{ borderColor: colors.accentColor, borderRadius: `${layout.borderRadius + 4}px` }}
        />
      )}

      {/* Ticket body — CSS Grid for precise section sizing */}
      <div
        className="w-full h-full overflow-hidden relative"
        style={{
          background: effectiveTicketBg,
          borderRadius: `${layout.borderRadius}px`,
          display: "grid",
          gridTemplateRows: `1fr ${photoPct}% auto`,
        }}
      >
        {/* ===== Row 1: text area ===== */}
        <div className="flex gap-[4%] p-[6%] overflow-hidden min-h-0">
          {/* Left column: number + name */}
          <div className="flex flex-col justify-between shrink-0" style={{ width: "18%" }}>
            {/* Number */}
            <span
              className="leading-none"
              style={{
                color: effectiveTextColor,
                fontFamily: effectiveNumberFont,
                fontSize: numberFontSize,
                fontWeight: 600,
              }}
            >
              {ticket.number}
            </span>

            {/* Name */}
            <div className="mt-auto">
              <TextBlock
                text={ticket.name}
                layout={ticket.nameLayout}
                color={effectiveTextColor}
                fontFamily={effectiveTextFont}
                fontSize={textFontSize}
                seed={ticket.id.charCodeAt(0) * 17 + 3}
                mirror={ticket.mirroredName && ticket.nameLayout === "vertical"}
                lineHeight={effectiveLineHeight ?? 1.3}
                letterSpacing={effectiveLetterSpacing ?? 0.5}
                offsetX={effectiveOffsetX ?? 0}
                offsetY={effectiveOffsetY ?? 0}
              />
            </div>
          </div>

          {/* Right column: title lines */}
          <div className="flex-1 flex flex-col gap-[6%] overflow-hidden min-w-0">
            <TextBlock
              text={ticket.titleLine1}
              layout={ticket.titleLine1Layout}
              color={effectiveTextColor}
              fontFamily={effectiveTextFont}
              fontSize={textFontSize}
              seed={ticket.id.charCodeAt(0) * 31 + ticket.id.charCodeAt(1)}
              lineHeight={effectiveLineHeight ?? 1.3}
              letterSpacing={effectiveLetterSpacing ?? 0.5}
              offsetX={effectiveOffsetX ?? 0}
              offsetY={effectiveOffsetY ?? 0}
            />
            <TextBlock
              text={ticket.titleLine2}
              layout={ticket.titleLine2Layout}
              color={effectiveTextColor}
              fontFamily={effectiveTextFont}
              fontSize={textFontSize}
              seed={ticket.id.charCodeAt(0) * 53 + 7}
              lineHeight={effectiveLineHeight ?? 1.3}
              letterSpacing={effectiveLetterSpacing ?? 0.5}
              offsetX={effectiveOffsetX ?? 0}
              offsetY={effectiveOffsetY ?? 0}
            />
          </div>
        </div>

        {/* ===== Row 2: photo area — fixed % of ticket height ===== */}
        <div
          className="mx-[6%] overflow-hidden"
          style={{
            background: effectiveTicketBg === "#ffffff" ? "#f5f5f5" : "rgba(255,255,255,0.06)",
          }}
        >
          {ticket.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={ticket.photo} alt="" className="w-full h-full object-cover" draggable={false} />
          ) : (
            <div className="w-full h-full flex items-center justify-center opacity-20">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <path d="m21 15-5-5L5 21" />
              </svg>
            </div>
          )}
        </div>

        {/* ===== Row 3: QR row — below photo with fixed gap ===== */}
        {layout.showQR && (
          <div
            className="flex items-center justify-end px-[6%]"
            style={{
              paddingTop: layout.qrGap || 6,
              paddingBottom: Math.max(layout.qrGap || 6, 6),
              minHeight: "32px",
            }}
          >
            {ticket.qrCode ? (
              <div
                className="flex items-center justify-center"
                style={{
                  width: `${layout.qrSize ?? 8}%`,
                  aspectRatio: "1 / 1",
                  padding: "2px",
                  background: effectiveTicketBg === "#ffffff" ? "#f0f0f0" : "rgba(255,255,255,0.08)",
                  borderRadius: "2px",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={ticket.qrCode}
                  alt="QR"
                  className="w-full h-full object-contain"
                  draggable={false}
                />
              </div>
            ) : (
              <div
                className="border border-dashed flex items-center justify-center opacity-20"
                style={{
                  width: `${layout.qrSize ?? 8}%`,
                  aspectRatio: "1 / 1",
                  borderColor: effectiveTextColor,
                  borderRadius: "2px",
                }}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="7" height="7" />
                  <rect x="14" y="3" width="7" height="7" />
                  <rect x="3" y="14" width="7" height="7" />
                  <rect x="14" y="14" width="3" height="3" />
                </svg>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Page                                                          */
/* ------------------------------------------------------------------ */

export default function TicketPage() {
  const [layout, setLayout] = useState<LayoutConfig>(DEFAULT_LAYOUT);
  const [colors, setColors] = useState<ColorConfig>(DEFAULT_COLORS);
  const { fonts, setFonts, addFont } = useCustomFonts({
    numberFont: "JetBrains Mono",
    textFont: "Noto Sans SC",
    customFonts: [],
  });
  const [tickets, setTickets] = useState<TicketData[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("single");
  const [zoom, setZoom] = useState(100);
  const [exporting, setExporting] = useState(false);

  const previewRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const qrInputRef = useRef<HTMLInputElement>(null);
  const batchPhotoRef = useRef<HTMLInputElement>(null);
  const fontInputRef = useRef<HTMLInputElement>(null);

  const totalSlots = layout.columns * layout.rows;

  useEffect(() => {
    setTickets((prev) => {
      if (prev.length === totalSlots) return prev;
      if (prev.length < totalSlots) {
        const arr = [...prev];
        for (let i = prev.length; i < totalSlots; i++) arr.push(createEmptyTicket(i));
        return arr;
      }
      return prev.slice(0, totalSlots);
    });
  }, [totalSlots]);

  const selectedTicket = tickets.find((t) => t.id === selectedId) ?? null;

  const updateTicket = useCallback((id: string, updates: Partial<TicketData>) => {
    setTickets((prev) => prev.map((t) => (t.id === id ? { ...t, ...updates } : t)));
  }, []);

  const updateOverride = useCallback(
    (id: string, key: keyof TicketOverrides, value: number | string | undefined) => {
      setTickets((prev) =>
        prev.map((t) =>
          t.id === id
            ? { ...t, overrides: { ...t.overrides, [key]: value === undefined ? undefined : value } }
            : t
        )
      );
    },
    []
  );

  const handlePhotoUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !selectedId) return;
      const dataUrl = await fileToDataURL(file);
      updateTicket(selectedId, { photo: dataUrl });
      e.target.value = "";
    },
    [selectedId, updateTicket]
  );

  const handleQRUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !selectedId) return;
      const dataUrl = await fileToDataURL(file);
      updateTicket(selectedId, { qrCode: dataUrl });
      e.target.value = "";
    },
    [selectedId, updateTicket]
  );

  const handleBatchPhotos = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (!files || files.length === 0) return;
      const arr = [...tickets];
      const list = Array.from(files);
      for (let i = 0; i < Math.min(list.length, arr.length); i++) {
        const dataUrl = await fileToDataURL(list[i]);
        if (arr[i]) arr[i] = { ...arr[i], photo: dataUrl };
      }
      setTickets(arr);
      e.target.value = "";
    },
    [tickets]
  );

  const applyGlobalText = useCallback((field: "titleLine1" | "titleLine2" | "name", value: string) => {
    setTickets((prev) => prev.map((t) => ({ ...t, [field]: value })));
  }, []);

  const handleExport = useCallback(async () => {
    if (!previewRef.current) return;
    setExporting(true);
    try {
      const html2canvas = (await import("html2canvas-pro")).default;
      const el = previewRef.current;
      const originalTransform = el.style.transform;
      el.style.transform = "none";
      const canvas = await html2canvas(el, {
        backgroundColor: colors.pageBg,
        scale: 2,
        useCORS: true,
        allowTaint: true,
      });
      el.style.transform = originalTransform;
      const link = document.createElement("a");
      link.download = `ticket-stubs-${Date.now()}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch (err) {
      console.error("Export failed:", err);
    } finally {
      setExporting(false);
    }
  }, [colors.pageBg]);

  const handleExportAll = useCallback(async () => {
    if (!previewRef.current) return;
    setExporting(true);
    const previousViewMode = viewMode;
    setViewMode("batch");
    await new Promise((resolve) => setTimeout(resolve, 400));
    try {
      const html2canvas = (await import("html2canvas-pro")).default;
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();
      const el = previewRef.current;
      const originalTransform = el.style.transform;
      el.style.transform = "none";
      const stubElements = el.querySelectorAll("[data-ticket-id]");
      for (let i = 0; i < stubElements.length; i++) {
        const stubEl = stubElements[i] as HTMLElement;
        const canvas = await html2canvas(stubEl, {
          backgroundColor: null,
          scale: 2,
          useCORS: true,
          allowTaint: true,
        });
        const dataUrl = canvas.toDataURL("image/png");
        const base64 = dataUrl.split(",")[1];
        zip.file(`ticket-${String(i + 1).padStart(2, "0")}.png`, base64, { base64: true });
      }
      el.style.transform = originalTransform;
      const content = await zip.generateAsync({ type: "blob" });
      const link = document.createElement("a");
      link.download = `tickets-${Date.now()}.zip`;
      link.href = URL.createObjectURL(content);
      link.click();
    } catch (err) {
      console.error("Export all failed:", err);
    } finally {
      setViewMode(previousViewMode);
      setExporting(false);
    }
  }, [colors.pageBg, viewMode]);

  const resetAll = useCallback(() => {
    const arr: TicketData[] = [];
    for (let i = 0; i < totalSlots; i++) arr.push(createEmptyTicket(i));
    setTickets(arr);
    setSelectedId(null);
  }, [totalSlots]);

  const allFontOptions = [...SYSTEM_FONTS, ...fonts.customFonts.map((f) => f.name)];

  const displayedTickets =
    viewMode === "single" && selectedTicket
      ? [selectedTicket]
      : viewMode === "single"
        ? tickets.slice(0, 1)
        : tickets;

  const gridColumns = viewMode === "single" ? 1 : layout.columns;

  return (
    <div className="h-screen flex bg-[#0a0a0a] text-[#e0e0e0] overflow-hidden">
      {/* Hidden file inputs */}
      <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
      <input ref={qrInputRef} type="file" accept="image/*" className="hidden" onChange={handleQRUpload} />
      <input ref={batchPhotoRef} type="file" accept="image/*" multiple className="hidden" onChange={handleBatchPhotos} />
      <input ref={fontInputRef} type="file" accept=".ttf,.otf,.woff,.woff2" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) addFont(f); e.target.value = ""; }} />

      {/* ======================== Left Panel ======================== */}
      <div className="w-[340px] shrink-0 bg-[#111] border-r border-[#2a2a2a] flex flex-col">
        <div className="px-4 py-3 border-b border-[#2a2a2a]">
          <h1 className="text-base font-semibold tracking-wide text-white">票根排版工具</h1>
          <p className="text-xs text-[#888] mt-0.5">上传照片与文字，生成票根排版</p>
        </div>

        <ScrollArea className="flex-1 min-h-0">
          <div className="p-4 space-y-4">
            <Tabs defaultValue="layout" className="w-full">
              <TabsList className="w-full bg-[#1a1a1a] h-8">
                <TabsTrigger value="layout" className="flex-1 text-xs">排版</TabsTrigger>
                <TabsTrigger value="ticket" className="flex-1 text-xs">票根</TabsTrigger>
                <TabsTrigger value="batch" className="flex-1 text-xs">批量</TabsTrigger>
              </TabsList>

              {/* ============ Layout Tab ============ */}
              <TabsContent value="layout" className="space-y-3 mt-3">
                {/* View mode */}
                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">查看模式</Label>
                  <div className="flex gap-1 bg-[#1a1a1a] rounded-md p-0.5">
                    <button className={`flex-1 text-xs py-1.5 rounded transition-colors ${viewMode === "single" ? "bg-[#d4a853] text-black font-medium" : "text-[#aaa] hover:text-white"}`} onClick={() => setViewMode("single")}>单张</button>
                    <button className={`flex-1 text-xs py-1.5 rounded transition-colors ${viewMode === "batch" ? "bg-[#d4a853] text-black font-medium" : "text-[#aaa] hover:text-white"}`} onClick={() => setViewMode("batch")}>批量</button>
                  </div>
                </div>

                {viewMode === "batch" && (
                  <>
                    <div className="space-y-2">
                      <Label className="text-xs text-[#aaa]">列数</Label>
                      <Select value={String(layout.columns)} onValueChange={(v) => setLayout((l) => ({ ...l, columns: Number(v) }))}>
                        <SelectTrigger className="bg-[#1a1a1a] border-[#333] h-8 text-sm"><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-[#1a1a1a] border-[#333]">
                          {[2, 3, 4, 5, 6].map((n) => (<SelectItem key={n} value={String(n)}>{n} 列</SelectItem>))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs text-[#aaa]">行数</Label>
                      <Select value={String(layout.rows)} onValueChange={(v) => setLayout((l) => ({ ...l, rows: Number(v) }))}>
                        <SelectTrigger className="bg-[#1a1a1a] border-[#333] h-8 text-sm"><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-[#1a1a1a] border-[#333]">
                          {[1, 2, 3, 4, 5].map((n) => (<SelectItem key={n} value={String(n)}>{n} 行</SelectItem>))}
                        </SelectContent>
                      </Select>
                    </div>
                  </>
                )}

                <Separator className="bg-[#2a2a2a]" />

                {/* Dimensions */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-[#aaa]">宽度 {layout.stubWidth}mm</Label>
                    <Slider value={[layout.stubWidth]} onValueChange={([v]) => setLayout((l) => ({ ...l, stubWidth: v }))} min={30} max={120} step={5} className="py-1" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-[#aaa]">高度 {layout.stubHeight}mm</Label>
                    <Slider value={[layout.stubHeight]} onValueChange={([v]) => setLayout((l) => ({ ...l, stubHeight: v }))} min={50} max={180} step={5} className="py-1" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-[#aaa]">间距 {layout.gap}px</Label>
                    <Slider value={[layout.gap]} onValueChange={([v]) => setLayout((l) => ({ ...l, gap: v }))} min={4} max={40} step={2} className="py-1" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-[#aaa]">圆角 {layout.borderRadius}px</Label>
                    <Slider value={[layout.borderRadius]} onValueChange={([v]) => setLayout((l) => ({ ...l, borderRadius: v }))} min={0} max={16} step={1} className="py-1" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-[#aaa]">照片占比 {Math.round(layout.photoRatio * 100)}%</Label>
                    <Slider value={[layout.photoRatio * 100]} onValueChange={([v]) => setLayout((l) => ({ ...l, photoRatio: v / 100 }))} min={30} max={80} step={5} className="py-1" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-[#aaa]">QR间距 {layout.qrGap}px</Label>
                    <Slider value={[layout.qrGap]} onValueChange={([v]) => setLayout((l) => ({ ...l, qrGap: v }))} min={2} max={16} step={1} className="py-1" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-[#aaa]">二维码大小 {layout.qrSize ?? 8}%</Label>
                    <Slider value={[layout.qrSize ?? 8]} onValueChange={([v]) => setLayout((l) => ({ ...l, qrSize: v }))} min={4} max={20} step={1} className="py-1" />
                  </div>
                  <div className="flex items-center justify-between px-1">
                    <Label className="text-xs text-[#aaa]">显示二维码</Label>
                    <Switch checked={layout.showQR} onCheckedChange={(v) => setLayout((l) => ({ ...l, showQR: v }))} />
                  </div>
                </div>
              </TabsContent>

              {/* ============ Ticket Edit Tab ============ */}
              <TabsContent value="ticket" className="space-y-3 mt-3">
                {selectedTicket ? (
                  <>
                    <p className="text-xs font-medium" style={{ color: colors.accentColor }}>
                      编辑票根 #{selectedTicket.number}
                    </p>

                    {/* Number */}
                    <div className="space-y-2">
                      <Label className="text-xs text-[#aaa]">编号</Label>
                      <Input value={selectedTicket.number} onChange={(e) => updateTicket(selectedTicket.id, { number: e.target.value })} className="bg-[#1a1a1a] border-[#333] h-8 text-sm" />
                    </div>

                    <Separator className="bg-[#2a2a2a]" />

                    {/* Title Line 1 */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs text-[#aaa]">文字第一行</Label>
                        <LayoutModePicker
                          value={selectedTicket.titleLine1Layout}
                          onChange={(v) => updateTicket(selectedTicket.id, { titleLine1Layout: v })}
                        />
                      </div>
                      <textarea
                        value={selectedTicket.titleLine1}
                        onChange={(e) => updateTicket(selectedTicket.id, { titleLine1: e.target.value })}
                        placeholder="如：摄影展览"
                        rows={3}
                        className="w-full bg-[#1a1a1a] border border-[#333] rounded-md px-3 py-1.5 text-sm text-white placeholder:text-[#666] focus:outline-none focus:ring-1 focus:ring-[#d4a853] resize-none"
                      />
                    </div>

                    {/* Title Line 2 */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs text-[#aaa]">文字第二行</Label>
                        <LayoutModePicker
                          value={selectedTicket.titleLine2Layout}
                          onChange={(v) => updateTicket(selectedTicket.id, { titleLine2Layout: v })}
                        />
                      </div>
                      <textarea
                        value={selectedTicket.titleLine2}
                        onChange={(e) => updateTicket(selectedTicket.id, { titleLine2: e.target.value })}
                        placeholder="如：2025 春季"
                        rows={3}
                        className="w-full bg-[#1a1a1a] border border-[#333] rounded-md px-3 py-1.5 text-sm text-white placeholder:text-[#666] focus:outline-none focus:ring-1 focus:ring-[#d4a853] resize-none"
                      />
                    </div>

                    {/* Name */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs text-[#aaa]">署名</Label>
                        <LayoutModePicker
                          value={selectedTicket.nameLayout}
                          onChange={(v) => updateTicket(selectedTicket.id, { nameLayout: v })}
                        />
                      </div>
                      <textarea
                        value={selectedTicket.name}
                        onChange={(e) => updateTicket(selectedTicket.id, { name: e.target.value })}
                        placeholder="如：张三"
                        rows={3}
                        className="w-full bg-[#1a1a1a] border border-[#333] rounded-md px-3 py-1.5 text-sm text-white placeholder:text-[#666] focus:outline-none focus:ring-1 focus:ring-[#d4a853] resize-none"
                      />
                    </div>

                    {/* Mirror toggle — only for vertical name */}
                    {selectedTicket.nameLayout === "vertical" && (
                      <div className="flex items-center justify-between">
                        <Label className="text-xs text-[#aaa]">署名镜像翻转</Label>
                        <Switch
                          checked={selectedTicket.mirroredName}
                          onCheckedChange={(v) => updateTicket(selectedTicket.id, { mirroredName: v })}
                        />
                      </div>
                    )}

                    <Separator className="bg-[#2a2a2a]" />

                    {/* Photo */}
                    <div className="space-y-2">
                      <Label className="text-xs text-[#aaa]">照片</Label>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" className="flex-1 border-[#333] text-xs h-7 bg-[#1a1a1a] hover:bg-[#252525]" onClick={() => fileInputRef.current?.click()}>上传照片</Button>
                        {selectedTicket.photo && (
                          <Button variant="outline" size="sm" className="border-[#333] text-xs h-7 text-red-400 hover:bg-[#252525]" onClick={() => updateTicket(selectedTicket.id, { photo: null })}>移除</Button>
                        )}
                      </div>
                      {selectedTicket.photo && (
                        <div className="mt-1 rounded overflow-hidden border border-[#333]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={selectedTicket.photo} alt="preview" className="w-full h-24 object-cover" />
                        </div>
                      )}
                    </div>

                    <Separator className="bg-[#2a2a2a]" />

                    {/* QR Code */}
                    {layout.showQR && (
                      <div className="space-y-2">
                        <Label className="text-xs text-[#aaa]">歌曲二维码</Label>
                        <div className="flex gap-2">
                          <Button variant="outline" size="sm" className="flex-1 border-[#333] text-xs h-7 bg-[#1a1a1a] hover:bg-[#252525]" onClick={() => qrInputRef.current?.click()}>上传二维码</Button>
                          {selectedTicket.qrCode && (
                            <Button variant="outline" size="sm" className="border-[#333] text-xs h-7 text-red-400 hover:bg-[#252525]" onClick={() => updateTicket(selectedTicket.id, { qrCode: null })}>移除</Button>
                          )}
                        </div>
                        {selectedTicket.qrCode && (
                          <div className="mt-1 flex justify-center">
                            <div className="w-16 h-16 rounded border border-[#333] overflow-hidden">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={selectedTicket.qrCode} alt="QR" className="w-full h-full object-contain" />
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    <Separator className="bg-[#2a2a2a]" />

                    {/* Per-ticket style toggle */}
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-[#888] font-medium">此票根样式</p>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-[#aaa]">使用全局</span>
                        <Switch
                          checked={selectedTicket.useGlobalStyle}
                          onCheckedChange={(v) => updateTicket(selectedTicket.id, { useGlobalStyle: v })}
                        />
                      </div>
                    </div>

                    {/* Typography */}
                    <p className="text-xs text-[#888] font-medium">文字排版</p>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs text-[#aaa]">编号大小 {(selectedTicket.useGlobalStyle ? layout.numberSize : (selectedTicket.overrides.numberSize ?? layout.numberSize))}px</Label>
                        <Slider value={[selectedTicket.useGlobalStyle ? layout.numberSize : (selectedTicket.overrides.numberSize ?? layout.numberSize)]} onValueChange={([v]) => selectedTicket.useGlobalStyle ? setLayout((l) => ({ ...l, numberSize: v })) : updateOverride(selectedTicket.id, 'numberSize', v)} min={8} max={80} step={1} className="py-1" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-[#aaa]">文字大小 {(selectedTicket.useGlobalStyle ? layout.textSize : (selectedTicket.overrides.textSize ?? layout.textSize))}px</Label>
                        <Slider value={[selectedTicket.useGlobalStyle ? layout.textSize : (selectedTicket.overrides.textSize ?? layout.textSize)]} onValueChange={([v]) => selectedTicket.useGlobalStyle ? setLayout((l) => ({ ...l, textSize: v })) : updateOverride(selectedTicket.id, 'textSize', v)} min={6} max={48} step={1} className="py-1" />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs text-[#aaa]">行距 {(selectedTicket.useGlobalStyle ? (layout.lineHeight ?? 1.3) : (selectedTicket.overrides.lineHeight ?? layout.lineHeight ?? 1.3)).toFixed(1)}</Label>
                        <Slider value={[selectedTicket.useGlobalStyle ? (layout.lineHeight ?? 1.3) : (selectedTicket.overrides.lineHeight ?? layout.lineHeight ?? 1.3)]} onValueChange={([v]) => selectedTicket.useGlobalStyle ? setLayout((l) => ({ ...l, lineHeight: v })) : updateOverride(selectedTicket.id, 'lineHeight', v)} min={1.0} max={3.0} step={0.1} className="py-1" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-[#aaa]">字间距 {(selectedTicket.useGlobalStyle ? (layout.letterSpacing ?? 0.5) : (selectedTicket.overrides.letterSpacing ?? layout.letterSpacing ?? 0.5))}px</Label>
                        <Slider value={[selectedTicket.useGlobalStyle ? (layout.letterSpacing ?? 0.5) : (selectedTicket.overrides.letterSpacing ?? layout.letterSpacing ?? 0.5)]} onValueChange={([v]) => selectedTicket.useGlobalStyle ? setLayout((l) => ({ ...l, letterSpacing: v })) : updateOverride(selectedTicket.id, 'letterSpacing', v)} min={-2} max={10} step={0.5} className="py-1" />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs text-[#aaa]">水平偏移 {(selectedTicket.useGlobalStyle ? (layout.textOffsetX ?? 0) : (selectedTicket.overrides.textOffsetX ?? layout.textOffsetX ?? 0))}px</Label>
                        <Slider value={[selectedTicket.useGlobalStyle ? (layout.textOffsetX ?? 0) : (selectedTicket.overrides.textOffsetX ?? layout.textOffsetX ?? 0)]} onValueChange={([v]) => selectedTicket.useGlobalStyle ? setLayout((l) => ({ ...l, textOffsetX: v })) : updateOverride(selectedTicket.id, 'textOffsetX', v)} min={-20} max={20} step={1} className="py-1" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-[#aaa]">垂直偏移 {(selectedTicket.useGlobalStyle ? (layout.textOffsetY ?? 0) : (selectedTicket.overrides.textOffsetY ?? layout.textOffsetY ?? 0))}px</Label>
                        <Slider value={[selectedTicket.useGlobalStyle ? (layout.textOffsetY ?? 0) : (selectedTicket.overrides.textOffsetY ?? layout.textOffsetY ?? 0)]} onValueChange={([v]) => selectedTicket.useGlobalStyle ? setLayout((l) => ({ ...l, textOffsetY: v })) : updateOverride(selectedTicket.id, 'textOffsetY', v)} min={-20} max={20} step={1} className="py-1" />
                      </div>
                    </div>

                    <Separator className="bg-[#2a2a2a]" />

                    {/* Style */}
                    <p className="text-xs text-[#888] font-medium">样式</p>
                    <div className="grid grid-cols-2 gap-2">
                      <ColorField label="画布背景" value={colors.pageBg} onChange={(v) => setColors((c) => ({ ...c, pageBg: v }))} />
                      <ColorField label="票根底色" value={selectedTicket.useGlobalStyle ? colors.ticketBg : (selectedTicket.overrides.ticketBg ?? colors.ticketBg)} onChange={(v) => selectedTicket.useGlobalStyle ? setColors((c) => ({ ...c, ticketBg: v })) : updateOverride(selectedTicket.id, 'ticketBg', v)} />
                      <ColorField label="文字颜色" value={selectedTicket.useGlobalStyle ? colors.textColor : (selectedTicket.overrides.textColor ?? colors.textColor)} onChange={(v) => selectedTicket.useGlobalStyle ? setColors((c) => ({ ...c, textColor: v })) : updateOverride(selectedTicket.id, 'textColor', v)} />
                      <ColorField label="强调色" value={colors.accentColor} onChange={(v) => setColors((c) => ({ ...c, accentColor: v }))} />
                    </div>

                    <Separator className="bg-[#2a2a2a]" />

                    <p className="text-xs text-[#888] font-medium">字体</p>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-xs text-[#aaa]">编号字体</Label>
                        <Select value={selectedTicket.useGlobalStyle ? fonts.numberFont : (selectedTicket.overrides.numberFont ?? fonts.numberFont)} onValueChange={(v) => selectedTicket.useGlobalStyle ? setFonts((f) => ({ ...f, numberFont: v })) : updateOverride(selectedTicket.id, 'numberFont', v)}>
                          <SelectTrigger className="bg-[#1a1a1a] border-[#333] h-7 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent className="bg-[#1a1a1a] border-[#333]">
                            {allFontOptions.map((f) => (<SelectItem key={f} value={f} className="text-xs">{f}</SelectItem>))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-[#aaa]">文字字体</Label>
                        <Select value={selectedTicket.useGlobalStyle ? fonts.textFont : (selectedTicket.overrides.textFont ?? fonts.textFont)} onValueChange={(v) => selectedTicket.useGlobalStyle ? setFonts((f) => ({ ...f, textFont: v })) : updateOverride(selectedTicket.id, 'textFont', v)}>
                          <SelectTrigger className="bg-[#1a1a1a] border-[#333] h-7 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent className="bg-[#1a1a1a] border-[#333]">
                            {allFontOptions.map((f) => (<SelectItem key={f} value={f} className="text-xs">{f}</SelectItem>))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs text-[#aaa]">上传自定义字体</Label>
                      <p className="text-[10px] text-[#666]">.ttf / .otf / .woff / .woff2</p>
                      <Button variant="outline" size="sm" className="w-full border-[#333] text-xs h-7 bg-[#1a1a1a] hover:bg-[#252525]" onClick={() => fontInputRef.current?.click()}>
                        选择字体文件
                      </Button>
                    </div>
                    {fonts.customFonts.length > 0 && (
                      <div className="space-y-1">
                        <Label className="text-xs text-[#aaa]">已上传字体</Label>
                        {fonts.customFonts.map((cf, idx) => (
                          <div key={idx} className="flex items-center justify-between bg-[#1a1a1a] rounded px-2 py-1">
                            <span className="text-xs text-[#ccc]">{cf.name}</span>
                            <button className="text-[10px] text-red-400 hover:text-red-300" onClick={() => setFonts((f) => ({ ...f, customFonts: f.customFonts.filter((_, i) => i !== idx) }))}>移除</button>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center py-12 text-[#666]">
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" className="mb-3 opacity-30">
                      <path d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5" />
                    </svg>
                    <p className="text-xs text-center leading-relaxed">点击右侧预览区的票根<br/>即可编辑内容</p>
                  </div>
                )}
              </TabsContent>

              {/* ============ Batch Tab ============ */}
              <TabsContent value="batch" className="space-y-3 mt-3">
                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">批量上传照片</Label>
                  <p className="text-[10px] text-[#666]">按顺序为每张票根分配照片</p>
                  <Button variant="outline" size="sm" className="w-full border-[#333] text-xs h-8 bg-[#1a1a1a] hover:bg-[#252525]" onClick={() => batchPhotoRef.current?.click()}>选择多张照片</Button>
                </div>
                <Separator className="bg-[#2a2a2a]" />
                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">统一二维码</Label>
                  <Button variant="outline" size="sm" className="w-full border-[#333] text-xs h-8 bg-[#1a1a1a] hover:bg-[#252525]" onClick={() => {
                    const input = document.createElement("input");
                    input.type = "file";
                    input.accept = "image/*";
                    input.onchange = async (e) => {
                      const file = (e.target as HTMLInputElement).files?.[0];
                      if (!file) return;
                      const dataUrl = await fileToDataURL(file);
                      setTickets((prev) => prev.map((t) => ({ ...t, qrCode: dataUrl })));
                    };
                    input.click();
                  }}>选择二维码图片</Button>
                </div>
                <Separator className="bg-[#2a2a2a]" />
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-[#aaa]">二维码大小 {layout.qrSize ?? 8}%</Label>
                    <Slider value={[layout.qrSize ?? 8]} onValueChange={([v]) => setLayout((l) => ({ ...l, qrSize: v }))} min={4} max={20} step={1} className="py-1" />
                  </div>
                  <div className="flex items-center justify-between px-1">
                    <Label className="text-xs text-[#aaa]">显示二维码</Label>
                    <Switch checked={layout.showQR} onCheckedChange={(v) => setLayout((l) => ({ ...l, showQR: v }))} />
                  </div>
                </div>
                <Separator className="bg-[#2a2a2a]" />
                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">全局文字</Label>
                  <textarea placeholder="文字第一行" rows={3} className="w-full bg-[#1a1a1a] border border-[#333] rounded-md px-3 py-1.5 text-sm text-white placeholder:text-[#666] focus:outline-none focus:ring-1 focus:ring-[#d4a853] resize-none" onChange={(e) => applyGlobalText("titleLine1", e.target.value)} />
                  <textarea placeholder="文字第二行" rows={3} className="w-full bg-[#1a1a1a] border border-[#333] rounded-md px-3 py-1.5 text-sm text-white placeholder:text-[#666] focus:outline-none focus:ring-1 focus:ring-[#d4a853] resize-none" onChange={(e) => applyGlobalText("titleLine2", e.target.value)} />
                  <textarea placeholder="署名" rows={3} className="w-full bg-[#1a1a1a] border border-[#333] rounded-md px-3 py-1.5 text-sm text-white placeholder:text-[#666] focus:outline-none focus:ring-1 focus:ring-[#d4a853] resize-none" onChange={(e) => applyGlobalText("name", e.target.value)} />
                </div>
                <Separator className="bg-[#2a2a2a]" />
                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">自动编号</Label>
                  <Button variant="outline" size="sm" className="w-full border-[#333] text-xs h-8 bg-[#1a1a1a] hover:bg-[#252525]" onClick={() => setTickets((prev) => prev.map((t, i) => ({ ...t, number: String(i + 1).padStart(2, "0") })))}>编号 01, 02, 03...</Button>
                </div>

                <Separator className="bg-[#2a2a2a]" />

                {/* Typography */}
                <p className="text-xs text-[#888] font-medium">文字排版</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-[#aaa]">编号大小 {layout.numberSize}px</Label>
                    <Slider value={[layout.numberSize]} onValueChange={([v]) => setLayout((l) => ({ ...l, numberSize: v }))} min={8} max={80} step={1} className="py-1" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-[#aaa]">文字大小 {layout.textSize}px</Label>
                    <Slider value={[layout.textSize]} onValueChange={([v]) => setLayout((l) => ({ ...l, textSize: v }))} min={6} max={48} step={1} className="py-1" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-[#aaa]">行距 {(layout.lineHeight ?? 1.3).toFixed(1)}</Label>
                    <Slider value={[layout.lineHeight ?? 1.3]} onValueChange={([v]) => setLayout((l) => ({ ...l, lineHeight: v }))} min={1.0} max={3.0} step={0.1} className="py-1" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-[#aaa]">字间距 {layout.letterSpacing ?? 0.5}px</Label>
                    <Slider value={[layout.letterSpacing ?? 0.5]} onValueChange={([v]) => setLayout((l) => ({ ...l, letterSpacing: v }))} min={-2} max={10} step={0.5} className="py-1" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-[#aaa]">水平偏移 {layout.textOffsetX ?? 0}px</Label>
                    <Slider value={[layout.textOffsetX ?? 0]} onValueChange={([v]) => setLayout((l) => ({ ...l, textOffsetX: v }))} min={-20} max={20} step={1} className="py-1" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-[#aaa]">垂直偏移 {layout.textOffsetY ?? 0}px</Label>
                    <Slider value={[layout.textOffsetY ?? 0]} onValueChange={([v]) => setLayout((l) => ({ ...l, textOffsetY: v }))} min={-20} max={20} step={1} className="py-1" />
                  </div>
                </div>

                <Separator className="bg-[#2a2a2a]" />

                {/* Style */}
                <p className="text-xs text-[#888] font-medium">样式</p>
                <div className="grid grid-cols-2 gap-2">
                  <ColorField label="画布背景" value={colors.pageBg} onChange={(v) => setColors((c) => ({ ...c, pageBg: v }))} />
                  <ColorField label="票根底色" value={colors.ticketBg} onChange={(v) => setColors((c) => ({ ...c, ticketBg: v }))} />
                  <ColorField label="文字颜色" value={colors.textColor} onChange={(v) => setColors((c) => ({ ...c, textColor: v }))} />
                  <ColorField label="强调色" value={colors.accentColor} onChange={(v) => setColors((c) => ({ ...c, accentColor: v }))} />
                </div>

                <Separator className="bg-[#2a2a2a]" />

                <p className="text-xs text-[#888] font-medium">字体</p>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs text-[#aaa]">编号字体</Label>
                    <Select value={fonts.numberFont} onValueChange={(v) => setFonts((f) => ({ ...f, numberFont: v }))}>
                      <SelectTrigger className="bg-[#1a1a1a] border-[#333] h-7 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-[#1a1a1a] border-[#333]">
                        {allFontOptions.map((f) => (<SelectItem key={f} value={f} className="text-xs">{f}</SelectItem>))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-[#aaa]">文字字体</Label>
                    <Select value={fonts.textFont} onValueChange={(v) => setFonts((f) => ({ ...f, textFont: v }))}>
                      <SelectTrigger className="bg-[#1a1a1a] border-[#333] h-7 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-[#1a1a1a] border-[#333]">
                        {allFontOptions.map((f) => (<SelectItem key={f} value={f} className="text-xs">{f}</SelectItem>))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-[#aaa]">上传自定义字体</Label>
                  <p className="text-[10px] text-[#666]">.ttf / .otf / .woff / .woff2</p>
                  <Button variant="outline" size="sm" className="w-full border-[#333] text-xs h-7 bg-[#1a1a1a] hover:bg-[#252525]" onClick={() => fontInputRef.current?.click()}>
                    选择字体文件
                  </Button>
                </div>
                {fonts.customFonts.length > 0 && (
                  <div className="space-y-1">
                    <Label className="text-xs text-[#aaa]">已上传字体</Label>
                    {fonts.customFonts.map((cf, idx) => (
                      <div key={idx} className="flex items-center justify-between bg-[#1a1a1a] rounded px-2 py-1">
                        <span className="text-xs text-[#ccc]">{cf.name}</span>
                        <button className="text-[10px] text-red-400 hover:text-red-300" onClick={() => setFonts((f) => ({ ...f, customFonts: f.customFonts.filter((_, i) => i !== idx) }))}>移除</button>
                      </div>
                    ))}
                  </div>
                )}

                <Separator className="bg-[#2a2a2a]" />
                <Button variant="outline" size="sm" className="w-full border-red-900/50 text-xs h-8 text-red-400 hover:bg-red-950/30" onClick={resetAll}>清空所有内容</Button>
              </TabsContent>
            </Tabs>
          </div>
        </ScrollArea>

        {/* Bottom bar */}
        <div className="p-3 border-t border-[#2a2a2a] space-y-2">
          <Button className="w-full text-black font-medium text-sm h-9" style={{ background: colors.accentColor }} onClick={handleExport} disabled={exporting}>
            {exporting ? "导出中..." : "导出画布"}
          </Button>
          <Button variant="outline" className="w-full text-xs h-8 border-[#2a2a2a] text-[#aaa] hover:bg-[#1a1a1a] hover:text-white" onClick={handleExportAll} disabled={exporting}>
            {exporting ? "导出中..." : "批量导出单张 (ZIP)"}
          </Button>
        </div>
      </div>

      {/* ======================== Preview Area ======================== */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Zoom toolbar */}
        <div className="flex items-center justify-center gap-3 py-2 px-4 bg-[#0d0d0d] border-b border-[#2a2a2a]">
          <button className="text-xs text-[#aaa] hover:text-white px-2 py-1 rounded hover:bg-[#222] transition-colors" onClick={() => setZoom((z) => Math.max(25, z - 10))}>−</button>
          <Slider value={[zoom]} onValueChange={([v]) => setZoom(v)} min={25} max={200} step={5} className="w-40" />
          <button className="text-xs text-[#aaa] hover:text-white px-2 py-1 rounded hover:bg-[#222] transition-colors" onClick={() => setZoom((z) => Math.min(200, z + 10))}>+</button>
          <span className="text-[10px] text-[#666] w-10 text-right">{zoom}%</span>
          <button className="text-[10px] text-[#888] hover:text-white px-2 py-1 rounded hover:bg-[#222] transition-colors ml-1" onClick={() => setZoom(100)}>重置</button>
        </div>

        {/* Canvas */}
        <div ref={canvasRef} className="flex-1 overflow-auto flex items-center justify-center">
          <div
            ref={previewRef}
            className="inline-block transition-transform duration-150"
            style={{
              background: colors.pageBg,
              padding: "24px",
              transform: `scale(${zoom / 100})`,
              transformOrigin: "center center",
            }}
          >
            <div
              className="grid"
              style={{
                gridTemplateColumns: `repeat(${gridColumns}, 1fr)`,
                gap: `${layout.gap}px`,
              }}
            >
              {displayedTickets.map((ticket) => (
                <div key={ticket.id} data-ticket-id={ticket.id} style={{ width: viewMode === "single" ? "260px" : undefined }}>
                  <TicketStub
                    ticket={ticket}
                    layout={layout}
                    colors={colors}
                    fonts={fonts}
                    isSelected={ticket.id === selectedId}
                    onClick={() => setSelectedId(ticket.id)}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Info bar */}
        <div className="flex items-center justify-between px-4 py-1.5 bg-[#0d0d0d] border-t border-[#2a2a2a] text-[10px] text-[#555]">
          <span>{viewMode === "single" ? "单张预览" : `${layout.columns}×${layout.rows} = ${totalSlots} 张`}</span>
          <span>点击票根选中编辑</span>
        </div>
      </div>
    </div>
  );
}
