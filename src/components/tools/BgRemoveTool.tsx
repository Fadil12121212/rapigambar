"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Download,
  Eraser,
  Loader2,
  Paintbrush,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  Wand2,
} from "lucide-react";
import { DropZone } from "@/components/DropZone";
import {
  canvasToBlob,
  downloadBlob,
  formatBytes,
  getBaseName,
  loadImageFromFile,
  loadImageFromUrl,
} from "@/lib/image-utils";
import { refineForegroundCanvas } from "@/lib/mask-refine";
import { runRmbg14 } from "@/lib/rmbg-engine";
import { useClipboardPaste } from "@/lib/use-clipboard-paste";

type BgOption = "transparent" | "#FFFFFF" | "#DB1514" | "#0052B4" | "custom";
type ModelQuality = "rmbg-1.4" | "isnet" | "isnet_quint8";
type EditMode = "compare" | "erase" | "restore" | "magic";

export function BgRemoveTool() {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [sourceDims, setSourceDims] = useState<{ w: number; h: number } | null>(
    null
  );
  const [hasResult, setHasResult] = useState(false);
  const [resultVersion, setResultVersion] = useState(0);
  const [modelQuality, setModelQuality] = useState<ModelQuality>("rmbg-1.4");
  const [shrinkPx, setShrinkPx] = useState<number>(1.2);
  const [alphaContrast, setAlphaContrast] = useState<number>(45);
  const [editMode, setEditMode] = useState<EditMode>("compare");
  const [brushSize, setBrushSize] = useState<number>(24);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(
    null
  );

  const [isProcessing, setIsProcessing] = useState(false);
  const [progressText, setProgressText] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sliderPos, setSliderPos] = useState<number>(50);
  const [bgOption, setBgOption] = useState<BgOption>("transparent");
  const [customColor, setCustomColor] = useState<string>("#0F766E");

  const sourceImgRef = useRef<HTMLImageElement | null>(null);
  const rawAiCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const editedAlphaCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const compareCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const brushCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef<boolean>(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    return () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    };
  }, [sourceUrl]);

  const activeBgColor =
    bgOption === "transparent"
      ? null
      : bgOption === "custom"
        ? customColor
        : bgOption;

  const buildComposedCanvas = useCallback(
    (backgroundColor: string | null): HTMLCanvasElement | null => {
      const srcImg = sourceImgRef.current;
      const alphaCanvas = editedAlphaCanvasRef.current;
      if (!srcImg || !alphaCanvas) return null;

      const fgCanvas = refineForegroundCanvas(srcImg, alphaCanvas, {
        shrinkPx,
        alphaContrast,
      });
      if (!fgCanvas) return null;

      if (!backgroundColor) {
        return fgCanvas;
      }

      const w = fgCanvas.width;
      const h = fgCanvas.height;
      const out = document.createElement("canvas");
      out.width = w;
      out.height = h;
      const outCtx = out.getContext("2d");
      if (!outCtx) return fgCanvas;
      outCtx.fillStyle = backgroundColor;
      outCtx.fillRect(0, 0, w, h);
      outCtx.drawImage(fgCanvas, 0, 0);
      return out;
    },
    [shrinkPx, alphaContrast]
  );

  const drawToTargetCanvas = useCallback(
    (target: HTMLCanvasElement | null) => {
      if (!target) return;
      const composed = buildComposedCanvas(null);
      if (!composed) return;
      target.width = composed.width;
      target.height = composed.height;
      const ctx = target.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, target.width, target.height);
      ctx.drawImage(composed, 0, 0);
    },
    [buildComposedCanvas]
  );

  useEffect(() => {
    if (!hasResult) return;
    if (editMode === "compare") {
      drawToTargetCanvas(compareCanvasRef.current);
    } else {
      drawToTargetCanvas(brushCanvasRef.current);
    }
  }, [hasResult, resultVersion, editMode, shrinkPx, alphaContrast, drawToTargetCanvas]);

  const handleSelectFile = useCallback(
    async (files: File[]) => {
      const file = files[0];
      if (!file) return;
      setErrorMsg(null);
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
      setHasResult(false);
      setEditMode("compare");
      setSliderPos(50);

      try {
        const { img, objectUrl } = await loadImageFromFile(file);
        sourceImgRef.current = img;
        setSourceFile(file);
        setSourceUrl(objectUrl);
        setSourceDims({ w: img.naturalWidth, h: img.naturalHeight });
      } catch {
        setErrorMsg("Gagal membaca berkas gambar.");
      }
    },
    [sourceUrl]
  );

  useClipboardPaste(handleSelectFile);

  const runRemoval = async (modelOverride?: ModelQuality) => {
    if (!sourceFile || !sourceUrl) return;
    const activeModel = modelOverride ?? modelQuality;
    setIsProcessing(true);
    setErrorMsg(null);
    setProgressText(
      activeModel === "rmbg-1.4"
        ? "Memuat model Studio Potret (RMBG-1.4)..."
        : activeModel === "isnet"
          ? "Memuat model presisi tinggi (isnet)..."
          : "Memuat model cepat (isnet_quint8)..."
    );

    try {
      let rawCanvas: HTMLCanvasElement;

      if (activeModel === "rmbg-1.4") {
        rawCanvas = await runRmbg14(sourceUrl, (status) => {
          setProgressText(status);
        });
      } else {
        const { removeBackground } = await import("@imgly/background-removal");
        const blob = await removeBackground(sourceFile, {
          model: activeModel,
          progress: (key: string, current: number, total: number) => {
            if (total > 0) {
              const pct = Math.min(100, Math.round((current / total) * 100));
              const label = key.includes("fetch")
                ? "Mengunduh model AI lokal"
                : "Memproses segmentasi";
              setProgressText(`${label} (${pct}%)`);
            }
          },
          output: {
            format: "image/png",
            quality: 1,
          },
        });

        const url = URL.createObjectURL(blob);
        const aiImg = await loadImageFromUrl(url);
        URL.revokeObjectURL(url);

        rawCanvas = document.createElement("canvas");
        rawCanvas.width = aiImg.naturalWidth;
        rawCanvas.height = aiImg.naturalHeight;
        const rawCtx = rawCanvas.getContext("2d");
        if (rawCtx) rawCtx.drawImage(aiImg, 0, 0);
      }

      rawAiCanvasRef.current = rawCanvas;

      const editCanvas = document.createElement("canvas");
      editCanvas.width = rawCanvas.width;
      editCanvas.height = rawCanvas.height;
      const editCtx = editCanvas.getContext("2d");
      if (editCtx) editCtx.drawImage(rawCanvas, 0, 0);
      editedAlphaCanvasRef.current = editCanvas;

      setHasResult(true);
      setEditMode("compare");
      setResultVersion((v) => v + 1);
      setProgressText("");
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Gagal memproses gambar: ${err.message}`
          : "Terjadi kesalahan saat menghapus latar belakang."
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleModelSwitch = (nextModel: ModelQuality) => {
    if (nextModel === modelQuality) return;
    setModelQuality(nextModel);
    if (sourceFile && hasResult && !isProcessing) {
      void runRemoval(nextModel);
    }
  };

  const resetEdits = () => {
    const raw = rawAiCanvasRef.current;
    const edit = editedAlphaCanvasRef.current;
    if (!raw || !edit) return;
    const ctx = edit.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, edit.width, edit.height);
    ctx.drawImage(raw, 0, 0);
    if (editMode === "compare") {
      drawToTargetCanvas(compareCanvasRef.current);
    } else {
      drawToTargetCanvas(brushCanvasRef.current);
    }
  };

  const applyBrushStroke = (
    from: { x: number; y: number },
    to: { x: number; y: number }
  ) => {
    const display = brushCanvasRef.current;
    const edit = editedAlphaCanvasRef.current;
    const srcImg = sourceImgRef.current;
    if (!display || !edit || !srcImg) return;

    const rect = display.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const scaleX = edit.width / rect.width;
    const scaleY = edit.height / rect.height;
    const radius = Math.max(1, (brushSize / 2) * scaleX);

    const ctx = edit.getContext("2d");
    if (!ctx) return;

    const x1 = from.x * scaleX;
    const y1 = from.y * scaleY;
    const x2 = to.x * scaleX;
    const y2 = to.y * scaleY;

    const dist = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(1, Math.ceil(dist / Math.max(1, radius * 0.35)));

    ctx.save();
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const cx = x1 + (x2 - x1) * t;
      const cy = y1 + (y2 - y1) * t;

      if (editMode === "erase") {
        const grad = ctx.createRadialGradient(
          cx,
          cy,
          radius * 0.45,
          cx,
          cy,
          radius
        );
        grad.addColorStop(0, "rgba(0,0,0,1)");
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalCompositeOperation = "destination-out";
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Soft feathered restore using temporary stamp canvas
        const stampSize = Math.ceil(radius * 2) + 2;
        const stamp = document.createElement("canvas");
        stamp.width = stampSize;
        stamp.height = stampSize;
        const sCtx = stamp.getContext("2d");
        if (sCtx) {
          const half = stampSize / 2;
          const grad = sCtx.createRadialGradient(
            half,
            half,
            radius * 0.45,
            half,
            half,
            radius
          );
          grad.addColorStop(0, "rgba(0,0,0,1)");
          grad.addColorStop(1, "rgba(0,0,0,0)");
          sCtx.fillStyle = grad;
          sCtx.fillRect(0, 0, stampSize, stampSize);
          sCtx.globalCompositeOperation = "source-in";
          sCtx.drawImage(
            srcImg,
            cx - half,
            cy - half,
            stampSize,
            stampSize,
            0,
            0,
            stampSize,
            stampSize
          );
          ctx.globalCompositeOperation = "source-over";
          ctx.drawImage(stamp, cx - half, cy - half);
        }
      }
    }
    ctx.restore();
    drawToTargetCanvas(brushCanvasRef.current);
  };

  const getRelativePos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const applyMagicErase = (pos: { x: number; y: number }) => {
    const display = brushCanvasRef.current;
    const edit = editedAlphaCanvasRef.current;
    const srcImg = sourceImgRef.current;
    if (!display || !edit || !srcImg) return;

    const rect = display.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const w = edit.width;
    const h = edit.height;
    const startX = Math.max(0, Math.min(w - 1, Math.round((pos.x / rect.width) * w)));
    const startY = Math.max(0, Math.min(h - 1, Math.round((pos.y / rect.height) * h)));

    // Read original RGB for color similarity flood-fill
    const srcCanvas = document.createElement("canvas");
    srcCanvas.width = w;
    srcCanvas.height = h;
    const srcCtx = srcCanvas.getContext("2d");
    if (!srcCtx) return;
    srcCtx.drawImage(srcImg, 0, 0, w, h);
    const srcPixels = srcCtx.getImageData(0, 0, w, h).data;

    const editCtx = edit.getContext("2d");
    if (!editCtx) return;
    const editImgData = editCtx.getImageData(0, 0, w, h);
    const editPixels = editImgData.data;

    const startIdx = startY * w + startX;
    if (editPixels[startIdx * 4 + 3] === 0) return;

    const targetR = srcPixels[startIdx * 4];
    const targetG = srcPixels[startIdx * 4 + 1];
    const targetB = srcPixels[startIdx * 4 + 2];
    const maxDist = 42;

    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;
    queue[tail++] = startIdx;
    visited[startIdx] = 1;

    while (head < tail) {
      const idx = queue[head++];
      editPixels[idx * 4 + 3] = 0;

      const cx = idx % w;
      const cy = (idx - cx) / w;
      const neighbors = [
        cx > 0 ? idx - 1 : -1,
        cx < w - 1 ? idx + 1 : -1,
        cy > 0 ? idx - w : -1,
        cy < h - 1 ? idx + w : -1,
      ];

      for (let i = 0; i < 4; i++) {
        const nIdx = neighbors[i];
        if (nIdx < 0 || visited[nIdx]) continue;
        visited[nIdx] = 1;
        const np = nIdx * 4;
        if (editPixels[np + 3] < 10) continue;
        const dr = srcPixels[np] - targetR;
        const dg = srcPixels[np + 1] - targetG;
        const db = srcPixels[np + 2] - targetB;
        if (Math.sqrt(dr * dr + dg * dg + db * db) <= maxDist) {
          queue[tail++] = nIdx;
        }
      }
    }

    editCtx.putImageData(editImgData, 0, 0);
    drawToTargetCanvas(brushCanvasRef.current);
  };

  const handleDownload = async () => {
    if (!sourceFile) return;
    const composed = buildComposedCanvas(activeBgColor);
    if (!composed) return;
    try {
      const blob = await canvasToBlob(composed, "image/png", 1);
      const baseName = getBaseName(sourceFile.name);
      downloadBlob(
        blob,
        `${baseName}-${activeBgColor ? "bg" : "nobg"}.png`
      );
    } catch {
      setErrorMsg("Gagal mengekspor hasil PNG.");
    }
  };

  const resetAll = () => {
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    sourceImgRef.current = null;
    rawAiCanvasRef.current = null;
    editedAlphaCanvasRef.current = null;
    setSourceFile(null);
    setSourceUrl(null);
    setSourceDims(null);
    setHasResult(false);
    setErrorMsg(null);
    setEditMode("compare");
  };

  const isLowRes =
    sourceDims !== null && (sourceDims.w < 400 || sourceDims.h < 400);

  if (!sourceFile) {
    return (
      <DropZone
        onFilesSelected={handleSelectFile}
        label="Seret, klik, atau tempel (Ctrl+V) foto untuk Hapus Background HD"
        hint="JPG, PNG, WebP — Segmentasi ONNX/WASM 100% di Browser"
      />
    );
  }

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      {/* Left/Center Full-Canvas Area */}
      <div className="flex min-w-0 flex-1 flex-col bg-[#EAE8E1] dark:bg-[#0E0D0C]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCD9D0] bg-[#F5F4F0] px-4 py-2 text-xs dark:border-[#2E2C28] dark:bg-[#141312]">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="max-w-[200px] truncate font-medium text-[#181715] dark:text-[#F4F2ED]">
              {sourceFile.name}
            </span>
            {sourceDims && (
              <span className="rounded-md border border-[#DCD9D0] bg-[#FFFFFF] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[#636059] dark:border-[#2E2C28] dark:bg-[#1C1B19] dark:text-[#9E9A90]">
                {sourceDims.w}×{sourceDims.h} px
              </span>
            )}
            <span className="font-mono text-[11px] tabular-nums text-[#636059] dark:text-[#9E9A90]">
              {formatBytes(sourceFile.size)}
            </span>
          </div>
          <button
            type="button"
            onClick={resetAll}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#DCD9D0] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#181715] hover:border-[#0F766E] dark:border-[#2E2C28] dark:bg-[#1C1B19] dark:text-[#F4F2ED] dark:hover:border-[#14B8A6]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Ganti Foto
          </button>
        </div>

        {isLowRes && (
          <div className="flex items-center gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-[11px] text-amber-800 dark:text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>
              Resolusi gambar rendah (
              <span className="font-mono tabular-nums">
                {sourceDims.w}×{sourceDims.h} px
              </span>
              , di bawah <span className="font-mono tabular-nums">400 px</span>):
              tepi potongan dapat tampak bergerigi.
            </span>
          </div>
        )}

        {/* Quick Inline Canvas Edit Toolbar (always visible after segmentation) */}
        {hasResult && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCD9D0] bg-[#FFFFFF] px-3 py-1.5 text-xs dark:border-[#2E2C28] dark:bg-[#1C1B19]">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  ["compare", "Geser", SlidersHorizontal],
                  ["magic", "Hapus Area", Wand2],
                  ["erase", "Kuas Hapus", Eraser],
                  ["restore", "Pulihkan", Paintbrush],
                ] as const
              ).map(([modeId, label, Icon]) => (
                <button
                  key={modeId}
                  type="button"
                  onClick={() => setEditMode(modeId)}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    editMode === modeId
                      ? "border-[#0F766E] bg-[#0F766E] text-white"
                      : "border-[#DCD9D0] bg-[#F5F4F0] text-[#181715] hover:border-[#0F766E] dark:border-[#2E2C28] dark:bg-[#141312] dark:text-[#F4F2ED]"
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2.5">
              {(editMode === "erase" || editMode === "restore") && (
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-[#636059] dark:text-[#9E9A90]">
                    Kuas
                  </span>
                  <input
                    type="range"
                    min={5}
                    max={80}
                    step={1}
                    value={brushSize}
                    onChange={(e) => setBrushSize(Number(e.target.value))}
                    className="h-1.5 w-20 cursor-pointer accent-[#0F766E]"
                    aria-label="Ukuran kuas"
                  />
                  <span className="w-10 font-mono text-[11px] tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                    {brushSize} px
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={resetEdits}
                className="inline-flex items-center gap-1 rounded-md border border-[#DCD9D0] bg-[#F5F4F0] px-2 py-1 text-[11px] font-medium text-[#636059] hover:border-[#0F766E] hover:text-[#0F766E] dark:border-[#2E2C28] dark:bg-[#141312] dark:text-[#9E9A90] dark:hover:text-[#14B8A6]"
              >
                <Undo2 className="h-3 w-3" />
                Reset
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-1 flex-col items-center justify-center p-3 lg:p-5">
          {hasResult && editMode !== "compare" ? (
            <div className="flex w-full max-w-4xl flex-col items-center gap-2">
              <div
                className={`relative flex max-h-[64vh] items-center justify-center overflow-hidden rounded-lg border border-[#DCD9D0] dark:border-[#2E2C28] ${
                  activeBgColor ? "" : "studio-checkerboard"
                }`}
                style={
                  activeBgColor ? { backgroundColor: activeBgColor } : undefined
                }
              >
                <canvas
                  ref={brushCanvasRef}
                  onPointerEnter={(e) => setCursorPos(getRelativePos(e))}
                  onPointerLeave={() => {
                    setCursorPos(null);
                    isDrawingRef.current = false;
                    lastPointRef.current = null;
                  }}
                  onPointerDown={(e) => {
                    const pos = getRelativePos(e);
                    if (editMode === "magic") {
                      applyMagicErase(pos);
                      return;
                    }
                    isDrawingRef.current = true;
                    lastPointRef.current = pos;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    applyBrushStroke(pos, pos);
                  }}
                  onPointerMove={(e) => {
                    const pos = getRelativePos(e);
                    setCursorPos(pos);
                    if (
                      editMode === "magic" ||
                      !isDrawingRef.current ||
                      !lastPointRef.current
                    )
                      return;
                    applyBrushStroke(lastPointRef.current, pos);
                    lastPointRef.current = pos;
                  }}
                  onPointerUp={(e) => {
                    isDrawingRef.current = false;
                    lastPointRef.current = null;
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                  }}
                  className={`max-h-[64vh] max-w-full object-contain touch-none ${
                    editMode === "magic" ? "cursor-crosshair" : "cursor-none"
                  }`}
                />

                {cursorPos && editMode !== "magic" && (
                  <div
                    className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border ${
                      editMode === "erase"
                        ? "border-red-500 bg-red-500/15"
                        : "border-[#0F766E] bg-[#0F766E]/15"
                    }`}
                    style={{
                      left: cursorPos.x,
                      top: cursorPos.y,
                      width: brushSize,
                      height: brushSize,
                    }}
                  />
                )}
              </div>
              <p className="font-mono text-[11px] text-[#636059] dark:text-[#9E9A90]">
                {editMode === "magic"
                  ? "Mode Hapus Area: klik 1× pada bagian putih/latar tersisa untuk menghapusnya"
                  : editMode === "erase"
                    ? "Mode Kuas Hapus: sapu area sisa latar untuk menghapus"
                    : "Mode Kuas Pulihkan: sapu area subjek untuk mengembalikan piksel asli"}
              </p>
            </div>
          ) : hasResult && sourceUrl ? (
            <div className="flex w-full max-w-4xl flex-col gap-2.5">
              <div
                className={`relative flex h-[52vh] min-h-[300px] w-full items-center justify-center overflow-hidden rounded-lg border border-[#DCD9D0] dark:border-[#2E2C28] lg:h-[60vh] ${
                  activeBgColor ? "" : "studio-checkerboard"
                }`}
                style={
                  activeBgColor ? { backgroundColor: activeBgColor } : undefined
                }
              >
                <canvas
                  ref={compareCanvasRef}
                  className="max-h-full max-w-full object-contain select-none"
                />

                <div
                  className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden bg-[#EAE8E1] dark:bg-[#0E0D0C]"
                  style={{
                    clipPath: `inset(0 ${100 - sliderPos}% 0 0)`,
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={sourceUrl}
                    alt="Foto asli"
                    className="max-h-full max-w-full object-contain select-none"
                  />
                </div>

                <div
                  className="pointer-events-none absolute inset-y-0 w-px bg-[#181715] dark:bg-[#F4F2ED]"
                  style={{ left: `${sliderPos}%` }}
                >
                  <div className="absolute top-1/2 left-1/2 flex h-7 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-md border border-[#DCD9D0] bg-[#FFFFFF] font-mono text-[10px] font-semibold text-[#181715] dark:border-[#2E2C28] dark:bg-[#1C1B19] dark:text-[#F4F2ED]">
                    |
                  </div>
                </div>

                <span className="pointer-events-none absolute top-2.5 left-2.5 rounded-md border border-[#DCD9D0] bg-[#FFFFFF]/90 px-2 py-0.5 font-mono text-[10px] uppercase dark:border-[#2E2C28] dark:bg-[#1C1B19]/90">
                  Sebelum
                </span>
                <span className="pointer-events-none absolute top-2.5 right-2.5 rounded-md border border-[#0F766E]/40 bg-[#FFFFFF]/90 px-2 py-0.5 font-mono text-[10px] uppercase text-[#0F766E] dark:border-[#14B8A6]/40 dark:bg-[#1C1B19]/90 dark:text-[#14B8A6]">
                  Sesudah
                </span>

                {isProcessing && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#F5F4F0]/90 dark:bg-[#141312]/90">
                    <Loader2 className="h-5 w-5 animate-spin text-[#0F766E] dark:text-[#14B8A6]" />
                    <p className="font-mono text-xs font-medium tabular-nums">
                      {progressText || "Memproses..."}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-3 rounded-md border border-[#DCD9D0] bg-[#FFFFFF] px-3 py-2 dark:border-[#2E2C28] dark:bg-[#1C1B19]">
                <span className="font-mono text-[11px] text-[#636059] dark:text-[#9E9A90]">
                  Geser Perbandingan
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={sliderPos}
                  onChange={(e) => setSliderPos(Number(e.target.value))}
                  className="h-1.5 flex-1 cursor-pointer accent-[#0F766E]"
                  aria-label="Slider perbandingan sebelum dan sesudah"
                />
                <span className="w-10 text-right font-mono text-xs tabular-nums">
                  {sliderPos}%
                </span>
              </div>
            </div>
          ) : (
            <div className="relative flex h-[62vh] min-h-[340px] w-full max-w-4xl items-center justify-center overflow-hidden rounded-lg border border-[#DCD9D0] studio-checkerboard dark:border-[#2E2C28]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={sourceUrl ?? ""}
                alt="Pratinjau foto asli"
                className="max-h-full max-w-full object-contain"
              />
              {isProcessing && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#F5F4F0]/90 dark:bg-[#141312]/90">
                  <Loader2 className="h-5 w-5 animate-spin text-[#0F766E] dark:text-[#14B8A6]" />
                  <p className="font-mono text-xs font-medium tabular-nums">
                    {progressText || "Memproses..."}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right Inspector Panel */}
      <aside className="flex w-full shrink-0 flex-col justify-between border-t border-[#DCD9D0] bg-[#FFFFFF] p-4 dark:border-[#2E2C28] dark:bg-[#1C1B19] lg:w-80 xl:w-96 lg:border-t-0 lg:border-l">
        <div className="space-y-4">
          {/* Model Precision */}
          <div>
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#636059] dark:text-[#9E9A90]">
              Segmentasi Subjek
            </h2>
            <div className="mt-2 space-y-1.5">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => handleModelSwitch("rmbg-1.4")}
                className={`flex w-full min-w-0 items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-left text-xs transition-colors disabled:opacity-50 ${
                  modelQuality === "rmbg-1.4"
                    ? "border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6] dark:text-[#14B8A6]"
                    : "border-[#DCD9D0] bg-[#F5F4F0] dark:border-[#2E2C28] dark:bg-[#141312]"
                }`}
              >
                <div className="min-w-0">
                  <span className="block truncate font-semibold">
                    Studio Potret (Rekomendasi)
                  </span>
                  <span className="block truncate font-mono text-[10px] opacity-80">
                    briaai/RMBG-1.4 • Rambut & Bahu
                  </span>
                </div>
                <span className="shrink-0 rounded border border-current px-1.5 py-0.5 font-mono text-[9px] uppercase">
                  PRO
                </span>
              </button>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => handleModelSwitch("isnet_quint8")}
                  className={`min-w-0 rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors disabled:opacity-50 ${
                    modelQuality === "isnet_quint8"
                      ? "border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6] dark:text-[#14B8A6]"
                      : "border-[#DCD9D0] bg-[#F5F4F0] dark:border-[#2E2C28] dark:bg-[#141312]"
                  }`}
                >
                  <span className="block truncate font-medium">Cepat</span>
                  <span className="block truncate font-mono text-[10px] opacity-80">
                    isnet_quint8
                  </span>
                </button>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => handleModelSwitch("isnet")}
                  className={`min-w-0 rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors disabled:opacity-50 ${
                    modelQuality === "isnet"
                      ? "border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6] dark:text-[#14B8A6]"
                      : "border-[#DCD9D0] bg-[#F5F4F0] dark:border-[#2E2C28] dark:bg-[#141312]"
                  }`}
                >
                  <span className="block truncate font-medium">
                    Presisi Tinggi
                  </span>
                  <span className="block truncate font-mono text-[10px] opacity-80">
                    isnet
                  </span>
                </button>
              </div>
            </div>
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => void runRemoval()}
              className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-md bg-[#0F766E] px-3 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Memproses WASM...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  {hasResult ? "Proses Ulang HD" : "Hapus Background HD"}
                </>
              )}
            </button>
          </div>

          {/* Precision Anti-Halo Mask Controls + Manual Brush */}
          {hasResult && (
            <div className="space-y-3 border-t border-[#DCD9D0] pt-3.5 dark:border-[#2E2C28]">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#636059] dark:text-[#9E9A90]">
                  Pemrosesan Masker
                </span>
                <span className="inline-flex items-center gap-1 rounded-md border border-[#0F766E]/30 bg-[#0F766E]/10 px-1.5 py-0.5 font-mono text-[10px] text-[#0F766E] dark:border-[#14B8A6]/30 dark:text-[#14B8A6]">
                  <ShieldCheck className="h-3 w-3" />
                  Anti-Halo
                </span>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">Kikis Tepi</span>
                  <span className="font-mono tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                    {shrinkPx.toFixed(1)} px
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={4}
                  step={0.1}
                  value={shrinkPx}
                  onChange={(e) => setShrinkPx(Number(e.target.value))}
                  className="mt-1.5 h-1.5 w-full cursor-pointer accent-[#0F766E]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">Ketajaman Tepi</span>
                  <span className="font-mono tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                    {alphaContrast}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={alphaContrast}
                  onChange={(e) => setAlphaContrast(Number(e.target.value))}
                  className="mt-1.5 h-1.5 w-full cursor-pointer accent-[#0F766E]"
                />
              </div>

              <div className="border-t border-[#DCD9D0] pt-3 dark:border-[#2E2C28]">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#636059] dark:text-[#9E9A90]">
                    Kuas Koreksi Manual
                  </span>
                  <button
                    type="button"
                    onClick={resetEdits}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#636059] hover:text-[#0F766E] dark:text-[#9E9A90] dark:hover:text-[#14B8A6]"
                  >
                    <Undo2 className="h-3 w-3" />
                    Reset Koreksi
                  </button>
                </div>

                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditMode("compare")}
                    className={`flex items-center justify-center gap-1.5 rounded-md border px-2 py-2 text-[11px] font-medium ${
                      editMode === "compare"
                        ? "border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6] dark:text-[#14B8A6]"
                        : "border-[#DCD9D0] bg-[#F5F4F0] dark:border-[#2E2C28] dark:bg-[#141312]"
                    }`}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    <span>Geser</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditMode("magic")}
                    className={`flex items-center justify-center gap-1.5 rounded-md border px-2 py-2 text-[11px] font-medium ${
                      editMode === "magic"
                        ? "border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6] dark:text-[#14B8A6]"
                        : "border-[#DCD9D0] bg-[#F5F4F0] dark:border-[#2E2C28] dark:bg-[#141312]"
                    }`}
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    <span>Hapus Area</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditMode("erase")}
                    className={`flex items-center justify-center gap-1.5 rounded-md border px-2 py-2 text-[11px] font-medium ${
                      editMode === "erase"
                        ? "border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6] dark:text-[#14B8A6]"
                        : "border-[#DCD9D0] bg-[#F5F4F0] dark:border-[#2E2C28] dark:bg-[#141312]"
                    }`}
                  >
                    <Eraser className="h-3.5 w-3.5" />
                    <span>Kuas Hapus</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditMode("restore")}
                    className={`flex items-center justify-center gap-1.5 rounded-md border px-2 py-2 text-[11px] font-medium ${
                      editMode === "restore"
                        ? "border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6] dark:text-[#14B8A6]"
                        : "border-[#DCD9D0] bg-[#F5F4F0] dark:border-[#2E2C28] dark:bg-[#141312]"
                    }`}
                  >
                    <Paintbrush className="h-3.5 w-3.5" />
                    <span>Pulihkan</span>
                  </button>
                </div>

                {(editMode === "erase" || editMode === "restore") && (
                  <div className="mt-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">Ukuran Kuas</span>
                      <span className="font-mono tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                        {brushSize} px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={80}
                      step={1}
                      value={brushSize}
                      onChange={(e) => setBrushSize(Number(e.target.value))}
                      className="mt-1.5 h-1.5 w-full cursor-pointer accent-[#0F766E]"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Background Replacement */}
          <div className="border-t border-[#DCD9D0] pt-3.5 dark:border-[#2E2C28]">
            <h3 className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#636059] dark:text-[#9E9A90]">
              Latar Pengganti
            </h3>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { id: "transparent" as const, label: "Transparan", swatch: null },
                { id: "#FFFFFF" as const, label: "Putih", swatch: "#FFFFFF" },
                { id: "#DB1514" as const, label: "Merah Pas Foto", swatch: "#DB1514" },
                { id: "#0052B4" as const, label: "Biru Pas Foto", swatch: "#0052B4" },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setBgOption(item.id)}
                  className={`flex items-center gap-2 rounded-md border px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                    bgOption === item.id
                      ? "border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6] dark:text-[#14B8A6]"
                      : "border-[#DCD9D0] bg-[#F5F4F0] dark:border-[#2E2C28] dark:bg-[#141312]"
                  }`}
                >
                  <span
                    className={`h-3.5 w-3.5 shrink-0 rounded-sm border border-[#DCD9D0] dark:border-[#2E2C28] ${
                      item.swatch ? "" : "studio-checkerboard"
                    }`}
                    style={
                      item.swatch ? { backgroundColor: item.swatch } : undefined
                    }
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              ))}
            </div>

            <div className="mt-2 flex items-center justify-between rounded-md border border-[#DCD9D0] bg-[#F5F4F0] px-2.5 py-1.5 dark:border-[#2E2C28] dark:bg-[#141312]">
              <button
                type="button"
                onClick={() => setBgOption("custom")}
                className={`text-xs font-medium ${
                  bgOption === "custom"
                    ? "text-[#0F766E] dark:text-[#14B8A6]"
                    : ""
                }`}
              >
                Warna Kustom
              </button>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] uppercase tabular-nums text-[#636059] dark:text-[#9E9A90]">
                  {customColor}
                </span>
                <input
                  type="color"
                  value={customColor}
                  onChange={(e) => {
                    setCustomColor(e.target.value);
                    setBgOption("custom");
                  }}
                  className="h-6 w-7 cursor-pointer rounded-md border border-[#DCD9D0] bg-transparent p-0 dark:border-[#2E2C28]"
                  aria-label="Pilih warna latar kustom"
                />
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-md border border-red-500/40 bg-red-500/10 p-2.5 text-xs text-red-600 dark:text-red-400">
              {errorMsg}
            </div>
          )}
        </div>

        <div className="mt-5 border-t border-[#DCD9D0] pt-4 dark:border-[#2E2C28]">
          <button
            type="button"
            disabled={!hasResult}
            onClick={handleDownload}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-[#181715] px-3 py-2 text-xs font-semibold text-[#F4F2ED] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-[#F4F2ED] dark:text-[#181715]"
          >
            <Download className="h-4 w-4" />
            Unduh PNG Resolusi Penuh
          </button>
        </div>
      </aside>
    </div>
  );
}
