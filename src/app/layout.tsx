import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F5F4F0" },
    { media: "(prefers-color-scheme: dark)", color: "#141312" },
  ],
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: {
    default: "RapiGambar — Studio Olah Gambar & Hapus Background Offline",
    template: "%s | RapiGambar",
  },
  description:
    "Studio olah foto 100% di browser: hapus background HD, kompresi batch, konversi JPG/PNG/WebP/AVIF, potong pas foto, ubah ukuran massal, watermark, dan hapus EXIF tanpa unggah ke server. Dibuat oleh mrfdl.",
  applicationName: "RapiGambar",
  authors: [{ name: "mrfdl", url: "https://github.com/Fadil12121212" }],
  creator: "mrfdl",
  publisher: "mrfdl",
  keywords: [
    "hapus background",
    "kompres foto",
    "konversi webp",
    "pas foto 3x4",
    "resize gambar",
    "watermark online",
    "hapus exif",
    "rapigambar",
    "mrfdl",
  ],
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: "RapiGambar",
    title: "RapiGambar — Studio Hapus Background, Kompresi & Olah Foto Offline",
    description:
      "7 alat studio gambar 100% client-side (Canvas & WASM) tanpa server. Privasi terjaga penuh oleh mrfdl.",
  },
  twitter: {
    card: "summary_large_image",
    title: "RapiGambar — Studio Olah Gambar Offline oleh mrfdl",
    description:
      "Hapus background HD, kompresi batch, konversi format, potong pas foto, resize, watermark, dan hapus metadata EXIF langsung di browser.",
    creator: "@mrfdl",
  },
  robots: {
    index: true,
    follow: true,
  },
  verification: {
    google: "V72WEBvgsE72vxEI-qSNPVPgTMXHbUHPkOqnq03aTCY",
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("rapigambar-theme");var d=t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);if(d){document.documentElement.classList.add("dark")}else{document.documentElement.classList.remove("dark")}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full bg-[#F5F4F0] text-[#181715] dark:bg-[#141312] dark:text-[#F4F2ED] antialiased selection:bg-[#0F766E]/20 selection:text-[#0F766E] dark:selection:text-[#14B8A6]">
        {children}
      </body>
    </html>
  );
}
