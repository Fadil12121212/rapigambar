"use client";

import React, { useState } from "react";
import { Archive, Download, Loader2, Trash2 } from "lucide-react";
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

interface ConvertItem {
  id: string;
  file: File;
  width: number;
  height: number;
  convertedBlob?: Blob;
  status: "pending" | "done" | "error";
  errorMsg?: string;
}

const FORMAT_OPTIONS = [
  { mime: "image/webp", label: "WebP", ext: "webp" },
  { mime: "image/jpeg", label: "JPG / JPEG", ext: "jpg" },
  { mime: "image/png", label: "PNG", ext: "png" },
  { mime: "image/avif", label: "AVIF", ext: "avif" },
];

export function ConvertTool() {
  const [items, setItems] = useState<ConvertItem[]>([]);
  const [targetMime, setTargetMime] = useState<string>("image/webp");
  const [quality, setQuality] = useState<number>(90);
  const [bgFill, setBgFill] = useState<string>("#FFFFFF");
  const [isProcessing, setIsProcessing] = useState(false);

  const handleFilesSelected = async (files: File[]) => {
    const added: ConvertItem[] = [];
    for (const file of files) {
      if (items.length + added.length >= 20) break;
      try {
        const { img, objectUrl } = await loadImageFromFile(file);
        added.push({
          id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 7)}`,
          file,
          width: img.naturalWidth,
          height: img.naturalHeight,
          status: "pending",
        });
        URL.revokeObjectURL(objectUrl);
      } catch {
        // skip
      }
    }
    setItems((prev) => [...prev, ...added].slice(0, 20));
  };

  const convertAll = async () => {
    if (items.length === 0) return;
    setIsProcessing(true);

    const updated = [...items];
    for (let i = 0; i < updated.length; i++) {
      const item = updated[i];
      try {
        const { img, objectUrl } = await loadImageFromFile(item.file);
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas context gagal.");

        if (targetMime === "image/jpeg") {
          ctx.fillStyle = bgFill;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0);
        URL.revokeObjectURL(objectUrl);

        const blob = await canvasToBlob(canvas, targetMime, quality / 100);
        updated[i] = { ...item, convertedBlob: blob, status: "done", errorMsg: undefined };
      } catch (err) {
        updated[i] = {
          ...item,
          status: "error",
          errorMsg: err instanceof Error ? err.message : "Gagal konversi",
        };
      }
      setItems([...updated]);
    }
    setIsProcessing(false);
  };

  const ext = getExtensionForMime(targetMime);
  const readyCount = items.filter((i) => i.convertedBlob).length;

  const downloadAllZip = async () => {
    const ready = items.filter((i) => i.convertedBlob);
    if (ready.length === 0) return;
    await downloadZip(
      ready.map((i) => ({
        name: `${getBaseName(i.file.name)}.${ext}`,
        blob: i.convertedBlob!,
      })),
      `rapigambar-konversi-${ext}.zip`
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <div className="space-y-4 rounded-md border border-[#E4E4E7] bg-[#FFFFFF] p-4 dark:border-[#27272A] dark:bg-[#111113]">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#A1A1AA]">
              Format Tujuan
            </span>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {FORMAT_OPTIONS.map((fmt) => (
                <button
                  key={fmt.mime}
                  type="button"
                  onClick={() => setTargetMime(fmt.mime)}
                  className={`rounded border px-2.5 py-2 font-mono text-xs font-medium ${
                    targetMime === fmt.mime
                      ? "border-[#059669] bg-[#059669]/10 text-[#059669]"
                      : "border-[#E4E4E7] bg-[#FAFAFA] dark:border-[#27272A] dark:bg-[#09090B]"
                  }`}
                >
                  .{fmt.ext.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {targetMime !== "image/png" && (
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium">Kualitas Ekspor</span>
                <span className="font-mono tabular-nums text-[#059669]">
                  {quality}%
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="mt-2 h-1.5 w-full cursor-pointer accent-[#059669]"
              />
            </div>
          )}

          {targetMime === "image/jpeg" && (
            <div className="rounded border border-[#E4E4E7] bg-[#FAFAFA] p-3 dark:border-[#27272A] dark:bg-[#09090B]">
              <p className="text-xs font-medium">
                Warna Pengganti Transparansi (PNG → JPG)
              </p>
              <div className="mt-2 flex items-center justify-between">
                <div className="flex gap-1.5">
                  {["#FFFFFF", "#000000", "#F4F4F5"].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setBgFill(c)}
                      className={`h-6 w-6 rounded border ${
                        bgFill === c
                          ? "border-[#059669] ring-1 ring-[#059669]"
                          : "border-[#E4E4E7] dark:border-[#27272A]"
                      }`}
                      style={{ backgroundColor: c }}
                      aria-label={`Pilih warna ${c}`}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] uppercase text-[#71717A]">
                    {bgFill}
                  </span>
                  <input
                    type="color"
                    value={bgFill}
                    onChange={(e) => setBgFill(e.target.value)}
                    className="h-6 w-7 cursor-pointer rounded border border-[#E4E4E7] bg-transparent p-0"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="space-y-2 border-t border-[#E4E4E7] pt-3 dark:border-[#27272A]">
            <button
              type="button"
              disabled={items.length === 0 || isProcessing}
              onClick={convertAll}
              className="flex w-full items-center justify-center gap-2 rounded bg-[#059669] px-3 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Mengonversi...
                </>
              ) : (
                `Konversi ke .${ext.toUpperCase()}`
              )}
            </button>
            <button
              type="button"
              disabled={readyCount === 0}
              onClick={downloadAllZip}
              className="flex w-full items-center justify-center gap-2 rounded border border-[#E4E4E7] bg-[#09090B] px-3 py-2 text-xs font-semibold text-[#FAFAFA] transition-opacity hover:opacity-90 disabled:opacity-40 dark:border-[#27272A] dark:bg-[#FAFAFA] dark:text-[#09090B]"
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
            label={`Pilih hingga 20 gambar untuk konversi (${items.length}/20)`}
            hint="Mendukung konversi lokal ke JPG, PNG, WebP, dan AVIF."
          />

          {items.length > 0 && (
            <div className="rounded-md border border-[#E4E4E7] bg-[#FFFFFF] dark:border-[#27272A] dark:bg-[#111113]">
              <div className="flex items-center justify-between border-b border-[#E4E4E7] px-4 py-2.5 text-xs dark:border-[#27272A]">
                <span className="font-mono">
                  {items.length} file dalam antrean
                </span>
                <button
                  type="button"
                  onClick={() => setItems([])}
                  className="text-[#71717A] hover:text-red-500"
                >
                  Hapus Semua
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
                        {item.width}×{item.height} px •{" "}
                        {formatBytes(item.file.size)}
                        {item.convertedBlob && (
                          <span className="text-[#059669]">
                            {" → "}
                            {formatBytes(item.convertedBlob.size)} (.{ext})
                          </span>
                        )}
                      </p>
                      {item.errorMsg && (
                        <p className="text-[11px] text-red-500">
                          {item.errorMsg}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {item.convertedBlob && (
                        <button
                          type="button"
                          onClick={() =>
                            downloadBlob(
                              item.convertedBlob!,
                              `${getBaseName(item.file.name)}.${ext}`
                            )
                          }
                          className="rounded border border-[#E4E4E7] p-1.5 hover:border-[#059669] hover:text-[#059669] dark:border-[#27272A]"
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
                        className="rounded border border-[#E4E4E7] p-1.5 text-[#71717A] hover:border-red-500 hover:text-red-500 dark:border-[#27272A]"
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
