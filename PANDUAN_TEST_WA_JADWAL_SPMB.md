# PANDUAN Uji Coba — Kirim WA Jadwal Tes SPMB (Sekali Klik & Ke Semua Peserta)

Halaman yang diuji: **iCentre Smart → menu SPMB (nama menyesuaikan peran) → tab "Jadwal" (label penuh: Jadwal Tes & WA) → pilih slot → daftar "PESERTA TERDAFTAR"**.
URL langsung: `https://icentresmart.my.id/spmb-management` (tab **Jadwal**).

Tombol yang diuji:

| Ikon / label | Lokasi | Fungsi |
|---|---|---|
| ➜ hijau (ikon pesawat) | tiap baris peserta | Buka WhatsApp ortu peserta itu dengan draf sudah terisi, lalu tandai terkirim |
| 💬 hijau muda | tiap baris peserta | Lihat / salin draf pesan (tanpa membuka WA) |
| **Kirim WA ke semua (N)** | kanan header "Peserta Terdaftar" | Buka tab WhatsApp berurutan untuk **semua** peserta slot itu |

Batasan yang perlu diketahui sejak awal: browser **tidak bisa** menekan tombol Kirim di dalam WhatsApp. Yang otomatis adalah "nomor tujuan + draf terisi"; satu ketukan Kirim tetap di tangan pengirim. Pengiriman sepenuhnya otomatis membutuhkan WhatsApp Business API (atau gateway seperti Fonnte) — belum terpasang di proyek ini.

---

## 0. Prasyarat (±2 menit)

1. Login di `https://icentresmart.my.id/login`. Akun harus berperan **Admin / Super Admin / TU** (mode *kelola*). Penguji, Kepala Sekolah, dan Pengurus Yayasan melihat tab ini dalam mode terbatas — tombol ➜ dan "Kirim WA ke semua" **tidak tampil** untuk mereka.
2. Izinkan pop-up untuk situs ini: Chrome → klik ikon di kiri address bar → **Site settings** → **Pop-ups and redirects → Allow** → reload. Tanpa ini hanya tab pertama yang terbuka.
3. Kalau belum yakin dengan isi pesannya, pakai nomor sendiri dulu: daftarkan nomor tester sebagai `kontakOrtu` pada satu peserta uji, atau jalankan 💬 (lihat/salin draf) lebih dulu.
4. Buka DevTools (F12) → tab **Network** dan **Console**, supaya terlihat request `bulk-wa-sent` (harus **satu** permintaan) dan error kalau ada.

Versi yang diuji (status saat panduan ini ditulis, 10-10-2026):

- Frontend Pages terbaru: asset `index-C7XNbN_Y-1791631293058.js` (berisi perbaikan toast "status gagal ditandai") — sebelumnya `index-B-kK6r6d-1791628252150.js`; keduanya terverifikasi byte-identik dengan build lokal.
- Worker: `PATCH /api/spmb/{id}/wa-sent` dan `POST /api/spmb-jadwal/bulk-wa-sent` aktif; dipanggil tanpa token keduanya menjawab `401 Unauthorized` (guard berjalan).
- **Bagian 1 sudah terverifikasi langsung di produksi:** tab WhatsApp terbuka dan `wa_sent_at` benar-benar tertulis — lima baris pada 2026-10-10, terakhir 10:34:37 UTC (17:34 WIB): SMPITA-2027-1040, SMPITA-2027-1019, SDITA-2027-1036, SMPITA-2027-1050, plus SDITA-2027-1067 (peserta tanpa slot, dari kartu peserta).
- **Bagian 2 (tombol massal) SUDAH terverifikasi di produksi — 10-10-2026 13:00:06 UTC.** Lima peserta slot SDITA · SESI PAGI · 2026-10-05 (`SDITA-2027-1044`, `-1049`, `-1051`, `-1052`, `-1054`) tertulis `wa_sent_at` **dengan stempel waktu yang identik persis** → ditulis dalam satu batch oleh `bulk-wa-sent`, bukan lima PATCH terpisah. Langkah 3–6 di Bagian 2 teramati sesuai tulisan, termasuk konfirmasi "Semua 5 peserta … sudah ditandai" saat tombol ditekan kedua kalinya.
  **Penyesuaian data:** tanggal slot itu sudah lewat (05 Oktober), jadi kelima penanda tersebut **dikosongkan kembali** pada 13:18:25 UTC (`UPDATE spmb_students SET wa_sent_at = NULL …`, `changes: 5`) atas perintah user — tidak ada pesan yang benar-benar dikirim ke orang tua. Bukti ujinya tetap tercatat di sini. Sisa penanda yang sah hari itu (07:31–10:34 UTC, lima baris) tidak tersentuh.

---

## Kondisi data produksi saat panduan ini ditulis

| Slot (lembaga · sesi · tanggal · tempat) | Peserta | Nomor valid | Sudah ditandai 📲 | Tombol yang muncul |
|---|---|---|---|---|
| SDITA · **SESI PAGI** · 2026-10-05 · Kantor Kepsek | 5 | 5 | **0** | **Kirim WA ke semua (5)** |
| SMPITA · **Sesi Pagi** · 2026-10-08 · Kantor Kepsek | 6 | 6 | 6 | **Kirim ulang WA (6)** |
| SMPITA · **Sesi pagi** · 2026-10-09 · Islamic centre At tauhid | 4 | 4 | 4 | **Kirim ulang WA (4)** |
| SMPITA · **Sesi pagi** · 2026-10-12 · Islamic centre at tauhid | 3 | 3 | 3 | **Kirim ulang WA (3)** |

Kesimpulan praktis: **slot SDITA 2026-10-05** adalah tempat terbaik untuk menguji jalur "kirim ke semua" yang sesungguhnya (lima tab, belum ada yang ditandai). Tiga slot lain terpakai untuk menguji jalur proteksi "kirim ulang" — termasuk slot 2026-10-12 yang ada di screenshot.

Peserta di slot SDITA 2026-10-05: Syafiq Al Fatih (SDITA-2027-1044), Athaya Abrar Dhiurrahman (1049), Muhammad Tsaqif Kurnia (1051), Haarits Syah Abrar (1052), Zhafran Al Khairi (1054).

Angka "sudah ditandai" dibaca dari kolom `wa_sent_at` di D1 dan akan berubah begitu Anda menjalankan uji coba — query di bagian 4 memberi nilai terkini.

---

## 1. Uji tombol sekali klik (➜ per peserta) — ✅ sudah terverifikasi di produksi

Langkah:

1. Menu SPMB → tab **Jadwal** → pilih slot di daftar kiri, misalnya **Sesi pagi · 2026-10-12 · 08.00 · Islamic centre at tauhid**.
2. Di blok **PESERTA TERDAFTAR (3)**, klik ikon **➜** pada satu baris.

Yang harus terjadi:

- Tab baru `https://wa.me/62…?text=…` terbuka dengan draf pesan lengkap (lihat checklist di bawah).
- Toast hijau **"WhatsApp terbuka"** muncul, menyebut nama wali/ortu yang dituju. Kalau penandaan statusnya gagal, toast berubah jadi kuning **"WhatsApp terbuka, tapi status gagal ditandai"** — tab WA-nya tetap valid, hanya 📲 belum tercatat.
- Baris peserta segera menampilkan badge **📲 WA Terkirim**.
- Di tab Network: satu request `PATCH /api/spmb/<id>/wa-sent` → `200 {"ok":true}`.

Checklist isi pesan. Semuanya dihasilkan satu file, `src/lib/spmbWaMessage.ts` (`buildPesanWaJadwalTes`), jadi isinya identik untuk tombol ➜, dialog 💬, dan tombol massal — kalau ada yang salah, itu salah redaksi, bukan salah tombol:

- [ ] Salam pembuka menyebut **nama calon santri** yang benar (`Assalamu'alaikum Bapak/Ibu wali dari *Nama*`).
- [ ] Nama lembaga benar dan tidak dobel ("SMP IT At-Tauhid", bukan "…At-Tauhid At-Tauhid").
- [ ] 📅 Hari/Tgl mengikuti **tanggal slot** dalam format Indonesia, bukan tanggal hari ini.
- [ ] ⏰ Waktu `jam_mulai – jam_selesai WIB` sesuai slot.
- [ ] 📍 Tempat sesuai slot; 🔢 No. Tes sama dengan yang tertulis di baris peserta.
- [ ] 📌 Catatan muncul hanya bila slot memang punya catatan.
- [ ] 📖 Tugas hafalan hanya yang **aktif**, lembaga-nya sama, dan tipe santri cocok (alumni vs non-alumni).
- [ ] 📋 "Yang perlu dibawa" hanya dokumen **aktif** untuk lembaga tersebut. Catatan: untuk SMPITA saat ini daftar dokumennya nonaktif, jadi blok ini kosong — itu konfigurasi panitia, bukan bug.
- [ ] Penutup: mohon hadir 15 menit sebelumnya + instruksi membalas **HADIR** / **TIDAK HADIR**, lalu "Panitia SPMB …".

Uji penolakan (jangan dilewati):

- Peserta yang **nomor ortu-nya tidak valid** (kosong, atau hasil normalisasi kurang dari 11 digit): klik ➜ → **tidak boleh** ada tab WA yang terbuka. Yang muncul: dialog draf (supaya masih bisa disalin manual) + toast merah **"Nomor ortu belum bisa dipakai"**.
- Peserta **tanpa slot** menghasilkan toast **"Santri belum memiliki jadwal"**; di daftar ini mereka memang tidak tampil.

## 2. Uji "Kirim WA ke semua (N)" — ✅ terverifikasi di produksi 10-10-2026 13:00 UTC

> ⚠️ **Pilih slot yang tanggalnya masih akan datang saat menguji.** Kode saat ini **tidak**
> memperingatkan slot yang tanggalnya sudah lewat, dan penanda "WA terkirim" langsung ditulis
> begitu tab terbuka — walaupun tombol Kirim di WhatsApp tidak Anda tekan. Slot
> `SDITA · SESI PAGI · 2026-10-05` sudah dipakai untuk uji ini dan penandanya sudah di-reset.

Syarat tampil: slot punya **lebih dari 1** peserta dan Anda mode kelola.

1. Pilih **SDITA · SESI PAGI · 2026-10-05** (5 peserta, 0 ditandai).
2. Klik **Kirim WA ke semua (5)** di kanan header "Peserta Terdaftar".
3. Muncul konfirmasi: `Akan membuka 5 tab WhatsApp berurutan untuk slot "SESI PAGI ".` lalu `Izinkan pop-up untuk situs ini bila browser meminta. Lanjutkan?` → **OK**.
4. Label tombol berubah jadi **`Membuka 1/5` → `Membuka 5/5`** dengan ikon berputar; jarak antar tab ±0,8 detik. Tombol tidak bisa diklik dua kali bersamaan.
5. Setelah selesai: toast **`5 WhatsApp dibuka`**, dan kelima baris menampilkan **📲 WA Terkirim** tanpa perlu reload.
6. Di tab Network: **satu** request `POST /api/spmb-jadwal/bulk-wa-sent` berbody `{"santri_ids":[…5 id…]}` → `200 {"ok":true,"count":5,"message":"5 WA berhasil ditandai terkirim"}`. Bukan lima request terpisah.

Yang sengaja **dilewati** tombol ini — dan inilah yang perlu Anda pastikan:

- peserta dengan nomor tidak valid; jumlahnya disebut di toast, contoh `1 peserta dilewati — perbaiki nomor ortu di kartu peserta`;
- peserta yang **sudah** ditandai terkirim, supaya tidak ada pesan ganda ke orang tua. Uji cepat: klik ➜ pada satu peserta lebih dulu, lalu jalankan massal — angka pada label harus berkurang 1 (mis. jadi "Kirim WA ke semua (4)"), dan tooltip menyebut berapa yang sudah terkirim.

Bila seluruh peserta slot sudah ditandai, label berubah menjadi **Kirim ulang WA (N)**. Klik → konfirmasi terpisah: `Semua N peserta slot "…" sudah ditandai WA terkirim.` + baris kosong + `Kirim ulang pesan yang sama ke semuanya?`. Hanya di jalur inilah pesan benar-benar dikirim ulang, jadi perlakukan konfirmasi ini sebagai rem terakhir.

Bila tidak ada satu pun nomor valid: tombol **non-aktif** berlabel **Belum ada nomor valid** dengan tooltip "Belum ada nomor orang tua yang valid di slot ini. Perbaiki lewat kartu peserta."

## 3. Uji perbaikan data di tengah jalan

1. Kosongkan atau perpendek nomor ortu satu peserta (kartu peserta → data wali) → jalankan massal → peserta itu harus masuk hitungan *dilewati* dan tidak dapat tab.
2. Kembalikan nomor valid (`08xx…` atau `628xx…`, minimal 11 digit angka) → jalankan massal lagi → sekarang ia ikut terkirim.

## 4. Verifikasi di data (Cloudflare D1)

Buka **Cloudflare Dashboard → Workers & Pages → D1 → `sipaksa` → Console**, jalankan:

```sql
SELECT s.jadwal_id, s.no_tes,
       json_extract(s.data_json,'$.namaSiswa') AS nama,
       s.wa_sent_at
FROM spmb_students s
WHERE s.jadwal_id = 'jadwal_SDITA_20261005_1790902288407_bjiusz'
ORDER BY nama;
```

Setelah uji massal: `wa_sent_at` terisi ISO timestamp untuk tiap peserta yang tab-nya dibuka (`updated_at` ikut berubah); peserta yang dilewati tetap `NULL`. Query di atas sudah dijalankan 10-10-2026 dan kelima barisnya masih `NULL` — itulah kondisi awal yang diharapkan.

Alternatif lewat terminal (dari folder proyek):

```bash
npx wrangler d1 execute sipaksa --remote --command "SELECT no_tes, wa_sent_at FROM spmb_students WHERE jadwal_id='jadwal_SDITA_20261005_1790902288407_bjiusz'"
```

## 5. Uji peran lain (seharusnya tidak bisa mengirim)

1. **Penguji** (mode *nilai*): tombol ➜ dan Kirim massal tidak tampil; hanya 💬 (lihat/salin draf) yang tersisa, dan tombol ✅/❌ kehadiran ikut berganti menjadi badge read-only. Penyebabnya `SpmbManagementPage` menurunkan `readOnly={!canManage}` ke tab Jadwal — jadi hanya Admin/Super Admin/TU yang bisa mengirim.
2. **Kepsek / Pengurus Yayasan** (mode *pantau*): tampilannya sama seperti poin 1 (sama-sama `readOnly`); yang berbeda hanya label menu dan fakta bahwa mereka memang tidak punya aksi tulis apa pun di halaman ini.
3. Uji guard langsung tanpa login:

```bash
curl -X POST https://sipaksa.azaseradigital.workers.dev/api/spmb-jadwal/bulk-wa-sent \
  -H 'Content-Type: application/json' -d '{"santri_ids":["x"]}'
# → 401 {"ok":false,"error":"Unauthorized: Login diperlukan","code":401}
```

## 6. Masalah yang mungkin ditemui

| Gejala | Penyebab | Solusi |
|---|---|---|
| Hanya 1 tab terbuka, sisanya tidak | Pop-up diblokir browser | Izinkan pop-up untuk `icentresmart.my.id`, reload, ulangi. Toast akhir memang menyebut kemungkinan ini |
| Tombol massal tidak terlihat | Slot cuma punya 1 peserta, atau Anda tidak mode kelola | Pilih slot dengan ≥2 peserta / login akun Admin atau TU |
| Tab WA terbuka tapi nomor tujuan salah | Nomor ortu salah ketik di data peserta | Perbaiki nomor (bagian 3), jalankan lagi |
| Label tombol "Kirim ulang WA (N)" | Semua peserta slot memang sudah ditandai | Gunakan slot lain, atau cek `wa_sent_at` (bagian 4) |
| Toast kuning "WhatsApp terbuka, tapi status gagal ditandai" (sekali klik) | Gagal menyimpan `wa_sent_at`, biasanya koneksi/token kedaluwarsa | Tab WA tetap sah dipakai; klik ➜ lagi untuk menandai, atau tandai lewat dialog 💬 → "Kirim via WA" |
| Toast merah "Tab terbuka, tapi penanda terkirim gagal disimpan" (massal) | Batch `bulk-wa-sent` dan fallback per peserta sama-sama gagal | Pesan WA tetap terkirim ke orang tua; hanya badge 📲 belum tercatat. Coba lagi setelah koneksi normal |
| Badge 📲 belum muncul setelah massal | Daftar peserta belum disegarkan | Refresh halaman; kalau masih kosong, cek request `bulk-wa-sent` di Network |

## 7. Setelah pengujian

Laporkan tiga hal ini saja — cukup untuk memutuskan apakah fitur selesai:

1. Apakah redaksi pesan sudah benar menurut panitia (tanggal/jam/tempat/no. tes/materi/dokumen).
2. Berapa tab yang benar-benar terbuka dibanding jumlah yang dijanjikan dialog konfirmasi.
3. Apakah badge **📲 WA Terkirim** langsung muncul tanpa reload, dan angka "dilewati" sesuai harapan.

Kalau poin 1 meleset, perbaikannya tunggal di `src/lib/spmbWaMessage.ts`. Kalau poin 2 meleset, itu soal izin pop-up browser, bukan logika. Kalau Anda ingin pengiriman yang benar-benar tanpa ketukan terakhir, itu pekerjaan terpisah: sambungkan gateway WhatsApp Business API dan tambahkan endpoint kirim di Worker.
