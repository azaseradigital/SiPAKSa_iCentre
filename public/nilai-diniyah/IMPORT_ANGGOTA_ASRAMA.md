# Import Anggota Asrama dari Firebase Backup

## Overview

File backup Firebase RTDB (`rtdb-export-2026-09-23T08-55-26-470Z/__RTDB_FULL_EXPORT__.json`) berisi data 103 santri yang tersebar di 7 asrama utama. Data ini perlu disinkronkan ke Cloudflare D1 untuk mengupdate field `currentOccupancy` di tabel `dormitories`.

## Hasil Hitungan

Berdasarkan analisis backup Firebase (tanggal 2026-09-23):

| Asrama | Jumlah Santri | Contoh Nama |
|--------|---------------|-------------|
| **Ali** | 18 | Asyraf Khairul Akbar, Afroz Darussalam Arafsar, Rizieq Muhammad Alnivri |
| **Umar** | 2 | Achmad Syafiq Al Baraja, Alamqir Akhtar |
| **Ustman** | 17 | Muhammad Husain, Rofif Abqory, Jingga |
| **Abu Bakar** | 13 | Muhammad Fadhlan Al Farizi, Muhammad Hafiz Al Fattah, Danish Atha Pratama |
| **Sa'ad** | 18 | Muhammad Aziz Al Ghandi, Muhammad Mahesa Putra, Hafiz Nuzril Ilham |
| **Sa'id** | 18 | Muhammad Al Fathih, Yoanza Alkhaziem, Muhammad Zaki |
| **Zaid** | 17 | Arsen Abrisam Ihsanul Haqq, Alfarezel Galih Bagaspati, Muhammad Wangga Wibisono |
| **TOTAL** | **103** | - |

## Cara Update

### Opsi 1: Via Browser Console (Recommended)

1. Buka https://icentresmart.my.id dan login sebagai admin
2. Tekan F12 untuk membuka Developer Console
3. Copy-paste isi file `scripts/update-dormitory-occupancy-browser.js`
4. Jalankan script
5. Lihat hasil update di console log

Script akan otomatis:
- Mengambil daftar asrama dari D1
- Update `currentOccupancy` sesuai hitungan dari backup
- Menampilkan progress dan summary

### Opsi 2: Manual SQL Query

Jika browser console tidak bisa, jalankan query berikut di Cloudflare D1 Console:

```sql
UPDATE dormitories SET currentOccupancy = 18 WHERE name LIKE '%ali%' AND name NOT LIKE '%khalid%';
UPDATE dormitories SET currentOccupancy = 2 WHERE name LIKE '%umar%';
UPDATE dormitories SET currentOccupancy = 17 WHERE name LIKE '%ustman%' OR name LIKE '%utsman%';
UPDATE dormitories SET currentOccupancy = 13 WHERE name LIKE '%abu bakar%' OR name LIKE '%abubakar%';
UPDATE dormitories SET currentOccupancy = 18 WHERE name LIKE "%sa'ad%" OR name LIKE '%saad%';
UPDATE dormitories SET currentOccupancy = 18 WHERE name LIKE "%sa'id%" OR name LIKE '%said%';
UPDATE dormitories SET currentOccupancy = 17 WHERE name LIKE '%zaid%';
```

## Verifikasi

Setelah update, cek di halaman Manajemen Asrama atau jalankan query:

```sql
SELECT name, capacity, currentOccupancy FROM dormitories ORDER BY name;
```

Pastikan `currentOccupancy` sudah sesuai dengan hitungan di atas.

## File Terkait

- **Backup Source**: `rtdb-export-2026-09-23T08-55-26-470Z/__RTDB_FULL_EXPORT__.json`
- **Hasil Hitungan**: `scripts/anggota-asrama-result.json` (detail lengkap dengan nama semua santri)
- **Script Node.js**: `scripts/import-anggota-asrama.js` (untuk generate ulang hitungan)
- **Script Browser**: `scripts/update-dormitory-occupancy-browser.js` (untuk eksekusi update)

## Catatan Penting

- Data backup berasal dari snapshot tanggal 2026-09-23
- Jika ada perubahan setelah tanggal tersebut, mungkin perlu recount
- Script hanya update `currentOccupancy`, tidak mengubah member list
- Field `members` di `anggota-asrama-result.json` bisa digunakan untuk referensi jika nanti ingin implementasi fitur "Anggota Asrama" di UI

## Troubleshooting

**Error: "User belum login"**
- Pastikan sudah login dengan akun admin/musyrif sebelum menjalankan script browser

**Error: "Asrama X tidak ditemukan"**
- Cek apakah nama asrama di D1 sama persis (case-insensitive matching sudah ditangani)
- Mungkin asrama tersebut belum dibuat di D1, perlu create manual dulu

**Error: "Unauthorized"**
- Pastikan akun yang login punya hak akses admin atau musyrif
- Token auth diambil otomatis dari `window._fb.auth.currentUser`
