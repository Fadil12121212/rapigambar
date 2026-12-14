export interface MaskRefineOptions {
  shrinkPx: number; // 0.0 - 4.0
  alphaContrast: number; // 0 - 100
  decontaminateStrength?: number; // 0 - 100 (default 100)
}

function clamp(val: number, min: number, max: number): number {
  return val < min ? min : val > max ? max : val;
}

/**
 * Circular 2D minimum filter on alpha channel (0..255) for smooth,
 * artifact-free edge erosion without square corner notching.
 */
function erodeAlphaCircular(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  radius: number
): Uint8ClampedArray {
  if (radius <= 0) return src;
  const out = new Uint8ClampedArray(w * h);
  const r2 = radius * radius;

  // Precompute circular kernel offsets
  const offsets: number[] = [];
  for (let ky = -radius; ky <= radius; ky++) {
    for (let kx = -radius; kx <= radius; kx++) {
      if (kx * kx + ky * ky <= r2) {
        offsets.push(ky, kx);
      }
    }
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let minVal = 255;
      for (let i = 0; i < offsets.length; i += 2) {
        const ny = y + offsets[i];
        const nx = x + offsets[i + 1];
        if (ny >= 0 && ny < h && nx >= 0 && nx < w) {
          const v = src[ny * w + nx];
          if (v < minVal) {
            minVal = v;
            if (minVal === 0) break;
          }
        }
      }
      out[y * w + x] = minVal;
    }
  }

  return out;
}

/**
 * Estimates the dominant background RGB color from transparent/background pixels
 * so edge color unmixing can subtract background bleed accurately.
 */
function estimateBackgroundColor(
  pixels: Uint8ClampedArray,
  alpha: Uint8ClampedArray,
  total: number
): [number, number, number] {
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let count = 0;
  const stride = Math.max(1, Math.floor(total / 25000));

  for (let i = 0; i < total; i += stride) {
    if (alpha[i] <= 12) {
      const p = i * 4;
      sumR += pixels[p];
      sumG += pixels[p + 1];
      sumB += pixels[p + 2];
      count++;
    }
  }

  if (count === 0) return [255, 255, 255];
  return [
    Math.round(sumR / count),
    Math.round(sumG / count),
    Math.round(sumB / count),
  ];
}

/**
 * Refines foreground alpha with fractional circular erosion, alpha contrast
 * stretching, and hybrid background color unmixing + nearest solid interior
 * RGB replacement for clean hair/fur edges on any background.
 */
export function refineForegroundCanvas(
  srcImg: HTMLImageElement,
  alphaCanvas: HTMLCanvasElement,
  options: MaskRefineOptions
): HTMLCanvasElement | null {
  const w = alphaCanvas.width;
  const h = alphaCanvas.height;
  const total = w * h;

  const outCanvas = document.createElement("canvas");
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext("2d");
  if (!outCtx) return null;

  outCtx.drawImage(srcImg, 0, 0, w, h);
  const srcImageData = outCtx.getImageData(0, 0, w, h);
  const pixels = srcImageData.data;

  const alphaCtx = alphaCanvas.getContext("2d");
  if (!alphaCtx) return null;
  const maskData = alphaCtx.getImageData(0, 0, w, h).data;

  const rawAlpha = new Uint8ClampedArray(total);
  for (let i = 0; i < total; i++) {
    rawAlpha[i] = maskData[i * 4 + 3];
  }

  const [bgR, bgG, bgB] = estimateBackgroundColor(pixels, rawAlpha, total);

  // 1. Fractional Circular Shrink / Erosion (0.0 - 4.0 px)
  const shrink = clamp(options.shrinkPx, 0, 4);
  let erodedAlpha: Uint8ClampedArray;
  if (shrink === 0) {
    erodedAlpha = rawAlpha;
  } else {
    const rLow = Math.floor(shrink);
    const rHigh = Math.ceil(shrink);
    const frac = shrink - rLow;
    const lowArr =
      rLow === 0 ? rawAlpha : erodeAlphaCircular(rawAlpha, w, h, rLow);
    if (frac === 0 || rLow === rHigh) {
      erodedAlpha = lowArr;
    } else {
      const highArr = erodeAlphaCircular(rawAlpha, w, h, rHigh);
      erodedAlpha = new Uint8ClampedArray(total);
      for (let i = 0; i < total; i++) {
        erodedAlpha[i] = Math.round(
          lowArr[i] * (1 - frac) + highArr[i] * frac
        );
      }
    }
  }

  // 2. Alpha Contrast / Edge Sharpening (0% - 100%)
  const c = clamp(options.alphaContrast, 0, 100) / 100;
  const lowCut = 0.44 * c;
  const highCut = 1 - 0.44 * c;
  const span = Math.max(0.05, highCut - lowCut);

  const finalAlpha = new Uint8ClampedArray(total);
  for (let i = 0; i < total; i++) {
    const aNorm = erodedAlpha[i] / 255;
    if (c === 0) {
      finalAlpha[i] = erodedAlpha[i];
    } else {
      const stretched = clamp((aNorm - lowCut) / span, 0, 1);
      const smooth = stretched * stretched * (3 - 2 * stretched);
      finalAlpha[i] = Math.round(smooth * 255);
    }
  }

  // 3. Hybrid Edge Color Decontamination (alpha 8..252)
  // Combines background color unmixing with nearest solid interior color (alpha >= 245).
  const outPixels = new Uint8ClampedArray(pixels);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const a = finalAlpha[idx];
      const pIdx = idx * 4;
      outPixels[pIdx + 3] = a;

      if (a >= 8 && a <= 252) {
        const aNorm = a / 255;
        const safeA = Math.max(0.25, aNorm);

        // Mathematical background unmixing
        const unmixR = clamp(
          (pixels[pIdx] - (1 - aNorm) * bgR) / safeA,
          0,
          255
        );
        const unmixG = clamp(
          (pixels[pIdx + 1] - (1 - aNorm) * bgG) / safeA,
          0,
          255
        );
        const unmixB = clamp(
          (pixels[pIdx + 2] - (1 - aNorm) * bgB) / safeA,
          0,
          255
        );

        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let count = 0;

        for (let r = 1; r <= 6 && count === 0; r++) {
          const yMin = Math.max(0, y - r);
          const yMax = Math.min(h - 1, y + r);
          const xMin = Math.max(0, x - r);
          const xMax = Math.min(w - 1, x + r);

          for (let ny = yMin; ny <= yMax; ny++) {
            const nRow = ny * w;
            for (let nx = xMin; nx <= xMax; nx++) {
              const nIdx = nRow + nx;
              if (finalAlpha[nIdx] >= 245) {
                const np = nIdx * 4;
                sumR += pixels[np];
                sumG += pixels[np + 1];
                sumB += pixels[np + 2];
                count++;
              }
            }
          }
        }

        if (count > 0) {
          const nearR = sumR / count;
          const nearG = sumG / count;
          const nearB = sumB / count;
          // Blend: stronger nearest-interior weight on outer faint edges, unmix on inner edges
          const interiorWeight = clamp(1 - aNorm * 0.7, 0.25, 0.85);
          outPixels[pIdx] = Math.round(
            nearR * interiorWeight + unmixR * (1 - interiorWeight)
          );
          outPixels[pIdx + 1] = Math.round(
            nearG * interiorWeight + unmixG * (1 - interiorWeight)
          );
          outPixels[pIdx + 2] = Math.round(
            nearB * interiorWeight + unmixB * (1 - interiorWeight)
          );
        } else {
          outPixels[pIdx] = Math.round(unmixR);
          outPixels[pIdx + 1] = Math.round(unmixG);
          outPixels[pIdx + 2] = Math.round(unmixB);
        }
      }
    }
  }

  const finalImageData = new ImageData(outPixels, w, h);
  outCtx.putImageData(finalImageData, 0, 0);
  return outCanvas;
}
