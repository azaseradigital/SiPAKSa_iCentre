import React from 'react';
import { CardColorTheme, CardLayout, CardOrientation } from '@/utils/studentCardThemes';
import '@/styles/student-card.css';

interface StudentCardBackProps {
  cardIdCode?: string;
  websiteUrl?: string;
  whatsappNumber?: string;
  colorTheme?: CardColorTheme;
  cardLayout?: CardLayout;
  cardTemplate?: 'vector' | 'classic' | 'classic2' | 'classic3' | 'classic4' | 'modern';
  orientation?: CardOrientation;
}

// Rich vector background component for back card
const BackCardVectorBackground: React.FC = () => (
  <svg className="id-card-wave-decoration" viewBox="0 0 324 204" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="gradWaveBack1" x1="160" y1="0" x2="324" y2="204" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="var(--theme-primary)" stopOpacity="0.08" />
        <stop offset="100%" stopColor="var(--theme-primary-deep)" stopOpacity="0.18" />
      </linearGradient>
      <linearGradient id="gradWaveBack2" x1="200" y1="0" x2="324" y2="160" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="var(--theme-accent)" stopOpacity="0.12" />
        <stop offset="100%" stopColor="var(--theme-accent-light)" stopOpacity="0.06" />
      </linearGradient>
      <pattern id="arabesqueBackPattern" x="0" y="0" width="36" height="36" patternUnits="userSpaceOnUse">
        <path d="M18 0L22 14L36 18L22 22L18 36L14 22L0 18L14 14Z" fill="var(--theme-primary)" fillOpacity="0.025" />
      </pattern>
    </defs>

    <rect width="324" height="204" fill="url(#arabesqueBackPattern)" />
    <path d="M170 0C210 20 230 75 220 120C210 160 250 185 324 175V0H170Z" fill="url(#gradWaveBack1)" />
    <path d="M210 0C250 30 265 80 255 130C250 155 280 180 324 185V0H210Z" fill="url(#gradWaveBack2)" />
  </svg>
);

export const StudentCardBack: React.FC<StudentCardBackProps> = ({
  cardIdCode = 'IC-SMP-2026-0001',
  websiteUrl = 'https://ic-attauhid.ponpes.id/',
  whatsappNumber = '085268680049',
  colorTheme = 'emerald-gold',
  cardLayout = 'modern-wave',
  cardTemplate = 'vector',
  orientation = 'landscape',
}) => {
  const themeClass = `theme-${colorTheme}`;

  // PORTRAIT MODE BACK
  if (orientation === 'portrait') {
    return (
      <div className={`id-card-element ${themeClass} orientation-portrait id-card-back`}>
        <div className="id-card-lattice" />
        <img src="/logo-ict.png" alt="" className="id-card-watermark" style={{ width: 100, height: 100, opacity: 0.05 }} />

        <div className="id-card-portrait-content">
          <div className="id-card-portrait-back-header">
            <img src="/logo-ict.png" alt="Logo" className="id-card-portrait-logo" style={{ width: 26, height: 26, marginBottom: 2 }} />
            <div className="id-card-portrait-back-title">TATA TERTIB &amp; KETENTUAN</div>
            <div className="id-card-portrait-back-sub">PONPES ISLAMIC CENTRE AT-TAUHID</div>
          </div>

          <ul className="id-card-portrait-rules">
            <li className="id-card-portrait-rule-item">
              <span className="id-card-portrait-rule-icon">✔</span>
              <span>Kartu pengenal resmi santri Ponpes Islamic Centre At-Tauhid.</span>
            </li>
            <li className="id-card-portrait-rule-item">
              <span className="id-card-portrait-rule-icon">✔</span>
              <span>Wajib dibawa saat KBM, halaqoh tahfizh, dan presensi pondok.</span>
            </li>
            <li className="id-card-portrait-rule-item">
              <span className="id-card-portrait-rule-icon">✔</span>
              <span>Wajib menjaga kartu dari kerusakan, coretan, atau kehilangan.</span>
            </li>
            <li className="id-card-portrait-rule-item">
              <span className="id-card-portrait-rule-icon">✔</span>
              <span>Dilarang keras memindahtangankan kartu kepada santri lain.</span>
            </li>
            <li className="id-card-portrait-rule-item">
              <span className="id-card-portrait-rule-icon">✔</span>
              <span>Bila menemukan kartu ini, harap hubungi pengurus pesantren.</span>
            </li>
          </ul>

          <div style={{ padding: '0 8px 6px', textAlign: 'center' }}>
            <div style={{ fontSize: '5.2px', color: 'var(--theme-text-muted, #64748b)', borderTop: '1px dashed #cbd5e1', paddingTop: '3px', marginBottom: '2px' }}>
              🌐 {websiteUrl.replace(/^https?:\/\//, '')} • 📱 {whatsappNumber}
            </div>
            <div style={{ fontSize: '5.8px', fontWeight: 800, color: 'var(--theme-primary, #064e3b)' }}>
              ID: {cardIdCode}
            </div>
          </div>

          <div className="id-card-portrait-footer">
            <span>ISLAMIC CENTRE AT-TAUHID</span>
            <span>DISIPLIN &amp; BERADAB</span>
          </div>
        </div>
      </div>
    );
  }

  // Image Template Mode (kartu santri.png)
  if (cardTemplate === 'classic') {
    return (
      <div className="id-card-element template-classic template-image-classic id-card-back">
        <img src="/kartu-santri-template.png" alt="" className="id-card-classic-bg-img" crossOrigin="anonymous" />

        {/* Circular Logo on Top Left */}
        <div className="id-card-classic-logo-container">
          <img src="/logo-ict.png" alt="Logo" className="id-card-classic-logo-img" />
        </div>

        {/* Header next to Logo */}
        <div className="id-card-classic-back-header">
          <div className="id-card-classic-back-title">TATA TERTIB & KETENTUAN KARTU</div>
          <div className="id-card-classic-back-sub">PONPES ISLAMIC CENTRE AT-TAUHID BANGKA BELITUNG</div>
        </div>

        {/* Body Area */}
        <div className="id-card-classic-back-body">
          <div className="id-card-classic-back-rules-col">
            <ul className="id-card-classic-rules-list">
              <li className="id-card-classic-rules-item">
                <div className="id-card-classic-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <span>Identitas resmi santri Ponpes Islamic Centre At-Tauhid.</span>
              </li>
              <li className="id-card-classic-rules-item">
                <div className="id-card-classic-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <span>Wajib dibawa saat berkegiatan di lingkungan pesantren.</span>
              </li>
              <li className="id-card-classic-rules-item">
                <div className="id-card-classic-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <span>Wajib menjaga kartu dari kerusakan atau kehilangan.</span>
              </li>
              <li className="id-card-classic-rules-item">
                <div className="id-card-classic-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <span>Bila menemukan kartu ini, mohon hubungi pihak pondok.</span>
              </li>
              <li className="id-card-classic-rules-item">
                <div className="id-card-classic-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <span>Tidak memindahtangankan kartu kepada orang lain.</span>
              </li>
            </ul>
          </div>

          <div className="id-card-classic-back-verify">
            <div className="id-card-classic-verify-title">VERIFIKASI</div>

            <div className="id-card-classic-phone-frame">
              <svg viewBox="0 0 48 72" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', height: '100%' }}>
                <rect x="2" y="2" width="44" height="68" rx="8" stroke="white" strokeWidth="2.5" />
                <line x1="18" y1="6" x2="30" y2="6" stroke="white" strokeWidth="2" strokeLinecap="round" />
                <g stroke="white" strokeWidth="2">
                  <rect x="12" y="16" width="24" height="24" rx="2" strokeDasharray="4 2" />
                  <rect x="16" y="20" width="6" height="6" fill="white" />
                  <rect x="26" y="20" width="6" height="6" fill="white" />
                  <rect x="16" y="30" width="6" height="6" fill="white" />
                  <rect x="26" y="30" width="4" height="4" fill="white" />
                </g>
                <line x1="16" y1="52" x2="32" y2="52" stroke="white" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        {/* Footer on Dark Green Bar */}
        <div className="id-card-classic-footer">
          <div className="id-card-back-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" className="id-card-back-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="12" cy="12" r="10" />
              <line x1="2" y1="12" x2="22" y2="12" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
            <div className="id-card-back-footer-text-box">
              <span className="id-card-back-footer-label">WEBSITE</span>
              <span className="id-card-back-footer-val">{websiteUrl}</span>
            </div>
          </div>

          <div className="id-card-back-footer-divider" />

          <div className="id-card-back-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" className="id-card-back-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
            <div className="id-card-back-footer-text-box">
              <span className="id-card-back-footer-label">WHATSAPP</span>
              <span className="id-card-back-footer-val">{whatsappNumber}</span>
            </div>
          </div>

          <div className="id-card-back-footer-divider" />

          <div className="id-card-back-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" className="id-card-back-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            <div className="id-card-back-footer-text-box">
              <span className="id-card-back-footer-label">ID KARTU</span>
              <span className="id-card-back-footer-val">{cardIdCode}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Image Template Mode 2: Gelombang Biru (Kartu santri2.png)
  if (cardTemplate === 'classic2') {
    return (
      <div className="id-card-element template-classic template-image-classic id-card-back">
        <img src="/kartu-santri2-template.png" alt="" className="id-card-classic-bg-img" crossOrigin="anonymous" />

        <div className="id-card-classic2-logo-container">
          <img src="/logo-ict.png" alt="Logo" className="id-card-classic2-logo-img" />
        </div>

        <div className="id-card-classic2-back-header">
          <div className="id-card-classic2-back-title">TATA TERTIB & KETENTUAN KARTU</div>
          <div className="id-card-classic2-back-sub">PONPES ISLAMIC CENTRE AT-TAUHID BANGKA BELITUNG</div>
        </div>

        <div className="id-card-classic2-back-body">
          <div className="id-card-classic2-back-rules-col">
            <ul className="id-card-classic2-rules-list">
              <li className="id-card-classic2-rules-item">
                <div className="id-card-classic2-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <span>Identitas resmi santri Ponpes Islamic Centre At-Tauhid.</span>
              </li>
              <li className="id-card-classic2-rules-item">
                <div className="id-card-classic2-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <span>Wajib dibawa saat berkegiatan di lingkungan pesantren.</span>
              </li>
              <li className="id-card-classic2-rules-item">
                <div className="id-card-classic2-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <span>Wajib menjaga kartu dari kerusakan atau kehilangan.</span>
              </li>
              <li className="id-card-classic2-rules-item">
                <div className="id-card-classic2-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <span>Bila menemukan kartu ini, mohon hubungi pihak pondok.</span>
              </li>
              <li className="id-card-classic2-rules-item">
                <div className="id-card-classic2-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <span>Tidak memindahtangankan kartu kepada orang lain.</span>
              </li>
            </ul>
          </div>

          <div className="id-card-classic2-back-verify">
            <div className="id-card-classic2-verify-title">VERIFIKASI</div>

            <div className="id-card-classic-phone-frame">
              <svg viewBox="0 0 48 72" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', height: '100%' }}>
                <rect x="2" y="2" width="44" height="68" rx="8" stroke="white" strokeWidth="2.5" />
                <line x1="18" y1="6" x2="30" y2="6" stroke="white" strokeWidth="2" strokeLinecap="round" />
                <g stroke="white" strokeWidth="2">
                  <rect x="12" y="16" width="24" height="24" rx="2" strokeDasharray="4 2" />
                  <rect x="16" y="20" width="6" height="6" fill="white" />
                  <rect x="26" y="20" width="6" height="6" fill="white" />
                  <rect x="16" y="30" width="6" height="6" fill="white" />
                  <rect x="26" y="30" width="4" height="4" fill="white" />
                </g>
                <line x1="16" y1="52" x2="32" y2="52" stroke="white" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        <div className="id-card-classic2-back-footer">
          <div className="id-card-classic2-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" className="id-card-classic2-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="12" cy="12" r="10" />
              <line x1="2" y1="12" x2="22" y2="12" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
            <div className="id-card-classic2-footer-text-box">
              <span className="id-card-classic2-footer-label">WEB:</span>
              <span className="id-card-classic2-footer-val">{websiteUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')}</span>
            </div>
          </div>

          <div className="id-card-classic2-footer-divider" />

          <div className="id-card-classic2-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" className="id-card-classic2-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
            <div className="id-card-classic2-footer-text-box">
              <span className="id-card-classic2-footer-label">WA:</span>
              <span className="id-card-classic2-footer-val">{whatsappNumber}</span>
            </div>
          </div>

          <div className="id-card-classic2-footer-divider" />

          <div className="id-card-classic2-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" className="id-card-classic2-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            <div className="id-card-classic2-footer-text-box">
              <span className="id-card-classic2-footer-label">ID:</span>
              <span className="id-card-classic2-footer-val">{cardIdCode}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Image Template Mode 3: Gelombang Hijau + Hexagon Back Card
  if (cardTemplate === 'classic3') {
    return (
      <div className="id-card-element template-classic template-image-classic id-card-back">
        <img src="/kartu-santri3-template.png" alt="" className="id-card-classic-bg-img" crossOrigin="anonymous" />

        <div className="id-card-classic3-logo-container">
          <img src="/logo-ict.png" alt="Logo" className="id-card-classic3-logo-img" />
        </div>

        <div className="id-card-classic3-back-header">
          <div className="id-card-classic3-back-title">TATA TERTIB &amp; KETENTUAN KARTU</div>
          <div className="id-card-classic3-back-sub">PONPES ISLAMIC CENTRE AT-TAUHID BANGKA BELITUNG</div>
        </div>

        <div className="id-card-classic3-back-body">
          <div className="id-card-classic3-back-rules-col">
            <ul className="id-card-classic3-rules-list">
              {[
                'Identitas resmi santri Ponpes Islamic Centre At-Tauhid.',
                'Wajib dibawa saat berkegiatan di lingkungan pesantren.',
                'Wajib menjaga kartu dari kerusakan atau kehilangan.',
                'Bila menemukan kartu ini, mohon hubungi pihak pondok.',
                'Tidak memindahtangankan kartu kepada orang lain.',
              ].map((rule, i) => (
                <li key={i} className="id-card-classic3-rules-item">
                  <div className="id-card-classic3-rule-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </div>
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="id-card-classic3-back-verify">
            <div className="id-card-classic3-verify-title">VERIFIKASI</div>
            <div className="id-card-classic-phone-frame">
              <svg viewBox="0 0 48 72" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', height: '100%' }}>
                <rect x="2" y="2" width="44" height="68" rx="8" stroke="white" strokeWidth="2.5" />
                <line x1="18" y1="6" x2="30" y2="6" stroke="white" strokeWidth="2" strokeLinecap="round" />
                <g stroke="white" strokeWidth="2">
                  <rect x="12" y="16" width="24" height="24" rx="2" strokeDasharray="4 2" />
                  <rect x="16" y="20" width="6" height="6" fill="white" />
                  <rect x="26" y="20" width="6" height="6" fill="white" />
                  <rect x="16" y="30" width="6" height="6" fill="white" />
                  <rect x="26" y="30" width="4" height="4" fill="white" />
                </g>
                <line x1="16" y1="52" x2="32" y2="52" stroke="white" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        <div className="id-card-classic3-back-footer">
          <div className="id-card-classic3-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" className="id-card-classic3-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="12" cy="12" r="10" /><line x1="2" y1="12" x2="22" y2="12" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
            <div className="id-card-classic3-footer-text-box">
              <span className="id-card-classic3-footer-label">WEB:</span>
              <span className="id-card-classic3-footer-val">{websiteUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')}</span>
            </div>
          </div>
          <div className="id-card-classic3-footer-divider" />
          <div className="id-card-classic3-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" className="id-card-classic3-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
            <div className="id-card-classic3-footer-text-box">
              <span className="id-card-classic3-footer-label">WA:</span>
              <span className="id-card-classic3-footer-val">{whatsappNumber}</span>
            </div>
          </div>
          <div className="id-card-classic3-footer-divider" />
          <div className="id-card-classic3-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" className="id-card-classic3-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            <div className="id-card-classic3-footer-text-box">
              <span className="id-card-classic3-footer-label">ID:</span>
              <span className="id-card-classic3-footer-val">{cardIdCode}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Image Template Mode 4: Biru Navy Modern Diagonal Back Card
  if (cardTemplate === 'classic4') {
    return (
      <div className="id-card-element template-classic template-image-classic id-card-back">
        <img src="/kartu-santri4-template.png" alt="" className="id-card-classic-bg-img" crossOrigin="anonymous" />

        <div className="id-card-classic4-back-header">
          <div className="id-card-classic4-back-title">TATA TERTIB &amp; KETENTUAN KARTU</div>
          <div className="id-card-classic4-back-sub">PONPES ISLAMIC CENTRE AT-TAUHID BANGKA BELITUNG</div>
        </div>

        <div className="id-card-classic4-back-body">
          <div className="id-card-classic4-back-rules-col">
            <ul className="id-card-classic4-rules-list">
              {[
                'Identitas resmi santri Ponpes Islamic Centre At-Tauhid.',
                'Wajib dibawa saat berkegiatan di lingkungan pesantren.',
                'Wajib menjaga kartu dari kerusakan atau kehilangan.',
                'Bila menemukan kartu ini, mohon hubungi pihak pondok.',
                'Tidak memindahtangankan kartu kepada orang lain.',
              ].map((rule, i) => (
                <li key={i} className="id-card-classic4-rules-item">
                  <div className="id-card-classic4-rule-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </div>
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="id-card-classic4-back-verify">
            <div className="id-card-classic4-verify-title">VERIFIKASI</div>
            <div className="id-card-classic-phone-frame">
              <svg viewBox="0 0 48 72" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', height: '100%' }}>
                <rect x="2" y="2" width="44" height="68" rx="8" stroke="white" strokeWidth="2.5" />
                <line x1="18" y1="6" x2="30" y2="6" stroke="white" strokeWidth="2" strokeLinecap="round" />
                <g stroke="white" strokeWidth="2">
                  <rect x="12" y="16" width="24" height="24" rx="2" strokeDasharray="4 2" />
                  <rect x="16" y="20" width="6" height="6" fill="white" />
                  <rect x="26" y="20" width="6" height="6" fill="white" />
                  <rect x="16" y="30" width="6" height="6" fill="white" />
                  <rect x="26" y="30" width="4" height="4" fill="white" />
                </g>
                <line x1="16" y1="52" x2="32" y2="52" stroke="white" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        <div className="id-card-classic4-back-footer">
          <div className="id-card-classic4-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" className="id-card-classic4-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="12" cy="12" r="10" /><line x1="2" y1="12" x2="22" y2="12" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
            <div className="id-card-classic4-footer-text-box">
              <span className="id-card-classic4-footer-label">WEB:</span>
              <span className="id-card-classic4-footer-val">{websiteUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')}</span>
            </div>
          </div>
          <div className="id-card-classic4-footer-divider" />
          <div className="id-card-classic4-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" className="id-card-classic4-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
            <div className="id-card-classic4-footer-text-box">
              <span className="id-card-classic4-footer-label">WA:</span>
              <span className="id-card-classic4-footer-val">{whatsappNumber}</span>
            </div>
          </div>
          <div className="id-card-classic4-footer-divider" />
          <div className="id-card-classic4-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" className="id-card-classic4-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            <div className="id-card-classic4-footer-text-box">
              <span className="id-card-classic4-footer-label">ID:</span>
              <span className="id-card-classic4-footer-val">{cardIdCode}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Vector Theme Back Card (Compatible with all 10 themes & layouts)
  return (
    <div className={`id-card-element ${themeClass} id-card-back`}>
      <div className="id-card-lattice" />
      <BackCardVectorBackground />
      <img src="/logo-ict.png" alt="" className="id-card-watermark" />

      <div className="id-card-back-container">
        {/* Header */}
        <div className="id-card-back-header-row">
          <img src="/logo-ict.png" alt="Logo" className="id-card-back-logo-img" />
          <div className="id-card-back-header-title-box">
            <div className="id-card-back-title-main">TATA TERTIB & KETENTUAN KARTU</div>
            <div className="id-card-back-title-sub">PONPES ISLAMIC CENTRE AT-TAUHID BANGKA BELITUNG</div>
          </div>
        </div>

        {/* Rules & Verification */}
        <div className="id-card-back-body-grid">
          <div className="id-card-back-rules-col">
            <ul className="id-card-back-rules-list">
              <li className="id-card-back-rules-item">
                <div className="id-card-back-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <span>Identitas resmi santri Ponpes Islamic Centre At-Tauhid.</span>
              </li>
              <li className="id-card-back-rules-item">
                <div className="id-card-back-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <span>Wajib dibawa saat berkegiatan di lingkungan pesantren.</span>
              </li>
              <li className="id-card-back-rules-item">
                <div className="id-card-back-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <span>Wajib menjaga kartu dari kerusakan atau kehilangan.</span>
              </li>
              <li className="id-card-back-rules-item">
                <div className="id-card-back-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <span>Bila menemukan kartu ini, mohon hubungi pihak pondok.</span>
              </li>
              <li className="id-card-back-rules-item">
                <div className="id-card-back-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <span>Tidak memindahtangankan kartu kepada orang lain.</span>
              </li>
            </ul>
          </div>

          <div className="id-card-back-verify-box">
            <div className="id-card-back-verify-title">VERIFIKASI</div>

            <div className="id-card-back-phone-frame">
              <svg width="26" height="34" viewBox="0 0 48 72" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', height: '100%' }}>
                <rect x="2" y="2" width="44" height="68" rx="8" stroke="white" strokeWidth="2.5" />
                <line x1="18" y1="6" x2="30" y2="6" stroke="white" strokeWidth="2" strokeLinecap="round" />
                <g stroke="white" strokeWidth="2">
                  <rect x="12" y="16" width="24" height="24" rx="2" strokeDasharray="4 2" />
                  <rect x="16" y="20" width="6" height="6" fill="white" />
                  <rect x="26" y="20" width="6" height="6" fill="white" />
                  <rect x="16" y="30" width="6" height="6" fill="white" />
                  <rect x="26" y="30" width="4" height="4" fill="white" />
                </g>
                <line x1="16" y1="52" x2="32" y2="52" stroke="white" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="id-card-back-footer-bar">
          <div className="id-card-back-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" className="id-card-back-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="12" cy="12" r="10" />
              <line x1="2" y1="12" x2="22" y2="12" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
            <div className="id-card-back-footer-text-box">
              <span className="id-card-back-footer-label">WEBSITE</span>
              <span className="id-card-back-footer-val">{websiteUrl}</span>
            </div>
          </div>

          <div className="id-card-back-footer-divider" />

          <div className="id-card-back-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" className="id-card-back-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
            <div className="id-card-back-footer-text-box">
              <span className="id-card-back-footer-label">WHATSAPP</span>
              <span className="id-card-back-footer-val">{whatsappNumber}</span>
            </div>
          </div>

          <div className="id-card-back-footer-divider" />

          <div className="id-card-back-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" className="id-card-back-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            <div className="id-card-back-footer-text-box">
              <span className="id-card-back-footer-label">ID KARTU</span>
              <span className="id-card-back-footer-val">{cardIdCode}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const renderBackCardHtml = (
  cardIdCode: string = 'IC-SMP-2026-0001',
  websiteUrl: string = 'https://ic-attauhid.ponpes.id/',
  whatsappNumber: string = '085268680049',
  cardTemplate: 'vector' | 'classic' | 'classic2' | 'classic3' | 'classic4' | 'modern' = 'vector',
  colorTheme: CardColorTheme = 'emerald-gold',
  cardLayout: CardLayout = 'modern-wave',
  orientation: CardOrientation = 'landscape'
): string => {
  const themeClass = `theme-${colorTheme}`;

  // PORTRAIT MODE BACK HTML
  if (orientation === 'portrait') {
    return `
      <div class="id-card-element card back ${themeClass} orientation-portrait id-card-back">
        <div class="id-card-lattice"></div>
        <img src="/logo-ict.png" alt="" class="id-card-watermark" style="width: 100px; height: 100px; opacity: 0.05;" />

        <div class="id-card-portrait-content">
          <div class="id-card-portrait-back-header">
            <img src="/logo-ict.png" alt="Logo" class="id-card-portrait-logo" style="width: 26px; height: 26px; margin-bottom: 2px;" />
            <div class="id-card-portrait-back-title">TATA TERTIB &amp; KETENTUAN</div>
            <div class="id-card-portrait-back-sub">PONPES ISLAMIC CENTRE AT-TAUHID</div>
          </div>

          <ul class="id-card-portrait-rules">
            <li class="id-card-portrait-rule-item">
              <span class="id-card-portrait-rule-icon">✔</span>
              <span>Kartu pengenal resmi santri Ponpes Islamic Centre At-Tauhid.</span>
            </li>
            <li class="id-card-portrait-rule-item">
              <span class="id-card-portrait-rule-icon">✔</span>
              <span>Wajib dibawa saat KBM, halaqoh tahfizh, dan presensi pondok.</span>
            </li>
            <li class="id-card-portrait-rule-item">
              <span class="id-card-portrait-rule-icon">✔</span>
              <span>Wajib menjaga kartu dari kerusakan, coretan, atau kehilangan.</span>
            </li>
            <li class="id-card-portrait-rule-item">
              <span class="id-card-portrait-rule-icon">✔</span>
              <span>Dilarang keras memindahtangankan kartu kepada santri lain.</span>
            </li>
            <li class="id-card-portrait-rule-item">
              <span class="id-card-portrait-rule-icon">✔</span>
              <span>Bila menemukan kartu ini, harap hubungi pengurus pesantren.</span>
            </li>
          </ul>

          <div style="padding: 0 8px 6px; text-align: center;">
            <div style="font-size: 5.2px; color: var(--theme-text-muted, #64748b); border-top: 1px dashed #cbd5e1; padding-top: 3px; margin-bottom: 2px;">
              🌐 ${websiteUrl.replace(/^https?:\/\//, '')} • 📱 ${whatsappNumber}
            </div>
            <div style="font-size: 5.8px; font-weight: 800; color: var(--theme-primary, #064e3b);">
              ID: ${cardIdCode}
            </div>
          </div>

          <div class="id-card-portrait-footer">
            <span>ISLAMIC CENTRE AT-TAUHID</span>
            <span>DISIPLIN &amp; BERADAB</span>
          </div>
        </div>
      </div>
    `;
  }

  const backVectorSvgHtml = `
    <svg class="id-card-wave-decoration" viewBox="0 0 324 204" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="gradWaveBack1_${cardIdCode.replace(/[^a-z0-9]/gi, '')}" x1="160" y1="0" x2="324" y2="204" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="var(--theme-primary)" stop-opacity="0.08" />
          <stop offset="100%" stop-color="var(--theme-primary-deep)" stop-opacity="0.18" />
        </linearGradient>
        <linearGradient id="gradWaveBack2_${cardIdCode.replace(/[^a-z0-9]/gi, '')}" x1="200" y1="0" x2="324" y2="160" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="var(--theme-accent)" stop-opacity="0.12" />
          <stop offset="100%" stop-color="var(--theme-accent-light)" stop-opacity="0.06" />
        </linearGradient>
        <pattern id="arabesqueBackPattern_${cardIdCode.replace(/[^a-z0-9]/gi, '')}" x="0" y="0" width="36" height="36" patternUnits="userSpaceOnUse">
          <path d="M18 0L22 14L36 18L22 22L18 36L14 22L0 18L14 14Z" fill="var(--theme-primary)" fill-opacity="0.025" />
        </pattern>
      </defs>
      <rect width="324" height="204" fill="url(#arabesqueBackPattern_${cardIdCode.replace(/[^a-z0-9]/gi, '')})" />
      <path d="M170 0C210 20 230 75 220 120C210 160 250 185 324 175V0H170Z" fill="url(#gradWaveBack1_${cardIdCode.replace(/[^a-z0-9]/gi, '')})" />
      <path d="M210 0C250 30 265 80 255 130C250 155 280 180 324 185V0H210Z" fill="url(#gradWaveBack2_${cardIdCode.replace(/[^a-z0-9]/gi, '')})" />
    </svg>
  `;

  if (cardTemplate === 'classic') {
    return `
      <div class="id-card-element template-classic template-image-classic id-card-back card back">
        <img src="/kartu-santri-template.png" alt="" class="id-card-classic-bg-img" crossorigin="anonymous" />
        <div class="id-card-classic-logo-container">
          <img src="/logo-ict.png" alt="Logo" class="id-card-classic-logo-img" />
        </div>

        <div class="id-card-classic-back-header">
          <div class="id-card-classic-back-title">TATA TERTIB & KETENTUAN KARTU</div>
          <div class="id-card-classic-back-sub">PONPES ISLAMIC CENTRE AT-TAUHID BANGKA BELITUNG</div>
        </div>

        <div class="id-card-classic-back-body">
          <div class="id-card-classic-back-rules-col">
            <ul class="id-card-classic-rules-list">
              <li class="id-card-classic-rules-item">
                <div class="id-card-classic-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </div>
                <span>Identitas resmi santri Ponpes Islamic Centre At-Tauhid.</span>
              </li>
              <li class="id-card-classic-rules-item">
                <div class="id-card-classic-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </div>
                <span>Wajib dibawa saat berkegiatan di lingkungan pesantren.</span>
              </li>
              <li class="id-card-classic-rules-item">
                <div class="id-card-classic-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </div>
                <span>Wajib menjaga kartu dari kerusakan atau kehilangan.</span>
              </li>
              <li class="id-card-classic-rules-item">
                <div class="id-card-classic-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </div>
                <span>Bila menemukan kartu ini, mohon hubungi pihak pondok.</span>
              </li>
              <li class="id-card-classic-rules-item">
                <div class="id-card-classic-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </div>
                <span>Tidak memindahtangankan kartu kepada orang lain.</span>
              </li>
            </ul>
          </div>

          <div class="id-card-classic-back-verify">
            <div class="id-card-classic-verify-title">VERIFIKASI</div>

            <div class="id-card-classic-phone-frame">
              <svg viewBox="0 0 48 72" fill="none" xmlns="http://www.w3.org/2000/svg" style="width: 100%; height: 100%;">
                <rect x="2" y="2" width="44" height="68" rx="8" stroke="white" stroke-width="2.5"></rect>
                <line x1="18" y1="6" x2="30" y2="6" stroke="white" stroke-width="2" stroke-linecap="round"></line>
                <g stroke="white" stroke-width="2">
                  <rect x="12" y="16" width="24" height="24" rx="2" stroke-dasharray="4 2"></rect>
                  <rect x="16" y="20" width="6" height="6" fill="white"></rect>
                  <rect x="26" y="20" width="6" height="6" fill="white"></rect>
                  <rect x="16" y="30" width="6" height="6" fill="white"></rect>
                  <rect x="26" y="30" width="4" height="4" fill="white"></rect>
                </g>
                <line x1="16" y1="52" x2="32" y2="52" stroke="white" stroke-width="2" stroke-linecap="round"></line>
              </svg>
            </div>
          </div>
        </div>

        <div class="id-card-classic-footer">
          <div class="id-card-back-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" class="id-card-back-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="2" y1="12" x2="22" y2="12"></line>
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
            </svg>
            <div class="id-card-back-footer-text-box">
              <span class="id-card-back-footer-label">WEBSITE</span>
              <span class="id-card-back-footer-val">${websiteUrl}</span>
            </div>
          </div>

          <div class="id-card-back-footer-divider"></div>

          <div class="id-card-back-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" class="id-card-back-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
            </svg>
            <div class="id-card-back-footer-text-box">
              <span class="id-card-back-footer-label">WHATSAPP</span>
              <span class="id-card-back-footer-val">${whatsappNumber}</span>
            </div>
          </div>

          <div class="id-card-back-footer-divider"></div>

          <div class="id-card-back-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" class="id-card-back-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
            </svg>
            <div class="id-card-back-footer-text-box">
              <span class="id-card-back-footer-label">ID KARTU</span>
              <span class="id-card-back-footer-val">${cardIdCode}</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // Image Template Mode 2: Gelombang Biru (Kartu santri2.png)
  if (cardTemplate === 'classic2') {
    return `
      <div class="id-card-element template-classic template-image-classic id-card-back card back">
        <img src="/kartu-santri2-template.png" alt="" class="id-card-classic-bg-img" crossorigin="anonymous" />
        <div class="id-card-classic2-logo-container">
          <img src="/logo-ict.png" alt="Logo" class="id-card-classic2-logo-img" />
        </div>

        <div class="id-card-classic2-back-header">
          <div class="id-card-classic2-back-title">TATA TERTIB & KETENTUAN KARTU</div>
          <div class="id-card-classic2-back-sub">PONPES ISLAMIC CENTRE AT-TAUHID BANGKA BELITUNG</div>
        </div>

        <div class="id-card-classic2-back-body">
          <div class="id-card-classic2-back-rules-col">
            <ul class="id-card-classic2-rules-list">
              <li class="id-card-classic2-rules-item">
                <div class="id-card-classic2-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </div>
                <span>Identitas resmi santri Ponpes Islamic Centre At-Tauhid.</span>
              </li>
              <li class="id-card-classic2-rules-item">
                <div class="id-card-classic2-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </div>
                <span>Wajib dibawa saat berkegiatan di lingkungan pesantren.</span>
              </li>
              <li class="id-card-classic2-rules-item">
                <div class="id-card-classic2-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </div>
                <span>Wajib menjaga kartu dari kerusakan atau kehilangan.</span>
              </li>
              <li class="id-card-classic2-rules-item">
                <div class="id-card-classic2-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </div>
                <span>Bila menemukan kartu ini, mohon hubungi pihak pondok.</span>
              </li>
              <li class="id-card-classic2-rules-item">
                <div class="id-card-classic2-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </div>
                <span>Tidak memindahtangankan kartu kepada orang lain.</span>
              </li>
            </ul>
          </div>

          <div class="id-card-classic2-back-verify">
            <div class="id-card-classic2-verify-title">VERIFIKASI</div>

            <div class="id-card-classic-phone-frame">
              <svg viewBox="0 0 48 72" fill="none" xmlns="http://www.w3.org/2000/svg" style="width: 100%; height: 100%;">
                <rect x="2" y="2" width="44" height="68" rx="8" stroke="white" stroke-width="2.5"></rect>
                <line x1="18" y1="6" x2="30" y2="6" stroke="white" stroke-width="2" stroke-linecap="round"></line>
                <g stroke="white" stroke-width="2">
                  <rect x="12" y="16" width="24" height="24" rx="2" stroke-dasharray="4 2"></rect>
                  <rect x="16" y="20" width="6" height="6" fill="white"></rect>
                  <rect x="26" y="20" width="6" height="6" fill="white"></rect>
                  <rect x="16" y="30" width="6" height="6" fill="white"></rect>
                  <rect x="26" y="30" width="4" height="4" fill="white"></rect>
                </g>
                <line x1="16" y1="52" x2="32" y2="52" stroke="white" stroke-width="2" stroke-linecap="round"></line>
              </svg>
            </div>
          </div>
        </div>

        <div class="id-card-classic2-back-footer">
          <div class="id-card-classic2-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" class="id-card-classic2-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="2" y1="12" x2="22" y2="12"></line>
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
            </svg>
            <div class="id-card-classic2-footer-text-box">
              <span class="id-card-classic2-footer-label">WEB:</span>
              <span class="id-card-classic2-footer-val">${websiteUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')}</span>
            </div>
          </div>

          <div class="id-card-classic2-footer-divider"></div>

          <div class="id-card-classic2-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" class="id-card-classic2-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
            </svg>
            <div class="id-card-classic2-footer-text-box">
              <span class="id-card-classic2-footer-label">WA:</span>
              <span class="id-card-classic2-footer-val">${whatsappNumber}</span>
            </div>
          </div>

          <div class="id-card-classic2-footer-divider"></div>

          <div class="id-card-classic2-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" class="id-card-classic2-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
            </svg>
            <div class="id-card-classic2-footer-text-box">
              <span class="id-card-classic2-footer-label">ID:</span>
              <span class="id-card-classic2-footer-val">${cardIdCode}</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // HTML Template Mode 3: Gelombang Hijau + Hexagon Back Card
  if (cardTemplate === 'classic3') {
    const rules = [
      'Identitas resmi santri Ponpes Islamic Centre At-Tauhid.',
      'Wajib dibawa saat berkegiatan di lingkungan pesantren.',
      'Wajib menjaga kartu dari kerusakan atau kehilangan.',
      'Bila menemukan kartu ini, mohon hubungi pihak pondok.',
      'Tidak memindahtangankan kartu kepada orang lain.',
    ];
    return `
      <div class="id-card-element template-classic template-image-classic id-card-back card back">
        <img src="/kartu-santri3-template.png" alt="" class="id-card-classic-bg-img" crossorigin="anonymous" />
        <div class="id-card-classic3-logo-container">
          <img src="/logo-ict.png" alt="Logo" class="id-card-classic3-logo-img" />
        </div>

        <div class="id-card-classic3-back-header">
          <div class="id-card-classic3-back-title">TATA TERTIB &amp; KETENTUAN KARTU</div>
          <div class="id-card-classic3-back-sub">PONPES ISLAMIC CENTRE AT-TAUHID BANGKA BELITUNG</div>
        </div>

        <div class="id-card-classic3-back-body">
          <div class="id-card-classic3-back-rules-col">
            <ul class="id-card-classic3-rules-list">
              ${rules.map(r => `
              <li class="id-card-classic3-rules-item">
                <div class="id-card-classic3-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg>
                </div>
                <span>${r}</span>
              </li>`).join('')}
            </ul>
          </div>
          <div class="id-card-classic3-back-verify">
            <div class="id-card-classic3-verify-title">VERIFIKASI</div>
            <div class="id-card-classic-phone-frame">
              <svg viewBox="0 0 48 72" fill="none" xmlns="http://www.w3.org/2000/svg" style="width: 100%; height: 100%;">
                <rect x="2" y="2" width="44" height="68" rx="8" stroke="white" stroke-width="2.5"></rect>
                <line x1="18" y1="6" x2="30" y2="6" stroke="white" stroke-width="2" stroke-linecap="round"></line>
                <g stroke="white" stroke-width="2"><rect x="12" y="16" width="24" height="24" rx="2" stroke-dasharray="4 2"></rect><rect x="16" y="20" width="6" height="6" fill="white"></rect><rect x="26" y="20" width="6" height="6" fill="white"></rect><rect x="16" y="30" width="6" height="6" fill="white"></rect><rect x="26" y="30" width="4" height="4" fill="white"></rect></g>
                <line x1="16" y1="52" x2="32" y2="52" stroke="white" stroke-width="2" stroke-linecap="round"></line>
              </svg>
            </div>
          </div>
        </div>

        <div class="id-card-classic3-back-footer">
          <div class="id-card-classic3-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" class="id-card-classic3-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>
            <div class="id-card-classic3-footer-text-box">
              <span class="id-card-classic3-footer-label">WEB:</span>
              <span class="id-card-classic3-footer-val">${websiteUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')}</span>
            </div>
          </div>
          <div class="id-card-classic3-footer-divider"></div>
          <div class="id-card-classic3-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" class="id-card-classic3-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
            <div class="id-card-classic3-footer-text-box">
              <span class="id-card-classic3-footer-label">WA:</span>
              <span class="id-card-classic3-footer-val">${whatsappNumber}</span>
            </div>
          </div>
          <div class="id-card-classic3-footer-divider"></div>
          <div class="id-card-classic3-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" class="id-card-classic3-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
            <div class="id-card-classic3-footer-text-box">
              <span class="id-card-classic3-footer-label">ID:</span>
              <span class="id-card-classic3-footer-val">${cardIdCode}</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // HTML Template Mode 4: Biru Navy Modern Diagonal Back Card
  if (cardTemplate === 'classic4') {
    const rules = [
      'Identitas resmi santri Ponpes Islamic Centre At-Tauhid.',
      'Wajib dibawa saat berkegiatan di lingkungan pesantren.',
      'Wajib menjaga kartu dari kerusakan atau kehilangan.',
      'Bila menemukan kartu ini, mohon hubungi pihak pondok.',
      'Tidak memindahtangankan kartu kepada orang lain.',
    ];
    return `
      <div class="id-card-element template-classic template-image-classic id-card-back card back">
        <img src="/kartu-santri4-template.png" alt="" class="id-card-classic-bg-img" crossorigin="anonymous" />

        <div class="id-card-classic4-back-header">
          <div class="id-card-classic4-back-title">TATA TERTIB &amp; KETENTUAN KARTU</div>
          <div class="id-card-classic4-back-sub">PONPES ISLAMIC CENTRE AT-TAUHID BANGKA BELITUNG</div>
        </div>

        <div class="id-card-classic4-back-body">
          <div class="id-card-classic4-back-rules-col">
            <ul class="id-card-classic4-rules-list">
              ${rules.map(r => `
              <li class="id-card-classic4-rules-item">
                <div class="id-card-classic4-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg>
                </div>
                <span>${r}</span>
              </li>`).join('')}
            </ul>
          </div>
          <div class="id-card-classic4-back-verify">
            <div class="id-card-classic4-verify-title">VERIFIKASI</div>
            <div class="id-card-classic-phone-frame">
              <svg viewBox="0 0 48 72" fill="none" xmlns="http://www.w3.org/2000/svg" style="width: 100%; height: 100%;">
                <rect x="2" y="2" width="44" height="68" rx="8" stroke="white" stroke-width="2.5"></rect>
                <line x1="18" y1="6" x2="30" y2="6" stroke="white" stroke-width="2" stroke-linecap="round"></line>
                <g stroke="white" stroke-width="2"><rect x="12" y="16" width="24" height="24" rx="2" stroke-dasharray="4 2"></rect><rect x="16" y="20" width="6" height="6" fill="white"></rect><rect x="26" y="20" width="6" height="6" fill="white"></rect><rect x="16" y="30" width="6" height="6" fill="white"></rect><rect x="26" y="30" width="4" height="4" fill="white"></rect></g>
                <line x1="16" y1="52" x2="32" y2="52" stroke="white" stroke-width="2" stroke-linecap="round"></line>
              </svg>
            </div>
          </div>
        </div>

        <div class="id-card-classic4-back-footer">
          <div class="id-card-classic4-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" class="id-card-classic4-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>
            <div class="id-card-classic4-footer-text-box">
              <span class="id-card-classic4-footer-label">WEB:</span>
              <span class="id-card-classic4-footer-val">${websiteUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')}</span>
            </div>
          </div>
          <div class="id-card-classic4-footer-divider"></div>
          <div class="id-card-classic4-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" class="id-card-classic4-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
            <div class="id-card-classic4-footer-text-box">
              <span class="id-card-classic4-footer-label">WA:</span>
              <span class="id-card-classic4-footer-val">${whatsappNumber}</span>
            </div>
          </div>
          <div class="id-card-classic4-footer-divider"></div>
          <div class="id-card-classic4-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" class="id-card-classic4-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
            <div class="id-card-classic4-footer-text-box">
              <span class="id-card-classic4-footer-label">ID:</span>
              <span class="id-card-classic4-footer-val">${cardIdCode}</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // Vector Theme Back Card HTML
  return `
    <div class="id-card-element ${themeClass} id-card-back card back">
      <div class="id-card-lattice"></div>
      ${backVectorSvgHtml}
      <img src="/logo-ict.png" alt="" class="id-card-watermark" />

      <div class="id-card-back-container">
        <div class="id-card-back-header-row">
          <img src="/logo-ict.png" alt="Logo" class="id-card-back-logo-img" />
          <div class="id-card-back-header-title-box">
            <div class="id-card-back-title-main">TATA TERTIB & KETENTUAN KARTU</div>
            <div class="id-card-back-title-sub">PONPES ISLAMIC CENTRE AT-TAUHID BANGKA BELITUNG</div>
          </div>
        </div>

        <div class="id-card-back-body-grid">
          <div class="id-card-back-rules-col">
            <ul class="id-card-back-rules-list">
              <li class="id-card-back-rules-item">
                <div class="id-card-back-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </div>
                <span>Identitas resmi santri Ponpes Islamic Centre At-Tauhid.</span>
              </li>
              <li class="id-card-back-rules-item">
                <div class="id-card-back-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </div>
                <span>Wajib dibawa saat berkegiatan di lingkungan pesantren.</span>
              </li>
              <li class="id-card-back-rules-item">
                <div class="id-card-back-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </div>
                <span>Wajib menjaga kartu dari kerusakan atau kehilangan.</span>
              </li>
              <li class="id-card-back-rules-item">
                <div class="id-card-back-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </div>
                <span>Bila menemukan kartu ini, mohon hubungi pihak pondok.</span>
              </li>
              <li class="id-card-back-rules-item">
                <div class="id-card-back-rule-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </div>
                <span>Tidak memindahtangankan kartu kepada orang lain.</span>
              </li>
            </ul>
          </div>

          <div class="id-card-back-verify-box">
            <div class="id-card-back-verify-title">VERIFIKASI</div>

            <div class="id-card-back-phone-frame">
              <svg width="26" height="34" viewBox="0 0 48 72" fill="none" xmlns="http://www.w3.org/2000/svg" style="width: 100%; height: 100%;">
                <rect x="2" y="2" width="44" height="68" rx="8" stroke="white" stroke-width="2.5"></rect>
                <line x1="18" y1="6" x2="30" y2="6" stroke="white" stroke-width="2" stroke-linecap="round"></line>
                <g stroke="white" stroke-width="2">
                  <rect x="12" y="16" width="24" height="24" rx="2" stroke-dasharray="4 2"></rect>
                  <rect x="16" y="20" width="6" height="6" fill="white"></rect>
                  <rect x="26" y="20" width="6" height="6" fill="white"></rect>
                  <rect x="16" y="30" width="6" height="6" fill="white"></rect>
                  <rect x="26" y="30" width="4" height="4" fill="white"></rect>
                </g>
                <line x1="16" y1="52" x2="32" y2="52" stroke="white" stroke-width="2" stroke-linecap="round"></line>
              </svg>
            </div>
          </div>
        </div>

        <div class="id-card-back-footer-bar">
          <div class="id-card-back-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" class="id-card-back-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="2" y1="12" x2="22" y2="12"></line>
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
            </svg>
            <div class="id-card-back-footer-text-box">
              <span class="id-card-back-footer-label">WEBSITE</span>
              <span class="id-card-back-footer-val">${websiteUrl}</span>
            </div>
          </div>

          <div class="id-card-back-footer-divider"></div>

          <div class="id-card-back-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" class="id-card-back-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
            </svg>
            <div class="id-card-back-footer-text-box">
              <span class="id-card-back-footer-label">WHATSAPP</span>
              <span class="id-card-back-footer-val">${whatsappNumber}</span>
            </div>
          </div>

          <div class="id-card-back-footer-divider"></div>

          <div class="id-card-back-footer-item">
            <svg xmlns="http://www.w3.org/2000/svg" class="id-card-back-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
            </svg>
            <div class="id-card-back-footer-text-box">
              <span class="id-card-back-footer-label">ID KARTU</span>
              <span class="id-card-back-footer-val">${cardIdCode}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
};
