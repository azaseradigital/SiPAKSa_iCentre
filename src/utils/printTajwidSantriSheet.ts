/**
 * Utility untuk Mencetak dan Mengunduh Lembar Soal Praktik Ayat Al-Qur'an
 * Khusus untuk dibacakan santri saat ujian di meja penguji (Oral Exam Sheet)
 * Menggunakan standar font Mushaf Al-Qur'an (Amiri Quran / Scheherazade New).
 */

export interface PrintSantriSheetOptions {
  title: string;
  subtitle?: string;
  materiName?: string;
  studentName?: string;
  studentClass?: string;
  examinerName?: string;
  examDate?: string;
  mode: 'santri' | 'penguji'; // 'santri' murni ayat tanpa jawaban; 'penguji' ada fokus tajwid & rubrik
  fontSize?: 'normal' | 'large' | 'extralarge'; // 24px, 28px, 32px
  showBasmalah?: boolean;
  showStudentMeta?: boolean; // Pilihan tampil/tidak tampil label & identitas nama santri
  ayatList: {
    no: number;
    namaAyat: string;
    ayatArab: string;
    fokus?: string;
    tindakanPenguji?: string;
  }[];
}

export function printTajwidSantriSheet(options: PrintSantriSheetOptions) {
  const {
    title,
    subtitle = "SMP Islam Tahfizh Al-Qur'an At-Tauhid (SMPITA At-Tauhid)",
    materiName = "Ujian Lisan Kaidah Tajwid & Makharijul Huruf",
    studentName = "",
    studentClass = "Kelas 7 (SMPITA At-Tauhid)",
    examinerName = "",
    examDate = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
    mode = 'santri',
    fontSize = 'large',
    showBasmalah = true,
    showStudentMeta = true,
    ayatList
  } = options;

  const arabicFontSize = fontSize === 'extralarge' ? '32px' : fontSize === 'normal' ? '24px' : '28px';
  const arabicLineHeight = fontSize === 'extralarge' ? '2.6' : fontSize === 'normal' ? '2.2' : '2.4';

  const isModeSantri = mode === 'santri';

  const htmlContent = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <title>Lembar Soal Praktik Santri - ${title}</title>
  <!-- Google Fonts: Amiri Quran, Amiri, Scheherazade New untuk Standar Font Mushaf Al-Qur'an -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Amiri+Quran&family=Amiri:ital,wght@0,400;0,700;1,400&family=Scheherazade+New:wght@400;700&family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">

  <style>
    @page {
      size: A4 portrait;
      margin: 12mm 15mm 15mm 15mm;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      color: #0f172a;
      background: #ffffff;
      line-height: 1.5;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .sheet-container {
      width: 100%;
      max-width: 800px;
      margin: 0 auto;
      padding: 10px;
    }

    /* KOP RESMI PONDOK PESANTREN */
    .header-kop {
      text-align: center;
      padding-bottom: 12px;
      border-bottom: 3px double #047857;
      margin-bottom: 14px;
      position: relative;
    }

    .kop-badge {
      display: inline-block;
      font-size: 9.5px;
      font-weight: 800;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      background: #ecfdf5;
      color: #047857;
      border: 1px solid #a7f3d0;
      padding: 2px 10px;
      border-radius: 20px;
      margin-bottom: 4px;
    }

    .kop-pesantren {
      font-size: 15px;
      font-weight: 900;
      color: #064e3b;
      letter-spacing: 0.5px;
    }

    .kop-sekolah {
      font-size: 12.5px;
      font-weight: 800;
      color: #047857;
      margin-top: 1px;
    }

    .kop-judul {
      font-size: 14px;
      font-weight: 900;
      color: #0f172a;
      margin-top: 6px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .kop-sub {
      font-size: 11px;
      color: #475569;
      font-weight: 600;
      margin-top: 2px;
    }

    /* TABEL IDENTITAS */
    .meta-box {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 8px 14px;
      margin-bottom: 14px;
      font-size: 11px;
    }

    .meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px 16px;
    }

    .meta-row {
      display: flex;
      align-items: baseline;
    }

    .meta-label {
      width: 100px;
      font-weight: 700;
      color: #334155;
    }

    .meta-val {
      font-weight: 600;
      color: #0f172a;
      flex: 1;
      border-bottom: 1px dotted #cbd5e1;
      padding-bottom: 1px;
    }

    /* BASMALAH & PETUNJUK */
    .bismillah-box {
      text-align: center;
      margin: 10px 0 14px 0;
    }

    .bismillah-text {
      font-family: 'Amiri Quran', 'Scheherazade New', 'Amiri', serif;
      font-size: 20px;
      color: #064e3b;
      font-weight: 700;
      direction: rtl;
    }

    .petunjuk-santri {
      font-size: 10.5px;
      font-style: italic;
      color: #475569;
      margin-top: 4px;
    }

    /* DAFTAR AYAT DENGAN DESAIN MUSHAF NYAMAN */
    .ayat-card {
      background: #ffffff;
      border: 1.5px solid #059669;
      border-radius: 14px;
      margin-bottom: 16px;
      padding: 12px 18px 14px 18px;
      page-break-inside: avoid;
      position: relative;
      box-shadow: 0 1px 3px rgba(0,0,0,0.03);
    }

    .ayat-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 6px;
      margin-bottom: 10px;
    }

    .ayat-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #047857;
      color: #ffffff;
      font-weight: 800;
      font-size: 11.5px;
      padding: 3px 10px;
      border-radius: 8px;
    }

    .ayat-surat {
      font-size: 11.5px;
      font-weight: 800;
      color: #1e293b;
      background: #f1f5f9;
      padding: 3px 10px;
      border-radius: 8px;
      border: 1px solid #cbd5e1;
    }

    /* TEKS ARAB STANDAR MUSHAF */
    .ayat-arab-container {
      background: #fafaf9;
      border: 1px solid #e7e5e4;
      border-radius: 10px;
      padding: 14px 18px;
      margin: 6px 0;
      text-align: right;
      direction: rtl;
    }

    .ayat-arab-text {
      font-family: 'Amiri Quran', 'Scheherazade New', 'Amiri', 'Traditional Arabic', serif;
      font-size: ${arabicFontSize};
      line-height: ${arabicLineHeight};
      color: #111827;
      font-weight: 600;
      letter-spacing: 0.5px;
      word-spacing: 4px;
      text-rendering: optimizeLegibility;
    }

    /* KHUSUS MODE PENGUJI */
    .examiner-box {
      margin-top: 10px;
      padding-top: 8px;
      border-top: 1px dashed #cbd5e1;
      font-size: 10.5px;
      color: #334155;
    }

    .fokus-title {
      font-weight: 800;
      color: #047857;
    }

    .rubrik-box {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 6px;
      background: #f8fafc;
      padding: 6px 10px;
      border-radius: 8px;
      border: 1px solid #e2e8f0;
      font-size: 10px;
    }

    .rubrik-checks {
      display: flex;
      gap: 12px;
    }

    .check-item {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .check-box {
      width: 14px;
      height: 14px;
      border: 1.5px solid #64748b;
      border-radius: 3px;
    }

    /* FOOTER & TANDA TANGAN */
    .sheet-footer {
      margin-top: 20px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      font-size: 11px;
      page-break-inside: avoid;
    }

    .note-box {
      width: 58%;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 8px 12px;
      background: #fafafa;
    }

    .note-title {
      font-weight: 700;
      color: #334155;
      font-size: 10.5px;
      margin-bottom: 2px;
    }

    .note-lines {
      height: 38px;
      border-bottom: 1px dotted #cbd5e1;
    }

    .sign-box {
      width: 38%;
      text-align: center;
    }

    .sign-title {
      font-weight: 700;
      color: #334155;
      margin-top: 3px;
    }

    .sign-space {
      height: 48px;
    }

    .sign-name {
      font-weight: 800;
      color: #0f172a;
      border-top: 1px solid #94a3b8;
      display: inline-block;
      min-width: 180px;
      padding-top: 2px;
    }

    /* ACTION BAR UNTUK CETAK LANGSUNG ATAU DOWNLOAD PDF */
    .no-print-bar {
      position: sticky;
      top: 0;
      left: 0;
      right: 0;
      background: #064e3b;
      color: #ffffff;
      padding: 12px 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      z-index: 1000;
      margin-bottom: 16px;
    }

    .btn-print {
      background: #10b981;
      color: #ffffff;
      border: none;
      padding: 8px 20px;
      border-radius: 8px;
      font-weight: 800;
      font-size: 13px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: all 0.2s;
    }

    .btn-print:hover {
      background: #059669;
      transform: translateY(-1px);
    }

    .btn-close {
      background: transparent;
      color: #cbd5e1;
      border: 1px solid #64748b;
      padding: 7px 16px;
      border-radius: 8px;
      font-weight: 600;
      font-size: 12px;
      cursor: pointer;
    }

    .btn-close:hover {
      background: rgba(255,255,255,0.1);
      color: #ffffff;
    }

    @media print {
      .no-print-bar {
        display: none !important;
      }
      body {
        background: transparent;
      }
      .sheet-container {
        padding: 0;
        max-width: 100%;
      }
      .ayat-card {
        border: 1.5px solid #059669 !important;
      }
    }
  </style>
</head>
<body>

  <!-- Top Action Bar (Hanya muncul di layar pratinjau browser, otomatis tersembunyi saat dicetak) -->
  <div class="no-print-bar">
    <div>
      <div style="font-weight: 800; font-size: 14px;">
        🖨️ Pratinjau Lembar Soal Praktik Tajwid (Meja Penguji)
      </div>
      <div style="font-size: 11px; opacity: 0.85;">
        Mode: ${isModeSantri ? 'Khusus Santri (Murni Bacaan Tanpa Jawaban)' : 'Pegangan Penguji (Dengan Fokus Kaidah & Rubrik)'} • Ukuran Kertas: A4 Portrait
      </div>
    </div>
    <div style="display: flex; gap: 10px;">
      <button class="btn-print" onclick="window.print()">
        🖨️ Cetak / Simpan PDF (A4)
      </button>
      <button class="btn-close" onclick="window.close()">
        Tutup Jendela
      </button>
    </div>
  </div>

  <div class="sheet-container">
    <!-- KOP PESANTREN -->
    <div class="header-kop">
      <div class="kop-badge">Ponpes Islamic Centre At-Tauhid Babel</div>
      <div class="kop-pesantren">PONDOK PESANTREN ISLAMIC CENTRE AT-TAUHID</div>
      <div class="kop-sekolah">${subtitle}</div>
      <div class="kop-judul">${title}</div>
      <div class="kop-sub">${materiName} ${isModeSantri ? '• LEMBAR MEJA SANTRI' : '• LEMBAR MASTER PENGUJI'}</div>
    </div>

    <!-- IDENTITAS SANTRI & PENGUJI (Bisa ditampilkan atau disembunyikan sesuai pilihan) -->
    ${showStudentMeta ? `
    <div class="meta-box">
      <div class="meta-grid">
        <div class="meta-row">
          <span class="meta-label">Nama Santri</span>
          <span class="meta-val">${studentName || '________________________________________'}</span>
        </div>
        <div class="meta-row">
          <span class="meta-label">Tanggal Ujian</span>
          <span class="meta-val">${examDate}</span>
        </div>
        <div class="meta-row">
          <span class="meta-label">Kelas / Halaqah</span>
          <span class="meta-val">${studentClass}</span>
        </div>
        <div class="meta-row">
          <span class="meta-label">Nama Penguji</span>
          <span class="meta-val">${examinerName || '________________________________________'}</span>
        </div>
      </div>
    </div>
    ` : ''}

    <!-- BASMALAH & PETUNJUK -->
    ${showBasmalah ? `
    <div class="bismillah-box">
      <div class="bismillah-text">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>
      <div class="petunjuk-santri">
        "Bacalah setiap potongan ayat Al-Qur'an berikut dengan tartil, perhatikan kesempurnaan makhraj dan kaidah tajwidnya."
      </div>
    </div>
    ` : ''}

    <!-- DAFTAR AYAT PRAKTIK -->
    <div class="ayat-list">
      ${ayatList.map((ay, idx) => `
        <div class="ayat-card">
          <div class="ayat-header">
            <div class="ayat-badge">
              <span>Ayat No. ${idx + 1}</span>
            </div>
            <div class="ayat-surat">
              ${ay.namaAyat}
            </div>
          </div>

          <div class="ayat-arab-container">
            <div class="ayat-arab-text">
              ${ay.ayatArab}
            </div>
          </div>

          ${!isModeSantri ? `
          <div class="examiner-box">
            <div>
              <span class="fokus-title">Titik Fokus Penguji: </span>
              <span>${ay.fokus || '-'}</span>
            </div>
            <div class="rubrik-box">
              <span><b>Evaluasi Penguji:</b> ${ay.tindakanPenguji || '-'}</span>
              <div class="rubrik-checks">
                <span class="check-item"><span class="check-box"></span> Lulus (0)</span>
                <span class="check-item"><span class="check-box"></span> KR (-1)</span>
                <span class="check-item"><span class="check-box"></span> KS (-2)</span>
                <span class="check-item"><span class="check-box"></span> KB (-3)</span>
              </div>
            </div>
          </div>
          ` : ''}
        </div>
      `).join('')}
    </div>

    <!-- FOOTER & PENGESAHAN -->
    <div class="sheet-footer">
      <div class="note-box">
        <div class="note-title">Catatan Penguji:</div>
        <div class="note-lines"></div>
      </div>

      <div class="sign-box">
        <div>Pangkalpinang, ${examDate}</div>
        <div class="sign-title">Penguji Ujian Tahsin / Tajwid,</div>
        <div class="sign-space"></div>
        <div class="sign-name">( ${examinerName || '........................................'} )</div>
      </div>
    </div>
  </div>

  <script>
    // Buka dialog print secara otomatis jika pengguna mengklik tombol cetak
    window.addEventListener('load', () => {
      // Tidak langsung auto-print agar pengguna bisa melihat pratinjau layout terlebih dahulu
    });
  </script>
</body>
</html>`;

  const printWindow = window.open('', '_blank');
  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  } else {
    alert('Pop-up terblokir oleh browser. Mohon izinkan pop-up untuk mencetak lembar soal.');
  }
}
