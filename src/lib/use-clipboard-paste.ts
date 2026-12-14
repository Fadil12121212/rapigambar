"use client";

import { useEffect } from "react";

/**
 * Listens for global Ctrl+V / Cmd+V paste events containing image files
 * and forwards them to the active studio tool.
 */
export function useClipboardPaste(
  onImagePaste: (files: File[]) => void,
  enabled = true
) {
  useEffect(() => {
    if (!enabled) return;

    const handlePaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        const inputType = (target as HTMLInputElement).type;
        if (inputType !== "file" && inputType !== "range" && inputType !== "color") {
          return;
        }
      }

      const items = e.clipboardData?.items;
      if (!items) return;

      const imageFiles: File[] = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            const ext = file.type.split("/")[1] || "png";
            const namedFile =
              file.name && file.name !== "image.png"
                ? file
                : new File([file], `clipboard-${Date.now()}.${ext}`, {
                    type: file.type,
                  });
            imageFiles.push(namedFile);
          }
        }
      }

      if (imageFiles.length > 0) {
        e.preventDefault();
        onImagePaste(imageFiles);
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [onImagePaste, enabled]);
}
