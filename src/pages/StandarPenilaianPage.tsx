/**
 * StandarPenilaianPage.tsx
 * Halaman Standar Penilaian Tahfizh — SiPAKSa / iCentre Smart
 * Berdasarkan dokumen STANDART PENILAIAN.docx
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

// Sacred Midnight palette
const C = {
  bg: '#0B1120',
  card: '#131D30',
  cardB: '#1D2B42',
  gold: '#C9A84C',
  goldD: '#7A5C1E',
  goldL: '#E4C06A',
  text: '#F0EAD6',
  muted: '#8AA1C7',
  dim: '#3A4D6A',
  ok: '#22C55E',
  warn: '#F59E0B',
  err: '#EF4444',
  primary: '#3B82F6',
};

// Data lengkap dari dokumen
const KESALAHAN_DATA = {
  ringan: {
    title: 'Kesalahan Ringan (KR = -1)',
    color: C.warn,
    icon: '⚠️',
    subtitle: 'Tidak mengubah makna atau merusak inti ayat',
    description: 'Kesalahan ringan adalah tipe kesalahan yang tidak mengubah makna atau merusak inti dari ayat yang dibaca. Ini lebih berkaitan dengan penyempurnaan bacaan dan detail-detail kecil.',
    categories: [
      {
        title: '1. Kesalahan Tajwid Kecil',
        items: [
          { sub: 'A. Panjang Mad Tidak Tepat', ex: ['Mad Thabi\'i: "كِتَابٌ" panjang kurang/lebih', 'Mad Far\'i: "جَاءَ" hanya 3 harakat (seharusnya 4-5)', 'Mad \'Iwad: "عَلِيمًا" tidak dipanjangkan saat waqaf'] },
          { sub: 'B. Ghunnah Kurang Sempurna', ex: ['"مِنْ وَاقٍ" dengung kurang jelas', '"مِنْ قَبْلِ" dengung kurang halus'] },
          { sub: 'C. Idzhar Halqi Kurang Tepat', ex: ['"مِنْ عِلْمٍ" pengucapan ع kurang jelas', '"أَنْعَمْتَ" pengucapan ع terlalu cepat'] },
          { sub: 'D. Qalqalah Sugra', ex: ['"يَطْعَمُونَ" pantulan ط kurang jelas'] },
          { sub: 'E. Imalah Tidak Sempurna', ex: ['"مَجْرَاهَا" (Hud:41) imalah kurang sempurna'] },
          { sub: 'F. Sifat Huruf', ex: ['"رِزْقًا" huruf ر kurang tipis', '"اللَّهِ" huruf ل kurang tebal', '"النَّاسِ" huruf س kurang berdesis'] }
        ]
      },
      {
        title: '2. Kesalahan Pengucapan',
        items: [
          { sub: 'Huruf Berdekatan', ex: ['"عَبَدْتُمْ" huruf د hampir seperti ت', '"هُمْ" huruf ه kurang berbisik'] }
        ]
      }
    ],
    reasons: ['Tidak mengubah makna', 'Tidak membingungkan pendengar', 'Mudah diperbaiki', 'Bukan kurang pemahaman dasar']
  },
  sedang: {
    title: 'Kesalahan Sedang (KS = -2)',
    color: C.err,
    icon: '🚨',
    subtitle: 'Berpotensi mengubah makna tapi masih dapat dipahami',
    description: 'Kesalahan tajwid sedang adalah kesalahan yang berpotensi mengubah makna kata atau ayat, tetapi pendengar masih dapat memahami maksud dari ayat tersebut berdasarkan konteks kalimat.',
    categories: [
      {
        title: 'A. Idgham Tidak Sempurna',
        items: [
          { sub: 'Idgham Bighunnah', ex: ['"مِنْ وَلِيٍّ" dengung kurang sempurna'] },
          { sub: 'Idgham Bilaghunnah', ex: ['"مِنْ رَبِّهِمْ" sisa suara ن masih terdengar'] },
          { sub: 'Idgham Mutajanisain', ex: ['"ارْكَبْ مَعَنَا" huruf ب masih terasa'] }
        ]
      },
      {
        title: 'B. Ikhfa\' Kurang Sempurna',
        items: [
          { sub: 'Ikhfa\' Haqiqi', ex: ['"مِنْ قَبْلِ" dengung kurang halus, ن masih terasa'] },
          { sub: 'Ikhfa\' Syafawi', ex: ['"تَرْمِيهِمْ بِحِجَارَةٍ" bibir kurang rapat'] }
        ]
      },
      {
        title: 'C. Qalqalah Tidak Sesuai',
        items: [
          { sub: 'Qalqalah Sugra', ex: ['"يَطْمَعُونَ" pantulan ط kurang jelas'] },
          { sub: 'Qalqalah Kubra', ex: ['"الْفَلَقِ" pantulan ق saat waqaf kurang kuat'] }
        ]
      },
      {
        title: 'D. Mad Kurang Tepat',
        items: [
          { sub: 'Mad Wajib Muttasil', ex: ['"جَاءَ" hanya 2-3 harakat (seharusnya 4-5)'] },
          { sub: 'Mad Jaiz Munfasil', ex: ['"إِنَّا أَعْطَيْنَاكَ" hanya 2 harakat'] },
          { sub: 'Mad \'Aridh Lissukun', ex: ['Panjang tidak konsisten tanpa alasan'] }
        ]
      },
      {
        title: 'E. Sifat Huruf Berdekatan',
        items: [
          { sub: 'Hams/Jahr', ex: ['"تَبَّتْ" huruf ت kurang berdesis hampir seperti د'] },
          { sub: 'Tafkhim/Tarqiq', ex: ['"فِرْعَوْنَ" huruf ر kurang tipis'] }
        ]
      }
    ],
    reasons: ['Potensi mengubah makna', 'Memerlukan koreksi', 'Mengurangi kualitas bacaan', 'Masih dapat dipahami dari konteks']
  },
  berat: {
    title: 'Kesalahan Berat (KB = -3)',
    color: '#DC2626',
    icon: '🔴',
    subtitle: 'Mengubah makna secara signifikan',
    description: 'Kesalahan tajwid berat adalah kesalahan yang secara signifikan mengubah makna kata atau ayat dan mengganggu pemahaman pendengar. Kesalahan ini menunjukkan pemahaman tajwid yang sangat kurang.',
    categories: [
      {
        title: 'A. Perubahan Makhraj Fatal',
        items: [
          { sub: 'Mengubah Huruf', ex: ['"نَعْبُدُ" huruf ع menjadi أ atau ه', '"رَحِيمٌ" huruf ح menjadi ه', '"ثُمَّ" huruf ث menjadi س'] },
          { sub: 'Tidak Bisa Bedakan', ex: ['ض ظ ذ د tidak bisa dibedakan', '"وَلَا الضَّالِّينَ" salah ucap = FATAL di Al-Fatihah', 'ص س ز tidak bisa dibedakan'] }
        ]
      },
      {
        title: 'B. Melanggar Hukum Mad',
        items: [
          { sub: 'Tidak Memanjangkan', ex: ['Mad Wajib Muttasil/Jaiz Munfasil tidak dipanjangkan'] },
          { sub: 'Memanjangkan Salah', ex: ['Memanjangkan huruf tanpa hukum mad', 'Mad thabi\'i melebihi 2 harakat tanpa alasan'] }
        ]
      },
      {
        title: 'C. Kesalahan Idgham',
        items: [
          { sub: 'Tidak Melakukan', ex: ['Tidak melakukan Idgham pada tempatnya'] },
          { sub: 'Salah Tempat', ex: ['Melakukan Idgham pada tempat yang salah'] }
        ]
      },
      {
        title: 'D. Kesalahan Qalqalah',
        items: [
          { sub: 'Tidak Melakukan', ex: ['Tidak qalqalah pada huruf قطبجد saat sukun'] },
          { sub: 'Salah Tempat', ex: ['Qalqalah pada huruf bukan qalqalah'] }
        ]
      },
      {
        title: 'E. Tafkhim/Tarqiq Salah',
        items: [
          { sub: 'Tebal jadi Tipis', ex: ['Huruf ص ض ط ظ ق dibaca tipis'] },
          { sub: 'Tipis jadi Tebal', ex: ['"رِجَالٌ" huruf ر dibaca tebal (seharusnya tipis)'] }
        ]
      },
      {
        title: 'F. Contoh di Al-Fatihah',
        items: [
          { sub: 'Kesalahan Fatal', ex: ['"رَبِّ الْعَالَمِينَ" hilangkan tasydid ب', '"إِيَّاكَ" hilangkan tasydid ي', '"الصِّرَاطَ" ucapkan dengan س atau ز', '"الضَّالِّينَ" salah ucap = FATAL'] }
        ]
      }
    ],
    reasons: ['Mengubah makna signifikan', 'Mengganggu pemahaman', 'Kurang penguasaan tajwid', 'Mencederai kesucian Al-Quran']
  },
  tajwid: {
    title: 'Standar Penilaian Tajwid (5 Klaster = 100 Poin)',
    color: '#0D9488', // Emerald/Teal
    icon: '🕌',
    subtitle: 'Model Klaster Standar Tahsin IC At-Tauhid (25 – 20 – 20 – 25 – 10)',
    description: 'Penilaian tajwid resmi menggunakan 5 klaster kompetensi tilawah yang proporsional, adil, dan terukur. Memberikan porsi adil pada lafazh huruf (45%), hukum bacaan (25%), mad (20%), dan waqaf/ibtida (10%) dengan skor bulat utuh tanpa pecahan desimal.',
    categories: [
      {
        title: '1. Makharijul Huruf (Maks: 25 Poin | مخرج الحروف)',
        items: [
          { sub: 'Ketepatan Makhraj 29 Huruf', ex: ['Huruf Al-Halq (Tenggorokan): ء هـ ع ح غ خ tepat pada makhraj aslinya', 'Huruf Al-Lisan (Lidah): ق ك ض ص س ز ط د ت ظ ذ ث ر ن ل ي ش ج', 'Huruf Asy-Syafatain (Bibir): ف و ب م, Al-Jauf (rongga), Al-Khaisyum (hidung)'] },
          { sub: 'Pencegahan Lahn Jali (Fatal)', ex: ['Tertukar ع menjadi ء atau ه', 'Tertukar ح menjadi ه atau خ', 'Tertukar ذ menjadi ز atau د', 'Tertukar ص menjadi س atau sebaliknya'] },
          { sub: 'Skala Nilai Klaster', ex: ['Sangat Baik: 25 Poin', 'Baik: 20 Poin', 'Cukup: 15 Poin', 'Kurang: 10 Poin'] }
        ]
      },
      {
        title: '2. Sifatul Huruf & Qolqolah (Maks: 20 Poin | صفة الحروف والقلقلة)',
        items: [
          { sub: 'Sifat Berlawanan & Karakter', ex: ['Hams vs Jahr: Nafas mengalir jelas pada فحثه شخص سكت', 'Syiddah vs Rakhawah vs Tawassuth: Aliran suara tertahan atau mengalir proporsional', 'Isti\'la vs Istifal: Ketebalan pangkal lidah terangkat pada خص ضغط قظ', 'Ithbaq vs Infitah: Lidah menempel langit-langit pada ص ض ط ظ'] },
          { sub: 'Qolqolah Kubra & Sughra', ex: ['Pantulan sukun jernih pada قطبجد tanpa menyerupai harakat fathah/kasrah', 'Qalqalah Kubra saat waqaf mantap dan tidak terburu-buru'] },
          { sub: 'Skala Nilai Klaster', ex: ['Sangat Baik: 20 Poin', 'Baik: 16 Poin', 'Cukup: 12 Poin', 'Kurang: 8 Poin'] }
        ]
      },
      {
        title: '3. Ahkamul Madd wal Qashr (Maks: 20 Poin | أحكام المد والقصر)',
        items: [
          { sub: 'Mad Asli / Thabi\'i (2 Harakat)', ex: ['Konsistensi 2 harakat pada alif, wawu, ya sukun', 'Tidak dipanjangkan melebihi 2 harakat tanpa sebab', 'Tidak dipendekkan menjadi 1 harakat (Mad \'Iwad, Badal, Tamkin, Shilah Qashirah)'] },
          { sub: 'Mad Far\'i (4 - 6 Harakat)', ex: ['Mad Wajib Muttashil: 4 - 5 harakat konsisten', 'Mad Jaiz Munfashil: 4 - 5 harakat (sesuai thariq Asy-Syathibiyyah)', 'Mad Lazim (Kilmi/Harfi): Wajib 6 harakat penuh', 'Mad \'Aridh Lissukun: Konsisten memilih 2, 4, atau 6 harakat dalam satu majlis'] },
          { sub: 'Skala Nilai Klaster', ex: ['Sangat Baik: 20 Poin', 'Baik: 16 Poin', 'Cukup: 12 Poin', 'Kurang: 8 Poin'] }
        ]
      },
      {
        title: '4. Ahkamul Huruf & Ghunnah (Maks: 25 Poin | أحكام الحروف والغنة)',
        items: [
          { sub: 'Ahkam Nun Sakinah & Tanwin', ex: ['Izhar Halqi: Suara nun jelas tanpa ghunnah berlebih', 'Idgham Bighunnah & Bilaghunnah: Melebur sempurna', 'Ikhfa Haqiqi: Dengung samar 2 harakat dengan tebal/tipis sesuai huruf berikutnya', 'Iqlab: Suara nun menjadi mim lembut tanpa bibir ditekan kaku'] },
          { sub: 'Ahkam Mim Sakinah & Ghunnah Musyaddadah', ex: ['Izhar Syafawi: Jelas dan waspada pada huruf و dan ف', 'Ikhfa Syafawi: Menyamarkan mim sukun bertemu ب', 'Idgham Mimi / Mutamatsilain: Melebur dengan ghunnah 2 harakat', 'Ghunnah Musyaddadah: Nun/Mim bertasydid ditahan 2 harakat penuh'] },
          { sub: 'Skala Nilai Klaster', ex: ['Sangat Baik: 25 Poin', 'Baik: 20 Poin', 'Cukup: 15 Poin', 'Kurang: 10 Poin'] }
        ]
      },
      {
        title: '5. Ahkamul Waqaf wal Ibtida\' (Maks: 10 Poin | أحكام الوقف والابتداء)',
        items: [
          { sub: 'Kaidah Waqaf (Berhenti)', ex: ['Berhenti pada tanda waqaf lazim (م), jaiz (ج), qila alaihil waqf (قف)', 'Menghindari waqaf qabih (merusak makna atau memutuskan sifat dari maushuf)', 'Kaidah mematikan huruf akhir saat waqaf (sukun aridh, mad aridh)'] },
          { sub: 'Kaidah Ibtida\' (Memulai Kembali)', ex: ['Memulai bacaan dari kata yang bermakna sempurna (Ibtida\' Hasan/Tam)', 'Mengulang kata sebelumnya jika nafas terputus di tengah kalimat'] },
          { sub: 'Skala Nilai Klaster', ex: ['Sangat Baik: 10 Poin', 'Baik: 8 Poin', 'Cukup: 6 Poin', 'Kurang: 4 Poin'] }
        ]
      }
    ],
    reasons: [
      'Model 25 – 20 – 20 – 25 – 10 membagi proporsi seimbang tanpa double-punishment',
      'Karakter lafazh huruf (45%) seimbang dengan hukum bacaan & panjang-pendek (45%) serta waqaf (10%)',
      'Semua nilai konversi menghasilkan bilangan bulat utuh (100, 80, 60, 40)',
      'Nilai Tajwid digabung seimbang 50:50 dengan Kelancaran Hafalan (KKM Kelulusan Gabungan ≥ 75)'
    ]
  }
};

export default function StandarPenilaianPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'ringan' | 'sedang' | 'berat' | 'tajwid'>('ringan');
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);

  const currentData = KESALAHAN_DATA[activeTab];

  return (
    <div style={{ background: C.bg, minHeight: '100vh', color: C.text, fontFamily: "'Cairo', 'Segoe UI', sans-serif" }}>
      <style>{`
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes slideIn { from { opacity: 0; transform: translateX(-20px); } to { opacity: 1; transform: translateX(0); } }
        .fade-in { animation: fadeIn 0.4s ease-out; }
        .slide-in { animation: slideIn 0.3s ease-out; }
        .tab-button { transition: all 0.3s ease; cursor: pointer; }
        .tab-button:hover { transform: translateY(-2px); }
        .category-card { transition: all 0.3s ease; cursor: pointer; }
        .category-card:hover { transform: translateX(4px); box-shadow: 0 4px 16px rgba(201, 168, 76, 0.2); }
        .example-item { transition: background 0.2s ease; }
        .example-item:hover { background: ${C.cardB}; }
        @media (max-width: 768px) {
          .header-content { flex-direction: column !important; align-items: flex-start !important; }
          .tab-container { flex-direction: column !important; width: 100%; }
          .tab-button { width: 100% !important; }
        }
      `}</style>

      {/* Header */}
      <div style={{ position: 'sticky', top: 0, zIndex: 20, background: '#0D1526', borderBottom: `2px solid ${C.goldD}`, padding: '16px 20px', boxShadow: '0 4px 12px rgba(0,0,0,0.3)' }}>
        <div className="header-content" style={{ maxWidth: 1200, margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button onClick={() => navigate(-1)} style={{ background: 'transparent', border: `1px solid ${C.gold}60`, color: C.gold, borderRadius: 8, padding: '8px 12px', cursor: 'pointer', fontSize: 18, fontWeight: 700 }}>←</button>
            <div>
              <div style={{ fontSize: 22, fontWeight: 700, color: C.gold }}>📋 Standar Penilaian Ujian Tahfizh</div>
              <div style={{ fontSize: 13, color: C.muted, marginTop: 2 }}>Panduan lengkap kriteria kesalahan & standar KKM Ujian Tahfizh Al-Qur'an</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ background: `${C.gold}15`, border: `1px solid ${C.gold}40`, borderRadius: 8, padding: '6px 14px', textAlign: 'center' }}>
              <div style={{ fontSize: 10, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>KKM Hafalan</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: C.gold }}>MTA 86 | Formal 75</div>
            </div>
            <div style={{ background: `${C.primary}15`, border: `1px solid ${C.primary}40`, borderRadius: 8, padding: '6px 14px', textAlign: 'center' }}>
              <div style={{ fontSize: 10, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>KKM Tajwid Min (LPTQ)</div>
              <div style={{ fontSize: 20, fontWeight: 700, color: C.primary }}>60</div>
            </div>
            <div style={{ background: `${C.ok}15`, border: `1px solid ${C.ok}40`, borderRadius: 8, padding: '6px 14px', textAlign: 'center' }}>
              <div style={{ fontSize: 10, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>KKM Nilai Akhir</div>
              <div style={{ fontSize: 20, fontWeight: 700, color: C.ok }}>75</div>
            </div>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '24px 20px' }}>
        {/* Intro */}
        <div className="fade-in" style={{ background: `linear-gradient(135deg, ${C.card} 0%, ${C.cardB} 100%)`, border: `1px solid ${C.gold}30`, borderRadius: 16, padding: 24, marginBottom: 24, boxShadow: '0 4px 16px rgba(0,0,0,0.2)' }}>
          <div style={{ display: 'flex', alignItems: 'start', gap: 16 }}>
            <div style={{ fontSize: 48 }}>📖</div>
            <div style={{ flex: 1 }}>
              <h2 style={{ margin: '0 0 12px', color: C.goldL, fontSize: 20 }}>Standar Penilaian Ujian Tahfizh & Tajwid (IC At-Tauhid)</h2>
              <p style={{ margin: '0 0 12px', color: C.text, lineHeight: 1.7, fontSize: 15 }}>
                Standar penilaian ini mengadopsi kaidah dewan hakim <strong>LPTQ (Lembaga Pengembangan Tilawatil Qur'an Nasional)</strong> untuk mengevaluasi kelancaran hafalan dan mutu tilawah secara adil, proporsional, dan terukur. Kebijakan kelulusan disesuaikan dengan jenjang dan orientasi program lembaga:
              </p>
              <div style={{ background: C.bg, border: `1px solid ${C.cardB}`, borderRadius: 10, padding: '12px 16px', fontSize: 14, lineHeight: 1.8 }}>
                <div style={{ marginBottom: 4 }}>🏛️ <strong style={{ color: C.goldL }}>Lembaga MTA (Takhoshush 30 Juz — Wajib 3 Pilar Standar LPTQ):</strong></div>
                <div style={{ paddingLeft: 16 }}>• <strong>Pilar 1:</strong> KKM Kelancaran Hafalan <strong>≥ 86</strong> (Wajib Mutqin 30 Juz)</div>
                <div style={{ paddingLeft: 16 }}>• <strong>Pilar 2:</strong> KKM Minimal Tajwid <strong>≥ 60</strong> (Bebas Lahn Jali / kesalahan fatal huruf)</div>
                <div style={{ paddingLeft: 16 }}>• <strong>Pilar 3:</strong> KKM Nilai Akhir Gabungan <strong>≥ 75</strong> (Wajib memenuhi ketiga pilar, tanpa remedial)</div>
                
                <div style={{ marginTop: 10, marginBottom: 4 }}>🏫 <strong style={{ color: C.primary }}>Lembaga Formal (SDITA, SMPITA, SMAITA — Kurikulum 5 Juz):</strong></div>
                <div style={{ paddingLeft: 16 }}>• Kelulusan ditentukan <strong>Murni Nilai Akhir Gabungan ≥ 75</strong> (Rumus: [Hafalan + Tajwid] ÷ 2)</div>
                <div style={{ paddingLeft: 16, fontSize: 12, color: C.muted }}>* KKM Nilai Akhir 75 transparan dan mudah dipahami wali santri, di mana nilai tajwid langsung berkontribusi proporsional dalam nilai rata-rata santri.</div>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ marginBottom: 24 }}>
          <div className="tab-container" style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
            {(['ringan', 'sedang', 'berat', 'tajwid'] as const).map((tab) => {
              const data = KESALAHAN_DATA[tab];
              return (
                <button key={tab} className="tab-button" onClick={() => setActiveTab(tab)}
                  style={{
                    flex: 1, background: activeTab === tab ? data.color : C.card,
                    border: `2px solid ${activeTab === tab ? data.color : C.cardB}`,
                    color: activeTab === tab ? (tab === 'ringan' ? '#000' : '#FFF') : C.text,
                    borderRadius: 12, padding: '16px 20px', fontSize: 16, fontWeight: 700,
                    boxShadow: activeTab === tab ? `0 4px 16px ${data.color}40` : 'none'
                  }}>
                  <div style={{ fontSize: 24, marginBottom: 4 }}>{data.icon}</div>
                  {data.title.split('(')[0]}
                  <div style={{ fontSize: 12, fontWeight: 400, marginTop: 4, opacity: activeTab === tab ? 0.9 : 0.7 }}>
                    {data.title.match(/\(.*\)/)?.[0]}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Content */}
          <div className="slide-in" style={{ background: C.card, border: `2px solid ${C.cardB}`, borderRadius: 16, padding: 24 }}>
            <div style={{ marginBottom: 20 }}>
              <h2 style={{ margin: '0 0 8px', color: C.gold, fontSize: 24 }}>{currentData.title}</h2>
              <div style={{ fontSize: 14, color: C.muted, marginBottom: 12, fontStyle: 'italic' }}>{currentData.subtitle}</div>
              <p style={{ margin: 0, color: C.text, lineHeight: 1.7, fontSize: 15 }}>{currentData.description}</p>
            </div>

            {/* Categories */}
            <div style={{ marginTop: 24 }}>
              {currentData.categories.map((category, idx) => (
                <div key={idx} style={{ marginBottom: 16 }}>
                  <div className="category-card" onClick={() => setExpandedCategory(expandedCategory === category.title ? null : category.title)}
                    style={{ background: C.cardB, border: `1px solid ${C.gold}30`, borderRadius: 12, padding: '16px 20px', marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ fontSize: 16, fontWeight: 700, color: C.goldL }}>{category.title}</div>
                      <div style={{ fontSize: 20, color: C.gold }}>{expandedCategory === category.title ? '▼' : '▶'}</div>
                    </div>
                  </div>

                  {expandedCategory === category.title && (
                    <div className="slide-in" style={{ paddingLeft: 20, marginBottom: 12 }}>
                      {category.items.map((item, i) => (
                        <div key={i} style={{ marginBottom: 16 }}>
                          <div style={{ fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 8 }}>{item.sub}</div>
                          <ul style={{ margin: 0, paddingLeft: 20 }}>
                            {item.ex.map((ex, j) => (
                              <li key={j} className="example-item" style={{ marginBottom: 8, color: C.muted, fontSize: 13, lineHeight: 1.6, padding: '6px 8px', borderRadius: 6 }}>{ex}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Reasons */}
            <div style={{ marginTop: 24, padding: 20, background: `${C.gold}08`, border: `1px solid ${C.gold}30`, borderRadius: 12 }}>
              <div style={{ fontSize: 16, fontWeight: 700, color: C.gold, marginBottom: 12 }}>Mengapa Dikategorikan {currentData.title.split('(')[0]}?</div>
              <ul style={{ margin: 0, paddingLeft: 20 }}>
                {currentData.reasons.map((reason, i) => (
                  <li key={i} style={{ marginBottom: 8, color: C.text, fontSize: 14, lineHeight: 1.6 }}>{reason}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Formula */}
        <div className="fade-in" style={{ background: `linear-gradient(135deg, ${C.cardB} 0%, ${C.card} 100%)`, border: `2px solid ${C.gold}40`, borderRadius: 16, padding: 24, marginTop: 32, boxShadow: '0 4px 16px rgba(0,0,0,0.2)' }}>
          <h3 style={{ margin: '0 0 16px', color: C.gold, fontSize: 18 }}>🧮 Rumus Perhitungan Nilai</h3>
          <div style={{ background: C.bg, border: `1px solid ${C.cardB}`, borderRadius: 12, padding: 20, marginBottom: 16 }}>
            <div style={{ fontSize: 14, color: C.muted, marginBottom: 8 }}>Nilai per Soal:</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: C.goldL, fontFamily: 'monospace', textAlign: 'center', padding: '12px 0' }}>
              Nilai = Poin Maksimal - (KR × 1) - (KS × 2) - (KB × 3)
            </div>
          </div>
          <div style={{ background: C.bg, border: `1px solid ${C.cardB}`, borderRadius: 12, padding: 20 }}>
            <div style={{ fontSize: 14, color: C.muted, marginBottom: 8 }}>Nilai Akhir (Skala 100):</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: C.goldL, fontFamily: 'monospace', textAlign: 'center', padding: '12px 0' }}>
              Nilai Akhir = (Total Skor / 98) × 100
            </div>
            <div style={{ fontSize: 12, color: C.muted, textAlign: 'center', marginTop: 8 }}>
              Total poin maksimal selalu 98, distribusi otomatis berdasarkan jumlah soal (3-5 soal)
            </div>
          </div>
          <div style={{ marginTop: 16, padding: 16, background: `${C.ok}10`, border: `1px solid ${C.ok}40`, borderRadius: 8 }}>
            <div style={{ fontSize: 13, color: C.text, lineHeight: 1.8 }}>
              <strong style={{ color: C.gold }}>Kriteria Status Kelulusan (KKM):</strong><br/>
              • <strong style={{ color: C.gold }}>KKM Ujian Hafalan (Kelancaran) = 86</strong> (Lulus ≥ 86, Tidak Lulus &lt; 86)<br/>
              • <strong style={{ color: C.ok }}>KKM Rata-Rata Total & Tajwid = 75</strong> (Lulus ≥ 75, Tidak Lulus &lt; 75)
            </div>
          </div>
        </div>

        {/* Footer */}
        <div style={{ marginTop: 32, padding: 20, background: `${C.gold}08`, border: `1px solid ${C.gold}20`, borderRadius: 12, textAlign: 'center' }}>
          <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.7 }}>
            📚 Standar penilaian ini mengacu pada kaidah tajwid yang baku dan disesuaikan dengan kurikulum tahfidz<br/>
            <strong style={{ color: C.gold }}>PONPES IC AT TAUHID</strong><br/>
            Untuk pertanyaan lebih lanjut, hubungi koordinator tahfidz.
          </div>
        </div>
      </div>
    </div>
  );
}
