# E2E: Pemindai absensi mengenali kartu panitia

- **Fitur:** QR dan teks kartu panitia yang sudah tercetak dikenali di dialog Pindai kehadiran.
- **Sumber kebutuhan:** Permintaan user "periksa apa sebab scan kartu panitia tdk dikenal" lalu "kerjakan yg terbaik, kartu panitia saat ini sdh tercetak". Kartu tidak dicetak ulang, jadi perbaikan di sisi pemindai.
- **Recommendation:** Recommended.
- **Status:** Pending.
- **Lingkungan:** Lokal (`npm run dev`) atau production `https://icentresmart.my.id` (hanya bila diizinkan).
- **Bukti:** (diisi saat eksekusi)

## Perilaku yang diharapkan

1. QR kartu panitia berisi `pnt_<uuid>`; teks cetaknya `PNT-XXXXXXXX`. Keduanya harus dikenali.
2. Panitia yang punya `peserta_id` dicatat sebagai kehadiran peserta tertaut; toast dan riwayat menandai "Kartu panitia".
3. Panitia tanpa tautan dikenali namanya, tetapi absensi tidak dicatat dan petugas diberi tahu cara menautkan.
4. Kartu peserta, kode pendaftaran, dan nama peserta tetap berfungsi seperti sebelumnya.
5. Nama panitia yang kembar atau `PNT-` yang tidak unik ditolak sebagai ganda, bukan ditebak.

## Prasyarat

- Akun staf dengan hak ubah acara (admin/super_admin/kepsek atau anggota panitia tertaut).
- Acara workshop `workshop-kepengasuhan-2026` dengan minimal:
  - satu panitia yang tertaut ke peserta (`kegiatan_panitia_anggota.peserta_id` terisi),
  - satu panitia tanpa tautan,
  - satu peserta biasa dengan kartu QR.
- Tanggal absensi dan sesi sudah dipilih (mis. 14 Des, pagi).
- Kamera opsional; isian manual memakai handler yang sama bila kamera tidak tersedia.

## Skenario

1. **QR panitia tertaut** — buka tab Absensi → Pindai kehadiran → pindai QR `pnt_...` panitia tertaut.
   - Harapan: toast "<nama peserta> tercatat pagi" dengan keterangan "Kartu panitia ·", riwayat menampilkan "kartu panitia · pagi", baris absensi peserta tertaut tersimpan satu.
2. **Teks PNT panitia tertaut** — ketik `PNT-XXXXXXXX` dari kartu (huruf besar atau kecil) → Catat.
   - Harapan: hasil sama dengan skenario 1.
3. **Panitia tanpa tautan** — pindai QR atau ketik ID/nama panitia tanpa `peserta_id`.
   - Harapan: toast "Kartu panitia: <nama>" dengan keterangan belum tertaut; tidak ada baris absensi baru; jumlah tercatat tidak berubah.
4. **Ganda sesi sama** — pindai ulang kartu panitia tertaut pada sesi yang sudah tercatat.
   - Harapan: toast "<nama> sudah tercatat" dengan awalan "Kartu panitia ·"; tidak ada baris baru.
5. **Nama panitia tanpa tautan** — ketik nama persis panitia tanpa tautan.
   - Harapan: dikenali sebagai panitia tanpa tautan (skenario 3), bukan "Kartu tidak dikenali".
6. **Kode panitia asing** — ketik `pnt_zzzz...` yang tidak ada di acara.
   - Harapan: toast "Kartu tidak dikenali" (destructive); tidak ada penulisan.
7. **Regresi kartu peserta** — pindai QR peserta biasa dan ketik kode `WKP-DNNN`.
   - Harapan: perilaku lama tidak berubah (tercatat, ganda ditolak).
8. **Tanggal belum dipilih** — kosongkan pilihan tanggal lalu pindai kartu panitia tertaut.
   - Harapan: toast "Tanggal absensi belum dipilih"; tidak ada penulisan.

## Regresi di luar browser

- `npm run check:kegiatan-panitia` memuat 11 cek `kartu:` (resolusi peserta, QR/teks panitia, tanpa tautan, ganda, asing, kosong).
- `npx tsc -p tsconfig.app.json --noEmit` tetap baseline 674 tanpa error di berkas berubah.

## Bukti

(belum ada eksekusi)
