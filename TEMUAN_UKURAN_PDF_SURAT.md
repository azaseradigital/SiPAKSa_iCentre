# Temuan: kenapa PDF Surat Keterangan SPMB berukuran ±7 MB

Tanggal: 10-10-2026 · Status: **hanya temuan + ukuran, belum ada kode yang diubah**

---

## 1. Ringkasan

Satu berkas PDF Surat Keterangan yang diarsipkan lewat tombol **Arsip** berukuran
**7.097.141 byte (6,9 MB)** padahal isinya hanya dua halaman teks. Reproduksi di Node
dengan jsPDF versi proyek (2.5.2) membuktikan **99,9 % ukuran berkas adalah dua logo KOP
surat**; seluruh teks, tabel biaya, dan garis kop hanya menambah ±9 KB.

Penyebabnya bukan font, bukan jumlah halaman, dan bukan berkas sumber yang besar.
File logo aslinya hanya 130 KB + 576 KB. Yang membuat bengkak adalah cara kita
mengirim logo ke jsPDF: resolusi asli + PNG ber-alpha.

---

## 2. Bukti

Berkas yang benar-benar ada di produksi (`npx wrangler d1 execute sipaksa --remote`):

```json
{"id":"bdf89181-71fb-4263-861d-241ca59a31c1","versi":1,"sumber":"generate_app",
 "size_bytes":7097141,"mime":"application/pdf","storage_backend":"cloudinary",
 "storage_key":"surat/0a9e2f27-98bc-459c-908c-b01d4935f312/v1.pdf",
 "created_at":"2026-10-10T10:09:44.714Z"}
```

Reproduksi ukuran PDF di `_surattest/pdf-size-opsi.cjs` (KOP persis seperti
`bangunSuratKeterangan()`: F4 210×330 mm, dua logo 22 mm, satu baris judul):

| Surat (logo KOP) | Sekarang (PNG resolusi asli) |
|---|---|
| SDITA / TK — Yayasan 714×905 + sdita 1063×1058 | **6.922 KB** ← cocok dengan 6.931 KB di D1 |
| SMPITA — ikon-ict 1063×1063 + smpita 1063×1063 | **8.832 KB** |
| MTA — ikon-ict 1063×1063 + mta 1254×1254 | **10.561 KB** |

Ukuran berkas sumber, untuk perbandingan: `logo Yayasan.png` 130 KB,
`logo-sdita.png` 576 KB, `logo-smpita.png` 814 KB, `logo-mta.png` 1.345 KB.

---

## 3. Akar penyebab (tiga mata rantai)

`src/pages/SpmbManagementPage.tsx`

1. **Baris 95–116 `loadImageAsDataUrl()`** menggambar logo ke canvas **pada ukuran piksel
   aslinya** (`canvas.width = img.width`) lalu `canvas.toDataURL('image/png')`.
   Logo 1063×1058 RGBA = 4,5 MB data mentah; hasil encode Chrome ±0,6 MB.
2. **Baris 1067 `pdf.addImage(img.dataURL, 'PNG', …)`** — jsPDF untuk PNG RGBA **membongkar**
   stream PNG, memisahkan alpha menjadi XObject `SMask` DeviceGray tersendiri, lalu
   menyimpan ulang kedua kanal. Untuk gambar logo yang tidak mudah dikompres, hasil
   sisipan bisa **lebih besar dari raster mentahnya** — inilah lompatan 0,64 MB → 6,8 MB.
3. **Logo dicetak hanya 22 mm.** Pada 22 mm, 300 dpi = ±260 px dan 600 dpi = ±520 px.
   Jadi 1063 px itu 2–4× lebih tajam daripada yang bisa dilihat di kertas, dan jauh
   lebih dari yang dibutuhkan pemindai dokumen.

Yang **tidak** bersalah: subsets font (jsPDF memakai Helvetica 14 standar, tidak
menanamkan TTF), jumlah halaman, dan tabel biaya.

---

## 4. Kenapa ini penting (bukan sekadar file gemuk)

- **MTA = 10,5 MB melewati batas upload default Cloudinary (10 MB untuk `raw`).** Surat
  Keterangan MTA berpeluang **gagal diarsipkan**, bukan cuma besar. (Batas plan akun ini
  belum saya verifikasi dari dashboard — yang terukur: ukuran PDF-nya memang 10,5 MB.)
- `suratService.ts` mengirim PDF sebagai **base64 di body JSON** (overhead 33 %) →
  permintaan 7 MB menjadi ±9,4 MB ke Worker.
- Yayasan/Pengurus mengunduh surat lewat Worker → waktu tunggu dan kuota transfer.
- Arsip tahunan: 100 surat × 7 MB = 700 MB; setelah diperbaiki ±10 MB.

---

## 5. Opsi perbaikan (semua sudah diukur, bukan estimasi)

| Config | SDITA | SMPITA | MTA | Catatan |
|---|---|---|---|---|
| Sekarang | 6.922 KB | 8.832 KB | 10.561 KB | |
| Cap 600 px, tetap PNG | 2.512 KB | 2.817 KB | 2.817 KB | ≈700 dpi, masih boros |
| Cap 420 px, tetap PNG | 1.233 KB | 1.382 KB | 1.382 KB | aman, tanpa perubahan tampilan |
| Cap 300 px, tetap PNG | 632 KB | 707 KB | 707 KB | ≈350 dpi |
| **Cap 420 px + JPEG q92 (flatten putih)** | **124 KB** | **160 KB** | **158 KB** | **rekomendasi — ≈500 dpi** |
| Cap 300 px + JPEG q90 | 76 KB | 95 KB | 92 KB | paling kecil, ≈350 dpi |

**Rekomendasi: cap 420 px + JPEG q92.** Berkas surat turun dari 6,9 MB → **±130 KB
(56× lebih kecil)**, resolusi cetak masih ±500 dpi sehingga logo di layar maupun hasil
scan terlihat identik.

Flatten ke putih aman **khusus KOP ini**: logo selalu berada di halaman putih, tidak ada
elemen berwarna di belakangnya. Bila ingin tetap menyimpan kanal transparan (misal nanti
logo ditumpuk di atas pita berwarna), pakai jalur PNG 300 px (632 KB) — tetap 11× lebih kecil.

### Bentuk perubahannya (belum diterapkan)

`loadImageAsDataUrl(src, maxPx = 420)` → skala dulu sebelum `drawImage`, isi kanvas dengan
putih, lalu `toDataURL('image/jpeg', 0.92)`; pemanggil di baris 1067 berubah
`addImage(img.dataURL, 'JPEG', …)`. Hanya menyentuh generator Surat Keterangan.

Dampak samping yang perlu diketahui:

- `Kartu Peserta` (baris 1354) dan `Hasil PDF` (baris 797) **tidak menyisipkan logo**, jadi
  tidak ikut berubah.
- `src/services/memoPdfService.ts` baris 27–42 memakai pola yang sama
  (`new Image()` → `addImage(…,'PNG')`) — memo berpotensi bengkak dengan sebab yang sama;
  belum saya ukur, terpisah dari temuan ini.
- Surat yang **sudah** terarsip (v1 milik SDITA-2027-1064) tetap 7 MB. Setelah perbaikan,
  cukup klik **Arsip** ulang pada peserta itu (nomor surat sama, baru versi v2) — atau hapus
  lalu arsipkan kembali.

---

## 6. Cara mengulang pengukuran ini

```bash
node _surattest/pdf-size.cjs       # perbandingan native vs turun vs JPEG
node _surattest/pdf-size-opsi.cjs  # tabel ukuran per lembaga
```

Keduanya memakai `node_modules/jspdf/dist/jspdf.node.min.js`, `pngjs`, dan `jpeg-js`,
tanpa jaringan dan tanpa membuka browser.

---

## 7. Status penyimpanan berkas (R2)

R2 **masih belum aktif di akun Cloudflare**, jadi pemindahan berkas surat ke R2 belum bisa
saya kerjakan. Percobaan 10-10-2026 12:01:54 UTC:

```
npx wrangler r2 bucket create sipaksa-files
X [ERROR] A request to the Cloudflare API (/accounts/fb14e93d…/r2/buckets) failed.
  Please enable R2 through the Cloudflare Dashboard. [code: 10042]
```

Yang perlu diklik (satu kali, butuh 1–2 menit lalu refresh):

1. Buka <https://dash.cloudflare.com/?to=/:account/r2/summary>
   (atau: login dashboard → pilih akun **azaseradigital** → menu kiri **R2 Object Storage** → tombol **Enable** / **Get started**, setujui ketentuan, metode bayar tidak diminta untuk plan gratis 10 GB).
2. Setelah halaman R2 terbuka dan tidak meminta aktivasi lagi, kabari saya. Saya jalankan:
   `npx wrangler r2 bucket create sipaksa-files` → buka komentar `[[r2_buckets]]` di
   `cloudflare-worker/wrangler.toml` → `npx wrangler deploy` → uji unggah + unduh sekali jalan.

Sementara R2 belum aktif, berkas surat naik ke Cloudinary `raw`, dan **pengiriman publik
tipe `raw` di akun itu ditolak ACL** (`HTTP 401`, `x-cld-error: deny or ACL failure`).
Worker sudah memberi pesan yang jujur soal itu sejak versi `653abe57`. Alternatif tanpa
R2: longgarkan ACL Cloudinary (Cloudinary Console → **Settings** → **Delivery / Security**
→ **ACL Settings** → izankan tipe `raw`), atau pindah ke signed URL.
