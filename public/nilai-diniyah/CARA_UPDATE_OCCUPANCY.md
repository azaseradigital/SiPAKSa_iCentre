# Cara Update Dormitory Occupancy dari Firebase Backup

## Masalah
Field `currentOccupancy` di tabel `dormitories` (Cloudflare D1) masih kosong atau tidak sesuai dengan data sebenarnya dari backup Firebase.

## Solusi

Ada 2 cara untuk update occupancy asrama:

---

### Cara 1: Via Browser Console (RECOMMENDED - Paling Mudah)

**Step-by-step:**

1. **Buka halaman dan login**
   ```
   https://icentresmart.my.id
   ```
   Login dengan akun admin/musyrif yang punya akses.

2. **Tunggu halaman fully loaded** (~3-5 detik)

3. **Buka Developer Console**
   - Windows/Linux: Tekan `F12` atau `Ctrl+Shift+J`
   - Mac: Tekan `Cmd+Option+J`
   - Atau: Klik kanan → Inspect → tab "Console"

4. **Copy-paste script**
   
   Buka file: `scripts/UPDATE_DORMITORY_BROWSER_SIMPLE.js`
   
   Copy SEMUA isi file, paste ke console, tekan Enter

5. **Lihat hasil**
   Script akan menampilkan progress update untuk setiap asrama
   
6. **Verifikasi**
   Refresh halaman Manajemen Asrama dan cek apakah `currentOccupancy` sudah terisi

**Expected Output:**
```
═══════════════════════════════════════
  UPDATE OCCUPANCY ASRAMA - FIREBASE → D1
═══════════════════════════════════════

🔗 Menghubungkan ke: https://sipaksa.azaseradigital.workers.dev

✅ Token auth berhasil diambil

📖 Memuat data asrama dari D1...
✅ Ditemukan 7 asrama di D1

🔄 Memulai update occupancy...

📊 Abu bakar: 0 → 13
   ✅ Berhasil diupdate

📊 Ali: 0 → 18
   ✅ Berhasil diupdate

... (dan seterusnya)

═══════════════════════════════════════
  HASIL UPDATE
═══════════════════════════════════════

✅ Berhasil diupdate: 7 asrama
❌ Gagal: 0 asrama
```

---

### Cara 2: Manual SQL Query (Jika Cara 1 Gagal)

1. Buka Cloudflare Dashboard
2. Masuk ke Workers & Pages → sipaksa-worker
3. Klik "D1" → pilih database yang sesuai
4. Buka tab "Query"
5. Jalankan query berikut satu-per-satu:

```sql
UPDATE dormitories SET currentOccupancy = 13 WHERE name LIKE '%Abu bakar%' OR name LIKE '%abubakar%';
UPDATE dormitories SET currentOccupancy = 18 WHERE name LIKE '%Ali%' AND name NOT LIKE '%Khalid%';
UPDATE dormitories SET currentOccupancy = 18 WHERE name LIKE "%Sa'ad%" OR name LIKE '%saad%';
UPDATE dormitories SET currentOccupancy = 18 WHERE name LIKE "%Sa'id%" OR name LIKE '%said%';
UPDATE dormitories SET currentOccupancy = 2 WHERE name LIKE '%Umar%';
UPDATE dormitories SET currentOccupancy = 17 WHERE name LIKE '%Ustman%' OR name LIKE '%utsman%';
UPDATE dormitories SET currentOccupancy = 17 WHERE name LIKE '%Zaid%';
```

6. Verifikasi dengan query:
```sql
SELECT name, capacity, currentOccupancy FROM dormitories ORDER BY name;
```

---

## Data Occupancy yang Benar (dari Backup Firebase 2026-09-23)

| Asrama | Jumlah Santri |
|--------|---------------|
| Abu Bakar | 13 |
| Ali | 18 |
| Sa'ad | 18 |
| Sa'id | 18 |
| Umar | 2 |
| Ustman | 17 |
| Zaid | 17 |
| **TOTAL** | **103** |

---

## Troubleshooting

### Error: "Firebase belum ter-load"
**Solusi**: Tunggu 5-10 detik setelah halaman load, lalu coba lagi. Firebase butuh waktu untuk initialize.

### Error: "User belum login"
**Solusi**: Pastikan sudah login dengan akun yang punya hak akses (admin/musyrif). Logout dan login ulang jika perlu.

### Error: "Gagal memuat asrama: HTTP 401"
**Solusi**: Token expired. Refresh halaman, tunggu beberapa detik, lalu coba jalankan script lagi.

### Error: "Asrama X tidak ditemukan"
**Solusi**: Nama asrama di D1 mungkin berbeda. Cek dengan query:
```sql
SELECT id, name FROM dormitories;
```
Lalu sesuaikan nama di script `occupancyData`.

### Tidak ada error tapi occupancy tidak berubah
**Solusi**: 
1. Hard refresh browser (Ctrl+Shift+R)
2. Clear cache browser
3. Cek apakah benar-benar ter-update di database dengan query SELECT

---

## File Terkait

- **Script Browser**: `scripts/UPDATE_DORMITORY_BROWSER_SIMPLE.js` (versi simple, copy-paste ready)
- **Script Browser (Original)**: `scripts/update-dormitory-occupancy-browser.js` (versi lengkap)
- **Script Node.js**: `scripts/import-anggota-asrama.js` (untuk generate ulang hitungan)
- **Hasil Hitungan**: `scripts/anggota-asrama-result.json` (detail lengkap per santri)
- **Dokumentasi Lengkap**: `public/nilai-diniyah/IMPORT_ANGGOTA_ASRAMA.md`

---

## Verifikasi Setelah Update

Setelah menjalankan script, buka halaman Laporan Musyrif dan:
1. Pilih salah satu musyrif
2. Lihat apakah dropdown asrama muncul
3. Cek apakah summary statistics card muncul
4. Test submit laporan

Semua fitur harusnya berjalan normal sekarang! 🎉
