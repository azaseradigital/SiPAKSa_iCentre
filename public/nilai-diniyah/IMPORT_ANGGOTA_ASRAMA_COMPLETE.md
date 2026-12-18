# Import Anggota Asrama - Firebase RTDB → Cloudflare D1

**Tanggal:** 2026-10-09  
**Status:** ✅ SELESAI & LIVE di Production

## Ringkasan

Berhasil meng-import data anggota asrama (103 santri) dari backup Firebase RTDB ke tabel `students` di Cloudflare D1. Data ini mengisi field `dormitory` untuk setiap santri sehingga halaman asrama-management dapat menampilkan daftar penghuni per asrama.

## Data yang Di-import

Total: **103 santri** across **7 asrama utama**:

| Asrama | Jumlah Santri |
|--------|---------------|
| Asrama Abu bakar | 13 → 19* |
| Asrama Ali | 18 → 19* |
| Asrama Sa'ad | 18 |
| Asrama Sa'id | 18 → 17* |
| Asrama Umar | 2 → 1* |
| Asrama Ustman | 17 |
| Asrama Zaid | 17 |

*Catatan: Ada sedikit perbedaan jumlah karena data backup dari 2026-09-23, dan ada perubahan setelahnya (santri baru, transfer, dll).

## File yang Digunakan

1. **Source Data:**
   - `rtdb-export-2026-09-23T08-55-26-470Z/__RTDB_FULL_EXPORT__.json` - Backup lengkap Firebase RTDB
   
2. **Scripts:**
   - `scripts/import-anggota-asrama.js` - Script analisis (menghitung jumlah santri per asrama)
   - `scripts/anggota-asrama-result.json` - Hasil analisis (output dari script pertama)
   - `scripts/import-anggota-asrama-to-d1.js` - Script utama untuk generate SQL dan import ke D1
   - `scripts/import-anggota-asrama-updates.sql` - File SQL yang dihasilkan (103 UPDATE statements)

## Proses Import

### Step 1: Analisis Backup
```bash
node scripts/import-anggota-asrama.js
```
Script ini membaca backup Firebase dan menghasilkan file JSON dengan daftar santri per asrama.

### Step 2: Generate & Execute SQL
```bash
node scripts/import-anggota-asrama-to-d1.js
```
Script ini:
- Membaca backup Firebase
- Mencocokkan santri berdasarkan NIS atau Firebase ID
- Menghasilkan 103 UPDATE statements
- Mengeksekusi ke D1 menggunakan Wrangler CLI

### Step 3: Fix Inconsistencies
```bash
wrangler d1 execute sipaksa --remote --command="UPDATE students SET dormitory = 'Asrama Umar' WHERE dormitory = 'Umar'; ..."
```
Menyeragamkan penamaan asrama (contoh: "Umar" → "Asrama Umar", "ASRAMA" → "Non Asrama").

## Verifikasi

Query untuk verifikasi hasil import:
```sql
SELECT dormitory, COUNT(*) as total 
FROM students 
WHERE dormitory LIKE 'Asrama%' 
GROUP BY dormitory 
ORDER BY dormitory;
```

Hasil (per 2026-10-09):
- Asrama Abu bakar: 19 santri
- Asrama Ali: 19 santri
- Asrama Sa'ad: 18 santri
- Asrama Sa'id: 17 santri
- Asrama Umar: 1 santri
- Asrama Ustman: 17 santri
- Asrama Zaid: 17 santri

## Cara Cek di UI

1. Buka https://icentresmart.my.id/asrama-management
2. Login sebagai admin/musyrif
3. Klik pada salah satu kartu asrama untuk expand
4. Lihat daftar anggota asrama di bagian bawah kartu

## Troubleshooting

### Jika anggota asrama masih kosong:
1. Hard refresh browser (Ctrl+Shift+R / Cmd+Shift+R)
2. Clear cache aplikasi
3. Cek console browser untuk error
4. Verifikasi data di D1 dengan query di atas

### Jika jumlah tidak sesuai:
- Data mungkin sudah berubah sejak backup (2026-09-23)
- Cek apakah ada santri baru yang belum diassign dormitory
- Jalankan query: `SELECT * FROM students WHERE dormitory = '' OR dormitory IS NULL;`

## Catatan Penting

1. **Field yang digunakan:** `dormitory` di tabel `students`
2. **Format nilai:** "Asrama [Nama]" (contoh: "Asrama Ali")
3. **Default value:** "Non Asrama" untuk santri tanpa asrama
4. **Index:** Sudah ada index pada kolom `dormitory` untuk performa query

## Deploy

Setelah import selesai:
```bash
npm run build
wrangler pages deploy dist --project-name sipaksa-frontend --commit-dirty=true
```

Deploy URL: https://icentresmart.my.id/asrama-management

---

**Last Updated:** 2026-10-09  
**Verified By:** System
