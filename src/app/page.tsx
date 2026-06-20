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

interface TicketData {
  id: string;
  number: string;
  photo: string | null;
  titleLine1: string;
  titleLine2: string;
  name: string;
  mirroredName: boolean;
  qrCode: string | null;
}

/** Text layout mode */
type TextLayout = "vertical" | "grid" | "random";

interface LayoutConfig {
  columns: number;
  rows: number;
  stubWidth: number;
  stubHeight: number;
  gap: number;
  showQR: boolean;
  borderRadius: number;
  photoRatio: number;
  textLayout: TextLayout;
  numberSize: number; // 1-5 scale multiplier
  qrGap: number; // fixed gap between photo bottom and QR (px)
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
  titleLine2: "",
  name: "",
  mirroredName: true,
  qrCode: null,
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
  textLayout: "vertical",
  numberSize: 3,
  qrGap: 6,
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

const TEXT_LAYOUT_OPTIONS: { value: TextLayout; label: string; desc: string }[] = [
  { value: "vertical", label: "竖排", desc: "传统竖排从右到左" },
  { value: "grid", label: "网格", desc: "字符按网格均匀分布" },
  { value: "random", label: "随机", desc: "字符随机散落在票根上" },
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
    setFonts((prev) => ({
      ...prev,
      customFonts: [...prev.customFonts, { name, dataUrl }],
    }));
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

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Label className="text-xs text-[#aaa] shrink-0">{label}</Label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-7 h-7 rounded border border-[#333] bg-transparent cursor-pointer"
        />
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="bg-[#1a1a1a] border-[#333] h-7 text-xs w-20 font-mono"
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Deterministic pseudo-random for "random" layout                    */
/* ------------------------------------------------------------------ */

function seededRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807 + 0) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/* ------------------------------------------------------------------ */
/*  GridText — characters placed on a grid                             */
/* ------------------------------------------------------------------ */

function GridText({
  text,
  color,
  fontFamily,
  fontSize,
}: {
  text: string;
  color: string;
  fontFamily: string;
  fontSize: number;
}) {
  if (!text) return null;
  const chars = text.split("");
  const cellSize = fontSize * 1.8;

  return (
    <div className="absolute inset-0 overflow-hidden">
      <div
        className="grid"
        style={{
          gridTemplateColumns: `repeat(auto-fill, ${cellSize}px)`,
          gridAutoRows: `${cellSize}px`,
          gap: "1px",
        }}
      >
        {chars.map((ch, i) => (
          <span
            key={i}
            className="flex items-center justify-center"
            style={{
              color,
              fontFamily,
              fontSize,
              lineHeight: 1,
            }}
          >
            {ch}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  RandomText — characters scattered randomly                         */
/* ------------------------------------------------------------------ */

function RandomText({
  text,
  color,
  fontFamily,
  fontSize,
  seed,
}: {
  text: string;
  color: string;
  fontFamily: string;
  fontSize: number;
  seed: number;
}) {
  if (!text) return null;
  const chars = text.split("");
  const rand = seededRandom(seed);

  // Pre-calculate positions as percentages so they scale with container
  const positions = chars.map(() => ({
    xPct: rand() * 85, // leave 15% margin so chars don't overflow
    yPct: rand() * 85,
    rot: (rand() - 0.5) * 30,
  }));

  return (
    <div className="absolute inset-0 overflow-hidden">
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
            lineHeight: 1,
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
  const { numberFont, textFont } = fonts;
  const { textLayout, numberSize } = layout;

  // Number font size based on scale (1-5 → small to large)
  const numberFontSizeMap: Record<number, string> = {
    1: "clamp(8px, 2vw, 14px)",
    2: "clamp(10px, 2.8vw, 18px)",
    3: "clamp(12px, 3.5vw, 24px)",
    4: "clamp(16px, 4.5vw, 32px)",
    5: "clamp(20px, 6vw, 42px)",
  };
  const numberFontSize = numberFontSizeMap[numberSize] ?? numberFontSizeMap[3];

  // Text font size
  const textFontSizeVal = "clamp(5px, 1.4vw, 11px)";

  // Top text area height (remaining space after photo)
  const topHeight = (1 - layout.photoRatio) * 100;

  // Combine all text for grid/random rendering
  const allText = [ticket.titleLine1, ticket.titleLine2, ticket.name]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      onClick={onClick}
      className="relative cursor-pointer group"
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
          style={{
            borderColor: colors.accentColor,
            borderRadius: `${layout.borderRadius + 4}px`,
          }}
        />
      )}

      {/* Ticket body */}
      <div
        className="w-full h-full flex flex-col overflow-hidden relative"
        style={{
          background: colors.ticketBg,
          borderRadius: `${layout.borderRadius}px`,
        }}
      >
        {/* Top section: text area */}
        <div
          className="shrink-0 p-[6%] relative overflow-hidden"
          style={{ height: `${topHeight}%` }}
        >
          {textLayout === "vertical" && (
            <>
              {/* Number */}
              <span
                className="leading-none shrink-0 absolute top-[6%] left-[6%]"
                style={{
                  color: colors.textColor,
                  fontFamily: numberFont,
                  fontSize: numberFontSize,
                  fontWeight: 600,
                }}
              >
                {ticket.number}
              </span>

              {/* Vertical text lines — right side */}
              <div className="absolute top-[6%] right-[6%] flex flex-col items-center gap-[2px]">
                {[ticket.titleLine1, ticket.titleLine2].map((line, i) =>
                  line ? (
                    <span
                      key={i}
                      className="leading-tight"
                      style={{
                        color: colors.textColor,
                        fontFamily: textFont,
                        fontSize: textFontSizeVal,
                        writingMode: "vertical-rl",
                        textOrientation: "mixed",
                        letterSpacing: "0.08em",
                      }}
                    >
                      {line}
                    </span>
                  ) : null
                )}
              </div>

              {/* Mirrored name */}
              {ticket.name && (
                <span
                  className="absolute leading-tight"
                  style={{
                    color: colors.textColor,
                    fontFamily: textFont,
                    fontSize: textFontSizeVal,
                    writingMode: "vertical-rl",
                    textOrientation: "mixed",
                    transform: ticket.mirroredName ? "scaleX(-1)" : "none",
                    letterSpacing: "0.06em",
                    bottom: "6%",
                    left: "6%",
                  }}
                >
                  {ticket.name}
                </span>
              )}
            </>
          )}

          {textLayout === "grid" && (
            <>
              {/* Number top-left */}
              <span
                className="leading-none absolute top-[6%] left-[6%]"
                style={{
                  color: colors.textColor,
                  fontFamily: numberFont,
                  fontSize: numberFontSize,
                  fontWeight: 600,
                  zIndex: 2,
                }}
              >
                {ticket.number}
              </span>

              {/* Grid text fills the area */}
              {allText && (
                <GridText
                  text={allText}
                  color={colors.textColor}
                  fontFamily={textFont}
                  fontSize={7}
                />
              )}
            </>
          )}

          {textLayout === "random" && (
            <>
              {/* Number top-left */}
              <span
                className="leading-none absolute top-[6%] left-[6%]"
                style={{
                  color: colors.textColor,
                  fontFamily: numberFont,
                  fontSize: numberFontSize,
                  fontWeight: 600,
                  zIndex: 2,
                }}
              >
                {ticket.number}
              </span>

              {/* Random text scattered */}
              {allText && (
                <RandomText
                  text={allText}
                  color={colors.textColor}
                  fontFamily={textFont}
                  fontSize={7}
                  seed={ticket.id.charCodeAt(0) * 31 + ticket.id.charCodeAt(1)}
                />
              )}
            </>
          )}
        </div>

        {/* Photo area — fixed height, never pushes layout */}
        <div
          className="mx-[6%] overflow-hidden shrink-0 relative"
          style={{
            height: `${layout.photoRatio * 100}%`,
            background: colors.ticketBg === "#ffffff" ? "#f5f5f5" : "rgba(255,255,255,0.06)",
          }}
        >
          {ticket.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={ticket.photo}
              alt=""
              className="w-full h-full object-cover"
              draggable={false}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center opacity-20">
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.2"
              >
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <path d="m21 15-5-5L5 21" />
              </svg>
            </div>
          )}

          {/* QR Code — fixed in bottom-right of photo area, with fixed gap from photo edges */}
          {layout.showQR && ticket.qrCode && (
            <div
              className="absolute"
              style={{
                bottom: layout.qrGap,
                right: layout.qrGap,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ticket.qrCode}
                alt="QR"
                className="object-contain"
                style={{
                  width: "clamp(16px, 4.5vw, 28px)",
                  height: "clamp(16px, 4.5vw, 28px)",
                }}
                draggable={false}
              />
            </div>
          )}
        </div>

        {/* Bottom spacer — fixed small gap below photo */}
        <div className="shrink-0" style={{ height: "5%" }} />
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

  const applyGlobalText = useCallback((field: "titleLine1" | "titleLine2", value: string) => {
    setTickets((prev) => prev.map((t) => ({ ...t, [field]: value })));
  }, []);

  const handleExport = useCallback(async () => {
    if (!previewRef.current) return;
    setExporting(true);
    try {
      const html2canvas = (await import("html2canvas-pro")).default;
      const canvas = await html2canvas(previewRef.current, {
        backgroundColor: colors.pageBg,
        scale: 2,
        useCORS: true,
        allowTaint: true,
      });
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

        <ScrollArea className="flex-1">
          <div className="p-4 space-y-4">
            <Tabs defaultValue="layout" className="w-full">
              <TabsList className="w-full bg-[#1a1a1a] h-8">
                <TabsTrigger value="layout" className="flex-1 text-xs">排版</TabsTrigger>
                <TabsTrigger value="ticket" className="flex-1 text-xs">票根</TabsTrigger>
                <TabsTrigger value="style" className="flex-1 text-xs">样式</TabsTrigger>
                <TabsTrigger value="batch" className="flex-1 text-xs">批量</TabsTrigger>
              </TabsList>

              {/* ============ Layout Tab ============ */}
              <TabsContent value="layout" className="space-y-3 mt-3">
                {/* View mode toggle */}
                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">查看模式</Label>
                  <div className="flex gap-1 bg-[#1a1a1a] rounded-md p-0.5">
                    <button
                      className={`flex-1 text-xs py-1.5 rounded transition-colors ${viewMode === "single" ? "bg-[#d4a853] text-black font-medium" : "text-[#aaa] hover:text-white"}`}
                      onClick={() => setViewMode("single")}
                    >
                      单张
                    </button>
                    <button
                      className={`flex-1 text-xs py-1.5 rounded transition-colors ${viewMode === "batch" ? "bg-[#d4a853] text-black font-medium" : "text-[#aaa] hover:text-white"}`}
                      onClick={() => setViewMode("batch")}
                    >
                      批量
                    </button>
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

                {/* Text layout mode */}
                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">文字排版方式</Label>
                  <div className="grid grid-cols-3 gap-1">
                    {TEXT_LAYOUT_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        className={`text-[10px] py-2 px-1 rounded transition-colors text-center leading-tight ${
                          layout.textLayout === opt.value
                            ? "bg-[#d4a853] text-black font-medium"
                            : "bg-[#1a1a1a] text-[#aaa] hover:text-white"
                        }`}
                        onClick={() => setLayout((l) => ({ ...l, textLayout: opt.value }))}
                      >
                        <div className="font-medium text-xs mb-0.5">{opt.label}</div>
                        <div className="text-[8px] opacity-70">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <Separator className="bg-[#2a2a2a]" />

                {/* Number size */}
                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">编号大小: {layout.numberSize}</Label>
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] text-[#666]">小</span>
                    <Slider
                      value={[layout.numberSize]}
                      onValueChange={([v]) => setLayout((l) => ({ ...l, numberSize: v }))}
                      min={1}
                      max={5}
                      step={1}
                      className="flex-1"
                    />
                    <span className="text-[9px] text-[#666]">大</span>
                  </div>
                </div>

                <Separator className="bg-[#2a2a2a]" />

                {/* Stub dimensions */}
                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">票根宽度: {layout.stubWidth}mm</Label>
                  <Slider value={[layout.stubWidth]} onValueChange={([v]) => setLayout((l) => ({ ...l, stubWidth: v }))} min={30} max={120} step={5} className="py-1" />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">票根高度: {layout.stubHeight}mm</Label>
                  <Slider value={[layout.stubHeight]} onValueChange={([v]) => setLayout((l) => ({ ...l, stubHeight: v }))} min={50} max={180} step={5} className="py-1" />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">照片占比: {Math.round(layout.photoRatio * 100)}%</Label>
                  <Slider value={[layout.photoRatio * 100]} onValueChange={([v]) => setLayout((l) => ({ ...l, photoRatio: v / 100 }))} min={30} max={80} step={5} className="py-1" />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">间距: {layout.gap}px</Label>
                  <Slider value={[layout.gap]} onValueChange={([v]) => setLayout((l) => ({ ...l, gap: v }))} min={4} max={40} step={2} className="py-1" />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">圆角: {layout.borderRadius}px</Label>
                  <Slider value={[layout.borderRadius]} onValueChange={([v]) => setLayout((l) => ({ ...l, borderRadius: v }))} min={0} max={16} step={1} className="py-1" />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">二维码与照片间距: {layout.qrGap}px</Label>
                  <Slider value={[layout.qrGap]} onValueChange={([v]) => setLayout((l) => ({ ...l, qrGap: v }))} min={2} max={16} step={1} className="py-1" />
                </div>
                <div className="flex items-center justify-between">
                  <Label className="text-xs text-[#aaa]">显示二维码</Label>
                  <Switch checked={layout.showQR} onCheckedChange={(v) => setLayout((l) => ({ ...l, showQR: v }))} />
                </div>
              </TabsContent>

              {/* ============ Ticket Edit Tab ============ */}
              <TabsContent value="ticket" className="space-y-3 mt-3">
                {selectedTicket ? (
                  <>
                    <p className="text-xs font-medium" style={{ color: colors.accentColor }}>
                      编辑票根 #{selectedTicket.number}
                    </p>

                    <div className="space-y-2">
                      <Label className="text-xs text-[#aaa]">编号</Label>
                      <Input value={selectedTicket.number} onChange={(e) => updateTicket(selectedTicket.id, { number: e.target.value })} className="bg-[#1a1a1a] border-[#333] h-8 text-sm" />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs text-[#aaa]">文字第一行</Label>
                      <Input value={selectedTicket.titleLine1} onChange={(e) => updateTicket(selectedTicket.id, { titleLine1: e.target.value })} placeholder="如：摄影展览" className="bg-[#1a1a1a] border-[#333] h-8 text-sm" />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs text-[#aaa]">文字第二行</Label>
                      <Input value={selectedTicket.titleLine2} onChange={(e) => updateTicket(selectedTicket.id, { titleLine2: e.target.value })} placeholder="如：2025 春季" className="bg-[#1a1a1a] border-[#333] h-8 text-sm" />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs text-[#aaa]">署名</Label>
                      <Input value={selectedTicket.name} onChange={(e) => updateTicket(selectedTicket.id, { name: e.target.value })} placeholder="如：张三" className="bg-[#1a1a1a] border-[#333] h-8 text-sm" />
                    </div>
                    {layout.textLayout === "vertical" && (
                      <div className="flex items-center justify-between">
                        <Label className="text-xs text-[#aaa]">署名镜像翻转</Label>
                        <Switch checked={selectedTicket.mirroredName} onCheckedChange={(v) => updateTicket(selectedTicket.id, { mirroredName: v })} />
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

              {/* ============ Style Tab ============ */}
              <TabsContent value="style" className="space-y-4 mt-3">
                <p className="text-xs text-[#888] font-medium">颜色设置</p>
                <ColorField label="画布背景" value={colors.pageBg} onChange={(v) => setColors((c) => ({ ...c, pageBg: v }))} />
                <ColorField label="票根底色" value={colors.ticketBg} onChange={(v) => setColors((c) => ({ ...c, ticketBg: v }))} />
                <ColorField label="文字颜色" value={colors.textColor} onChange={(v) => setColors((c) => ({ ...c, textColor: v }))} />
                <ColorField label="强调色" value={colors.accentColor} onChange={(v) => setColors((c) => ({ ...c, accentColor: v }))} />

                <Separator className="bg-[#2a2a2a]" />

                <p className="text-xs text-[#888] font-medium">字体设置</p>
                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">编号字体</Label>
                  <Select value={fonts.numberFont} onValueChange={(v) => setFonts((f) => ({ ...f, numberFont: v }))}>
                    <SelectTrigger className="bg-[#1a1a1a] border-[#333] h-8 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-[#1a1a1a] border-[#333]">
                      {allFontOptions.map((f) => (<SelectItem key={f} value={f}>{f}</SelectItem>))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">文字字体</Label>
                  <Select value={fonts.textFont} onValueChange={(v) => setFonts((f) => ({ ...f, textFont: v }))}>
                    <SelectTrigger className="bg-[#1a1a1a] border-[#333] h-8 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-[#1a1a1a] border-[#333]">
                      {allFontOptions.map((f) => (<SelectItem key={f} value={f}>{f}</SelectItem>))}
                    </SelectContent>
                  </Select>
                </div>

                <Separator className="bg-[#2a2a2a]" />

                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">上传自定义字体</Label>
                  <p className="text-[10px] text-[#666]">支持 .ttf / .otf / .woff / .woff2</p>
                  <Button variant="outline" size="sm" className="w-full border-[#333] text-xs h-8 bg-[#1a1a1a] hover:bg-[#252525]" onClick={() => fontInputRef.current?.click()}>
                    选择字体文件
                  </Button>
                </div>

                {fonts.customFonts.length > 0 && (
                  <div className="space-y-1">
                    <Label className="text-xs text-[#aaa]">已上传字体</Label>
                    {fonts.customFonts.map((cf, idx) => (
                      <div key={idx} className="flex items-center justify-between bg-[#1a1a1a] rounded px-2 py-1.5">
                        <span className="text-xs text-[#ccc]">{cf.name}</span>
                        <button
                          className="text-[10px] text-red-400 hover:text-red-300"
                          onClick={() => setFonts((f) => ({ ...f, customFonts: f.customFonts.filter((_, i) => i !== idx) }))}
                        >
                          移除
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>

              {/* ============ Batch Tab ============ */}
              <TabsContent value="batch" className="space-y-3 mt-3">
                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">批量上传照片</Label>
                  <p className="text-[10px] text-[#666]">按顺序为每张票根分配照片</p>
                  <Button variant="outline" size="sm" className="w-full border-[#333] text-xs h-8 bg-[#1a1a1a] hover:bg-[#252525]" onClick={() => batchPhotoRef.current?.click()}>
                    选择多张照片
                  </Button>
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
                  }}>
                    选择二维码图片
                  </Button>
                </div>
                <Separator className="bg-[#2a2a2a]" />
                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">全局文字</Label>
                  <Input placeholder="文字第一行" className="bg-[#1a1a1a] border-[#333] h-8 text-sm" onChange={(e) => applyGlobalText("titleLine1", e.target.value)} />
                  <Input placeholder="文字第二行" className="bg-[#1a1a1a] border-[#333] h-8 text-sm" onChange={(e) => applyGlobalText("titleLine2", e.target.value)} />
                </div>
                <Separator className="bg-[#2a2a2a]" />
                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">自动编号</Label>
                  <Button variant="outline" size="sm" className="w-full border-[#333] text-xs h-8 bg-[#1a1a1a] hover:bg-[#252525]" onClick={() => {
                    setTickets((prev) => prev.map((t, i) => ({ ...t, number: String(i + 1).padStart(2, "0") })));
                  }}>
                    编号 01, 02, 03...
                  </Button>
                </div>
                <Separator className="bg-[#2a2a2a]" />
                <Button variant="outline" size="sm" className="w-full border-red-900/50 text-xs h-8 text-red-400 hover:bg-red-950/30" onClick={resetAll}>
                  清空所有内容
                </Button>
              </TabsContent>
            </Tabs>
          </div>
        </ScrollArea>

        {/* Bottom bar */}
        <div className="p-3 border-t border-[#2a2a2a]">
          <Button className="w-full text-black font-medium text-sm h-9" style={{ background: colors.accentColor }} onClick={handleExport} disabled={exporting}>
            {exporting ? "导出中..." : "导出图片"}
          </Button>
        </div>
      </div>

      {/* ======================== Preview Area ======================== */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Zoom toolbar */}
        <div className="flex items-center justify-center gap-3 py-2 px-4 bg-[#0d0d0d] border-b border-[#2a2a2a]">
          <button
            className="text-xs text-[#aaa] hover:text-white px-2 py-1 rounded hover:bg-[#222] transition-colors"
            onClick={() => setZoom((z) => Math.max(25, z - 10))}
          >
            −
          </button>
          <Slider
            value={[zoom]}
            onValueChange={([v]) => setZoom(v)}
            min={25}
            max={200}
            step={5}
            className="w-40"
          />
          <button
            className="text-xs text-[#aaa] hover:text-white px-2 py-1 rounded hover:bg-[#222] transition-colors"
            onClick={() => setZoom((z) => Math.min(200, z + 10))}
          >
            +
          </button>
          <span className="text-[10px] text-[#666] w-10 text-right">{zoom}%</span>
          <button
            className="text-[10px] text-[#888] hover:text-white px-2 py-1 rounded hover:bg-[#222] transition-colors ml-1"
            onClick={() => setZoom(100)}
          >
            重置
          </button>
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
                <div key={ticket.id} style={{ width: viewMode === "single" ? "260px" : undefined }}>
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
          <span>
            {viewMode === "single" ? "单张预览" : `${layout.columns}×${layout.rows} = ${totalSlots} 张`} | 排版: {TEXT_LAYOUT_OPTIONS.find((o) => o.value === layout.textLayout)?.label}
          </span>
          <span>点击票根选中编辑</span>
        </div>
      </div>
    </div>
  );
}
