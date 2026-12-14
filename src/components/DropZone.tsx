"use client";

import React, { useRef, useState } from "react";
import { UploadCloud } from "lucide-react";

interface DropZoneProps {
  onFilesSelected: (files: File[]) => void;
  multiple?: boolean;
  maxFiles?: number;
  accept?: string;
  label?: string;
  hint?: string;
  compact?: boolean;
}

export function DropZone({
  onFilesSelected,
  multiple = false,
  maxFiles = 20,
  accept = "image/jpeg,image/png,image/webp,image/avif,image/*",
  label = "Seret & lepas gambar, klik, atau tekan Ctrl+V",
  hint = "JPG, PNG, WebP, AVIF — Diproses lokal di browser",
  compact = false,
}: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const valid = Array.from(fileList).filter((f) =>
      f.type.startsWith("image/")
    );
    if (valid.length === 0) return;
    const limited = multiple ? valid.slice(0, maxFiles) : [valid[0]];
    onFilesSelected(limited);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      className={`group relative flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed transition-colors focus:outline-none focus:ring-1 focus:ring-[#059669] ${
        compact ? "px-4 py-5" : "px-6 py-10"
      } ${
        isDragging
          ? "border-[#059669] bg-[#059669]/5"
          : "border-[#E4E4E7] bg-[#FFFFFF] hover:border-[#059669]/70 dark:border-[#27272A] dark:bg-[#111113] dark:hover:border-[#059669]/70"
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <div
        className={`flex items-center justify-center rounded-md border border-[#E4E4E7] bg-[#FAFAFA] text-[#71717A] transition-colors group-hover:border-[#059669] group-hover:text-[#059669] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA] ${
          compact ? "mb-2 h-8 w-8" : "mb-3 h-10 w-10"
        }`}
      >
        <UploadCloud className={compact ? "h-4 w-4" : "h-5 w-5"} />
      </div>
      <p className="text-center text-xs font-medium text-[#09090B] dark:text-[#FAFAFA]">
        {label}
      </p>
      <p className="mt-1 text-center font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
        {hint} • Ctrl+V
      </p>
    </div>
  );
}
