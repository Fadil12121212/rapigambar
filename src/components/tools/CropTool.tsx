"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Download, RotateCcw } from "lucide-react";
import { DropZone } from "@/components/DropZone";
import {
  canvasToBlob,
  downloadBlob,
  getBaseName,
  loadImageFromFile,
} from "@/lib/image-utils";
import { useClipboardPaste } from "@/lib/use-clipboard-paste";

interface CropPreset {
  id: string;
  label: string;
  ratio: number;
  outW: number;
  outH: number;
}

const CROP_PRESETS: CropPreset[] = [
  { id: "3x4", label: "Pas Foto 3×4", ratio: 3 / 4, outW: 600, outH: 800 },
  { id: "4x6", label: "Pas Foto 4×6", ratio: 4 / 6, outW: 800, outH: 1200 },
  { id: "1x1", label: "Marketplace 1:1", ratio: 1, outW: 1080, outH: 1080 },
  { id: "9x16", label: "Story 9:16", ratio: 9 / 16, outW: 1080, outH: 1920 },
  { id: "16x9", label: "Thumbnail 16:9", ratio: 16 / 9, outW: 1920, outH: 1080 },
];

export function CropTool() {
  const [file, setFile] = useState<File | null>(null);
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [presetId, setPresetId] = useState<string>("1x1");
  const [customW, setCustomW] = useState<number>(1200);
  const [customH, setCustomH] = useState<number>(900);
  const [zoom, setZoom] = useState<number>(1);
  const [offsetX, setOffsetX] = useState<number>(0);
  const [offsetY, setOffsetY] = useState<number>(0);
  const [format, setFormat] = useState<"image/jpeg" | "image/png">("image/jpeg");

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const draggingRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origOX: number;
    origOY: number;
  }>({ active: false, startX: 0, startY: 0, origOX: 0, origOY: 0 });

  useEffect(() => {
    return () => {
      if (imgUrl) URL.revokeObjectURL(imgUrl);
    };
  }, [imgUrl]);

  const handleSelect = useCallback(
    async (files: File[]) => {
      const f = files[0];
      if (!f) return;
      if (imgUrl) URL.revokeObjectURL(imgUrl);
      const { img, objectUrl } = await loadImageFromFile(f);
      imgRef.current = img;
      setFile(f);
      setImgUrl(objectUrl);
      setNatural({ w: img.naturalWidth, h: img.naturalHeight });
      setCustomW(img.naturalWidth);
      setCustomH(img.naturalHeight);
      setZoom(1);
      setOffsetX(0);
      setOffsetY(0);
    },
    [imgUrl]
  );

  useClipboardPaste(handleSelect);

  const activePreset =
    presetId === "free"
      ? {
          id: "free",
          label: "Bebas",
          ratio: Math.max(1, customW) / Math.max(1, customH),
          outW: Math.max(1, customW),
          outH: Math.max(1, customH),
        }
      : (CROP_PRESETS.find((p) => p.id === presetId) ?? CROP_PRESETS[2]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img || !natural) return;

    const previewMax = 520;
    const pW =
      activePreset.ratio >= 1
        ? previewMax
        : Math.max(120, Math.round(previewMax * activePreset.ratio));
    const pH =
      activePreset.ratio >= 1
        ? Math.max(120, Math.round(previewMax / activePreset.ratio))
        : previewMax;

    canvas.width = pW;
    canvas.height = pH;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#0E0D0C";
    ctx.fillRect(0, 0, pW, pH);

    const coverScale = Math.max(pW / natural.w, pH / natural.h) * zoom;
    const drawW = natural.w * coverScale;
    const drawH = natural.h * coverScale;
    const maxPanX = Math.max(0, (drawW - pW) / 2);
    const maxPanY = Math.max(0, (drawH - pH) / 2);

    const dx = (pW - drawW) / 2 + offsetX * maxPanX;
    const dy = (pH - drawH) / 2 + offsetY * maxPanY;

    ctx.drawImage(img, dx, dy, drawW, drawH);

    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 1;
    for (let i = 1; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(Math.round((pW * i) / 3) + 0.5, 0);
      ctx.lineTo(Math.round((pW * i) / 3) + 0.5, pH);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, Math.round((pH * i) / 3) + 0.5);
      ctx.lineTo(pW, Math.round((pH * i) / 3) + 0.5);
      ctx.stroke();
    }
  }, [natural, activePreset.ratio, zoom, offsetX, offsetY]);

  const handleExport = async () => {
    const img = imgRef.current;
    if (!img || !natural || !file) return;

    const outCanvas = document.createElement("canvas");
    outCanvas.width = activePreset.outW;
    outCanvas.height = activePreset.outH;
    const ctx = outCanvas.getContext("2d");
    if (!ctx) return;

    if (format === "image/jpeg") {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, activePreset.outW, activePreset.outH);
    }

    const coverScale =
      Math.max(activePreset.outW / natural.w, activePreset.outH / natural.h) *
      zoom;
    const drawW = natural.w * coverScale;
    const drawH = natural.h * coverScale;
    const maxPanX = Math.max(0, (drawW - activePreset.outW) / 2);
    const maxPanY = Math.max(0, (drawH - activePreset.outH) / 2);
    const dx = (activePreset.outW - drawW) / 2 + offsetX * maxPanX;
    const dy = (activePreset.outH - drawH) / 2 + offsetY * maxPanY;

    ctx.drawImage(img, dx, dy, drawW, drawH);

    const blob = await canvasToBlob(outCanvas, format, 0.95);
    const ext = format === "image/png" ? "png" : "jpg";
    downloadBlob(blob, `${getBaseName(file.name)}-${activePreset.id}.${ext}`);
  };

  if (!file) {
    return (
      <DropZone
        onFilesSelected={handleSelect}
        label="Seret, klik, atau tempel (Ctrl+V) foto untuk Potong & Pas Foto"
        hint="Preset Pas Foto 3×4, 4×6, Marketplace 1:1, Story 9:16, 16:9, atau Bebas"
      />
    );
  }

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      {/* Left/Center Wide Canvas */}
      <div className="flex min-w-0 flex-1 flex-col bg-[#EAE8E1] dark:bg-[#0E0D0C]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCD9D0] bg-[#F5F4F0] px-4 py-2 text-xs dark:border-[#2E2C28] dark:bg-[#141312]">
          <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums text-[#636059] dark:text-[#9E9A90]">
            <span>Asli: {natural?.w}×{natural?.h} px</span>
            <span>→</span>
            <span className="font-semibold text-[#0F766E] dark:text-[#14B8A6]">
              Output: {activePreset.outW}×{activePreset.outH} px
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              if (imgUrl) URL.revokeObjectURL(imgUrl);
              setFile(null);
              setImgUrl(null);
              setNatural(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#DCD9D0] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium hover:border-[#0F766E] dark:border-[#2E2C28] dark:bg-[#1C1B19]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Ganti Foto
          </button>
        </div>

        <div className="flex flex-1 flex-col items-center justify-center p-4 lg:p-6">
          <canvas
            ref={canvasRef}
            onWheel={(e) => {
              e.preventDefault();
              const delta = e.deltaY < 0 ? 0.1 : -0.1;
              setZoom((z) =>
                Number(Math.max(1, Math.min(3, z + delta)).toFixed(2))
              );
            }}
            onPointerDown={(e) => {
              draggingRef.current = {
                active: true,
                startX: e.clientX,
                startY: e.clientY,
                origOX: offsetX,
                origOY: offsetY,
              };
            }}
            onPointerMove={(e) => {
              if (!draggingRef.current.active) return;
              const dx = (e.clientX - draggingRef.current.startX) / 140;
              const dy = (e.clientY - draggingRef.current.startY) / 140;
              setOffsetX(
                Math.max(-1, Math.min(1, draggingRef.current.origOX + dx))
              );
              setOffsetY(
                Math.max(-1, Math.min(1, draggingRef.current.origOY + dy))
              );
            }}
            onPointerUp={() => {
              draggingRef.current.active = false;
            }}
            onPointerLeave={() => {
              draggingRef.current.active = false;
            }}
            className="max-h-[64vh] max-w-full cursor-move rounded-md border border-[#0F766E] touch-none"
          />
          <p className="mt-2.5 font-mono text-[11px] text-[#636059] dark:text-[#9E9A90]">
            Seret kanvas untuk geser posisi • Scroll untuk zoom
          </p>
        </div>
      </div>

      {/* Right Inspector */}
      <aside className="flex w-full shrink-0 flex-col justify-between border-t border-[#DCD9D0] bg-[#FFFFFF] p-4 dark:border-[#2E2C28] dark:bg-[#1C1B19] lg:w-80 xl:w-96 lg:border-t-0 lg:border-l">
        <div className="space-y-4">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#636059] dark:text-[#9E9A90]">
              Preset Rasio & Output
            </span>
            <div className="mt-2 space-y-1.5">
              {CROP_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setPresetId(p.id);
                    setOffsetX(0);
                    setOffsetY(0);
                  }}
                  className={`flex w-full items-center justify-between rounded-md border px-3 py-2 text-xs font-medium ${
                    presetId === p.id
                      ? "border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6] dark:text-[#14B8A6]"
                      : "border-[#DCD9D0] bg-[#F5F4F0] dark:border-[#2E2C28] dark:bg-[#141312]"
                  }`}
                >
                  <span>{p.label}</span>
                  <span className="font-mono text-[11px] tabular-nums">
                    {p.outW}×{p.outH}
                  </span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setPresetId("free");
                  setOffsetX(0);
                  setOffsetY(0);
                }}
                className={`flex w-full items-center justify-between rounded-md border px-3 py-2 text-xs font-medium ${
                  presetId === "free"
                    ? "border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6] dark:text-[#14B8A6]"
                    : "border-[#DCD9D0] bg-[#F5F4F0] dark:border-[#2E2C28] dark:bg-[#141312]"
                }`}
              >
                <span>Bebas (Kustom)</span>
                <span className="font-mono text-[11px] tabular-nums">
                  {customW}×{customH}
                </span>
              </button>
            </div>
          </div>

          {presetId === "free" && (
            <div className="grid grid-cols-2 gap-2 rounded-md border border-[#DCD9D0] bg-[#F5F4F0] p-2.5 dark:border-[#2E2C28] dark:bg-[#141312]">
              <div>
                <label className="text-[11px] text-[#636059] dark:text-[#9E9A90]">
                  Lebar (px)
                </label>
                <input
                  type="number"
                  min={16}
                  max={8000}
                  value={customW}
                  onChange={(e) =>
                    setCustomW(Math.max(16, Number(e.target.value) || 16))
                  }
                  className="mt-1 w-full rounded-md border border-[#DCD9D0] bg-[#FFFFFF] px-2 py-1 font-mono text-xs tabular-nums focus:border-[#0F766E] focus:outline-none dark:border-[#2E2C28] dark:bg-[#1C1B19]"
                />
              </div>
              <div>
                <label className="text-[11px] text-[#636059] dark:text-[#9E9A90]">
                  Tinggi (px)
                </label>
                <input
                  type="number"
                  min={16}
                  max={8000}
                  value={customH}
                  onChange={(e) =>
                    setCustomH(Math.max(16, Number(e.target.value) || 16))
                  }
                  className="mt-1 w-full rounded-md border border-[#DCD9D0] bg-[#FFFFFF] px-2 py-1 font-mono text-xs tabular-nums focus:border-[#0F766E] focus:outline-none dark:border-[#2E2C28] dark:bg-[#1C1B19]"
                />
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">Zoom Kanvas</span>
              <span className="font-mono tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                {Math.round(zoom * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={3}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="mt-2 h-1.5 w-full cursor-pointer accent-[#0F766E]"
            />
          </div>

          <div>
            <label className="text-xs font-medium">Format Unduhan</label>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              {(["image/jpeg", "image/png"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormat(fmt)}
                  className={`rounded-md border py-1.5 font-mono text-xs ${
                    format === fmt
                      ? "border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6] dark:text-[#14B8A6]"
                      : "border-[#DCD9D0] bg-[#F5F4F0] dark:border-[#2E2C28] dark:bg-[#141312]"
                  }`}
                >
                  {fmt === "image/jpeg" ? ".JPG" : ".PNG"}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-6 border-t border-[#DCD9D0] pt-4 dark:border-[#2E2C28]">
          <button
            type="button"
            onClick={handleExport}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-[#0F766E] px-3 py-2 font-mono text-xs font-semibold tabular-nums text-white transition-opacity hover:opacity-90"
          >
            <Download className="h-4 w-4" />
            Potong & Unduh ({activePreset.outW}×{activePreset.outH})
          </button>
        </div>
      </aside>
    </div>
  );
}
