"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download, RotateCcw } from "lucide-react";
import { DropZone } from "@/components/DropZone";
import {
  canvasToBlob,
  downloadBlob,
  getBaseName,
  loadImageFromFile,
} from "@/lib/image-utils";

interface CropPreset {
  id: string;
  label: string;
  ratio: number; // width / height
  outW: number;
  outH: number;
}

const CROP_PRESETS: CropPreset[] = [
  { id: "3x4", label: "Pas Foto 3×4", ratio: 3 / 4, outW: 600, outH: 800 },
  { id: "4x6", label: "Pas Foto 4×6", ratio: 4 / 6, outW: 800, outH: 1200 },
  {
    id: "1x1",
    label: "Marketplace 1:1",
    ratio: 1,
    outW: 1080,
    outH: 1080,
  },
  {
    id: "9x16",
    label: "Story / Reels 9:16",
    ratio: 9 / 16,
    outW: 1080,
    outH: 1920,
  },
  {
    id: "16x9",
    label: "Thumbnail 16:9",
    ratio: 16 / 9,
    outW: 1920,
    outH: 1080,
  },
];

export function CropTool() {
  const [file, setFile] = useState<File | null>(null);
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [preset, setPreset] = useState<CropPreset>(CROP_PRESETS[2]);
  const [zoom, setZoom] = useState<number>(1);
  const [offsetX, setOffsetX] = useState<number>(0); // -1 to 1
  const [offsetY, setOffsetY] = useState<number>(0); // -1 to 1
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

  const handleSelect = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    if (imgUrl) URL.revokeObjectURL(imgUrl);
    const { img, objectUrl } = await loadImageFromFile(f);
    imgRef.current = img;
    setFile(f);
    setImgUrl(objectUrl);
    setNatural({ w: img.naturalWidth, h: img.naturalHeight });
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img || !natural) return;

    const previewMax = 460;
    const pW =
      preset.ratio >= 1 ? previewMax : Math.round(previewMax * preset.ratio);
    const pH =
      preset.ratio >= 1 ? Math.round(previewMax / preset.ratio) : previewMax;

    canvas.width = pW;
    canvas.height = pH;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#18181B";
    ctx.fillRect(0, 0, pW, pH);

    // Base cover scale
    const coverScale = Math.max(pW / natural.w, pH / natural.h) * zoom;
    const drawW = natural.w * coverScale;
    const drawH = natural.h * coverScale;
    const maxPanX = Math.max(0, (drawW - pW) / 2);
    const maxPanY = Math.max(0, (drawH - pH) / 2);

    const dx = (pW - drawW) / 2 + offsetX * maxPanX;
    const dy = (pH - drawH) / 2 + offsetY * maxPanY;

    ctx.drawImage(img, dx, dy, drawW, drawH);

    // Rule of thirds grid
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 1;
    for (let i = 1; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo((pW * i) / 3, 0);
      ctx.lineTo((pW * i) / 3, pH);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, (pH * i) / 3);
      ctx.lineTo(pW, (pH * i) / 3);
      ctx.stroke();
    }
  }, [natural, preset, zoom, offsetX, offsetY]);

  const handleExport = async () => {
    const img = imgRef.current;
    if (!img || !natural || !file) return;

    const outCanvas = document.createElement("canvas");
    outCanvas.width = preset.outW;
    outCanvas.height = preset.outH;
    const ctx = outCanvas.getContext("2d");
    if (!ctx) return;

    if (format === "image/jpeg") {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, preset.outW, preset.outH);
    }

    const coverScale =
      Math.max(preset.outW / natural.w, preset.outH / natural.h) * zoom;
    const drawW = natural.w * coverScale;
    const drawH = natural.h * coverScale;
    const maxPanX = Math.max(0, (drawW - preset.outW) / 2);
    const maxPanY = Math.max(0, (drawH - preset.outH) / 2);
    const dx = (preset.outW - drawW) / 2 + offsetX * maxPanX;
    const dy = (preset.outH - drawH) / 2 + offsetY * maxPanY;

    ctx.drawImage(img, dx, dy, drawW, drawH);

    const blob = await canvasToBlob(outCanvas, format, 0.95);
    const ext = format === "image/png" ? "png" : "jpg";
    downloadBlob(blob, `${getBaseName(file.name)}-${preset.id}.${ext}`);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      {!file ? (
        <DropZone
          onFilesSelected={handleSelect}
          label="Pilih foto untuk dipotong sesuai preset Pas Foto atau Marketplace"
          hint="Geser posisi & atur zoom secara presisi. Output siap unggah."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <div className="flex flex-col items-center justify-center rounded-md border border-[#E4E4E7] bg-[#FFFFFF] p-4 dark:border-[#27272A] dark:bg-[#111113]">
            <div className="mb-3 flex w-full items-center justify-between border-b border-[#E4E4E7] pb-2.5 text-xs dark:border-[#27272A]">
              <span className="font-mono tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                Target Output: {preset.outW}×{preset.outH} px ({preset.label})
              </span>
              <button
                type="button"
                onClick={() => {
                  if (imgUrl) URL.revokeObjectURL(imgUrl);
                  setFile(null);
                  setImgUrl(null);
                  setNatural(null);
                }}
                className="inline-flex items-center gap-1 rounded border border-[#E4E4E7] px-2 py-1 text-xs hover:border-[#059669] dark:border-[#27272A]"
              >
                <RotateCcw className="h-3 w-3" />
                Ganti Foto
              </button>
            </div>

            <canvas
              ref={canvasRef}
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
              className="max-h-[480px] max-w-full cursor-move rounded border border-[#059669]/60 touch-none"
            />
            <p className="mt-2 text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
              Seret gambar di dalam bingkai untuk menyesuaikan posisi subjek.
            </p>
          </div>

          <div className="space-y-4 rounded-md border border-[#E4E4E7] bg-[#FFFFFF] p-4 dark:border-[#27272A] dark:bg-[#111113]">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#A1A1AA]">
                Preset Ukuran
              </span>
              <div className="mt-2 space-y-1.5">
                {CROP_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setPreset(p);
                      setOffsetX(0);
                      setOffsetY(0);
                    }}
                    className={`flex w-full items-center justify-between rounded border px-3 py-2 text-xs font-medium ${
                      preset.id === p.id
                        ? "border-[#059669] bg-[#059669]/10 text-[#059669]"
                        : "border-[#E4E4E7] bg-[#FAFAFA] dark:border-[#27272A] dark:bg-[#09090B]"
                    }`}
                  >
                    <span>{p.label}</span>
                    <span className="font-mono text-[11px] tabular-nums">
                      {p.outW}×{p.outH}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium">Zoom</span>
                <span className="font-mono tabular-nums text-[#059669]">
                  {zoom.toFixed(2)}×
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="mt-2 h-1.5 w-full cursor-pointer accent-[#059669]"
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
                    className={`rounded border py-1.5 font-mono text-xs ${
                      format === fmt
                        ? "border-[#059669] bg-[#059669]/10 text-[#059669]"
                        : "border-[#E4E4E7] bg-[#FAFAFA] dark:border-[#27272A] dark:bg-[#09090B]"
                    }`}
                  >
                    {fmt === "image/jpeg" ? ".JPG" : ".PNG"}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleExport}
              className="flex w-full items-center justify-center gap-2 rounded bg-[#059669] px-3 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            >
              <Download className="h-4 w-4" />
              Potong & Unduh ({preset.outW}×{preset.outH})
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
