"use client";

import React, { useCallback, useState } from "react";
import { Archive, Download, Loader2, Trash2 } from "lucide-react";
import { DropZone } from "@/components/DropZone";
import {
  compressImageToTarget,
  downloadBlob,
  downloadZip,
  formatBytes,
  getBaseName,
  getExtensionForMime,
  loadImageFromFile,
} from "@/lib/image-utils";
import { useClipboardPaste } from "@/lib/use-clipboard-paste";

interface BatchItem {
  id: string;
  file: File;
  originalSize: number;
  width: number;
  height: number;
  compressedBlob?: Blob;
  outWidth?: number;
  outHeight?: number;
  status: "pending" | "done" | "error";
}

export function CompressTool() {
  const [items, setItems] = useState<BatchItem[]>([]);
  const [mode, setMode] = useState<"quality" | "targetSize">("quality");
  const [quality, setQuality] = useState<number>(75);
  const [targetKb, setTargetKb] = useState<number>(200);
  const [outputMime, setOutputMime] = useState<string>("image/webp");
  const [isProcessing, setIsProcessing] = useState(false);

  const handleFilesSelected = useCallback(
    async (files: File[]) => {
      const remaining = 20 - items.length;
      if (remaining <= 0) return;
      const newItems: BatchItem[] = [];
      for (const file of files.slice(0, remaining)) {
        try {
          const { img, objectUrl } = await loadImageFromFile(file);
          newItems.push({
            id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 7)}`,
            file,
            originalSize: file.size,
            width: img.naturalWidth,
            height: img.naturalHeight,
            status: "pending",
          });
          URL.revokeObjectURL(objectUrl);
        } catch {
          // skip unreadable files
        }
      }
      setItems((prev) => [...prev, ...newItems].slice(0, 20));
    },
    [items.length]
  );

  useClipboardPaste(handleFilesSelected);

  const processBatch = async () => {
    if (items.length === 0) return;
    setIsProcessing(true);

    const updated = [...items];
    for (let i = 0; i < updated.length; i++) {
      const item = updated[i];
      try {
        const { img, objectUrl } = await loadImageFromFile(item.file);
        const res = await compressImageToTarget(img, outputMime, {
          mode,
          quality: quality / 100,
          maxBytes: targetKb * 1024,
        });
        URL.revokeObjectURL(objectUrl);
        updated[i] = {
          ...item,
          compressedBlob: res.blob,
          outWidth: res.width,
          outHeight: res.height,
          status: "done",
        };
      } catch {
        updated[i] = { ...item, status: "error" };
      }
      setItems([...updated]);
    }
    setIsProcessing(false);
  };

  const totalOrig = items.reduce((sum, i) => sum + i.originalSize, 0);
  const totalComp = items.reduce(
    (sum, i) => sum + (i.compressedBlob?.size ?? 0),
    0
  );
  const readyItems = items.filter((i) => i.compressedBlob);
  const readyOrig = readyItems.reduce((sum, i) => sum + i.originalSize, 0);
  const totalSavedBytes = Math.max(0, readyOrig - totalComp);
  const totalSavedPct =
    readyOrig > 0 ? Math.round(((readyOrig - totalComp) / readyOrig) * 100) : 0;

  const downloadAllZip = async () => {
    if (readyItems.length === 0) return;
    const ext = getExtensionForMime(
      mode === "targetSize" && outputMime === "image/png"
        ? "image/webp"
        : outputMime
    );
    const infoText = [
      "RapiGambar — Studio Olah Gambar Offline oleh mrfdl",
      "https://github.com/Fadil12121212",
      "--------------------------------------------------",
      `Jumlah Berkas : ${readyItems.length}`,
      `Total Awal    : ${formatBytes(readyOrig)}`,
      `Total Hasil   : ${formatBytes(totalComp)}`,
      `Penghematan   : ${totalSavedPct}% (${formatBytes(totalSavedBytes)})`,
      `Tanggal       : ${new Date().toISOString()}`,
    ].join("\n");

    await downloadZip(
      readyItems.map((i) => ({
        name: `${getBaseName(i.file.name)}-kompres.${ext}`,
        blob: i.compressedBlob!,
      })),
      "rapigambar-kompres.zip",
      infoText
    );
  };

  if (items.length === 0) {
    return (
      <DropZone
        multiple
        maxFiles={20}
        onFilesSelected={handleFilesSelected}
        label="Seret, klik, atau tempel (Ctrl+V) hingga 20 foto untuk Kompres Batch"
        hint="JPG, PNG, WebP — Kompres kualitas atau target batas KB maksimal"
      />
    );
  }

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      {/* Left/Center Wide Queue & Summary Area */}
      <div className="flex min-w-0 flex-1 flex-col bg-[#EAE8E1] dark:bg-[#0E0D0C]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCD9D0] bg-[#F5F4F0] px-4 py-2 text-xs dark:border-[#2E2C28] dark:bg-[#141312]">
          <div className="flex flex-wrap items-center gap-4">
            <span>
              Total Awal:{" "}
              <strong className="font-mono tabular-nums">
                {formatBytes(totalOrig)}
              </strong>
            </span>
            {readyItems.length > 0 && (
              <>
                <span>
                  Total Hasil:{" "}
                  <strong className="font-mono tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                    {formatBytes(totalComp)}
                  </strong>
                </span>
                <span className="rounded-md border border-[#0F766E]/40 bg-[#0F766E]/10 px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#0F766E] dark:border-[#14B8A6]/40 dark:text-[#14B8A6]">
                  Hemat {totalSavedPct}% ({formatBytes(totalSavedBytes)})
                </span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => setItems([])}
            className="text-xs text-[#636059] hover:text-red-500 dark:text-[#9E9A90]"
          >
            Kosongkan ({items.length}/20)
          </button>
        </div>

        <div className="flex-1 space-y-3 p-4">
          <DropZone
            multiple
            maxFiles={20}
            compact
            onFilesSelected={handleFilesSelected}
            label={`Tambah foto ke antrean (${items.length}/20 terpasang)`}
          />

          <div className="overflow-hidden rounded-lg border border-[#DCD9D0] bg-[#FFFFFF] dark:border-[#2E2C28] dark:bg-[#1C1B19]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#DCD9D0] bg-[#F5F4F0] font-mono text-[10px] uppercase tracking-wider text-[#636059] dark:border-[#2E2C28] dark:bg-[#141312] dark:text-[#9E9A90]">
                  <tr>
                    <th className="px-4 py-2 font-medium">Berkas</th>
                    <th className="px-3 py-2 font-medium">Dimensi</th>
                    <th className="px-3 py-2 font-medium">Awal</th>
                    <th className="px-3 py-2 font-medium">Hasil</th>
                    <th className="px-3 py-2 font-medium">Hemat</th>
                    <th className="px-4 py-2 text-right font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCD9D0] dark:divide-[#2E2C28]">
                  {items.map((item) => {
                    const savedPct = item.compressedBlob
                      ? Math.round(
                          ((item.originalSize - item.compressedBlob.size) /
                            item.originalSize) *
                            100
                        )
                      : null;
                    const ext = getExtensionForMime(
                      item.compressedBlob?.type || outputMime
                    );

                    return (
                      <tr key={item.id}>
                        <td className="max-w-[220px] truncate px-4 py-2.5 font-medium">
                          {item.file.name}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] tabular-nums text-[#636059] dark:text-[#9E9A90]">
                          {item.outWidth && item.outHeight
                            ? `${item.outWidth}×${item.outHeight}`
                            : `${item.width}×${item.height}`}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] tabular-nums text-[#636059] dark:text-[#9E9A90]">
                          {formatBytes(item.originalSize)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] tabular-nums">
                          {item.compressedBlob ? (
                            <span className="text-[#0F766E] dark:text-[#14B8A6]">
                              {formatBytes(item.compressedBlob.size)}
                            </span>
                          ) : (
                            "-"
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          {savedPct !== null ? (
                            <span
                              className={`rounded-md border px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                                savedPct >= 0
                                  ? "border-[#0F766E]/40 bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6]/40 dark:text-[#14B8A6]"
                                  : "border-[#DCD9D0] text-[#636059] dark:border-[#2E2C28] dark:text-[#9E9A90]"
                              }`}
                            >
                              {savedPct >= 0
                                ? `-${savedPct}%`
                                : `+${Math.abs(savedPct)}%`}
                            </span>
                          ) : (
                            "-"
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {item.compressedBlob && (
                              <button
                                type="button"
                                onClick={() =>
                                  downloadBlob(
                                    item.compressedBlob!,
                                    `${getBaseName(item.file.name)}-kompres.${ext}`
                                  )
                                }
                                className="rounded-md border border-[#DCD9D0] p-1.5 hover:border-[#0F766E] hover:text-[#0F766E] dark:border-[#2E2C28] dark:hover:border-[#14B8A6] dark:hover:text-[#14B8A6]"
                                title="Unduh file"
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
                              title="Hapus dari antrean"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Right Inspector Panel */}
      <aside className="flex w-full shrink-0 flex-col justify-between border-t border-[#DCD9D0] bg-[#FFFFFF] p-4 dark:border-[#2E2C28] dark:bg-[#1C1B19] lg:w-80 xl:w-96 lg:border-t-0 lg:border-l">
        <div className="space-y-4">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#636059] dark:text-[#9E9A90]">
              Mode Kompresi
            </span>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setMode("quality")}
                className={`rounded-md border px-2.5 py-2 text-xs font-medium ${
                  mode === "quality"
                    ? "border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6] dark:text-[#14B8A6]"
                    : "border-[#DCD9D0] bg-[#F5F4F0] dark:border-[#2E2C28] dark:bg-[#141312]"
                }`}
              >
                Target Kualitas
              </button>
              <button
                type="button"
                onClick={() => setMode("targetSize")}
                className={`rounded-md border px-2.5 py-2 text-xs font-medium ${
                  mode === "targetSize"
                    ? "border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6] dark:text-[#14B8A6]"
                    : "border-[#DCD9D0] bg-[#F5F4F0] dark:border-[#2E2C28] dark:bg-[#141312]"
                }`}
              >
                Batas Ukuran KB
              </button>
            </div>
          </div>

          {mode === "quality" ? (
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium">Kualitas Output</span>
                <span className="font-mono tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                  {quality}%
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={95}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="mt-2 h-1.5 w-full cursor-pointer accent-[#0F766E]"
              />
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium">Maksimal Ukuran File</span>
                <span className="font-mono tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                  &lt; {targetKb} KB
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {[100, 200, 500].map((kb) => (
                  <button
                    key={kb}
                    type="button"
                    onClick={() => setTargetKb(kb)}
                    className={`rounded-md border py-1.5 font-mono text-xs tabular-nums ${
                      targetKb === kb
                        ? "border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6] dark:text-[#14B8A6]"
                        : "border-[#DCD9D0] bg-[#F5F4F0] dark:border-[#2E2C28] dark:bg-[#141312]"
                    }`}
                  >
                    {kb} KB
                  </button>
                ))}
              </div>
              <input
                type="number"
                min={20}
                max={5000}
                value={targetKb}
                onChange={(e) =>
                  setTargetKb(Math.max(20, Number(e.target.value) || 200))
                }
                className="w-full rounded-md border border-[#DCD9D0] bg-[#F5F4F0] px-2.5 py-1.5 font-mono text-xs tabular-nums focus:border-[#0F766E] focus:outline-none dark:border-[#2E2C28] dark:bg-[#141312]"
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
              <option value="image/webp">WebP (Paling Hemat)</option>
              <option value="image/jpeg">JPEG / JPG (Kompatibel Portal)</option>
              <option value="image/png">PNG (Lossless)</option>
            </select>
          </div>
        </div>

        <div className="mt-6 space-y-2 border-t border-[#DCD9D0] pt-4 dark:border-[#2E2C28]">
          <button
            type="button"
            disabled={items.length === 0 || isProcessing}
            onClick={processBatch}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-[#0F766E] px-3 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            {isProcessing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Mengompres ({items.length})...
              </>
            ) : (
              `Kompres ${items.length} Gambar`
            )}
          </button>

          <button
            type="button"
            disabled={readyItems.length === 0}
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
