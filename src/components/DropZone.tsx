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
  label = "Seret & lepas gambar, klik untuk memilih, atau tekan Ctrl+V",
  hint = "JPG, PNG, WebP, AVIF — 100% Lokal di Browser",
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

  if (compact) {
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
        className={`flex cursor-pointer items-center justify-between gap-3 rounded-md border border-dashed px-3.5 py-2.5 transition-colors focus:outline-none focus:ring-1 focus:ring-[#0F766E] ${
          isDragging
            ? "border-[#0F766E] bg-[#0F766E]/10"
            : "border-[#DCD9D0] bg-[#FFFFFF] hover:border-[#0F766E] dark:border-[#2E2C28] dark:bg-[#1C1B19] dark:hover:border-[#14B8A6]"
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
        <div className="flex items-center gap-2.5 text-xs">
          <UploadCloud className="h-4 w-4 text-[#0F766E] dark:text-[#14B8A6]" />
          <span className="font-medium text-[#181715] dark:text-[#F4F2ED]">
            {label}
          </span>
        </div>
        <span className="hidden font-mono text-[11px] text-[#636059] dark:text-[#9E9A90] sm:inline">
          Ctrl+V
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-1 items-center justify-center p-6">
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
        className={`group flex w-full max-w-xl cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-8 py-16 transition-colors focus:outline-none focus:ring-1 focus:ring-[#0F766E] ${
          isDragging
            ? "border-[#0F766E] bg-[#0F766E]/10"
            : "border-[#DCD9D0] bg-[#FFFFFF] hover:border-[#0F766E] dark:border-[#2E2C28] dark:bg-[#1C1B19] dark:hover:border-[#14B8A6]"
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
        <UploadCloud className="mb-3 h-7 w-7 text-[#636059] transition-colors group-hover:text-[#0F766E] dark:text-[#9E9A90] dark:group-hover:text-[#14B8A6]" />
        <p className="text-center text-sm font-medium text-[#181715] dark:text-[#F4F2ED]">
          {label}
        </p>
        <p className="mt-1.5 text-center font-mono text-[11px] text-[#636059] dark:text-[#9E9A90]">
          {hint}
        </p>
      </div>
    </div>
  );
}
