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
  Menu,
  X,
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
  shortLabel: string;
  description: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const STUDIO_TOOLS: ToolMeta[] = [
  {
    id: "bg-remove",
    label: "Hapus Background HD",
    shortLabel: "Hapus BG",
    description: "Segmentasi subjek ONNX/WASM di browser dengan pratinjau geser & latar solid.",
    badge: "WASM",
    icon: Eraser,
  },
  {
    id: "compress",
    label: "Kompres Ukuran (Batch)",
    shortLabel: "Kompres",
    description: "Kompres hingga 20 foto sekaligus berdasarkan kualitas atau target batas KB.",
    badge: "ZIP",
    icon: Minimize2,
  },
  {
    id: "convert",
    label: "Konversi Format Massal",
    shortLabel: "Konversi",
    description: "Ubah JPG, PNG, WebP, dan AVIF secara massal dengan isi latar transparan.",
    badge: "4 FMT",
    icon: RefreshCw,
  },
  {
    id: "crop",
    label: "Potong & Pas Foto",
    shortLabel: "Potong",
    description: "Preset presisi Pas Foto 3×4, 4×6, Marketplace 1:1, Story 9:16, dan 16:9.",
    badge: "PRESET",
    icon: Crop,
  },
  {
    id: "resize",
    label: "Ubah Ukuran Piksel",
    shortLabel: "Resize",
    description: "Ubah lebar/tinggi banyak gambar sekaligus via piksel atau persentase.",
    badge: "BULK",
    icon: Maximize2,
  },
  {
    id: "watermark",
    label: "Watermark & Mockup",
    shortLabel: "Watermark",
    description: "Tambahkan watermark teks/logo atau bingkai jendela browser bersih.",
    badge: "CANVAS",
    icon: Stamp,
  },
  {
    id: "exif",
    label: "Inspeksi & Hapus EXIF",
    shortLabel: "Hapus EXIF",
    description: "Periksa kamera/GPS tertanam dan bersihkan metadata pribadi sebelum berbagi.",
    badge: "PRIVASI",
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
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

  const handleSelect = (id: ToolId) => {
    onSelectTool(id);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#FFFFFF] dark:bg-[#111113]">
      <div>
        <div className="flex h-14 items-center justify-between border-b border-[#E4E4E7] px-4 dark:border-[#27272A]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded bg-[#059669] text-white">
              <svg
                width="16"
                height="16"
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
            <div className="leading-none">
              <span className="text-sm font-semibold tracking-tight text-[#09090B] dark:text-[#FAFAFA]">
                RapiGambar
              </span>
              <span className="mt-0.5 block font-mono text-[10px] uppercase tracking-wider text-[#71717A] dark:text-[#A1A1AA]">
                Studio v1.0
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded p-1 text-[#71717A] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA] lg:hidden"
            aria-label="Tutup menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-2.5 py-3">
          <div className="mb-2 px-2 font-mono text-[10px] font-medium uppercase tracking-wider text-[#71717A] dark:text-[#A1A1AA]">
            Alat Studio (7)
          </div>
          <nav className="space-y-0.5" aria-label="Navigasi Alat Studio">
            {STUDIO_TOOLS.map((tool) => {
              const Icon = tool.icon;
              const isActive = tool.id === activeTool;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => handleSelect(tool.id)}
                  className={`flex w-full items-center justify-between rounded px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                    isActive
                      ? "bg-[#059669]/10 text-[#059669] dark:bg-[#059669]/15"
                      : "text-[#09090B] hover:bg-[#FAFAFA] dark:text-[#FAFAFA] dark:hover:bg-[#09090B]"
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive
                          ? "text-[#059669]"
                          : "text-[#71717A] dark:text-[#A1A1AA]"
                      }`}
                    />
                    <span className="truncate">{tool.label}</span>
                  </span>
                  <span
                    className={`ml-2 shrink-0 rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider ${
                      isActive
                        ? "border-[#059669]/40 text-[#059669]"
                        : "border-[#E4E4E7] text-[#71717A] dark:border-[#27272A] dark:text-[#A1A1AA]"
                    }`}
                  >
                    {tool.badge}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="border-t border-[#E4E4E7] p-3 dark:border-[#27272A]">
        <div className="mb-2.5 flex items-center gap-2 rounded border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-2 text-[11px] text-[#71717A] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]">
          <HardDrive className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
          <span>100% Lokal di Browser. File tidak pernah diunggah.</span>
        </div>
        <div className="flex items-center justify-between px-1 text-xs">
          <span className="text-[#71717A] dark:text-[#A1A1AA]">Pembuat</span>
          <a
            href="https://github.com/Fadil12121212"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-mono font-medium text-[#09090B] hover:text-[#059669] dark:text-[#FAFAFA] dark:hover:text-[#059669]"
          >
            mrfdl
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#FAFAFA] text-[#09090B] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      {/* Desktop Left Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-[#E4E4E7] dark:border-[#27272A] lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 border-r border-[#E4E4E7] dark:border-[#27272A]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Workspace Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#E4E4E7] bg-[#FFFFFF] px-4 dark:border-[#27272A] dark:bg-[#111113] lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded border border-[#E4E4E7] p-1.5 text-[#09090B] hover:border-[#059669] dark:border-[#27272A] dark:text-[#FAFAFA] lg:hidden"
              aria-label="Buka menu alat"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-sm font-semibold text-[#09090B] dark:text-[#FAFAFA]">
                  {currentTool.label}
                </h1>
                <span className="hidden rounded border border-[#E4E4E7] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#71717A] dark:border-[#27272A] dark:text-[#A1A1AA] sm:inline-block">
                  {currentTool.badge}
                </span>
              </div>
              <p className="hidden truncate text-xs text-[#71717A] dark:text-[#A1A1AA] md:block">
                {currentTool.description}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <a
              href="https://github.com/Fadil12121212"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1.5 rounded border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1.5 font-mono text-xs font-medium text-[#09090B] transition-colors hover:border-[#059669] hover:text-[#059669] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#FAFAFA] dark:hover:border-[#059669] sm:inline-flex"
            >
              <span>oleh mrfdl</span>
              <ExternalLink className="h-3 w-3" />
            </a>
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#E4E4E7] bg-[#FAFAFA] text-[#09090B] transition-colors hover:border-[#059669] hover:text-[#059669] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#FAFAFA] dark:hover:border-[#059669]"
              aria-label={isDark ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
              title={isDark ? "Mode Terang" : "Mode Gelap"}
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

        {/* Mobile Quick Tool Bar */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-[#E4E4E7] bg-[#FFFFFF] px-4 py-2 dark:border-[#27272A] dark:bg-[#111113] lg:hidden">
          {STUDIO_TOOLS.map((tool) => {
            const isActive = tool.id === activeTool;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => handleSelect(tool.id)}
                className={`shrink-0 rounded border px-2.5 py-1 text-xs font-medium transition-colors ${
                  isActive
                    ? "border-[#059669] bg-[#059669] text-white"
                    : "border-[#E4E4E7] bg-[#FAFAFA] text-[#09090B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#FAFAFA]"
                }`}
              >
                {tool.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Workspace Content */}
        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
