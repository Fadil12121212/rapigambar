export interface MaskRefineOptions {
  shrinkPx: number; // 0.0 - 3.0
  alphaContrast: number; // 0 - 100
}

function clamp(val: number, min: number, max: number): number {
  return val < min ? min : val > max ? max : val;
}

/**
 * Separable 1D minimum filter on alpha channel (0..255) for fast edge erosion.
 */
function erodeAlpha(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  radius: number
): Uint8ClampedArray {
  if (radius <= 0) return src;
  const temp = new Uint8ClampedArray(w * h);
  const out = new Uint8ClampedArray(w * h);

  // Horizontal pass
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let minVal = 255;
      const xStart = Math.max(0, x - radius);
      const xEnd = Math.min(w - 1, x + radius);
      for (let kx = xStart; kx <= xEnd; kx++) {
        const v = src[row + kx];
        if (v < minVal) minVal = v;
      }
      temp[row + x] = minVal;
    }
  }

  // Vertical pass
  for (let y = 0; y < h; y++) {
    const yStart = Math.max(0, y - radius);
    const yEnd = Math.min(h - 1, y + radius);
    for (let x = 0; x < w; x++) {
      let minVal = 255;
      for (let ky = yStart; ky <= yEnd; ky++) {
        const v = temp[ky * w + x];
        if (v < minVal) minVal = v;
      }
      out[y * w + x] = minVal;
    }
  }

  return out;
}

/**
 * Refines foreground alpha with sub-pixel shrink/erosion, alpha contrast
 * sharpening, and edge RGB color decontamination to remove light halos.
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

  // Read original RGB pixels
  outCtx.drawImage(srcImg, 0, 0, w, h);
  const srcImageData = outCtx.getImageData(0, 0, w, h);
  const pixels = srcImageData.data;

  // Read alpha mask pixels
  const alphaCtx = alphaCanvas.getContext("2d");
  if (!alphaCtx) return null;
  const maskData = alphaCtx.getImageData(0, 0, w, h).data;

  const rawAlpha = new Uint8ClampedArray(total);
  for (let i = 0; i < total; i++) {
    rawAlpha[i] = maskData[i * 4 + 3];
  }

  // 1. Shrink Mask / Erosion (supports fractional 0.0 - 3.0 px)
  const shrink = clamp(options.shrinkPx, 0, 3);
  let erodedAlpha: Uint8ClampedArray;
  if (shrink === 0) {
    erodedAlpha = rawAlpha;
  } else {
    const rLow = Math.floor(shrink);
    const rHigh = Math.ceil(shrink);
    const frac = shrink - rLow;
    const lowArr = rLow === 0 ? rawAlpha : erodeAlpha(rawAlpha, w, h, rLow);
    if (frac === 0 || rLow === rHigh) {
      erodedAlpha = lowArr;
    } else {
      const highArr = erodeAlpha(rawAlpha, w, h, rHigh);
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

  // 3. Edge Color Decontamination for semi-transparent edge pixels (15 <= alpha <= 235)
  // Replace contaminated RGB with average RGB of nearest solid interior pixels (alpha >= 240).
  const outPixels = new Uint8ClampedArray(pixels);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const a = finalAlpha[idx];
      const pIdx = idx * 4;
      outPixels[pIdx + 3] = a;

      if (a >= 15 && a <= 235) {
        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let count = 0;

        for (let r = 1; r <= 4 && count === 0; r++) {
          const yMin = Math.max(0, y - r);
          const yMax = Math.min(h - 1, y + r);
          const xMin = Math.max(0, x - r);
          const xMax = Math.min(w - 1, x + r);

          for (let ny = yMin; ny <= yMax; ny++) {
            const nRow = ny * w;
            for (let nx = xMin; nx <= xMax; nx++) {
              const nIdx = nRow + nx;
              if (finalAlpha[nIdx] >= 240) {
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
          outPixels[pIdx] = Math.round(sumR / count);
          outPixels[pIdx + 1] = Math.round(sumG / count);
          outPixels[pIdx + 2] = Math.round(sumB / count);
        }
      }
    }
  }

  const finalImageData = new ImageData(outPixels, w, h);
  outCtx.putImageData(finalImageData, 0, 0);
  return outCanvas;
}
