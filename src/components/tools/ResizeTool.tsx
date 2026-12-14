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

  if (items.length === 0) {
    return (
      <DropZone
        multiple
        maxFiles={20}
        onFilesSelected={handleFilesSelected}
        label="Seret, klik, atau tempel (Ctrl+V) hingga 20 gambar untuk Ubah Ukuran"
        hint="Resize massal via piksel atau persentase skala 100% di browser"
      />
    );
  }

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      {/* Left/Center Wide List */}
      <div className="flex min-w-0 flex-1 flex-col bg-[#EAE8E1] dark:bg-[#0E0D0C]">
        <div className="flex items-center justify-between border-b border-[#DCD9D0] bg-[#F5F4F0] px-4 py-2 text-xs dark:border-[#2E2C28] dark:bg-[#141312]">
          <span className="font-mono tabular-nums text-[#636059] dark:text-[#9E9A90]">
            {items.length}/20 gambar
          </span>
          <button
            type="button"
            onClick={() => setItems([])}
            className="text-[#636059] hover:text-red-500 dark:text-[#9E9A90]"
          >
            Kosongkan
          </button>
        </div>

        <div className="flex-1 space-y-3 p-4">
          <DropZone
            multiple
            maxFiles={20}
            compact
            onFilesSelected={handleFilesSelected}
            label={`Tambah gambar ke antrean (${items.length}/20)`}
          />

          <div className="overflow-hidden rounded-lg border border-[#DCD9D0] bg-[#FFFFFF] dark:border-[#2E2C28] dark:bg-[#1C1B19]">
            <div className="divide-y divide-[#DCD9D0] dark:divide-[#2E2C28]">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{item.file.name}</p>
                    <p className="font-mono text-[11px] tabular-nums text-[#636059] dark:text-[#9E9A90]">
                      {item.width}×{item.height} px (
                      {formatBytes(item.file.size)})
                      {item.outW && item.outH && item.resizedBlob && (
                        <span className="text-[#0F766E] dark:text-[#14B8A6]">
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
                        className="rounded-md border border-[#DCD9D0] p-1.5 hover:border-[#0F766E] hover:text-[#0F766E] dark:border-[#2E2C28] dark:hover:border-[#14B8A6] dark:hover:text-[#14B8A6]"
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
                      className="rounded-md border border-[#DCD9D0] p-1.5 text-[#636059] hover:border-red-500 hover:text-red-500 dark:border-[#2E2C28] dark:text-[#9E9A90]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Right Inspector */}
      <aside className="flex w-full shrink-0 flex-col justify-between border-t border-[#DCD9D0] bg-[#FFFFFF] p-4 dark:border-[#2E2C28] dark:bg-[#1C1B19] lg:w-80 xl:w-96 lg:border-t-0 lg:border-l">
        <div className="space-y-4">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#636059] dark:text-[#9E9A90]">
              Metode Skala
            </span>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setMode("pixels")}
                className={`rounded-md border py-2 text-xs font-medium ${
                  mode === "pixels"
                    ? "border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6] dark:text-[#14B8A6]"
                    : "border-[#DCD9D0] bg-[#F5F4F0] dark:border-[#2E2C28] dark:bg-[#141312]"
                }`}
              >
                Piksel (px)
              </button>
              <button
                type="button"
                onClick={() => setMode("percent")}
                className={`rounded-md border py-2 text-xs font-medium ${
                  mode === "percent"
                    ? "border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6] dark:text-[#14B8A6]"
                    : "border-[#DCD9D0] bg-[#F5F4F0] dark:border-[#2E2C28] dark:bg-[#141312]"
                }`}
              >
                Persentase (%)
              </button>
            </div>
          </div>

          <div>
            <span className="text-[11px] font-medium text-[#636059] dark:text-[#9E9A90]">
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
                      ? "border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6] dark:text-[#14B8A6]"
                      : "border-[#DCD9D0] bg-[#F5F4F0] dark:border-[#2E2C28] dark:bg-[#141312]"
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
                      ? "border-[#0F766E]/40 bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6]/40 dark:text-[#14B8A6]"
                      : "border-[#DCD9D0] text-[#636059] dark:border-[#2E2C28] dark:text-[#9E9A90]"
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
                  <label className="text-[11px] text-[#636059] dark:text-[#9E9A90]">
                    Lebar (px)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10000}
                    value={targetW}
                    onChange={(e) => handleWidthChange(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-[#DCD9D0] bg-[#F5F4F0] px-2.5 py-1.5 font-mono text-xs tabular-nums focus:border-[#0F766E] focus:outline-none dark:border-[#2E2C28] dark:bg-[#141312]"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[#636059] dark:text-[#9E9A90]">
                    Tinggi (px)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10000}
                    value={targetH}
                    disabled={lockAspect}
                    onChange={(e) => handleHeightChange(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-[#DCD9D0] bg-[#F5F4F0] px-2.5 py-1.5 font-mono text-xs tabular-nums focus:border-[#0F766E] focus:outline-none disabled:opacity-60 dark:border-[#2E2C28] dark:bg-[#141312]"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium">Skala Persentase</span>
                <span className="font-mono tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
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
                className="h-1.5 w-full cursor-pointer accent-[#0F766E]"
              />
            </div>
          )}

          <div>
            <label className="text-xs font-medium">Format Output</label>
            <select
              value={outputMime}
              onChange={(e) => setOutputMime(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-[#DCD9D0] bg-[#F5F4F0] px-2.5 py-2 text-xs font-medium focus:border-[#0F766E] focus:outline-none dark:border-[#2E2C28] dark:bg-[#141312]"
            >
              <option value="image/webp">WebP</option>
              <option value="image/jpeg">JPEG / JPG</option>
              <option value="image/png">PNG</option>
            </select>
          </div>
        </div>

        <div className="mt-6 space-y-2 border-t border-[#DCD9D0] pt-4 dark:border-[#2E2C28]">
          <button
            type="button"
            disabled={items.length === 0 || isProcessing}
            onClick={processResize}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-[#0F766E] px-3 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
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
            className="flex w-full items-center justify-center gap-2 rounded-md bg-[#181715] px-3 py-2 text-xs font-semibold text-[#F4F2ED] transition-opacity hover:opacity-90 disabled:opacity-40 dark:bg-[#F4F2ED] dark:text-[#181715]"
          >
            <Archive className="h-4 w-4" />
            Unduh Semua (.ZIP)
          </button>
        </div>
      </aside>
    </div>
  );
}
