import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
// Panduan bank soal kini disimpan di D1 (app_documents, koleksi 'bank_soal_guide').
// Shim punya nama fungsi sama dengan modul Realtime Database lama sehingga
// pemanggilan tetap sama.
import { ref, get, set } from '@/services/d1/rtdbShim';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { ArrowLeft, Menu, Smartphone, Settings, RotateCcw, X, Save } from 'lucide-react';

interface GuideDoc {
  title: string;
  content: string;
  updatedAt?: string;
  updatedBy?: string;
  version?: string; // Track version untuk auto-update
}

interface ParsedSection {
  id: string;
  title: string;
  bullets: string[];
  paragraphs: string[];
  steps: string[];
  tables: string[][][];
}

// Satu dokumen panduan di D1: koleksi 'bank_soal_guide', id dokumen 'current'
// (shim memerlukan segmen kedua karena set() pada akar koleksi tidak didukung).
const GUIDE_PATH = 'bank_soal_guide/current';
const GUIDE_VERSION = '3.8'; // Version tracking untuk auto-update (MTA: 3 Pilar LPTQ, Formal: Murni Nilai Akhir)

const DEFAULT_GUIDE: GuideDoc = {
  title: 'Panduan Pelaksanaan Ujian Bank Soal (Guru)',
  content: `## Tujuan dan Prinsip Dasar
- Ujian harus adil, terukur, dan konsisten antar guru penguji.
- Satu santri dalam satu sesi umumnya cukup 1 paket (tidak wajib mengambil 3 paket sekaligus).
- Paket dipilih sesuai tujuan dan jenjang ujian, bukan kebiasaan penguji.
- Sistem memiliki fitur rekomendasi paket otomatis untuk menjamin standar mutu kelulusan.

## Aturan Paket
- Paket 1: 5 soal mudah, untuk pemantauan rutin / pekanan.
- Paket 2: 3 mudah + 2 sedang, untuk evaluasi menengah (PTS).
- Paket 3: 2 mudah + 2 sedang + 1 sulit, untuk evaluasi komprehensif (PAS / Kenaikan Juz / Ujian Akhir).

## Pemetaan Paket ke Jenis Ujian
- Pekanan: Paket 1 (atau Paket 2 bila santri stabil).
- PTS 1 / PTS 2: Paket 2.
- PAS 1 / PAS 2: Paket 2 atau Paket 3.
- Kenaikan Juz: wajib Paket 3.
- Akhir: wajib Paket 3.
- Surat Pilihan / Ujian Marhalah: minimal Paket 2, dianjurkan Paket 3.

## Sistem Rekomendasi Paket Otomatis
- Paket 1: minimal Mudah 5.
- Paket 2: minimal Mudah 3 dan Sedang 2.
- Paket 3: minimal Mudah 2, Sedang 2, Sulit 1.
- Jika syarat tidak terpenuhi, sistem menolak generate agar soal tidak timpang.

## Sistem Soal: 3 Wajib + 2 Opsional
- Soal 1-3 (WAJIB - selalu aktif): Sambung Ayat, Potongan Tengah, Sambung Ayat (lagi).
- Soal 4-5 (OPSIONAL - bisa dipilih): Mundur/Reverse, Identifikasi Halaman.
- Minimal 3 soal, maksimal 5 soal per ujian.
- Soal wajib tidak dapat dinonaktifkan, soal opsional dapat dipilih sesuai kebutuhan evaluasi.

## Distribusi Poin Dinamis
- Total poin standar hafalan selalu 100 poin, distribusi otomatis berdasarkan jumlah soal:
- 3 soal: 33 + 33 + 34 = 100 poin
- 4 soal: 25 + 25 + 25 + 25 = 100 poin
- 5 soal: 20 + 20 + 20 + 20 + 20 = 100 poin
- Nilai kelancaran hafalan: (total skor diperoleh ÷ total skor maksimal) × 100

## Alur Ujian di Aplikasi
1. Pilih santri dari daftar halaqah.
2. Pilih jenis ujian (Pekanan / PTS / PAS / Kenaikan Juz / Akhir).
3. Pilih juz dan paket (perhatikan rekomendasi bintang dari sistem).
4. Tentukan soal opsional (soal 4 dan/atau 5) jika diperlukan.
5. Klik "Kunci & Mulai Sesi Ujian" lalu klik "Generate Paket Soal".
6. Simak tilawah santri, catat KR, KS, KB langsung di toolbar bawah layar.
7. Setelah seluruh soal dijawab, klik "Selesai", lengkapi penilaian tajwid, lalu simpan hasil.

## Standar Penilaian Kelancaran Hafalan (KR, KS, KB)
- Penilaian kelancaran menggunakan sistem pengurangan poin berbasis kesalahan:
- Kesalahan Ringan (KR = -1 poin): Keraguan kecil yang langsung dibetulkan sendiri tanpa bantuan, kadar mad kurang/lebih sedikit (1/2 harakat), ghunnah kurang lama sedikit, atau jeda nafas wajar (< 3 detik).
- Kesalahan Sedang (KS = -2 poin): Ragu-ragu terhenti (jeda 3-5 detik) lalu diulang, salah harakat yang sempat terucap lalu segera dikoreksi, atau perlu pengingat 1 kata awal.
- Kesalahan Berat (KB = -3 poin): Jeda > 5 detik, lupa total sehingga harus dibimbing (talaqqi ayat/kata), tertukar ayat ke surah lain, atau melompati ayat.
- Rumus Skor Per Soal: Poin Maksimal - (KR × 1) - (KS × 2) - (KB × 3).
- **Standar Kelulusan Hafalan Berdasarkan Lembaga**:
- **MTA** (Takhoshush 30 Juz): KKM Hafalan **≥ 86** (Standar Wajib Mutqin 30 Juz).
- **SDITA, SMPITA, SMAITA** (Formal 5 Juz): Kelulusan ditentukan **Murni Nilai Akhir ≥ 75** (skor hafalan langsung berkontribusi proporsional).

## Tabel Kriteria Pengurangan Skor Kelancaran
| Jenis Kesalahan | Singkatan | Nilai Pengurangan | Isyarat Bel Penguji | Kriteria Kesalahan |
| Kesalahan Ringan | KR | -1 Poin | Bel 1 Kali | Jeda < 3 detik, salah harakat ringan langsung dibetulkan sendiri |
| Kesalahan Sedang | KS | -2 Poin | Bel 2 Kali | Jeda 3-5 detik, salah harakat/kata & perlu pengingat 1 kata awal |
| Kesalahan Berat | KB | -3 Poin | Bel 3 Kali | Jeda > 5 detik, lupa total/talaqqi, tertukar atau terlewat ayat |

## Klaster Penilaian Tajwid Resmi (Standar Lembaga)
- Evaluasi tajwid dinilai terpisah dari kelancaran hafalan melalui 5 klaster kompetensi:
| No | Klaster Penilaian | Bobot Maksimal | Indikator Utama |
| 1 | Makharijul Huruf | 25 Poin | Ketepatan makhraj 29 huruf hijaiyyah, pencegahan lahn jali (tertukar huruf) |
| 2 | Sifatul Huruf & Qolqolah | 20 Poin | Hams/jahr, isti'la, ithbaq, qalqalah sughra/kubra |
| 3 | Ahkamul Madd wal Qashr | 20 Poin | Kadar 2 harakat (thabi'i) & mad far'i (4-6 harakat) |
| 4 | Ahkamul Huruf & Ghunnah | 25 Poin | Nun/Mim mati, ghunnah musyaddadah, idgham |
| 5 | Ahkamul Waqaf wal Ibtida' | 10 Poin | Kesesuaian waqaf, washal, ibtida' & pemeliharaan makna |
| Total | Akumulasi Tajwid | 100 Poin | Evaluasi performa tajwid santri secara menyeluruh |

## Rubrik Konversi Nilai Tajwid (Total 100 Poin)
- Penguji cukup memilih salah satu dari 4 level predikat pada setiap klaster:
| Klaster Penilaian | Bobot Maks | Sangat Baik (Level 4) | Baik (Level 3) | Cukup (Level 2) | Kurang (Level 1) |
| Makharijul Huruf | 25 Poin | 25 | 20 | 15 | 10 |
| Sifatul Huruf & Qolqolah | 20 Poin | 20 | 16 | 12 | 8 |
| Ahkamul Madd wal Qashr | 20 Poin | 20 | 16 | 12 | 8 |
| Ahkamul Huruf & Ghunnah | 25 Poin | 25 | 20 | 15 | 10 |
| Ahkamul Waqaf wal Ibtida' | 10 Poin | 10 | 8 | 6 | 4 |
| Total Akumulasi Skor | 100 Poin | 100 | 80 | 60 | 40 |

## Penentuan Nilai Akhir & KKM Kelulusan Resmi
- Nilai Akhir Ujian merupakan penggabungan seimbang antara kelancaran hafalan dan ketepatan tajwid:
- Rumus Nilai Akhir: (Nilai Hafalan + Nilai Tajwid) ÷ 2.
- **Tabel Kebijakan Kelulusan Resmi Berdasarkan Lembaga**:
| Lembaga Resmi | Program & Target Kurikulum | KKM Kelulusan | Mekanisme Kelulusan | Syarat Kelulusan |
| **MTA** (Manzhumah Takhoshush Al-Qur'an) | Takhoshush 30 Juz (Mundur Penuh) | **3 Pilar LPTQ** | Hafalan ≥ 86, Tajwid ≥ 60, Akhir ≥ 75 | Wajib lolos ketiga pilar (tanpa remedial) |
| **SDITA** (SD Islam Tahfizh Al-Qur'an) | Kurikulum Formal 5 Juz | **KKM Akhir ≥ 75** | Murni Nilai Akhir Gabungan | Nilai Akhir ≥ 75 dinyatakan LULUS |
| **SMPITA** (SMP Islam Tahfizh Al-Qur'an) | Kurikulum Formal 5 Juz | **KKM Akhir ≥ 75** | Murni Nilai Akhir Gabungan | Nilai Akhir ≥ 75 dinyatakan LULUS |
| **SMAITA** (SMA Islam Tahfizh Al-Qur'an) | Kurikulum Formal 5 Juz | **KKM Akhir ≥ 75** | Murni Nilai Akhir Gabungan | Nilai Akhir ≥ 75 dinyatakan LULUS |

- **Ketentuan Kelulusan Lembaga MTA (Standar 3 Pilar LPTQ)**:
- **Pilar 1 (Kelancaran Hafalan MTA)**: Santri MTA wajib minimal 86 (kategori Mutqin 30 Juz).
- **Pilar 2 (Praktik Tajwid Minimal 60)**: Selaras dengan pedoman dewan hakim LPTQ, nilai tajwid santri MTA minimal 60 (steril dari lahn jali / kesalahan fatal huruf).
- **Pilar 3 (Nilai Akhir Gabungan Minimal 75)**: Nilai rata-rata gabungan MTA wajib mencapai KKM minimal 75.
- **TIDAK ADA REMEDIAL (MTA)**: Jika ada salah satu pilar MTA yang tidak terpenuhi, santri dinyatakan **TIDAK LULUS** dan wajib mengulang ujian secara penuh pada periode berikutnya.
- **Ketentuan Kelulusan Lembaga Formal (SDITA, SMPITA, SMAITA)**:
- Kelulusan ditentukan murni dari **Nilai Akhir Gabungan ≥ 75**.
- Nilai tajwid langsung berkontribusi proporsional dalam nilai rata-rata santri, menjamin kemudahan pemahaman bagi wali santri dan pihak sekolah.
- **Skala Predikat Resmi Hasil Ujian**:
- **95 – 100**: **Mumtaz (Istimewa)** — Lulus Sangat Memuaskan.
- **86 – 94**: **Jayyid Jiddan (Sangat Baik / Mutqin)** — Lulus Standar Prestasi Tinggi (Standar Minimal MTA).
- **75 – 85**: **Jayyid (Baik)** — Lulus Standar Sekolah Formal (SDITA/SMPITA/SMAITA).
- **< 75**: **Dha'if (Kurang / Tidak Lulus)** — Belum mencapai KKM lembaga.

## Aturan Generate Ulang
- Dipakai bila ada kendala teknis atau soal tidak relevan.
- Saat Generate Ulang, sesi aktif ditutup lalu sistem membuat sesi baru.
- Soal lama diupayakan tidak terpilih ulang.
- Audit log tetap mencatat semua generate ulang untuk transparansi.

## Siapa yang Berhak Membuat Soal
- Yang berhak membuat dan mengubah bank soal: admin, super admin, dan guru tahfidz.
- Guru selain role tersebut tetap dapat melaksanakan ujian, tetapi tidak dapat membuka menu Tambah Ayat.
- Jika perlu menambah soal, ajukan ke admin/guru tahfidz agar kualitas soal tetap terkontrol.

## Panduan Membuat Soal (Langkah Praktis)
1. Buka menu Ujian Tahfizh lalu pilih tab Tambah Ayat.
2. Pilih juz, surah, halaman, lalu pilih nomor ayat.
3. Pastikan teks ayat muncul benar, lalu cek potongan tengah.
4. Verifikasi level kesulitan (otomatis dari panjang ayat, boleh koreksi manual).
5. Klik Simpan Soal.
6. Ulangi hingga komposisi level pada juz seimbang (mudah, sedang, sulit).

## Standar Kualitas Soal yang Wajib Dicek
- Ayat harus sesuai mushaf (surah, ayat, halaman cocok).
- Potongan tengah jelas dan cukup untuk memicu hafalan, tidak terlalu pendek.
- Hindari soal duplikat yang sama persis dalam juz yang sama.
- Lengkapi bank soal dengan variasi level agar Paket 1/2/3 berjalan normal.

## Ketentuan 1 Santri 3 Paket
- Tidak wajib mengerjakan semua paket.
- Standar resmi: 1 sesi cukup 1 paket sesuai jenis ujian.
- Paket tambahan hanya untuk verifikasi jika hasil meragukan.

## Audit Log dan Transparansi
- Setiap generate soal dicatat: santri, juz, paket dipilih, paket rekomendasi, alasan, peringatan.
- Admin dapat mereview audit log untuk memastikan tidak ada manipulasi.
- Data tersimpan di Firebase: sesi_ujian/{id}/audit_log.

## Naskah Instruksi Guru (Siap Pakai)
Gunakan kalimat berikut langsung saat ujian berlangsung. Baca dengan tenang dan konsisten.

- Pembuka sesi — «Bismillah, kita mulai ujian. Dengarkan instruksi dengan baik, baca dengan tartil.»
- Sambung Ayat — «Perhatikan ayat ini, lalu lanjutkan ke ayat berikutnya.»
- Potongan Tengah — «Perhatikan potongan ini, silakan lengkapi ayat sampai selesai.»
- Mundur/Reverse — «Perhatikan ayat ini, sebutkan ayat sebelumnya.»
- Identifikasi Halaman — «Sebutkan ayat-ayat yang terdapat pada halaman ini.»
- Saat santri ragu — «Silakan ulangi dari awal ayat.»
- Penutup per soal — «Cukup, baik.»
- Penutup sesi — «Jazakallahu khairan, kita lanjut penilaian tajwid.»

## Praktik Pelaksanaan Satu Sesi
1. Panggil santri, pilih santri + jenis ujian + juz + paket sesuai SOP.
2. Klik Generate Paket Soal.
3. Baca naskah instruksi sesuai tipe soal yang tampil di layar.
4. Simak bacaan santri, isi KR/KS/KB di footer bawah layar.
5. Pindah soal lewat pemilih Soal atau tombol navigasi.
6. Setelah semua soal selesai, klik Selesai.
7. Isi penilaian tajwid, simpan hasil, lalu panggil santri berikutnya.

## Checklist Cepat Guru
- Santri, jenis ujian, juz, dan paket sudah tepat.
- Perhatikan rekomendasi sistem dan peringatan jika ada.
- Pilih soal opsional (4 dan/atau 5) sesuai kebutuhan evaluasi.
- Komposisi level pada juz sudah memenuhi syarat.
- Audio dan qari sudah siap.
- Penilaian KR/KS/KB dilakukan per soal secara objektif.
- Naskah instruksi sudah dipahami sebelum ujian dimulai.`,
};

function ensureMandatorySections(content: string): string {
  const blocks: Array<{ title: string; body: string }> = [
    {
      title: '## Penilaian Tajwid Resmi (Model Klaster Standar Tahsin IC At-Tauhid)',
      body:
`## Penilaian Tajwid Resmi (Model Klaster Standar Tahsin IC At-Tauhid)
- Penilaian tajwid menggunakan sistem Klaster Kompetensi Tahsin Komprehensif dengan total 100 poin.
- Klaster 1: Makharijul Huruf (Maks 25 Poin) — Ketepatan makhraj 29 huruf hijaiyyah sesuai kaidah lembaga, menjaga artikulasi makhraj 'aam dan mencegah tertukarnya huruf (lahn jali).
- Klaster 2: Sifatul Huruf & Qolqolah (Maks 20 Poin) — Kesempurnaan sifat hams/jahr, isti'la/istifal, ithbaq/infitah, serta kejernihan pantulan qalqalah kubra/sughra saat sukun.
- Klaster 3: Ahkamul Madd wal Qashr (Maks 20 Poin) — Performa ketepatan kadar panjang 2 harakat (Mad Thabi'i) dan mad far'i (4-6 harakat) secara konsisten saat tilawah.
- Klaster 4: Ahkamul Huruf & Ghunnah (Maks 25 Poin) — Penerapan hukum Nun Mati/Tanwin (Izhar, Idgham, Ikhfa, Iqlab), Mim Mati (Izhar Syafawi, Ikhfa Syafawi, Idgham Mimi), Ghunnah Musyaddadah, dan Idgham lainnya.
- Klaster 5: Ahkamul Waqaf wal Ibtida' (Maks 10 Poin) — Kesesuaian berhenti pada tanda waqaf, washal, cara memulai (ibtida'), dan tidak memutus bacaan pada tempat yang merusak makna ayat.`,
    },
    {
      title: '## Rubrik Konversi Nilai Tajwid (Total 100 Poin)',
      body:
`## Rubrik Konversi Nilai Tajwid (Total 100 Poin)
- Penguji cukup memilih salah satu dari 4 level predikat pada setiap klaster:
| Klaster Penilaian | Bobot Maks | Sangat Baik (Level 4) | Baik (Level 3) | Cukup (Level 2) | Kurang (Level 1) |
| Makharijul Huruf | 25 Poin | 25 | 20 | 15 | 10 |
| Sifatul Huruf & Qolqolah | 20 Poin | 20 | 16 | 12 | 8 |
| Ahkamul Madd wal Qashr | 20 Poin | 20 | 16 | 12 | 8 |
| Ahkamul Huruf & Ghunnah | 25 Poin | 25 | 20 | 15 | 10 |
| Ahkamul Waqaf wal Ibtida' | 10 Poin | 10 | 8 | 6 | 4 |
| Total Akumulasi Skor | 100 Poin | 100 | 80 | 60 | 40 |`,
    },
    {
      title: '## Penentuan Nilai Akhir & KKM Kelulusan Resmi',
      body:
`## Penentuan Nilai Akhir & KKM Kelulusan Resmi
- Nilai Akhir Ujian merupakan penggabungan seimbang antara kelancaran hafalan dan ketepatan tajwid:
- Rumus Nilai Akhir: (Nilai Hafalan + Nilai Tajwid) ÷ 2.
- **Tabel Kebijakan Kelulusan Resmi Berdasarkan Lembaga**:
| Lembaga Resmi | Program & Target Kurikulum | KKM Kelulusan | Mekanisme Kelulusan | Syarat Kelulusan |
| **MTA** (Manzhumah Takhoshush Al-Qur'an) | Takhoshush 30 Juz (Mundur Penuh) | **3 Pilar LPTQ** | Hafalan ≥ 86, Tajwid ≥ 60, Akhir ≥ 75 | Wajib lolos ketiga pilar (tanpa remedial) |
| **SDITA** (SD Islam Tahfizh Al-Qur'an) | Kurikulum Formal 5 Juz | **KKM Akhir ≥ 75** | Murni Nilai Akhir Gabungan | Nilai Akhir ≥ 75 dinyatakan LULUS |
| **SMPITA** (SMP Islam Tahfizh Al-Qur'an) | Kurikulum Formal 5 Juz | **KKM Akhir ≥ 75** | Murni Nilai Akhir Gabungan | Nilai Akhir ≥ 75 dinyatakan LULUS |
| **SMAITA** (SMA Islam Tahfizh Al-Qur'an) | Kurikulum Formal 5 Juz | **KKM Akhir ≥ 75** | Murni Nilai Akhir Gabungan | Nilai Akhir ≥ 75 dinyatakan LULUS |

- **Ketentuan Kelulusan Lembaga MTA (Standar 3 Pilar LPTQ)**:
- **Pilar 1 (Kelancaran Hafalan MTA)**: Santri MTA wajib minimal 86 (kategori Mutqin 30 Juz).
- **Pilar 2 (Praktik Tajwid Minimal 60)**: Selaras dengan pedoman dewan hakim LPTQ, nilai tajwid santri MTA minimal 60 (steril dari lahn jali / kesalahan fatal huruf).
- **Pilar 3 (Nilai Akhir Gabungan Minimal 75)**: Nilai rata-rata gabungan MTA wajib mencapai KKM minimal 75.
- **TIDAK ADA REMEDIAL (MTA)**: Jika ada salah satu pilar MTA yang tidak terpenuhi, santri dinyatakan **TIDAK LULUS** dan wajib mengulang ujian secara penuh pada periode berikutnya.
- **Ketentuan Kelulusan Lembaga Formal (SDITA, SMPITA, SMAITA)**:
- Kelulusan ditentukan murni dari **Nilai Akhir Gabungan ≥ 75**.
- Nilai tajwid langsung berkontribusi proporsional dalam nilai rata-rata santri, menjamin kemudahan pemahaman bagi wali santri dan pihak sekolah.
- **Skala Predikat Resmi Hasil Ujian**:
- **95 – 100**: **Mumtaz (Istimewa)** — Lulus Sangat Memuaskan.
- **86 – 94**: **Jayyid Jiddan (Sangat Baik / Mutqin)** — Lulus Standar Prestasi Tinggi (Standar Minimal MTA).
- **75 – 85**: **Jayyid (Baik)** — Lulus Standar Sekolah Formal (SDITA/SMPITA/SMAITA).
- **< 75**: **Dha'if (Kurang / Tidak Lulus)** — Belum mencapai KKM lembaga.`,
    },
    {
      title: '## Siapa yang Berhak Membuat Soal',
      body:
`## Siapa yang Berhak Membuat Soal
- Yang berhak membuat dan mengubah bank soal: admin, super admin, dan guru tahfidz.
- Guru selain role tersebut tetap dapat melaksanakan ujian, tetapi tidak dapat membuka menu Tambah Ayat.
- Jika perlu menambah soal, ajukan ke admin/guru tahfidz agar kualitas soal tetap terkontrol.`,
    },
    {
      title: '## Panduan Membuat Soal (Langkah Praktis)',
      body:
`## Panduan Membuat Soal (Langkah Praktis)
1. Buka menu Ujian Tahfizh lalu pilih tab Tambah Ayat.
2. Pilih juz, surah, halaman, lalu pilih nomor ayat.
3. Pastikan teks ayat muncul benar, lalu cek potongan tengah.
4. Verifikasi level kesulitan (otomatis dari panjang ayat, boleh koreksi manual).
5. Klik Simpan Soal.
6. Ulangi hingga komposisi level pada juz seimbang (mudah, sedang, sulit).`,
    },
    {
      title: '## Naskah Instruksi Guru (Siap Pakai)',
      body:
`## Naskah Instruksi Guru (Siap Pakai)
Gunakan kalimat berikut langsung saat ujian berlangsung. Baca dengan tenang dan konsisten.

- Pembuka sesi — «Bismillah, kita mulai ujian. Dengarkan instruksi dengan baik, baca dengan tartil.»
- Sambung Ayat — «Perhatikan ayat ini, lalu lanjutkan ke ayat berikutnya.»
- Potongan Tengah — «Perhatikan potongan ini, silakan lengkapi ayat sampai selesai.»
- Mundur/Reverse — «Perhatikan ayat ini, sebutkan ayat sebelumnya.»
- Identifikasi Halaman — «Sebutkan ayat-ayat yang terdapat pada halaman ini.»
- Saat santri ragu — «Silakan ulangi dari awal ayat.»
- Penutup per soal — «Cukup, baik.»
- Penutup sesi — «Jazakallahu khairan, kita lanjut penilaian tajwid.»`,
    },
    {
      title: '## Praktik Pelaksanaan Satu Sesi',
      body:
`## Praktik Pelaksanaan Satu Sesi
1. Panggil santri, pilih santri + jenis ujian + juz + paket sesuai SOP.
2. Klik Generate Paket Soal.
3. Baca naskah instruksi sesuai tipe soal yang tampil di layar.
4. Simak bacaan santri, isi KR/KS/KB di footer bawah layar.
5. Pindah soal lewat pemilih Soal atau tombol navigasi.
6. Setelah semua soal selesai, klik Selesai.
7. Isi penilaian tajwid, simpan hasil, lalu panggil santri berikutnya.`,
    },
  ];

  let result = content.trim();
  for (const block of blocks) {
    if (!result.includes(block.title)) {
      result = `${result}\n\n${block.body}`;
    }
  }
  return result;
}

const COLORS = {
  bg: '#F8FAFC',        // Slate 50
  card: '#FFFFFF',      // Pure White
  cardB: '#E2E8F0',     // Slate 200
  gold: '#0D9488',      // Teal 600
  goldD: '#0F766E',     // Teal 700
  text: '#1E293B',      // Slate 800
  muted: '#64748B',     // Slate 500
  ok: '#10B981',        // Emerald 500
  sidebarBg: '#F0FDFA',  // Soft Teal 50 for premium differentiation
  sidebarBorder: '#CCFBF1', // Teal 100 border
};

function parseGuide(content: string): ParsedSection[] {
  const lines = content.split('\n');
  const sections: ParsedSection[] = [];
  let current: ParsedSection | null = null;
  let currentTable: string[][] = [];

  const flushTable = () => {
    if (current && currentTable.length > 0) {
      current.tables.push(currentTable);
      currentTable = [];
    }
  };

  const pushCurrent = () => {
    flushTable();
    if (current) sections.push(current);
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flushTable();
      continue;
    }
    if (line.startsWith('## ')) {
      pushCurrent();
      const title = line.replace(/^##\s+/, '').trim();
      current = { id: title.toLowerCase().replace(/[^a-z0-9]+/g, '-'), title, bullets: [], paragraphs: [], steps: [], tables: [] };
      continue;
    }
    if (!current) continue;

    if (line.startsWith('|') && line.endsWith('|')) {
      if (/^\|[\s\-:]+(\|[\s\-:]+)+\|$/.test(line)) {
        continue;
      }
      const cells = line.split('|').slice(1, -1).map(c => c.trim());
      currentTable.push(cells);
      continue;
    } else {
      flushTable();
    }

    const bulletMatch = line.match(/^[\s\t]*[\-\*•]\s+(.*)$/);
    if (bulletMatch) {
      current.bullets.push(bulletMatch[1].trim());
    } else if (/^\d+\.\s+/.test(line)) {
      current.steps.push(line.replace(/^\d+\.\s+/, '').trim());
    } else {
      current.paragraphs.push(line);
    }
  }
  pushCurrent();
  return sections;
}

function renderFormattedText(text: string): React.ReactNode {
  if (!text) return null;
  // Hapus tanda bullet atau asterisk yang menempel di awal baris
  const clean = text.replace(/^[\s\t]*[\*\-•]+\s*/, '').trim();

  // Parse bold (**teks**) dan italic (*teks*)
  const tokens = clean.split(/(\*\*[^*]+?\*\*|\*[^*]+?\*)/g);
  return (
    <>
      {tokens.map((token, i) => {
        if (token.startsWith('**') && token.endsWith('**') && token.length >= 4) {
          return (
            <strong key={i} style={{ fontWeight: 700, color: COLORS.text }}>
              {token.slice(2, -2)}
            </strong>
          );
        }
        if (token.startsWith('*') && token.endsWith('*') && token.length >= 2) {
          return (
            <em key={i} style={{ fontStyle: 'italic', color: COLORS.muted }}>
              {token.slice(1, -1)}
            </em>
          );
        }
        // Bersihkan sisa tanda asterisk liar pada token teks biasa
        const plainText = token.replace(/\*/g, '');
        return <React.Fragment key={i}>{plainText}</React.Fragment>;
      })}
    </>
  );
}

function parseScriptBullet(text: string): { label: string; quote: string } | null {
  const match = text.match(/^(.+?)\s*[—–-]\s*[«"](.+?)[»"]\s*$/);
  if (!match) return null;
  return { label: match[1].trim(), quote: match[2].trim() };
}

function renderGuideBullet(sectionId: string, text: string, idx: number) {
  const script = parseScriptBullet(text);
  if (script) {
    return (
      <div key={`${sectionId}-b-${idx}`} style={{ marginBottom: 10 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: COLORS.goldD, marginBottom: 4 }}>{renderFormattedText(script.label)}</div>
        <div style={{
          background: COLORS.sidebarBg,
          borderLeft: `3px solid ${COLORS.gold}`,
          borderRadius: '0 8px 8px 0',
          padding: '10px 14px',
          color: COLORS.text,
          fontSize: 14,
          lineHeight: 1.65,
          fontStyle: 'italic',
        }}>
          «{script.quote}»
        </div>
      </div>
    );
  }

  return (
    <li key={`${sectionId}-b-${idx}`} style={{ marginBottom: 6, color: COLORS.text, lineHeight: 1.6, fontSize: 14 }}>
      {renderFormattedText(text)}
    </li>
  );
}

export default function BankSoalGuidePage() {
  const navigate = useNavigate();
  const { role, displayName, currentUser } = useAuth();
  const { toast } = useToast();
  const confirm = useConfirm();
  const isAdmin = role === 'admin' || role === 'super_admin';

  const [loading, setLoading] = useState(true);
  const [doc, setDoc] = useState<GuideDoc>(DEFAULT_GUIDE);
  const [editMode, setEditMode] = useState(false);
  const [draft, setDraft] = useState<GuideDoc>(DEFAULT_GUIDE);
  const [saving, setSaving] = useState(false);
  const [showSidebar, setShowSidebar] = useState(false); // For mobile menu toggle
  const [activeSection, setActiveSection] = useState<string>('');
  const [isMobileView, setIsMobileView] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)');
    const onChange = () => setIsMobileView(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const parsed = useMemo(() => parseGuide(editMode ? draft.content : doc.content), [editMode, draft.content, doc.content]);

  useEffect(() => {
    if (loading || parsed.length === 0) return;
    
    // Set first section active by default
    if (!activeSection && parsed[0]) {
      setActiveSection(parsed[0].id);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        });
      },
      {
        rootMargin: '-15% 0px -65% 0px', // upper-middle viewport trigger zone
        threshold: 0.1,
      }
    );

    const sections = document.querySelectorAll('main section[id]');
    sections.forEach((section) => observer.observe(section));

    return () => {
      sections.forEach((section) => observer.unobserve(section));
    };
  }, [loading, parsed, activeSection]);

  useEffect(() => {
    // Gunakan get (one-shot) — panduan tidak berubah real-time saat membaca
    const guideRef = ref(GUIDE_PATH);
    get(guideRef).then(async (snap) => {
      if (snap.exists()) {
        const data = snap.val() as GuideDoc;

        // Auto-update jika versi berbeda atau tidak ada versi
        const needsUpdate = !data.version || data.version !== GUIDE_VERSION;

        if (needsUpdate) {
          console.log('🔄 Auto-updating guide to version', GUIDE_VERSION);
          const updatedGuide: GuideDoc = {
            ...DEFAULT_GUIDE,
            version: GUIDE_VERSION,
            updatedAt: new Date().toISOString(),
            updatedBy: 'system-auto-update',
          };
          await set(guideRef, updatedGuide);
          setDoc(updatedGuide);
          setDraft(updatedGuide);
        } else {
          const normalizedContent = ensureMandatorySections(data.content || '');
          const merged: GuideDoc = { ...data, content: normalizedContent, version: GUIDE_VERSION };
          setDoc(merged);
          setDraft(merged);

          if (normalizedContent !== data.content) {
            await set(guideRef, {
              ...merged,
              updatedAt: new Date().toISOString(),
              updatedBy: data.updatedBy || 'system',
            });
          }
        }
      } else {
        // Tidak ada data, buat baru dengan versi
        const newGuide: GuideDoc = {
          ...DEFAULT_GUIDE,
          version: GUIDE_VERSION,
          updatedAt: new Date().toISOString(),
          updatedBy: 'system-init',
        };
        await set(guideRef, newGuide);
        setDoc(newGuide);
        setDraft(newGuide);
      }
      setLoading(false);
    }).catch((err) => {
      console.error('[BankSoalGuidePage] Error loading guide:', err);
      setLoading(false);
    });
  }, []);

  const handleSave = async () => {
    try {
      setSaving(true);
      const payload: GuideDoc = {
        title: draft.title.trim() || DEFAULT_GUIDE.title,
        content: draft.content.trim() || DEFAULT_GUIDE.content,
        version: GUIDE_VERSION, // Simpan versi saat manual save
        updatedAt: new Date().toISOString(),
        updatedBy: displayName || currentUser?.email || 'admin',
      };
      await set(ref(GUIDE_PATH), payload);
      setDoc(payload);
      setDraft(payload);
      setEditMode(false);
      toast({ title: 'Panduan tersimpan', description: 'Perubahan panduan sudah diperbarui.' });
    } catch (error) {
      toast({ title: 'Gagal menyimpan panduan', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = async () => {
    const lanjut = await confirm({
      title: 'Reset panduan ke versi default terbaru?',
      confirmLabel: 'Reset',
      tone: 'danger',
    });
    if (!lanjut) return;
    const resetGuide: GuideDoc = {
      ...DEFAULT_GUIDE,
      version: GUIDE_VERSION,
      updatedAt: new Date().toISOString(),
      updatedBy: displayName || currentUser?.email || 'admin',
    };
    setDraft(resetGuide);
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: COLORS.bg, color: COLORS.text, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        Memuat panduan ujian...
      </div>
    );
  }

  return (
    <div style={{ background: COLORS.bg, minHeight: '100vh', color: COLORS.text, fontFamily: "'Cairo', 'Segoe UI', sans-serif" }}>
      <style>{`
        html {
          scroll-behavior: smooth;
        }

        /* Header Container & Layout */
        .guide-header-sticky {
          position: sticky;
          top: 56px;
          z-index: 20;
          background: linear-gradient(135deg, #059669 0%, #0D9488 100%);
          padding: 12px 16px;
          box-shadow: 0 4px 20px rgba(5, 150, 105, 0.15);
          backdrop-filter: blur(10px);
          border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        }

        .guide-header {
          max-width: 1100px;
          margin: 0 auto;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
          width: 100%;
        }

        .guide-header-left-group {
          display: flex;
          align-items: center;
          gap: 12px;
          flex: 0 0 auto;
        }

        .guide-header-info {
          flex: 1;
          min-width: 0;
        }

        .guide-header-title-text {
          font-size: 16px;
          font-weight: 700;
          color: #FFFFFF;
          margin: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          letter-spacing: -0.01em;
        }

        .guide-header-meta-text {
          font-size: 11px;
          color: rgba(255, 255, 255, 0.85);
          margin-top: 2px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .guide-header-version {
          margin-left: 6px;
          color: #FFFFFF;
          font-weight: 600;
          background: rgba(255, 255, 255, 0.2);
          padding: 1px 6px;
          border-radius: 4px;
          font-size: 9px;
          text-transform: uppercase;
        }

        /* Glassmorphic Buttons */
        .guide-header-btn {
          background: rgba(255, 255, 255, 0.12);
          border: 1px solid rgba(255, 255, 255, 0.18);
          color: #FFFFFF;
          border-radius: 8px;
          padding: 6px 12px;
          cursor: pointer;
          font-size: 13px;
          font-weight: 600;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
          white-space: nowrap;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
        }

        .guide-header-btn:hover {
          background: rgba(255, 255, 255, 0.22);
          border-color: rgba(255, 255, 255, 0.3);
          transform: translateY(-1px);
        }

        .guide-header-btn:active {
          background: rgba(255, 255, 255, 0.3);
          transform: translateY(0);
        }

        .guide-header-btn-primary {
          background: rgba(255, 255, 255, 0.2);
          border-color: rgba(255, 255, 255, 0.35);
          font-weight: 700;
        }

        .guide-header-btn-primary:hover {
          background: rgba(255, 255, 255, 0.3);
          border-color: rgba(255, 255, 255, 0.45);
        }

        .guide-header-btn-danger {
          border-color: rgba(239, 68, 68, 0.4);
          color: #fca5a5;
        }
        .guide-header-btn-danger:hover {
          background: rgba(239, 68, 68, 0.2);
          border-color: rgba(239, 68, 68, 0.6);
          color: #ffffff;
        }

        .guide-header-btn-success {
          border-color: rgba(16, 185, 129, 0.4);
          color: #a7f3d0;
        }
        .guide-header-btn-success:hover {
          background: rgba(16, 185, 129, 0.2);
          border-color: rgba(16, 185, 129, 0.6);
          color: #ffffff;
        }

        .guide-header-actions {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .mobile-menu-btn {
          display: none;
        }

        @media (max-width: 768px) {
          .guide-container {
            grid-template-columns: 1fr !important;
            padding: 12px !important;
          }
          .guide-sidebar {
            display: none !important;
          }
          .guide-sidebar.mobile-open {
            display: block !important;
            position: fixed !important;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            z-index: 50;
            background: ${COLORS.bg};
            padding: 20px;
            overflow-y: auto;
          }

          /* Structured grid layout on mobile */
          .guide-header {
            display: grid;
            grid-template-columns: auto 1fr;
            grid-template-rows: auto auto;
            row-gap: 10px;
            column-gap: 8px;
            align-items: center;
          }

          .guide-header-left-group {
            grid-column: 1;
            grid-row: 1;
          }

          .guide-header-actions {
            grid-column: 2;
            grid-row: 1;
            justify-self: end;
            display: flex;
            gap: 6px;
          }

          .guide-header-info {
            grid-column: 1 / span 2;
            grid-row: 2;
            width: 100%;
          }

          .guide-header-title-text {
            font-size: 15px;
            white-space: normal;
            line-height: 1.35;
          }

          .guide-header-meta-text {
            white-space: normal;
            line-height: 1.4;
          }

          .mobile-menu-btn {
            display: flex;
          }

          /* Compact styling for mobile: hide text, show icons only */
          .guide-header-btn .btn-text {
            display: none;
          }
          
          .guide-header-btn {
            padding: 7px 10px;
            font-size: 14px;
            gap: 0;
          }
        }
      `}</style>
      
      <div className="guide-header-sticky">
        <div className="guide-header">
          <div className="guide-header-left-group">
            <button 
              onClick={() => navigate(-1)} 
              className="guide-header-btn"
              title="Kembali"
            >
              <ArrowLeft size={16} />
              <span className="btn-text">Kembali</span>
            </button>
            
            {/* Mobile Menu Toggle */}
            <button 
              onClick={() => setShowSidebar(!showSidebar)}
              className="guide-header-btn mobile-menu-btn"
              title="Daftar Bagian"
            >
              <Menu size={16} />
              <span className="btn-text">Menu</span>
            </button>
          </div>

          <div className="guide-header-info">
            <h1 className="guide-header-title-text">{editMode ? 'Edit Panduan Ujian' : doc.title}</h1>
            <div className="guide-header-meta-text">
              {doc.updatedAt ? `Terakhir diperbarui: ${new Date(doc.updatedAt).toLocaleString('id-ID')} oleh ${doc.updatedBy || '-'}` : 'Dokumen SOP guru'}
              {doc.version && <span className="guide-header-version">v{doc.version}</span>}
            </div>
          </div>

          <div className="guide-header-actions">
            {!editMode && (
              <button
                type="button"
                onClick={() => navigate('/bank-soal-guide/hp')}
                className="guide-header-btn guide-header-btn-primary"
                title="Tampilan HP"
              >
                <Smartphone size={16} />
                <span className="btn-text">Mode HP</span>
              </button>
            )}

            {isAdmin && (
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                {!editMode ? (
                  <button 
                    onClick={() => setEditMode(true)} 
                    className="guide-header-btn"
                    title="Edit Admin"
                  >
                    <Settings size={16} />
                    <span className="btn-text">Edit Admin</span>
                  </button>
                ) : (
                  <>
                    <button 
                      onClick={handleResetDefault} 
                      className="guide-header-btn guide-header-btn-danger"
                      title="Reset ke Default"
                    >
                      <RotateCcw size={14} />
                      <span className="btn-text">Reset</span>
                    </button>
                    <button 
                      onClick={() => { setDraft(doc); setEditMode(false); }} 
                      className="guide-header-btn"
                      title="Batal"
                    >
                      <X size={14} />
                      <span className="btn-text">Batal</span>
                    </button>
                    <button 
                      onClick={handleSave} 
                      disabled={saving} 
                      className="guide-header-btn guide-header-btn-success"
                      title="Simpan Perubahan"
                      style={{ opacity: saving ? 0.6 : 1, cursor: saving ? 'not-allowed' : 'pointer' }}
                    >
                      <Save size={14} />
                      <span className="btn-text">Simpan</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>


      <div className="guide-container" style={{ maxWidth: 1100, margin: '0 auto', padding: 20, display: 'grid', gridTemplateColumns: '260px 1fr', gap: 16 }}>
        {isMobileView && !editMode && (
          <div style={{
            gridColumn: '1 / -1',
            background: 'linear-gradient(135deg, #0F766E, #0D9488)',
            borderRadius: 12,
            padding: '12px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            color: '#fff',
          }}>
            <div style={{ fontSize: 12, lineHeight: 1.45, flex: 1 }}>
              <strong>Versi HP tersedia</strong> — tampilan ringkas untuk dipakai saat ujian.
            </div>
            <button
              type="button"
              onClick={() => navigate('/bank-soal-guide/hp')}
              style={{
                flexShrink: 0,
                background: '#fff',
                color: COLORS.goldD,
                border: 'none',
                borderRadius: 8,
                padding: '8px 12px',
                fontSize: 12,
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              Buka →
            </button>
          </div>
        )}
        <aside className={`guide-sidebar ${showSidebar ? 'mobile-open' : ''}`} style={{ background: COLORS.sidebarBg, border: `1px solid ${COLORS.sidebarBorder}`, borderRadius: 12, padding: 12, height: 'fit-content', position: 'sticky', top: 110, maxHeight: 'calc(100vh - 100px)', overflowY: 'auto', alignSelf: 'start' }}>
          {/* Mobile Close Button */}
          {showSidebar && (
             <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, paddingBottom: 12, borderBottom: `1px solid ${COLORS.sidebarBorder}` }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: COLORS.gold }}>Daftar Bagian</div>
              <button 
                onClick={() => setShowSidebar(false)}
                style={{ 
                  background: 'transparent', 
                  border: `1px solid ${COLORS.gold}60`, 
                  color: COLORS.gold, 
                  borderRadius: 6, 
                  padding: '4px 8px', 
                  cursor: 'pointer',
                  fontSize: 18,
                  lineHeight: 1
                }}
              >
                ×
              </button>
            </div>
          )}
          
          <div style={{ fontSize: 11, color: COLORS.muted, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 }}>Daftar Bagian</div>
          {parsed.map((section) => {
            const isActive = activeSection === section.id;
            return (
              <a 
                key={section.id} 
                href={`#${section.id}`} 
                onClick={(e) => {
                  e.preventDefault();
                  setShowSidebar(false);
                  setActiveSection(section.id);
                  const el = document.getElementById(section.id);
                  if (el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }
                }}
                style={{ 
                  display: 'block', 
                  color: isActive ? COLORS.gold : COLORS.text, 
                  background: isActive ? `${COLORS.gold}18` : 'transparent',
                  borderLeft: isActive ? `3px solid ${COLORS.gold}` : '3px solid transparent',
                  textDecoration: 'none', 
                  fontSize: 13, 
                  padding: '7px 8px 7px 12px', 
                  borderRadius: isActive ? '0 6px 6px 0' : '6px',
                  fontWeight: isActive ? 700 : 500,
                  transition: 'all 0.2s',
                  marginBottom: 2
                }}
                onMouseEnter={(e) => {
                  if (!isActive) e.currentTarget.style.background = '#E6F8F5';
                }}
                onMouseLeave={(e) => {
                  if (!isActive) e.currentTarget.style.background = 'transparent';
                }}
              >
                {section.title}
              </a>
            );
          })}
        </aside>

        <main style={{ minWidth: 0 }}>
          {editMode ? (
            <div style={{ background: COLORS.card, border: `1px solid ${COLORS.cardB}`, borderRadius: 12, padding: 14 }}>
              <div style={{ marginBottom: 10 }}>
                <label style={{ fontSize: 12, color: COLORS.muted }}>Judul Dokumen</label>
                <input
                  value={draft.title}
                  onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                  style={{ width: '100%', marginTop: 6, padding: '10px 12px', borderRadius: 8, border: `1px solid ${COLORS.cardB}`, background: '#FFFFFF', color: COLORS.text }}
                />
              </div>
              <label style={{ fontSize: 12, color: COLORS.muted }}>Isi Panduan (format: pakai heading `##`, bullet `-`, langkah `1.`)</label>
              <textarea
                value={draft.content}
                onChange={(e) => setDraft((p) => ({ ...p, content: e.target.value }))}
                style={{ width: '100%', minHeight: 360, marginTop: 6, padding: 12, borderRadius: 8, border: `1px solid ${COLORS.cardB}`, background: '#FFFFFF', color: COLORS.text, lineHeight: 1.6, resize: 'vertical' }}
              />
            </div>
          ) : null}

          <div style={{ marginTop: editMode ? 14 : 0 }}>
            {parsed.map((section) => (
              <section key={section.id} id={section.id} style={{ background: COLORS.card, border: `1px solid ${COLORS.cardB}`, borderRadius: 12, padding: 16, marginBottom: 12 }}>
                <h2 style={{ margin: '0 0 10px', color: COLORS.gold, fontSize: 18 }}>{section.title}</h2>
                {section.paragraphs.map((p, idx) => (
                  <p key={`${section.id}-p-${idx}`} style={{ margin: '0 0 8px', color: COLORS.text, lineHeight: 1.65, fontSize: 14 }}>{renderFormattedText(p)}</p>
                ))}
                {section.tables && section.tables.length > 0 && section.tables.map((table, tIdx) => (
                  <div key={`${section.id}-tbl-${tIdx}`} style={{ overflowX: 'auto', margin: '14px 0', borderRadius: 10, border: `1px solid ${COLORS.cardB}`, boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, textAlign: 'left' }}>
                      <thead>
                        <tr style={{ background: '#F0FDFA', borderBottom: `2px solid ${COLORS.gold}` }}>
                          {table[0]?.map((th, hIdx) => (
                            <th key={hIdx} style={{ padding: '10px 14px', fontWeight: 800, color: COLORS.goldD, whiteSpace: 'nowrap' }}>{renderFormattedText(th)}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {table.slice(1).map((row, rIdx) => (
                          <tr key={rIdx} style={{ borderBottom: `1px solid ${COLORS.cardB}`, background: rIdx % 2 === 0 ? '#FFFFFF' : '#FAFAFA' }}>
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} style={{ padding: '10px 14px', color: COLORS.text, fontWeight: cIdx === 0 ? 700 : (cIdx === 1 ? 600 : 400) }}>{renderFormattedText(cell)}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
                {section.bullets.length > 0 && (
                  section.bullets.some((b) => parseScriptBullet(b)) ? (
                    <div style={{ margin: 0 }}>
                      {section.bullets.map((b, idx) => renderGuideBullet(section.id, b, idx))}
                    </div>
                  ) : (
                    <ul style={{ margin: 0, paddingLeft: 20 }}>
                      {section.bullets.map((b, idx) => renderGuideBullet(section.id, b, idx))}
                    </ul>
                  )
                )}
                {section.steps.length > 0 && (
                  <ol style={{ margin: '8px 0 0', paddingLeft: 20 }}>
                    {section.steps.map((s, idx) => (
                      <li key={`${section.id}-s-${idx}`} style={{ marginBottom: 6, color: COLORS.text, lineHeight: 1.6, fontSize: 14 }}>{renderFormattedText(s)}</li>
                    ))}
                  </ol>
                )}
              </section>
            ))}
          </div>
        </main>
      </div>
    </div>
  );
}
