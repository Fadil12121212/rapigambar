type ProgressCallback = (status: string) => void;

interface CachedRmbg {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  model: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  processor: any;
}

let cachedEngine: CachedRmbg | null = null;

/**
 * Runs BRIA RMBG-1.4 locally in the browser using @huggingface/transformers
 * and returns a full-resolution RGBA HTMLCanvasElement with the predicted alpha matte.
 */
export async function runRmbg14(
  imageUrl: string,
  onProgress?: ProgressCallback
): Promise<HTMLCanvasElement> {
  const { AutoModel, AutoProcessor, RawImage, env } = await import(
    "@huggingface/transformers"
  );

  env.allowLocalModels = false;

  if (!cachedEngine) {
    onProgress?.("Mengunduh model Studio Potret (RMBG-1.4)...");

    const model = await AutoModel.from_pretrained("briaai/RMBG-1.4", {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      progress_callback: (info: any) => {
        if (
          info?.status === "progress" &&
          typeof info.progress === "number"
        ) {
          onProgress?.(
            `Mengunduh RMBG-1.4 (${Math.min(100, Math.round(info.progress))}%)`
          );
        }
      },
    });

    const processor = await AutoProcessor.from_pretrained("briaai/RMBG-1.4", {
      config: {
        do_normalize: true,
        do_pad: false,
        do_rescale: true,
        do_resize: true,
        image_mean: [0.5, 0.5, 0.5],
        feature_extractor_type: "ImageFeatureExtractor",
        image_std: [1, 1, 1],
        resample: 2,
        rescale_factor: 0.00392156862745098,
        size: { width: 1024, height: 1024 },
      },
    });

    cachedEngine = { model, processor };
  }

  onProgress?.("Memproses segmentasi RMBG-1.4...");

  const image = await RawImage.fromURL(imageUrl);
  const { pixel_values } = await cachedEngine.processor(image);
  const { output } = await cachedEngine.model({ input: pixel_values });

  const mask = await RawImage.fromTensor(
    output[0].mul(255).to("uint8")
  ).resize(image.width, image.height);

  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context tidak tersedia.");
  }

  const outData = ctx.createImageData(image.width, image.height);
  const rgba = outData.data;
  const srcChannels = image.channels;
  const srcData = image.data;
  const maskData = mask.data;
  const totalPixels = image.width * image.height;

  for (let i = 0; i < totalPixels; i++) {
    const p = i * 4;
    const s = i * srcChannels;
    rgba[p] = srcData[s];
    rgba[p + 1] = srcChannels > 1 ? srcData[s + 1] : srcData[s];
    rgba[p + 2] = srcChannels > 2 ? srcData[s + 2] : srcData[s];
    rgba[p + 3] = maskData[i];
  }

  ctx.putImageData(outData, 0, 0);
  return canvas;
}
