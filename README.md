# RapiGambar

Studio olah gambar, penghapus latar belakang HD, kompresi batch, dan pembersih metadata EXIF yang berjalan **100% di browser** (*client-side*). Seluruh berkas diproses secara lokal menggunakan HTML5 Canvas dan WebAssembly (ONNX/WASM) tanpa pernah diunggah ke server eksternal.

---

## Fitur Utama (7 Alat Studio)

| Alat | Deskripsi | Teknologi |
| :--- | :--- | :--- |
| **Hapus Background HD** | Segmentasi subjek otomatis dengan *slider* perbandingan Sebelum/Sesudah, latar transparan, warna solid instan (Putih, Merah Pas Foto `#DB1514`, Biru Pas Foto `#0052B4`, atau kustom), dan ekspor `.png` resolusi penuh. | `@imgly/background-removal` (ONNX/WASM) |
| **Kompres Ukuran (Batch)** | Kompres hingga 20 foto sekaligus berdasarkan target kualitas (`10%–95%`) atau batas ukuran berkas maksimal (mis. `< 200 KB`), lengkap dengan ringkasan penghematan dan unduhan arsip `.zip`. | HTML5 Canvas + `JSZip` |
| **Konversi Format Massal** | Ubah format hingga 20 gambar sekaligus antara `JPG`, `PNG`, `WebP`, dan `AVIF` dengan pengisian warna latar pengganti transparansi saat mengekspor ke `.jpg`. | HTML5 Canvas + `JSZip` |
| **Potong & Pas Foto** | Pemotong presisi dengan garis bantu *rule of thirds* 3×3, geser & *scroll-zoom* langsung di kanvas, serta preset **Pas Foto `3×4`**, **Pas Foto `4×6`**, **Marketplace `1:1`**, **Story `9:16`**, **Thumbnail `16:9`**, dan **Bebas**. | HTML5 Canvas |
| **Ubah Ukuran Piksel** | Penyesuaian dimensi massal via piksel (`px`) atau persentase skala (`50%`, `75%`, `150%`, `200%`) dengan penguncian rasio aspek otomatis. | HTML5 Canvas + `JSZip` |
| **Watermark & Mockup** | Tambahkan watermark teks atau logo transparan (atur posisi, skala, opasitas) maupun bingkai jendela browser bersih untuk kebutuhan portofolio. | HTML5 Canvas |
| **Inspeksi & Hapus EXIF** | Periksa informasi kamera, pengaturan jepretan, dan koordinat lokasi GPS dalam tabel kunci–nilai, lalu tulis ulang kanvas bersih untuk menghapus seluruh metadata pribadi. | Binary Parser + HTML5 Canvas |

---

## Antarmuka & Pengalaman Pengguna

- **Sidebar Navigasi Lipat:** Sidebar kiri (`240px`) yang dapat dilipat menjadi rel ikon ringkas (`56px`) serta *drawer* responsif pada layar ponsel.
- **Palet Warm Stone Atelier:** Mode Terang (*Paper Studio* `#F5F4F0`) dan Mode Gelap (*Darkroom Studio* `#141312`) dengan aksen `#0F766E` serta pengalih tema bebas kedip (`localStorage`).
- **Tempel Cepat (`Ctrl+V` / `Cmd+V`):** Mendukung tempel gambar langsung dari *clipboard* di seluruh alat studio.
- **Tipografi Presisi:** Angka dimensi piksel, ukuran berkas, persentase penghematan, dan nilai EXIF ditampilkan dalam `font-mono tabular-nums`.

---

## Tumpukan Teknologi

- **Framework:** Next.js 16 (App Router, Turbopack) & React 19
- **Bahasa:** TypeScript
- **Styling:** Tailwind CSS v4
- **Pemrosesan Client-Side:** `@imgly/background-removal`, `jszip`, HTML5 Canvas API, `lucide-react`

---

## Menjalankan Secara Lokal

### Prasyarat
- Node.js 20 atau lebih baru
- npm

### Instalasi & Pengembangan

```bash
git clone https://github.com/Fadil12121212/rapigambar.git
cd rapigambar
npm install
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000) di browser Anda.

### Skrip Tersedia

| Perintah | Fungsi |
| :--- | :--- |
| `npm run dev` | Menjalankan server pengembangan Next.js |
| `npm run build` | Membangun aplikasi untuk produksi |
| `npm run start` | Menjalankan hasil build produksi |
| `npm run lint` | Memeriksa aturan ESLint |
| `npx tsc --noEmit` | Memeriksa tipe TypeScript |

---

## Struktur Proyek

```text
src/
├── app/
│   ├── apple-icon.tsx      # Ikon Apple Touch (180×180)
│   ├── globals.css         # Token warna Warm Stone & checkerboard
│   ├── icon.tsx            # Ikon tab browser (32×32)
│   ├── layout.tsx          # Metadata SEO, OpenGraph & skrip tema
│   ├── manifest.ts         # Konfigurasi PWA manifest
│   ├── page.tsx            # Halaman utama studio
│   ├── robots.ts           # Konfigurasi robots.txt
│   └── sitemap.ts          # Konfigurasi sitemap.xml
├── components/
│   ├── DropZone.tsx        # Area unggah seret-lepas & Ctrl+V
│   ├── StudioShell.tsx     # Kerangka sidebar lipat & header workspace
│   └── tools/              # Implementasi 7 alat studio gambar
└── lib/
    ├── exif-parser.ts      # Parser biner segmen EXIF/GPS/PNG
    ├── image-utils.ts      # Utilitas Canvas, kompresi target KB & ZIP
    └── use-clipboard-paste.ts # Hook global paste Ctrl+V / Cmd+V
```

---

## Privasi & Keamanan

- Seluruh pemrosesan gambar terjadi di perangkat pengguna (HTML5 Canvas & WebAssembly).
- Tidak ada berkas gambar yang dikirim atau disimpan ke server mana pun.
- Header `Cross-Origin-Opener-Policy: same-origin` dan `Cross-Origin-Embedder-Policy: credentialless` dikonfigurasi di `next.config.ts` untuk mendukung eksekusi WASM/ONNX secara optimal.

---

## Pembuat

Dikembangkan oleh **mrfdl** — [github.com/Fadil12121212](https://github.com/Fadil12121212)
