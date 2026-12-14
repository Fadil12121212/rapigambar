"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Download, RotateCcw } from "lucide-react";
import { DropZone } from "@/components/DropZone";
import {
  canvasToBlob,
  downloadBlob,
  getBaseName,
  loadImageFromFile,
} from "@/lib/image-utils";
import { useClipboardPaste } from "@/lib/use-clipboard-paste";

type Position =
  | "top-left"
  | "top-center"
  | "top-right"
  | "center"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

export function WatermarkTool() {
  const [file, setFile] = useState<File | null>(null);
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [mode, setMode] = useState<"watermark" | "mockup">("watermark");

  // Watermark settings
  const [wmType, setWmType] = useState<"text" | "logo">("text");
  const [wmText, setWmText] = useState<string>("© mrfdl Studio");
  const [wmColor, setWmColor] = useState<string>("#FFFFFF");
  const [wmOpacity, setWmOpacity] = useState<number>(65);
  const [wmScale, setWmScale] = useState<number>(5);
  const [wmPos, setWmPos] = useState<Position>("bottom-right");
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);

  // Mockup settings
  const [browserTheme, setBrowserTheme] = useState<"light" | "dark">("dark");
  const [urlText, setUrlText] = useState<string>("rapigambar.app");
  const [framePadding, setFramePadding] = useState<number>(48);
  const [frameBg, setFrameBg] = useState<string>("#E4E4E7");

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mainImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    return () => {
      if (imgUrl) URL.revokeObjectURL(imgUrl);
    };
  }, [imgUrl]);

  const handleSelectMain = useCallback(
    async (files: File[]) => {
      const f = files[0];
      if (!f) return;
      if (imgUrl) URL.revokeObjectURL(imgUrl);
      const { img, objectUrl } = await loadImageFromFile(f);
      mainImgRef.current = img;
      setFile(f);
      setImgUrl(objectUrl);
      setNatural({ w: img.naturalWidth, h: img.naturalHeight });
    },
    [imgUrl]
  );

  useClipboardPaste(handleSelectMain);

  const handleSelectLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const { img, objectUrl } = await loadImageFromFile(f);
    setLogoImg(img);
    setWmType("logo");
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  };

  const renderToCanvas = (
    canvas: HTMLCanvasElement,
    targetImg: HTMLImageElement
  ) => {
    const w = targetImg.naturalWidth;
    const h = targetImg.naturalHeight;

    if (mode === "watermark") {
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(targetImg, 0, 0, w, h);

      ctx.save();
      ctx.globalAlpha = wmOpacity / 100;
      const margin = Math.max(16, Math.round(w * 0.03));

      if (wmType === "text" && wmText.trim()) {
        const fontSize = Math.max(14, Math.round((w * wmScale) / 100));
        ctx.font = `600 ${fontSize}px ui-sans-serif, system-ui, sans-serif`;
        ctx.fillStyle = wmColor;
        ctx.textBaseline = "middle";

        const metrics = ctx.measureText(wmText);
        const textW = metrics.width;
        const textH = fontSize;

        let x = margin;
        let y = margin + textH / 2;

        if (wmPos.includes("center") && wmPos !== "center") {
          x = (w - textW) / 2;
        } else if (wmPos.includes("right")) {
          x = w - textW - margin;
        }
        if (wmPos === "center") {
          x = (w - textW) / 2;
          y = h / 2;
        } else if (wmPos.startsWith("bottom")) {
          y = h - margin - textH / 2;
        }

        ctx.fillText(wmText, x, y);
      } else if (wmType === "logo" && logoImg) {
        const logoW = Math.max(24, Math.round((w * (wmScale * 3)) / 100));
        const logoH = Math.round(
          (logoImg.naturalHeight / logoImg.naturalWidth) * logoW
        );

        let x = margin;
        let y = margin;
        if (wmPos.includes("center") && wmPos !== "center") {
          x = (w - logoW) / 2;
        } else if (wmPos.includes("right")) {
          x = w - logoW - margin;
        }
        if (wmPos === "center") {
          x = (w - logoW) / 2;
          y = (h - logoH) / 2;
        } else if (wmPos.startsWith("bottom")) {
          y = h - logoH - margin;
        }

        ctx.drawImage(logoImg, x, y, logoW, logoH);
      }
      ctx.restore();
    } else {
      const scale = Math.max(1, w / 1000);
      const pad = Math.round(framePadding * scale);
      const barH = Math.round(40 * scale);
      const radius = Math.round(8 * scale);

      const totalW = w + pad * 2;
      const totalH = h + barH + pad * 2;

      canvas.width = totalW;
      canvas.height = totalH;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.fillStyle = frameBg;
      ctx.fillRect(0, 0, totalW, totalH);

      const winX = pad;
      const winY = pad;
      const winW = w;
      const winH = h + barH;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(winX, winY, winW, winH, radius);
      ctx.clip();

      ctx.fillStyle = browserTheme === "dark" ? "#111113" : "#FFFFFF";
      ctx.fillRect(winX, winY, winW, barH);

      const dotR = Math.round(5 * scale);
      const dotY = winY + barH / 2;
      const dots = ["#EF4444", "#F59E0B", "#10B981"];
      dots.forEach((col, idx) => {
        ctx.beginPath();
        ctx.arc(
          winX + Math.round(18 * scale) + idx * Math.round(16 * scale),
          dotY,
          dotR,
          0,
          Math.PI * 2
        );
        ctx.fillStyle = col;
        ctx.fill();
      });

      if (urlText.trim()) {
        const pillW = Math.min(winW * 0.45, Math.round(320 * scale));
        const pillH = Math.round(22 * scale);
        const pillX = winX + (winW - pillW) / 2;
        const pillY = winY + (barH - pillH) / 2;

        ctx.fillStyle = browserTheme === "dark" ? "#09090B" : "#FAFAFA";
        ctx.beginPath();
        ctx.roundRect(pillX, pillY, pillW, pillH, Math.round(4 * scale));
        ctx.fill();

        ctx.fillStyle = browserTheme === "dark" ? "#A1A1AA" : "#71717A";
        ctx.font = `${Math.round(11 * scale)}px ui-monospace, monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(urlText, winX + winW / 2, dotY);
      }

      ctx.fillStyle = browserTheme === "dark" ? "#27272A" : "#E4E4E7";
      ctx.fillRect(winX, winY + barH - 1, winW, 1);

      ctx.drawImage(targetImg, winX, winY + barH, w, h);
      ctx.restore();

      ctx.strokeStyle = browserTheme === "dark" ? "#27272A" : "#E4E4E7";
      ctx.lineWidth = Math.max(1, Math.round(scale));
      ctx.beginPath();
      ctx.roundRect(winX, winY, winW, winH, radius);
      ctx.stroke();
    }
  };

  useEffect(() => {
    if (!canvasRef.current || !mainImgRef.current || !natural) return;
    renderToCanvas(canvasRef.current, mainImgRef.current);
  });

  const handleDownload = async () => {
    if (!mainImgRef.current || !file) return;
    const exportCanvas = document.createElement("canvas");
    renderToCanvas(exportCanvas, mainImgRef.current);
    const blob = await canvasToBlob(exportCanvas, "image/png", 1);
    downloadBlob(
      blob,
      `${getBaseName(file.name)}-${mode === "mockup" ? "mockup" : "watermark"}.png`
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      {!file ? (
        <DropZone
          onFilesSelected={handleSelectMain}
          label="Pilih, seret, atau tempel (Ctrl+V) gambar untuk Watermark / Mockup"
          hint="Tambahkan watermark teks/logo atau bingkai jendela browser bersih."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_310px]">
          <div className="flex flex-col items-center justify-center rounded-lg border border-[#E4E4E7] bg-[#FFFFFF] p-4 dark:border-[#27272A] dark:bg-[#111113]">
            <div className="mb-3 flex w-full items-center justify-between border-b border-[#E4E4E7] pb-2.5 text-xs dark:border-[#27272A]">
              <span className="font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                {natural?.w}×{natural?.h} px
              </span>
              <button
                type="button"
                onClick={() => {
                  if (imgUrl) URL.revokeObjectURL(imgUrl);
                  setFile(null);
                  setImgUrl(null);
                  setNatural(null);
                }}
                className="inline-flex items-center gap-1 rounded-md border border-[#E4E4E7] px-2.5 py-1 text-xs hover:border-[#059669] dark:border-[#27272A]"
              >
                <RotateCcw className="h-3 w-3" />
                Ganti Gambar
              </button>
            </div>
            <canvas
              ref={canvasRef}
              className="max-h-[520px] max-w-full rounded-md border border-[#E4E4E7] object-contain dark:border-[#27272A]"
            />
          </div>

          <div className="space-y-4 rounded-lg border border-[#E4E4E7] bg-[#FFFFFF] p-4 dark:border-[#27272A] dark:bg-[#111113]">
            <div>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#A1A1AA]">
                Mode Studio
              </span>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setMode("watermark")}
                  className={`rounded-md border py-2 text-xs font-medium ${
                    mode === "watermark"
                      ? "border-[#059669] bg-[#059669]/10 text-[#059669]"
                      : "border-[#E4E4E7] bg-[#FAFAFA] dark:border-[#27272A] dark:bg-[#09090B]"
                  }`}
                >
                  Watermark
                </button>
                <button
                  type="button"
                  onClick={() => setMode("mockup")}
                  className={`rounded-md border py-2 text-xs font-medium ${
                    mode === "mockup"
                      ? "border-[#059669] bg-[#059669]/10 text-[#059669]"
                      : "border-[#E4E4E7] bg-[#FAFAFA] dark:border-[#27272A] dark:bg-[#09090B]"
                  }`}
                >
                  Bingkai Browser
                </button>
              </div>
            </div>

            {mode === "watermark" ? (
              <div className="space-y-3 border-t border-[#E4E4E7] pt-3 dark:border-[#27272A]">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setWmType("text")}
                    className={`rounded-md border py-1.5 text-xs ${
                      wmType === "text"
                        ? "border-[#059669] bg-[#059669]/10 text-[#059669]"
                        : "border-[#E4E4E7] dark:border-[#27272A]"
                    }`}
                  >
                    Teks
                  </button>
                  <label className="cursor-pointer rounded-md border border-[#E4E4E7] py-1.5 text-center text-xs hover:border-[#059669] dark:border-[#27272A]">
                    Unggah Logo
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleSelectLogo}
                      className="hidden"
                    />
                  </label>
                </div>

                {wmType === "text" && (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={wmText}
                      onChange={(e) => setWmText(e.target.value)}
                      placeholder="Teks watermark..."
                      className="w-full rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1.5 text-xs focus:border-[#059669] focus:outline-none dark:border-[#27272A] dark:bg-[#09090B]"
                    />
                    <div className="flex items-center justify-between text-xs">
                      <span>Warna Teks</span>
                      <input
                        type="color"
                        value={wmColor}
                        onChange={(e) => setWmColor(e.target.value)}
                        className="h-6 w-8 cursor-pointer rounded-md border border-[#E4E4E7] bg-transparent p-0"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <div className="flex justify-between text-xs">
                    <span>Skala</span>
                    <span className="font-mono tabular-nums text-[#059669]">
                      {wmScale}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={15}
                    value={wmScale}
                    onChange={(e) => setWmScale(Number(e.target.value))}
                    className="mt-1 h-1.5 w-full cursor-pointer accent-[#059669]"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs">
                    <span>Opasitas</span>
                    <span className="font-mono tabular-nums text-[#059669]">
                      {wmOpacity}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={wmOpacity}
                    onChange={(e) => setWmOpacity(Number(e.target.value))}
                    className="mt-1 h-1.5 w-full cursor-pointer accent-[#059669]"
                  />
                </div>

                <div>
                  <span className="text-xs font-medium">Posisi</span>
                  <div className="mt-1.5 grid grid-cols-3 gap-1">
                    {(
                      [
                        ["top-left", "Kiri Atas"],
                        ["top-center", "Atas"],
                        ["top-right", "Kanan Atas"],
                        ["bottom-left", "Kiri Bawah"],
                        ["center", "Tengah"],
                        ["bottom-right", "Kanan Bawah"],
                      ] as [Position, string][]
                    ).map(([pos, label]) => (
                      <button
                        key={pos}
                        type="button"
                        onClick={() => setWmPos(pos)}
                        className={`rounded-md border py-1.5 text-[11px] ${
                          wmPos === pos
                            ? "border-[#059669] bg-[#059669]/10 text-[#059669]"
                            : "border-[#E4E4E7] dark:border-[#27272A]"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3 border-t border-[#E4E4E7] pt-3 dark:border-[#27272A]">
                <div>
                  <span className="text-xs font-medium">Tema Jendela</span>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                    {(["light", "dark"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setBrowserTheme(t)}
                        className={`rounded-md border py-1.5 text-xs ${
                          browserTheme === t
                            ? "border-[#059669] bg-[#059669]/10 text-[#059669]"
                            : "border-[#E4E4E7] dark:border-[#27272A]"
                        }`}
                      >
                        {t === "light" ? "Terang" : "Gelap"}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium">Teks Address Bar</label>
                  <input
                    type="text"
                    value={urlText}
                    onChange={(e) => setUrlText(e.target.value)}
                    placeholder="contoh: rapigambar.app"
                    className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1.5 font-mono text-xs focus:border-[#059669] focus:outline-none dark:border-[#27272A] dark:bg-[#09090B]"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs">
                    <span>Padding Kanvas</span>
                    <span className="font-mono tabular-nums text-[#059669]">
                      {framePadding} px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={96}
                    step={8}
                    value={framePadding}
                    onChange={(e) => setFramePadding(Number(e.target.value))}
                    className="mt-1 h-1.5 w-full cursor-pointer accent-[#059669]"
                  />
                </div>

                <div>
                  <span className="text-xs font-medium">Latar Bingkai</span>
                  <div className="mt-1.5 flex items-center justify-between">
                    <div className="flex gap-1.5">
                      {["#E4E4E7", "#FAFAFA", "#18181B", "#059669"].map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setFrameBg(c)}
                          className={`h-6 w-6 rounded-md border ${
                            frameBg === c
                              ? "border-[#059669] ring-1 ring-[#059669]"
                              : "border-[#E4E4E7] dark:border-[#27272A]"
                          }`}
                          style={{ backgroundColor: c }}
                          aria-label={`Pilih latar ${c}`}
                        />
                      ))}
                    </div>
                    <input
                      type="color"
                      value={frameBg}
                      onChange={(e) => setFrameBg(e.target.value)}
                      className="h-6 w-7 cursor-pointer rounded-md border border-[#E4E4E7] bg-transparent p-0"
                    />
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleDownload}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#059669] px-3 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            >
              <Download className="h-4 w-4" />
              Unduh Hasil PNG
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
