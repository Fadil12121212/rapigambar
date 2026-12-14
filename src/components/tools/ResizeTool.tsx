"use client";

import React, { useCallback, useState } from "react";
import { Archive, Download, Link2, Link2Off, Loader2, Trash2 } from "lucide-react";
import { DropZone } from "@/components/DropZone";
import {
  canvasToBlob,
  downloadBlob,
  downloadZip,
  formatBytes,
  getBaseName,
  getExtensionForMime,
  loadImageFromFile,
} from "@/lib/image-utils";
import { useClipboardPaste } from "@/lib/use-clipboard-paste";

interface ResizeItem {
  id: string;
  file: File;
  width: number;
  height: number;
  resizedBlob?: Blob;
  outW?: number;
  outH?: number;
}

export function ResizeTool() {
  const [items, setItems] = useState<ResizeItem[]>([]);
  const [mode, setMode] = useState<"pixels" | "percent">("pixels");
  const [lockAspect, setLockAspect] = useState<boolean>(true);
  const [targetW, setTargetW] = useState<number>(1080);
  const [targetH, setTargetH] = useState<number>(1080);
  const [scalePct, setScalePct] = useState<number>(50);
  const [outputMime, setOutputMime] = useState<string>("image/webp");
  const [isProcessing, setIsProcessing] = useState(false);

  const handleFilesSelected = useCallback(
    async (files: File[]) => {
      const remaining = 20 - items.length;
      if (remaining <= 0) return;
      const added: ResizeItem[] = [];
      for (const file of files.slice(0, remaining)) {
        try {
          const { img, objectUrl } = await loadImageFromFile(file);
          added.push({
            id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 7)}`,
            file,
            width: img.naturalWidth,
            height: img.naturalHeight,
          });
          URL.revokeObjectURL(objectUrl);
        } catch {
          // skip
        }
      }
      if (items.length === 0 && added.length > 0) {
        setTargetW(added[0].width);
        setTargetH(added[0].height);
      }
      setItems((prev) => [...prev, ...added].slice(0, 20));
    },
    [items.length]
  );

  useClipboardPaste(handleFilesSelected);

  const handleWidthChange = (val: number) => {
    const clean = Math.max(1, val || 1);
    setTargetW(clean);
    if (lockAspect && items[0]) {
      const ratio = items[0].height / items[0].width;
      setTargetH(Math.max(1, Math.round(clean * ratio)));
    }
  };

  const handleHeightChange = (val: number) => {
    const clean = Math.max(1, val || 1);
    setTargetH(clean);
    if (lockAspect && items[0]) {
      const ratio = items[0].width / items[0].height;
      setTargetW(Math.max(1, Math.round(clean * ratio)));
    }
  };

  const applyQuickScale = (pct: number) => {
    setMode("percent");
    setScalePct(pct);
    if (items[0]) {
      setTargetW(Math.max(1, Math.round((items[0].width * pct) / 100)));
      setTargetH(Math.max(1, Math.round((items[0].height * pct) / 100)));
    }
  };

  const processResize = async () => {
    if (items.length === 0) return;
    setIsProcessing(true);

    const updated = [...items];
    for (let i = 0; i < updated.length; i++) {
      const item = updated[i];
      try {
        const { img, objectUrl } = await loadImageFromFile(item.file);
        let outW = item.width;
        let outH = item.height;

        if (mode === "percent") {
          const factor = scalePct / 100;
          outW = Math.max(1, Math.round(item.width * factor));
          outH = Math.max(1, Math.round(item.height * factor));
        } else if (lockAspect) {
          outW = targetW;
          outH = Math.max(1, Math.round((item.height / item.width) * targetW));
        } else {
          outW = targetW;
          outH = targetH;
        }

        const canvas = document.createElement("canvas");
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas context gagal.");
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        if (outputMime === "image/jpeg") {
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, outW, outH);
        }
        ctx.drawImage(img, 0, 0, outW, outH);
        URL.revokeObjectURL(objectUrl);

        const blob = await canvasToBlob(canvas, outputMime, 0.92);
        updated[i] = { ...item, resizedBlob: blob, outW, outH };
      } catch {
        // leave item without resizedBlob
      }
      setItems([...updated]);
    }
    setIsProcessing(false);
  };

  const ext = getExtensionForMime(outputMime);
  const readyCount = items.filter((i) => i.resizedBlob).length;

  const downloadAllZip = async () => {
    const ready = items.filter((i) => i.resizedBlob);
    if (ready.length === 0) return;
    await downloadZip(
      ready.map((i) => ({
        name: `${getBaseName(i.file.name)}-${i.outW}x${i.outH}.${ext}`,
        blob: i.resizedBlob!,
      })),
      "rapigambar-resize.zip"
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="grid gap-4 lg:grid-cols-[310px_1fr]">
        <div className="space-y-4 rounded-lg border border-[#E4E4E7] bg-[#FFFFFF] p-4 dark:border-[#27272A] dark:bg-[#111113]">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#A1A1AA]">
              Metode Skala
            </span>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setMode("pixels")}
                className={`rounded-md border py-2 text-xs font-medium ${
                  mode === "pixels"
                    ? "border-[#059669] bg-[#059669]/10 text-[#059669]"
                    : "border-[#E4E4E7] bg-[#FAFAFA] dark:border-[#27272A] dark:bg-[#09090B]"
                }`}
              >
                Piksel (px)
              </button>
              <button
                type="button"
                onClick={() => setMode("percent")}
                className={`rounded-md border py-2 text-xs font-medium ${
                  mode === "percent"
                    ? "border-[#059669] bg-[#059669]/10 text-[#059669]"
                    : "border-[#E4E4E7] bg-[#FAFAFA] dark:border-[#27272A] dark:bg-[#09090B]"
                }`}
              >
                Persentase (%)
              </button>
            </div>
          </div>

          {/* Quick Scale Presets */}
          <div>
            <span className="text-[11px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
              Skala Cepat
            </span>
            <div className="mt-1.5 grid grid-cols-4 gap-1.5">
              {[50, 75, 150, 200].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => applyQuickScale(pct)}
                  className={`rounded-md border py-1.5 font-mono text-[11px] tabular-nums ${
                    mode === "percent" && scalePct === pct
                      ? "border-[#059669] bg-[#059669]/10 text-[#059669]"
                      : "border-[#E4E4E7] bg-[#FAFAFA] dark:border-[#27272A] dark:bg-[#09090B]"
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
          </div>

          {mode === "pixels" ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium">Dimensi Target</span>
                <button
                  type="button"
                  onClick={() => setLockAspect((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium ${
                    lockAspect
                      ? "border-[#059669]/40 bg-[#059669]/10 text-[#059669]"
                      : "border-[#E4E4E7] text-[#71717A] dark:border-[#27272A]"
                  }`}
                >
                  {lockAspect ? (
                    <Link2 className="h-3 w-3" />
                  ) : (
                    <Link2Off className="h-3 w-3" />
                  )}
                  {lockAspect ? "Rasio Terkunci" : "Rasio Bebas"}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                    Lebar (px)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10000}
                    value={targetW}
                    onChange={(e) => handleWidthChange(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1.5 font-mono text-xs tabular-nums focus:border-[#059669] focus:outline-none dark:border-[#27272A] dark:bg-[#09090B]"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                    Tinggi (px)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10000}
                    value={targetH}
                    disabled={lockAspect}
                    onChange={(e) => handleHeightChange(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1.5 font-mono text-xs tabular-nums focus:border-[#059669] focus:outline-none disabled:opacity-60 dark:border-[#27272A] dark:bg-[#09090B]"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium">Skala Persentase</span>
                <span className="font-mono tabular-nums text-[#059669]">
                  {scalePct}%
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={200}
                step={5}
                value={scalePct}
                onChange={(e) => setScalePct(Number(e.target.value))}
                className="h-1.5 w-full cursor-pointer accent-[#059669]"
              />
            </div>
          )}

          <div>
            <label className="text-xs font-medium">Format Output</label>
            <select
              value={outputMime}
              onChange={(e) => setOutputMime(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-2 text-xs font-medium focus:border-[#059669] focus:outline-none dark:border-[#27272A] dark:bg-[#09090B]"
            >
              <option value="image/webp">WebP</option>
              <option value="image/jpeg">JPEG / JPG</option>
              <option value="image/png">PNG</option>
            </select>
          </div>

          <div className="space-y-2 border-t border-[#E4E4E7] pt-3 dark:border-[#27272A]">
            <button
              type="button"
              disabled={items.length === 0 || isProcessing}
              onClick={processResize}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#059669] px-3 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Mengubah Ukuran...
                </>
              ) : (
                `Ubah Ukuran ${items.length} Gambar`
              )}
            </button>
            <button
              type="button"
              disabled={readyCount === 0}
              onClick={downloadAllZip}
              className="flex w-full items-center justify-center gap-2 rounded-md border border-[#E4E4E7] bg-[#09090B] px-3 py-2 text-xs font-semibold text-[#FAFAFA] transition-opacity hover:opacity-90 disabled:opacity-40 dark:border-[#27272A] dark:bg-[#FAFAFA] dark:text-[#09090B]"
            >
              <Archive className="h-4 w-4" />
              Unduh Semua (.ZIP)
            </button>
          </div>
        </div>

        <div className="space-y-4">
          <DropZone
            multiple
            maxFiles={20}
            compact={items.length > 0}
            onFilesSelected={handleFilesSelected}
            label={`Unggah hingga 20 gambar (${items.length}/20)`}
            hint="Resize massal lokal di browser"
          />

          {items.length > 0 && (
            <div className="overflow-hidden rounded-lg border border-[#E4E4E7] bg-[#FFFFFF] dark:border-[#27272A] dark:bg-[#111113]">
              <div className="flex items-center justify-between border-b border-[#E4E4E7] bg-[#FAFAFA] px-4 py-2.5 text-xs dark:border-[#27272A] dark:bg-[#09090B]">
                <span className="font-mono tabular-nums">{items.length} gambar</span>
                <button
                  type="button"
                  onClick={() => setItems([])}
                  className="text-[#71717A] hover:text-red-500"
                >
                  Kosongkan
                </button>
              </div>
              <div className="divide-y divide-[#E4E4E7] dark:divide-[#27272A]">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{item.file.name}</p>
                      <p className="font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                        {item.width}×{item.height} px (
                        {formatBytes(item.file.size)})
                        {item.outW && item.outH && item.resizedBlob && (
                          <span className="text-[#059669]">
                            {" → "}
                            {item.outW}×{item.outH} px (
                            {formatBytes(item.resizedBlob.size)})
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {item.resizedBlob && (
                        <button
                          type="button"
                          onClick={() =>
                            downloadBlob(
                              item.resizedBlob!,
                              `${getBaseName(item.file.name)}-${item.outW}x${item.outH}.${ext}`
                            )
                          }
                          className="rounded-md border border-[#E4E4E7] p-1.5 hover:border-[#059669] hover:text-[#059669] dark:border-[#27272A]"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setItems((prev) =>
                            prev.filter((x) => x.id !== item.id)
                          )
                        }
                        className="rounded-md border border-[#E4E4E7] p-1.5 text-[#71717A] hover:border-red-500 hover:text-red-500 dark:border-[#27272A]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
