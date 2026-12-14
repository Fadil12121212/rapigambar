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

  const [wmType, setWmType] = useState<"text" | "logo">("text");
  const [wmText, setWmText] = useState<string>("© mrfdl Studio");
  const [wmColor, setWmColor] = useState<string>("#FFFFFF");
  const [wmOpacity, setWmOpacity] = useState<number>(65);
  const [wmScale, setWmScale] = useState<number>(5);
  const [wmPos, setWmPos] = useState<Position>("bottom-right");
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);

  const [browserTheme, setBrowserTheme] = useState<"light" | "dark">("dark");
  const [urlText, setUrlText] = useState<string>("rapigambar.app");
  const [framePadding, setFramePadding] = useState<number>(48);
  const [frameBg, setFrameBg] = useState<string>("#EAE8E1");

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

      ctx.fillStyle = browserTheme === "dark" ? "#1C1B19" : "#FFFFFF";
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

        ctx.fillStyle = browserTheme === "dark" ? "#141312" : "#F5F4F0";
        ctx.beginPath();
        ctx.roundRect(pillX, pillY, pillW, pillH, Math.round(4 * scale));
        ctx.fill();

        ctx.fillStyle = browserTheme === "dark" ? "#9E9A90" : "#636059";
        ctx.font = `${Math.round(11 * scale)}px ui-monospace, monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(urlText, winX + winW / 2, dotY);
      }

      ctx.fillStyle = browserTheme === "dark" ? "#2E2C28" : "#DCD9D0";
      ctx.fillRect(winX, winY + barH - 1, winW, 1);

      ctx.drawImage(targetImg, winX, winY + barH, w, h);
      ctx.restore();

      ctx.strokeStyle = browserTheme === "dark" ? "#2E2C28" : "#DCD9D0";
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

  if (!file) {
    return (
      <DropZone
        onFilesSelected={handleSelectMain}
        label="Seret, klik, atau tempel (Ctrl+V) gambar untuk Watermark / Mockup"
        hint="Watermark teks/logo atau bingkai jendela browser bersih"
      />
    );
  }

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      {/* Left/Center Wide Canvas */}
      <div className="flex min-w-0 flex-1 flex-col bg-[#EAE8E1] dark:bg-[#0E0D0C]">
        <div className="flex items-center justify-between border-b border-[#DCD9D0] bg-[#F5F4F0] px-4 py-2 text-xs dark:border-[#2E2C28] dark:bg-[#141312]">
          <span className="font-mono text-[11px] tabular-nums text-[#636059] dark:text-[#9E9A90]">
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
            className="inline-flex items-center gap-1.5 rounded-md border border-[#DCD9D0] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium hover:border-[#0F766E] dark:border-[#2E2C28] dark:bg-[#1C1B19]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Ganti Gambar
          </button>
        </div>

        <div className="flex flex-1 items-center justify-center p-4 lg:p-6">
          <canvas
            ref={canvasRef}
            className="max-h-[66vh] max-w-full rounded-md border border-[#DCD9D0] object-contain dark:border-[#2E2C28]"
          />
        </div>
      </div>

      {/* Right Inspector */}
      <aside className="flex w-full shrink-0 flex-col justify-between border-t border-[#DCD9D0] bg-[#FFFFFF] p-4 dark:border-[#2E2C28] dark:bg-[#1C1B19] lg:w-80 xl:w-96 lg:border-t-0 lg:border-l">
        <div className="space-y-4">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#636059] dark:text-[#9E9A90]">
              Mode Studio
            </span>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setMode("watermark")}
                className={`rounded-md border py-2 text-xs font-medium ${
                  mode === "watermark"
                    ? "border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6] dark:text-[#14B8A6]"
                    : "border-[#DCD9D0] bg-[#F5F4F0] dark:border-[#2E2C28] dark:bg-[#141312]"
                }`}
              >
                Watermark
              </button>
              <button
                type="button"
                onClick={() => setMode("mockup")}
                className={`rounded-md border py-2 text-xs font-medium ${
                  mode === "mockup"
                    ? "border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6] dark:text-[#14B8A6]"
                    : "border-[#DCD9D0] bg-[#F5F4F0] dark:border-[#2E2C28] dark:bg-[#141312]"
                }`}
              >
                Bingkai Browser
              </button>
            </div>
          </div>

          {mode === "watermark" ? (
            <div className="space-y-3 border-t border-[#DCD9D0] pt-3 dark:border-[#2E2C28]">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setWmType("text")}
                  className={`rounded-md border py-1.5 text-xs ${
                    wmType === "text"
                      ? "border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6] dark:text-[#14B8A6]"
                      : "border-[#DCD9D0] dark:border-[#2E2C28]"
                  }`}
                >
                  Teks
                </button>
                <label className="cursor-pointer rounded-md border border-[#DCD9D0] py-1.5 text-center text-xs hover:border-[#0F766E] dark:border-[#2E2C28]">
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
                    className="w-full rounded-md border border-[#DCD9D0] bg-[#F5F4F0] px-2.5 py-1.5 text-xs focus:border-[#0F766E] focus:outline-none dark:border-[#2E2C28] dark:bg-[#141312]"
                  />
                  <div className="flex items-center justify-between text-xs">
                    <span>Warna Teks</span>
                    <input
                      type="color"
                      value={wmColor}
                      onChange={(e) => setWmColor(e.target.value)}
                      className="h-6 w-8 cursor-pointer rounded-md border border-[#DCD9D0] bg-transparent p-0"
                    />
                  </div>
                </div>
              )}

              <div>
                <div className="flex justify-between text-xs">
                  <span>Skala</span>
                  <span className="font-mono tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                    {wmScale}%
                  </span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={15}
                  value={wmScale}
                  onChange={(e) => setWmScale(Number(e.target.value))}
                  className="mt-1 h-1.5 w-full cursor-pointer accent-[#0F766E]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <span>Opasitas</span>
                  <span className="font-mono tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                    {wmOpacity}%
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={wmOpacity}
                  onChange={(e) => setWmOpacity(Number(e.target.value))}
                  className="mt-1 h-1.5 w-full cursor-pointer accent-[#0F766E]"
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
                          ? "border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6] dark:text-[#14B8A6]"
                          : "border-[#DCD9D0] dark:border-[#2E2C28]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3 border-t border-[#DCD9D0] pt-3 dark:border-[#2E2C28]">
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
                          ? "border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6] dark:text-[#14B8A6]"
                          : "border-[#DCD9D0] dark:border-[#2E2C28]"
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
                  className="mt-1 w-full rounded-md border border-[#DCD9D0] bg-[#F5F4F0] px-2.5 py-1.5 font-mono text-xs focus:border-[#0F766E] focus:outline-none dark:border-[#2E2C28] dark:bg-[#141312]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <span>Padding Kanvas</span>
                  <span className="font-mono tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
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
                  className="mt-1 h-1.5 w-full cursor-pointer accent-[#0F766E]"
                />
              </div>

              <div>
                <span className="text-xs font-medium">Latar Bingkai</span>
                <div className="mt-1.5 flex items-center justify-between">
                  <div className="flex gap-1.5">
                    {["#EAE8E1", "#FFFFFF", "#181715", "#0F766E"].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setFrameBg(c)}
                        className={`h-6 w-6 rounded-md border ${
                          frameBg === c
                            ? "border-[#0F766E] ring-1 ring-[#0F766E]"
                            : "border-[#DCD9D0] dark:border-[#2E2C28]"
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
                    className="h-6 w-7 cursor-pointer rounded-md border border-[#DCD9D0] bg-transparent p-0"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 border-t border-[#DCD9D0] pt-4 dark:border-[#2E2C28]">
          <button
            type="button"
            onClick={handleDownload}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-[#0F766E] px-3 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
          >
            <Download className="h-4 w-4" />
            Unduh Hasil PNG
          </button>
        </div>
      </aside>
    </div>
  );
}
