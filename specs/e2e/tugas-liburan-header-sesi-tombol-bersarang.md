# Header sesi Tilawah/Murojaah: tombol tidak boleh bersarang

Status: **Pending** — perubahan markup selesai dan lolos TypeScript + cek unit, menunggu validasi browser.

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

## Evidence

_(belum ada — diisi setelah `/e2e-tester` dijalankan)_