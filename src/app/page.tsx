"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

interface LayoutConfig {
  columns: number;
  rows: number;
  stubWidth: number; // mm
  stubHeight: number; // mm
  gap: number; // px
  showQR: boolean;
  borderRadius: number; // px
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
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
};

/* ------------------------------------------------------------------ */
/*  File → base64 helper                                               */
/* ------------------------------------------------------------------ */

const fileToDataURL = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

/* ------------------------------------------------------------------ */
/*  TicketStub Component                                               */
/* ------------------------------------------------------------------ */

function TicketStub({
  ticket,
  layout,
  isSelected,
  onClick,
}: {
  ticket: TicketData;
  layout: LayoutConfig;
  isSelected: boolean;
  onClick: () => void;
}) {
  const aspectRatio = layout.stubHeight / layout.stubWidth;

  return (
    <div
      onClick={onClick}
      className="relative cursor-pointer group"
      style={{
        aspectRatio: `${layout.stubWidth} / ${layout.stubHeight}`,
        borderRadius: `${layout.borderRadius}px`,
      }}
    >
      {/* Selection indicator */}
      {isSelected && (
        <div
          className="absolute -inset-1 rounded-lg border-2 border-[#d4a853] z-10 pointer-events-none"
          style={{ borderRadius: `${layout.borderRadius + 4}px` }}
        />
      )}

      {/* Ticket body */}
      <div
        className="bg-white w-full h-full flex flex-col overflow-hidden relative"
        style={{ borderRadius: `${layout.borderRadius}px` }}
      >
        {/* Top section: number + vertical text */}
        <div className="flex items-start p-2 gap-1 shrink-0" style={{ minHeight: "28%" }}>
          {/* Number */}
          <span
            className="text-[#1a1a1a] font-mono leading-none shrink-0"
            style={{ fontSize: "clamp(10px, 2.5vw, 18px)" }}
          >
            {ticket.number}
          </span>

          {/* Vertical text */}
          <div className="flex flex-col items-center gap-0.5 ml-auto writing-vertical shrink-0">
            <span
              className="text-[#1a1a1a] leading-tight"
              style={{
                fontSize: "clamp(5px, 1.2vw, 9px)",
                writingMode: "vertical-rl",
                textOrientation: "mixed",
                letterSpacing: "0.05em",
              }}
            >
              {ticket.titleLine1}
            </span>
            <span
              className="text-[#1a1a1a] leading-tight"
              style={{
                fontSize: "clamp(5px, 1.2vw, 9px)",
                writingMode: "vertical-rl",
                textOrientation: "mixed",
                letterSpacing: "0.05em",
              }}
            >
              {ticket.titleLine2}
            </span>
          </div>
        </div>

        {/* Mirrored name */}
        {ticket.name && (
          <div className="px-2 shrink-0">
            <span
              className="text-[#1a1a1a] leading-tight block"
              style={{
                fontSize: "clamp(5px, 1.2vw, 9px)",
                writingMode: "vertical-rl",
                textOrientation: "mixed",
                transform: ticket.mirroredName ? "scaleX(-1)" : "none",
                letterSpacing: "0.05em",
                display: "inline-block",
              }}
            >
              {ticket.name}
            </span>
          </div>
        )}

        {/* Photo area */}
        <div className="flex-1 mx-2 mb-1 overflow-hidden relative bg-[#f5f5f5]">
          {ticket.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={ticket.photo}
              alt="ticket photo"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-[#ccc] text-[clamp(8px,1.5vw,12px)]">
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                className="opacity-40"
              >
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <path d="m21 15-5-5L5 21" />
              </svg>
            </div>
          )}
        </div>

        {/* QR Code area */}
        {layout.showQR && (
          <div className="shrink-0 flex justify-center items-center pb-2 px-2">
            {ticket.qrCode ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={ticket.qrCode}
                alt="QR code"
                className="object-contain"
                style={{ width: "clamp(20px, 5vw, 40px)", height: "clamp(20px, 5vw, 40px)" }}
              />
            ) : (
              <div
                className="border border-dashed border-[#ddd] flex items-center justify-center text-[#ccc]"
                style={{ width: "clamp(20px, 5vw, 40px)", height: "clamp(20px, 5vw, 40px)" }}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  className="opacity-40"
                >
                  <rect x="3" y="3" width="7" height="7" />
                  <rect x="14" y="3" width="7" height="7" />
                  <rect x="3" y="14" width="7" height="7" />
                  <rect x="14" y="14" width="3" height="3" />
                  <rect x="18" y="18" width="3" height="3" />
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
  const [tickets, setTickets] = useState<TicketData[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const qrInputRef = useRef<HTMLInputElement>(null);
  const batchPhotoRef = useRef<HTMLInputElement>(null);

  const totalSlots = layout.columns * layout.rows;

  // Sync ticket count with layout
  useEffect(() => {
    setTickets((prev) => {
      if (prev.length === totalSlots) return prev;
      if (prev.length < totalSlots) {
        const newTickets = [...prev];
        for (let i = prev.length; i < totalSlots; i++) {
          newTickets.push(createEmptyTicket(i));
        }
        return newTickets;
      }
      return prev.slice(0, totalSlots);
    });
  }, [totalSlots]);

  const selectedTicket = tickets.find((t) => t.id === selectedId) ?? null;

  const updateTicket = useCallback(
    (id: string, updates: Partial<TicketData>) => {
      setTickets((prev) =>
        prev.map((t) => (t.id === id ? { ...t, ...updates } : t))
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
      const newTickets = [...tickets];
      const filesArray = Array.from(files);
      for (let i = 0; i < Math.min(filesArray.length, newTickets.length); i++) {
        const dataUrl = await fileToDataURL(filesArray[i]);
        const ticketIndex = i;
        if (newTickets[ticketIndex]) {
          newTickets[ticketIndex] = { ...newTickets[ticketIndex], photo: dataUrl };
        }
      }
      setTickets(newTickets);
      e.target.value = "";
    },
    [tickets]
  );

  const handleBatchQR = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const dataUrl = await fileToDataURL(file);
      setTickets((prev) => prev.map((t) => ({ ...t, qrCode: dataUrl })));
      e.target.value = "";
    },
    []
  );

  const applyGlobalText = useCallback(
    (field: "titleLine1" | "titleLine2", value: string) => {
      setTickets((prev) => prev.map((t) => ({ ...t, [field]: value })));
    },
    []
  );

  const handleExport = useCallback(async () => {
    if (!previewRef.current) return;
    setExporting(true);
    try {
      const html2canvas = (await import("html2canvas-pro")).default;
      const canvas = await html2canvas(previewRef.current, {
        backgroundColor: "#0a0a0a",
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
  }, []);

  const resetAll = useCallback(() => {
    const newTickets: TicketData[] = [];
    for (let i = 0; i < totalSlots; i++) {
      newTickets.push(createEmptyTicket(i));
    }
    setTickets(newTickets);
    setSelectedId(null);
  }, [totalSlots]);

  return (
    <div className="h-screen flex bg-[#0a0a0a] text-[#e0e0e0] overflow-hidden">
      {/* Hidden file inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handlePhotoUpload}
      />
      <input
        ref={qrInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleQRUpload}
      />
      <input
        ref={batchPhotoRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleBatchPhotos}
      />

      {/* ======================== Left Panel ======================== */}
      <div className="w-[340px] shrink-0 bg-[#111] border-r border-[#2a2a2a] flex flex-col">
        <div className="px-4 py-3 border-b border-[#2a2a2a]">
          <h1 className="text-base font-semibold tracking-wide text-white">
            票根排版工具
          </h1>
          <p className="text-xs text-[#888] mt-0.5">上传照片与文字，生成票根排版</p>
        </div>

        <ScrollArea className="flex-1">
          <div className="p-4 space-y-5">
            <Tabs defaultValue="layout" className="w-full">
              <TabsList className="w-full bg-[#1a1a1a] h-8">
                <TabsTrigger value="layout" className="flex-1 text-xs">
                  排版设置
                </TabsTrigger>
                <TabsTrigger value="ticket" className="flex-1 text-xs">
                  票根编辑
                </TabsTrigger>
                <TabsTrigger value="batch" className="flex-1 text-xs">
                  批量操作
                </TabsTrigger>
              </TabsList>

              {/* ============ Layout Tab ============ */}
              <TabsContent value="layout" className="space-y-4 mt-3">
                {/* Grid size */}
                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">网格列数</Label>
                  <Select
                    value={String(layout.columns)}
                    onValueChange={(v) =>
                      setLayout((l) => ({ ...l, columns: Number(v) }))
                    }
                  >
                    <SelectTrigger className="bg-[#1a1a1a] border-[#333] h-8 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-[#1a1a1a] border-[#333]">
                      {[2, 3, 4, 5, 6].map((n) => (
                        <SelectItem key={n} value={String(n)}>
                          {n} 列
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">网格行数</Label>
                  <Select
                    value={String(layout.rows)}
                    onValueChange={(v) =>
                      setLayout((l) => ({ ...l, rows: Number(v) }))
                    }
                  >
                    <SelectTrigger className="bg-[#1a1a1a] border-[#333] h-8 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-[#1a1a1a] border-[#333]">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <SelectItem key={n} value={String(n)}>
                          {n} 行
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Stub dimensions */}
                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">
                    票根宽度: {layout.stubWidth}mm
                  </Label>
                  <Slider
                    value={[layout.stubWidth]}
                    onValueChange={([v]) =>
                      setLayout((l) => ({ ...l, stubWidth: v }))
                    }
                    min={30}
                    max={120}
                    step={5}
                    className="py-1"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">
                    票根高度: {layout.stubHeight}mm
                  </Label>
                  <Slider
                    value={[layout.stubHeight]}
                    onValueChange={([v]) =>
                      setLayout((l) => ({ ...l, stubHeight: v }))
                    }
                    min={50}
                    max={180}
                    step={5}
                    className="py-1"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">
                    间距: {layout.gap}px
                  </Label>
                  <Slider
                    value={[layout.gap]}
                    onValueChange={([v]) =>
                      setLayout((l) => ({ ...l, gap: v }))
                    }
                    min={4}
                    max={32}
                    step={2}
                    className="py-1"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">
                    圆角: {layout.borderRadius}px
                  </Label>
                  <Slider
                    value={[layout.borderRadius]}
                    onValueChange={([v]) =>
                      setLayout((l) => ({ ...l, borderRadius: v }))
                    }
                    min={0}
                    max={16}
                    step={1}
                    className="py-1"
                  />
                </div>

                <Separator className="bg-[#2a2a2a]" />

                {/* QR toggle */}
                <div className="flex items-center justify-between">
                  <Label className="text-xs text-[#aaa]">显示二维码区域</Label>
                  <Switch
                    checked={layout.showQR}
                    onCheckedChange={(v) =>
                      setLayout((l) => ({ ...l, showQR: v }))
                    }
                  />
                </div>

                {/* Global text */}
                <Separator className="bg-[#2a2a2a]" />
                <p className="text-xs text-[#888] font-medium">全局标题文字</p>

                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">竖排文字第一行</Label>
                  <Input
                    placeholder="如：摄影展览"
                    className="bg-[#1a1a1a] border-[#333] h-8 text-sm"
                    onChange={(e) => applyGlobalText("titleLine1", e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">竖排文字第二行</Label>
                  <Input
                    placeholder="如：2025 春季"
                    className="bg-[#1a1a1a] border-[#333] h-8 text-sm"
                    onChange={(e) => applyGlobalText("titleLine2", e.target.value)}
                  />
                </div>
              </TabsContent>

              {/* ============ Ticket Edit Tab ============ */}
              <TabsContent value="ticket" className="space-y-4 mt-3">
                {selectedTicket ? (
                  <>
                    <p className="text-xs text-[#d4a853] font-medium">
                      编辑票根 #{selectedTicket.number}
                    </p>

                    <div className="space-y-2">
                      <Label className="text-xs text-[#aaa]">编号</Label>
                      <Input
                        value={selectedTicket.number}
                        onChange={(e) =>
                          updateTicket(selectedTicket.id, {
                            number: e.target.value,
                          })
                        }
                        className="bg-[#1a1a1a] border-[#333] h-8 text-sm"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label className="text-xs text-[#aaa]">竖排文字第一行</Label>
                      <Input
                        value={selectedTicket.titleLine1}
                        onChange={(e) =>
                          updateTicket(selectedTicket.id, {
                            titleLine1: e.target.value,
                          })
                        }
                        placeholder="如：摄影展览"
                        className="bg-[#1a1a1a] border-[#333] h-8 text-sm"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label className="text-xs text-[#aaa]">竖排文字第二行</Label>
                      <Input
                        value={selectedTicket.titleLine2}
                        onChange={(e) =>
                          updateTicket(selectedTicket.id, {
                            titleLine2: e.target.value,
                          })
                        }
                        placeholder="如：2025 春季"
                        className="bg-[#1a1a1a] border-[#333] h-8 text-sm"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label className="text-xs text-[#aaa]">署名</Label>
                      <Input
                        value={selectedTicket.name}
                        onChange={(e) =>
                          updateTicket(selectedTicket.id, {
                            name: e.target.value,
                          })
                        }
                        placeholder="如：张三"
                        className="bg-[#1a1a1a] border-[#333] h-8 text-sm"
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <Label className="text-xs text-[#aaa]">署名镜像翻转</Label>
                      <Switch
                        checked={selectedTicket.mirroredName}
                        onCheckedChange={(v) =>
                          updateTicket(selectedTicket.id, { mirroredName: v })
                        }
                      />
                    </div>

                    <Separator className="bg-[#2a2a2a]" />

                    {/* Photo */}
                    <div className="space-y-2">
                      <Label className="text-xs text-[#aaa]">照片</Label>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1 border-[#333] text-xs h-7 bg-[#1a1a1a] hover:bg-[#252525]"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          上传照片
                        </Button>
                        {selectedTicket.photo && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="border-[#333] text-xs h-7 text-red-400 hover:bg-[#252525]"
                            onClick={() =>
                              updateTicket(selectedTicket.id, { photo: null })
                            }
                          >
                            移除
                          </Button>
                        )}
                      </div>
                      {selectedTicket.photo && (
                        <div className="mt-1 rounded overflow-hidden border border-[#333]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={selectedTicket.photo}
                            alt="preview"
                            className="w-full h-24 object-cover"
                          />
                        </div>
                      )}
                    </div>

                    <Separator className="bg-[#2a2a2a]" />

                    {/* QR Code */}
                    {layout.showQR && (
                      <div className="space-y-2">
                        <Label className="text-xs text-[#aaa]">歌曲二维码</Label>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            className="flex-1 border-[#333] text-xs h-7 bg-[#1a1a1a] hover:bg-[#252525]"
                            onClick={() => qrInputRef.current?.click()}
                          >
                            上传二维码
                          </Button>
                          {selectedTicket.qrCode && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="border-[#333] text-xs h-7 text-red-400 hover:bg-[#252525]"
                              onClick={() =>
                                updateTicket(selectedTicket.id, { qrCode: null })
                              }
                            >
                              移除
                            </Button>
                          )}
                        </div>
                        {selectedTicket.qrCode && (
                          <div className="mt-1 flex justify-center">
                            <div className="w-20 h-20 rounded border border-[#333] overflow-hidden">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={selectedTicket.qrCode}
                                alt="QR preview"
                                className="w-full h-full object-contain"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center py-12 text-[#666]">
                    <svg
                      width="40"
                      height="40"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1"
                      className="mb-3 opacity-30"
                    >
                      <path d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5" />
                    </svg>
                    <p className="text-xs text-center leading-relaxed">
                      点击右侧预览区的票根
                      <br />
                      即可编辑内容
                    </p>
                  </div>
                )}
              </TabsContent>

              {/* ============ Batch Tab ============ */}
              <TabsContent value="batch" className="space-y-4 mt-3">
                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">批量上传照片</Label>
                  <p className="text-[10px] text-[#666]">
                    按顺序为每张票根分配照片，多出的照片会被忽略
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full border-[#333] text-xs h-8 bg-[#1a1a1a] hover:bg-[#252525]"
                    onClick={() => batchPhotoRef.current?.click()}
                  >
                    选择多张照片
                  </Button>
                </div>

                <Separator className="bg-[#2a2a2a]" />

                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">统一二维码</Label>
                  <p className="text-[10px] text-[#666]">
                    为所有票根设置相同的二维码
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full border-[#333] text-xs h-8 bg-[#1a1a1a] hover:bg-[#252525]"
                    onClick={() => {
                      const input = document.createElement("input");
                      input.type = "file";
                      input.accept = "image/*";
                      input.onchange = async (e) => {
                        const file = (e.target as HTMLInputElement).files?.[0];
                        if (!file) return;
                        const dataUrl = await fileToDataURL(file);
                        setTickets((prev) =>
                          prev.map((t) => ({ ...t, qrCode: dataUrl }))
                        );
                      };
                      input.click();
                    }}
                  >
                    选择二维码图片
                  </Button>
                </div>

                <Separator className="bg-[#2a2a2a]" />

                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">批量设置编号</Label>
                  <p className="text-[10px] text-[#666]">
                    从 1 开始自动编号所有票根
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full border-[#333] text-xs h-8 bg-[#1a1a1a] hover:bg-[#252525]"
                    onClick={() => {
                      setTickets((prev) =>
                        prev.map((t, i) => ({
                          ...t,
                          number: String(i + 1).padStart(2, "0"),
                        }))
                      );
                    }}
                  >
                    自动编号 01, 02, 03...
                  </Button>
                </div>

                <Separator className="bg-[#2a2a2a]" />

                <div className="space-y-2">
                  <Label className="text-xs text-[#aaa]">重置</Label>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full border-red-900/50 text-xs h-8 text-red-400 hover:bg-red-950/30"
                    onClick={resetAll}
                  >
                    清空所有内容
                  </Button>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </ScrollArea>

        {/* Bottom action bar */}
        <div className="p-3 border-t border-[#2a2a2a] space-y-2">
          <Button
            className="w-full bg-[#d4a853] hover:bg-[#c49a45] text-black font-medium text-sm h-9"
            onClick={handleExport}
            disabled={exporting}
          >
            {exporting ? "导出中..." : "导出图片"}
          </Button>
        </div>
      </div>

      {/* ======================== Preview Area ======================== */}
      <div className="flex-1 flex items-center justify-center overflow-auto p-8">
        <div
          ref={previewRef}
          className="bg-[#0a0a0a] p-6 inline-block"
          style={{ minWidth: "fit-content" }}
        >
          <div
            className="grid"
            style={{
              gridTemplateColumns: `repeat(${layout.columns}, 1fr)`,
              gap: `${layout.gap}px`,
            }}
          >
            {tickets.map((ticket) => (
              <TicketStub
                key={ticket.id}
                ticket={ticket}
                layout={layout}
                isSelected={ticket.id === selectedId}
                onClick={() => setSelectedId(ticket.id)}
              />
            ))}
          </div>
        </div>
      </div>

      {/* ======================== Info overlay ======================== */}
      <div className="fixed bottom-4 right-4 text-[10px] text-[#555] bg-[#111]/80 px-2 py-1 rounded">
        {layout.columns}x{layout.rows} = {totalSlots} 张票根
      </div>
    </div>
  );
}
