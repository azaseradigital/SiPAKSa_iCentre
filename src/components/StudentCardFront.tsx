import React from 'react';
import { CardColorTheme, CardLayout, CardOrientation } from '@/utils/studentCardThemes';
import '@/styles/student-card.css';

interface StudentCardFrontProps {
  studentName: string;
  nisOrCode: string;
  nisLabel?: string;
  classNameLabel?: string;
  tingkat?: string;
  qrDataUrl?: string;
  academicYear?: string;
  colorTheme?: CardColorTheme;
  cardLayout?: CardLayout;
  cardTemplate?: 'vector' | 'classic' | 'classic2' | 'classic3' | 'classic4' | 'modern';
  idSantri?: string;
  orientation?: CardOrientation;
}

const getFullInstitutionName = (tingkat: string = ''): string => {
  const t = (tingkat || '').toUpperCase().trim();
  if (t === 'MTA' || t.includes('MTA')) {
    return "MTA At-Tauhid";
  }
  if (t.includes('SMA') || t === 'MA' || t === 'SLTA') {
    return "SMAITA At-Tauhid";
  }
  if (t.includes('SD') || t === 'MI' || t === 'SDITA') {
    return "SDITA At-Tauhid";
  }
  return "SMPITA At-Tauhid";
};

// Rich vector background component with Islamic Arabesque & flowing ribbon curves
const CardVectorBackground: React.FC = () => (
  <svg className="id-card-wave-decoration" viewBox="0 0 324 204" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="gradWave1" x1="160" y1="0" x2="324" y2="204" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="var(--theme-primary)" stopOpacity="0.12" />
        <stop offset="100%" stopColor="var(--theme-primary-deep)" stopOpacity="0.22" />
      </linearGradient>
      <linearGradient id="gradWave2" x1="200" y1="0" x2="324" y2="160" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="var(--theme-accent)" stopOpacity="0.18" />
        <stop offset="100%" stopColor="var(--theme-accent-light)" stopOpacity="0.08" />
      </linearGradient>
      <linearGradient id="gradGoldRibbon" x1="220" y1="0" x2="324" y2="100" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="var(--theme-accent-light)" stopOpacity="0.75" />
        <stop offset="50%" stopColor="var(--theme-accent)" stopOpacity="0.95" />
        <stop offset="100%" stopColor="var(--theme-accent-light)" stopOpacity="0.75" />
      </linearGradient>
      <pattern id="arabesqueStarPattern" x="0" y="0" width="36" height="36" patternUnits="userSpaceOnUse">
        <path d="M18 0L22 14L36 18L22 22L18 36L14 22L0 18L14 14Z" fill="var(--theme-primary)" fillOpacity="0.03" />
        <circle cx="18" cy="18" r="4" stroke="var(--theme-accent)" strokeOpacity="0.06" strokeWidth="0.8" fill="none" />
      </pattern>
    </defs>

    <rect width="324" height="204" fill="url(#arabesqueStarPattern)" />
    <path d="M170 0C210 20 230 75 220 120C210 160 250 185 324 175V0H170Z" fill="url(#gradWave1)" />
    <path d="M210 0C250 30 265 80 255 130C250 155 280 180 324 185V0H210Z" fill="url(#gradWave2)" />
    <path d="M210 0C250 30 265 80 255 130C250 155 280 180 324 185" stroke="url(#gradGoldRibbon)" strokeWidth="1.5" fill="none" />

    <g transform="translate(305, 18) scale(0.6)" opacity="0.35">
      <path d="M0 -20L6 -6L20 0L6 6L0 20L-6 6L-20 0L-6 -6Z" fill="var(--theme-accent)" />
      <circle cx="0" cy="0" r="10" stroke="var(--theme-primary)" strokeWidth="1.5" fill="none" />
    </g>
  </svg>
);

export const formatClassNameOnly = (kelas: string): string => {
  if (!kelas) return '-';
  const cleaned = kelas.replace(/\s*\([^)]*\)/g, '').trim();
  return cleaned || kelas;
};

export const StudentCardFront: React.FC<StudentCardFrontProps> = ({
  studentName,
  nisOrCode,
  nisLabel = 'NISN',
  classNameLabel = '',
  tingkat = 'SMP',
  qrDataUrl = '',
  academicYear = '2026/2027',
  colorTheme = 'emerald-gold',
  cardLayout = 'modern-wave',
  cardTemplate = 'vector',
  idSantri,
  orientation = 'landscape',
}) => {
  const displayClassName = formatClassNameOnly(classNameLabel);
  const fullInstitutionName = getFullInstitutionName(tingkat);
  const displayName = studentName || 'NAMA SANTRI';
  const themeClass = `theme-${colorTheme}`;

  // PORTRAIT MODE (CR80 Vertical: 53.98mm x 85.60mm)
  if (orientation === 'portrait') {
    return (
      <div className={`id-card-element ${themeClass} orientation-portrait id-card-front`}>
        <div className="id-card-lattice" />
        <img src="/logo-ict.png" alt="" className="id-card-watermark" style={{ width: 100, height: 100, opacity: 0.05 }} />

        <div className="id-card-portrait-content">
          {/* Header */}
          <div className="id-card-portrait-header">
            <img src="/logo-ict.png" alt="Logo" className="id-card-portrait-logo" />
            <span className="id-card-portrait-eyebrow">PONPES ISLAMIC CENTRE AT-TAUHID</span>
            <span className="id-card-portrait-title">{fullInstitutionName}</span>
            <span className="id-card-portrait-sub">PANGKALPINANG • BANGKA BELITUNG</span>
          </div>

          {/* Body Identity */}
          <div className="id-card-portrait-body">
            <span className="id-card-portrait-badge">KARTU PELAJAR / SANTRI</span>
            <div className="id-card-portrait-name" title={displayName}>
              {displayName}
            </div>

            <table className="id-card-portrait-table">
              <tbody>
                <tr>
                  <td className="label-cell">{nisLabel}</td>
                  <td className="colon-cell">:</td>
                  <td className="value-cell" style={{ fontFamily: 'monospace' }}>{nisOrCode || '-'}</td>
                </tr>
                <tr>
                  <td className="label-cell">KELAS</td>
                  <td className="colon-cell">:</td>
                  <td className="value-cell">{displayClassName}</td>
                </tr>
                {idSantri && (
                  <tr>
                    <td className="label-cell">ID SANTRI</td>
                    <td className="colon-cell">:</td>
                    <td className="value-cell" style={{ fontFamily: 'monospace' }}>{idSantri}</td>
                  </tr>
                )}
              </tbody>
            </table>

            {/* QR Code */}
            <div className="id-card-portrait-qr-wrap">
              <div className="id-card-portrait-qr-box">
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt="QR Code" />
                ) : (
                  <div className="w-full h-full bg-slate-200 animate-pulse rounded" />
                )}
              </div>
              <span className="id-card-portrait-qr-caption">PRESENSI &amp; VALIDASI RESMI</span>
            </div>
          </div>

          {/* Footer */}
          <div className="id-card-portrait-footer">
            <span>RESMI AT-TAUHID</span>
            <span>TP {academicYear}</span>
          </div>
        </div>
      </div>
    );
  }

  // Image Template Mode (kartu santri.png)
  if (cardTemplate === 'classic') {
    return (
      <div className="id-card-element template-classic template-image-classic id-card-front">
        <img src="/kartu-santri-template.png" alt="" className="id-card-classic-bg-img" crossOrigin="anonymous" />
        
        <div className="id-card-classic-logo-container">
          <img src="/logo-ict.png" alt="Logo" className="id-card-classic-logo-img" />
        </div>

        <div className="id-card-classic-header">
          <span className="id-card-eyebrow">PONPES ISLAMIC CENTRE AT-TAUHID</span>
          <span className={`id-card-institution-title ${fullInstitutionName.length > 25 ? 'long-title' : ''}`}>
            {fullInstitutionName}
          </span>
          <span className="id-card-sub-header">PANGKALPINANG • BANGKA BELITUNG</span>
        </div>

        <div className="id-card-classic-qr-container">
          <div className="id-card-qr-frame">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt="QR Code" />
            ) : (
              <div className="w-full h-full bg-slate-200 animate-pulse rounded" />
            )}
          </div>
        </div>

        <div className="id-card-classic-info">
          <span className="id-card-data-label">NAMA SANTRI</span>
          <div style={{ display: 'block', width: '100%', marginBottom: 3, borderBottom: '1.5px solid #d97706', paddingBottom: 2 }}>
            <span className="id-card-name-val" style={{ display: 'block', fontWeight: 800, fontSize: 10.5, lineHeight: 1.25 }}>{displayName}</span>
          </div>

          <div className="id-card-data-row">
            <span className="id-card-field-tag">{nisLabel}</span>
            <span className="id-card-colon">:</span>
            <span className="id-card-mono-val">{nisOrCode || '-'}</span>
          </div>

          <div className="id-card-data-row">
            <span className="id-card-field-tag">KELAS</span>
            <span className="id-card-colon">:</span>
            <span className="id-card-mono-val">{displayClassName}</span>
          </div>

          {idSantri && (
            <div className="id-card-data-row">
              <span className="id-card-field-tag">ID SANTRI</span>
              <span className="id-card-colon">:</span>
              <span className="id-card-mono-val">{idSantri}</span>
            </div>
          )}
        </div>

        <div className="id-card-classic-footer">
          <table style={{ width: '100%', height: '100%', borderCollapse: 'collapse', borderSpacing: 0, border: 'none', padding: 0, margin: 0 }}>
            <tbody>
              <tr style={{ height: '100%' }}>
                <td style={{ verticalAlign: 'middle', textAlign: 'left', padding: 0, lineHeight: 1 }}>
                  <div className="id-card-footer-text-l" style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', lineHeight: 1 }}>
                    <svg xmlns="http://www.w3.org/2000/svg" style={{ width: 10, height: 10, color: '#fde047', display: 'inline-block', verticalAlign: 'middle' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                      <path d="m9 12 2 2 4-4" />
                    </svg>
                    <span style={{ display: 'inline-block', verticalAlign: 'middle', lineHeight: 1 }}>KARTU IDENTITAS RESMI SANTRI</span>
                  </div>
                </td>
                <td style={{ verticalAlign: 'middle', textAlign: 'right', padding: 0, lineHeight: 1 }}>
                  <div className="id-card-footer-text-r" style={{ display: 'inline-block', verticalAlign: 'middle', lineHeight: 1 }}>
                    TP {academicYear}
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Image Template Mode 2: Gelombang Biru (Kartu santri2.png)
  if (cardTemplate === 'classic2') {
    return (
      <div className="id-card-element template-classic template-image-classic id-card-front">
        <img src="/kartu-santri2-template.png" alt="" className="id-card-classic-bg-img" crossOrigin="anonymous" />
        
        <div className="id-card-classic2-logo-container">
          <img src="/logo-ict.png" alt="Logo" className="id-card-classic2-logo-img" />
        </div>

        <div className="id-card-classic2-header">
          <span className="id-card-classic2-eyebrow">PONPES ISLAMIC CENTRE AT-TAUHID</span>
          <span className={`id-card-classic2-institution ${fullInstitutionName.length > 25 ? 'long-title' : ''}`}>
            {fullInstitutionName}
          </span>
          <span className="id-card-classic2-sub">PANGKALPINANG • BANGKA BELITUNG</span>
        </div>

        <div className="id-card-classic2-qr-container">
          <div className="id-card-qr-frame">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt="QR Code" />
            ) : (
              <div className="w-full h-full bg-slate-200 animate-pulse rounded" />
            )}
          </div>
        </div>

        <div className="id-card-classic2-info">
          <span className="id-card-data-label">NAMA SANTRI</span>
          <div style={{ display: 'block', width: '100%', marginBottom: 3, borderBottom: '1.5px solid #0284c7', paddingBottom: 2 }}>
            <span className="id-card-name-val" style={{ display: 'block', fontWeight: 800, fontSize: 10.5, lineHeight: 1.25 }}>{displayName}</span>
          </div>

          <div className="id-card-data-row">
            <span className="id-card-field-tag">{nisLabel}</span>
            <span className="id-card-colon">:</span>
            <span className="id-card-mono-val">{nisOrCode || '-'}</span>
          </div>

          <div className="id-card-data-row">
            <span className="id-card-field-tag">KELAS</span>
            <span className="id-card-colon">:</span>
            <span className="id-card-mono-val">{displayClassName}</span>
          </div>

          {idSantri && (
            <div className="id-card-data-row">
              <span className="id-card-field-tag">ID SANTRI</span>
              <span className="id-card-colon">:</span>
              <span className="id-card-mono-val">{idSantri}</span>
            </div>
          )}
        </div>

        <div className="id-card-classic2-footer">
          <table style={{ width: '100%', height: '100%', borderCollapse: 'collapse', borderSpacing: 0, border: 'none', padding: 0, margin: 0 }}>
            <tbody>
              <tr style={{ height: '100%' }}>
                <td style={{ verticalAlign: 'middle', textAlign: 'left', padding: 0, lineHeight: 1 }}>
                  <div className="id-card-classic2-footer-text-l" style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', lineHeight: 1 }}>
                    <svg xmlns="http://www.w3.org/2000/svg" style={{ width: 8, height: 8, color: '#38bdf8', display: 'inline-block', verticalAlign: 'middle' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                      <path d="m9 12 2 2 4-4" />
                    </svg>
                    <span style={{ display: 'inline-block', verticalAlign: 'middle', lineHeight: 1 }}>KARTU IDENTITAS RESMI SANTRI</span>
                  </div>
                </td>
                <td style={{ verticalAlign: 'middle', textAlign: 'right', padding: 0, lineHeight: 1 }}>
                  <div className="id-card-classic2-footer-text-r" style={{ display: 'inline-block', verticalAlign: 'middle', lineHeight: 1 }}>
                    TP {academicYear}
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Image Template Mode 3: Gelombang Hijau (kartu-santri3-template.png)
  if (cardTemplate === 'classic3') {
    return (
      <div className="id-card-element template-classic template-image-classic id-card-front">
        <img src="/kartu-santri3-template.png" alt="" className="id-card-classic-bg-img" crossOrigin="anonymous" />
        <div className="id-card-classic3-logo-container">
          <img src="/logo-ict.png" alt="Logo" className="id-card-classic3-logo-img" />
        </div>

        <div className="id-card-classic3-header">
          <span className="id-card-classic3-eyebrow">PONPES ISLAMIC CENTRE AT-TAUHID</span>
          <span className={`id-card-classic3-institution ${fullInstitutionName.length > 25 ? 'long-title' : ''}`}>
            {fullInstitutionName}
          </span>
          <span className="id-card-classic3-sub">PANGKALPINANG • BANGKA BELITUNG</span>
        </div>

        <div className="id-card-classic3-qr-container">
          <div className="id-card-classic3-qr-frame">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt="QR Code" />
            ) : (
              <div className="w-full h-full bg-slate-200 animate-pulse rounded" />
            )}
          </div>
        </div>

        <div className="id-card-classic3-info">
          <span className="id-card-data-label">NAMA SANTRI</span>
          <div style={{ display: 'block', width: '100%', marginBottom: 3, borderBottom: '1.5px dotted #52b788', paddingBottom: 2 }}>
            <span className="id-card-name-val" style={{ display: 'block', fontWeight: 800, fontSize: 10.5, lineHeight: 1.25 }}>{displayName}</span>
          </div>

          <div className="id-card-data-row">
            <span className="id-card-field-tag">{nisLabel}</span>
            <span className="id-card-colon">:</span>
            <span className="id-card-mono-val">{nisOrCode || '-'}</span>
          </div>

          <div className="id-card-data-row">
            <span className="id-card-field-tag">KELAS</span>
            <span className="id-card-colon">:</span>
            <span className="id-card-mono-val">{displayClassName}</span>
          </div>

          {idSantri && (
            <div className="id-card-data-row">
              <span className="id-card-field-tag">ID SANTRI</span>
              <span className="id-card-colon">:</span>
              <span className="id-card-mono-val">{idSantri}</span>
            </div>
          )}
        </div>

        <div className="id-card-classic3-footer">
          <table style={{ width: '100%', height: '100%', borderCollapse: 'collapse', borderSpacing: 0, border: 'none', padding: 0, margin: 0 }}>
            <tbody>
              <tr style={{ height: '100%' }}>
                <td style={{ verticalAlign: 'middle', textAlign: 'left', padding: 0, lineHeight: 1 }}>
                  <div className="id-card-classic3-footer-text-l" style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', lineHeight: 1 }}>
                    <svg xmlns="http://www.w3.org/2000/svg" style={{ width: 10, height: 10, color: '#2d6a4f', display: 'inline-block', verticalAlign: 'middle' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                      <path d="m9 12 2 2 4-4" />
                    </svg>
                    <span style={{ display: 'inline-block', verticalAlign: 'middle', lineHeight: 1 }}>KARTU IDENTITAS RESMI SANTRI</span>
                  </div>
                </td>
                <td style={{ verticalAlign: 'middle', textAlign: 'right', padding: 0, lineHeight: 1 }}>
                  <div className="id-card-classic3-footer-text-r" style={{ display: 'inline-block', verticalAlign: 'middle', lineHeight: 1 }}>
                    TP {academicYear}
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Image Template Mode 4: Biru Navy Modern Diagonal (kartu-santri4-template.png)
  if (cardTemplate === 'classic4') {
    return (
      <div className="id-card-element template-classic template-image-classic id-card-front">
        <img src="/kartu-santri4-template.png" alt="" className="id-card-classic-bg-img" crossOrigin="anonymous" />

        <div className="id-card-classic4-logo-container">
          <img src="/logo-ict.png" alt="Logo" className="id-card-classic4-logo-img" />
        </div>

        <div className="id-card-classic4-header">
          <span className="id-card-classic4-eyebrow">PONPES ISLAMIC CENTRE AT-TAUHID</span>
          <span className={`id-card-classic4-institution ${fullInstitutionName.length > 25 ? 'long-title' : ''}`}>
            {fullInstitutionName}
          </span>
          <span className="id-card-classic4-sub">PANGKALPINANG • BANGKA BELITUNG</span>
          <div className="id-card-classic4-divider" />
        </div>

        <div className="id-card-classic4-qr-container">
          <div className="id-card-classic4-qr-frame">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt="QR Code" />
            ) : (
              <div className="w-full h-full bg-slate-200 animate-pulse rounded" />
            )}
          </div>
        </div>

        <div className="id-card-classic4-info">
          <span className="id-card-data-label">NAMA SANTRI</span>
          <div style={{ display: 'block', width: '100%', marginBottom: 3, borderBottom: '1.5px solid #3b82f6', paddingBottom: 2 }}>
            <span className="id-card-name-val" style={{ display: 'block', fontWeight: 800, fontSize: 10.5, lineHeight: 1.25 }}>{displayName}</span>
          </div>

          <div className="id-card-data-row" style={{ marginTop: 4 }}>
            <span className="id-card-field-tag">{nisLabel}</span>
            <span className="id-card-colon">:</span>
            <span className="id-card-mono-val">{nisOrCode || '-'}</span>
          </div>

          <div className="id-card-data-row">
            <span className="id-card-field-tag">KELAS</span>
            <span className="id-card-colon">:</span>
            <span className="id-card-mono-val">{displayClassName}</span>
          </div>

          {idSantri && (
            <div className="id-card-data-row">
              <span className="id-card-field-tag">ID SANTRI</span>
              <span className="id-card-colon">:</span>
              <span className="id-card-mono-val">{idSantri}</span>
            </div>
          )}
        </div>

        <div className="id-card-classic4-footer">
          <table style={{ width: '100%', height: '100%', borderCollapse: 'collapse', borderSpacing: 0, border: 'none', padding: 0, margin: 0 }}>
            <tbody>
              <tr style={{ height: '100%' }}>
                <td style={{ verticalAlign: 'middle', textAlign: 'left', padding: 0, lineHeight: 1 }}>
                  <div className="id-card-classic4-footer-text-l" style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', lineHeight: 1 }}>
                    <svg xmlns="http://www.w3.org/2000/svg" style={{ width: 8, height: 8, color: '#bfdbfe', display: 'inline-block', verticalAlign: 'middle' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                      <path d="m9 12 2 2 4-4" />
                    </svg>
                    <span style={{ display: 'inline-block', verticalAlign: 'middle', lineHeight: 1 }}>KARTU IDENTITAS RESMI SANTRI</span>
                  </div>
                </td>
                <td style={{ verticalAlign: 'middle', textAlign: 'right', padding: 0, lineHeight: 1 }}>
                  <div className="id-card-classic4-footer-text-r" style={{ display: 'inline-block', verticalAlign: 'middle', lineHeight: 1 }}>
                    TP {academicYear}
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // LAYOUT 1: Modern Wave (QR Kanan)
  if (cardLayout === 'modern-wave') {
    return (
      <div className={`id-card-element ${themeClass} layout-modern-wave id-card-front`}>
        <div className="id-card-lattice" />
        <CardVectorBackground />
        <img src="/logo-ict.png" alt="" className="id-card-watermark" />

        <div className="id-card-front-content">
          {/* Header */}
          <div className="id-card-header-row">
            <img src="/logo-ict.png" alt="Logo ICT" className="id-card-logo-natural" />
            <div className="id-card-header-texts">
              <span className="id-card-eyebrow">PONPES ISLAMIC CENTRE AT-TAUHID</span>
              <span className={`id-card-institution-title ${fullInstitutionName.length > 25 ? 'long-title' : ''}`}>
                {fullInstitutionName}
              </span>
              <span className="id-card-sub-header">PANGKALPINANG • BANGKA BELITUNG</span>
            </div>
          </div>

          {/* Body: Data on Left, QR on Right */}
          <div className="id-card-body-area">
            <div className="id-card-student-data">
              <span className="id-card-data-label">NAMA SANTRI</span>
              <div style={{ display: 'block', width: '100%', marginBottom: 3, borderBottom: '1.5px dotted var(--theme-accent, #d97706)', paddingBottom: 2 }}>
                <span className="id-card-name-val">{displayName}</span>
              </div>

              <div className="id-card-data-row">
                <span className="id-card-field-tag">{nisLabel}</span>
                <span className="id-card-colon">:</span>
                <span className="id-card-mono-val">{nisOrCode || '-'}</span>
              </div>

              <div className="id-card-data-row">
                <span className="id-card-field-tag">KELAS</span>
                <span className="id-card-colon">:</span>
                <span className="id-card-mono-val">{displayClassName}</span>
              </div>

              {idSantri && (
                <div className="id-card-data-row">
                  <span className="id-card-field-tag">ID SANTRI</span>
                  <span className="id-card-colon">:</span>
                  <span className="id-card-mono-val">{idSantri}</span>
                </div>
              )}
            </div>

            {/* QR Code on Right */}
            <div className="id-card-qr-section">
              <div className="id-card-qr-frame">
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt="QR Code" />
                ) : (
                  <div className="w-full h-full bg-slate-200 animate-pulse rounded" />
                )}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="id-card-solid-footer">
            <div className="id-card-footer-text-l">
              <svg xmlns="http://www.w3.org/2000/svg" className="id-card-footer-shield-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
              <span>KARTU IDENTITAS RESMI SANTRI</span>
            </div>
            <div className="id-card-footer-text-r">
              TP {academicYear}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // LAYOUT 2: Classic Ribbon (QR Kiri)
  if (cardLayout === 'classic-ribbon') {
    return (
      <div className={`id-card-element ${themeClass} layout-classic-ribbon id-card-front`}>
        <div className="id-card-lattice" />
        <CardVectorBackground />
        <img src="/logo-ict.png" alt="" className="id-card-watermark" />

        <div className="id-card-front-content">
          {/* Header */}
          <div className="id-card-header-row">
            <img src="/logo-ict.png" alt="Logo ICT" className="id-card-logo-natural" />
            <div className="id-card-header-texts">
              <span className="id-card-eyebrow">PONPES ISLAMIC CENTRE AT-TAUHID</span>
              <span className={`id-card-institution-title ${fullInstitutionName.length > 25 ? 'long-title' : ''}`}>
                {fullInstitutionName}
              </span>
              <span className="id-card-sub-header">PANGKALPINANG • BANGKA BELITUNG</span>
            </div>
          </div>

          {/* Body: QR on Left, Data on Right */}
          <div className="id-card-body-area">
            {/* Student Data on the right */}
            <div className="id-card-student-data">
              <span className="id-card-data-label">NAMA SANTRI</span>
              <div style={{ display: 'block', width: '100%', marginBottom: 3, borderBottom: '1.5px dotted var(--theme-accent, #d97706)', paddingBottom: 2 }}>
                <span className="id-card-name-val">{displayName}</span>
              </div>

              <div className="id-card-data-row">
                <span className="id-card-field-tag">{nisLabel}</span>
                <span className="id-card-colon">:</span>
                <span className="id-card-mono-val">{nisOrCode || '-'}</span>
              </div>

              <div className="id-card-data-row">
                <span className="id-card-field-tag">KELAS</span>
                <span className="id-card-colon">:</span>
                <span className="id-card-mono-val">{displayClassName}</span>
              </div>

              {idSantri && (
                <div className="id-card-data-row">
                  <span className="id-card-field-tag">ID SANTRI</span>
                  <span className="id-card-colon">:</span>
                  <span className="id-card-mono-val">{idSantri}</span>
                </div>
              )}
            </div>

            {/* QR Code on Left */}
            <div className="id-card-qr-section">
              <div className="id-card-qr-frame">
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt="QR Code" />
                ) : (
                  <div className="w-full h-full bg-slate-200 animate-pulse rounded" />
                )}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="id-card-solid-footer">
            <div className="id-card-footer-text-l">
              <svg xmlns="http://www.w3.org/2000/svg" className="id-card-footer-shield-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
              <span>KARTU IDENTITAS RESMI SANTRI</span>
            </div>
            <div className="id-card-footer-text-r">
              TP {academicYear}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // LAYOUT 3: Executive Banner (Top Header Bar)
  return (
    <div className={`id-card-element ${themeClass} layout-executive-banner id-card-front`}>
      <div className="id-card-lattice" />
      <CardVectorBackground />

      <div className="id-card-front-header">
        <img src="/logo-ict.png" alt="Logo" className="id-card-logo-natural" style={{ width: 34, height: 34, objectFit: 'contain', flexShrink: 0 }} />
        <div className="id-card-header-texts">
          <span className="id-card-eyebrow">
            PONPES ISLAMIC CENTRE AT-TAUHID
          </span>
          <span className={`id-card-institution-title ${fullInstitutionName.length > 25 ? 'long-title' : ''}`}>
            {fullInstitutionName}
          </span>
          <span className="id-card-sub-header">
            PANGKALPINANG • BANGKA BELITUNG
          </span>
        </div>
      </div>
      <div className="id-card-header-gold-bar" />

      <div className="id-card-front-body">
        <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
          <span className="id-card-data-label">NAMA SANTRI</span>
          <div style={{ display: 'block', width: '100%', marginBottom: 3, borderBottom: '1.5px dotted var(--theme-accent, #d97706)', paddingBottom: 2 }}>
            <span className="id-card-name-val">{displayName}</span>
          </div>

          <div className="id-card-data-row">
            <span className="id-card-field-tag">{nisLabel}</span>
            <span className="id-card-colon">:</span>
            <span className="id-card-mono-val">{nisOrCode || '-'}</span>
          </div>

          <div className="id-card-data-row">
            <span className="id-card-field-tag">KELAS</span>
            <span className="id-card-colon">:</span>
            <span className="id-card-mono-val">{displayClassName}</span>
          </div>

          {idSantri && (
            <div className="id-card-data-row">
              <span className="id-card-field-tag">ID SANTRI</span>
              <span className="id-card-colon">:</span>
              <span className="id-card-mono-val">{idSantri}</span>
            </div>
          )}
        </div>

        <div className="id-card-qr-section">
          <div className="id-card-qr-frame">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt="QR Code" />
            ) : (
              <div className="w-full h-full bg-slate-200 animate-pulse rounded" />
            )}
          </div>
        </div>
      </div>

      <div className="id-card-front-footer">
        <span style={{ fontSize: '5.5px', fontWeight: 800, color: 'var(--theme-primary)' }}>
          KARTU IDENTITAS RESMI SANTRI
        </span>
        <span style={{ fontSize: '5.5px', fontWeight: 800, color: 'var(--theme-accent)' }}>
          TP {academicYear}
        </span>
      </div>
    </div>
  );
};

export const renderFrontCardHtml = (
  studentName: string,
  nisOrCode: string,
  nisLabel: string,
  classNameLabel: string,
  tingkat: string,
  qrDataUrl: string,
  academicYear: string = '2026/2027',
  cardTemplate: 'vector' | 'classic' | 'classic2' | 'classic3' | 'classic4' | 'modern' = 'vector',
  colorTheme: CardColorTheme = 'emerald-gold',
  cardLayout: CardLayout = 'modern-wave',
  idSantri?: string,
  orientation: CardOrientation = 'landscape'
): string => {
  const displayClassName = formatClassNameOnly(classNameLabel);
  const fullInstitutionName = getFullInstitutionName(tingkat);
  const displayName = studentName || 'NAMA SANTRI';
  const themeClass = `theme-${colorTheme}`;

  // PORTRAIT MODE HTML
  if (orientation === 'portrait') {
    return `
      <div class="id-card-element card ${themeClass} orientation-portrait id-card-front">
        <div class="id-card-lattice"></div>
        <img src="/logo-ict.png" alt="" class="id-card-watermark" style="width: 100px; height: 100px; opacity: 0.05;" />

        <div class="id-card-portrait-content">
          <div class="id-card-portrait-header">
            <img src="/logo-ict.png" alt="Logo" class="id-card-portrait-logo" />
            <span class="id-card-portrait-eyebrow">PONPES ISLAMIC CENTRE AT-TAUHID</span>
            <span class="id-card-portrait-title">${fullInstitutionName}</span>
            <span class="id-card-portrait-sub">PANGKALPINANG • BANGKA BELITUNG</span>
          </div>

          <div class="id-card-portrait-body">
            <span class="id-card-portrait-badge">KARTU PELAJAR / SANTRI</span>
            <div class="id-card-portrait-name name" title="${displayName}">
              ${displayName}
            </div>

            <table class="id-card-portrait-table">
              <tbody>
                <tr>
                  <td class="label-cell">${nisLabel}</td>
                  <td class="colon-cell">:</td>
                  <td class="value-cell" style="font-family: monospace;">${nisOrCode || '-'}</td>
                </tr>
                <tr>
                  <td class="label-cell">KELAS</td>
                  <td class="colon-cell">:</td>
                  <td class="value-cell">${displayClassName}</td>
                </tr>
                ${idSantri ? `
                <tr>
                  <td class="label-cell">ID SANTRI</td>
                  <td class="colon-cell">:</td>
                  <td class="value-cell" style="font-family: monospace;">${idSantri}</td>
                </tr>
                ` : ''}
              </tbody>
            </table>

            <div class="id-card-portrait-qr-wrap">
              <div class="id-card-portrait-qr-box">
                ${qrDataUrl ? `<img src="${qrDataUrl}" alt="QR Code" />` : '<div style="width:100%;height:100%;background:#e2e8f0;border-radius:4px;"></div>'}
              </div>
              <span class="id-card-portrait-qr-caption">PRESENSI &amp; VALIDASI RESMI</span>
            </div>
          </div>

          <div class="id-card-portrait-footer">
            <span>RESMI AT-TAUHID</span>
            <span>TP ${academicYear}</span>
          </div>
        </div>
      </div>
    `;
  }

  const vectorSvgHtml = `
    <svg class="id-card-wave-decoration" viewBox="0 0 324 204" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="gradWave1_${displayName.replace(/[^a-z0-9]/gi, '')}" x1="160" y1="0" x2="324" y2="204" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="var(--theme-primary)" stop-opacity="0.12" />
          <stop offset="100%" stop-color="var(--theme-primary-deep)" stop-opacity="0.22" />
        </linearGradient>
        <linearGradient id="gradWave2_${displayName.replace(/[^a-z0-9]/gi, '')}" x1="200" y1="0" x2="324" y2="160" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="var(--theme-accent)" stop-opacity="0.18" />
          <stop offset="100%" stop-color="var(--theme-accent-light)" stop-opacity="0.08" />
        </linearGradient>
        <linearGradient id="gradGoldRibbon_${displayName.replace(/[^a-z0-9]/gi, '')}" x1="220" y1="0" x2="324" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="var(--theme-accent-light)" stop-opacity="0.75" />
          <stop offset="50%" stop-color="var(--theme-accent)" stop-opacity="0.95" />
          <stop offset="100%" stop-color="var(--theme-accent-light)" stop-opacity="0.75" />
        </linearGradient>
        <pattern id="arabesqueStarPattern_${displayName.replace(/[^a-z0-9]/gi, '')}" x="0" y="0" width="36" height="36" patternUnits="userSpaceOnUse">
          <path d="M18 0L22 14L36 18L22 22L18 36L14 22L0 18L14 14Z" fill="var(--theme-primary)" fill-opacity="0.03" />
          <circle cx="18" cy="18" r="4" stroke="var(--theme-accent)" stroke-opacity="0.06" stroke-width="0.8" fill="none" />
        </pattern>
      </defs>
      <rect width="324" height="204" fill="url(#arabesqueStarPattern_${displayName.replace(/[^a-z0-9]/gi, '')})" />
      <path d="M170 0C210 20 230 75 220 120C210 160 250 185 324 175V0H170Z" fill="url(#gradWave1_${displayName.replace(/[^a-z0-9]/gi, '')})" />
      <path d="M210 0C250 30 265 80 255 130C250 155 280 180 324 185V0H210Z" fill="url(#gradWave2_${displayName.replace(/[^a-z0-9]/gi, '')})" />
      <path d="M210 0C250 30 265 80 255 130C250 155 280 180 324 185" stroke="url(#gradGoldRibbon_${displayName.replace(/[^a-z0-9]/gi, '')})" stroke-width="1.5" fill="none" />
      <g transform="translate(305, 18) scale(0.6)" opacity="0.35">
        <path d="M0 -20L6 -6L20 0L6 6L0 20L-6 6L-20 0L-6 -6Z" fill="var(--theme-accent)" />
        <circle cx="0" cy="0" r="10" stroke="var(--theme-primary)" stroke-width="1.5" fill="none" />
      </g>
    </svg>
  `;

  // HTML Template Mode 1: Ornamen Hijau/Emas
  if (cardTemplate === 'classic') {
    return `
      <div class="id-card-element template-classic template-image-classic id-card-front card front">
        <img src="/kartu-santri-template.png" alt="" class="id-card-classic-bg-img" crossorigin="anonymous" />
        <div class="id-card-classic-logo-container">
          <img src="/logo-ict.png" alt="Logo" class="id-card-classic-logo-img" />
        </div>

        <div class="id-card-classic-header">
          <span class="id-card-eyebrow">PONPES ISLAMIC CENTRE AT-TAUHID</span>
          <span class="id-card-institution-title ${fullInstitutionName.length > 25 ? 'long-title' : ''}">
            ${fullInstitutionName}
          </span>
          <span class="id-card-sub-header">PANGKALPINANG • BANGKA BELITUNG</span>
        </div>

        <div class="id-card-classic-qr-container">
          <div class="id-card-qr-frame">
            <img src="${qrDataUrl}" alt="QR Code" />
          </div>
        </div>

        <div class="id-card-classic-info">
          <span class="id-card-data-label">NAMA SANTRI</span>
          <div style="display: block; width: 100%; margin-bottom: 3px; border-bottom: 1.5px solid #d97706; padding-bottom: 2px;">
            <span class="id-card-name-val name" style="display: block; font-weight: 800; font-size: 10.5px; line-height: 1.25;">${displayName}</span>
          </div>

          <div class="id-card-data-row">
            <span class="id-card-field-tag">${nisLabel}</span>
            <span class="id-card-colon">:</span>
            <span class="id-card-mono-val">${nisOrCode || '-'}</span>
          </div>

          <div class="id-card-data-row">
            <span class="id-card-field-tag">KELAS</span>
            <span class="id-card-colon">:</span>
            <span class="id-card-mono-val">${displayClassName}</span>
          </div>

          ${idSantri ? `
          <div class="id-card-data-row">
            <span class="id-card-field-tag">ID SANTRI</span>
            <span class="id-card-colon">:</span>
            <span class="id-card-mono-val">${idSantri}</span>
          </div>
          ` : ''}
        </div>

        <div class="id-card-classic-footer">
          <table style="width: 100%; height: 100%; border-collapse: collapse; border-spacing: 0; border: none; padding: 0; margin: 0;">
            <tbody>
              <tr style="height: 100%;">
                <td style="vertical-align: middle; text-align: left; padding: 0; line-height: 1;">
                  <span class="id-card-footer-text-l" style="display: inline-flex; align-items: center; gap: 3px; line-height: 1;">
                    <svg xmlns="http://www.w3.org/2000/svg" style="width: 10px; height: 10px; color: #fde047; display: inline-block; vertical-align: middle;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                      <path d="m9 12 2 2 4-4" />
                    </svg>
                    <span style="display: inline-block; vertical-align: middle; line-height: 1;">KARTU IDENTITAS RESMI SANTRI</span>
                  </span>
                </td>
                <td style="vertical-align: middle; text-align: right; padding: 0; line-height: 1;">
                  <span class="id-card-footer-text-r" style="display: inline-block; vertical-align: middle; line-height: 1;">TP ${academicYear}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // HTML Template Mode 2: Gelombang Biru (Kartu santri2.png)
  if (cardTemplate === 'classic2') {
    return `
      <div class="id-card-element template-classic template-image-classic id-card-front card front">
        <img src="/kartu-santri2-template.png" alt="" class="id-card-classic-bg-img" crossorigin="anonymous" />
        <div class="id-card-classic2-logo-container">
          <img src="/logo-ict.png" alt="Logo" class="id-card-classic2-logo-img" />
        </div>

        <div class="id-card-classic2-header">
          <span class="id-card-classic2-eyebrow">PONPES ISLAMIC CENTRE AT-TAUHID</span>
          <span class="id-card-classic2-institution ${fullInstitutionName.length > 25 ? 'long-title' : ''}">
            ${fullInstitutionName}
          </span>
          <span class="id-card-classic2-sub">PANGKALPINANG • BANGKA BELITUNG</span>
        </div>

        <div class="id-card-classic2-qr-container">
          <div class="id-card-classic2-qr-frame">
            <img src="${qrDataUrl}" alt="QR Code" />
          </div>
        </div>

        <div class="id-card-classic2-info">
          <span class="id-card-data-label">NAMA SANTRI</span>
          <div style="display: block; width: 100%; margin-bottom: 3px; border-bottom: 1.5px solid #0284c7; padding-bottom: 2px;">
            <span class="id-card-name-val name" style="display: block; font-weight: 800; font-size: 10.5px; line-height: 1.25;">${displayName}</span>
          </div>

          <div class="id-card-data-row">
            <span class="id-card-field-tag">${nisLabel}</span>
            <span class="id-card-colon">:</span>
            <span class="id-card-mono-val">${nisOrCode || '-'}</span>
          </div>

          <div class="id-card-data-row">
            <span class="id-card-field-tag">KELAS</span>
            <span class="id-card-colon">:</span>
            <span class="id-card-mono-val">${displayClassName}</span>
          </div>

          ${idSantri ? `
          <div class="id-card-data-row">
            <span class="id-card-field-tag">ID SANTRI</span>
            <span class="id-card-colon">:</span>
            <span class="id-card-mono-val">${idSantri}</span>
          </div>
          ` : ''}
        </div>

        <div class="id-card-classic2-footer">
          <table style="width: 100%; height: 100%; border-collapse: collapse; border-spacing: 0; border: none; padding: 0; margin: 0;">
            <tbody>
              <tr style="height: 100%;">
                <td style="vertical-align: middle; text-align: left; padding: 0; line-height: 1;">
                  <span class="id-card-classic2-footer-text-l" style="display: inline-flex; align-items: center; gap: 3px; line-height: 1;">
                    <svg xmlns="http://www.w3.org/2000/svg" style="width: 8px; height: 8px; color: #38bdf8; display: inline-block; vertical-align: middle;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                      <path d="m9 12 2 2 4-4" />
                    </svg>
                    <span style="display: inline-block; vertical-align: middle; line-height: 1;">KARTU IDENTITAS RESMI SANTRI</span>
                  </span>
                </td>
                <td style="vertical-align: middle; text-align: right; padding: 0; line-height: 1;">
                  <span class="id-card-classic2-footer-text-r" style="display: inline-block; vertical-align: middle; line-height: 1;">TP ${academicYear}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // HTML Template Mode 3: Gelombang Hijau + Hexagon
  if (cardTemplate === 'classic3') {
    return `
      <div class="id-card-element template-classic template-image-classic id-card-front card front">
        <img src="/kartu-santri3-template.png" alt="" class="id-card-classic-bg-img" crossorigin="anonymous" />
        <div class="id-card-classic3-logo-container">
          <img src="/logo-ict.png" alt="Logo" class="id-card-classic3-logo-img" />
        </div>

        <div class="id-card-classic3-header">
          <span class="id-card-classic3-eyebrow">PONPES ISLAMIC CENTRE AT-TAUHID</span>
          <span class="id-card-classic3-institution ${fullInstitutionName.length > 25 ? 'long-title' : ''}">
            ${fullInstitutionName}
          </span>
          <span class="id-card-classic3-sub">PANGKALPINANG • BANGKA BELITUNG</span>
        </div>

        <div class="id-card-classic3-qr-container">
          <div class="id-card-classic3-qr-frame">
            <img src="${qrDataUrl}" alt="QR Code" />
          </div>
        </div>

        <div class="id-card-classic3-info">
          <span class="id-card-data-label">NAMA SANTRI</span>
          <div style="display: block; width: 100%; margin-bottom: 3px; border-bottom: 1.5px dotted #52b788; padding-bottom: 2px;">
            <span class="id-card-name-val name" style="display: block; font-weight: 800; font-size: 10.5px; line-height: 1.25;">${displayName}</span>
          </div>

          <div class="id-card-data-row">
            <span class="id-card-field-tag">${nisLabel}</span>
            <span class="id-card-colon">:</span>
            <span class="id-card-mono-val">${nisOrCode || '-'}</span>
          </div>

          <div class="id-card-data-row">
            <span class="id-card-field-tag">KELAS</span>
            <span class="id-card-colon">:</span>
            <span class="id-card-mono-val">${displayClassName}</span>
          </div>

          ${idSantri ? `
          <div class="id-card-data-row">
            <span class="id-card-field-tag">ID SANTRI</span>
            <span class="id-card-colon">:</span>
            <span class="id-card-mono-val">${idSantri}</span>
          </div>
          ` : ''}
        </div>

        <div class="id-card-classic3-footer">
          <table style="width: 100%; height: 100%; border-collapse: collapse; border-spacing: 0; border: none; padding: 0; margin: 0;">
            <tbody>
              <tr style="height: 100%;">
                <td style="vertical-align: middle; text-align: left; padding: 0; line-height: 1;">
                  <span class="id-card-classic3-footer-text-l" style="display: inline-flex; align-items: center; gap: 3px; line-height: 1;">
                    <svg xmlns="http://www.w3.org/2000/svg" style="width: 10px; height: 10px; color: #2d6a4f; display: inline-block; vertical-align: middle;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="m9 12 2 2 4-4" />
                    </svg>
                    <span style="display: inline-block; vertical-align: middle; line-height: 1;">KARTU IDENTITAS RESMI SANTRI</span>
                  </span>
                </td>
                <td style="vertical-align: middle; text-align: right; padding: 0; line-height: 1;">
                  <span class="id-card-classic3-footer-text-r" style="display: inline-block; vertical-align: middle; line-height: 1;">TP ${academicYear}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // HTML Template Mode 4: Biru Navy Modern Diagonal
  if (cardTemplate === 'classic4') {
    return `
      <div class="id-card-element template-classic template-image-classic id-card-front card front">
        <img src="/kartu-santri4-template.png" alt="" class="id-card-classic-bg-img" crossorigin="anonymous" />
        <div class="id-card-classic4-logo-container">
          <img src="/logo-ict.png" alt="Logo" class="id-card-classic4-logo-img" />
        </div>

        <div class="id-card-classic4-header">
          <span class="id-card-classic4-eyebrow">PONPES ISLAMIC CENTRE AT-TAUHID</span>
          <span class="id-card-classic4-institution ${fullInstitutionName.length > 25 ? 'long-title' : ''}">
            ${fullInstitutionName}
          </span>
          <span class="id-card-classic4-sub">PANGKALPINANG • BANGKA BELITUNG</span>
          <div class="id-card-classic4-divider"></div>
        </div>

        <div class="id-card-classic4-qr-container">
          <div class="id-card-classic4-qr-frame">
            <img src="${qrDataUrl}" alt="QR Code" />
          </div>
        </div>

        <div class="id-card-classic4-info">
          <span class="id-card-data-label">NAMA SANTRI</span>
          <div style="display: block; width: 100%; margin-bottom: 3px; border-bottom: 1.5px solid #3b82f6; padding-bottom: 2px;">
            <span class="id-card-name-val name" style="display: block; font-weight: 800; font-size: 10.5px; line-height: 1.25;">${displayName}</span>
          </div>

          <div class="id-card-data-row" style="margin-top: 4px;">
            <span class="id-card-field-tag">${nisLabel}</span>
            <span class="id-card-colon">:</span>
            <span class="id-card-mono-val">${nisOrCode || '-'}</span>
          </div>

          <div class="id-card-data-row">
            <span class="id-card-field-tag">KELAS</span>
            <span class="id-card-colon">:</span>
            <span class="id-card-mono-val">${displayClassName}</span>
          </div>

          ${idSantri ? `
          <div class="id-card-data-row">
            <span class="id-card-field-tag">ID SANTRI</span>
            <span class="id-card-colon">:</span>
            <span class="id-card-mono-val">${idSantri}</span>
          </div>
          ` : ''}
        </div>

        <div class="id-card-classic4-footer" style="padding: 0 14px;">
          <table style="width: 100%; height: 100%; border-collapse: collapse; border-spacing: 0; border: none; padding: 0; margin: 0;">
            <tbody>
              <tr style="height: 100%;">
                <td style="vertical-align: middle; text-align: left; padding: 0; line-height: 1;">
                  <span class="id-card-classic4-footer-text-l" style="display: inline-flex; align-items: center; gap: 3px; line-height: 1;">
                    <svg xmlns="http://www.w3.org/2000/svg" style="width: 8px; height: 8px; color: #bfdbfe; display: inline-block; vertical-align: middle;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="m9 12 2 2 4-4" />
                    </svg>
                    <span style="display: inline-block; vertical-align: middle; line-height: 1;">KARTU IDENTITAS RESMI SANTRI</span>
                  </span>
                </td>
                <td style="vertical-align: middle; text-align: right; padding: 0; line-height: 1;">
                  <span class="id-card-classic4-footer-text-r" style="display: inline-block; vertical-align: middle; line-height: 1;">TP ${academicYear}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // Modern Wave Layout HTML (QR Kanan)
  if (cardLayout === 'modern-wave') {
    return `
      <div class="id-card-element ${themeClass} layout-modern-wave id-card-front card front">
        <div class="id-card-lattice"></div>
        ${vectorSvgHtml}
        <img src="/logo-ict.png" alt="" class="id-card-watermark" />

        <div class="id-card-front-content">
          <div class="id-card-header-row">
            <img src="/logo-ict.png" alt="Logo ICT" class="id-card-logo-natural" />
            <div class="id-card-header-texts">
              <span class="id-card-eyebrow">PONPES ISLAMIC CENTRE AT-TAUHID</span>
              <span class="id-card-institution-title ${fullInstitutionName.length > 25 ? 'long-title' : ''}">
                ${fullInstitutionName}
              </span>
              <span class="id-card-sub-header">PANGKALPINANG • BANGKA BELITUNG</span>
            </div>
          </div>

          <div class="id-card-body-area">
            <div class="id-card-student-data">
              <span class="id-card-data-label">NAMA SANTRI</span>
              <div style="display: block; width: 100%; margin-bottom: 3px; border-bottom: 1.5px dotted var(--theme-accent, #d97706); padding-bottom: 2px;">
                <span class="id-card-name-val name">${displayName}</span>
              </div>

              <div class="id-card-data-row">
                <span class="id-card-field-tag">${nisLabel}</span>
                <span class="id-card-colon">:</span>
                <span class="id-card-mono-val">${nisOrCode || '-'}</span>
              </div>

              <div class="id-card-data-row">
                <span class="id-card-field-tag">KELAS</span>
                <span class="id-card-colon">:</span>
                <span class="id-card-mono-val">${displayClassName}</span>
              </div>

              ${idSantri ? `
              <div class="id-card-data-row">
                <span class="id-card-field-tag">ID SANTRI</span>
                <span class="id-card-colon">:</span>
                <span class="id-card-mono-val">${idSantri}</span>
              </div>
              ` : ''}
            </div>

            <div class="id-card-qr-section">
              <div class="id-card-qr-frame">
                <img src="${qrDataUrl}" alt="QR Code" />
              </div>
            </div>
          </div>

          <div class="id-card-solid-footer">
            <table style="width: 100%; height: 100%; border-collapse: collapse; border-spacing: 0; border: none; padding: 0; margin: 0;">
              <tbody>
                <tr style="height: 100%;">
                  <td style="vertical-align: middle; text-align: left; padding: 0; line-height: 1;">
                    <span class="id-card-footer-text-l" style="display: inline-flex; align-items: center; gap: 4px; line-height: 1;">
                      <svg xmlns="http://www.w3.org/2000/svg" class="id-card-footer-shield-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="display: inline-block; vertical-align: middle;">
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                        <path d="m9 12 2 2 4-4"></path>
                      </svg>
                      <span style="display: inline-block; vertical-align: middle; line-height: 1;">KARTU IDENTITAS RESMI SANTRI</span>
                    </span>
                  </td>
                  <td style="vertical-align: middle; text-align: right; padding: 0; line-height: 1;">
                    <span class="id-card-footer-text-r" style="display: inline-block; vertical-align: middle; line-height: 1;">TP ${academicYear}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  // Classic Ribbon Layout HTML (QR Kiri)
  if (cardLayout === 'classic-ribbon') {
    return `
      <div class="id-card-element ${themeClass} layout-classic-ribbon id-card-front card front">
        <div class="id-card-lattice"></div>
        ${vectorSvgHtml}
        <img src="/logo-ict.png" alt="" class="id-card-watermark" />

        <div class="id-card-front-content">
          <div class="id-card-header-row">
            <img src="/logo-ict.png" alt="Logo ICT" class="id-card-logo-natural" />
            <div class="id-card-header-texts">
              <span class="id-card-eyebrow">PONPES ISLAMIC CENTRE AT-TAUHID</span>
              <span class="id-card-institution-title ${fullInstitutionName.length > 25 ? 'long-title' : ''}">
                ${fullInstitutionName}
              </span>
              <span class="id-card-sub-header">PANGKALPINANG • BANGKA BELITUNG</span>
            </div>
          </div>

          <div class="id-card-body-area">
            <div class="id-card-student-data">
              <span class="id-card-data-label">NAMA SANTRI</span>
              <div style="display: block; width: 100%; margin-bottom: 3px; border-bottom: 1.5px dotted var(--theme-accent, #d97706); padding-bottom: 2px;">
                <span class="id-card-name-val name">${displayName}</span>
              </div>

              <div class="id-card-data-row">
                <span class="id-card-field-tag">${nisLabel}</span>
                <span class="id-card-colon">:</span>
                <span class="id-card-mono-val">${nisOrCode || '-'}</span>
              </div>

              <div class="id-card-data-row">
                <span class="id-card-field-tag">KELAS</span>
                <span class="id-card-colon">:</span>
                <span class="id-card-mono-val">${displayClassName}</span>
              </div>

              ${idSantri ? `
              <div class="id-card-data-row">
                <span class="id-card-field-tag">ID SANTRI</span>
                <span class="id-card-colon">:</span>
                <span class="id-card-mono-val">${idSantri}</span>
              </div>
              ` : ''}
            </div>

            <div class="id-card-qr-section">
              <div class="id-card-qr-frame">
                <img src="${qrDataUrl}" alt="QR Code" />
              </div>
            </div>
          </div>

          <div class="id-card-solid-footer">
            <table style="width: 100%; height: 100%; border-collapse: collapse; border-spacing: 0; border: none; padding: 0; margin: 0;">
              <tbody>
                <tr style="height: 100%;">
                  <td style="vertical-align: middle; text-align: left; padding: 0; line-height: 1;">
                    <span class="id-card-footer-text-l" style="display: inline-flex; align-items: center; gap: 4px; line-height: 1;">
                      <svg xmlns="http://www.w3.org/2000/svg" class="id-card-footer-shield-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="display: inline-block; vertical-align: middle;">
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                        <path d="m9 12 2 2 4-4"></path>
                      </svg>
                      <span style="display: inline-block; vertical-align: middle; line-height: 1;">KARTU IDENTITAS RESMI SANTRI</span>
                    </span>
                  </td>
                  <td style="vertical-align: middle; text-align: right; padding: 0; line-height: 1;">
                    <span class="id-card-footer-text-r" style="display: inline-block; vertical-align: middle; line-height: 1;">TP ${academicYear}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  // Executive Banner Layout HTML
  return `
    <div class="id-card-element ${themeClass} layout-executive-banner id-card-front card front">
      <div class="id-card-lattice"></div>
      ${vectorSvgHtml}

      <div class="id-card-front-header">
        <img src="/logo-ict.png" alt="Logo" class="id-card-logo-natural" style="width: 34px; height: 34px; object-fit: contain; flex-shrink: 0;" />
        <div class="id-card-header-texts">
          <span class="id-card-eyebrow">
            PONPES ISLAMIC CENTRE AT-TAUHID
          </span>
          <span class="id-card-institution-title ${fullInstitutionName.length > 25 ? 'long-title' : ''}">
            ${fullInstitutionName}
          </span>
          <span class="id-card-sub-header">
            PANGKALPINANG • BANGKA BELITUNG
          </span>
        </div>
      </div>
      <div class="id-card-header-gold-bar"></div>

      <div class="id-card-front-body">
        <div style="flex: 1; min-width: 0; text-align: left;">
          <span class="id-card-data-label">NAMA SANTRI</span>
          <div style="display: block; width: 100%; margin-bottom: 3px; border-bottom: 1.5px dotted var(--theme-accent, #d97706); padding-bottom: 2px;">
            <span class="id-card-name-val name">${displayName}</span>
          </div>

          <div class="id-card-data-row">
            <span class="id-card-field-tag">${nisLabel}</span>
            <span class="id-card-colon">:</span>
            <span class="id-card-mono-val">${nisOrCode || '-'}</span>
          </div>

          <div class="id-card-data-row">
            <span class="id-card-field-tag">KELAS</span>
            <span class="id-card-colon">:</span>
            <span class="id-card-mono-val">${displayClassName}</span>
          </div>

          ${idSantri ? `
          <div class="id-card-data-row">
            <span class="id-card-field-tag">ID SANTRI</span>
            <span class="id-card-colon">:</span>
            <span class="id-card-mono-val">${idSantri}</span>
          </div>
          ` : ''}
        </div>

        <div class="id-card-qr-section">
          <div class="id-card-qr-frame">
            <img src="${qrDataUrl}" alt="QR Code" />
          </div>
        </div>
      </div>

      <div class="id-card-front-footer">
        <table style="width: 100%; height: 100%; border-collapse: collapse; border-spacing: 0; border: none; padding: 0; margin: 0;">
          <tbody>
            <tr style="height: 100%;">
              <td style="vertical-align: middle; text-align: left; padding: 0; line-height: 1;">
                <span style="font-size: 5.5px; font-weight: 800; color: var(--theme-primary); line-height: 1; display: inline-block; vertical-align: middle;">
                  KARTU IDENTITAS RESMI SANTRI
                </span>
              </td>
              <td style="vertical-align: middle; text-align: right; padding: 0; line-height: 1;">
                <span style="font-size: 5.5px; font-weight: 800; color: var(--theme-accent); line-height: 1; display: inline-block; vertical-align: middle;">
                  TP ${academicYear}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `;
};
