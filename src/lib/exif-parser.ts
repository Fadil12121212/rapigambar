export interface ExifReport {
  hasExif: boolean;
  hasGps: boolean;
  segmentsFound: string[];
  tags: { label: string; value: string; category: "camera" | "capture" | "gps" | "file" }[];
  gpsCoords?: { lat: number; lng: number };
}

const IFD0_TAGS: Record<number, string> = {
  0x010f: "Merek Kamera",
  0x0110: "Model Kamera",
  0x0112: "Orientasi",
  0x0131: "Perangkat Lunak",
  0x0132: "Tanggal Modifikasi",
  0x013b: "Pembuat / Artis",
  0x8298: "Hak Cipta",
};

const EXIF_TAGS: Record<number, string> = {
  0x829a: "Shutter Speed",
  0x829d: "Bukaan (F-Number)",
  0x8827: "ISO",
  0x9003: "Waktu Pengambilan",
  0x9004: "Waktu Digitalisasi",
  0x920a: "Panjang Fokus",
  0xa434: "Model Lensa",
};

function readAscii(view: DataView, offset: number, length: number): string {
  let out = "";
  const max = Math.min(view.byteLength, offset + length);
  for (let i = offset; i < max; i++) {
    const code = view.getUint8(i);
    if (code === 0) break;
    if (code >= 32 && code <= 126) {
      out += String.fromCharCode(code);
    }
  }
  return out.trim();
}

function readRational(
  view: DataView,
  offset: number,
  littleEndian: boolean
): number {
  if (offset + 8 > view.byteLength) return 0;
  const num = view.getUint32(offset, littleEndian);
  const den = view.getUint32(offset + 4, littleEndian);
  return den === 0 ? 0 : num / den;
}

function readTagValue(
  view: DataView,
  tiffStart: number,
  entryOffset: number,
  littleEndian: boolean
): { type: number; count: number; rawValueOffset: number; str?: string; num?: number } {
  const type = view.getUint16(entryOffset + 2, littleEndian);
  const count = view.getUint32(entryOffset + 4, littleEndian);
  const typeSizes: Record<number, number> = {
    1: 1,
    2: 1,
    3: 2,
    4: 4,
    5: 8,
    7: 1,
    9: 4,
    10: 8,
  };
  const byteSize = (typeSizes[type] ?? 1) * count;
  const valueOffset =
    byteSize <= 4
      ? entryOffset + 8
      : tiffStart + view.getUint32(entryOffset + 8, littleEndian);

  if (type === 2) {
    return {
      type,
      count,
      rawValueOffset: valueOffset,
      str: readAscii(view, valueOffset, count),
    };
  }
  if (type === 3 && count >= 1 && valueOffset + 2 <= view.byteLength) {
    return {
      type,
      count,
      rawValueOffset: valueOffset,
      num: view.getUint16(valueOffset, littleEndian),
    };
  }
  if (type === 4 && count >= 1 && valueOffset + 4 <= view.byteLength) {
    return {
      type,
      count,
      rawValueOffset: valueOffset,
      num: view.getUint32(valueOffset, littleEndian),
    };
  }
  if (type === 5 && count === 1 && valueOffset + 8 <= view.byteLength) {
    return {
      type,
      count,
      rawValueOffset: valueOffset,
      num: readRational(view, valueOffset, littleEndian),
    };
  }
  return { type, count, rawValueOffset: valueOffset };
}

function dmsToDecimal(
  view: DataView,
  offset: number,
  littleEndian: boolean,
  ref: string
): number | undefined {
  if (offset + 24 > view.byteLength) return undefined;
  const deg = readRational(view, offset, littleEndian);
  const min = readRational(view, offset + 8, littleEndian);
  const sec = readRational(view, offset + 16, littleEndian);
  let decimal = deg + min / 60 + sec / 3600;
  if (ref === "S" || ref === "W") decimal = -decimal;
  return Number.isFinite(decimal) ? Number(decimal.toFixed(6)) : undefined;
}

export function parseImageMetadata(buffer: ArrayBuffer): ExifReport {
  const view = new DataView(buffer);
  const tags: ExifReport["tags"] = [];
  const segmentsFound: string[] = [];
  let hasExif = false;
  let hasGps = false;
  let gpsCoords: ExifReport["gpsCoords"];

  if (view.byteLength < 4) {
    return { hasExif: false, hasGps: false, segmentsFound, tags };
  }

  // Check JPEG SOI (0xFFD8)
  if (view.getUint16(0, false) !== 0xffd8) {
    // Check PNG signature
    if (view.byteLength > 8 && view.getUint32(0, false) === 0x89504e47) {
      let offset = 8;
      while (offset + 8 < view.byteLength) {
        const length = view.getUint32(offset, false);
        const chunkType = readAscii(view, offset + 4, 4);
        if (chunkType === "tEXt" || chunkType === "iTXt" || chunkType === "zTXt" || chunkType === "eXIf") {
          segmentsFound.push(`PNG:${chunkType}`);
          if (chunkType === "eXIf") hasExif = true;
          if (chunkType === "tEXt" && length < 512) {
            const raw = readAscii(view, offset + 8, length);
            if (raw) {
              tags.push({
                label: "PNG Text Chunk",
                value: raw.slice(0, 80),
                category: "file",
              });
            }
          }
        }
        if (chunkType === "IEND") break;
        offset += 12 + length;
      }
    }
    return { hasExif, hasGps, segmentsFound, tags };
  }

  let offset = 2;
  while (offset + 4 < view.byteLength) {
    const marker = view.getUint16(offset, false);
    if (marker === 0xffda || marker === 0xffd9) break; // SOS or EOI
    if ((marker & 0xff00) !== 0xff00) break;

    const segLength = view.getUint16(offset + 2, false);
    const segStart = offset + 4;

    if (marker === 0xffe1 && segStart + 6 <= view.byteLength) {
      const header = readAscii(view, segStart, 4);
      if (header === "Exif") {
        hasExif = true;
        segmentsFound.push("APP1 (EXIF)");
        const tiffStart = segStart + 6;
        if (tiffStart + 8 <= view.byteLength) {
          const endianTag = view.getUint16(tiffStart, false);
          const littleEndian = endianTag === 0x4949;
          const ifd0Rel = view.getUint32(tiffStart + 4, littleEndian);
          const ifd0Offset = tiffStart + ifd0Rel;

          let exifIfdOffset = 0;
          let gpsIfdOffset = 0;

          if (ifd0Offset + 2 <= view.byteLength) {
            const count = view.getUint16(ifd0Offset, littleEndian);
            for (let i = 0; i < count; i++) {
              const entry = ifd0Offset + 2 + i * 12;
              if (entry + 12 > view.byteLength) break;
              const tagId = view.getUint16(entry, littleEndian);
              const val = readTagValue(view, tiffStart, entry, littleEndian);

              if (tagId === 0x8769 && val.num) {
                exifIfdOffset = tiffStart + val.num;
              } else if (tagId === 0x8825 && val.num) {
                gpsIfdOffset = tiffStart + val.num;
              } else if (IFD0_TAGS[tagId]) {
                const display = val.str ?? (val.num !== undefined ? String(val.num) : "");
                if (display) {
                  tags.push({
                    label: IFD0_TAGS[tagId],
                    value: display,
                    category: tagId === 0x0131 || tagId === 0x0132 ? "file" : "camera",
                  });
                }
              }
            }
          }

          if (exifIfdOffset > 0 && exifIfdOffset + 2 <= view.byteLength) {
            const count = view.getUint16(exifIfdOffset, littleEndian);
            for (let i = 0; i < count; i++) {
              const entry = exifIfdOffset + 2 + i * 12;
              if (entry + 12 > view.byteLength) break;
              const tagId = view.getUint16(entry, littleEndian);
              if (!EXIF_TAGS[tagId]) continue;
              const val = readTagValue(view, tiffStart, entry, littleEndian);
              let display = "";
              if (val.str) {
                display = val.str;
              } else if (val.num !== undefined) {
                if (tagId === 0x829a) {
                  display = val.num < 1 && val.num > 0 ? `1/${Math.round(1 / val.num)} s` : `${val.num.toFixed(2)} s`;
                } else if (tagId === 0x829d) {
                  display = `f/${val.num.toFixed(1)}`;
                } else if (tagId === 0x920a) {
                  display = `${val.num.toFixed(1)} mm`;
                } else {
                  display = String(val.num);
                }
              }
              if (display) {
                tags.push({
                  label: EXIF_TAGS[tagId],
                  value: display,
                  category: "capture",
                });
              }
            }
          }

          if (gpsIfdOffset > 0 && gpsIfdOffset + 2 <= view.byteLength) {
            hasGps = true;
            segmentsFound.push("GPS IFD");
            const count = view.getUint16(gpsIfdOffset, littleEndian);
            let latRef = "N";
            let lngRef = "E";
            let latOffset = 0;
            let lngOffset = 0;

            for (let i = 0; i < count; i++) {
              const entry = gpsIfdOffset + 2 + i * 12;
              if (entry + 12 > view.byteLength) break;
              const tagId = view.getUint16(entry, littleEndian);
              const val = readTagValue(view, tiffStart, entry, littleEndian);
              if (tagId === 1 && val.str) latRef = val.str;
              if (tagId === 2) latOffset = val.rawValueOffset;
              if (tagId === 3 && val.str) lngRef = val.str;
              if (tagId === 4) lngOffset = val.rawValueOffset;
            }

            if (latOffset > 0 && lngOffset > 0) {
              const lat = dmsToDecimal(view, latOffset, littleEndian, latRef);
              const lng = dmsToDecimal(view, lngOffset, littleEndian, lngRef);
              if (lat !== undefined && lng !== undefined) {
                gpsCoords = { lat, lng };
                tags.push({
                  label: "Koordinat GPS",
                  value: `${lat}, ${lng}`,
                  category: "gps",
                });
              }
            } else {
              tags.push({
                label: "Data GPS",
                value: "Terdeteksi header lokasi GPS",
                category: "gps",
              });
            }
          }
        }
      } else {
        const xmpCheck = readAscii(view, segStart, 28);
        if (xmpCheck.includes("http://ns.adobe.com/xap")) {
          segmentsFound.push("APP1 (XMP)");
        }
      }
    } else if (marker === 0xffe2) {
      segmentsFound.push("APP2 (ICC Profile)");
    } else if (marker === 0xffed) {
      segmentsFound.push("APP13 (IPTC)");
    }

    offset += 2 + segLength;
  }

  return { hasExif, hasGps, segmentsFound, tags, gpsCoords };
}
