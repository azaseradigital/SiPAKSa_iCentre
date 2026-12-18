# Restore Draft SMPITA 7B

## ✅ Status: Script Siap!

Draft untuk **SMPITA 7B** juga ditemukan di Firebase backup dan siap di-restore ke TA 2026/2027.

---

## 📊 Data Draft 7B

| Field | Value |
|-------|-------|
| **Tingkat** | SMPITA |
| **Kelas** | 7B |
| **Mata Pelajaran** | adab_akhlaq_penuntut_ilmu |
| **Semester** | Ganjil |
| **TA Asli** | 2024/2025 |
| **TA Target** | 2026/2027 |
| **Jumlah Santri** | 13 santri |
| **Last Saved** | September 2026 |

**Nilai yang sudah diisi:**
- Santri #1: NRTH=95, NRUH=96
- Santri #5: NRTH=90
- Santri #9: NRTH=95, NRUH=92
- Santri #10: NRTH=95
- Santri #11: NRTH=94, NRUH=96
- Santri #12: NRTH=90, NRUH=96
- Santri #13: NRTH=93, NRUH=96

**Total**: 7 santri dengan data partial, 6 santri masih kosong

---

## 🚀 Cara Restore (Browser Console)

### **Step 1: Buka Halaman**
```
https://icentresmart.my.id/nilai-diniyah/input_nilai_diniyah.html
```

### **Step 2: Login**
Pastikan sudah login dengan akun Google (lihat avatar di topbar).

### **Step 3: Buka Console**
Tekan **F12** → tab **Console**

### **Step 4: Copy Script**
Buka file: `scripts/restore-draft-7B-browser-console.js`

Copy **SELURUH** isi file tersebut.

### **Step 5: Paste & Enter**
- Paste script ke console
- Tekan **Enter**
- Tunggu proses selesai

### **Step 6: Refresh**
Setelah muncul alert sukses:
- Klik OK
- Refresh halaman (F5)

### **Step 7: Pilih Filter**
- Tingkat: **SMPITA**
- Kelas: **7B** ← BEDA DENGAN 7A!
- Mapel: **Adab Akhlak Penuntut Ilmu**
- Semester: **Ganjil**
- TA: **2026/2027**

### **Step 8: Verifikasi**
- Draft akan muncul otomatis
- Tabel terisi dengan 13 santri
- Klik **"Cek Data Server"** untuk memastikan

---

## 📁 File Terkait

- **Script**: `scripts/restore-draft-7B-browser-console.js`
- **Script 7A**: `scripts/restore-draft-browser-console.js` (sudah berhasil)
- **Backup Source**: `rtdb-export-2026-09-23T08-55-26-470Z/__RTDB_FULL_EXPORT__.json`

---

##  Tips

Jika ada kelas lain yang belum ada (misal: 8A, 8B, 9A, dll), beritahu saya dan saya akan buatkan script restore untuk kelas tersebut juga.

---

## ✨ Summary Restore

| Kelas | Status | Santri | Script |
|-------|--------|--------|--------|
| **7A** | ✅ Berhasil | 19 santri | `restore-draft-browser-console.js` |
| **7B** | ⏳ Siap restore | 13 santri | `restore-draft-7B-browser-console.js` |
| Lainnya | ❓ Belum dicek | - | Hubungi admin |

---

Silakan jalankan script untuk 7B sekarang! 
