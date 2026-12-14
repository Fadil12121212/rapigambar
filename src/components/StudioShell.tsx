"use client";

import React, { useState, useSyncExternalStore } from "react";
import {
  Eraser,
  Minimize2,
  RefreshCw,
  Crop,
  Maximize2,
  Stamp,
  ShieldAlert,
  Sun,
  Moon,
  ExternalLink,
  HardDrive,
} from "lucide-react";

export type ToolId =
  | "bg-remove"
  | "compress"
  | "convert"
  | "crop"
  | "resize"
  | "watermark"
  | "exif";

export interface ToolMeta {
  id: ToolId;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const STUDIO_TOOLS: ToolMeta[] = [
  {
    id: "bg-remove",
    label: "Hapus BG",
    description: "Segmentasi subjek WASM lokal dengan perbandingan geser & latar solid.",
    icon: Eraser,
  },
  {
    id: "compress",
    label: "Kompres",
    description: "Kompres hingga 20 gambar berdasarkan kualitas atau batas ukuran KB.",
    icon: Minimize2,
  },
  {
    id: "convert",
    label: "Konversi",
    description: "Ubah format JPG, PNG, WebP, dan AVIF massal di browser.",
    icon: RefreshCw,
  },
  {
    id: "crop",
    label: "Potong & Pas Foto",
    description: "Preset Pas Foto 3×4, 4×6, Marketplace 1:1, 9:16, 16:9, atau Bebas.",
    icon: Crop,
  },
  {
    id: "resize",
    label: "Ubah Ukuran",
    description: "Skala piksel atau persentase massal dengan penguncian rasio aspek.",
    icon: Maximize2,
  },
  {
    id: "watermark",
    label: "Watermark & Mockup",
    description: "Watermark teks/logo atau bingkai jendela browser bersih.",
    icon: Stamp,
  },
  {
    id: "exif",
    label: "Inspeksi EXIF",
    description: "Periksa kamera/GPS tertanam dan bersihkan metadata pribadi.",
    icon: ShieldAlert,
  },
];

interface StudioShellProps {
  activeTool: ToolId;
  onSelectTool: (id: ToolId) => void;
  children: React.ReactNode;
}

const emptySubscribe = () => () => {};

function useIsMounted() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

export function StudioShell({
  activeTool,
  onSelectTool,
  children,
}: StudioShellProps) {
  const mounted = useIsMounted();
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document === "undefined") return false;
    return document.documentElement.classList.contains("dark");
  });

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (nextDark) {
      document.documentElement.classList.add("dark");
      try {
        localStorage.setItem("rapigambar-theme", "dark");
      } catch {
        // ignore storage errors
      }
    } else {
      document.documentElement.classList.remove("dark");
      try {
        localStorage.setItem("rapigambar-theme", "light");
      } catch {
        // ignore storage errors
      }
    }
  };

  const currentTool =
    STUDIO_TOOLS.find((t) => t.id === activeTool) ?? STUDIO_TOOLS[0];

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F4F0] text-[#181715] dark:bg-[#141312] dark:text-[#F4F2ED]">
      {/* Top Atelier Header (52px) */}
      <header className="sticky top-0 z-30 flex h-[52px] items-center justify-between gap-3 border-b border-[#DCD9D0] bg-[#FFFFFF] px-3 dark:border-[#2E2C28] dark:bg-[#1C1B19] lg:px-4">
        {/* Left: Brand Identity */}
        <div className="flex shrink-0 items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#0F766E] text-white">
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21 15 16 10 5 21" />
            </svg>
          </div>
          <span className="text-sm font-semibold tracking-tight text-[#181715] dark:text-[#F4F2ED]">
            RapiGambar
          </span>
        </div>

        {/* Center: Top Tool Dock (7 horizontal tabs, scrollable on small screens) */}
        <nav
          aria-label="Dock Alat Studio"
          className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-1 lg:justify-center"
        >
          {STUDIO_TOOLS.map((tool) => {
            const Icon = tool.icon;
            const isActive = tool.id === activeTool;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onSelectTool(tool.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? "border-[#0F766E] bg-[#0F766E] text-white"
                    : "border-transparent text-[#636059] hover:border-[#DCD9D0] hover:bg-[#F5F4F0] hover:text-[#181715] dark:text-[#9E9A90] dark:hover:border-[#2E2C28] dark:hover:bg-[#141312] dark:hover:text-[#F4F2ED]"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tool.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Ctrl+V Badge, Theme Toggle, mrfdl Link */}
        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden rounded-md border border-[#DCD9D0] bg-[#F5F4F0] px-2 py-1 font-mono text-[10px] font-medium text-[#636059] dark:border-[#2E2C28] dark:bg-[#141312] dark:text-[#9E9A90] xl:inline-block">
            Ctrl+V
          </span>

          <a
            href="https://github.com/Fadil12121212"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden items-center gap-1 rounded-md border border-[#DCD9D0] bg-[#F5F4F0] px-2.5 py-1 font-mono text-xs font-medium text-[#181715] transition-colors hover:border-[#0F766E] hover:text-[#0F766E] dark:border-[#2E2C28] dark:bg-[#141312] dark:text-[#F4F2ED] dark:hover:border-[#14B8A6] dark:hover:text-[#14B8A6] sm:inline-flex"
          >
            <span>mrfdl</span>
            <ExternalLink className="h-3 w-3" />
          </a>

          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#DCD9D0] bg-[#F5F4F0] text-[#181715] transition-colors hover:border-[#0F766E] hover:text-[#0F766E] dark:border-[#2E2C28] dark:bg-[#141312] dark:text-[#F4F2ED] dark:hover:border-[#14B8A6] dark:hover:text-[#14B8A6]"
            aria-label={isDark ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
            title={isDark ? "Mode Terang (Paper Studio)" : "Mode Gelap (Darkroom Studio)"}
          >
            {mounted ? (
              isDark ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )
            ) : (
              <Sun className="h-4 w-4 opacity-0" />
            )}
          </button>
        </div>
      </header>

      {/* Full-Canvas Workspace */}
      <main className="flex min-h-0 flex-1 flex-col">{children}</main>

      {/* Bottom Status Bar (28px) */}
      <footer className="flex h-7 shrink-0 items-center justify-between border-t border-[#DCD9D0] bg-[#FFFFFF] px-3 text-[11px] text-[#636059] dark:border-[#2E2C28] dark:bg-[#1C1B19] dark:text-[#9E9A90] lg:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <HardDrive className="h-3 w-3 shrink-0 text-[#0F766E] dark:text-[#14B8A6]" />
          <span className="truncate">
            100% Offline di Browser — {currentTool.description}
          </span>
        </div>
        <div className="ml-3 flex shrink-0 items-center gap-2 font-mono">
          <span>oleh</span>
          <a
            href="https://github.com/Fadil12121212"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[#181715] hover:text-[#0F766E] dark:text-[#F4F2ED] dark:hover:text-[#14B8A6]"
          >
            mrfdl
          </a>
        </div>
      </footer>
    </div>
  );
}
