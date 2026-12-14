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
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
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
  group: "optimasi" | "dimensi";
  icon: React.ComponentType<{ className?: string }>;
}

export const STUDIO_TOOLS: ToolMeta[] = [
  {
    id: "bg-remove",
    label: "Hapus Background HD",
    description:
      "Segmentasi subjek WASM lokal dengan perbandingan geser & latar solid.",
    group: "optimasi",
    icon: Eraser,
  },
  {
    id: "compress",
    label: "Kompres Ukuran",
    description:
      "Kompres hingga 20 gambar berdasarkan kualitas atau batas ukuran KB.",
    group: "optimasi",
    icon: Minimize2,
  },
  {
    id: "convert",
    label: "Konversi Format",
    description: "Ubah format JPG, PNG, WebP, dan AVIF massal di browser.",
    group: "optimasi",
    icon: RefreshCw,
  },
  {
    id: "crop",
    label: "Potong & Pas Foto",
    description:
      "Preset Pas Foto 3×4, 4×6, Marketplace 1:1, 9:16, 16:9, atau Bebas.",
    group: "dimensi",
    icon: Crop,
  },
  {
    id: "resize",
    label: "Ubah Ukuran",
    description:
      "Skala piksel atau persentase massal dengan penguncian rasio aspek.",
    group: "dimensi",
    icon: Maximize2,
  },
  {
    id: "watermark",
    label: "Watermark & Mockup",
    description: "Watermark teks/logo atau bingkai jendela browser bersih.",
    group: "dimensi",
    icon: Stamp,
  },
  {
    id: "exif",
    label: "Inspeksi & Hapus EXIF",
    description: "Periksa kamera/GPS tertanam dan bersihkan metadata pribadi.",
    group: "dimensi",
    icon: ShieldAlert,
  },
];

const TOOL_GROUPS: { id: "optimasi" | "dimensi"; title: string }[] = [
  { id: "optimasi", title: "OPTIMASI & SEGMENTASI" },
  { id: "dimensi", title: "DIMENSI, BINGKAI & PRIVASI" },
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
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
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
    setMobileOpen(false);
  };

  const renderSidebar = (isMobileDrawer: boolean) => {
    const isCompact = !isMobileDrawer && collapsed;

    return (
      <div className="flex h-full flex-col justify-between bg-[#FFFFFF] dark:bg-[#1C1B19]">
        <div>
          {/* Sidebar Header (52px) */}
          <div
            className={`flex h-[52px] items-center border-b border-[#DCD9D0] dark:border-[#2E2C28] ${
              isCompact ? "justify-center px-2" : "justify-between px-3.5"
            }`}
          >
            {!isCompact && (
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#0F766E] text-white">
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
            )}

            {isMobileDrawer ? (
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-md p-1.5 text-[#636059] hover:text-[#181715] dark:text-[#9E9A90] dark:hover:text-[#F4F2ED]"
                aria-label="Tutup navigasi"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCollapsed((v) => !v)}
                className="rounded-md p-1.5 text-[#636059] transition-colors hover:bg-[#F5F4F0] hover:text-[#181715] dark:text-[#9E9A90] dark:hover:bg-[#141312] dark:hover:text-[#F4F2ED]"
                aria-label={collapsed ? "Perluas sidebar" : "Lipat sidebar"}
                title={collapsed ? "Perluas sidebar" : "Lipat sidebar"}
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>
            )}
          </div>

          {/* Grouped 7 Tools */}
          <nav
            aria-label="Navigasi Alat Studio"
            className="space-y-4 px-2 py-3"
          >
            {TOOL_GROUPS.map((group) => {
              const tools = STUDIO_TOOLS.filter((t) => t.group === group.id);
              return (
                <div key={group.id}>
                  {!isCompact && (
                    <div className="mb-1.5 px-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#636059] dark:text-[#9E9A90]">
                      {group.title}
                    </div>
                  )}
                  <div className="space-y-0.5">
                    {tools.map((tool) => {
                      const Icon = tool.icon;
                      const isActive = tool.id === activeTool;
                      return (
                        <button
                          key={tool.id}
                          type="button"
                          onClick={() => handleSelect(tool.id)}
                          title={isCompact ? tool.label : undefined}
                          className={`flex w-full items-center rounded-md text-xs font-medium transition-colors ${
                            isCompact
                              ? "justify-center p-2"
                              : "gap-2.5 px-2.5 py-2 text-left"
                          } ${
                            isActive
                              ? "bg-[#0F766E] text-white"
                              : "text-[#181715] hover:bg-[#F5F4F0] dark:text-[#F4F2ED] dark:hover:bg-[#141312]"
                          }`}
                        >
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isActive
                                ? "text-white"
                                : "text-[#636059] dark:text-[#9E9A90]"
                            }`}
                          />
                          {!isCompact && (
                            <span className="truncate">{tool.label}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="border-t border-[#DCD9D0] p-2.5 dark:border-[#2E2C28]">
          {isCompact ? (
            <div className="flex flex-col items-center gap-2">
              <HardDrive
                className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#14B8A6]"
                aria-label="100% Offline di Browser"
              />
              <a
                href="https://github.com/Fadil12121212"
                target="_blank"
                rel="noopener noreferrer"
                title="mrfdl di GitHub"
                className="font-mono text-[10px] font-medium text-[#636059] hover:text-[#0F766E] dark:text-[#9E9A90] dark:hover:text-[#14B8A6]"
              >
                mrfdl
              </a>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2 rounded-md border border-[#DCD9D0] bg-[#F5F4F0] px-2.5 py-1.5 text-[11px] text-[#636059] dark:border-[#2E2C28] dark:bg-[#141312] dark:text-[#9E9A90]">
                <HardDrive className="h-3.5 w-3.5 shrink-0 text-[#0F766E] dark:text-[#14B8A6]" />
                <span>100% Offline di Browser</span>
              </div>
              <div className="flex items-center justify-between px-1 text-xs">
                <span className="text-[#636059] dark:text-[#9E9A90]">
                  Pembuat
                </span>
                <a
                  href="https://github.com/Fadil12121212"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono font-medium text-[#181715] hover:text-[#0F766E] dark:text-[#F4F2ED] dark:hover:text-[#14B8A6]"
                >
                  mrfdl
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-[#F5F4F0] text-[#181715] dark:bg-[#141312] dark:text-[#F4F2ED]">
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-[#DCD9D0] transition-[width] duration-150 dark:border-[#2E2C28] md:block ${
          collapsed ? "w-14" : "w-60"
        }`}
      >
        <div className="sticky top-0 h-screen">{renderSidebar(false)}</div>
      </aside>

      {/* Mobile Drawer Sidebar (< 768px) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-60 border-r border-[#DCD9D0] dark:border-[#2E2C28]">
            {renderSidebar(true)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Workspace Header (52px) */}
        <header className="sticky top-0 z-30 flex h-[52px] items-center justify-between gap-3 border-b border-[#DCD9D0] bg-[#FFFFFF] px-3 dark:border-[#2E2C28] dark:bg-[#1C1B19] lg:px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#DCD9D0] bg-[#F5F4F0] text-[#181715] hover:border-[#0F766E] dark:border-[#2E2C28] dark:bg-[#141312] dark:text-[#F4F2ED] md:hidden"
              aria-label="Buka menu alat"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold text-[#181715] dark:text-[#F4F2ED]">
                {currentTool.label}
              </h1>
              <p className="hidden truncate text-xs text-[#636059] dark:text-[#9E9A90] sm:block">
                {currentTool.description}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden rounded-md border border-[#DCD9D0] bg-[#F5F4F0] px-2 py-1 font-mono text-[10px] font-medium text-[#636059] dark:border-[#2E2C28] dark:bg-[#141312] dark:text-[#9E9A90] lg:inline-block">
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
              title={
                isDark
                  ? "Mode Terang (Paper Studio)"
                  : "Mode Gelap (Darkroom Studio)"
              }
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

        {/* Main Full-Canvas Workspace */}
        <main className="flex min-h-0 flex-1 flex-col">{children}</main>
      </div>
    </div>
  );
}
