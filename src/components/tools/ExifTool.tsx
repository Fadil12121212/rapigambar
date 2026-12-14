"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  MapPin,
  RotateCcw,
  ShieldCheck,
  ShieldAlert,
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

export function ExifTool() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [report, setReport] = useState<ExifReport | null>(null);
  const [cleanBlob, setCleanBlob] = useState<Blob | null>(null);
  const [cleanVerified, setCleanVerified] = useState<boolean>(false);
  const [isCleaning, setIsCleaning] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleSelect = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setCleanBlob(null);
    setCleanVerified(false);

    const buffer = await f.arrayBuffer();
    const parsed = parseImageMetadata(buffer);
    setReport(parsed);

    const { img, objectUrl } = await loadImageFromFile(f);
    setFile(f);
    setPreviewUrl(objectUrl);
    setDims({ w: img.naturalWidth, h: img.naturalHeight });
  };

  const handleStripAndVerify = async () => {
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
      setCleanBlob(stripped);
      setCleanVerified(
        !verifyParsed.hasExif &&
          !verifyParsed.hasGps &&
          verifyParsed.tags.length === 0
      );
    } finally {
      setIsCleaning(false);
    }
  };

  const handleDownloadClean = () => {
    if (!cleanBlob || !file) return;
    const ext = getExtensionForMime(cleanBlob.type);
    downloadBlob(cleanBlob, `${getBaseName(file.name)}-bersih.${ext}`);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      {!file ? (
        <DropZone
          onFilesSelected={handleSelect}
          label="Pilih foto untuk inspeksi & penghapusan metadata EXIF/GPS"
          hint="Deteksi lokasi GPS, merek kamera, dan hapus seluruh metadata pribadi secara lokal."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
          {/* Preview & Action */}
          <div className="space-y-4 rounded-md border border-[#E4E4E7] bg-[#FFFFFF] p-4 dark:border-[#27272A] dark:bg-[#111113]">
            <div className="flex items-center justify-between border-b border-[#E4E4E7] pb-2.5 text-xs dark:border-[#27272A]">
              <span className="truncate font-medium">{file.name}</span>
              <button
                type="button"
                onClick={() => {
                  if (previewUrl) URL.revokeObjectURL(previewUrl);
                  setFile(null);
                  setPreviewUrl(null);
                  setReport(null);
                  setCleanBlob(null);
                }}
                className="inline-flex shrink-0 items-center gap-1 rounded border border-[#E4E4E7] px-2 py-1 text-xs hover:border-[#059669] dark:border-[#27272A]"
              >
                <RotateCcw className="h-3 w-3" />
                Ganti
              </button>
            </div>

            <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded border border-[#E4E4E7] bg-[#FAFAFA] dark:border-[#27272A] dark:bg-[#09090B]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl ?? ""}
                alt="Pratinjau foto"
                className="max-h-full max-w-full object-contain"
              />
            </div>

            <div className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-[#71717A] dark:text-[#A1A1AA]">
                  Dimensi
                </span>
                <span className="font-mono tabular-nums">
                  {dims ? `${dims.w}×${dims.h} px` : "-"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#71717A] dark:text-[#A1A1AA]">
                  Ukuran Asli
                </span>
                <span className="font-mono tabular-nums">
                  {formatBytes(file.size)}
                </span>
              </div>
              {cleanBlob && (
                <div className="flex justify-between">
                  <span className="text-[#71717A] dark:text-[#A1A1AA]">
                    Ukuran Bersih
                  </span>
                  <span className="font-mono tabular-nums text-[#059669]">
                    {formatBytes(cleanBlob.size)}
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-2 border-t border-[#E4E4E7] pt-3 dark:border-[#27272A]">
              <button
                type="button"
                disabled={isCleaning}
                onClick={handleStripAndVerify}
                className="flex w-full items-center justify-center gap-2 rounded bg-[#059669] px-3 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                <ShieldCheck className="h-4 w-4" />
                {isCleaning ? "Membersihkan Kanvas..." : "Hapus Semua Metadata"}
              </button>

              {cleanBlob && (
                <button
                  type="button"
                  onClick={handleDownloadClean}
                  className="flex w-full items-center justify-center gap-2 rounded border border-[#E4E4E7] bg-[#09090B] px-3 py-2 text-xs font-semibold text-[#FAFAFA] dark:border-[#27272A] dark:bg-[#FAFAFA] dark:text-[#09090B]"
                >
                  <Download className="h-4 w-4" />
                  Unduh Foto Bersih
                </button>
              )}
            </div>
          </div>

          {/* Metadata Inspection Table */}
          <div className="space-y-4">
            {cleanVerified && (
              <div className="flex items-center gap-2.5 rounded-md border border-[#059669]/40 bg-[#059669]/10 p-3 text-xs text-[#059669]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Kanvas telah ditulis ulang. Verifikasi biner mengonfirmasi{" "}
                  <strong>0 tag EXIF/GPS</strong> tersisa pada berkas output.
                </span>
              </div>
            )}

            <div className="rounded-md border border-[#E4E4E7] bg-[#FFFFFF] dark:border-[#27272A] dark:bg-[#111113]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] px-4 py-3 dark:border-[#27272A]">
                <div className="flex items-center gap-2">
                  {report?.hasGps || report?.hasExif ? (
                    <ShieldAlert className="h-4 w-4 text-amber-500" />
                  ) : (
                    <ShieldCheck className="h-4 w-4 text-[#059669]" />
                  )}
                  <h2 className="text-xs font-semibold uppercase tracking-wider">
                    Laporan Inspeksi Metadata
                  </h2>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {report?.segmentsFound.length ? (
                    report.segmentsFound.map((seg) => (
                      <span
                        key={seg}
                        className="rounded border border-[#E4E4E7] px-1.5 py-0.5 font-mono text-[10px] dark:border-[#27272A]"
                      >
                        {seg}
                      </span>
                    ))
                  ) : (
                    <span className="font-mono text-[11px] text-[#059669]">
                      Tidak ada segmen EXIF/XMP
                    </span>
                  )}
                </div>
              </div>

              {report?.hasGps && (
                <div className="flex items-center gap-2 border-b border-[#E4E4E7] bg-amber-500/10 px-4 py-2.5 text-xs text-amber-700 dark:border-[#27272A] dark:text-amber-400">
                  <MapPin className="h-4 w-4 shrink-0" />
                  <span>
                    Koordinat lokasi GPS terdeteksi dalam foto ini. Disarankan
                    menghapus metadata sebelum dibagikan ke publik.
                  </span>
                </div>
              )}

              {report && report.tags.length > 0 ? (
                <div className="divide-y divide-[#E4E4E7] dark:divide-[#27272A]">
                  {report.tags.map((tag, idx) => (
                    <div
                      key={`${tag.label}-${idx}`}
                      className="flex items-center justify-between gap-4 px-4 py-2.5 text-xs"
                    >
                      <span className="text-[#71717A] dark:text-[#A1A1AA]">
                        {tag.label}
                      </span>
                      <span className="text-right font-mono tabular-nums font-medium">
                        {tag.value}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-6 text-center text-xs text-[#71717A] dark:text-[#A1A1AA]">
                  Tidak ditemukan tag EXIF kamera atau GPS yang terbaca pada file
                  ini. Anda tetap dapat menulis ulang kanvas untuk memastikan
                  file 100% bersih.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
