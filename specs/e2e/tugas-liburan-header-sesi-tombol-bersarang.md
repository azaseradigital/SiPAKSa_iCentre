# Header sesi Tilawah/Murojaah: tombol tidak boleh bersarang

Status: **Passed** — 5/5 skenario lolos pada 2026-12-19 di dev lokal (Chrome CDP 9223, Super Admin, santri uji `nis_0126594802`, `2026-12`).

## Catatan eksekusi

- Fixture hari 15 (`tilawahSesi.subuh` dan `murojaahSesi.subuh` terisi) disimpan
  test-only lewat `window.fetch` mock `/api/docs/holiday_tasks*` berbasis
  `localStorage` agar tidak menulis ke Worker produksi. Log panggilan non-GET
  selama seluruh run = 0; dialog ditutup dengan "Batal" tanpa menyimpan.
- Tab uji dan kunci `localStorage` sementara sudah dibersihkan setelah run.

## Target

Menghilangkan peringatan React `validateDOMNesting: <button> cannot appear as a
descendant of <button>` pada header sesi Tilawah/Murojaah di halaman
`/tugas-liburan` (dialog edit kegiatan harian), tanpa mengubah tampilan atau
perilaku buka/tutup, Kunci/Ubah, dan Hapus sesi.

## Source request

Tindak lanjut temuan E2E
[`tugas-liburan-hapus-sesi-tilawah.md`](tugas-liburan-hapus-sesi-tilawah.md)
tanggal 2026-12-19: satu-satunya `console.error` adalah peringatan
`validateDOMNesting` dari tombol `Kunci`/`Hapus` di dalam tombol header sesi.

## Environment

- Dev lokal `http://localhost:8080` (`npm run dev`).
- Jika `docStore` mengarah ke Worker produksi, gunakan mock test-only
  `/api/docs/holiday_tasks*` berbasis `localStorage` agar tidak menulis data
  produksi.

## Prerequisites

- Akun guru/admin yang dapat membuka Pantau Giat Santri dan mengedit kegiatan
  harian satu santri.
- Satu hari dengan minimal satu sesi Tilawah dan satu sesi Murojaah terisi.

## Scenarios

1. Buka edit hari, lalu klik area teks "Sesi Subuh" pada Tilawah.
   - Harapan: isian sesi terbuka; panah berputar; klik lagi menutup.
2. Klik tombol panah (▼) pada header sesi.
   - Harapan: sesi yang sama terbuka/menutup seperti klik area teks.
3. Pada sesi terisi, klik `Kunci` lalu `Ubah`.
   - Harapan: label berganti dan seluruh field sesi nonaktif/aktif kembali.
4. Klik `Hapus` pada sesi terisi lalu batalkan konfirmasi, lalu ulangi dan
   setujui.
   - Harapan: pembatalan mempertahankan sesi; persetujuan mengosongkan sesi di
     ringkasan dialog (belum tersimpan sampai "Simpan Kegiatan").
5. Buka konsol browser selama langkah 1-4.
   - Harapan: tidak ada peringatan `validateDOMNesting` maupun exception baru.

## Evidence — 2026-12-19

1. **Klik area teks "Sesi Subuh" (Tilawah)** — Saat dialog dibuka, sesi terisi
   tampil terbuka (`aria-expanded=true`, 6 select, panah `rotate-180`). Klik area
   teks menutup sesi (`aria-expanded=false`, 0 select, panah tidak berputar);
   klik sekali lagi membuka kembali (`aria-expanded=true`, 6 select, panah
   berputar). Bukti: `scratch/_e2e_header_s1_open.png`. Status: **Passed**.
2. **Tombol panah (▼) pada Tilawah dan Murojaah** — Klik panah Tilawah menutup
   sesi (0 select) dan klik berikutnya membuka kembali (6 select, panah
   berputar). Pada Murojaah, klik panah menutup sesi (0 select) lalu klik area
   teks membuka kembali (6 select). Status: **Passed**.
3. **Kunci lalu Ubah (Tilawah Subuh)** — Klik `🔓 Kunci` mengganti label ke
   `🔒 Ubah` dan keenam select menjadi `disabled=true`; sesi tetap terbuka. Klik
   `🔒 Ubah` mengembalikan label `🔓 Kunci` dan semua select `disabled=false`.
   Bukti: `scratch/_e2e_header_s3_kunci.png`. Status: **Passed**.
4. **Hapus: batal lalu setujui** — Klik `Hapus` membuka alertdialog "Hapus data
   Tilawah Sesi Subuh?" dengan tombol `Batal`/`Hapus`. `Batal` mempertahankan
   sesi dan ringkasan (`TILAWAH 1 sesi`, `MUROJA'AH 1 sesi`). Mengulang dan
   menekan `Hapus` mengosongkan Tilawah (`TILAWAH Belum diisi`, tombol
   Kunci/Hapus hilang), Murojaah tetap `1 sesi`, tidak ada panggilan tulis
   (0 non-GET), lalu dialog ditutup dengan `Batal`. Bukti:
   `scratch/_e2e_header_s4_confirm.png`, `scratch/_e2e_header_s4_after_delete.png`.
   Status: **Passed**.
5. **Konsol browser** — Tidak ada `validateDOMNesting`, `console.error`,
   `console.warning`, maupun exception selama langkah 1-4. Pemeriksaan DOM
   dialog juga menemukan 0 tombol bersarang (`[role=dialog] button button` = 0).
   Status: **Passed**.

### Temuan

- Tidak ada temuan baru. Peringatan `validateDOMNesting` dari run sebelumnya
  tidak muncul lagi.