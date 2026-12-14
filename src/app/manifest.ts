import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "RapiGambar — Studio Olah Gambar Offline",
    short_name: "RapiGambar",
    description:
      "Studio hapus background HD, kompresi batch, konversi format, potong pas foto, ubah ukuran, watermark, dan hapus EXIF langsung di browser oleh mrfdl.",
    start_url: "/",
    display: "standalone",
    background_color: "#09090B",
    theme_color: "#059669",
    lang: "id",
    icons: [
      {
        src: "/icon",
        sizes: "32x32",
        type: "image/png",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
