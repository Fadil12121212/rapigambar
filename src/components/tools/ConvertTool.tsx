"use client";

import React, { useCallback, useState } from "react";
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
import { useClipboardPaste } from "@/lib/use-clipboard-paste";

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
  { mime: "image/jpeg", label: "JPG", ext: "jpg" },
  { mime: "image/png", label: "PNG", ext: "png" },
  { mime: "image/avif", label: "AVIF", ext: "avif" },
];

export function ConvertTool() {
  const [items, setItems] = useState<ConvertItem[]>([]);
  const [targetMime, setTargetMime] = useState<string>("image/webp");
  const [quality, setQuality] = useState<number>(90);
  const [bgFill, setBgFill] = useState<string>("#FFFFFF");
  const [isProcessing, setIsProcessing] = useState(false);

  const handleFilesSelected = useCallback(
    async (files: File[]) => {
      const remaining = 20 - items.length;
      if (remaining <= 0) return;
      const added: ConvertItem[] = [];
      for (const file of files.slice(0, remaining)) {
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
    },
    [items.length]
  );

  useClipboardPaste(handleFilesSelected);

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
        updated[i] = {
          ...item,
          convertedBlob: blob,
          status: "done",
          errorMsg: undefined,
        };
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

  if (items.length === 0) {
    return (
      <DropZone
        multiple
        maxFiles={20}
        onFilesSelected={handleFilesSelected}
        label="Seret, klik, atau tempel (Ctrl+V) hingga 20 gambar untuk Konversi Format"
        hint="JPG, PNG, WebP, AVIF — Konversi massal lokal di browser"
      />
    );
  }

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      {/* Left/Center Wide Table */}
      <div className="flex min-w-0 flex-1 flex-col bg-[#EAE8E1] dark:bg-[#0E0D0C]">
        <div className="flex items-center justify-between border-b border-[#DCD9D0] bg-[#F5F4F0] px-4 py-2 text-xs dark:border-[#2E2C28] dark:bg-[#141312]">
          <span className="font-mono tabular-nums text-[#636059] dark:text-[#9E9A90]">
            {items.length}/20 berkas dalam antrean
          </span>
          <button
            type="button"
            onClick={() => setItems([])}
            className="text-[#636059] hover:text-red-500 dark:text-[#9E9A90]"
          >
            Hapus Semua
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
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#DCD9D0] bg-[#F5F4F0] font-mono text-[10px] uppercase tracking-wider text-[#636059] dark:border-[#2E2C28] dark:bg-[#141312] dark:text-[#9E9A90]">
                  <tr>
                    <th className="px-4 py-2 font-medium">Berkas</th>
                    <th className="px-3 py-2 font-medium">Dimensi</th>
                    <th className="px-3 py-2 font-medium">Ukuran Asli</th>
                    <th className="px-3 py-2 font-medium">
                      Hasil (.{ext.toUpperCase()})
                    </th>
                    <th className="px-4 py-2 text-right font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCD9D0] dark:divide-[#2E2C28]">
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="max-w-[220px] truncate px-4 py-2.5 font-medium">
                        {item.file.name}
                        {item.errorMsg && (
                          <span className="block text-[11px] font-normal text-red-500">
                            {item.errorMsg}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] tabular-nums text-[#636059] dark:text-[#9E9A90]">
                        {item.width}×{item.height}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] tabular-nums text-[#636059] dark:text-[#9E9A90]">
                        {formatBytes(item.file.size)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] tabular-nums">
                        {item.convertedBlob ? (
                          <span className="text-[#0F766E] dark:text-[#14B8A6]">
                            {formatBytes(item.convertedBlob.size)}
                          </span>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {item.convertedBlob && (
                            <button
                              type="button"
                              onClick={() =>
                                downloadBlob(
                                  item.convertedBlob!,
                                  `${getBaseName(item.file.name)}.${ext}`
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
                      </td>
                    </tr>
                  ))}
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
              Format Tujuan
            </span>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {FORMAT_OPTIONS.map((fmt) => (
                <button
                  key={fmt.mime}
                  type="button"
                  onClick={() => setTargetMime(fmt.mime)}
                  className={`rounded-md border px-2.5 py-2 font-mono text-xs font-medium ${
                    targetMime === fmt.mime
                      ? "border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6] dark:text-[#14B8A6]"
                      : "border-[#DCD9D0] bg-[#F5F4F0] dark:border-[#2E2C28] dark:bg-[#141312]"
                  }`}
                >
                  .{fmt.label}
                </button>
              ))}
            </div>
          </div>

          {targetMime !== "image/png" && (
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium">Kualitas Ekspor</span>
                <span className="font-mono tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                  {quality}%
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="mt-2 h-1.5 w-full cursor-pointer accent-[#0F766E]"
              />
            </div>
          )}

          {targetMime === "image/jpeg" && (
            <div className="rounded-md border border-[#DCD9D0] bg-[#F5F4F0] p-3 dark:border-[#2E2C28] dark:bg-[#141312]">
              <p className="text-xs font-medium">
                Pengganti Transparansi (PNG → JPG)
              </p>
              <div className="mt-2 flex items-center justify-between">
                <div className="flex gap-1.5">
                  {["#FFFFFF", "#000000", "#F5F4F0"].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setBgFill(c)}
                      className={`h-6 w-6 rounded-md border ${
                        bgFill === c
                          ? "border-[#0F766E] ring-1 ring-[#0F766E]"
                          : "border-[#DCD9D0] dark:border-[#2E2C28]"
                      }`}
                      style={{ backgroundColor: c }}
                      aria-label={`Pilih warna ${c}`}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] uppercase tabular-nums text-[#636059] dark:text-[#9E9A90]">
                    {bgFill}
                  </span>
                  <input
                    type="color"
                    value={bgFill}
                    onChange={(e) => setBgFill(e.target.value)}
                    className="h-6 w-7 cursor-pointer rounded-md border border-[#DCD9D0] bg-transparent p-0"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 space-y-2 border-t border-[#DCD9D0] pt-4 dark:border-[#2E2C28]">
          <button
            type="button"
            disabled={items.length === 0 || isProcessing}
            onClick={convertAll}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-[#0F766E] px-3 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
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
