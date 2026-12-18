# 📧 PANDUAN PENGELOLAAN & UPDATE MASSAL EMAIL PEGAWAI / PTK

Panduan ini menjelaskan cara memeriksa dan memperbarui email resmi seluruh ustaz, ustazah, dan staf PTK di SiPAKSa iCentre secara cepat dan kolektif.

---

## 🔍 **1. Cara Memeriksa Pegawai yang Masih Memakai Email Dummy**

Untuk melihat daftar nama staf yang emailnya masih berupa email sementara (`@icentre.id` / `@ict.id`), jalankan perintah berikut di terminal:

```bash
node scripts/mapStaffEmails.cjs --list-dummy
```

**Output:**
Sistem akan menampilkan tabel nama staf, NIP/NIY, unit/lembaga, dan status email dummy.

---

## 📊 **2. Format File Excel untuk Update Email Massal**

Buat file Excel baru (misalnya `email_pegawai.xlsx`) dengan struktur 2 kolom utama berikut:

| Nama | Email |
| :--- | :--- |
| Ustadz Ahmad Fauzi | ahmad.fauzi@gmail.com |
| Ustadzah Siti Fatimah | siti.fatimah99@gmail.com |
| Muhammad Rizky | m.rizky.attauhid@gmail.com |

> 📌 **Catatan Ejaan Nama**: Nama di Excel tidak perlu persis sama kapitalisasinya dengan database (sistem otomatis melakukan *fuzzy matching* dan mengabaikan gelar seperti *S.Pd, M.Pd, Ustadz, dll.*).

---

## 🚀 **3. Cara Meng-update Email Massal dari Excel**

Setelah file Excel disiapkan di folder projek, jalankan perintah:

```bash
node scripts/mapStaffEmails.cjs --import=email_pegawai.xlsx
```

**Hasil Proses:**
* Sistem secara otomatis mencocokkan nama ustaz/ustazah dengan database SiPAKSa.
* Meng-update email asli ke **Firestore**, **Realtime Database**, dan **Cloudflare D1**.
* Pegawai yang sudah di-update emailnya dapat **langsung login menggunakan fitur "Sign in with Google"**.

---

## 🛡️ **4. Garansi Keamanan Data**

* Sinkronisasi data rutin dari **Hijrah API** **tidak akan pernah menimpa atau menghapus** email Gmail asli yang sudah berhasil didaftarkan lewat tool ini.
