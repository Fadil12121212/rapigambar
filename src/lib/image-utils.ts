import JSZip from "jszip";

export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function getBaseName(filename: string): string {
  const lastDot = filename.lastIndexOf(".");
  return lastDot > 0 ? filename.slice(0, lastDot) : filename;
}

export function getExtensionForMime(mime: string): string {
  switch (mime) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/avif":
      return "avif";
    default:
      return "png";
  }
}

export function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Gagal memuat gambar."));
    img.src = url;
  });
}

export async function loadImageFromFile(file: File): Promise<{
  img: HTMLImageElement;
  objectUrl: string;
}> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageFromUrl(objectUrl);
    return { img, objectUrl };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(
            new Error(
              `Browser tidak mendukung ekspor format ${mimeType} atau kanvas kosong.`
            )
          );
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadZip(
  items: { name: string; blob: Blob }[],
  zipFilename: string,
  infoText?: string
): Promise<void> {
  const zip = new JSZip();
  const usedNames = new Map<string, number>();

  for (const item of items) {
    let finalName = item.name;
    const count = usedNames.get(finalName) ?? 0;
    if (count > 0) {
      const dot = finalName.lastIndexOf(".");
      if (dot > 0) {
        finalName = `${finalName.slice(0, dot)}-${count + 1}${finalName.slice(dot)}`;
      } else {
        finalName = `${finalName}-${count + 1}`;
      }
    }
    usedNames.set(item.name, count + 1);
    zip.file(finalName, item.blob);
  }

  if (infoText) {
    zip.file("INFO-RAPIGAMBAR.txt", infoText);
  }

  const content = await zip.generateAsync({ type: "blob" });
  downloadBlob(content, zipFilename);
}

export async function compressImageToTarget(
  img: HTMLImageElement,
  mimeType: string,
  options: {
    mode: "quality" | "targetSize";
    quality: number; // 0.1 - 0.95
    maxBytes?: number;
  }
): Promise<{ blob: Blob; width: number; height: number; usedQuality: number }> {
  const width = img.naturalWidth;
  const height = img.naturalHeight;

  const drawToCanvas = (w: number, h: number): HTMLCanvasElement => {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context tidak tersedia.");
    if (mimeType === "image/jpeg") {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(img, 0, 0, w, h);
    return canvas;
  };

  if (options.mode === "quality" || !options.maxBytes) {
    const canvas = drawToCanvas(width, height);
    const blob = await canvasToBlob(canvas, mimeType, options.quality);
    return { blob, width, height, usedQuality: options.quality };
  }

  const target = options.maxBytes;
  const effectiveMime = mimeType === "image/png" ? "image/webp" : mimeType;
  const canvas = drawToCanvas(width, height);

  // Binary search quality between 0.1 and 0.95
  let low = 0.1;
  let high = 0.95;
  let bestBlob = await canvasToBlob(canvas, effectiveMime, high);
  let bestQuality = high;

  if (bestBlob.size <= target) {
    return { blob: bestBlob, width, height, usedQuality: bestQuality };
  }

  for (let i = 0; i < 7; i++) {
    const mid = Number(((low + high) / 2).toFixed(2));
    const candidate = await canvasToBlob(canvas, effectiveMime, mid);
    if (candidate.size <= target) {
      bestBlob = candidate;
      bestQuality = mid;
      low = mid;
    } else {
      high = mid;
    }
  }

  if (bestBlob.size <= target) {
    return { blob: bestBlob, width, height, usedQuality: bestQuality };
  }

  // If still above target at minimum quality, progressively downscale dimensions
  let scale = 0.85;
  while (scale >= 0.3) {
    const scaledW = Math.max(1, Math.round(width * scale));
    const scaledH = Math.max(1, Math.round(height * scale));
    const scaledCanvas = drawToCanvas(scaledW, scaledH);
    const candidate = await canvasToBlob(scaledCanvas, effectiveMime, 0.72);
    if (candidate.size <= target) {
      return {
        blob: candidate,
        width: scaledW,
        height: scaledH,
        usedQuality: 0.72,
      };
    }
    bestBlob = candidate;
    scale -= 0.15;
  }

  const fallbackW = Math.max(1, Math.round(width * 0.3));
  const fallbackH = Math.max(1, Math.round(height * 0.3));
  return {
    blob: bestBlob,
    width: fallbackW,
    height: fallbackH,
    usedQuality: 0.5,
  };
}
