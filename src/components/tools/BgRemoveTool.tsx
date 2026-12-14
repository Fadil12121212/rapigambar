"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Loader2, RotateCcw, Sparkles } from "lucide-react";
import { DropZone } from "@/components/DropZone";
import {
  canvasToBlob,
  downloadBlob,
  formatBytes,
  getBaseName,
  loadImageFromFile,
  loadImageFromUrl,
} from "@/lib/image-utils";
import { useClipboardPaste } from "@/lib/use-clipboard-paste";

type BgOption = "transparent" | "#FFFFFF" | "#DB1514" | "#0052B4" | "custom";

export function BgRemoveTool() {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [sourceDims, setSourceDims] = useState<{ w: number; h: number } | null>(
    null
  );
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressText, setProgressText] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sliderPos, setSliderPos] = useState<number>(50);
  const [bgOption, setBgOption] = useState<BgOption>("transparent");
  const [customColor, setCustomColor] = useState<string>("#0F766E");

  useEffect(() => {
    return () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
      if (resultUrl) URL.revokeObjectURL(resultUrl);
    };
  }, [sourceUrl, resultUrl]);

  const handleSelectFile = useCallback(
    async (files: File[]) => {
      const file = files[0];
      if (!file) return;
      setErrorMsg(null);
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
      if (resultUrl) URL.revokeObjectURL(resultUrl);
      setResultBlob(null);
      setResultUrl(null);
      setSliderPos(50);

      try {
        const { img, objectUrl } = await loadImageFromFile(file);
        setSourceFile(file);
        setSourceUrl(objectUrl);
        setSourceDims({ w: img.naturalWidth, h: img.naturalHeight });
      } catch {
        setErrorMsg("Gagal membaca berkas gambar.");
      }
    },
    [sourceUrl, resultUrl]
  );

  useClipboardPaste(handleSelectFile);

  const runRemoval = async () => {
    if (!sourceFile) return;
    setIsProcessing(true);
    setErrorMsg(null);
    setProgressText("Memuat model segmentasi WASM...");

    try {
      const { removeBackground } = await import("@imgly/background-removal");
      const blob = await removeBackground(sourceFile, {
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

      if (resultUrl) URL.revokeObjectURL(resultUrl);
      const url = URL.createObjectURL(blob);
      setResultBlob(blob);
      setResultUrl(url);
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

  const activeBgColor =
    bgOption === "transparent"
      ? null
      : bgOption === "custom"
        ? customColor
        : bgOption;

  const handleDownload = async () => {
    if (!resultBlob || !resultUrl || !sourceFile) return;
    const baseName = getBaseName(sourceFile.name);

    if (!activeBgColor) {
      downloadBlob(resultBlob, `${baseName}-nobg.png`);
      return;
    }

    try {
      const img = await loadImageFromUrl(resultUrl);
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.fillStyle = activeBgColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      const composed = await canvasToBlob(canvas, "image/png", 1);
      downloadBlob(composed, `${baseName}-bg.png`);
    } catch {
      setErrorMsg("Gagal merender latar warna solid.");
    }
  };

  const resetAll = () => {
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    setSourceFile(null);
    setSourceUrl(null);
    setSourceDims(null);
    setResultBlob(null);
    setResultUrl(null);
    setErrorMsg(null);
  };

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
          <div className="flex items-center gap-3">
            <span className="max-w-[220px] truncate font-medium text-[#181715] dark:text-[#F4F2ED]">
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

        <div className="flex flex-1 flex-col items-center justify-center p-4 lg:p-6">
          {resultUrl && sourceUrl ? (
            <div className="flex w-full max-w-4xl flex-col gap-3">
              <div
                className={`relative flex h-[60vh] min-h-[340px] w-full items-center justify-center overflow-hidden rounded-lg border border-[#DCD9D0] dark:border-[#2E2C28] ${
                  activeBgColor ? "" : "studio-checkerboard"
                }`}
                style={
                  activeBgColor ? { backgroundColor: activeBgColor } : undefined
                }
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={resultUrl}
                  alt="Hasil tanpa background"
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
        <div className="space-y-5">
          <div>
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#636059] dark:text-[#9E9A90]">
              Segmentasi Subjek
            </h2>
            <button
              type="button"
              disabled={isProcessing}
              onClick={runRemoval}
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
                  {resultUrl ? "Proses Ulang HD" : "Hapus Background HD"}
                </>
              )}
            </button>
          </div>

          <div className="border-t border-[#DCD9D0] pt-4 dark:border-[#2E2C28]">
            <h3 className="mb-2.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#636059] dark:text-[#9E9A90]">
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

        <div className="mt-6 border-t border-[#DCD9D0] pt-4 dark:border-[#2E2C28]">
          {resultBlob && (
            <div className="mb-2.5 flex items-center justify-between text-xs text-[#636059] dark:text-[#9E9A90]">
              <span>Output PNG</span>
              <span className="font-mono tabular-nums text-[#181715] dark:text-[#F4F2ED]">
                {formatBytes(resultBlob.size)}
              </span>
            </div>
          )}
          <button
            type="button"
            disabled={!resultBlob}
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
