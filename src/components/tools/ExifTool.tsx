"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  MapPin,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { DropZone } from "@/components/DropZone";
import { ExifReport, parseImageMetadata } from "@/lib/exif-parser";
import {
  canvasToBlob,
  downloadBlob,
  formatBytes,
  getBaseName,
  getExtensionForMime,
  loadImageFromFile,
} from "@/lib/image-utils";
import { useClipboardPaste } from "@/lib/use-clipboard-paste";

export function ExifTool() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [report, setReport] = useState<ExifReport | null>(null);
  const [cleanSize, setCleanSize] = useState<number | null>(null);
  const [cleanVerified, setCleanVerified] = useState<boolean>(false);
  const [isCleaning, setIsCleaning] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleSelect = useCallback(
    async (files: File[]) => {
      const f = files[0];
      if (!f) return;
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setCleanSize(null);
      setCleanVerified(false);

      const buffer = await f.arrayBuffer();
      const parsed = parseImageMetadata(buffer);
      setReport(parsed);

      const { img, objectUrl } = await loadImageFromFile(f);
      setFile(f);
      setPreviewUrl(objectUrl);
      setDims({ w: img.naturalWidth, h: img.naturalHeight });
    },
    [previewUrl]
  );

  useClipboardPaste(handleSelect);

  const handleStripAndDownload = async () => {
    if (!file) return;
    setIsCleaning(true);
    try {
      const { img, objectUrl } = await loadImageFromFile(file);
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const targetMime =
        file.type === "image/png" || file.type === "image/webp"
          ? file.type
          : "image/jpeg";
      if (targetMime === "image/jpeg") {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(objectUrl);

      const stripped = await canvasToBlob(canvas, targetMime, 0.94);
      const verifyBuf = await stripped.arrayBuffer();
      const verifyParsed = parseImageMetadata(verifyBuf);
      setCleanSize(stripped.size);
      setCleanVerified(
        !verifyParsed.hasExif &&
          !verifyParsed.hasGps &&
          verifyParsed.tags.length === 0
      );

      const ext = getExtensionForMime(stripped.type);
      downloadBlob(stripped, `${getBaseName(file.name)}-bersih.${ext}`);
    } finally {
      setIsCleaning(false);
    }
  };

  if (!file) {
    return (
      <DropZone
        onFilesSelected={handleSelect}
        label="Seret, klik, atau tempel (Ctrl+V) foto untuk Inspeksi & Hapus EXIF"
        hint="Periksa koordinat GPS & metadata kamera, lalu bersihkan 100% di browser"
      />
    );
  }

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      {/* Left/Center Wide Preview */}
      <div className="flex min-w-0 flex-1 flex-col bg-[#EAE8E1] dark:bg-[#0E0D0C]">
        <div className="flex items-center justify-between border-b border-[#DCD9D0] bg-[#F5F4F0] px-4 py-2 text-xs dark:border-[#2E2C28] dark:bg-[#141312]">
          <div className="flex items-center gap-3">
            <span className="max-w-[220px] truncate font-medium">
              {file.name}
            </span>
            <span className="font-mono text-[11px] tabular-nums text-[#636059] dark:text-[#9E9A90]">
              {dims ? `${dims.w}×${dims.h} px` : "-"} • {formatBytes(file.size)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              if (previewUrl) URL.revokeObjectURL(previewUrl);
              setFile(null);
              setPreviewUrl(null);
              setReport(null);
              setCleanSize(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#DCD9D0] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium hover:border-[#0F766E] dark:border-[#2E2C28] dark:bg-[#1C1B19]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Ganti Foto
          </button>
        </div>

        <div className="flex flex-1 flex-col items-center justify-center p-4 lg:p-6">
          <div className="flex h-[62vh] min-h-[320px] w-full max-w-4xl items-center justify-center overflow-hidden rounded-lg border border-[#DCD9D0] bg-[#FFFFFF] dark:border-[#2E2C28] dark:bg-[#1C1B19]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl ?? ""}
              alt="Pratinjau foto"
              className="max-h-full max-w-full object-contain"
            />
          </div>
        </div>
      </div>

      {/* Right Inspector */}
      <aside className="flex w-full shrink-0 flex-col justify-between border-t border-[#DCD9D0] bg-[#FFFFFF] p-4 dark:border-[#2E2C28] dark:bg-[#1C1B19] lg:w-80 xl:w-96 lg:border-t-0 lg:border-l">
        <div className="space-y-3 overflow-y-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {report?.hasGps || report?.hasExif ? (
                <ShieldAlert className="h-4 w-4 text-amber-500" />
              ) : (
                <ShieldCheck className="h-4 w-4 text-[#0F766E] dark:text-[#14B8A6]" />
              )}
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider">
                Inspeksi EXIF / GPS
              </span>
            </div>
            <span className="font-mono text-[10px] text-[#636059] dark:text-[#9E9A90]">
              {report?.segmentsFound.length
                ? report.segmentsFound.join(", ")
                : "0 segmen"}
            </span>
          </div>

          {report?.hasGps && (
            <div className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-700 dark:text-amber-400">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Koordinat lokasi GPS terdeteksi. Hapus metadata sebelum
                membagikan foto ke publik.
              </span>
            </div>
          )}

          {cleanVerified && (
            <div className="flex items-start gap-2 rounded-md border border-[#0F766E]/40 bg-[#0F766E]/10 p-2.5 text-xs text-[#0F766E] dark:border-[#14B8A6]/40 dark:text-[#14B8A6]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Verifikasi biner:{" "}
                <strong className="font-mono tabular-nums">0 tag EXIF/GPS</strong>{" "}
                tersisa ({cleanSize ? formatBytes(cleanSize) : ""}).
              </span>
            </div>
          )}

          <div className="overflow-hidden rounded-md border border-[#DCD9D0] dark:border-[#2E2C28]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#DCD9D0] bg-[#F5F4F0] font-mono text-[10px] uppercase tracking-wider text-[#636059] dark:border-[#2E2C28] dark:bg-[#141312] dark:text-[#9E9A90]">
                <tr>
                  <th className="px-3 py-1.5 font-medium">Atribut</th>
                  <th className="px-3 py-1.5 text-right font-medium">Nilai</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCD9D0] dark:divide-[#2E2C28]">
                <tr>
                  <td className="px-3 py-2 text-[#636059] dark:text-[#9E9A90]">
                    Resolusi
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums font-medium">
                    {dims ? `${dims.w}×${dims.h} px` : "-"}
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2 text-[#636059] dark:text-[#9E9A90]">
                    Ukuran Asli
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums font-medium">
                    {formatBytes(file.size)}
                  </td>
                </tr>
                {report?.tags.map((tag, idx) => (
                  <tr key={`${tag.label}-${idx}`}>
                    <td className="px-3 py-2 text-[#636059] dark:text-[#9E9A90]">
                      {tag.label}
                    </td>
                    <td
                      className={`px-3 py-2 text-right font-mono tabular-nums font-medium ${
                        tag.category === "gps"
                          ? "text-amber-600 dark:text-amber-400"
                          : ""
                      }`}
                    >
                      {tag.value}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {report && report.tags.length === 0 && (
              <div className="border-t border-[#DCD9D0] px-3 py-2.5 text-[11px] text-[#636059] dark:border-[#2E2C28] dark:text-[#9E9A90]">
                Tidak ada tag kamera/GPS tertanam.
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 border-t border-[#DCD9D0] pt-4 dark:border-[#2E2C28]">
          <button
            type="button"
            disabled={isCleaning}
            onClick={handleStripAndDownload}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-[#0F766E] px-3 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" />
            {isCleaning
              ? "Membersihkan Kanvas..."
              : "Hapus Semua Metadata & Unduh"}
          </button>
        </div>
      </aside>
    </div>
  );
}
