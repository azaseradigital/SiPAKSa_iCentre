# Cara Restore Draft dari Firebase Backup

##  Metode: Browser Console (Paling Mudah)

Script ini akan meng-upload draft dari backup Firebase langsung ke Cloudflare D1 dengan TA baru (2026/2027).

---

### ** Langkah-langkah:**

#### **1. Buka Halaman Input Nilai**
```
https://icentresmart.my.id/nilai-diniyah/input_nilai_diniyah.html
```

#### **2. Login dengan Akun Google**
- Pastikan Anda login (lihat avatar di topbar kanan atas)
- Jika belum login, klik banner "Masuk dengan akun Google" di bawah

#### **3. Buka Browser Console**
- Tekan **F12** (atau Ctrl+Shift+I)
- Klik tab **Console**

#### **4. Copy Script**
Buka file: `scripts/restore-draft-browser-console.js`

Copy **SELURUH** isi file tersebut.

#### **5. Paste ke Console**
- Klik di area console
- Paste script (Ctrl+V atau klik kanan → Paste)
- Tekan **Enter**

#### **6. Tunggu Proses**
Anda akan melihat output seperti ini:
```
═══════════════════════════════════════
  RESTORE DRAFT - BROWSER VERSION
═══════════════════════════════════════

📦 Draft data prepared:
  Meta: { kelas: '7A', mapel: 'adab_akhlaq_penuntut_ilmu', ... }
  Santri count: 19
  Timestamp: 2026-10-09T07:03:54.732Z

🚀 Uploading to Cloudflare D1...
✅ Draft successfully uploaded to Cloudflare D1!

🔍 Verifying draft...
✅ Draft verified in server!
  Saved at: 2026-10-09T07:03:54.732Z
  State count: 19

═══════════════════════════════════════
  RESTORE SUCCESSFUL!
═══════════════════════════════════════
```

#### **7. Refresh Halaman**
Setelah muncul alert "Draft berhasil di-upload":
- Klik **OK** pada alert
- Refresh halaman (F5 atau Ctrl+R)

#### **8. Pilih Filter yang Benar**
- Tingkat: **SMPITA**
- Kelas: **7A**
- Mapel: **Adab Akhlak Penuntut Ilmu**
- Semester: **Ganjil**
- TA: **2026/2027** ← INI YANG BARU!

#### **9. Verifikasi**
- Draft akan muncul otomatis
- Tabel terisi dengan 19 santri
- Klik **"Cek Data Server"** untuk memastikan

---

### ** Troubleshooting**

#### **Error: "window._fb not available"**
**Solusi:**
- Tunggu 2-3 detik setelah halaman load
- Refresh dan coba lagi
- Pastikan internet stabil

#### **Error: "Login diperlukan"**
**Solusi:**
- Logout dan login ulang dengan Google
- Pastikan avatar muncul di topbar
- Coba lagi setelah login

#### **Error: "Server menolak" atau "Unauthorized"**
**Solusi:**
- Token login mungkin expired
- Logout → refresh → login ulang
- Atau gunakan Opsi 1 (ganti TA ke 2024/2025)

#### **Tidak ada alert/popup**
**Solusi:**
- Cek console untuk error message
- Screenshot error dan kirim ke admin
- Atau gunakan Opsi 1 sebagai alternatif

---

### ** Data yang Akan Di-Restore**

**Meta:**
- Tingkat: SMPITA
- Kelas: 7A
- Mapel: Adab Akhlak Penuntut Ilmu
- Semester: Ganjil
- TA: **2026/2027** (baru!)

**Santri:** 19 santri

**Nilai yang sudah diisi:**
- NRTH: 17 santri terisi (range 92-98)
- NRUH: 14 santri terisi (range 80-100)
- NRSKK: 4 santri terisi (97-98)
- PTS: Semua kosong
- PAS: Semua kosong

**Status:** Draft (belum submitted)

---

### ** Setelah Restore Berhasil**

1. ✅ **Lanjutkan input nilai** yang masih kosong
2. ✅ **Submit** jika sudah lengkap
3. ✅ **Export Excel** untuk backup lokal
4. ✅ **Screenshot** halaman setelah submit

---

### ** Alternatif: Opsi 1 (Lebih Mudah)**

Jika script console terlalu rumit, gunakan cara lebih mudah:

1. Buka halaman Input Nilai
2. Pilih filter:
   - Tingkat: SMPITA
   - Kelas: 7A
   - Mapel: Adab Akhlak Penuntut Ilmu
   - Semester: Ganjil
   - **TA: 2024/2025** ← GANTI INI!
3. Draft akan muncul otomatis (dari localStorage atau server)
4. Tidak perlu script/console

**Kelebihan Opsi 1:**
- ✅ Lebih mudah (tidak perlu copy-paste script)
- ✅ Tidak perlu login (jika draft ada di localStorage)
- ✅ Cepat (30 detik)

**Kekurangan:**
- ⚠️ Data tetap di TA 2024/2025 (bukan 2026/2027)
- ⚠️ Mungkin perlu adjust laporan nanti

---

### ** File Terkait**

- **Script**: `scripts/restore-draft-browser-console.js`
- **Backup Source**: `rtdb-export-2026-09-23T08-55-26-470Z/__RTDB_FULL_EXPORT__.json`
- **Input Page**: `public/nilai-diniyah/input_nilai_diniyah.html`
- **Troubleshooting**: `public/nilai-diniyah/TROUBLESHOOTING.md`

---

### ** Butuh Bantuan?**

Jika masih ada masalah:
1. Screenshot console error
2. Catat langkah yang sudah dicoba
3. Hubungi admin dengan info tersebut

Good luck! 🚀
