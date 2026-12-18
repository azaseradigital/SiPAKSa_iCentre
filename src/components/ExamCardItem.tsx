import React from 'react';

export type ExamCardTemplateType = 
  | 'oceanic-wave'    // 🌊 Oceanic Blue Wave (Desain Biru Gelombang)
  | 'emerald-gold'    // 🌿 Emerald Gold (Desain Hijau Emas Resmi)
  | 'navy-gold'       // ⚓ Navy Gold (Desain Biru Dongker & Emas)
  | 'maroon-gold'     // 🍷 Maroon Gold (Desain Merah Marun & Emas)
  | 'classic-formal'; // 📄 Klasik Formal (Format Bersih & Standar)

export interface ExamCardConfig {
  examTitle: string;
  subTitle?: string;
  academicYear: string;
  semester: string;
  issueDate?: string;
  signatoryTitle?: string;
  signatoryName?: string;
  signatoryNip?: string;
  customPrefix?: string;
  numberFormat?: 'xxx' | 'nis' | 'custom';
  themeColor?: string;
  accentColor?: string;
  roomNumber?: string;
  sessionNumber?: string;
  cardSize?: 'standard' | 'id-card';
  template?: ExamCardTemplateType;
  orientation?: 'landscape' | 'portrait';
}

export interface ExamStudentData {
  id?: string;
  nama: string;
  nis?: string;
  nisn?: string;
  nik?: string;
  kelas: string;
  tingkat: string;
  institution?: string;
  examNumber?: string;
  room?: string;
  session?: string;
  qrUrl?: string;
}

interface ExamCardItemProps {
  student: ExamStudentData;
  config: ExamCardConfig;
  className?: string;
  template?: ExamCardTemplateType;
  orientation?: 'landscape' | 'portrait';
}

export const getFullInstitutionFormalName = (tingkat: string = ''): string => {
  const t = (tingkat || '').toUpperCase().trim();
  if (t === 'MTA' || t.includes('MANZHUMAH')) return "MANZHUMAH TAKHOSHUSH AL QUR'AN AT TAUHID";
  if (t === 'SDITA' || t === 'SD' || t.includes('SD')) return "SD ISLAM TAHFIZH AL-QUR'AN AT-TAUHID";
  if (t === 'SMPITA' || t === 'SMP' || t.includes('SMP')) return "SMP ISLAM TAHFIZH AL-QUR'AN AT-TAUHID";
  if (t === 'SMAITA' || t === 'SMA' || t.includes('SMA')) return "SMA ISLAM TAHFIZH AL-QUR'AN AT-TAUHID";
  return "ISLAMIC CENTRE AT-TAUHID";
};

export const getOfficialInstitutionName = (tingkat: string = ''): string => {
  const t = (tingkat || '').toUpperCase().trim();
  if (t === 'MTA' || t.includes('MANZHUMAH')) return 'MTA AT-TAUHID';
  if (t === 'SDITA' || t === 'SD' || t.includes('SD')) return 'SDITA AT-TAUHID';
  if (t === 'SMPITA' || t === 'SMP' || t.includes('SMP')) return 'SMPITA AT-TAUHID';
  if (t === 'SMAITA' || t === 'SMA' || t.includes('SMA')) return 'SMAITA AT-TAUHID';
  return 'AT-TAUHID';
};

export const getInstitutionLogoUrl = (tingkat: string = ''): string => {
  const t = (tingkat || '').toUpperCase().trim();
  if (t === 'MTA' || t.includes('MANZHUMAH')) return '/logo/logo-mta.png';
  if (t === 'SDITA' || t === 'SD' || t.includes('SD')) return '/logo/logo-sdita.png';
  if (t === 'SMPITA' || t === 'SMP' || t.includes('SMP')) return '/logo/logo-smpita.png';
  if (t === 'SMAITA' || t === 'SMA' || t.includes('SMA')) return '/logo/logo-smaita.png';
  return '/logo/logo-smpita.png';
};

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

export const ExamCardItem: React.FC<ExamCardItemProps> = ({
  student,
  config,
  className = '',
  template,
  orientation
}) => {
  const isPortrait = (orientation || config?.orientation) === 'portrait';
  const activeTemplate: ExamCardTemplateType = template || config.template || 'oceanic-wave';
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

  // 1. CLASSIC FORMAL SPECIAL LAYOUT
  if (activeTemplate === 'classic-formal') {
    if (isPortrait) {
      return (
        <div
          className={`exam-card-wrapper-classic exam-card-wrapper-portrait bg-white text-slate-900 rounded-xl shadow-md border-2 border-slate-800 p-4 flex flex-col justify-between ${className}`}
          style={{
            width: '360px',
            height: '520px',
            maxWidth: '100%',
            aspectRatio: '360 / 520',
            boxSizing: 'border-box',
            fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
            position: 'relative'
          }}
        >
          <div>
            <div className="border-b-2 border-slate-900 pb-2 text-center flex flex-col items-center">
              <div className="flex items-center justify-center gap-3 mb-1"><img src="/logo-ict.png" alt="Logo ICT" style={{ width: '25mm', height: '25mm', objectFit: 'contain' }} /><img src={institutionLogoUrl} alt="Logo Lembaga" style={{ width: '25mm', height: '25mm', objectFit: 'contain' }} /></div>

              <div className="text-[10px] font-bold text-slate-700 uppercase" style={{ lineHeight: '1.4' }}>PONPES ISLAMIC CENTRE AT-TAUHID</div>
              <div className="text-[12px] font-black text-slate-900 uppercase" style={{ lineHeight: '1.3' }}>{institutionFullName}</div>
              <div className="text-[15px] font-black text-slate-950 uppercase tracking-wide my-0.5" style={{ lineHeight: '1.2' }}>KARTU PESERTA UJIAN</div>
              <div className="text-[8.5px] font-semibold text-slate-600" style={{ lineHeight: '1.4' }}>{config.examTitle || 'PENILAIAN AKHIR SEMESTER'} — TP {config.academicYear || '2024/2025'}</div>
            </div>

            <div className="my-3 flex justify-center">
              <div style={{ width: '140px', height: '58px' }}>
                <svg width="140" height="58" viewBox="0 0 140 58" fill="none" style={{ display: 'block' }}>
                  <rect x="1" y="1" width="138" height="56" rx="7" fill="#ffffff" />
                  <path d="M2,8 C2,4.5 4.5,2 8,2 L132,2 C135.5,2 138,4.5 138,8 L138,19 L2,19 Z" fill="#f1f5f9" />
                  <line x1="1" y1="19" x2="139" y2="19" stroke="#0f172a" strokeWidth="2" strokeLinecap="square" />
                  <rect x="1" y="1" width="138" height="56" rx="7" fill="none" stroke="#0f172a" strokeWidth="2" />
                  <text x="70" y="11" textAnchor="middle" dominantBaseline="middle" fontFamily="'Inter', -apple-system, sans-serif" fontSize="10" fontWeight="800" fill="#0f172a" letterSpacing="0.5">NO. UJIAN</text>
                  <text x="70" y="38" textAnchor="middle" dominantBaseline="middle" fontFamily="'JetBrains Mono', monospace, Inter" fontSize={examNumFontSize} fontWeight="900" fill="#0f172a" letterSpacing="0.5">{examNumberDisplay}</text>
                </svg>
              </div>
            </div>

            <div className="px-2">
              <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
                <tbody>
                  <tr>
                    <td style={{ width: '85px', fontWeight: 700, fontSize: '12px', color: '#334155', verticalAlign: 'middle', padding: '5px 0' }}>Nama</td>
                    <td style={{ width: '12px', fontWeight: 700, color: '#64748b', fontSize: '12px', verticalAlign: 'middle', padding: '5px 0' }}>:</td>
                    <td style={{ verticalAlign: 'middle', padding: '5px 0' }}>
                      <div style={{ fontWeight: 900, color: '#0f172a', fontSize: '12.5px', textTransform: 'uppercase', borderBottom: '1px dotted #64748b', paddingBottom: '3px' }}>
                        {student.nama || '-'}
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td style={{ width: '85px', fontWeight: 700, fontSize: '12px', color: '#334155', verticalAlign: 'middle', padding: '5px 0' }}>Kelas</td>
                    <td style={{ width: '12px', fontWeight: 700, color: '#64748b', fontSize: '12px', verticalAlign: 'middle', padding: '5px 0' }}>:</td>
                    <td style={{ verticalAlign: 'middle', padding: '5px 0' }}>
                      <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '12px', textTransform: 'uppercase', borderBottom: '1px dotted #64748b', paddingBottom: '3px' }}>
                        {student.kelas || '-'}
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td style={{ width: '85px', fontWeight: 700, fontSize: '12px', color: '#334155', verticalAlign: 'middle', padding: '5px 0' }}>NIS/NISN</td>
                    <td style={{ width: '12px', fontWeight: 700, color: '#64748b', fontSize: '12px', verticalAlign: 'middle', padding: '5px 0' }}>:</td>
                    <td style={{ verticalAlign: 'middle', padding: '5px 0' }}>
                      <div style={{ fontFamily: 'monospace', fontWeight: 700, color: '#0f172a', fontSize: '12px', borderBottom: '1px dotted #64748b', paddingBottom: '3px' }}>
                        {student.nis || student.nisn || '-'}
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td style={{ width: '85px', fontWeight: 700, fontSize: '12px', color: '#334155', verticalAlign: 'middle', padding: '5px 0' }}>Ruang Ujian</td>
                    <td style={{ width: '12px', fontWeight: 700, color: '#64748b', fontSize: '12px', verticalAlign: 'middle', padding: '5px 0' }}>:</td>
                    <td style={{ verticalAlign: 'middle', padding: '5px 0' }}>
                      <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '12px', textTransform: 'uppercase', borderBottom: '1px dotted #64748b', paddingBottom: '3px' }}>
                        {roomDisplay}
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div>
            {student.qrUrl && (
              <div className="flex justify-center mb-2">
                <img src={student.qrUrl} alt="QR Code" className="w-14 h-14 object-contain" />
              </div>
            )}
            <div className="border-t border-slate-300 pt-1.5 text-center text-[8.5px] text-slate-500 font-medium" style={{ lineHeight: '1.4' }}>
              * Kartu ini wajib dibawa saat mengikuti ujian santri
            </div>
          </div>
        </div>
      );
    }
    return (
      <div
        className={`exam-card-wrapper-classic bg-white text-slate-900 rounded-xl shadow-md border-2 border-slate-800 p-4 flex flex-col justify-between ${className}`}
        style={{
          width: '560px',
          height: '350px',
          maxWidth: '100%',
          aspectRatio: '560 / 350',
          boxSizing: 'border-box',
          fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
          position: 'relative'
        }}
      >
        <div className="border-b-2 border-slate-900 pb-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-shrink-0">
              <img src="/logo-ict.png" alt="Logo ICT" className="w-11 h-11 object-contain flex-shrink-0" />
              <img src={institutionLogoUrl} alt="Logo Lembaga" className="w-11 h-11 object-contain flex-shrink-0" />
            </div>
            <div className="text-left flex-1 min-w-0">
              <div className="text-[10px] font-bold text-slate-700 uppercase" style={{ lineHeight: '1.4' }}>PONPES ISLAMIC CENTRE AT-TAUHID</div>
              <div className="text-[12px] font-black text-slate-900 uppercase truncate" style={{ lineHeight: '1.4' }}>{institutionFullName}</div>
              <div className="text-[14px] font-black text-slate-950 uppercase tracking-wide" style={{ lineHeight: '1.2' }}>KARTU PESERTA UJIAN</div>
              <div className="text-[8.5px] font-semibold text-slate-600 truncate" style={{ lineHeight: '1.4' }}>{config.examTitle || 'PENILAIAN AKHIR SEMESTER'} — TP {config.academicYear || '2024/2025'}</div>
            </div>
          </div>

          {/* SVG Pure Vector No. Ujian Box Top Right (Crisp Uniform 2px Border) */}
          <div style={{ width: '128px', height: '56px', flexShrink: 0 }}>
            <svg width="128" height="56" viewBox="0 0 128 56" fill="none" style={{ display: 'block' }}>
              <rect x="1" y="1" width="126" height="54" rx="7" fill="#ffffff" />
              <path d="M2,8 C2,4.5 4.5,2 8,2 L120,2 C123.5,2 126,4.5 126,8 L126,19 L2,19 Z" fill="#f1f5f9" />
              <line x1="1" y1="19" x2="127" y2="19" stroke="#0f172a" strokeWidth="2" strokeLinecap="square" />
              <rect x="1" y="1" width="126" height="54" rx="7" fill="none" stroke="#0f172a" strokeWidth="2" />
              <text x="64" y="11" textAnchor="middle" dominantBaseline="middle" fontFamily="'Inter', -apple-system, sans-serif" fontSize="10" fontWeight="800" fill="#0f172a" letterSpacing="0.5">NO. UJIAN</text>
              <text x="64" y="38" textAnchor="middle" dominantBaseline="middle" fontFamily="'JetBrains Mono', monospace, Inter" fontSize={examNumFontSize} fontWeight="900" fill="#0f172a" letterSpacing="0.5">{examNumberDisplay}</text>
            </svg>
          </div>
        </div>

        {/* 4 Biodata Rows Full Width (100% Anti-Clipping) */}
        <div className="px-4 my-auto">
          <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
            <tbody>
              <tr>
                <td style={{ width: '95px', fontWeight: 700, fontSize: '12.5px', color: '#334155', verticalAlign: 'middle', padding: '6px 0 4px 0', lineHeight: '16px' }}>Nama</td>
                <td style={{ width: '15px', fontWeight: 700, color: '#64748b', fontSize: '12.5px', verticalAlign: 'middle', padding: '6px 0 4px 0', lineHeight: '16px' }}>:</td>
                <td style={{ verticalAlign: 'middle', padding: '6px 0 4px 0' }}>
                  <div style={{ fontWeight: 900, color: '#0f172a', fontSize: '13px', textTransform: 'uppercase', borderBottom: '1px dotted #64748b', paddingBottom: '6px', lineHeight: '16px', whiteSpace: 'nowrap', overflow: 'visible', textOverflow: 'ellipsis' }}>
                    {student.nama || '-'}
                  </div>
                </td>
              </tr>
              <tr>
                <td style={{ width: '95px', fontWeight: 700, fontSize: '12.5px', color: '#334155', verticalAlign: 'middle', padding: '6px 0 4px 0', lineHeight: '16px' }}>Kelas</td>
                <td style={{ width: '15px', fontWeight: 700, color: '#64748b', fontSize: '12.5px', verticalAlign: 'middle', padding: '6px 0 4px 0', lineHeight: '16px' }}>:</td>
                <td style={{ verticalAlign: 'middle', padding: '6px 0 4px 0' }}>
                  <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '12.5px', textTransform: 'uppercase', borderBottom: '1px dotted #64748b', paddingBottom: '6px', lineHeight: '16px', whiteSpace: 'nowrap', overflow: 'visible', textOverflow: 'ellipsis' }}>
                    {student.kelas || '-'}
                  </div>
                </td>
              </tr>
              <tr>
                <td style={{ width: '95px', fontWeight: 700, fontSize: '12.5px', color: '#334155', verticalAlign: 'middle', padding: '6px 0 4px 0', lineHeight: '16px' }}>NIS/NISN</td>
                <td style={{ width: '15px', fontWeight: 700, color: '#64748b', fontSize: '12.5px', verticalAlign: 'middle', padding: '6px 0 4px 0', lineHeight: '16px' }}>:</td>
                <td style={{ verticalAlign: 'middle', padding: '6px 0 4px 0' }}>
                  <div style={{ fontFamily: 'monospace', fontWeight: 700, color: '#0f172a', fontSize: '12.5px', borderBottom: '1px dotted #64748b', paddingBottom: '6px', lineHeight: '16px', whiteSpace: 'nowrap', overflow: 'visible', textOverflow: 'ellipsis' }}>
                    {student.nis || student.nisn || '-'}
                  </div>
                </td>
              </tr>
              <tr>
                <td style={{ width: '95px', fontWeight: 700, fontSize: '12.5px', color: '#334155', verticalAlign: 'middle', padding: '6px 0 4px 0', lineHeight: '16px' }}>Ruang Ujian</td>
                <td style={{ width: '15px', fontWeight: 700, color: '#64748b', fontSize: '12.5px', verticalAlign: 'middle', padding: '6px 0 4px 0', lineHeight: '16px' }}>:</td>
                <td style={{ verticalAlign: 'middle', padding: '6px 0 4px 0' }}>
                  <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '12.5px', textTransform: 'uppercase', borderBottom: '1px dotted #64748b', paddingBottom: '6px', lineHeight: '16px', whiteSpace: 'nowrap', overflow: 'visible', textOverflow: 'ellipsis' }}>
                    {roomDisplay}
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="border-t border-slate-300 pt-1 text-center text-[8px] text-slate-500 font-medium" style={{ lineHeight: '1.4' }}>
          * Kartu ini wajib dibawa saat mengikuti ujian santri
        </div>
      </div>
    );
  }

  // 2. UNIFIED DESIGN FOR ALL WAVE TEMPLATES (Oceanic, Emerald, Navy, Maroon)
  if (isPortrait) {
    return (
      <div
        className={`exam-card-wrapper-oceanic exam-card-wrapper-portrait bg-white text-slate-900 rounded-2xl shadow-md border border-slate-300 overflow-hidden relative flex flex-col justify-between ${className}`}
        style={{
          width: '360px',
          height: '520px',
          maxWidth: '100%',
          aspectRatio: '360 / 520',
          boxSizing: 'border-box',
          fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
          position: 'relative',
          backgroundColor: palette.cardBg
        }}
      >
        <div className="relative w-full h-[44px] overflow-hidden flex-shrink-0">
          <svg className="absolute inset-0 w-full h-full" viewBox="0 0 360 44" fill="none" preserveAspectRatio="none">
            <path d="M220,0 C270,18 310,6 360,24 L360,0 Z" fill={palette.light} />
            <path d="M240,0 C280,22 320,8 360,18 L360,0 Z" fill={palette.mid} />
            <path d="M0,0 L280,0 C260,16 245,30 225,34 L0,34 Z" fill={palette.primary} />
            <path d="M260,0 C300,24 330,10 360,14 L360,0 Z" fill={palette.primary} />
          </svg>
          <div className="absolute left-[18px] top-[6px] z-10 leading-snug">
            <span className="text-white font-extrabold text-[8.5px] tracking-wider uppercase drop-shadow-xs inline-block">
              PONPES ISLAMIC CENTRE AT TAUHID
            </span>
          </div>
        </div>

        <div className="px-4 pt-1 pb-1 flex flex-col items-center text-center z-10">
          <div
            className="flex items-center justify-center gap-3 mb-1"><div className="rounded-full p-1 flex items-center justify-center flex-shrink-0 shadow-sm border border-slate-200"
            style={{ width: '25mm', height: '25mm', minWidth: '25mm', minHeight: '25mm', maxWidth: '25mm', maxHeight: '25mm', background: palette.badgeBg }}
          >
            <img src="/logo-ict.png" alt="Logo ICT" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /></div>

            <div
              className="rounded-full p-1 flex items-center justify-center flex-shrink-0 shadow-sm border border-slate-200"
              style={{ width: '25mm', height: '25mm', minWidth: '25mm', minHeight: '25mm', maxWidth: '25mm', maxHeight: '25mm', background: palette.badgeBg }}
            >
              <img src={institutionLogoUrl} alt="Logo Lembaga" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /></div>
          </div>
          <div className="text-[11px] font-extrabold tracking-wide uppercase leading-snug py-0.5 truncate block w-full" style={{ color: palette.titleColor }}>
            {institutionFullName}
          </div>
          <div className="text-[17px] font-black tracking-tight uppercase block my-1 leading-tight" style={{ color: palette.titleColor }}>
            KARTU PESERTA UJIAN
          </div>
          <div className="text-[10px] font-semibold text-slate-700 leading-snug py-0.5 truncate block w-full">
            {subtitleText}
          </div>
        </div>

        <div className="flex justify-center z-10 my-2">
          <div style={{ width: '140px', height: '58px', flexShrink: 0 }}>
            <svg width="140" height="58" viewBox="0 0 140 58" fill="none" style={{ display: 'block' }}>
              <rect x="1" y="1" width="138" height="56" rx="7" fill="#ffffff" />
              <path d="M2,8 C2,4.5 4.5,2 8,2 L132,2 C135.5,2 138,4.5 138,8 L138,19 L2,19 Z" fill="#f8fafc" />
              <line x1="1" y1="19" x2="139" y2="19" stroke={palette.primary} strokeWidth="2" strokeLinecap="square" />
              <rect x="1" y="1" width="138" height="56" rx="7" fill="none" stroke={palette.primary} strokeWidth="2" />
              <text x="70" y="11" textAnchor="middle" dominantBaseline="middle" fontFamily="'Inter', -apple-system, sans-serif" fontSize="10" fontWeight="800" fill="#1e293b" letterSpacing="0.5">NO. UJIAN</text>
              <text x="70" y="38" textAnchor="middle" dominantBaseline="middle" fontFamily="'JetBrains Mono', monospace, Inter" fontSize={examNumFontSize} fontWeight="900" fill={palette.primary} letterSpacing="0.5">{examNumberDisplay}</text>
            </svg>
          </div>
        </div>

        <div className="px-5 py-2 flex flex-col justify-center flex-1 z-10 min-h-0">
          <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
            <tbody>
              <tr>
                <td style={{ width: '85px', fontWeight: 700, fontSize: '11.5px', color: '#1e293b', verticalAlign: 'middle', padding: '4px 0' }}>Nama</td>
                <td style={{ width: '12px', fontWeight: 700, color: '#475569', fontSize: '11.5px', verticalAlign: 'middle', padding: '4px 0' }}>:</td>
                <td style={{ verticalAlign: 'middle', padding: '4px 0' }}>
                  <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '12px', textTransform: 'uppercase', borderBottom: '1px dotted #64748b', paddingBottom: '3px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {student.nama || ''}
                  </div>
                </td>
              </tr>
              <tr>
                <td style={{ width: '85px', fontWeight: 700, fontSize: '11.5px', color: '#1e293b', verticalAlign: 'middle', padding: '4px 0' }}>Kelas</td>
                <td style={{ width: '12px', fontWeight: 700, color: '#475569', fontSize: '11.5px', verticalAlign: 'middle', padding: '4px 0' }}>:</td>
                <td style={{ verticalAlign: 'middle', padding: '4px 0' }}>
                  <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '11.5px', textTransform: 'uppercase', borderBottom: '1px dotted #64748b', paddingBottom: '3px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {student.kelas || ''}
                  </div>
                </td>
              </tr>
              <tr>
                <td style={{ width: '85px', fontWeight: 700, fontSize: '11.5px', color: '#1e293b', verticalAlign: 'middle', padding: '4px 0' }}>NIS/NISN</td>
                <td style={{ width: '12px', fontWeight: 700, color: '#475569', fontSize: '11.5px', verticalAlign: 'middle', padding: '4px 0' }}>:</td>
                <td style={{ verticalAlign: 'middle', padding: '4px 0' }}>
                  <div style={{ fontFamily: 'monospace', fontWeight: 700, color: '#0f172a', fontSize: '11.5px', borderBottom: '1px dotted #64748b', paddingBottom: '3px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {student.nis || student.nisn || student.nik || ''}
                  </div>
                </td>
              </tr>
              <tr>
                <td style={{ width: '85px', fontWeight: 700, fontSize: '11.5px', color: '#1e293b', verticalAlign: 'middle', padding: '4px 0' }}>Ruang Ujian</td>
                <td style={{ width: '12px', fontWeight: 700, color: '#475569', fontSize: '11.5px', verticalAlign: 'middle', padding: '4px 0' }}>:</td>
                <td style={{ verticalAlign: 'middle', padding: '4px 0' }}>
                  <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '11.5px', textTransform: 'uppercase', borderBottom: '1px dotted #64748b', paddingBottom: '3px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {roomDisplay}
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="px-5 pb-3 pt-1 flex items-center justify-between gap-3 z-10 border-t border-slate-200">
          <div className="flex-1 text-left">
            <span className="text-[8.5px] text-slate-500 font-semibold block" style={{ lineHeight: '1.3' }}>
              * Wajib dibawa saat mengikuti ujian santri
            </span>
            <span className="text-[8px] font-bold text-slate-700 block mt-0.5">
              PANITIA UJIAN RESMI
            </span>
          </div>
          {student.qrUrl && (
            <div
              className="p-1 bg-white border border-slate-200 rounded-lg shadow-2xs flex-shrink-0"
              style={{ width: '48px', height: '48px', minWidth: '48px', minHeight: '48px', maxWidth: '48px', maxHeight: '48px' }}
            >
              <img src={student.qrUrl} alt="QR Code" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
            </div>
          )}
        </div>

        <div className="relative w-full h-[10px] overflow-hidden flex-shrink-0">
          <svg className="absolute inset-0 w-full h-full" viewBox="0 0 360 10" fill="none" preserveAspectRatio="none">
            <path d="M0,10 L360,10 L360,0 C300,8 240,2 180,6 C120,10 60,4 0,8 Z" fill={palette.primary} />
          </svg>
        </div>
      </div>
    );
  }

  // 2. UNIFIED DESIGN FOR ALL WAVE TEMPLATES (Oceanic, Emerald, Navy, Maroon) - 100% IDENTICAL OUTPUT
  return (
    <div
      className={`exam-card-wrapper-oceanic bg-white text-slate-900 rounded-2xl shadow-md border border-slate-300 overflow-hidden relative flex flex-col justify-between ${className}`}
      style={{
        width: '560px',
        height: '350px',
        maxWidth: '100%',
        aspectRatio: '560 / 350',
        boxSizing: 'border-box',
        fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
        position: 'relative',
        backgroundColor: palette.cardBg
      }}
    >
      {/* 1. Top Decorative Waves & Header Ribbon */}
      <div className="relative w-full h-[44px] overflow-hidden flex-shrink-0">
        <svg
          className="absolute inset-0 w-full h-full"
          viewBox="0 0 560 44"
          fill="none"
          preserveAspectRatio="none"
        >
          <path
            d="M360,0 C420,20 480,5 560,28 L560,0 Z"
            fill={palette.light}
          />
          <path
            d="M380,0 C430,24 500,8 560,20 L560,0 Z"
            fill={palette.mid}
          />
          <path
            d="M0,0 L420,0 C390,16 370,30 340,34 L0,34 Z"
            fill={palette.primary}
          />
          <path
            d="M410,0 C460,26 510,10 560,15 L560,0 Z"
            fill={palette.primary}
          />
        </svg>

        <div className="absolute left-6 top-2 z-10">
          <span className="text-white font-extrabold text-[10px] tracking-wider uppercase drop-shadow-xs" style={{ lineHeight: '1.4' }}>
            PONPES ISLAMIC CENTRE AT TAUHID BANGKA BELITUNG
          </span>
        </div>
      </div>

      {/* 2. Header Section (Logo + Middle Titles + BIG No. Ujian Box Right) */}
      <div className="px-6 pt-1 pb-1 flex items-center justify-between gap-3.5 z-10">
        {/* Left: Logo */}
        <div
          className="w-14 h-14 rounded-full p-1 flex items-center justify-center flex-shrink-0 shadow-sm border border-slate-200"
          style={{ background: palette.badgeBg }}
        >
          <img
            src="/logo-ict.png"
            alt="Logo ICT"
            className="w-full h-full object-contain drop-shadow-xs"
          />
        </div>
        <div
          className="w-14 h-14 rounded-full p-1 flex items-center justify-center flex-shrink-0 shadow-sm border border-slate-200"
          style={{ background: palette.badgeBg }}
        >
          <img
            src={institutionLogoUrl}
            alt="Logo Lembaga"
            className="w-full h-full object-contain drop-shadow-xs"
          />
        </div>

        {/* Middle: Title Texts */}
        <div className="text-left flex-1 min-w-0 pr-1">
          <div
            className="text-[11px] font-extrabold tracking-wide uppercase truncate block"
            style={{ color: palette.titleColor, lineHeight: '1.3' }}
          >
            {institutionFullName}
          </div>
          <div
            className="text-[20px] font-black tracking-tight uppercase block"
            style={{ color: palette.titleColor, lineHeight: '1.2', margin: '2px 0' }}
          >
            KARTU PESERTA UJIAN
          </div>
          <div className="text-[11px] font-semibold text-slate-700 truncate block" style={{ lineHeight: '1.3' }}>
            {subtitleText}
          </div>
        </div>

        {/* Right: Big Prominent No. Ujian Box (SVG Pure Vector Architecture - Uniform 2px Borders) */}
        <div style={{ width: '128px', height: '56px', flexShrink: 0 }}>
          <svg width="128" height="56" viewBox="0 0 128 56" fill="none" style={{ display: 'block' }}>
            <rect x="1" y="1" width="126" height="54" rx="7" fill="#ffffff" />
            <path d="M2,8 C2,4.5 4.5,2 8,2 L120,2 C123.5,2 126,4.5 126,8 L126,19 L2,19 Z" fill="#f8fafc" />
            <line x1="1" y1="19" x2="127" y2="19" stroke={palette.primary} strokeWidth="2" strokeLinecap="square" />
            <rect x="1" y="1" width="126" height="54" rx="7" fill="none" stroke={palette.primary} strokeWidth="2" />
            <text x="64" y="11" textAnchor="middle" dominantBaseline="middle" fontFamily="'Inter', -apple-system, sans-serif" fontSize="10" fontWeight="800" fill="#1e293b" letterSpacing="0.5">NO. UJIAN</text>
            <text x="64" y="38" textAnchor="middle" dominantBaseline="middle" fontFamily="'JetBrains Mono', monospace, Inter" fontSize={examNumFontSize} fontWeight="900" fill={palette.primary} letterSpacing="0.5">{examNumberDisplay}</text>
          </svg>
        </div>
      </div>

      {/* 3. Middle Body Content: 4 Spacious Form Rows Across Full Width */}
      <div className="px-8 py-2 flex flex-col justify-center flex-1 z-10 min-h-0">
        <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
          <tbody>
            {/* 1. Nama */}
            <tr>
              <td style={{ width: '96px', fontWeight: 700, fontSize: '12.5px', color: '#1e293b', verticalAlign: 'middle', padding: '6px 0 4px 0', lineHeight: '16px' }}>Nama</td>
              <td style={{ width: '15px', fontWeight: 700, color: '#475569', fontSize: '12.5px', verticalAlign: 'middle', padding: '6px 0 4px 0', lineHeight: '16px' }}>:</td>
              <td style={{ verticalAlign: 'middle', padding: '6px 0 4px 0' }}>
                <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '13px', textTransform: 'uppercase', borderBottom: '1px dotted #64748b', paddingBottom: '6px', lineHeight: '16px', whiteSpace: 'nowrap', overflow: 'visible', textOverflow: 'ellipsis' }}>
                  {student.nama || ''}
                </div>
              </td>
            </tr>

            {/* 2. Kelas */}
            <tr>
              <td style={{ width: '96px', fontWeight: 700, fontSize: '12.5px', color: '#1e293b', verticalAlign: 'middle', padding: '6px 0 4px 0', lineHeight: '16px' }}>Kelas</td>
              <td style={{ width: '15px', fontWeight: 700, color: '#475569', fontSize: '12.5px', verticalAlign: 'middle', padding: '6px 0 4px 0', lineHeight: '16px' }}>:</td>
              <td style={{ verticalAlign: 'middle', padding: '6px 0 4px 0' }}>
                <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '12.5px', textTransform: 'uppercase', borderBottom: '1px dotted #64748b', paddingBottom: '6px', lineHeight: '16px', whiteSpace: 'nowrap', overflow: 'visible', textOverflow: 'ellipsis' }}>
                  {student.kelas || ''}
                </div>
              </td>
            </tr>

            {/* 3. NIS/NISN */}
            <tr>
              <td style={{ width: '96px', fontWeight: 700, fontSize: '12.5px', color: '#1e293b', verticalAlign: 'middle', padding: '6px 0 4px 0', lineHeight: '16px' }}>NIS/NISN</td>
              <td style={{ width: '15px', fontWeight: 700, color: '#475569', fontSize: '12.5px', verticalAlign: 'middle', padding: '6px 0 4px 0', lineHeight: '16px' }}>:</td>
              <td style={{ verticalAlign: 'middle', padding: '6px 0 4px 0' }}>
                <div style={{ fontFamily: 'monospace', fontWeight: 700, color: '#0f172a', fontSize: '12.5px', borderBottom: '1px dotted #64748b', paddingBottom: '6px', lineHeight: '16px', whiteSpace: 'nowrap', overflow: 'visible', textOverflow: 'ellipsis' }}>
                  {student.nis || student.nisn || student.nik || ''}
                </div>
              </td>
            </tr>

            {/* 4. Ruang Ujian */}
            <tr>
              <td style={{ width: '96px', fontWeight: 700, fontSize: '12.5px', color: '#1e293b', verticalAlign: 'middle', padding: '6px 0 4px 0', lineHeight: '16px' }}>Ruang Ujian</td>
              <td style={{ width: '15px', fontWeight: 700, color: '#475569', fontSize: '12.5px', verticalAlign: 'middle', padding: '6px 0 4px 0', lineHeight: '16px' }}>:</td>
              <td style={{ verticalAlign: 'middle', padding: '6px 0 4px 0' }}>
                <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '12.5px', textTransform: 'uppercase', borderBottom: '1px dotted #64748b', paddingBottom: '6px', lineHeight: '16px', whiteSpace: 'nowrap', overflow: 'visible', textOverflow: 'ellipsis' }}>
                  {roomDisplay}
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* 4. Bottom Decorative Curved Waves */}
      <div className="relative w-full h-[52px] overflow-hidden flex-shrink-0 z-0">
        <svg
          className="absolute inset-0 w-full h-full"
          viewBox="0 0 560 52"
          fill="none"
          preserveAspectRatio="none"
        >
          <path
            d="M0,15 C120,35 220,8 380,38 C460,52 520,32 560,16 L560,52 L0,52 Z"
            fill={palette.light}
          />
          <path
            d="M0,23 C100,40 200,16 340,44 C440,60 500,28 560,26 L560,52 L0,52 Z"
            fill={palette.mid}
          />
          <path
            d="M0,31 C80,48 160,28 280,52 L560,52 L560,34 C500,46 420,46 360,42 C260,34 160,52 0,31 Z"
            fill={palette.primary}
          />
          <path
            d="M0,37 C120,55 200,39 320,52 L0,52 Z"
            fill={palette.primary}
          />
          <path
            d="M380,52 C430,42 490,36 560,26 L560,52 Z"
            fill={palette.primary}
          />
        </svg>
      </div>
    </div>
  );
};

export default ExamCardItem;
