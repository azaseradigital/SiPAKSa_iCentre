# Troubleshooting - Draft Nilai Tidak Muncul

## 📋 Checklist Diagnosa

### 1️⃣ **Cek Filter yang Dipilih**

Draft tersimpan dengan kombinasi spesifik:
- **Tingkat** (MTA/SDITA/SMPITA/SMAITA)
- **Kelas** (7A, 8B, dll)
- **Mata Pelajaran** (Akidah Akhlak, Fiqih, dll)
- **Semester** (ganjil/genap)
- **Tahun Ajaran** (2024/2025, 2025/2026, dll)

**Solusi:**
Pastikan semua filter sama persis dengan saat Anda menyimpan draft sebelumnya.

Contoh: Jika Anda simpan dengan:
- Tingkat: SMPITA
- Kelas: 7A
- Mapel: Akidah Akhlak
- Semester: Ganjil
- TA: 2025/2026

Maka harus pilih **sama persis** untuk melihat draft tersebut.

---

### 2️⃣ **Cek Login Status**

Draft disimpan ke Cloudflare D1 dan memerlukan login.

**Gejala:**
- Badge status selalu "Draft" (tidak pernah "Tersimpan")
- Toast notification: "Login diperlukan untuk menyimpan data"
- Banner kuning di bawah: "Masuk dengan akun Google"

**Solusi:**
1. Klik link **"Masuk dengan akun Google"** di banner bawah
2. Login dengan akun yang sama seperti saat menyimpan draft
3. Refresh halaman setelah login

---

### 3️⃣ **Cek Browser Console untuk Error**

Tekan **F12** → tab **Console** → cari pesan error:

**Error Umum:**

#### a. `Gagal memuat draft dari D1: Failed to fetch`
- **Penyebab**: Server tidak dapat dihubungi atau timeout
- **Solusi**: 
  - Cek koneksi internet
  - Tunggu beberapa detik lalu refresh
  - Coba lagi nanti jika server sedang maintenance

#### b. `Gagal menyimpan daftar mapel: server menolak`
- **Penyebab**: Token login expired atau tidak valid
- **Solusi**: Logout dan login ulang

#### c. `loadDatabase error: Koneksi server data belum siap`
- **Penyebab**: Module Firebase/Cloudflare belum load
- **Solusi**: Refresh halaman, tunggu 2-3 detik

---

### 4️⃣ **Gunakan Fitur "Cek Data Server"**

**Langkah:**
1. Pilih tingkat, kelas, dan mata pelajaran
2. Klik tombol **"Cek Data Server"** di sidebar kiri
3. Lihat hasil diagnostik:

**Hasil yang Mungkin Muncul:**

#### ✅ Nilai Submitted (D1)
```
Filter Aktif:
Tingkat: SMPITA | Kelas: 7A
Mapel: Akidah Akhlak
Semester: ganjil | TA: 2025/2026

✓ Nilai Submitted (D1)
Tanggal: 09/10/2026, 14:30
Jumlah santri: 17
```
**Artinya**: Data sudah disubmit dan tersimpan permanen di server.

#### 📝 Draft di Cloudflare D1
```
📝 Draft di Cloudflare D1
Terakhir simpan: 09/10/2026, 14:25
Jumlah santri: 17
Status: Belum disubmit
```
**Artinya**: Draft ada di server tapi belum disubmit. Akan dimuat otomatis.

####  Tidak ada data di Cloudflare D1
```
✗ Tidak ada data di Cloudflare D1
```
**Artinya**: Tidak ada data di server untuk filter ini. Lanjut cek localStorage.

#### 💾 Draft di LocalStorage
```
 Draft di LocalStorage
Terakhir simpan: 09/10/2026, 14:20
Jumlah santri: 17
```
**Artinya**: Draft hanya tersimpan di browser lokal. Akan muncul popup tawaran upload ke server.

---

### 5️⃣ **Cek Kelola Draft**

**Langkah:**
1. Klik tombol **"Kelola Draft"** di sidebar (tombol merah)
2. Lihat daftar semua draft yang tersedia

**Jika Ada Draft di List:**
- Klik nama draft untuk memuatnya
- Pastikan filter (tingkat/kelas/mapel/sem/TA) sesuai

**Jika List Kosong:**
- Tidak ada draft tersimpan di server maupun localStorage
- Perlu input nilai dari awal

---

## 🔧 Solusi Berdasarkan Skenario

### Skenario 1: "Saya sudah input nilai kemarin, tapi hari ini kosong"

**Kemungkinan Penyebab:**
1. Salah filter (kelas/mapel/semester/TA berbeda)
2. Login dengan akun berbeda
3. Browser cache cleared (localStorage terhapus)
4. Data hanya tersimpan lokal, belum di-upload ke server

**Langkah Diagnosa:**
1. Klik **"Cek Data Server"** → lihat apakah ada data di D1
2. Klik **"Kelola Draft"** → cek apakah draft ada di list
3. Buka Console (F12) → cari error message
4. Cek login status (avatar di topbar kanan atas)

**Solusi:**
- Jika ada di Kelola Draft → klik untuk memuat
- Jika ada di localStorage tapi bukan di D1 → akan muncul popup upload
- Jika tidak ada sama sekali → kemungkinan salah filter atau akun

---

### Skenario 2: "Draft tersimpan tapi tidak bisa dimuat otomatis"

**Kemungkinan Penyebab:**
1. Meta data tidak cocok (misal: mapel key berbeda)
2. Santri list berubah (ada yang keluar/masuk)
3. State structure corrupt

**Solusi Manual:**
1. Buka **"Kelola Draft"**
2. Cari draft yang sesuai
3. Klik nama draft untuk load manual
4. Jika gagal, coba hapus draft dan input ulang

---

### Skenario 3: "Nilai yang sudah disubmit hilang"

**PENTING**: Nilai yang sudah disubmit **tidak bisa dihapus** dan seharusnya permanen di server.

**Cek:**
1. Pastikan filter sama persis
2. Klik **"Cek Data Server"** → harus muncul "Nilai Submitted (D1)"
3. Buka Raport Diniyah → coba "Tarik Nilai dari Guru"

**Jika Benar-benar Hilang:**
- Cek database D1 langsung via Wrangler/Cloudflare Dashboard
- Cek migration table `nilai_diniyah` apakah ada
- Hubungi admin untuk cek backup

---

### Skenario 4: "Mapel yang saya buat hilang"

**Penyebab:**
- Mapel tersimpan di localStorage tapi browser cache cleared
- Server reject saat sync

**Solusi:**
1. Buka pengaturan mapel (ikon gear di dropdown mapel)
2. Tambah ulang mapel yang hilang
3. Simpan → akan sync ke server
4. Mapel akan persist di Cloudflare D1

---

## ️ Perintah Debugging (Browser Console)

Buka Console (F12) dan jalankan perintah ini:

```javascript
// 1. Cek semua draft di localStorage
Object.keys(localStorage).filter(k => k.startsWith('nilai_draft_'))

// 2. Lihat isi draft tertentu
JSON.parse(localStorage.getItem('nilai_draft_SMPITA_7A_akidah_ganjil_2025-2026'))

// 3. Cek login status
console.log('User:', auth.currentUser?.email)

// 4. Cek meta aktif
getMetaObj()

// 5. Cek state saat ini
state

// 6. Cek jumlah santri di kelas
kelasSantri.length

// 7. List semua draft di server (perlu login)
await window._fb.listDrafts()
```

---

## 📞 Kontak Support

Jika masalah tidak terselesaikan:

1. **Screenshot** halaman + console error
2. **Catat** filter yang digunakan (tingkat/kelas/mapel/sem/TA)
3. **Catat** waktu terakhir kali berhasil simpan
4. Hubungi admin dengan info di atas

---

## 🔄 Preventive Measures

**Agar data tidak hilang di masa depan:**

1. ✅ **Selalu login** sebelum input nilai
2. ✅ **Klik "Simpan Draft"** secara berkala (jangan hanya mengandalkan auto-save)
3. ✅ **Submit nilai** segera setelah selesai (draft bisa terhapus, submitted permanen)
4. ✅ **Export Excel** sebagai backup lokal
5. ✅ **Cek Data Server** sebelum menutup browser
6. ✅ **Jangan clear browser data** sembarangan

---

## 📊 Struktur Data Draft

Untuk referensi developer:

**LocalStorage Key:**
```
nilai_draft_{tingkat}_{kelas}_{mapel}_{sem}_{ta}
```

**Contoh:**
```
nilai_draft_SMPITA_7A_akidah_ganjil_2025-2026
```

**Struktur Value:**
```json
{
  "state": {
    "0": { "nrth": "85", "nruh": "90", "pts": "88", "pas": "", "nrskk": "75" },
    "1": { "nrth": "78", "nruh": "82", "pts": "", "pas": "", "nrskk": "" }
  },
  "ts": "2026-10-09T07:30:00.000Z",
  "submitted": false,
  "santri": 17,
  "meta": {
    "tingkat": "SMPITA",
    "kelas": "7A",
    "mapel": "akidah",
    "sem": "ganjil",
    "ta": "2025/2026"
  }
}
```

**Cloudflare D1 Table:** `nilai_diniyah`
- Kolom: `id`, `tahun_ajaran`, `semester`, `tingkat`, `kelas`, `mapel`, `type`, `data`, `meta`, `submitted`, `created_at`, `updated_at`
