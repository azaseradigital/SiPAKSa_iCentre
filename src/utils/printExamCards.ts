import {
  ExamCardConfig,
  ExamStudentData,
  ExamCardTemplateType,
  getFullInstitutionFormalName,
  getOfficialInstitutionName,
  getInstitutionLogoUrl
} from '@/components/ExamCardItem';
import html2canvas from 'html2canvas';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import jsPDF from 'jspdf';

export type ExamCardPrintLayout = '4-per-a4' | '8-per-a4' | '9-per-a4' | 'single';

interface ThemePalette {
  primary: string;
  mid: string;
  light: string;
  cardBg: string;
  photoBg: string;
  badgeBg: string;
  titleColor: string;
}

const TEMPLATE_PALETTES: Record<ExamCardTemplateType, ThemePalette> = {
  'oceanic-wave': {
    primary: '#103258',
    mid: '#3b6ea5',
    light: '#7da8d6',
    cardBg: '#ffffff',
    photoBg: 'linear-gradient(180deg, #e0f2fe 0%, #bae6fd 60%, #86efac 100%)',
    badgeBg: '#dbeafe',
    titleColor: '#103258'
  },
  'emerald-gold': {
    primary: '#064e3b',
    mid: '#047857',
    light: '#d97706',
    cardBg: '#ffffff',
    photoBg: 'linear-gradient(180deg, #ecfdf5 0%, #a7f3d0 60%, #fde68a 100%)',
    badgeBg: '#d1fae5',
    titleColor: '#064e3b'
  },
  'navy-gold': {
    primary: '#0f2942',
    mid: '#1e40af',
    light: '#d97706',
    cardBg: '#ffffff',
    photoBg: 'linear-gradient(180deg, #eff6ff 0%, #bfdbfe 60%, #fed7aa 100%)',
    badgeBg: '#dbeafe',
    titleColor: '#0f2942'
  },
  'maroon-gold': {
    primary: '#6b1426',
    mid: '#9f1239',
    light: '#d97706',
    cardBg: '#ffffff',
    photoBg: 'linear-gradient(180deg, #fff1f2 0%, #fecdd3 60%, #fde68a 100%)',
    badgeBg: '#ffe4e6',
    titleColor: '#6b1426'
  },
  'classic-formal': {
    primary: '#1e293b',
    mid: '#475569',
    light: '#94a3b8',
    cardBg: '#ffffff',
    photoBg: 'linear-gradient(180deg, #f8fafc 0%, #e2e8f0 100%)',
    badgeBg: '#f1f5f9',
    titleColor: '#0f172a'
  }
};

/**
 * Returns CSS for Exam Cards exact designs across all templates
 */
export const getExamCardCss = (): string => `
  * {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
    color-adjust: exact !important;
  }

  body {
    margin: 0;
    padding: 0;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    background-color: #f1f5f9;
  }

  @page {
    size: A4 portrait;
    margin: 0;
  }

  /* Multi-page A4 print layout */
  .print-a4-page {
    width: 210mm;
    height: 297mm;
    page-break-after: always;
    page-break-inside: avoid;
    position: relative;
    box-sizing: border-box;
    overflow: hidden;
    background: #ffffff;
    margin: 0 auto;
  }

  /* 4 cards layout */
  .print-grid-4 {
    display: grid;
    grid-template-columns: 105mm 105mm;
    grid-template-rows: 148.5mm 148.5mm;
    width: 210mm;
    height: 297mm;
  }

  .print-card-slot-4 {
    width: 105mm;
    height: 148.5mm;
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    position: relative;
    z-index: 2;
  }

  .print-card-slot-4 .exam-card-wrapper-oceanic,
  .print-card-slot-4 .exam-card-wrapper-classic {
    transform: scale(0.67);
    transform-origin: center center;
    margin: 0 auto;
  }

  /* 8 cards layout (Full Page Efficiency) */
  .print-grid-8 {
    display: grid;
    grid-template-columns: 105mm 105mm;
    grid-template-rows: 74.25mm 74.25mm 74.25mm 74.25mm;
    width: 210mm;
    height: 297mm;
  }

  .print-card-slot-8 {
    width: 105mm;
    height: 74.25mm;
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    position: relative;
    z-index: 2;
  }

  .print-card-slot-8 .exam-card-wrapper-oceanic,
  .print-card-slot-8 .exam-card-wrapper-classic {
    transform: scale(0.66);
    transform-origin: center center;
    margin: 0 auto;
  }

  .cut-guide-v-8 {
    position: absolute;
    left: 105mm;
    top: 6mm;
    bottom: 6mm;
    width: 1px;
    border-left: 1px dashed #cbd5e1;
    z-index: 1;
  }

  .cut-guide-h-8-1 {
    position: absolute;
    top: 74.25mm;
    left: 6mm;
    right: 6mm;
    height: 1px;
    border-top: 1px dashed #cbd5e1;
    z-index: 1;
  }

  .cut-guide-h-8-2 {
    position: absolute;
    top: 148.5mm;
    left: 6mm;
    right: 6mm;
    height: 1px;
    border-top: 1px dashed #cbd5e1;
    z-index: 1;
  }

  .cut-guide-h-8-3 {
    position: absolute;
    top: 222.75mm;
    left: 6mm;
    right: 6mm;
    height: 1px;
    border-top: 1px dashed #cbd5e1;
    z-index: 1;
  }

  .cut-guide-v-4 {
    position: absolute;
    left: 105mm;
    top: 8mm;
    bottom: 8mm;
    width: 1px;
    border-left: 1px dashed #cbd5e1;
    z-index: 1;
  }

  .cut-guide-h-4 {
    position: absolute;
    top: 148.5mm;
    left: 8mm;
    right: 8mm;
    height: 1px;
    border-top: 1px dashed #cbd5e1;
    z-index: 1;
  }

  .print-single-page {
    width: 100vw;
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #ffffff;
  }

  @media print {
    body {
      background: #ffffff;
    }
  }

  /* ================= PORTRAIT EXAM CARD STYLING ================= */
  .exam-card-wrapper-portrait,
  .exam-card-wrapper-oceanic.exam-card-wrapper-portrait,
  .exam-card-wrapper-classic.exam-card-wrapper-portrait {
    width: 360px !important;
    height: 520px !important;
    min-width: 360px !important;
    max-width: 360px !important;
    min-height: 520px !important;
    max-height: 520px !important;
  }

  .print-card-slot-4 .exam-card-wrapper-portrait {
    transform: scale(0.92) !important;
    transform-origin: center center !important;
    margin: 0 auto !important;
  }

  .print-card-slot-8 .exam-card-wrapper-portrait {
    transform: scale(0.48) !important;
    transform-origin: center center !important;
    margin: 0 auto !important;
  }

  /* 8 portrait cards layout (4 columns x 2 rows) */
  .print-grid-8-portrait {
    display: grid;
    grid-template-columns: 52.5mm 52.5mm 52.5mm 52.5mm;
    grid-template-rows: 148.5mm 148.5mm;
    width: 210mm;
    height: 297mm;
  }

  .print-card-slot-8-portrait {
    width: 52.5mm;
    height: 148.5mm;
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    position: relative;
    z-index: 2;
  }

  /* 9 portrait cards layout (3 columns x 3 rows - 55mm x 86mm ID Card) */
  .print-grid-9-portrait {
    display: grid;
    grid-template-columns: 55mm 55mm 55mm;
    grid-template-rows: 86mm 86mm 86mm;
    column-gap: 7.5mm;
    row-gap: 6.5mm;
    padding: 13mm 15mm;
    width: 210mm;
    height: 297mm;
    box-sizing: border-box;
  }

  .print-card-slot-9-portrait {
    width: 55mm;
    height: 86mm;
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    position: relative;
    z-index: 2;
    overflow: hidden;
  }

  .print-card-slot-9-portrait .exam-card-wrapper-portrait {
    transform: scale(0.575) !important;
    transform-origin: center center !important;
    margin: 0 auto !important;
  }

  .cut-guide-v-9-portrait-1 {
    position: absolute;
    left: 73.75mm;
    top: 8mm;
    bottom: 8mm;
    width: 1px;
    border-left: 1px dashed #cbd5e1;
    z-index: 1;
  }

  .cut-guide-v-9-portrait-2 {
    position: absolute;
    left: 136.25mm;
    top: 8mm;
    bottom: 8mm;
    width: 1px;
    border-left: 1px dashed #cbd5e1;
    z-index: 1;
  }

  .cut-guide-h-9-portrait-1 {
    position: absolute;
    top: 102.25mm;
    left: 8mm;
    right: 8mm;
    height: 1px;
    border-top: 1px dashed #cbd5e1;
    z-index: 1;
  }

  .cut-guide-h-9-portrait-2 {
    position: absolute;
    top: 194.75mm;
    left: 8mm;
    right: 8mm;
    height: 1px;
    border-top: 1px dashed #cbd5e1;
    z-index: 1;
  }

  .print-card-slot-8-portrait .exam-card-wrapper-portrait {
    transform: scale(0.48) !important;
    transform-origin: center center !important;
    margin: 0 auto !important;
  }

  .cut-guide-v-8-portrait-1 {
    position: absolute;
    left: 52.5mm;
    top: 6mm;
    bottom: 6mm;
    width: 1px;
    border-left: 1px dashed #cbd5e1;
    z-index: 1;
  }

  .cut-guide-v-8-portrait-2 {
    position: absolute;
    left: 105mm;
    top: 6mm;
    bottom: 6mm;
    width: 1px;
    border-left: 1px dashed #cbd5e1;
    z-index: 1;
  }

  .cut-guide-v-8-portrait-3 {
    position: absolute;
    left: 157.5mm;
    top: 6mm;
    bottom: 6mm;
    width: 1px;
    border-left: 1px dashed #cbd5e1;
    z-index: 1;
  }

  .cut-guide-h-8-portrait {
    position: absolute;
    top: 148.5mm;
    left: 6mm;
    right: 6mm;
    height: 1px;
    border-top: 1px dashed #cbd5e1;
    z-index: 1;
  }

  /* ================= 1. WAVE CARD STYLING (OCEANIC, EMERALD, NAVY, MAROON) ================= */
  .exam-card-wrapper-oceanic {
    width: 560px !important;
    height: 350px !important;
    min-width: 560px !important;
    max-width: 560px !important;
    min-height: 350px !important;
    max-height: 350px !important;
    background: #ffffff;
    border: 1.5px solid #cbd5e1;
    border-radius: 16px;
    overflow: hidden;
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    box-shadow: 0 2px 6px rgba(0,0,0,0.06);
    page-break-inside: avoid;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    box-sizing: border-box;
    flex-shrink: 0;
  }

  .exam-card-top-wave-box {
    position: relative;
    width: 100%;
    height: 44px;
    overflow: hidden;
    flex-shrink: 0;
  }

  .exam-card-top-ribbon-text {
    position: absolute;
    left: 24px;
    top: 8px;
    color: #ffffff;
    font-weight: 800;
    font-size: 10px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    line-height: 1.4;
    z-index: 10;
  }

  .exam-card-header-oceanic {
    padding: 6px 24px 2px 24px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    z-index: 10;
  }

  .exam-card-logo-circle {
    width: 56px;
    height: 56px;
    border-radius: 50%;
    padding: 3px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    border: 1px solid #e0f2fe;
    box-shadow: 0 1px 3px rgba(0,0,0,0.08);
  }

  .exam-card-logo-circle img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .exam-card-header-texts {
    text-align: left;
    flex: 1;
    min-width: 0;
  }

  .exam-card-inst-full {
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    line-height: 1.3;
    white-space: nowrap;
    overflow: visible;
    display: block;
  }

  .exam-card-main-title {
    font-size: 20px;
    font-weight: 900;
    letter-spacing: -0.01em;
    text-transform: uppercase;
    line-height: 1.2;
    margin: 2px 0;
    overflow: visible;
    display: block;
  }

  .exam-card-sub-title {
    font-size: 11px;
    font-weight: 600;
    color: #334155;
    line-height: 1.3;
    white-space: nowrap;
    overflow: visible;
    display: block;
  }

  .exam-card-body-oceanic-no-qr {
    padding: 6px 32px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    flex: 1;
    z-index: 10;
    min-height: 0;
    text-align: left;
  }

  .exam-card-bottom-wave-box {
    position: relative;
    width: 100%;
    height: 52px;
    overflow: hidden;
    flex-shrink: 0;
    z-index: 0;
  }

  /* ================= 2. CLASSIC FORMAL STYLING ================= */
  .exam-card-wrapper-classic {
    width: 560px !important;
    height: 350px !important;
    min-width: 560px !important;
    max-width: 560px !important;
    min-height: 350px !important;
    max-height: 350px !important;
    background: #ffffff;
    border: 2px solid #1e293b;
    border-radius: 12px;
    padding: 16px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    box-shadow: 0 2px 6px rgba(0,0,0,0.06);
    page-break-inside: avoid;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    box-sizing: border-box;
    flex-shrink: 0;
  }
`;

/**
 * Generates the clean HTML string for a single Exam Card based on active template (NO QR CODE).
 */
export const renderExamCardHtml = (
  student: ExamStudentData,
  config: ExamCardConfig
): string => {
  const activeTemplate: ExamCardTemplateType = config.template || 'oceanic-wave';
  const palette = TEMPLATE_PALETTES[activeTemplate] || TEMPLATE_PALETTES['oceanic-wave'];
  const institutionFullName = getFullInstitutionFormalName(student.institution || student.tingkat);
  const institutionLogoUrl = getInstitutionLogoUrl(student.institution || student.tingkat);

  let subtitleText = '';
  if (config.examTitle) {
    subtitleText = config.examTitle;
    if (!subtitleText.toLowerCase().includes('tahun') && config.academicYear) {
      subtitleText += ` Tahun Ajaran ${config.academicYear}`;
    }
  } else {
    subtitleText = `Akhir Semester ${config.semester || 'Satu'} Tahun Ajaran ${config.academicYear || '2025/2026'}`;
  }

  const roomDisplay = student.room || config.roomNumber || '-';
  const examNumberDisplay = student.examNumber || '001';
  const numLen = examNumberDisplay.length;
  const examNumFontSize = numLen > 11 ? 13 : numLen > 8 ? 16 : numLen > 5 ? 18 : 22;

  const isPortrait = config.orientation === 'portrait';

  // 1. CLASSIC FORMAL (PORTRAIT)
  if (activeTemplate === 'classic-formal' && isPortrait) {
    return `
      <div class="exam-card-wrapper-classic exam-card-wrapper-portrait">
        <div>
          <div style="border-bottom: 2px solid #1e293b; padding-bottom: 6px; text-align: center; display: flex; flex-direction: column; align-items: center;">
            <div style="display: flex; align-items: center; justify-content: center; gap: 12px; margin-bottom: 4px;"><img src="/logo-ict.png" alt="Logo ICT" style="width: 25mm; height: 25mm; object-fit: contain;" /><img src="${institutionLogoUrl}" alt="Logo Lembaga" style="width: 25mm; height: 25mm; object-fit: contain;" /></div>
            <div style="font-size: 10px; font-weight: 700; color: #475569; line-height: 1.3;">PONPES ISLAMIC CENTRE AT-TAUHID</div>
            <div style="font-size: 12px; font-weight: 900; color: #0f172a; line-height: 1.4; padding: 1px 0;">${institutionFullName}</div>
            <div style="font-size: 15px; font-weight: 900; color: #0f172a; text-transform: uppercase; line-height: 1.3; margin: 2px 0;">KARTU PESERTA UJIAN</div>
            <div style="font-size: 9.5px; font-weight: 600; color: #475569; line-height: 1.3;">${config.examTitle || 'PENILAIAN AKHIR SEMESTER'} — TP ${config.academicYear || '2024/2025'}</div>
          </div>

          <div style="margin: 10px 0; display: flex; justify-content: center;">
            <div style="width: 140px; height: 58px;">
              <svg width="140" height="58" viewBox="0 0 140 58" fill="none" style="display: block;">
                <rect x="1" y="1" width="138" height="56" rx="7" fill="#ffffff" />
                <path d="M2,8 C2,4.5 4.5,2 8,2 L132,2 C135.5,2 138,4.5 138,8 L138,19 L2,19 Z" fill="#f1f5f9" />
                <line x1="1" y1="19" x2="139" y2="19" stroke="#0f172a" stroke-width="2" stroke-linecap="square" />
                <rect x="1" y="1" width="138" height="56" rx="7" fill="none" stroke="#0f172a" stroke-width="2" />
                <text x="70" y="11" text-anchor="middle" dominant-baseline="middle" font-family="Inter, -apple-system, sans-serif" font-size="10" font-weight="800" fill="#0f172a" letter-spacing="0.5">NO. UJIAN</text>
                <text x="70" y="38" text-anchor="middle" dominant-baseline="middle" font-family="'JetBrains Mono', monospace, Inter" font-size="${examNumFontSize}" font-weight="900" fill="#0f172a" letter-spacing="0.5">${examNumberDisplay}</text>
              </svg>
            </div>
          </div>

          <div style="padding: 0 8px;">
            <table style="width: 100%; border-collapse: collapse; table-layout: fixed;">
              <tbody>
                <tr>
                  <td style="width: 85px; font-weight: 700; font-size: 12px; color: #334155; vertical-align: middle; padding: 5px 0;">Nama</td>
                  <td style="width: 12px; font-weight: 700; color: #64748b; font-size: 12px; vertical-align: middle; padding: 5px 0;">:</td>
                  <td style="vertical-align: middle; padding: 5px 0;">
                    <div style="font-weight: 900; color: #0f172a; font-size: 12.5px; text-transform: uppercase; border-bottom: 1px dotted #64748b; padding-bottom: 3px;">
                      ${student.nama || '-'}
                    </div>
                  </td>
                </tr>
                <tr>
                  <td style="width: 85px; font-weight: 700; font-size: 12px; color: #334155; vertical-align: middle; padding: 5px 0;">Kelas</td>
                  <td style="width: 12px; font-weight: 700; color: #64748b; font-size: 12px; vertical-align: middle; padding: 5px 0;">:</td>
                  <td style="vertical-align: middle; padding: 5px 0;">
                    <div style="font-weight: 700; color: #0f172a; font-size: 12px; text-transform: uppercase; border-bottom: 1px dotted #64748b; padding-bottom: 3px;">
                      ${student.kelas || '-'}
                    </div>
                  </td>
                </tr>
                <tr>
                  <td style="width: 85px; font-weight: 700; font-size: 12px; color: #334155; vertical-align: middle; padding: 5px 0;">NIS/NISN</td>
                  <td style="width: 12px; font-weight: 700; color: #64748b; font-size: 12px; vertical-align: middle; padding: 5px 0;">:</td>
                  <td style="vertical-align: middle; padding: 5px 0;">
                    <div style="font-family: monospace; font-weight: 700; color: #0f172a; font-size: 12px; border-bottom: 1px dotted #64748b; padding-bottom: 3px;">
                      ${student.nis || student.nisn || '-'}
                    </div>
                  </td>
                </tr>
                <tr>
                  <td style="width: 85px; font-weight: 700; font-size: 12px; color: #334155; vertical-align: middle; padding: 5px 0;">Ruang Ujian</td>
                  <td style="width: 12px; font-weight: 700; color: #64748b; font-size: 12px; vertical-align: middle; padding: 5px 0;">:</td>
                  <td style="vertical-align: middle; padding: 5px 0;">
                    <div style="font-weight: 700; color: #0f172a; font-size: 12px; text-transform: uppercase; border-bottom: 1px dotted #64748b; padding-bottom: 3px;">
                      ${roomDisplay}
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div>
          ${student.qrUrl ? `
            <div style="display: flex; justify-content: center; margin-bottom: 8px;">
              <img src="${student.qrUrl}" alt="QR Code" style="width: 56px; height: 56px; object-fit: contain;" />
            </div>
          ` : ''}
          <div style="border-top: 1px solid #cbd5e1; padding-top: 6px; text-align: center; font-size: 8.5px; color: #64748b; font-weight: 500;">
            * Kartu ini wajib dibawa saat mengikuti ujian santri
          </div>
        </div>
      </div>
    `;
  }

  // 2. WAVE TEMPLATES (PORTRAIT)
  if (isPortrait) {
    return `
      <div class="exam-card-wrapper-oceanic exam-card-wrapper-portrait" style="background: ${palette.cardBg};">
        <div style="position: relative; width: 100%; height: 44px; overflow: hidden; flex-shrink: 0;">
          <svg style="position: absolute; inset: 0; width: 100%; height: 100%;" viewBox="0 0 360 44" fill="none" preserveAspectRatio="none">
            <path d="M220,0 C270,18 310,6 360,24 L360,0 Z" fill="${palette.light}"></path>
            <path d="M240,0 C280,22 320,8 360,18 L360,0 Z" fill="${palette.mid}"></path>
            <path d="M0,0 L280,0 C260,16 245,30 225,34 L0,34 Z" fill="${palette.primary}"></path>
            <path d="M260,0 C300,24 330,10 360,14 L360,0 Z" fill="${palette.primary}"></path>
          </svg>
          <div style="position: absolute; left: 18px; top: 6px; z-index: 10; line-height: 1.4;">
            <span style="color: #ffffff; font-weight: 800; font-size: 8.5px; letter-spacing: 0.05em; text-transform: uppercase; display: inline-block;">
              PONPES ISLAMIC CENTRE AT TAUHID
            </span>
          </div>
        </div>

        <div style="padding: 2px 16px 4px; display: flex; flex-direction: column; align-items: center; text-align: center; z-index: 10;">
          <div style="display: flex; align-items: center; justify-content: center; gap: 12px; margin-bottom: 4px;"><div style="width: 25mm; height: 25mm; min-width: 25mm; min-height: 25mm; max-width: 25mm; max-height: 25mm; border-radius: 9999px; padding: 3px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; border: 1px solid #e2e8f0; background: ${palette.badgeBg};">
            <img src="/logo-ict.png" alt="Logo ICT" style="width: 100%; height: 100%; object-fit: contain;" />
          </div>
          <div style="width: 25mm; height: 25mm; min-width: 25mm; min-height: 25mm; max-width: 25mm; max-height: 25mm; border-radius: 9999px; padding: 3px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; border: 1px solid #e2e8f0; background: ${palette.badgeBg};">
            <img src="${institutionLogoUrl}" alt="Logo Lembaga" style="width: 100%; height: 100%; object-fit: contain;" /></div>
          </div>
          <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; color: ${palette.titleColor}; line-height: 1.4; padding: 1px 0; width: 100%; white-space: nowrap; overflow: visible;">
            ${institutionFullName}
          </div>
          <div style="font-size: 17px; font-weight: 900; text-transform: uppercase; color: ${palette.titleColor}; line-height: 1.3; margin: 2px 0;">
            KARTU PESERTA UJIAN
          </div>
          <div style="font-size: 10px; font-weight: 600; color: #334155; line-height: 1.4; padding: 1px 0; width: 100%; white-space: nowrap; overflow: visible;">
            ${subtitleText}
          </div>
        </div>

        <div style="display: flex; justify-content: center; z-index: 10; margin: 6px 0 8px 0;">
          <div style="width: 140px; height: 58px; flex-shrink: 0;">
            <svg width="140" height="58" viewBox="0 0 140 58" fill="none" style="display: block;">
              <rect x="1" y="1" width="138" height="56" rx="7" fill="#ffffff" />
              <path d="M2,8 C2,4.5 4.5,2 8,2 L132,2 C135.5,2 138,4.5 138,8 L138,19 L2,19 Z" fill="#f8fafc" />
              <line x1="1" y1="19" x2="139" y2="19" stroke="${palette.primary}" stroke-width="2" stroke-linecap="square" />
              <rect x="1" y="1" width="138" height="56" rx="7" fill="none" stroke="${palette.primary}" stroke-width="2" />
              <text x="70" y="11" text-anchor="middle" dominant-baseline="middle" font-family="Inter, -apple-system, sans-serif" font-size="10" font-weight="800" fill="#1e293b" letter-spacing="0.5">NO. UJIAN</text>
              <text x="70" y="38" text-anchor="middle" dominant-baseline="middle" font-family="'JetBrains Mono', monospace, Inter" font-size="${examNumFontSize}" font-weight="900" fill="${palette.primary}" letter-spacing="0.5">${examNumberDisplay}</text>
            </svg>
          </div>
        </div>

        <div style="padding: 6px 20px; flex: 1; display: flex; flex-direction: column; justify-content: center; z-index: 10;">
          <table style="width: 100%; border-collapse: collapse; table-layout: fixed;">
            <tbody>
              <tr>
                <td style="width: 85px; font-weight: 700; font-size: 11.5px; color: #1e293b; vertical-align: middle; padding: 4px 0;">Nama</td>
                <td style="width: 12px; font-weight: 700; color: #475569; font-size: 11.5px; vertical-align: middle; padding: 4px 0;">:</td>
                <td style="vertical-align: middle; padding: 4px 0;">
                  <div style="font-weight: 800; color: #0f172a; font-size: 12px; text-transform: uppercase; border-bottom: 1px dotted #64748b; padding-bottom: 3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                    ${student.nama || ''}
                  </div>
                </td>
              </tr>
              <tr>
                <td style="width: 85px; font-weight: 700; font-size: 11.5px; color: #1e293b; vertical-align: middle; padding: 4px 0;">Kelas</td>
                <td style="width: 12px; font-weight: 700; color: #475569; font-size: 11.5px; vertical-align: middle; padding: 4px 0;">:</td>
                <td style="vertical-align: middle; padding: 4px 0;">
                  <div style="font-weight: 700; color: #0f172a; font-size: 11.5px; text-transform: uppercase; border-bottom: 1px dotted #64748b; padding-bottom: 3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                    ${student.kelas || ''}
                  </div>
                </td>
              </tr>
              <tr>
                <td style="width: 85px; font-weight: 700; font-size: 11.5px; color: #1e293b; vertical-align: middle; padding: 4px 0;">NIS/NISN</td>
                <td style="width: 12px; font-weight: 700; color: #475569; font-size: 11.5px; vertical-align: middle; padding: 4px 0;">:</td>
                <td style="vertical-align: middle; padding: 4px 0;">
                  <div style="font-family: monospace; font-weight: 700; color: #0f172a; font-size: 11.5px; border-bottom: 1px dotted #64748b; padding-bottom: 3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                    ${student.nis || student.nisn || student.nik || ''}
                  </div>
                </td>
              </tr>
              <tr>
                <td style="width: 85px; font-weight: 700; font-size: 11.5px; color: #1e293b; vertical-align: middle; padding: 4px 0;">Ruang Ujian</td>
                <td style="width: 12px; font-weight: 700; color: #475569; font-size: 11.5px; vertical-align: middle; padding: 4px 0;">:</td>
                <td style="vertical-align: middle; padding: 4px 0;">
                  <div style="font-weight: 700; color: #0f172a; font-size: 11.5px; text-transform: uppercase; border-bottom: 1px dotted #64748b; padding-bottom: 3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                    ${roomDisplay}
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div style="padding: 4px 20px 8px; display: flex; align-items: center; justify-content: space-between; gap: 12px; z-index: 10; border-top: 1px solid #e2e8f0;">
          <div style="text-align: left; flex: 1;">
            <span style="font-size: 8.5px; color: #64748b; font-weight: 600; display: block; line-height: 1.3;">
              * Wajib dibawa saat mengikuti ujian santri
            </span>
            <span style="font-size: 8px; font-weight: 700; color: #334155; display: block; margin-top: 2px;">
              PANITIA UJIAN RESMI
            </span>
          </div>
          ${student.qrUrl ? `
            <div style="width: 48px; height: 48px; padding: 2px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 6px; flex-shrink: 0;">
              <img src="${student.qrUrl}" alt="QR Code" style="width: 100%; height: 100%; object-fit: contain;" />
            </div>
          ` : ''}
        </div>

        <div style="position: relative; width: 100%; height: 10px; overflow: hidden; flex-shrink: 0;">
          <svg style="position: absolute; inset: 0; width: 100%; height: 100%;" viewBox="0 0 360 10" fill="none" preserveAspectRatio="none">
            <path d="M0,10 L360,10 L360,0 C300,8 240,2 180,6 C120,10 60,4 0,8 Z" fill="${palette.primary}"></path>
          </svg>
        </div>
      </div>
    `;
  }

  // 1. CLASSIC FORMAL (NO QR CODE) - LANDSCAPE
  if (activeTemplate === 'classic-formal') {
    return `
      <div class="exam-card-wrapper-classic">
        <div style="border-bottom: 2px solid #1e293b; padding-bottom: 6px; display: flex; align-items: center; justify-content: space-between; gap: 12px;">
          <div style="display: flex; align-items: center; gap: 10px; flex: 1; min-width: 0;">
            <div style="display: flex; align-items: center; gap: 8px; flex-shrink: 0;"><img src="/logo-ict.png" alt="Logo ICT" style="width: 44px; height: 44px; object-fit: contain;" /><img src="${institutionLogoUrl}" alt="Logo Lembaga" style="width: 44px; height: 44px; object-fit: contain;" /></div>
            <div style="text-align: left; flex: 1; min-width: 0;">
              <div style="font-size: 10px; font-weight: 700; color: #475569; line-height: 1.3;">PONPES ISLAMIC CENTRE AT-TAUHID</div>
              <div style="font-size: 12px; font-weight: 900; color: #0f172a; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${institutionFullName}</div>
              <div style="font-size: 14px; font-weight: 900; color: #0f172a; text-transform: uppercase; line-height: 1.2;">KARTU PESERTA UJIAN</div>
              <div style="font-size: 9.5px; font-weight: 600; color: #475569; line-height: 1.3;">${config.examTitle || 'PENILAIAN AKHIR SEMESTER'} — TP ${config.academicYear || '2024/2025'}</div>
            </div>
          </div>

          <!-- Pure Vector SVG No. Ujian Box Top Right (Uniform 2px Border) -->
          <div style="width: 128px; height: 56px; flex-shrink: 0;">
            <svg width="128" height="56" viewBox="0 0 128 56" fill="none" style="display: block;">
              <rect x="1" y="1" width="126" height="54" rx="7" fill="#ffffff" />
              <path d="M2,8 C2,4.5 4.5,2 8,2 L120,2 C123.5,2 126,4.5 126,8 L126,19 L2,19 Z" fill="#f1f5f9" />
              <line x1="1" y1="19" x2="127" y2="19" stroke="#0f172a" stroke-width="2" stroke-linecap="square" />
              <rect x="1" y="1" width="126" height="54" rx="7" fill="none" stroke="#0f172a" stroke-width="2" />
              <text x="64" y="11" text-anchor="middle" dominant-baseline="middle" font-family="Inter, -apple-system, sans-serif" font-size="10" font-weight="800" fill="#0f172a" letter-spacing="0.5">NO. UJIAN</text>
              <text x="64" y="38" text-anchor="middle" dominant-baseline="middle" font-family="monospace, Inter" font-size="${examNumFontSize}" font-weight="900" fill="#0f172a" letter-spacing="0.5">${examNumberDisplay}</text>
            </svg>
          </div>
        </div>

        <div style="padding: 6px 16px; margin: auto 0;">
          <table style="width: 100%; border-collapse: collapse; table-layout: fixed;">
            <tbody>
              <tr>
                <td style="width: 95px; font-weight: 700; font-size: 12.5px; color: #334155; vertical-align: middle; padding: 6px 0 4px 0; line-height: 16px;">Nama</td>
                <td style="width: 15px; font-weight: 700; color: #64748b; font-size: 12.5px; vertical-align: middle; padding: 6px 0 4px 0; line-height: 16px;">:</td>
                <td style="vertical-align: middle; padding: 6px 0 4px 0;">
                  <div style="font-weight: 900; color: #0f172a; font-size: 13px; text-transform: uppercase; border-bottom: 1px dotted #64748b; padding-bottom: 6px; line-height: 16px; white-space: nowrap; overflow: visible; text-overflow: ellipsis;">
                    ${student.nama || '-'}
                  </div>
                </td>
              </tr>
              <tr>
                <td style="width: 95px; font-weight: 700; font-size: 12.5px; color: #334155; vertical-align: middle; padding: 6px 0 4px 0; line-height: 16px;">Kelas</td>
                <td style="width: 15px; font-weight: 700; color: #64748b; font-size: 12.5px; vertical-align: middle; padding: 6px 0 4px 0; line-height: 16px;">:</td>
                <td style="vertical-align: middle; padding: 6px 0 4px 0;">
                  <div style="font-weight: 700; color: #0f172a; font-size: 12.5px; text-transform: uppercase; border-bottom: 1px dotted #64748b; padding-bottom: 6px; line-height: 16px; white-space: nowrap; overflow: visible; text-overflow: ellipsis;">
                    ${student.kelas || '-'}
                  </div>
                </td>
              </tr>
              <tr>
                <td style="width: 95px; font-weight: 700; font-size: 12.5px; color: #334155; vertical-align: middle; padding: 6px 0 4px 0; line-height: 16px;">NIS/NISN</td>
                <td style="width: 15px; font-weight: 700; color: #64748b; font-size: 12.5px; vertical-align: middle; padding: 6px 0 4px 0; line-height: 16px;">:</td>
                <td style="vertical-align: middle; padding: 6px 0 4px 0;">
                  <div style="font-family: monospace; font-weight: 700; color: #0f172a; font-size: 12.5px; border-bottom: 1px dotted #64748b; padding-bottom: 6px; line-height: 16px; white-space: nowrap; overflow: visible; text-overflow: ellipsis;">
                    ${student.nis || student.nisn || '-'}
                  </div>
                </td>
              </tr>
              <tr>
                <td style="width: 95px; font-weight: 700; font-size: 12.5px; color: #334155; vertical-align: middle; padding: 6px 0 4px 0; line-height: 16px;">Ruang Ujian</td>
                <td style="width: 15px; font-weight: 700; color: #64748b; font-size: 12.5px; vertical-align: middle; padding: 6px 0 4px 0; line-height: 16px;">:</td>
                <td style="vertical-align: middle; padding: 6px 0 4px 0;">
                  <div style="font-weight: 700; color: #0f172a; font-size: 12.5px; text-transform: uppercase; border-bottom: 1px dotted #64748b; padding-bottom: 6px; line-height: 16px; white-space: nowrap; overflow: visible; text-overflow: ellipsis;">
                    ${roomDisplay}
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div style="border-top: 1px solid #cbd5e1; padding-top: 3px; text-align: center; font-size: 8px; color: #64748b; line-height: 1.4;">
          * Kartu ini wajib dibawa saat mengikuti ujian santri
        </div>
      </div>
    `;
  }

  // 2. UNIFIED DESIGN FOR ALL WAVE TEMPLATES (Oceanic, Emerald, Navy, Maroon) - NO QR CODE
  return `
    <div class="exam-card-wrapper-oceanic" style="background: ${palette.cardBg};">
      <!-- 1. Top Wave Ribbon -->
      <div class="exam-card-top-wave-box">
        <svg style="position: absolute; inset: 0; width: 100%; height: 100%;" viewBox="0 0 560 44" fill="none" preserveAspectRatio="none">
          <path d="M360,0 C420,20 480,5 560,28 L560,0 Z" fill="${palette.light}"></path>
          <path d="M380,0 C430,24 500,8 560,20 L560,0 Z" fill="${palette.mid}"></path>
          <path d="M0,0 L420,0 C390,16 370,30 340,34 L0,34 Z" fill="${palette.primary}"></path>
          <path d="M410,0 C460,26 510,10 560,15 L560,0 Z" fill="${palette.primary}"></path>
        </svg>
        <div class="exam-card-top-ribbon-text">PONPES ISLAMIC CENTRE AT TAUHID BANGKA BELITUNG</div>
      </div>

      <!-- 2. Header Section (Logo + Middle Titles + BIG No. Ujian Box Right) -->
      <div class="exam-card-header-oceanic">
        <div class="exam-card-logo-circle" style="background: ${palette.badgeBg};">
          <img src="/logo-ict.png" alt="Logo ICT" />
        </div>
        <div class="exam-card-logo-circle" style="background: ${palette.badgeBg};">
          <img src="${institutionLogoUrl}" alt="Logo Lembaga" />
        </div>
        <div class="exam-card-header-texts">
          <div class="exam-card-inst-full" style="color: ${palette.titleColor};">${institutionFullName}</div>
          <div class="exam-card-main-title" style="color: ${palette.titleColor};">KARTU PESERTA UJIAN</div>
          <div class="exam-card-sub-title">${subtitleText}</div>
        </div>

        <!-- Big Prominent No. Ujian Box Top Right (Uniform 2px Border Everywhere) -->
        <div style="width: 128px; height: 56px; flex-shrink: 0;">
          <svg width="128" height="56" viewBox="0 0 128 56" fill="none" style="display: block;">
            <rect x="1" y="1" width="126" height="54" rx="7" fill="#ffffff" />
            <path d="M2,8 C2,4.5 4.5,2 8,2 L120,2 C123.5,2 126,4.5 126,8 L126,19 L2,19 Z" fill="#f8fafc" />
            <line x1="1" y1="19" x2="127" y2="19" stroke="${palette.primary}" stroke-width="2" stroke-linecap="square" />
            <rect x="1" y="1" width="126" height="54" rx="7" fill="none" stroke="${palette.primary}" stroke-width="2" />
            <text x="64" y="11" text-anchor="middle" dominant-baseline="middle" font-family="Inter, -apple-system, sans-serif" font-size="10" font-weight="800" fill="#1e293b" letter-spacing="0.5">NO. UJIAN</text>
            <text x="64" y="38" text-anchor="middle" dominant-baseline="middle" font-family="'JetBrains Mono', monospace, Inter" font-size="${examNumFontSize}" font-weight="900" fill="${palette.primary}" letter-spacing="0.5">${examNumberDisplay}</text>
          </svg>
        </div>
      </div>

      <!-- 3. Middle Body Form (4 Rows Full Width with 6px gap above dots) -->
      <div class="exam-card-body-oceanic-no-qr">
        <table style="width: 100%; border-collapse: collapse; table-layout: fixed;">
          <tbody>
            <!-- 1. Nama -->
            <tr>
              <td style="width: 96px; font-weight: 700; font-size: 12.5px; color: #1e293b; vertical-align: middle; padding: 6px 0 4px 0; line-height: 16px;">Nama</td>
              <td style="width: 15px; font-weight: 700; color: #475569; font-size: 12.5px; vertical-align: middle; padding: 6px 0 4px 0; line-height: 16px;">:</td>
              <td style="vertical-align: middle; padding: 6px 0 4px 0;">
                <div style="font-weight: 800; color: #0f172a; font-size: 13px; text-transform: uppercase; border-bottom: 1px dotted #64748b; padding-bottom: 6px; line-height: 16px; white-space: nowrap; overflow: visible; text-overflow: ellipsis;">
                  ${student.nama || ''}
                </div>
              </td>
            </tr>

            <!-- 2. Kelas -->
            <tr>
              <td style="width: 96px; font-weight: 700; font-size: 12.5px; color: #1e293b; vertical-align: middle; padding: 6px 0 4px 0; line-height: 16px;">Kelas</td>
              <td style="width: 15px; font-weight: 700; color: #475569; font-size: 12.5px; vertical-align: middle; padding: 6px 0 4px 0; line-height: 16px;">:</td>
              <td style="vertical-align: middle; padding: 6px 0 4px 0;">
                <div style="font-weight: 700; color: #0f172a; font-size: 12.5px; text-transform: uppercase; border-bottom: 1px dotted #64748b; padding-bottom: 6px; line-height: 16px; white-space: nowrap; overflow: visible; text-overflow: ellipsis;">
                  ${student.kelas || ''}
                </div>
              </td>
            </tr>

            <!-- 3. NIS/NISN -->
            <tr>
              <td style="width: 96px; font-weight: 700; font-size: 12.5px; color: #1e293b; vertical-align: middle; padding: 6px 0 4px 0; line-height: 16px;">NIS/NISN</td>
              <td style="width: 15px; font-weight: 700; color: #475569; font-size: 12.5px; vertical-align: middle; padding: 6px 0 4px 0; line-height: 16px;">:</td>
              <td style="vertical-align: middle; padding: 6px 0 4px 0;">
                <div style="font-family: monospace; font-weight: 700; color: #0f172a; font-size: 12.5px; border-bottom: 1px dotted #64748b; padding-bottom: 6px; line-height: 16px; white-space: nowrap; overflow: visible; text-overflow: ellipsis;">
                  ${student.nis || student.nisn || student.nik || ''}
                </div>
              </td>
            </tr>

            <!-- 4. Ruang Ujian -->
            <tr>
              <td style="width: 96px; font-weight: 700; font-size: 12.5px; color: #1e293b; vertical-align: middle; padding: 6px 0 4px 0; line-height: 16px;">Ruang Ujian</td>
              <td style="width: 15px; font-weight: 700; color: #475569; font-size: 12.5px; vertical-align: middle; padding: 6px 0 4px 0; line-height: 16px;">:</td>
              <td style="vertical-align: middle; padding: 6px 0 4px 0;">
                <div style="font-weight: 700; color: #0f172a; font-size: 12.5px; text-transform: uppercase; border-bottom: 1px dotted #64748b; padding-bottom: 6px; line-height: 16px; white-space: nowrap; overflow: visible; text-overflow: ellipsis;">
                  ${roomDisplay}
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 4. Bottom Waves -->
      <div class="exam-card-bottom-wave-box">
        <svg style="position: absolute; inset: 0; width: 100%; height: 100%;" viewBox="0 0 560 52" fill="none" preserveAspectRatio="none">
          <path d="M0,15 C120,35 220,8 380,38 C460,52 520,32 560,16 L560,52 L0,52 Z" fill="${palette.light}"></path>
          <path d="M0,23 C100,40 200,16 340,44 C440,60 500,28 560,26 L560,52 L0,52 Z" fill="${palette.mid}"></path>
          <path d="M0,31 C80,48 160,28 280,52 L560,52 L560,34 C500,46 420,46 360,42 C260,34 160,52 0,31 Z" fill="${palette.primary}"></path>
          <path d="M0,37 C120,55 200,39 320,52 L0,52 Z" fill="${palette.primary}"></path>
          <path d="M380,52 C430,42 490,36 560,26 L560,52 Z" fill="${palette.primary}"></path>
        </svg>
      </div>
    </div>
  `;
};

/**
 * Downloads a single Exam Card as High-Quality JPG image
 */
export const downloadSingleExamCardJpg = async (
  student: ExamStudentData,
  config: ExamCardConfig,
  size?: 'standard' | 'id-card'
): Promise<void> => {
  const wrapper = document.createElement('div');
  wrapper.style.position = 'fixed';
  wrapper.style.left = '-10000px';
  wrapper.style.top = '0';
  wrapper.style.zIndex = '-9999';
  // wrapper.style.opacity = '0';
  wrapper.style.pointerEvents = 'none';
  wrapper.style.width = config.orientation === 'portrait' ? '380px' : '580px';
  wrapper.style.background = '#ffffff';
  wrapper.innerHTML = `
    <style>${getExamCardCss()}</style>
    <div style="padding: 8px; display: inline-block;">
      ${renderExamCardHtml(student, config)}
    </div>
  `;
  document.body.appendChild(wrapper);

  try {
    await document.fonts.ready;
    const images = Array.from(wrapper.querySelectorAll('img'));
    await Promise.all(images.map(img => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve(true);
      return new Promise(resolve => {
        img.onload = () => resolve(true);
        img.onerror = () => resolve(false);
      });
    }));

    await new Promise(resolve => setTimeout(resolve, 350));

    const cardEl = (wrapper.querySelector('.exam-card-wrapper-oceanic') || wrapper.querySelector('.exam-card-wrapper-classic')) as HTMLElement;
    const canvas = await html2canvas(cardEl, {
      scale: 3,
      useCORS: true,
      allowTaint: true,
      scrollX: 0,
      scrollY: 0,
      windowWidth: 1440,
      windowHeight: 900,
      logging: false,
      backgroundColor: '#ffffff'
    });

    const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
    const studentName = (student.nama || 'Santri').replace(/[^a-zA-Z0-9]/g, '_');
    const examNum = student.examNumber || '001';

    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `Kartu_Ujian_${studentName}_${examNum}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    document.body.removeChild(wrapper);
  }
};

/**
 * Downloads bulk Exam Cards as a ZIP file containing JPG images
 */
export const downloadExamCardsZip = async (
  students: ExamStudentData[],
  config: ExamCardConfig,
  onProgress?: (current: number, total: number) => void,
  size?: 'standard' | 'id-card'
): Promise<void> => {
  const zip = new JSZip();
  const folder = zip.folder('Kartu_Peserta_Ujian') || zip;

  const wrapper = document.createElement('div');
  wrapper.style.position = 'fixed';
  wrapper.style.left = '-10000px';
  wrapper.style.top = '0';
  wrapper.style.zIndex = '-9999';
  // wrapper.style.opacity = '0';
  wrapper.style.pointerEvents = 'none';
  wrapper.style.width = config.orientation === 'portrait' ? '380px' : '580px';
  wrapper.style.background = '#ffffff';
  wrapper.innerHTML = `<style>${getExamCardCss()}</style><div id="exam-card-slot" style="padding: 8px; display: inline-block;"></div>`;
  document.body.appendChild(wrapper);

  const slot = wrapper.querySelector('#exam-card-slot') as HTMLElement;

  try {
    await document.fonts.ready;

    for (let i = 0; i < students.length; i++) {
      const student = students[i];
      slot.innerHTML = renderExamCardHtml(student, config);

      const images = Array.from(slot.querySelectorAll('img'));
      await Promise.all(images.map(img => {
        if (img.complete && img.naturalWidth > 0) return Promise.resolve(true);
        return new Promise(resolve => {
          img.onload = () => resolve(true);
          img.onerror = () => resolve(false);
        });
      }));

      const cardEl = (slot.querySelector('.exam-card-wrapper-oceanic') || slot.querySelector('.exam-card-wrapper-classic')) as HTMLElement;
      const canvas = await html2canvas(cardEl, {
        scale: 2.5,
        useCORS: true,
        allowTaint: true,
      scrollX: 0,
      scrollY: 0,
      windowWidth: 1440,
      windowHeight: 900,
        logging: false,
        backgroundColor: '#ffffff'
      });

      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92));
      if (blob) {
        const studentName = (student.nama || 'Santri').replace(/[^a-zA-Z0-9]/g, '_');
        const examNum = student.examNumber || String(i + 1).padStart(3, '0');
        folder.file(`${examNum}_${studentName}.jpg`, blob);
      }

      if (onProgress) {
        onProgress(i + 1, students.length);
      }
    }

    const content = await zip.generateAsync({ type: 'blob' });
    const cleanTitle = (config.examTitle || 'Ujian').replace(/[^a-zA-Z0-9]/g, '_');
    saveAs(content, `Kartu_Ujian_${cleanTitle}_${new Date().getTime()}.zip`);
  } finally {
    document.body.removeChild(wrapper);
  }
};

/**
 * Generates a jsPDF object for a list of exam students
 */
export const generateExamCardsPdfDoc = async (
  students: ExamStudentData[],
  config: ExamCardConfig,
  layout: ExamCardPrintLayout = config.orientation === 'portrait' ? '9-per-a4' : '8-per-a4'
): Promise<jsPDF> => {

  const isPortraitCard = config.orientation === 'portrait';
  const effectiveLayout = (isPortraitCard && layout === '8-per-a4') ? '9-per-a4' : layout;
  const is9PerA4 = effectiveLayout === '9-per-a4';
  const is8PerA4 = !is9PerA4 && effectiveLayout === '8-per-a4';
  const cardsPerPage = effectiveLayout === 'single' ? 1 : is9PerA4 ? 9 : is8PerA4 ? 8 : 4;

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const wrapper = document.createElement('div');
  wrapper.style.position = 'fixed';
  wrapper.style.left = '-10000px';
  wrapper.style.top = '0';
  wrapper.style.zIndex = '-9999';
  // wrapper.style.opacity = '0';
  wrapper.style.pointerEvents = 'none';
  wrapper.style.width = config.orientation === 'portrait' ? '380px' : '580px';
  wrapper.style.background = '#ffffff';
  wrapper.innerHTML = `<style>${getExamCardCss()}</style><div id="pdf-single-slot" style="padding: 8px; display: inline-block;"></div>`;
  document.body.appendChild(wrapper);

  const slot = wrapper.querySelector('#pdf-single-slot') as HTMLElement;



  // Geometry:
  const cardWidthMm = isPortraitCard
    ? (is9PerA4 ? 55 : is8PerA4 ? 46 : 94)
    : 98;
  const cardHeightMm = isPortraitCard
    ? (is9PerA4 ? 86 : is8PerA4 ? 66.5 : 135.8)
    : 61.25;

  // Landscape Positions
  const landscapePositions8 = [
    { x: 5, y: 11 },
    { x: 107, y: 11 },
    { x: 5, y: 80 },
    { x: 107, y: 80 },
    { x: 5, y: 149 },
    { x: 107, y: 149 },
    { x: 5, y: 218 },
    { x: 107, y: 218 }
  ];

  const landscapePositions4 = [
    { x: 5, y: 43.6 },
    { x: 107, y: 43.6 },
    { x: 5, y: 192.1 },
    { x: 107, y: 192.1 }
  ];

  // Portrait Positions
  const portraitPositions4 = [
    { x: 8, y: 7 },
    { x: 108, y: 7 },
    { x: 8, y: 154 },
    { x: 108, y: 154 }
  ];

  const portraitPositions8 = [
    { x: 5, y: 6 },
    { x: 56, y: 6 },
    { x: 107, y: 6 },
    { x: 158, y: 6 },
    { x: 5, y: 152 },
    { x: 56, y: 152 },
    { x: 107, y: 152 },
    { x: 158, y: 152 }
  ];

  const portraitPositions9 = [
    { x: 15, y: 13 },
    { x: 77.5, y: 13 },
    { x: 140, y: 13 },
    { x: 15, y: 105.5 },
    { x: 77.5, y: 105.5 },
    { x: 140, y: 105.5 },
    { x: 15, y: 198 },
    { x: 77.5, y: 198 },
    { x: 140, y: 198 }
  ];

  const positions = isPortraitCard
    ? (is9PerA4 ? portraitPositions9 : is8PerA4 ? portraitPositions8 : portraitPositions4)
    : (is8PerA4 ? landscapePositions8 : landscapePositions4);

  try {
    await document.fonts.ready;

    const totalPages = Math.ceil(students.length / cardsPerPage);

    for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
      if (pageIdx > 0) {
        pdf.addPage('a4', 'portrait');
      }

      // Draw subtle cut guides
      pdf.setDrawColor(220, 226, 235);
      pdf.setLineDashPattern([2, 3], 0);

      if (is9PerA4) {
        // Vertical dashed cut guides (between 3 columns)
        pdf.line(73.75, 8, 73.75, 289);
        pdf.line(136.25, 8, 136.25, 289);
        // Horizontal dashed cut guides (between 3 rows)
        pdf.line(8, 102.25, 202, 102.25);
        pdf.line(8, 194.75, 202, 194.75);
      } else {
        // Vertical center guide
      pdf.line(105, 8, 105, 289);

      if (is8PerA4) {
        pdf.line(6, 74.25, 204, 74.25);
        pdf.line(6, 148.5, 204, 148.5);
        pdf.line(6, 222.75, 204, 222.75);
      } else {
        pdf.line(8, 148.5, 202, 148.5);
      }
      }

      const pageStudents = students.slice(pageIdx * cardsPerPage, (pageIdx + 1) * cardsPerPage);

      for (let cardIdx = 0; cardIdx < pageStudents.length; cardIdx++) {
        const student = pageStudents[cardIdx];
        slot.innerHTML = renderExamCardHtml(student, config);

        const images = Array.from(slot.querySelectorAll('img'));
        await Promise.all(images.map(img => {
          if (img.complete && img.naturalWidth > 0) return Promise.resolve(true);
          return new Promise(resolve => {
            img.onload = () => resolve(true);
            img.onerror = () => resolve(false);
          });
        }));

        const cardEl = (slot.querySelector('.exam-card-wrapper-oceanic') || slot.querySelector('.exam-card-wrapper-classic')) as HTMLElement;
        const canvas = await html2canvas(cardEl, {
          scale: 3,
          useCORS: true,
          allowTaint: true,
      scrollX: 0,
      scrollY: 0,
      windowWidth: 1440,
      windowHeight: 900,
          logging: false,
          backgroundColor: '#ffffff'
        });

        const imgData = canvas.toDataURL('image/jpeg', 0.95);
        const pos = positions[cardIdx];

        pdf.addImage(imgData, 'JPEG', pos.x, pos.y, cardWidthMm, cardHeightMm, undefined, 'FAST');
      }
    }

    return pdf;
  } finally {
    document.body.removeChild(wrapper);
  }
};

/**
 * Downloads bulk Exam Cards as a Multi-page PDF file with 8 cards (Full Sheet) or 4 cards per A4 page
 */
export const downloadExamCardsPdf = async (
  students: ExamStudentData[],
  config: ExamCardConfig,
  layout: ExamCardPrintLayout = config.orientation === 'portrait' ? '9-per-a4' : '8-per-a4',
  size?: 'standard' | 'id-card',
  customFilename?: string
): Promise<void> => {

  const isPortraitCard = config.orientation === 'portrait';
  const effectiveLayout = (isPortraitCard && layout === '8-per-a4') ? '9-per-a4' : layout;
  const is9PerA4 = effectiveLayout === '9-per-a4';
  const is8PerA4 = !is9PerA4 && effectiveLayout === '8-per-a4';
  const pdf = await generateExamCardsPdfDoc(students, config, effectiveLayout);
  const cleanTitle = (config.examTitle || 'Ujian').replace(/[^a-zA-Z0-9]/g, '_');
  const layoutLabel = is9PerA4 ? '9_per_A4' : is8PerA4 ? '8_per_A4' : '4_per_A4';
  const filename = customFilename || `Kartu_Peserta_Ujian_${cleanTitle}_${layoutLabel}_${new Date().getTime()}.pdf`;
  pdf.save(filename);
};

/**
 * Downloads exam cards grouped by Class as individual PDFs packed in a ZIP archive
 */
export const downloadExamCardsPdfByClassZip = async (
  students: ExamStudentData[],
  config: ExamCardConfig,
  layout: ExamCardPrintLayout = config.orientation === 'portrait' ? '9-per-a4' : '8-per-a4',
  onProgress?: (current: number, total: number, currentClass: string) => void
): Promise<void> => {
  const classGroups = new Map<string, ExamStudentData[]>();
  students.forEach(s => {
    const c = s.kelas || 'Tanpa_Kelas';
    if (!classGroups.has(c)) {
      classGroups.set(c, []);
    }
    classGroups.get(c)!.push(s);
  });

  const zip = new JSZip();
  const classes = Array.from(classGroups.keys()).sort();
  const cleanTitle = (config.examTitle || 'Ujian').replace(/[^a-zA-Z0-9]/g, '_');

  for (let i = 0; i < classes.length; i++) {
    const className = classes[i];
    const classStudents = classGroups.get(className)!;
    if (onProgress) {
      onProgress(i + 1, classes.length, className);
    }
    const pdfDoc = await generateExamCardsPdfDoc(classStudents, config, layout);
    const pdfBlob = pdfDoc.output('blob');
    const safeClassName = className.replace(/[^a-zA-Z0-9_-]/g, '_');
    zip.file(`Kartu_Ujian_Kelas_${safeClassName}.pdf`, pdfBlob);
  }

  const content = await zip.generateAsync({ type: 'blob' });
  saveAs(content, `Kartu_Ujian_Per_Kelas_${cleanTitle}_${new Date().getTime()}.zip`);
};

/**
 * Direct Print Exam Cards via browser popup
 */
export const printExamCardsHtml = async (
  students: ExamStudentData[],
  config: ExamCardConfig,
  layout: ExamCardPrintLayout = config.orientation === 'portrait' ? '9-per-a4' : '8-per-a4',
  size?: 'standard' | 'id-card'
): Promise<void> => {
  const isPortrait = config.orientation === 'portrait';
  const effectiveLayout = (isPortrait && layout === '8-per-a4') ? '9-per-a4' : layout;
  const is9 = effectiveLayout === '9-per-a4';
  const is8 = !is9 && effectiveLayout === '8-per-a4';
  const cardsPerPage = effectiveLayout === 'single' ? 1 : is9 ? 9 : is8 ? 8 : 4;
  const totalPages = Math.ceil(students.length / cardsPerPage);

  let pagesHtml = '';

  if (layout === 'single') {
    pagesHtml = `
      <div class="print-single-page">
        ${renderExamCardHtml(students[0], config)}
      </div>
    `;
  } else {
    for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
      const pageStudents = students.slice(pageIdx * cardsPerPage, (pageIdx + 1) * cardsPerPage);
      const isPortrait = config.orientation === 'portrait';
      const slotClass = isPortrait
        ? (is9 ? 'print-card-slot-9-portrait' : is8 ? 'print-card-slot-8-portrait' : 'print-card-slot-4')
        : (is8 ? 'print-card-slot-8' : 'print-card-slot-4');
      const slotsHtml = pageStudents.map(s => `
        <div class="${slotClass}">
          ${renderExamCardHtml(s, config)}
        </div>
      `).join('');

      pagesHtml += `
        <div class="print-a4-page">
          ${isPortrait ? (
            is9 ? `
              <div class="cut-guide-v-9-portrait-1"></div>
              <div class="cut-guide-v-9-portrait-2"></div>
              <div class="cut-guide-h-9-portrait-1"></div>
              <div class="cut-guide-h-9-portrait-2"></div>
              <div class="print-grid-9-portrait">${slotsHtml}</div>
            ` :
            is8 ? `
              <div class="cut-guide-v-8-portrait-1"></div>
              <div class="cut-guide-v-8-portrait-2"></div>
              <div class="cut-guide-v-8-portrait-3"></div>
              <div class="cut-guide-h-8-portrait"></div>
              <div class="print-grid-8-portrait">${slotsHtml}</div>
            ` : `
              <div class="cut-guide-v-4"></div>
              <div class="cut-guide-h-4"></div>
              <div class="print-grid-4">${slotsHtml}</div>
            `
          ) : (
            is8 ? `
              <div class="cut-guide-v-8"></div>
              <div class="cut-guide-h-8-1"></div>
              <div class="cut-guide-h-8-2"></div>
              <div class="cut-guide-h-8-3"></div>
              <div class="print-grid-8">${slotsHtml}</div>
            ` : `
              <div class="cut-guide-v-4"></div>
              <div class="cut-guide-h-4"></div>
              <div class="print-grid-4">${slotsHtml}</div>
            `
          )}
        </div>
      `;
    }
  }

  const htmlContent = `
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8">
      <title>Cetak Kartu Peserta Ujian - ${config.examTitle || 'Ujian'}</title>
      <link rel="preconnect" href="https://fonts.googleapis.com">
      <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@700;800&display=swap" rel="stylesheet">
      <style>
        ${getExamCardCss()}
      </style>
    </head>
    <body>
      ${pagesHtml}
      <script>
        window.onload = () => {
          setTimeout(() => {
            window.print();
          }, 450);
        };
      </script>
    </body>
    </html>
  `;

  const printWindow = window.open('', '_blank');
  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  }
};
