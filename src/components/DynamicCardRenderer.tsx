import React from 'react';
import { CardTemplateConfig, CardTemplateLayout, HeaderLayoutConfig, InfoLayoutConfig, BackFooterConfig } from '@/services/cardTemplateService';

interface DynamicCardFrontProps {
  config: CardTemplateConfig;
  studentName?: string;
  nisOrCode?: string;
  nisLabel?: string;
  classNameLabel?: string;
  tingkat?: string;
  qrDataUrl?: string;
  academicYear?: string;
  idSantri?: string;
  orientation?: any;
}

interface DynamicCardBackProps {
  config: CardTemplateConfig;
  cardIdCode?: string;
  websiteUrl?: string;
  whatsappNumber?: string;
}

export const getFullInstitutionName = (tingkat: string = ''): string => {
  const t = tingkat.trim().toUpperCase();
  if (t.includes('MTA')) return "Manzhumah Takhoshush Al-Qur'an At-Tauhid";
  if (t.includes('SDITA') || t === 'SD') return "SD Islam Tahfizh Al-Qur'an At-Tauhid";
  if (t.includes('SMPITA') || t === 'SMP') return "SMP Islam Tahfizh Al-Qur'an At-Tauhid";
  if (t.includes('SMAITA') || t === 'SMA' || t === 'MA') return "SMA Islam Tahfizh Al-Qur'an At-Tauhid";
  if (t.includes('PPAK')) return "Program Pembinaan Al-Qur'an Keluarga";
  return tingkat ? `${tingkat} At-Tauhid` : "Ponpes Islamic Centre At-Tauhid";
};

export const getFontFamilyCss = (font?: string): string => {
  switch (font) {
    case 'Inter':
      return "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    case 'Montserrat':
      return "'Montserrat', 'Inter', sans-serif";
    case 'Playfair Display':
      return "'Playfair Display', Georgia, serif";
    case 'Merriweather':
      return "'Merriweather', Georgia, serif";
    case 'Plus Jakarta Sans':
      return "'Plus Jakarta Sans', sans-serif";
    case 'Amiri':
      return "'Amiri', Georgia, serif";
    case 'Cinzel':
    default:
      return "'Cinzel', Georgia, serif";
  }
};

export const getTextStrokeStyle = (strokeWidth?: number, strokeColor?: string): React.CSSProperties => {
  if (!strokeWidth || strokeWidth <= 0 || !strokeColor) return {};
  const w = strokeWidth;
  const c = strokeColor;
  return {
    WebkitTextStroke: `${w}px ${c}`,
    paintOrder: 'stroke fill',
    textShadow: `${-w}px ${-w}px 0 ${c}, ${w}px ${-w}px 0 ${c}, ${-w}px ${w}px 0 ${c}, ${w}px ${w}px 0 ${c}, 0 ${w}px 0 ${c}, 0 ${-w}px 0 ${c}, ${w}px 0 0 ${c}, ${-w}px 0 0 ${c}`
  };
};

export const getTextStrokeCss = (strokeWidth?: number, strokeColor?: string): string => {
  if (!strokeWidth || strokeWidth <= 0 || !strokeColor) return '';
  const w = strokeWidth;
  const c = strokeColor;
  return `-webkit-text-stroke: ${w}px ${c}; paint-order: stroke fill; text-shadow: ${-w}px ${-w}px 0 ${c}, ${w}px ${-w}px 0 ${c}, ${-w}px ${w}px 0 ${c}, ${w}px ${w}px 0 ${c}, 0 ${w}px 0 ${c}, 0 ${-w}px 0 ${c}, ${w}px 0 0 ${c}, ${-w}px 0 0 ${c};`;
};

export const formatClassNameOnly = (kelas: string): string => {
  if (!kelas) return '-';
  const cleaned = kelas.replace(/\s*\([^)]*\)/g, '').trim();
  return cleaned || kelas;
};

export const IslamicCardBackgroundSvg: React.FC<{
  config: CardTemplateConfig;
  isBack?: boolean;
  uniqueId?: string;
}> = ({ config, isBack = false, uniqueId = 'svg_ornament' }) => {
  const ornament = config.layout.ornament || {};
  // If explicitly disabled and has backgroundUrl, return null
  if (ornament.enableVectorOrnaments === false && config.backgroundUrl) return null;

  const patternType = ornament.pattern || 'arabesque-star';
  const patternOpacity = ornament.patternOpacity !== undefined ? ornament.patternOpacity : 0.04;
  const patternColor = ornament.patternColor || config.accentColor || '#d97706';

  const cornerType = ornament.cornerOrnament || 'star-badge';
  const cornerPos = ornament.cornerPosition || 'top-right';
  const cornerColor = ornament.cornerColor || config.accentColor || '#d97706';
  const cornerSize = ornament.cornerSize || 24;
  const cornerScale = cornerSize / 24;
  const cornerOpacity = ornament.cornerOpacity !== undefined ? ornament.cornerOpacity : 0.45;

  const watermarkType = ornament.watermark || 'logo';
  const watermarkOpacity = ornament.watermarkOpacity !== undefined ? ornament.watermarkOpacity : 0.05;
  const watermarkSize = ornament.watermarkSize || 120;
  const watermarkColor = ornament.watermarkColor || config.accentColor || '#d97706';

  const waveStyle = ornament.waveStyle || 'flowing-curve';
  const waveOpacity = ornament.waveOpacity !== undefined ? ornament.waveOpacity : 1.0;
  const showGoldRibbon = ornament.showGoldRibbon !== false;
  const showBorderFrame = ornament.showBorderFrame || false;
  const frameColor = ornament.frameColor || config.accentColor || '#d97706';

  const primaryColor = config.primaryTextColor || '#1b4332';
  const accentColor = config.accentColor || '#d97706';
  const accentLight = config.accentLightColor || '#fde047';

  const waveColor1 = ornament.waveColor1 || primaryColor;
  const waveColor2 = ornament.waveColor2 || accentColor;
  const waveRibbonColor = ornament.waveRibbonColor || accentLight;

  // Dynamic color-based ID prefix to avoid browser SVG defs caching
  const colorKey = `${primaryColor}_${accentColor}_${waveColor1}_${waveColor2}_${patternColor}`.replace(/[^a-zA-Z0-9]/g, '');
  const idPrefix = `${uniqueId}_${isBack ? 'b' : 'f'}_${colorKey}`;

  return (
    <svg 
      className="id-card-wave-decoration" 
      viewBox="0 0 324 204" 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 2
      }}
    >
      <defs>
        {/* Wave Gradients - Rich & Vibrant Theme Colors */}
        <linearGradient id={`gradWave1_${idPrefix}`} x1="160" y1="0" x2="324" y2="204" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={waveColor1} stopOpacity={isBack ? "0.20" : "0.45"} />
          <stop offset="100%" stopColor={waveColor1} stopOpacity={isBack ? "0.40" : "0.75"} />
        </linearGradient>
        <linearGradient id={`gradWave2_${idPrefix}`} x1="200" y1="0" x2="324" y2="160" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={waveColor2} stopOpacity={isBack ? "0.30" : "0.60"} />
          <stop offset="100%" stopColor={waveRibbonColor} stopOpacity={isBack ? "0.15" : "0.35"} />
        </linearGradient>
        <linearGradient id={`gradGoldRibbon_${idPrefix}`} x1="220" y1="0" x2="324" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={waveRibbonColor} stopOpacity="0.95" />
          <stop offset="50%" stopColor={waveColor2} stopOpacity="1" />
          <stop offset="100%" stopColor={waveRibbonColor} stopOpacity="0.95" />
        </linearGradient>

        {/* Pattern 1: Arabesque Star (Rub El Hizb) */}
        <pattern id={`pat_arabesque_${idPrefix}`} x="0" y="0" width="36" height="36" patternUnits="userSpaceOnUse">
          <path d="M18 0L22 14L36 18L22 22L18 36L14 22L0 18L14 14Z" fill={patternColor} fillOpacity={patternOpacity} />
          <circle cx="18" cy="18" r="4.5" stroke={accentColor} strokeOpacity={patternOpacity * 1.5} strokeWidth="0.8" fill="none" />
          <circle cx="0" cy="0" r="2.5" fill={accentColor} fillOpacity={patternOpacity * 1.2} />
          <circle cx="36" cy="0" r="2.5" fill={accentColor} fillOpacity={patternOpacity * 1.2} />
          <circle cx="0" cy="36" r="2.5" fill={accentColor} fillOpacity={patternOpacity * 1.2} />
          <circle cx="36" cy="36" r="2.5" fill={accentColor} fillOpacity={patternOpacity * 1.2} />
        </pattern>

        {/* Pattern 2: Moroccan Arch */}
        <pattern id={`pat_moroccan_${idPrefix}`} x="0" y="0" width="32" height="36" patternUnits="userSpaceOnUse">
          <path d="M0 36 L0 16 C0 6, 8 0, 16 0 C24 0, 32 6, 32 16 L32 36" fill="none" stroke={patternColor} strokeOpacity={patternOpacity * 1.2} strokeWidth="0.9" />
          <path d="M4 36 L4 18 C4 10, 10 4, 16 4 C22 4, 28 10, 28 18 L28 36" fill="none" stroke={accentColor} strokeOpacity={patternOpacity * 1.4} strokeWidth="0.6" />
          <circle cx="16" cy="10" r="1.5" fill={accentColor} fillOpacity={patternOpacity * 2} />
        </pattern>

        {/* Pattern 3: Islamic Geometric Lattice */}
        <pattern id={`pat_lattice_${idPrefix}`} x="0" y="0" width="28" height="28" patternUnits="userSpaceOnUse">
          <path d="M0 14 L14 0 L28 14 L14 28 Z" fill="none" stroke={patternColor} strokeOpacity={patternOpacity * 1.2} strokeWidth="0.8" />
          <path d="M7 7 L21 7 L21 21 L7 21 Z" fill="none" stroke={accentColor} strokeOpacity={patternOpacity * 1.4} strokeWidth="0.6" />
          <circle cx="14" cy="14" r="2" fill={accentColor} fillOpacity={patternOpacity * 1.8} />
        </pattern>

        {/* Pattern 4: Floral Mandala */}
        <pattern id={`pat_mandala_${idPrefix}`} x="0" y="0" width="40" height="40" patternUnits="userSpaceOnUse">
          <g transform="translate(20,20)">
            <circle cx="0" cy="0" r="3" fill={accentColor} fillOpacity={patternOpacity * 2} />
            <path d="M0 -3 C-2 -8, -2 -14, 0 -17 C2 -14, 2 -8, 0 -3" fill={patternColor} fillOpacity={patternOpacity * 1.2} />
            <path d="M0 3 C-2 8, -2 14, 0 17 C2 14, 2 8, 0 3" fill={patternColor} fillOpacity={patternOpacity * 1.2} />
            <path d="M-3 0 C-8 -2, -14 -2, -17 0 C-14 2, -8 2, -3 0" fill={patternColor} fillOpacity={patternOpacity * 1.2} />
            <path d="M3 0 C8 -2, 14 -2, 17 0 C14 2, 8 2, 3 0" fill={patternColor} fillOpacity={patternOpacity * 1.2} />
            <circle cx="0" cy="0" r="12" stroke={accentColor} strokeOpacity={patternOpacity * 1.2} strokeWidth="0.6" strokeDasharray="1.5 2" fill="none" />
          </g>
        </pattern>

        {/* Pattern 5: 12-pointed Star */}
        <pattern id={`pat_star12_${idPrefix}`} x="0" y="0" width="44" height="44" patternUnits="userSpaceOnUse">
          <g transform="translate(22,22)">
            <rect x="-10" y="-10" width="20" height="20" fill="none" stroke={patternColor} strokeOpacity={patternOpacity * 1.1} strokeWidth="0.8" />
            <rect x="-10" y="-10" width="20" height="20" transform="rotate(30)" fill="none" stroke={patternColor} strokeOpacity={patternOpacity * 1.1} strokeWidth="0.8" />
            <rect x="-10" y="-10" width="20" height="20" transform="rotate(60)" fill="none" stroke={accentColor} strokeOpacity={patternOpacity * 1.4} strokeWidth="0.8" />
            <circle cx="0" cy="0" r="3" fill={accentColor} fillOpacity={patternOpacity * 2} />
          </g>
        </pattern>
      </defs>

      {/* Pattern Fill Layer */}
      {patternType !== 'none' && (
        <rect 
          width="324" 
          height="204" 
          fill={
            patternType === 'moroccan-arch' ? `url(#pat_moroccan_${idPrefix})` :
            patternType === 'islamic-lattice' ? `url(#pat_lattice_${idPrefix})` :
            patternType === 'floral-mandala' ? `url(#pat_mandala_${idPrefix})` :
            patternType === 'star-12' ? `url(#pat_star12_${idPrefix})` :
            `url(#pat_arabesque_${idPrefix})`
          } 
        />
      )}

      {/* Center Watermark Layer */}
      {watermarkType !== 'none' && (
        <g 
          transform={`translate(${162 - watermarkSize / 2}, ${102 - watermarkSize / 2})`}
          opacity={watermarkOpacity}
        >
          {watermarkType === 'logo' && (
            <image href="/logo-ict.png" width={watermarkSize} height={watermarkSize} preserveAspectRatio="xMidYMid meet" />
          )}
          {watermarkType === 'mandala' && (
            <svg width={watermarkSize} height={watermarkSize} viewBox="0 0 100 100" fill="none">
              <g transform="translate(50, 50)">
                <circle cx="0" cy="0" r="46" stroke={watermarkColor} strokeWidth="1" strokeDasharray="3 2" fill="none" />
                <circle cx="0" cy="0" r="38" stroke={watermarkColor} strokeWidth="1.2" fill="none" />
                <rect x="-24" y="-24" width="48" height="48" stroke={watermarkColor} strokeWidth="1.2" fill="none" />
                <rect x="-24" y="-24" width="48" height="48" transform="rotate(45)" stroke={watermarkColor} strokeWidth="1.2" fill="none" />
                <circle cx="0" cy="0" r="24" stroke={watermarkColor} strokeWidth="1" fill="none" />
                <circle cx="0" cy="0" r="14" fill={watermarkColor} fillOpacity="0.25" />
                <circle cx="0" cy="0" r="6" fill={watermarkColor} />
              </g>
            </svg>
          )}
          {watermarkType === 'dome' && (
            <svg width={watermarkSize} height={watermarkSize} viewBox="0 0 100 100" fill="none">
              <g transform="translate(50, 60) scale(1.1)">
                <path d="M-28 20 C-28 -4, -10 -24, 0 -38 C10 -24, 28 -4, 28 20 Z" fill={watermarkColor} />
                <line x1="0" y1="-38" x2="0" y2="-48" stroke={watermarkColor} strokeWidth="2.5" />
                <circle cx="0" cy="-48" r="3.5" fill={watermarkColor} />
                <rect x="-38" y="-10" width="6" height="30" fill={watermarkColor} />
                <polygon points="-38,-10 -35,-22 -32,-10" fill={watermarkColor} />
                <rect x="32" y="-10" width="6" height="30" fill={watermarkColor} />
                <polygon points="32,-10 35,-22 38,-10" fill={watermarkColor} />
              </g>
            </svg>
          )}
        </g>
      )}

      {/* Vector Wave Layer */}
      {waveStyle === 'flowing-curve' && (
        <g opacity={waveOpacity}>
          <path d="M170 0C210 20 230 75 220 120C210 160 250 185 324 175V0H170Z" fill={`url(#gradWave1_${idPrefix})`} />
          <path d="M210 0C250 30 265 80 255 130C250 155 280 180 324 185V0H210Z" fill={`url(#gradWave2_${idPrefix})`} />
          {showGoldRibbon && (
            <path d="M210 0C250 30 265 80 255 130C250 155 280 180 324 185" stroke={`url(#gradGoldRibbon_${idPrefix})`} strokeWidth="1.5" fill="none" />
          )}
        </g>
      )}
      {waveStyle === 'diagonal-ribbon' && (
        <g opacity={waveOpacity}>
          <path d="M220 0 L324 104 V204 L120 0 Z" fill={`url(#gradWave1_${idPrefix})`} />
          <path d="M260 0 L324 64 V160 L160 0 Z" fill={`url(#gradWave2_${idPrefix})`} />
          {showGoldRibbon && (
            <path d="M260 0 L324 64" stroke={`url(#gradGoldRibbon_${idPrefix})`} strokeWidth="1.8" fill="none" />
          )}
        </g>
      )}
      {waveStyle === 'bottom-wave' && (
        <g opacity={waveOpacity}>
          <path d="M0 160 C80 140, 180 190, 324 150 V204 H0 Z" fill={`url(#gradWave1_${idPrefix})`} />
          <path d="M0 175 C100 160, 200 200, 324 170 V204 H0 Z" fill={`url(#gradWave2_${idPrefix})`} />
          {showGoldRibbon && (
            <path d="M0 175 C100 160, 200 200, 324 170" stroke={`url(#gradGoldRibbon_${idPrefix})`} strokeWidth="1.5" fill="none" />
          )}
        </g>
      )}

      {/* Decorative Border Frame */}
      {showBorderFrame && (
        <rect 
          x="5" 
          y="5" 
          width="314" 
          height="194" 
          rx="6" 
          stroke={frameColor} 
          strokeWidth="0.8" 
          strokeDasharray="4 2" 
          fill="none" 
          opacity="0.4" 
        />
      )}

      {/* Corner Ornaments */}
      {cornerType !== 'none' && (() => {
        const positions = 
          cornerPos === 'all-corners' ? [[305, 18], [19, 18], [305, 186], [19, 186]] :
          cornerPos === 'both-top' ? [[305, 18], [19, 18]] :
          cornerPos === 'top-left' ? [[19, 18]] :
          [[305, 18]]; // default 'top-right'

        return positions.map(([cx, cy], idx) => (
          <g key={idx} transform={`translate(${cx}, ${cy}) scale(${cornerScale * 0.6})`} opacity={cornerOpacity}>
            {cornerType === 'star-badge' && (
              <>
                <path d="M0 -15L4 -4L15 0L4 4L0 15L-4 4L-15 0L-4 -4Z" fill={cornerColor} />
                <path d="M0 -15L4 -4L15 0L4 4L0 15L-4 4L-15 0L-4 -4Z" transform="rotate(45)" fill={cornerColor} opacity="0.6" />
                <circle cx="0" cy="0" r="10" stroke={cornerColor} strokeWidth="0.8" fill="none" />
                <circle cx="0" cy="0" r="3" fill="#ffffff" />
              </>
            )}
            {cornerType === 'crescent-star' && (
              <>
                <path d="M-5 -13 A 13 13 0 1 0 11 9 A 10.5 10.5 0 1 1 -5 -13 Z" fill={cornerColor} />
                <g transform="translate(4, -4) scale(0.45)">
                  <path d="M0 -14 L3 -4 L14 0 L3 4 L0 14 L-3 4 L-14 0 L-3 -4 Z" fill={cornerColor} />
                  <path d="M0 -14 L3 -4 L14 0 L3 4 L0 14 L-3 4 L-14 0 L-3 -4 Z" transform="rotate(45)" fill={cornerColor} opacity="0.7" />
                </g>
              </>
            )}
            {cornerType === 'lantern' && (
              <>
                <line x1="0" y1="-20" x2="0" y2="-9" stroke={cornerColor} strokeWidth="1.2" />
                <path d="M-5 -9 C-5 -13, 5 -13, 5 -9 Z" fill={cornerColor} />
                <path d="M-5 -9 L-7 3 L-3 10 L3 10 L7 3 L5 -9 Z" fill="none" stroke={cornerColor} strokeWidth="1.2" />
                <circle cx="0" cy="0" r="2.5" fill={cornerColor} />
                <path d="M-3 10 L0 16 L3 10" fill={cornerColor} />
              </>
            )}
            {cornerType === 'mosque-dome' && (
              <>
                <path d="M-10 8 C-10 -1, -3 -7, 0 -13 C3 -7, 10 -1, 10 8 Z" fill={cornerColor} />
                <line x1="0" y1="-13" x2="0" y2="-17" stroke={cornerColor} strokeWidth="1" />
                <circle cx="0" cy="-17" r="1.5" fill={cornerColor} />
                <rect x="-14" y="-3" width="2.5" height="11" fill={cornerColor} opacity="0.8" />
                <polygon points="-14,-3 -12.75,-7 -11.5,-3" fill={cornerColor} opacity="0.8" />
                <rect x="11.5" y="-3" width="2.5" height="11" fill={cornerColor} opacity="0.8" />
                <polygon points="11.5,-3 12.75,-7 14,-3" fill={cornerColor} opacity="0.8" />
              </>
            )}
            {cornerType === 'floral-corner' && (
              <>
                <path d="M-14 -14 Q0 -10 10 0 Q12 12 14 14 Q0 12 -10 0 Q-12 -12 -14 -14 Z" fill={cornerColor} />
                <circle cx="0" cy="0" r="3.5" fill={cornerColor} />
              </>
            )}
          </g>
        ));
      })()}
    </svg>
  );
};

export const IslamicBackgroundSvg = IslamicCardBackgroundSvg;

export const renderIslamicBackgroundSvgHtml = (
  config: CardTemplateConfig,
  isBack: boolean = false,
  uniqueId: string = 'html_ornament'
): string => {
  const ornament = config.layout.ornament || {};
  if (ornament.enableVectorOrnaments === false && config.backgroundUrl) return '';

  const patternType = ornament.pattern || 'arabesque-star';
  const patternOpacity = ornament.patternOpacity !== undefined ? ornament.patternOpacity : 0.04;
  const patternColor = ornament.patternColor || config.accentColor || '#d97706';

  const cornerType = ornament.cornerOrnament || 'star-badge';
  const cornerPos = ornament.cornerPosition || 'top-right';
  const cornerColor = ornament.cornerColor || config.accentColor || '#d97706';
  const cornerSize = ornament.cornerSize || 24;
  const cornerScale = cornerSize / 24;
  const cornerOpacity = ornament.cornerOpacity !== undefined ? ornament.cornerOpacity : 0.45;

  const watermarkType = ornament.watermark || 'logo';
  const watermarkOpacity = ornament.watermarkOpacity !== undefined ? ornament.watermarkOpacity : 0.05;
  const watermarkSize = ornament.watermarkSize || 120;
  const watermarkColor = ornament.watermarkColor || config.accentColor || '#d97706';

  const waveStyle = ornament.waveStyle || 'flowing-curve';
  const waveOpacity = ornament.waveOpacity !== undefined ? ornament.waveOpacity : 1.0;
  const showGoldRibbon = ornament.showGoldRibbon !== false;
  const showBorderFrame = ornament.showBorderFrame || false;
  const frameColor = ornament.frameColor || config.accentColor || '#d97706';

  const primaryColor = config.primaryTextColor || '#1b4332';
  const accentColor = config.accentColor || '#d97706';
  const accentLight = config.accentLightColor || '#fde047';

  const waveColor1 = ornament.waveColor1 || primaryColor;
  const waveColor2 = ornament.waveColor2 || accentColor;
  const waveRibbonColor = ornament.waveRibbonColor || accentLight;

  const colorKey = `${primaryColor}_${accentColor}_${waveColor1}_${waveColor2}_${patternColor}`.replace(/[^a-zA-Z0-9]/g, '');
  const idPrefix = `${uniqueId}_${isBack ? 'b' : 'f'}_${colorKey}`;

  const patUrl = 
    patternType === 'moroccan-arch' ? `url(#pat_moroccan_${idPrefix})` :
    patternType === 'islamic-lattice' ? `url(#pat_lattice_${idPrefix})` :
    patternType === 'floral-mandala' ? `url(#pat_mandala_${idPrefix})` :
    patternType === 'star-12' ? `url(#pat_star12_${idPrefix})` :
    `url(#pat_arabesque_${idPrefix})`;

  const cornerPositions = 
    cornerPos === 'all-corners' ? [[305, 18], [19, 18], [305, 186], [19, 186]] :
    cornerPos === 'both-top' ? [[305, 18], [19, 18]] :
    cornerPos === 'top-left' ? [[19, 18]] :
    [[305, 18]];

  let cornerSvgInner = '';
  if (cornerType === 'star-badge') {
    cornerSvgInner = `
      <path d="M0 -15L4 -4L15 0L4 4L0 15L-4 4L-15 0L-4 -4Z" fill="${cornerColor}"></path>
      <path d="M0 -15L4 -4L15 0L4 4L0 15L-4 4L-15 0L-4 -4Z" transform="rotate(45)" fill="${cornerColor}" opacity="0.6"></path>
      <circle cx="0" cy="0" r="10" stroke="${cornerColor}" stroke-width="0.8" fill="none"></circle>
      <circle cx="0" cy="0" r="3" fill="#ffffff"></circle>
    `;
  } else if (cornerType === 'crescent-star') {
    cornerSvgInner = `
      <path d="M-5 -13 A 13 13 0 1 0 11 9 A 10.5 10.5 0 1 1 -5 -13 Z" fill="${cornerColor}"></path>
      <g transform="translate(4, -4) scale(0.45)">
        <path d="M0 -14 L3 -4 L14 0 L3 4 L0 14 L-3 4 L-14 0 L-3 -4 Z" fill="${cornerColor}"></path>
        <path d="M0 -14 L3 -4 L14 0 L3 4 L0 14 L-3 4 L-14 0 L-3 -4 Z" transform="rotate(45)" fill="${cornerColor}" opacity="0.7"></path>
      </g>
    `;
  } else if (cornerType === 'lantern') {
    cornerSvgInner = `
      <line x1="0" y1="-20" x2="0" y2="-9" stroke="${cornerColor}" stroke-width="1.2"></line>
      <path d="M-5 -9 C-5 -13, 5 -13, 5 -9 Z" fill="${cornerColor}"></path>
      <path d="M-5 -9 L-7 3 L-3 10 L3 10 L7 3 L5 -9 Z" fill="none" stroke="${cornerColor}" stroke-width="1.2"></path>
      <circle cx="0" cy="0" r="2.5" fill="${cornerColor}"></circle>
      <path d="M-3 10 L0 16 L3 10" fill="${cornerColor}"></path>
    `;
  } else if (cornerType === 'mosque-dome') {
    cornerSvgInner = `
      <path d="M-10 8 C-10 -1, -3 -7, 0 -13 C3 -7, 10 -1, 10 8 Z" fill="${cornerColor}"></path>
      <line x1="0" y1="-13" x2="0" y2="-17" stroke="${cornerColor}" stroke-width="1"></line>
      <circle cx="0" cy="-17" r="1.5" fill="${cornerColor}"></circle>
      <rect x="-14" y="-3" width="2.5" height="11" fill="${cornerColor}" opacity="0.8"></rect>
      <polygon points="-14,-3 -12.75,-7 -11.5,-3" fill="${cornerColor}" opacity="0.8"></polygon>
      <rect x="11.5" y="-3" width="2.5" height="11" fill="${cornerColor}" opacity="0.8"></rect>
      <polygon points="11.5,-3 12.75,-7 14,-3" fill="${cornerColor}" opacity="0.8"></polygon>
    `;
  } else if (cornerType === 'floral-corner') {
    cornerSvgInner = `
      <path d="M-14 -14 Q0 -10 10 0 Q12 12 14 14 Q0 12 -10 0 Q-12 -12 -14 -14 Z" fill="${cornerColor}"></path>
      <circle cx="0" cy="0" r="3.5" fill="${cornerColor}"></circle>
    `;
  }

  const cornersHtml = cornerType !== 'none' ? cornerPositions.map(([cx, cy]) => `
    <g transform="translate(${cx}, ${cy}) scale(${cornerScale * 0.6})" opacity="${cornerOpacity}">
      ${cornerSvgInner}
    </g>
  `).join('') : '';

  return `
    <svg class="id-card-wave-decoration" viewBox="0 0 324 204" fill="none" xmlns="http://www.w3.org/2000/svg" style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none; z-index: 2;">
      <defs>
        <linearGradient id="gradWave1_${idPrefix}" x1="160" y1="0" x2="324" y2="204" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="${waveColor1}" stop-opacity="${isBack ? '0.20' : '0.45'}"></stop>
          <stop offset="100%" stop-color="${waveColor1}" stop-opacity="${isBack ? '0.40' : '0.75'}"></stop>
        </linearGradient>
        <linearGradient id="gradWave2_${idPrefix}" x1="200" y1="0" x2="324" y2="160" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="${waveColor2}" stop-opacity="${isBack ? '0.30' : '0.60'}"></stop>
          <stop offset="100%" stop-color="${waveRibbonColor}" stop-opacity="${isBack ? '0.15' : '0.35'}"></stop>
        </linearGradient>
        <linearGradient id="gradGoldRibbon_${idPrefix}" x1="220" y1="0" x2="324" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="${waveRibbonColor}" stop-opacity="0.95"></stop>
          <stop offset="50%" stop-color="${waveColor2}" stop-opacity="1"></stop>
          <stop offset="100%" stop-color="${waveRibbonColor}" stop-opacity="0.95"></stop>
        </linearGradient>

        <pattern id="pat_arabesque_${idPrefix}" x="0" y="0" width="36" height="36" patternUnits="userSpaceOnUse">
          <path d="M18 0L22 14L36 18L22 22L18 36L14 22L0 18L14 14Z" fill="${patternColor}" fill-opacity="${patternOpacity}"></path>
          <circle cx="18" cy="18" r="4.5" stroke="${accentColor}" stroke-opacity="${patternOpacity * 1.5}" stroke-width="0.8" fill="none"></circle>
          <circle cx="0" cy="0" r="2.5" fill="${accentColor}" fill-opacity="${patternOpacity * 1.2}"></circle>
          <circle cx="36" cy="0" r="2.5" fill="${accentColor}" fill-opacity="${patternOpacity * 1.2}"></circle>
          <circle cx="0" cy="36" r="2.5" fill="${accentColor}" fill-opacity="${patternOpacity * 1.2}"></circle>
          <circle cx="36" cy="36" r="2.5" fill="${accentColor}" fill-opacity="${patternOpacity * 1.2}"></circle>
        </pattern>

        <pattern id="pat_moroccan_${idPrefix}" x="0" y="0" width="32" height="36" patternUnits="userSpaceOnUse">
          <path d="M0 36 L0 16 C0 6, 8 0, 16 0 C24 0, 32 6, 32 16 L32 36" fill="none" stroke="${patternColor}" stroke-opacity="${patternOpacity * 1.2}" stroke-width="0.9"></path>
          <path d="M4 36 L4 18 C4 10, 10 4, 16 4 C22 4, 28 10, 28 18 L28 36" fill="none" stroke="${accentColor}" stroke-opacity="${patternOpacity * 1.4}" stroke-width="0.6"></path>
          <circle cx="16" cy="10" r="1.5" fill="${accentColor}" fill-opacity="${patternOpacity * 2}"></circle>
        </pattern>

        <pattern id="pat_lattice_${idPrefix}" x="0" y="0" width="28" height="28" patternUnits="userSpaceOnUse">
          <path d="M0 14 L14 0 L28 14 L14 28 Z" fill="none" stroke="${patternColor}" stroke-opacity="${patternOpacity * 1.2}" stroke-width="0.8"></path>
          <path d="M7 7 L21 7 L21 21 L7 21 Z" fill="none" stroke="${accentColor}" stroke-opacity="${patternOpacity * 1.4}" stroke-width="0.6"></path>
          <circle cx="14" cy="14" r="2" fill="${accentColor}" fill-opacity="${patternOpacity * 1.8}"></circle>
        </pattern>

        <pattern id="pat_mandala_${idPrefix}" x="0" y="0" width="40" height="40" patternUnits="userSpaceOnUse">
          <g transform="translate(20,20)">
            <circle cx="0" cy="0" r="3" fill="${accentColor}" fill-opacity="${patternOpacity * 2}"></circle>
            <path d="M0 -3 C-2 -8, -2 -14, 0 -17 C2 -14, 2 -8, 0 -3" fill="${patternColor}" fill-opacity="${patternOpacity * 1.2}"></path>
            <path d="M0 3 C-2 8, -2 14, 0 17 C2 14, 2 8, 0 3" fill="${patternColor}" fill-opacity="${patternOpacity * 1.2}"></path>
            <path d="M-3 0 C-8 -2, -14 -2, -17 0 C-14 2, -8 2, -3 0" fill="${patternColor}" fill-opacity="${patternOpacity * 1.2}"></path>
            <path d="M3 0 C8 -2, 14 -2, 17 0 C14 2, 8 2, 3 0" fill="${patternColor}" fill-opacity="${patternOpacity * 1.2}"></path>
            <circle cx="0" cy="0" r="12" stroke="${accentColor}" stroke-opacity="${patternOpacity * 1.2}" stroke-width="0.6" stroke-dasharray="1.5 2" fill="none"></circle>
          </g>
        </pattern>

        <pattern id="pat_star12_${idPrefix}" x="0" y="0" width="44" height="44" patternUnits="userSpaceOnUse">
          <g transform="translate(22,22)">
            <rect x="-10" y="-10" width="20" height="20" fill="none" stroke="${patternColor}" stroke-opacity="${patternOpacity * 1.1}" stroke-width="0.8"></rect>
            <rect x="-10" y="-10" width="20" height="20" transform="rotate(30)" fill="none" stroke="${patternColor}" stroke-opacity="${patternOpacity * 1.1}" stroke-width="0.8"></rect>
            <rect x="-10" y="-10" width="20" height="20" transform="rotate(60)" fill="none" stroke="${accentColor}" stroke-opacity="${patternOpacity * 1.4}" stroke-width="0.8"></rect>
            <circle cx="0" cy="0" r="3" fill="${accentColor}" fill-opacity="${patternOpacity * 2}"></circle>
          </g>
        </pattern>
      </defs>

      ${patternType !== 'none' ? `<rect width="324" height="204" fill="${patUrl}"></rect>` : ''}

      ${watermarkType !== 'none' ? `
        <g transform="translate(${162 - watermarkSize / 2}, ${102 - watermarkSize / 2})" opacity="${watermarkOpacity}">
          ${watermarkType === 'logo' ? `<image href="/logo-ict.png" width="${watermarkSize}" height="${watermarkSize}" preserveAspectRatio="xMidYMid meet"></image>` : ''}
          ${watermarkType === 'mandala' ? `
            <svg width="${watermarkSize}" height="${watermarkSize}" viewBox="0 0 100 100" fill="none">
              <g transform="translate(50, 50)">
                <circle cx="0" cy="0" r="46" stroke="${watermarkColor}" stroke-width="1" stroke-dasharray="3 2" fill="none"></circle>
                <circle cx="0" cy="0" r="38" stroke="${watermarkColor}" stroke-width="1.2" fill="none"></circle>
                <rect x="-24" y="-24" width="48" height="48" stroke="${watermarkColor}" stroke-width="1.2" fill="none"></rect>
                <rect x="-24" y="-24" width="48" height="48" transform="rotate(45)" stroke="${watermarkColor}" stroke-width="1.2" fill="none"></rect>
                <circle cx="0" cy="0" r="24" stroke="${watermarkColor}" stroke-width="1" fill="none"></circle>
                <circle cx="0" cy="0" r="14" fill="${watermarkColor}" fill-opacity="0.25"></circle>
                <circle cx="0" cy="0" r="6" fill="${watermarkColor}"></circle>
              </g>
            </svg>
          ` : ''}
          ${watermarkType === 'dome' ? `
            <svg width="${watermarkSize}" height="${watermarkSize}" viewBox="0 0 100 100" fill="none">
              <g transform="translate(50, 60) scale(1.1)">
                <path d="M-28 20 C-28 -4, -10 -24, 0 -38 C10 -24, 28 -4, 28 20 Z" fill="${watermarkColor}"></path>
                <line x1="0" y1="-38" x2="0" y2="-48" stroke="${watermarkColor}" stroke-width="2.5"></line>
                <circle cx="0" cy="-48" r="3.5" fill="${watermarkColor}"></circle>
                <rect x="-38" y="-10" width="6" height="30" fill="${watermarkColor}"></rect>
                <polygon points="-38,-10 -35,-22 -32,-10" fill="${watermarkColor}"></polygon>
                <rect x="32" y="-10" width="6" height="30" fill="${watermarkColor}"></rect>
                <polygon points="32,-10 35,-22 38,-10" fill="${watermarkColor}"></polygon>
              </g>
            </svg>
          ` : ''}
        </g>
      ` : ''}

      ${waveStyle === 'flowing-curve' ? `
        <g opacity="${waveOpacity}">
          <path d="M170 0C210 20 230 75 220 120C210 160 250 185 324 175V0H170Z" fill="url(#gradWave1_${idPrefix})"></path>
          <path d="M210 0C250 30 265 80 255 130C250 155 280 180 324 185V0H210Z" fill="url(#gradWave2_${idPrefix})"></path>
          ${showGoldRibbon ? `<path d="M210 0C250 30 265 80 255 130C250 155 280 180 324 185" stroke="url(#gradGoldRibbon_${idPrefix})" stroke-width="1.5" fill="none"></path>` : ''}
        </g>
      ` : ''}

      ${waveStyle === 'diagonal-ribbon' ? `
        <g opacity="${waveOpacity}">
          <path d="M220 0 L324 104 V204 L120 0 Z" fill="url(#gradWave1_${idPrefix})"></path>
          <path d="M260 0 L324 64 V160 L160 0 Z" fill="url(#gradWave2_${idPrefix})"></path>
          ${showGoldRibbon ? `<path d="M260 0 L324 64" stroke="url(#gradGoldRibbon_${idPrefix})" stroke-width="1.8" fill="none"></path>` : ''}
        </g>
      ` : ''}

      ${waveStyle === 'bottom-wave' ? `
        <g opacity="${waveOpacity}">
          <path d="M0 160 C80 140, 180 190, 324 150 V204 H0 Z" fill="url(#gradWave1_${idPrefix})"></path>
          <path d="M0 175 C100 160, 200 200, 324 170 V204 H0 Z" fill="url(#gradWave2_${idPrefix})"></path>
          ${showGoldRibbon ? `<path d="M0 175 C100 160, 200 200, 324 170" stroke="url(#gradGoldRibbon_${idPrefix})" stroke-width="1.5" fill="none"></path>` : ''}
        </g>
      ` : ''}

      ${showBorderFrame ? `
        <rect x="5" y="5" width="314" height="194" rx="6" stroke="${frameColor}" stroke-width="0.8" stroke-dasharray="4 2" fill="none" opacity="0.4"></rect>
      ` : ''}

      ${cornersHtml}
    </svg>
  `;
};

export const HeaderBlockSvg: React.FC<{
  header?: HeaderLayoutConfig;
  config?: HeaderLayoutConfig;
  defaultBgColor?: string;
  primaryColor?: string;
  defaultAccentColor?: string;
  accentColor?: string;
  isBack?: boolean;
  uniqueId?: string;
}> = (props) => {
  const header = props.header || props.config;
  if (!header) return null;
  const shape = header.blockShape || 'none';
  if (shape === 'none') return null;

  const bg1 = header.blockBgColor || props.defaultBgColor || props.primaryColor || '#064e3b';
  const bg2 = header.blockBgColor2 || bg1;
  const borderColor = header.blockBorderColor || props.defaultAccentColor || props.accentColor || '#d97706';
  const borderW = header.blockBorderSize !== undefined ? header.blockBorderSize : 1.5;
  const height = header.blockHeight || 44;
  const opacity = header.blockOpacity !== undefined ? header.blockOpacity : 1.0;
  
  const idPrefix = `${props.uniqueId || 'hdr_block'}_${props.isBack ? 'b' : 'f'}_${(bg1 + bg2 + borderColor).replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <svg 
      className="id-card-header-block"
      viewBox={`0 0 324 ${height + 10}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: `${height + 10}px`,
        pointerEvents: 'none',
        zIndex: 3,
        opacity: opacity
      }}
    >
      <defs>
        <linearGradient id={`gradHdr_${idPrefix}`} x1="0" y1="0" x2="324" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={bg1} />
          <stop offset="100%" stopColor={bg2} />
        </linearGradient>
      </defs>

      {shape === 'full-solid' && (
        <g>
          <rect x="0" y="0" width="324" height={height} fill={`url(#gradHdr_${idPrefix})`} />
          {borderW > 0 && <line x1="0" y1={height} x2="324" y2={height} stroke={borderColor} strokeWidth={borderW} />}
        </g>
      )}

      {shape === 'islamic-arch' && (
        <g>
          <path d={`M0 0 H324 V${height - 10} C243 ${height + 8}, 81 ${height + 8}, 0 ${height - 10} Z`} fill={`url(#gradHdr_${idPrefix})`} />
          {borderW > 0 && <path d={`M0 ${height - 10} C81 ${height + 8}, 243 ${height + 8}, 324 ${height - 10}`} stroke={borderColor} strokeWidth={borderW} fill="none" />}
        </g>
      )}

      {shape === 'curved-wave' && (
        <g>
          <path d={`M0 0 H324 V${height - 8} C220 ${height + 10}, 110 ${height - 14}, 0 ${height} Z`} fill={`url(#gradHdr_${idPrefix})`} />
          {borderW > 0 && <path d={`M0 ${height} C110 ${height - 14}, 220 ${height + 10}, 324 ${height - 8}`} stroke={borderColor} strokeWidth={borderW} fill="none" />}
        </g>
      )}

      {shape === 'diagonal-cut' && (
        <g>
          <path d={`M0 0 H324 V${height - 14} L0 ${height} Z`} fill={`url(#gradHdr_${idPrefix})`} />
          {borderW > 0 && <line x1="0" y1={height} x2="324" y2={height - 14} stroke={borderColor} strokeWidth={borderW} />}
        </g>
      )}

      {shape === 'floating-capsule' && (
        <g>
          <rect 
            x="6" 
            y="4" 
            width="312" 
            height={height - 6} 
            rx="8" 
            ry="8" 
            fill={`url(#gradHdr_${idPrefix})`} 
            stroke={borderW > 0 ? borderColor : 'none'} 
            strokeWidth={borderW} 
          />
        </g>
      )}

      {shape === 'gold-ribbon-bar' && (
        <g>
          <rect x="0" y="0" width="324" height={height - 4} fill={`url(#gradHdr_${idPrefix})`} />
          <rect x="0" y={height - 4} width="324" height={Math.max(3, borderW * 2)} fill={borderColor} />
        </g>
      )}

      {shape === 'andalusian-notch' && (
        <g>
          <path d={`M0 0 H324 V${height - 8} Q314 ${height - 8}, 314 ${height} H10 Q10 ${height - 8}, 0 ${height - 8} Z`} fill={`url(#gradHdr_${idPrefix})`} />
          {borderW > 0 && (
            <path d={`M0 ${height - 8} Q10 ${height - 8}, 10 ${height} H314 Q314 ${height - 8}, 324 ${height - 8}`} stroke={borderColor} strokeWidth={borderW} fill="none" />
          )}
        </g>
      )}
    </svg>
  );
};

export const renderHeaderBlockSvgHtml = (
  header: HeaderLayoutConfig | undefined,
  defaultBgColor: string,
  defaultAccentColor: string,
  isBack: boolean = false,
  uniqueId: string = 'hdr_block'
): string => {
  if (!header) return '';
  const shape = header.blockShape || 'none';
  if (shape === 'none') return '';

  const bg1 = header.blockBgColor || defaultBgColor || '#064e3b';
  const bg2 = header.blockBgColor2 || bg1;
  const borderColor = header.blockBorderColor || defaultAccentColor || '#d97706';
  const borderW = header.blockBorderSize !== undefined ? header.blockBorderSize : 1.5;
  const height = header.blockHeight || 44;
  const opacity = header.blockOpacity !== undefined ? header.blockOpacity : 1.0;
  
  const idPrefix = `${uniqueId}_${isBack ? 'b' : 'f'}_${(bg1 + bg2 + borderColor).replace(/[^a-zA-Z0-9]/g, '')}`;

  let shapeContent = '';
  if (shape === 'full-solid') {
    shapeContent = `
      <rect x="0" y="0" width="324" height="${height}" fill="url(#gradHdr_${idPrefix})"></rect>
      ${borderW > 0 ? `<line x1="0" y1="${height}" x2="324" y2="${height}" stroke="${borderColor}" stroke-width="${borderW}"></line>` : ''}
    `;
  } else if (shape === 'islamic-arch') {
    shapeContent = `
      <path d="M0 0 H324 V${height - 10} C243 ${height + 8}, 81 ${height + 8}, 0 ${height - 10} Z" fill="url(#gradHdr_${idPrefix})"></path>
      ${borderW > 0 ? `<path d="M0 ${height - 10} C81 ${height + 8}, 243 ${height + 8}, 324 ${height - 10}" stroke="${borderColor}" stroke-width="${borderW}" fill="none"></path>` : ''}
    `;
  } else if (shape === 'curved-wave') {
    shapeContent = `
      <path d="M0 0 H324 V${height - 8} C220 ${height + 10}, 110 ${height - 14}, 0 ${height} Z" fill="url(#gradHdr_${idPrefix})"></path>
      ${borderW > 0 ? `<path d="M0 ${height} C110 ${height - 14}, 220 ${height + 10}, 324 ${height - 8}" stroke="${borderColor}" stroke-width="${borderW}" fill="none"></path>` : ''}
    `;
  } else if (shape === 'diagonal-cut') {
    shapeContent = `
      <path d="M0 0 H324 V${height - 14} L0 ${height} Z" fill="url(#gradHdr_${idPrefix})"></path>
      ${borderW > 0 ? `<line x1="0" y1="${height}" x2="324" y2="${height - 14}" stroke="${borderColor}" stroke-width="${borderW}"></line>` : ''}
    `;
  } else if (shape === 'floating-capsule') {
    shapeContent = `
      <rect x="6" y="4" width="312" height="${height - 6}" rx="8" ry="8" fill="url(#gradHdr_${idPrefix})" stroke="${borderW > 0 ? borderColor : 'none'}" stroke-width="${borderW}"></rect>
    `;
  } else if (shape === 'gold-ribbon-bar') {
    shapeContent = `
      <rect x="0" y="0" width="324" height="${height - 4}" fill="url(#gradHdr_${idPrefix})"></rect>
      <rect x="0" y="${height - 4}" width="324" height="${Math.max(3, borderW * 2)}" fill="${borderColor}"></rect>
    `;
  } else if (shape === 'andalusian-notch') {
    shapeContent = `
      <path d="M0 0 H324 V${height - 8} Q314 ${height - 8}, 314 ${height} H10 Q10 ${height - 8}, 0 ${height - 8} Z" fill="url(#gradHdr_${idPrefix})"></path>
      ${borderW > 0 ? `<path d="M0 ${height - 8} Q10 ${height - 8}, 10 ${height} H314 Q314 ${height - 8}, 324 ${height - 8}" stroke="${borderColor}" stroke-width="${borderW}" fill="none"></path>` : ''}
    `;
  }

  return `
    <svg class="id-card-header-block" viewBox="0 0 324 ${height + 10}" fill="none" xmlns="http://www.w3.org/2000/svg" style="position: absolute; top: 0; left: 0; width: 100%; height: ${height + 10}px; pointer-events: none; z-index: 3; opacity: ${opacity};">
      <defs>
        <linearGradient id="gradHdr_${idPrefix}" x1="0" y1="0" x2="324" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="${bg1}"></stop>
          <stop offset="100%" stop-color="${bg2}"></stop>
        </linearGradient>
      </defs>
      ${shapeContent}
    </svg>
  `;
};

export const FooterBlockSvg: React.FC<{
  footer?: any;
  defaultBgColor?: string;
  defaultAccentColor?: string;
  cardRadius?: number;
  uniqueId?: string;
}> = ({ footer, defaultBgColor = '#064e3b', defaultAccentColor = '#d97706', cardRadius = 9, uniqueId = 'ftr_block' }) => {
  if (!footer) return null;
  const shape = footer.blockShape || (footer.useBgColor ? 'full-solid' : 'none');
  if (shape === 'none') return null;

  const bg1 = footer.bgColor || defaultBgColor || '#064e3b';
  const bg2 = footer.bgColor2 || bg1;
  const borderColor = footer.borderTopColor || defaultAccentColor || '#d97706';
  const borderW = footer.borderTopWidth !== undefined ? footer.borderTopWidth : 1.5;
  const height = footer.h || 18;
  const bottom = footer.bottom !== undefined ? footer.bottom : 0;
  const opacity = footer.blockOpacity !== undefined ? footer.blockOpacity : 1.0;
  
  const idPrefix = `${uniqueId}_${(bg1 + bg2 + borderColor).replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <svg 
      className="id-card-footer-block"
      viewBox={`0 0 324 ${height + 10}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{
        position: 'absolute',
        bottom: `${bottom}px`,
        left: 0,
        width: '100%',
        height: `${height + 10}px`,
        pointerEvents: 'none',
        zIndex: 4,
        opacity: opacity
      }}
    >
      <defs>
        <linearGradient id={`gradFtr_${idPrefix}`} x1="0" y1="0" x2="324" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={bg1} />
          <stop offset="100%" stopColor={bg2} />
        </linearGradient>
      </defs>

      {shape === 'full-solid' && (
        <g>
          <rect x="0" y="4" width="324" height={height + 6} fill={`url(#gradFtr_${idPrefix})`} />
          {borderW > 0 && <line x1="0" y1="4" x2="324" y2="4" stroke={borderColor} strokeWidth={borderW} />}
        </g>
      )}

      {shape === 'curved-wave-up' && (
        <g>
          <path d={`M0 8 C110 -6, 220 14, 324 4 V${height + 10} H0 Z`} fill={`url(#gradFtr_${idPrefix})`} />
          {borderW > 0 && <path d={`M0 8 C110 -6, 220 14, 324 4`} stroke={borderColor} strokeWidth={borderW} fill="none" />}
        </g>
      )}

      {shape === 'islamic-arch-up' && (
        <g>
          <path d={`M0 8 C81 -8, 243 -8, 324 8 V${height + 10} H0 Z`} fill={`url(#gradFtr_${idPrefix})`} />
          {borderW > 0 && <path d={`M0 8 C81 -8, 243 -8, 324 8`} stroke={borderColor} strokeWidth={borderW} fill="none" />}
        </g>
      )}

      {shape === 'floating-capsule' && (
        <g>
          <rect 
            x="6" 
            y="4" 
            width="312" 
            height={height} 
            rx="7" 
            ry="7" 
            fill={`url(#gradFtr_${idPrefix})`} 
            stroke={borderW > 0 ? borderColor : 'none'} 
            strokeWidth={borderW} 
          />
        </g>
      )}

      {shape === 'diagonal-cut' && (
        <g>
          <path d={`M0 10 L324 2 V${height + 10} H0 Z`} fill={`url(#gradFtr_${idPrefix})`} />
          {borderW > 0 && <line x1="0" y1="10" x2="324" y2="2" stroke={borderColor} strokeWidth={borderW} />}
        </g>
      )}

      {shape === 'gold-ribbon-bar' && (
        <g>
          <rect x="0" y={4 + Math.max(2, borderW)} width="324" height={height + 6} fill={`url(#gradFtr_${idPrefix})`} />
          <rect x="0" y="4" width="324" height={Math.max(2.5, borderW * 1.8)} fill={borderColor} />
        </g>
      )}

      {shape === 'andalusian-notch' && (
        <g>
          <path d={`M0 8 Q10 8, 10 1 H314 Q314 8, 324 8 V${height + 10} H0 Z`} fill={`url(#gradFtr_${idPrefix})`} />
          {borderW > 0 && (
            <path d={`M0 8 Q10 8, 10 1 H314 Q314 8, 324 8`} stroke={borderColor} strokeWidth={borderW} fill="none" />
          )}
        </g>
      )}

      {shape === 'dual-floating-badge' && (
        <g>
          <rect 
            x="6" 
            y="4" 
            width="170" 
            height={height} 
            rx="6" 
            ry="6" 
            fill={`url(#gradFtr_${idPrefix})`} 
            stroke={borderW > 0 ? borderColor : 'none'} 
            strokeWidth={borderW} 
          />
          <rect 
            x="182" 
            y="4" 
            width="136" 
            height={height} 
            rx="6" 
            ry="6" 
            fill={`url(#gradFtr_${idPrefix})`} 
            stroke={borderW > 0 ? borderColor : 'none'} 
            strokeWidth={borderW} 
          />
        </g>
      )}
    </svg>
  );
};

export const renderFooterBlockSvgHtml = (
  footer: any | undefined,
  defaultBgColor: string,
  defaultAccentColor: string,
  uniqueId: string = 'ftr_block'
): string => {
  if (!footer) return '';
  const shape = footer.blockShape || (footer.useBgColor ? 'full-solid' : 'none');
  if (shape === 'none') return '';

  const bg1 = footer.bgColor || defaultBgColor || '#064e3b';
  const bg2 = footer.bgColor2 || bg1;
  const borderColor = footer.borderTopColor || defaultAccentColor || '#d97706';
  const borderW = footer.borderTopWidth !== undefined ? footer.borderTopWidth : 1.5;
  const height = footer.h || 18;
  const bottom = footer.bottom !== undefined ? footer.bottom : 0;
  const opacity = footer.blockOpacity !== undefined ? footer.blockOpacity : 1.0;
  
  const idPrefix = `${uniqueId}_${(bg1 + bg2 + borderColor).replace(/[^a-zA-Z0-9]/g, '')}`;

  let shapeContent = '';
  if (shape === 'full-solid') {
    shapeContent = `
      <rect x="0" y="4" width="324" height="${height + 6}" fill="url(#gradFtr_${idPrefix})"></rect>
      ${borderW > 0 ? `<line x1="0" y1="4" x2="324" y2="4" stroke="${borderColor}" stroke-width="${borderW}"></line>` : ''}
    `;
  } else if (shape === 'curved-wave-up') {
    shapeContent = `
      <path d="M0 8 C110 -6, 220 14, 324 4 V${height + 10} H0 Z" fill="url(#gradFtr_${idPrefix})"></path>
      ${borderW > 0 ? `<path d="M0 8 C110 -6, 220 14, 324 4" stroke="${borderColor}" stroke-width="${borderW}" fill="none"></path>` : ''}
    `;
  } else if (shape === 'islamic-arch-up') {
    shapeContent = `
      <path d="M0 8 C81 -8, 243 -8, 324 8 V${height + 10} H0 Z" fill="url(#gradFtr_${idPrefix})"></path>
      ${borderW > 0 ? `<path d="M0 8 C81 -8, 243 -8, 324 8" stroke="${borderColor}" stroke-width="${borderW}" fill="none"></path>` : ''}
    `;
  } else if (shape === 'floating-capsule') {
    shapeContent = `
      <rect x="6" y="4" width="312" height="${height}" rx="7" ry="7" fill="url(#gradFtr_${idPrefix})" stroke="${borderW > 0 ? borderColor : 'none'}" stroke-width="${borderW}"></rect>
    `;
  } else if (shape === 'diagonal-cut') {
    shapeContent = `
      <path d="M0 10 L324 2 V${height + 10} H0 Z" fill="url(#gradFtr_${idPrefix})"></path>
      ${borderW > 0 ? `<line x1="0" y1="10" x2="324" y2="2" stroke="${borderColor}" stroke-width="${borderW}"></line>` : ''}
    `;
  } else if (shape === 'gold-ribbon-bar') {
    shapeContent = `
      <rect x="0" y="${4 + Math.max(2, borderW)}" width="324" height="${height + 6}" fill="url(#gradFtr_${idPrefix})"></rect>
      <rect x="0" y="4" width="324" height="${Math.max(2.5, borderW * 1.8)}" fill="${borderColor}"></rect>
    `;
  } else if (shape === 'andalusian-notch') {
    shapeContent = `
      <path d="M0 8 Q10 8, 10 1 H314 Q314 8, 324 8 V${height + 10} H0 Z" fill="url(#gradFtr_${idPrefix})"></path>
      ${borderW > 0 ? `<path d="M0 8 Q10 8, 10 1 H314 Q314 8, 324 8" stroke="${borderColor}" stroke-width="${borderW}" fill="none"></path>` : ''}
    `;
  } else if (shape === 'dual-floating-badge') {
    shapeContent = `
      <rect x="6" y="4" width="170" height="${height}" rx="6" ry="6" fill="url(#gradFtr_${idPrefix})" stroke="${borderW > 0 ? borderColor : 'none'}" stroke-width="${borderW}"></rect>
      <rect x="182" y="4" width="136" height="${height}" rx="6" ry="6" fill="url(#gradFtr_${idPrefix})" stroke="${borderW > 0 ? borderColor : 'none'}" stroke-width="${borderW}"></rect>
    `;
  }

  return `
    <svg class="id-card-footer-block" viewBox="0 0 324 ${height + 10}" fill="none" xmlns="http://www.w3.org/2000/svg" style="position: absolute; bottom: ${bottom}px; left: 0; width: 100%; height: ${height + 10}px; pointer-events: none; z-index: 4; opacity: ${opacity};">
      <defs>
        <linearGradient id="gradFtr_${idPrefix}" x1="0" y1="0" x2="324" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="${bg1}"></stop>
          <stop offset="100%" stop-color="${bg2}"></stop>
        </linearGradient>
      </defs>
      ${shapeContent}
    </svg>
  `;
};

export const renderFooterIconSvg = (iconType?: string, color?: string, size: number = 10) => {
  const iconStyle = {
    width: size,
    height: size,
    display: 'inline-block',
    verticalAlign: 'middle',
    color: color || '#ffffff',
    shrink: 0
  };

  switch (iconType) {
    case 'star':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" style={iconStyle} viewBox="0 0 24 24" fill="currentColor">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      );
    case 'sparkles':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" style={iconStyle} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
        </svg>
      );
    case 'calendar':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" style={iconStyle} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <rect width="18" height="18" x="3" y="4" rx="2" ry="2" /><line x1="16" x2="16" y1="2" y2="6" /><line x1="8" x2="8" y1="2" y2="6" /><line x1="3" x2="21" y1="10" y2="10" />
        </svg>
      );
    case 'globe':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" style={iconStyle} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <circle cx="12" cy="12" r="10" /><line x1="2" x2="22" y1="12" y2="12" /><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
      );
    case 'badge':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" style={iconStyle} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z" />
        </svg>
      );
    case 'none':
      return null;
    case 'shield':
    default:
      return (
        <svg xmlns="http://www.w3.org/2000/svg" style={iconStyle} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="m9 12 2 2 4-4" />
        </svg>
      );
  }
};

export const renderFooterIconHtml = (iconType?: string, color?: string, size: number = 10): string => {
  const c = color || '#ffffff';
  switch (iconType) {
    case 'star':
      return `<svg xmlns="http://www.w3.org/2000/svg" style="width: ${size}px; height: ${size}px; display: inline-block; vertical-align: middle; color: ${c};" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>`;
    case 'sparkles':
      return `<svg xmlns="http://www.w3.org/2000/svg" style="width: ${size}px; height: ${size}px; display: inline-block; vertical-align: middle; color: ${c};" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" /></svg>`;
    case 'calendar':
      return `<svg xmlns="http://www.w3.org/2000/svg" style="width: ${size}px; height: ${size}px; display: inline-block; vertical-align: middle; color: ${c};" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect width="18" height="18" x="3" y="4" rx="2" ry="2" /><line x1="16" x2="16" y1="2" y2="6" /><line x1="8" x2="8" y1="2" y2="6" /><line x1="3" x2="21" y1="10" y2="10" /></svg>`;
    case 'globe':
      return `<svg xmlns="http://www.w3.org/2000/svg" style="width: ${size}px; height: ${size}px; display: inline-block; vertical-align: middle; color: ${c};" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10" /><line x1="2" x2="22" y1="12" y2="12" /><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" /></svg>`;
    case 'badge':
      return `<svg xmlns="http://www.w3.org/2000/svg" style="width: ${size}px; height: ${size}px; display: inline-block; vertical-align: middle; color: ${c};" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z" /></svg>`;
    case 'none':
      return '';
    case 'shield':
    default:
      return `<svg xmlns="http://www.w3.org/2000/svg" style="width: ${size}px; height: ${size}px; display: inline-block; vertical-align: middle; color: ${c};" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="m9 12 2 2 4-4" /></svg>`;
  }
};

export const DynamicCardFront: React.FC<DynamicCardFrontProps> = ({
  config,
  studentName = 'NAMA LENGKAP SANTRI',
  nisOrCode = '1234567890',
  nisLabel = 'NISN',
  classNameLabel = 'VII-A',
  tingkat = 'SMPITA',
  qrDataUrl = '',
  academicYear = '2026/2027',
  idSantri
}) => {
  const displayClassName = formatClassNameOnly(classNameLabel);
  const fullInstitutionName = getFullInstitutionName(tingkat);
  const layout = config.layout;
  const header: HeaderLayoutConfig = layout.header || ({} as HeaderLayoutConfig);
  const info: InfoLayoutConfig = layout.info || ({} as InfoLayoutConfig);

  const headerFont = getFontFamilyCss(header.fontFamily);
  const nameFont = getFontFamilyCss(info.fontFamily);

  const institutionFontSize = header.institutionFontSize || (fullInstitutionName.length > 25 ? 7.5 : 9.5);
  const subtitleFontSize = header.subtitleFontSize || 5.5;
  const locationFontSize = header.locationFontSize || 5.2;
  const headerLineSpacing = header.lineSpacing !== undefined ? header.lineSpacing : 1.5;

  const colorSubtitle = header.colorSubtitle || config.accentColor || '#2d6a4f';
  const colorInstitution = header.colorInstitution || config.primaryTextColor || '#1b4332';
  const colorLocation = header.colorLocation || config.secondaryTextColor || '#40916c';

  const headerStroke = getTextStrokeStyle(header.strokeWidth, header.strokeColor);
  const nameStroke = getTextStrokeStyle(info.nameStrokeWidth, info.nameStrokeColor);
  const footerStroke = getTextStrokeStyle(layout.footer?.strokeWidth, layout.footer?.strokeColor);

  const showNameLabel = info.showNameLabel !== false;
  const nameLabelText = info.nameLabelText || 'NAMA SANTRI';
  const nameLabelFontSize = info.nameLabelFontSize || 5.0;
  const nameLabelLetterSpacing = info.nameLabelLetterSpacing !== undefined ? info.nameLabelLetterSpacing : 0.04;
  const colorNameLabel = info.colorNameLabel || info.colorLabel || config.secondaryTextColor || '#40916c';
  const nameLabelGapBottom = info.nameLabelGapBottom !== undefined ? info.nameLabelGapBottom : 1.0;

  const nameFontSize = info.nameFontSize || 9.5;
  const nameLetterSpacing = info.nameLetterSpacing !== undefined ? info.nameLetterSpacing : 0.02;
  const nameLineHeight = info.nameLineHeight !== undefined ? info.nameLineHeight : 1.2;
  const nameGapTop = info.nameGapTop !== undefined ? info.nameGapTop : 1.0;
  const nameGapBottom = info.nameGapBottom !== undefined ? info.nameGapBottom : (info.dividerSpacing !== undefined ? info.dividerSpacing : 3.5);
  const colorName = info.colorName || config.primaryTextColor || '#1b4332';
  const isUppercase = info.nameUppercase !== false;

  const dividerStyle = info.dividerStyle || 'dotted';
  const dividerWidthMode = info.dividerWidthMode || 'auto';
  const dividerThickness = info.dividerThickness !== undefined ? info.dividerThickness : 1.5;
  const dividerGapBottom = info.dividerGapBottom !== undefined ? info.dividerGapBottom : 6.0;
  const colorDivider = info.colorDivider || config.accentColor || '#52b788';
  const isAutoDivider = dividerWidthMode === 'auto';

  const labelFontSize = info.labelFontSize || 5.2;
  const valueFontSize = info.valueFontSize || 6.5;
  const labelColWidth = info.labelColWidth !== undefined ? info.labelColWidth : 28;
  const colonGap = info.colonGap !== undefined ? info.colonGap : 3;
  const rowSpacing = info.rowSpacing !== undefined ? info.rowSpacing : 3;
  const rowHeight = info.rowHeight !== undefined ? info.rowHeight : 14;
  const colorLabel = info.colorLabel || config.secondaryTextColor || '#40916c';
  const colorValue = info.colorValue || config.primaryTextColor || '#1b4332';
  const colorColon = info.colorColon || colorValue;
  const valueFontFamily = info.valueFontFamily || "'IBM Plex Mono', monospace";
  const cardRadius = layout.cardBorderRadius !== undefined ? layout.cardBorderRadius : 9;

  return (
    <div 
      className="id-card-element id-card-front"
      style={{
        position: 'relative',
        width: '324px',
        height: '204px',
        borderRadius: `${cardRadius}px`,
        overflow: 'hidden',
        boxSizing: 'border-box',
        backgroundColor: '#ffffff',
        fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
      }}
    >
      {/* Background Image */}
      {config.backgroundUrl && config.backgroundUrl.trim() !== '' && (
        <img 
          src={config.backgroundUrl} 
          alt="Card Background" 
          crossOrigin="anonymous"
          className="id-card-classic-bg-img"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            zIndex: 1
          }}
          onError={(e) => {
            (e.target as HTMLElement).style.display = 'none';
          }}
        />
      )}

      {/* Islamic Vector Ornaments */}
      <IslamicCardBackgroundSvg config={config} isBack={false} uniqueId="front_preview" />

      {/* Header Block Shapes */}
      <HeaderBlockSvg 
        config={header}
        primaryColor={config.primaryTextColor}
        accentColor={config.accentColor}
      />

      {/* Logo */}
      {layout.logo.show !== false && (
        <div 
          style={{
            position: 'absolute',
            left: `${layout.logo.x}px`,
            top: `${layout.logo.y}px`,
            width: `${layout.logo.w || 38}px`,
            height: `${layout.logo.h || 38}px`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 5
          }}
        >
          <img 
            src="/logo-ict.png" 
            alt="Logo" 
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain'
            }} 
          />
        </div>
      )}

      {/* Header Text */}
      <div 
        style={{
          position: 'absolute',
          left: `${header.x}px`,
          top: `${header.y}px`,
          right: header.right !== undefined ? `${header.right}px` : '14px',
          textAlign: header.textAlign || 'left',
          zIndex: 5,
          display: 'flex',
          flexDirection: 'column',
          lineHeight: 1.15
        }}
      >
        <span 
          style={{
            ...headerStroke,
            fontSize: `${subtitleFontSize}px`,
            fontWeight: 800,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: colorSubtitle,
            marginBottom: `${headerLineSpacing}px`,
            display: 'block'
          }}
        >
          PONPES ISLAMIC CENTRE AT-TAUHID
        </span>
        <span 
          style={{
            ...headerStroke,
            fontFamily: headerFont,
            fontSize: `${institutionFontSize}px`,
            fontWeight: 900,
            color: colorInstitution,
            whiteSpace: 'nowrap',
            letterSpacing: '0.01em',
            display: 'block',
            marginBottom: `${headerLineSpacing}px`
          }}
        >
          {fullInstitutionName}
        </span>
        <span 
          style={{
            ...headerStroke,
            fontSize: `${locationFontSize}px`,
            fontWeight: 800,
            color: colorLocation,
            letterSpacing: '0.05em',
            display: 'block'
          }}
        >
          PANGKALPINANG • BANGKA BELITUNG
        </span>
      </div>

      {/* QR Code */}
      {layout.qr.show !== false && (() => {
        const qrW = layout.qr.w || 64;
        const qrH = layout.qr.h || 64;
        const useBorder = layout.qr.useBorder !== false && (layout.qr.borderWidth === undefined || layout.qr.borderWidth > 0);
        const borderWidth = layout.qr.borderWidth !== undefined ? layout.qr.borderWidth : 1.5;
        const borderRadius = layout.qr.borderRadius !== undefined ? layout.qr.borderRadius : 7;
        const borderColor = layout.qr.borderColor || config.accentColor || '#52b788';
        const bgColor = layout.qr.bgColor || (useBorder ? '#ffffff' : 'transparent');

        return (
          <div 
            style={{
              position: 'absolute',
              left: `${layout.qr.x}px`,
              top: `${layout.qr.y}px`,
              width: `${qrW}px`,
              zIndex: 5,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center'
            }}
          >
            <div 
              style={{
                width: `${qrW}px`,
                height: `${qrH}px`,
                backgroundColor: bgColor,
                borderRadius: `${borderRadius}px`,
                border: useBorder ? `${borderWidth}px solid ${borderColor}` : 'none',
                padding: useBorder ? '3px' : '0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxSizing: 'border-box',
                boxShadow: useBorder ? '0 2px 6px rgba(0,0,0,0.08)' : 'none'
              }}
            >
              {qrDataUrl ? (
                <img 
                  src={qrDataUrl} 
                  alt="QR Code" 
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    borderRadius: `${Math.max(0, borderRadius - 2)}px`
                  }} 
                />
              ) : (
                <div 
                  style={{ 
                    width: '100%', 
                    height: '100%', 
                    backgroundColor: '#e2e8f0', 
                    borderRadius: '4px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <span style={{ fontSize: '7px', color: '#64748b', fontWeight: 'bold' }}>QR PREVIEW</span>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Info Section */}
      <div 
        style={{
          position: 'absolute',
          left: `${info.x}px`,
          top: `${info.y}px`,
          right: info.right !== undefined ? `${info.right}px` : '14px',
          textAlign: info.textAlign || 'left',
          zIndex: 5
        }}
      >
        {showNameLabel && (
          <span 
            style={{ 
              fontSize: `${nameLabelFontSize}px`, 
              fontWeight: 800, 
              color: colorNameLabel, 
              letterSpacing: `${nameLabelLetterSpacing}em`, 
              display: 'block',
              marginBottom: `${nameLabelGapBottom}px`
            }}
          >
            {nameLabelText}
          </span>
        )}

        {isAutoDivider ? (
          <div style={{ display: 'inline-block', maxWidth: '100%' }}>
            <span 
              style={{
                ...nameStroke,
                fontFamily: nameFont,
                fontSize: `${nameFontSize}px`,
                fontWeight: 900,
                color: colorName,
                letterSpacing: `${nameLetterSpacing}em`,
                lineHeight: nameLineHeight,
                display: 'block',
                marginTop: `${nameGapTop}px`,
                paddingBottom: '0px',
                textTransform: isUppercase ? 'uppercase' : 'none',
                whiteSpace: 'nowrap'
              }}
            >
              {studentName}
            </span>
            
            {dividerStyle !== 'none' && (
              <div 
                style={{ 
                  borderBottom: `${dividerThickness}px ${dividerStyle} ${colorDivider}`, 
                  marginTop: `${nameGapBottom}px`,
                  marginBottom: `${dividerGapBottom}px`, 
                  width: '100%',
                  display: 'block'
                }} 
              />
            )}
          </div>
        ) : (
          <div>
            <span 
              style={{
                ...nameStroke,
                fontFamily: nameFont,
                fontSize: `${nameFontSize}px`,
                fontWeight: 900,
                color: colorName,
                letterSpacing: `${nameLetterSpacing}em`,
                lineHeight: nameLineHeight,
                display: 'block',
                marginTop: `${nameGapTop}px`,
                paddingBottom: '0px',
                textTransform: isUppercase ? 'uppercase' : 'none',
                whiteSpace: 'nowrap'
              }}
            >
              {studentName}
            </span>
            
            {dividerStyle !== 'none' && (
              <div 
                style={{ 
                  borderBottom: `${dividerThickness}px ${dividerStyle} ${colorDivider}`, 
                  marginTop: `${nameGapBottom}px`,
                  marginBottom: `${dividerGapBottom}px`, 
                  width: '90%',
                  display: 'block'
                }} 
              />
            )}
          </div>
        )}

        <table style={{ borderCollapse: 'collapse', borderSpacing: 0, border: 'none', padding: 0, margin: 0, width: 'auto' }}>
          <tbody>
            <tr style={{ height: `${rowHeight}px` }}>
              <td style={{ verticalAlign: 'middle', padding: 0, fontSize: `${labelFontSize}px`, fontWeight: 800, color: colorLabel, width: `${labelColWidth}px`, lineHeight: 1, whiteSpace: 'nowrap', height: `${rowHeight}px` }}>
                {nisLabel}
              </td>
              <td style={{ verticalAlign: 'middle', padding: `0 ${colonGap}px`, fontSize: `${labelFontSize}px`, fontWeight: 800, color: colorColon, lineHeight: 1, textAlign: 'center', width: '6px', height: `${rowHeight}px` }}>
                :
              </td>
              <td style={{ verticalAlign: 'middle', padding: 0, fontFamily: valueFontFamily, fontSize: `${valueFontSize}px`, fontWeight: 700, color: colorValue, letterSpacing: '0.03em', lineHeight: 1, whiteSpace: 'nowrap', height: `${rowHeight}px` }}>
                {nisOrCode || '-'}
              </td>
            </tr>
            <tr style={{ height: `${rowSpacing}px` }}>
              <td colSpan={3} style={{ padding: 0, height: `${rowSpacing}px` }}></td>
            </tr>
            <tr style={{ height: `${rowHeight}px` }}>
              <td style={{ verticalAlign: 'middle', padding: 0, fontSize: `${labelFontSize}px`, fontWeight: 800, color: colorLabel, width: `${labelColWidth}px`, lineHeight: 1, whiteSpace: 'nowrap', height: `${rowHeight}px` }}>
                KELAS
              </td>
              <td style={{ verticalAlign: 'middle', padding: `0 ${colonGap}px`, fontSize: `${labelFontSize}px`, fontWeight: 800, color: colorColon, lineHeight: 1, textAlign: 'center', width: '6px', height: `${rowHeight}px` }}>
                :
              </td>
              <td style={{ verticalAlign: 'middle', padding: 0, fontFamily: valueFontFamily, fontSize: `${valueFontSize}px`, fontWeight: 700, color: colorValue, letterSpacing: '0.03em', lineHeight: 1, whiteSpace: 'nowrap', height: `${rowHeight}px` }}>
                {displayClassName}
              </td>
            </tr>
            {idSantri && (
              <>
                <tr style={{ height: `${rowSpacing}px` }}>
                  <td colSpan={3} style={{ padding: 0, height: `${rowSpacing}px` }}></td>
                </tr>
                <tr style={{ height: `${rowHeight}px` }}>
                  <td style={{ verticalAlign: 'middle', padding: 0, fontSize: `${labelFontSize}px`, fontWeight: 800, color: colorLabel, width: `${labelColWidth}px`, lineHeight: 1, whiteSpace: 'nowrap', height: `${rowHeight}px` }}>
                    ID SANTRI
                  </td>
                  <td style={{ verticalAlign: 'middle', padding: `0 ${colonGap}px`, fontSize: `${labelFontSize}px`, fontWeight: 800, color: colorColon, lineHeight: 1, textAlign: 'center', width: '6px', height: `${rowHeight}px` }}>
                    :
                  </td>
                  <td style={{ verticalAlign: 'middle', padding: 0, fontFamily: valueFontFamily, fontSize: `${valueFontSize}px`, fontWeight: 700, color: colorValue, letterSpacing: '0.03em', lineHeight: 1, whiteSpace: 'nowrap', height: `${rowHeight}px` }}>
                    {idSantri}
                  </td>
                </tr>
              </>
            )}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      {(layout.footer?.show !== false) && (() => {
        const footer: CardTemplateLayout['footer'] = layout.footer || ({} as CardTemplateLayout['footer']);
        const isFreeMode = footer.positionMode === 'free';

        const leftText = (footer.text !== undefined ? footer.text : 'KARTU IDENTITAS RESMI SANTRI').replace(/\{academicYear\}/g, academicYear);
        const rightText = (footer.rightText !== undefined ? footer.rightText : `TP ${academicYear}`).replace(/\{academicYear\}/g, academicYear);
        
        const showLeftText = footer.showLeftText !== false && Boolean(leftText && leftText.trim().length > 0);
        const showRightText = footer.showRightText !== false && Boolean(rightText && rightText.trim().length > 0);
        const showIcon = footer.showIcon !== false;

        const leftColor = footer.leftTextColor || footer.textColor || (footer.useBgColor ? '#ffffff' : config.primaryTextColor);
        const rightColor = footer.rightTextColor || footer.textColor || (footer.useBgColor ? '#ffffff' : config.accentColor);
        const iconColor = footer.iconColor || footer.leftTextColor || footer.textColor || (footer.useBgColor ? '#ffffff' : config.accentColor);

        const leftFontSize = footer.leftFontSize || footer.fontSize || 5.2;
        const rightFontSize = footer.rightFontSize || (footer.fontSize ? footer.fontSize + 0.3 : 5.5);
        const iconSize = footer.iconSize || 10;

        const leftOffsetX = footer.leftTextX !== undefined ? footer.leftTextX : (footer.useBgColor ? 14 : 14);
        const leftOffsetY = footer.leftTextY || 0;
        const rightOffsetRight = footer.rightTextRight !== undefined ? footer.rightTextRight : (footer.useBgColor ? 14 : 14);
        const rightOffsetY = footer.rightTextY || 0;

        const bgStyle = footer.useBgColor
          ? (footer.bgColor2 && footer.bgColor2 !== footer.bgColor
              ? `linear-gradient(to right, ${footer.bgColor || config.accentColor}, ${footer.bgColor2})`
              : (footer.bgColor || config.accentColor))
          : 'transparent';

        const borderTopStyle = footer.borderTopWidth && footer.borderTopWidth > 0
          ? `${footer.borderTopWidth}px solid ${footer.borderTopColor || config.accentLightColor || '#fde047'}`
          : undefined;

        const barBottom = footer.bottom !== undefined ? footer.bottom : (footer.useBgColor ? 0 : 4);
        const barLeft = footer.left !== undefined ? footer.left : (footer.useBgColor ? 0 : 14);
        const barRight = footer.right !== undefined ? footer.right : (footer.useBgColor ? 0 : 14);
        const barH = footer.h || 18;

        if (isFreeMode) {
          return (
            <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
              <FooterBlockSvg 
                footer={footer} 
                defaultBgColor={config.accentColor || '#064e3b'} 
                defaultAccentColor={config.accentLightColor || '#d97706'} 
                cardRadius={cardRadius}
                uniqueId={`ftr_front_${config.id || 'tpl'}`}
              />
              {showLeftText && (
                <div 
                  style={{
                    position: 'absolute',
                    left: `${leftOffsetX}px`,
                    bottom: `${barBottom + 3.5 + leftOffsetY}px`,
                    textAlign: footer.leftTextAlign || 'left',
                    zIndex: 5,
                    lineHeight: 1
                  }}
                >
                  <span style={{ 
                    ...footerStroke,
                    display: 'inline-flex', 
                    alignItems: 'center', 
                    gap: '3.5px', 
                    fontSize: `${leftFontSize}px`, 
                    fontWeight: 800, 
                    color: leftColor, 
                    letterSpacing: '0.04em',
                    lineHeight: 1
                  }}>
                    {showIcon && renderFooterIconSvg(footer.iconType, iconColor, iconSize)}
                    <span style={{ display: 'inline-block', verticalAlign: 'middle', lineHeight: 1 }}>{leftText}</span>
                  </span>
                </div>
              )}
              {showRightText && (
                <div 
                  style={{
                    position: 'absolute',
                    ...(footer.rightTextX !== undefined 
                      ? { left: `${footer.rightTextX}px` } 
                      : { right: `${rightOffsetRight}px` }),
                    bottom: `${barBottom + 3.5 + rightOffsetY}px`,
                    textAlign: footer.rightTextAlign || 'right',
                    zIndex: 5,
                    lineHeight: 1
                  }}
                >
                  <span style={{ 
                    ...footerStroke,
                    fontSize: `${rightFontSize}px`, 
                    fontWeight: 800, 
                    color: rightColor, 
                    letterSpacing: '0.04em',
                    lineHeight: 1,
                    display: 'inline-block',
                    verticalAlign: 'middle'
                  }}>
                    {rightText}
                  </span>
                </div>
              )}
            </div>
          );
        }

        return (
          <div 
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: `${barH + barBottom + 10}px`,
              pointerEvents: 'none',
              zIndex: 5
            }}
          >
            <FooterBlockSvg 
              footer={footer} 
              defaultBgColor={config.accentColor || '#064e3b'} 
              defaultAccentColor={config.accentLightColor || '#d97706'} 
              cardRadius={cardRadius}
              uniqueId={`ftr_front_${config.id || 'tpl'}`}
            />
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: `${barBottom}px`,
                height: `${barH}px`,
                boxSizing: 'border-box',
                zIndex: 5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: 0
              }}
            >
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                paddingLeft: `${leftOffsetX}px`,
                transform: `translateY(${-leftOffsetY}px)`,
                lineHeight: 1
              }}>
                {showLeftText && (
                  <span style={{ 
                    ...footerStroke,
                    display: 'inline-flex', 
                    alignItems: 'center', 
                    gap: '3.5px', 
                    fontSize: `${leftFontSize}px`, 
                    fontWeight: 800, 
                    color: leftColor, 
                    letterSpacing: '0.04em',
                    lineHeight: 1,
                    textAlign: footer.leftTextAlign || 'left'
                  }}>
                    {showIcon && renderFooterIconSvg(footer.iconType, iconColor, iconSize)}
                    <span style={{ display: 'inline-block', verticalAlign: 'middle', lineHeight: 1 }}>{leftText}</span>
                  </span>
                )}
              </div>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                paddingRight: `${rightOffsetRight}px`,
                transform: `translateY(${-rightOffsetY}px)`,
                lineHeight: 1
              }}>
                {showRightText && (
                  <span style={{ 
                    ...footerStroke,
                    fontSize: `${rightFontSize}px`, 
                    fontWeight: 800, 
                    color: rightColor, 
                    letterSpacing: '0.04em',
                    lineHeight: 1,
                    display: 'inline-block',
                    verticalAlign: 'middle',
                    textAlign: footer.rightTextAlign || 'right'
                  }}>
                    {rightText}
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

const DEFAULT_RULES = [
  'Identitas resmi santri Ponpes Islamic Centre At-Tauhid.',
  'Wajib dibawa saat berkegiatan di lingkungan pesantren.',
  'Wajib menjaga kartu dari kerusakan atau kehilangan.',
  'Bila menemukan kartu ini, mohon hubungi pihak pondok.',
  'Tidak memindahtangankan kartu kepada orang lain.'
];

export const DynamicCardBack: React.FC<DynamicCardBackProps> = ({
  config,
  cardIdCode = 'IC-SMP-2026-0001',
  websiteUrl = 'https://ic-attauhid.ponpes.id/',
  whatsappNumber = '085268680049'
}) => {
  const layout = config.layout;
  const backLayout = layout.back || {
    header: layout.header,
    rules: { x: 16, y: 46, right: 90, fontSize: 5.6 },
    verifyBadge: { x: 236, y: 44, w: 68, h: 72, show: true }
  };
  const backHeader = backLayout.header || layout.header;

  const rules = (backLayout.customRules && backLayout.customRules.length > 0) 
    ? backLayout.customRules 
    : DEFAULT_RULES;

  const backHeaderFont = getFontFamilyCss(backHeader.fontFamily);
  const backHeaderFontSize = backHeader.institutionFontSize || 8.5;
  const backSubtitleFontSize = backHeader.subtitleFontSize || 5.2;
  const backHeaderLineSpacing = backHeader.lineSpacing !== undefined ? backHeader.lineSpacing : 1.5;
  const backColorInstitution = backHeader.colorInstitution || config.primaryTextColor || '#1b4332';
  const backColorSubtitle = backHeader.colorSubtitle || config.secondaryTextColor || '#40916c';
  const backHeaderStroke = getTextStrokeStyle(backHeader.strokeWidth, backHeader.strokeColor);
  const footerStroke = getTextStrokeStyle(layout.footer?.strokeWidth, layout.footer?.strokeColor);
  const backLogo = layout.back?.logo || layout.logo;

  const rulesLineSpacing = backLayout.rules.lineSpacing !== undefined ? backLayout.rules.lineSpacing : 3.5;
  const rulesFontSize = backLayout.rules.fontSize || 5.6;
  const rulesTextColor = backLayout.rules.textColor || '#1e293b';
  const rulesIconColor = backLayout.rules.iconColor || config.accentColor || '#2d6a4f';
  const showVerify = backLayout.verifyBadge?.show !== false;
  const cardRadius = layout.cardBorderRadius !== undefined ? layout.cardBorderRadius : 9;

  // Back Footer Dynamic Configuration
  const backFooter: BackFooterConfig = backLayout.footer || layout.footer || ({} as BackFooterConfig);
  const backFooterUseBg = backFooter.useBgColor ?? false;
  const backFooterBgColor = backFooter.bgColor || config.accentColor || '#40916c';
  const backFooterH = backFooter.h || 18;
  const backFooterBottom = backFooter.bottom !== undefined ? backFooter.bottom : 0;
  const backFooterFontSize = backFooter.fontSize || 5.2;
  const backFooterLabelFontSize = Math.max(3.5, backFooterFontSize - 0.4);

  // Global default back footer colors
  const defaultLabelColor = backFooter.colorLabel || (backFooterUseBg ? '#ffffff' : (config.accentColor || '#40916c'));
  const defaultValueColor = backFooter.colorValue || (backFooterUseBg ? '#ffffff' : (config.primaryTextColor || '#1b4332'));
  const defaultIconColor = backFooter.colorIcon || (backFooterUseBg ? '#ffffff' : (config.accentColor || '#40916c'));
  const dividerColor = backFooter.colorDivider || (backFooterUseBg ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.15)');

  // Per-word / per-element color overrides
  const webLabelColor = backFooter.colorWebLabel || defaultLabelColor;
  const webValueColor = backFooter.colorWebValue || defaultValueColor;
  const webIconColor = backFooter.colorWebIcon || defaultIconColor;

  const waLabelColor = backFooter.colorWaLabel || defaultLabelColor;
  const waValueColor = backFooter.colorWaValue || defaultValueColor;
  const waIconColor = backFooter.colorWaIcon || defaultIconColor;

  const idLabelColor = backFooter.colorIdLabel || defaultLabelColor;
  const idValueColor = backFooter.colorIdValue || defaultValueColor;
  const idIconColor = backFooter.colorIdIcon || defaultIconColor;

  const backFooterStroke = getTextStrokeStyle(backFooter.strokeWidth, backFooter.strokeColor);

  const isSynced = backLayout.syncWithFront !== false;
  const backAccent = isSynced ? config.accentColor : (backLayout.accentColor || config.accentColor);
  const backAccentLight = isSynced ? (config.accentLightColor || config.accentColor) : (backLayout.accentLightColor || backLayout.accentColor || config.accentColor);
  const backPrimary = isSynced ? config.primaryTextColor : (backLayout.primaryTextColor || config.primaryTextColor);
  const backSecondary = isSynced ? config.secondaryTextColor : (backLayout.secondaryTextColor || config.secondaryTextColor);
  const backBgUrl = isSynced ? config.backgroundUrl : (backLayout.backgroundUrl !== undefined ? backLayout.backgroundUrl : config.backgroundUrl);
  const backOrnament = isSynced ? (layout.ornament || {}) : (backLayout.ornament || layout.ornament || {});

  const backConfig: CardTemplateConfig = {
    ...config,
    accentColor: backAccent,
    accentLightColor: backAccentLight,
    primaryTextColor: backPrimary,
    secondaryTextColor: backSecondary,
    backgroundUrl: backBgUrl,
    layout: {
      ...layout,
      ornament: backOrnament
    }
  };

  return (
    <div 
      className="id-card-element id-card-back"
      style={{
        position: 'relative',
        width: '324px',
        height: '204px',
        borderRadius: `${cardRadius}px`,
        overflow: 'hidden',
        boxSizing: 'border-box',
        backgroundColor: '#ffffff',
        fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
      }}
    >
      {/* Background Image */}
      {backBgUrl && backBgUrl.trim() !== '' && (
        <img 
          src={backBgUrl} 
          alt="" 
          crossOrigin="anonymous"
          onError={(e) => { e.currentTarget.style.display = 'none'; }}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            zIndex: 1
          }} 
        />
      )}

      {/* Islamic Vector & Ornament Background */}
      <IslamicCardBackgroundSvg config={backConfig} isBack={true} uniqueId="back_preview" />

      {/* Header Block Banner */}
      <HeaderBlockSvg header={backHeader} defaultBgColor={backPrimary} defaultAccentColor={backAccent} isBack={true} uniqueId="back_hdr" />

      {/* Logo Belakang */}
      {backLogo.show !== false && (
        <div 
          style={{
            position: 'absolute',
            left: `${backLogo.x}px`,
            top: `${backLogo.y}px`,
            width: `${backLogo.w || 38}px`,
            height: `${backLogo.h || 38}px`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 5,
            filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.15))'
          }}
        >
          <img src="/logo-ict.png" alt="Logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
        </div>
      )}

      {/* Header */}
      <div 
        style={{
          position: 'absolute',
          left: `${backHeader.x}px`,
          top: `${backHeader.y}px`,
          right: backHeader.right !== undefined ? `${backHeader.right}px` : '14px',
          textAlign: backHeader.textAlign || 'left',
          zIndex: 5,
          display: 'flex',
          flexDirection: 'column',
          lineHeight: 1.15
        }}
      >
        <div 
          style={{
            ...backHeaderStroke,
            fontFamily: backHeaderFont,
            fontSize: `${backHeaderFontSize}px`,
            fontWeight: 900,
            color: backColorInstitution,
            letterSpacing: '0.04em',
            marginBottom: `${backHeaderLineSpacing}px`,
            display: 'block'
          }}
        >
          TATA TERTIB &amp; KETENTUAN KARTU
        </div>
        <div 
          style={{
            ...backHeaderStroke,
            fontSize: `${backSubtitleFontSize}px`,
            fontWeight: 800,
            color: backColorSubtitle,
            letterSpacing: '0.03em',
            display: 'block'
          }}
        >
          PONPES ISLAMIC CENTRE AT-TAUHID BANGKA BELITUNG
        </div>
      </div>

      {/* Body: Rules List */}
      <div 
        style={{
          position: 'absolute',
          left: `${backLayout.rules.x}px`,
          top: `${backLayout.rules.y}px`,
          right: showVerify ? `${324 - backLayout.verifyBadge.x + 8}px` : (backLayout.rules.right !== undefined ? `${backLayout.rules.right}px` : '16px'),
          zIndex: 5,
          boxSizing: 'border-box'
        }}
      >
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: `${rulesLineSpacing}px` }}>
          {rules.map((rule, i) => (
            <li 
              key={i} 
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: `${rulesFontSize}px`,
                fontWeight: 600,
                color: rulesTextColor,
                lineHeight: 1.2,
                paddingBottom: '2px',
                borderBottom: '1px dotted rgba(0,0,0,0.1)'
              }}
            >
              <div 
                style={{
                  width: '9.5px',
                  height: '9.5px',
                  borderRadius: '50%',
                  backgroundColor: rulesIconColor,
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                <svg xmlns="http://www.w3.org/2000/svg" style={{ width: '5.5px', height: '5.5px' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <span>{rule}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Verification badge */}
      {showVerify && (
        <div 
          style={{
            position: 'absolute',
            left: `${backLayout.verifyBadge.x}px`,
            top: `${backLayout.verifyBadge.y}px`,
            width: `${backLayout.verifyBadge.w || 68}px`,
            height: `${backLayout.verifyBadge.h || 72}px`,
            backgroundColor: backLayout.verifyBadge.bgColor || config.primaryTextColor || '#1b4332',
            border: `1.5px solid ${backLayout.verifyBadge.borderColor || config.accentColor || '#52b788'}`,
            borderRadius: '6px',
            padding: '5px 3px',
            color: '#ffffff',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '4px',
            textAlign: 'center',
            boxSizing: 'border-box',
            boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
            zIndex: 5
          }}
        >
          <div style={{ fontFamily: "'Inter', sans-serif", fontSize: '6px', fontWeight: 900, color: '#ffffff', letterSpacing: '0.06em', textTransform: 'uppercase', lineHeight: 1 }}>
            VERIFIKASI
          </div>
          <div style={{ width: '22px', height: '28px', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg viewBox="0 0 48 72" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', height: '100%' }}>
              <rect x="2" y="2" width="44" height="68" rx="8" stroke="white" strokeWidth="2.5" />
              <line x1="18" y1="6" x2="30" y2="6" stroke="white" strokeWidth="2" strokeLinecap="round" />
              <g stroke="white" strokeWidth="2"><rect x="12" y="16" width="24" height="24" rx="2" strokeDasharray="4 2" /><rect x="16" y="20" width="6" height="6" fill="white" /><rect x="26" y="20" width="6" height="6" fill="white" /><rect x="16" y="30" width="6" height="6" fill="white" /><rect x="26" y="30" width="4" height="4" fill="white" /></g>
              <line x1="16" y1="52" x2="32" y2="52" stroke="white" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
          <div style={{ fontFamily: 'monospace', fontSize: '5px', fontWeight: 700, color: '#a7f3d0', letterSpacing: '0.05em', lineHeight: 1 }}>
            {cardIdCode}
          </div>
        </div>
      )}

      {/* Back Footer with Per-Word Dynamic Colors */}
      {(backFooter.show !== false) && (
        <div 
          style={{
            position: 'absolute',
            left: backFooterUseBg ? 0 : '16px',
            right: backFooterUseBg ? 0 : '16px',
            bottom: `${backFooterBottom}px`,
            height: `${backFooterH}px`,
            backgroundColor: backFooterUseBg ? backFooterBgColor : 'transparent',
            borderRadius: backFooterUseBg ? `0 0 ${cardRadius}px ${cardRadius}px` : '0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: backFooterUseBg ? '0 14px' : '0',
            boxSizing: 'border-box',
            zIndex: 5
          }}
        >
          {/* WEB */}
          <div style={{ ...backFooterStroke, display: 'flex', alignItems: 'center', gap: '3px' }}>
            <svg xmlns="http://www.w3.org/2000/svg" style={{ width: 8, height: 8, color: webIconColor, flexShrink: 0 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="12" cy="12" r="10" /><line x1="2" y1="12" x2="22" y2="12" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
            <span style={{ fontSize: `${backFooterLabelFontSize}px`, fontWeight: 900, color: webLabelColor }}>WEB:</span>
            <span style={{ fontSize: `${backFooterFontSize}px`, fontWeight: 700, color: webValueColor }}>{websiteUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')}</span>
          </div>

          <div style={{ width: '1px', height: '8px', backgroundColor: dividerColor }} />

          {/* WA */}
          <div style={{ ...backFooterStroke, display: 'flex', alignItems: 'center', gap: '3px' }}>
            <svg xmlns="http://www.w3.org/2000/svg" style={{ width: 8, height: 8, color: waIconColor, flexShrink: 0 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
            <span style={{ fontSize: `${backFooterLabelFontSize}px`, fontWeight: 900, color: waLabelColor }}>WA:</span>
            <span style={{ fontSize: `${backFooterFontSize}px`, fontWeight: 700, color: waValueColor }}>{whatsappNumber}</span>
          </div>

          <div style={{ width: '1px', height: '8px', backgroundColor: dividerColor }} />

          {/* ID */}
          <div style={{ ...backFooterStroke, display: 'flex', alignItems: 'center', gap: '3px' }}>
            <svg xmlns="http://www.w3.org/2000/svg" style={{ width: 8, height: 8, color: idIconColor, flexShrink: 0 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            <span style={{ fontSize: `${backFooterLabelFontSize}px`, fontWeight: 900, color: idLabelColor }}>ID:</span>
            <span style={{ fontSize: `${backFooterFontSize}px`, fontWeight: 700, color: idValueColor }}>{cardIdCode}</span>
          </div>
        </div>
      )}
    </div>
  );
};

// HTML String generator for PDF/Printing
export const renderDynamicFrontHtml = (
  config: CardTemplateConfig,
  studentName: string,
  nisOrCode: string,
  nisLabel: string,
  classNameLabel: string,
  tingkat: string,
  qrDataUrl: string,
  academicYear: string = '2026/2027',
  idSantri?: string
): string => {
  const displayClassName = formatClassNameOnly(classNameLabel);
  const fullInstitutionName = getFullInstitutionName(tingkat);
  const layout = config.layout;
  const header: HeaderLayoutConfig = layout.header || ({} as HeaderLayoutConfig);
  const info: InfoLayoutConfig = layout.info || ({} as InfoLayoutConfig);

  const headerFont = getFontFamilyCss(header.fontFamily);
  const nameFont = getFontFamilyCss(info.fontFamily);

  const institutionFontSize = header.institutionFontSize || (fullInstitutionName.length > 25 ? 7.5 : 9.5);
  const subtitleFontSize = header.subtitleFontSize || 5.5;
  const locationFontSize = header.locationFontSize || 5.2;
  const headerLineSpacing = header.lineSpacing !== undefined ? header.lineSpacing : 1.5;

  const colorSubtitle = header.colorSubtitle || config.accentColor || '#2d6a4f';
  const colorInstitution = header.colorInstitution || config.primaryTextColor || '#1b4332';
  const colorLocation = header.colorLocation || config.secondaryTextColor || '#40916c';

  const headerStrokeCss = getTextStrokeCss(header.strokeWidth, header.strokeColor);
  const nameStrokeCss = getTextStrokeCss(info.nameStrokeWidth, info.nameStrokeColor);
  const footerStrokeCss = getTextStrokeCss(layout.footer?.strokeWidth, layout.footer?.strokeColor);

  const showNameLabel = info.showNameLabel !== false;
  const nameLabelText = info.nameLabelText || 'NAMA SANTRI';
  const nameLabelFontSize = info.nameLabelFontSize || 5.0;
  const nameLabelLetterSpacing = info.nameLabelLetterSpacing !== undefined ? info.nameLabelLetterSpacing : 0.04;
  const colorNameLabel = info.colorNameLabel || info.colorLabel || config.secondaryTextColor || '#40916c';
  const nameLabelGapBottom = info.nameLabelGapBottom !== undefined ? info.nameLabelGapBottom : 1.0;

  const nameFontSize = info.nameFontSize || 9.5;
  const nameLetterSpacing = info.nameLetterSpacing !== undefined ? info.nameLetterSpacing : 0.02;
  const nameLineHeight = info.nameLineHeight !== undefined ? info.nameLineHeight : 1.2;
  const nameGapTop = info.nameGapTop !== undefined ? info.nameGapTop : 1.0;
  const nameGapBottom = info.nameGapBottom !== undefined ? info.nameGapBottom : (info.dividerSpacing !== undefined ? info.dividerSpacing : 3.5);
  const colorName = info.colorName || config.primaryTextColor || '#1b4332';
  const isUppercase = info.nameUppercase !== false;

  const dividerStyle = info.dividerStyle || 'dotted';
  const dividerWidthMode = info.dividerWidthMode || 'auto';
  const dividerThickness = info.dividerThickness !== undefined ? info.dividerThickness : 1.5;
  const dividerGapBottom = info.dividerGapBottom !== undefined ? info.dividerGapBottom : 6.0;
  const colorDivider = info.colorDivider || config.accentColor || '#52b788';
  const isAutoDivider = dividerWidthMode === 'auto';

  const labelFontSize = info.labelFontSize || 5.2;
  const valueFontSize = info.valueFontSize || 6.5;
  const labelColWidth = info.labelColWidth !== undefined ? info.labelColWidth : 28;
  const colonGap = info.colonGap !== undefined ? info.colonGap : 3;
  const rowSpacing = info.rowSpacing !== undefined ? info.rowSpacing : 3;
  const rowHeight = info.rowHeight !== undefined ? info.rowHeight : 14;
  const colorLabel = info.colorLabel || config.secondaryTextColor || '#40916c';
  const colorValue = info.colorValue || config.primaryTextColor || '#1b4332';
  const colorColon = info.colorColon || colorValue;
  const valueFontFamily = info.valueFontFamily || "'IBM Plex Mono', monospace";
  const cardRadius = layout.cardBorderRadius !== undefined ? layout.cardBorderRadius : 9;

  return `
    <div class="id-card-element template-classic template-image-classic id-card-front card front" style="position: relative; width: 324px; height: 204px; border-radius: ${cardRadius}px; overflow: hidden; background: #ffffff; font-family: 'Inter', system-ui, sans-serif;">
      ${config.backgroundUrl && config.backgroundUrl.trim() !== '' ? `<img src="${config.backgroundUrl}" alt="" class="id-card-classic-bg-img" crossorigin="anonymous" style="position: absolute; top:0; left:0; width:100%; height:100%; object-fit: cover; z-index:1;" onerror="this.style.display='none';" />` : ''}

      ${renderIslamicBackgroundSvgHtml(config, false, 'export_front')}
      ${renderHeaderBlockSvgHtml(header, config.primaryTextColor, config.accentColor, false, 'export_front_hdr')}

      ${layout.logo.show !== false ? `
      <div style="position: absolute; left: ${layout.logo.x}px; top: ${layout.logo.y}px; width: ${layout.logo.w || 38}px; height: ${layout.logo.h || 38}px; display: flex; align-items: center; justify-content: center; z-index: 5;">
        <img src="/logo-ict.png" alt="Logo" style="width: 100%; height: 100%; object-fit: contain;" />
      </div>
      ` : ''}

      <div style="position: absolute; left: ${header.x}px; top: ${header.y}px; right: ${header.right !== undefined ? header.right : 14}px; text-align: ${header.textAlign || 'left'}; z-index: 5; display: flex; flex-direction: column; line-height: 1.15;">
        <span style="${headerStrokeCss} font-size: ${subtitleFontSize}px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: ${colorSubtitle}; margin-bottom: ${headerLineSpacing}px; display: block;">
          PONPES ISLAMIC CENTRE AT-TAUHID
        </span>
        <span style="${headerStrokeCss} font-family: ${headerFont}; font-size: ${institutionFontSize}px; font-weight: 900; color: ${colorInstitution}; white-space: nowrap; letter-spacing: 0.01em; display: block; margin-bottom: ${headerLineSpacing}px;">
          ${fullInstitutionName}
        </span>
        <span style="${headerStrokeCss} font-size: ${locationFontSize}px; font-weight: 800; color: ${colorLocation}; letter-spacing: 0.05em; display: block;">
          PANGKALPINANG • BANGKA BELITUNG
        </span>
      </div>

      ${layout.qr.show !== false ? (() => {
        const qrW = layout.qr.w || 64;
        const qrH = layout.qr.h || 64;
        const useBorder = layout.qr.useBorder !== false && (layout.qr.borderWidth === undefined || layout.qr.borderWidth > 0);
        const borderWidth = layout.qr.borderWidth !== undefined ? layout.qr.borderWidth : 1.5;
        const borderRadius = layout.qr.borderRadius !== undefined ? layout.qr.borderRadius : 7;
        const borderColor = layout.qr.borderColor || config.accentColor || '#52b788';
        const bgColor = layout.qr.bgColor || (useBorder ? '#ffffff' : 'transparent');

        return `
        <div style="position: absolute; left: ${layout.qr.x}px; top: ${layout.qr.y}px; width: ${qrW}px; z-index: 5; display: flex; flex-direction: column; align-items: center;">
          <div style="width: ${qrW}px; height: ${qrH}px; background: ${bgColor}; border-radius: ${borderRadius}px; border: ${useBorder ? `${borderWidth}px solid ${borderColor}` : 'none'}; padding: ${useBorder ? '3px' : '0'}; display: flex; align-items: center; justify-content: center; box-sizing: border-box; box-shadow: ${useBorder ? '0 2px 6px rgba(0,0,0,0.08)' : 'none'};">
            <img src="${qrDataUrl}" alt="QR Code" style="width: 100%; height: 100%; object-fit: contain; border-radius: ${Math.max(0, borderRadius - 2)}px;" />
          </div>
        </div>
        `;
      })() : ''}

      <div style="position: absolute; left: ${info.x}px; top: ${info.y}px; right: ${info.right !== undefined ? info.right : 14}px; text-align: ${info.textAlign || 'left'}; z-index: 5;">
        ${showNameLabel ? `
          <span style="font-size: ${nameLabelFontSize}px; font-weight: 800; color: ${colorNameLabel}; letter-spacing: ${nameLabelLetterSpacing}em; display: block; margin-bottom: ${nameLabelGapBottom}px;">${nameLabelText}</span>
        ` : ''}
        
        ${isAutoDivider ? `
          <div style="display: inline-block; max-width: 100%;">
            <span class="name" style="${nameStrokeCss} font-family: ${nameFont}; font-size: ${nameFontSize}px; font-weight: 900; color: ${colorName}; letter-spacing: ${nameLetterSpacing}em; line-height: ${nameLineHeight}; display: block; margin-top: ${nameGapTop}px; padding-bottom: 0px; text-transform: ${isUppercase ? 'uppercase' : 'none'}; white-space: nowrap;">${studentName}</span>
            ${dividerStyle !== 'none' ? `<div style="border-bottom: ${dividerThickness}px ${dividerStyle} ${colorDivider}; margin-top: ${nameGapBottom}px; margin-bottom: ${dividerGapBottom}px; width: 100%; display: block;"></div>` : ''}
          </div>
        ` : `
          <div>
            <span class="name" style="${nameStrokeCss} font-family: ${nameFont}; font-size: ${nameFontSize}px; font-weight: 900; color: ${colorName}; letter-spacing: ${nameLetterSpacing}em; line-height: ${nameLineHeight}; display: block; margin-top: ${nameGapTop}px; padding-bottom: 0px; text-transform: ${isUppercase ? 'uppercase' : 'none'}; white-space: nowrap;">${studentName}</span>
            ${dividerStyle !== 'none' ? `<div style="border-bottom: ${dividerThickness}px ${dividerStyle} ${colorDivider}; margin-top: ${nameGapBottom}px; margin-bottom: ${dividerGapBottom}px; width: 90%; display: block;"></div>` : ''}
          </div>
        `}

        <table style="border-collapse: collapse; border-spacing: 0; border: none; padding: 0; margin: 0; width: auto;">
          <tbody>
            <tr style="height: ${rowHeight}px;">
              <td style="vertical-align: middle; padding: 0; font-size: ${labelFontSize}px; font-weight: 800; color: ${colorLabel}; width: ${labelColWidth}px; line-height: 1; white-space: nowrap; height: ${rowHeight}px;">
                ${nisLabel}
              </td>
              <td style="vertical-align: middle; padding: 0 ${colonGap}px; font-size: ${labelFontSize}px; font-weight: 800; color: ${colorColon}; line-height: 1; text-align: center; width: 6px; height: ${rowHeight}px;">
                :
              </td>
              <td style="vertical-align: middle; padding: 0; font-family: ${valueFontFamily}; font-size: ${valueFontSize}px; font-weight: 700; color: ${colorValue}; letter-spacing: 0.03em; line-height: 1; white-space: nowrap; height: ${rowHeight}px;">
                ${nisOrCode || '-'}
              </td>
            </tr>
            <tr style="height: ${rowSpacing}px;">
              <td colspan="3" style="padding: 0; height: ${rowSpacing}px;"></td>
            </tr>
            <tr style="height: ${rowHeight}px;">
              <td style="vertical-align: middle; padding: 0; font-size: ${labelFontSize}px; font-weight: 800; color: ${colorLabel}; width: ${labelColWidth}px; line-height: 1; white-space: nowrap; height: ${rowHeight}px;">
                KELAS
              </td>
              <td style="vertical-align: middle; padding: 0 ${colonGap}px; font-size: ${labelFontSize}px; font-weight: 800; color: ${colorColon}; line-height: 1; text-align: center; width: 6px; height: ${rowHeight}px;">
                :
              </td>
              <td style="vertical-align: middle; padding: 0; font-family: ${valueFontFamily}; font-size: ${valueFontSize}px; font-weight: 700; color: ${colorValue}; letter-spacing: 0.03em; line-height: 1; white-space: nowrap; height: ${rowHeight}px;">
                ${displayClassName}
              </td>
            </tr>
            ${idSantri ? `
            <tr style="height: ${rowSpacing}px;">
              <td colspan="3" style="padding: 0; height: ${rowSpacing}px;"></td>
            </tr>
            <tr style="height: ${rowHeight}px;">
              <td style="vertical-align: middle; padding: 0; font-size: ${labelFontSize}px; font-weight: 800; color: ${colorLabel}; width: ${labelColWidth}px; line-height: 1; white-space: nowrap; height: ${rowHeight}px;">
                ID SANTRI
              </td>
              <td style="vertical-align: middle; padding: 0 ${colonGap}px; font-size: ${labelFontSize}px; font-weight: 800; color: ${colorColon}; line-height: 1; text-align: center; width: 6px; height: ${rowHeight}px;">
                :
              </td>
              <td style="vertical-align: middle; padding: 0; font-family: ${valueFontFamily}; font-size: ${valueFontSize}px; font-weight: 700; color: ${colorValue}; letter-spacing: 0.03em; line-height: 1; white-space: nowrap; height: ${rowHeight}px;">
                ${idSantri}
              </td>
            </tr>
            ` : ''}
          </tbody>
        </table>
      </div>

      ${(layout.footer?.show !== false) ? (() => {
        const footer: CardTemplateLayout['footer'] = layout.footer || ({} as CardTemplateLayout['footer']);
        const isFreeMode = footer.positionMode === 'free';

        const leftText = (footer.text !== undefined ? footer.text : 'KARTU IDENTITAS RESMI SANTRI').replace(/\{academicYear\}/g, academicYear);
        const rightText = (footer.rightText !== undefined ? footer.rightText : `TP ${academicYear}`).replace(/\{academicYear\}/g, academicYear);
        
        const showLeftText = footer.showLeftText !== false && Boolean(leftText && leftText.trim().length > 0);
        const showRightText = footer.showRightText !== false && Boolean(rightText && rightText.trim().length > 0);
        const showIcon = footer.showIcon !== false;

        const leftColor = footer.leftTextColor || footer.textColor || (footer.useBgColor ? '#ffffff' : config.primaryTextColor);
        const rightColor = footer.rightTextColor || footer.textColor || (footer.useBgColor ? '#ffffff' : config.accentColor);
        const iconColor = footer.iconColor || footer.leftTextColor || footer.textColor || (footer.useBgColor ? '#ffffff' : config.accentColor);

        const leftFontSize = footer.leftFontSize || footer.fontSize || 5.2;
        const rightFontSize = footer.rightFontSize || (footer.fontSize ? footer.fontSize + 0.3 : 5.5);
        const iconSize = footer.iconSize || 10;

        const leftOffsetX = footer.leftTextX !== undefined ? footer.leftTextX : (footer.useBgColor ? 14 : 14);
        const leftOffsetY = footer.leftTextY || 0;
        const rightOffsetRight = footer.rightTextRight !== undefined ? footer.rightTextRight : (footer.useBgColor ? 14 : 14);
        const rightOffsetY = footer.rightTextY || 0;

        const bgCss = footer.useBgColor
          ? (footer.bgColor2 && footer.bgColor2 !== footer.bgColor
              ? `background: linear-gradient(to right, ${footer.bgColor || config.accentColor}, ${footer.bgColor2});`
              : `background-color: ${footer.bgColor || config.accentColor};`)
          : 'background-color: transparent;';

        const borderTopCss = footer.borderTopWidth && footer.borderTopWidth > 0
          ? `border-top: ${footer.borderTopWidth}px solid ${footer.borderTopColor || config.accentLightColor || '#fde047'};`
          : '';

        const barBottom = footer.bottom !== undefined ? footer.bottom : (footer.useBgColor ? 0 : 4);
        const barLeft = footer.left !== undefined ? footer.left : (footer.useBgColor ? 0 : 14);
        const barRight = footer.right !== undefined ? footer.right : (footer.useBgColor ? 0 : 14);
        const barH = footer.h || 18;

        if (isFreeMode) {
          return `
          <div style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none;">
            ${renderFooterBlockSvgHtml(footer, config.accentColor || '#064e3b', config.accentLightColor || '#d97706', `ftr_front_${config.id || 'tpl'}`)}
            ${showLeftText ? `
              <div style="position: absolute; left: ${leftOffsetX}px; bottom: ${barBottom + 3.5 + leftOffsetY}px; text-align: ${footer.leftTextAlign || 'left'}; z-index: 5; line-height: 1;">
                <span style="${footerStrokeCss} display: inline-flex; align-items: center; gap: 3.5px; font-size: ${leftFontSize}px; font-weight: 800; color: ${leftColor}; letter-spacing: 0.04em; line-height: 1;">
                  ${showIcon ? renderFooterIconHtml(footer.iconType, iconColor, iconSize) : ''}
                  <span style="display: inline-block; vertical-align: middle; line-height: 1;">${leftText}</span>
                </span>
              </div>
            ` : ''}
            ${showRightText ? `
              <div style="position: absolute; ${footer.rightTextX !== undefined ? `left: ${footer.rightTextX}px;` : `right: ${rightOffsetRight}px;`} bottom: ${barBottom + 3.5 + rightOffsetY}px; text-align: ${footer.rightTextAlign || 'right'}; z-index: 5; line-height: 1;">
                <span style="${footerStrokeCss} font-size: ${rightFontSize}px; font-weight: 800; color: ${rightColor}; letter-spacing: 0.04em; line-height: 1; display: inline-block; vertical-align: middle;">
                  ${rightText}
                </span>
              </div>
            ` : ''}
          </div>
          `;
        }

        return `
        <div style="position: absolute; left: 0; right: 0; bottom: 0; height: ${barH + barBottom + 10}px; pointer-events: none; z-index: 5;">
          ${renderFooterBlockSvgHtml(footer, config.accentColor || '#064e3b', config.accentLightColor || '#d97706', `ftr_front_${config.id || 'tpl'}`)}
          <div style="position: absolute; left: 0; right: 0; bottom: ${barBottom}px; height: ${barH}px; box-sizing: border-box; z-index: 5; display: flex; align-items: center; justify-content: space-between; padding: 0;">
            <div style="display: inline-flex; align-items: center; padding-left: ${leftOffsetX}px; transform: translateY(${-leftOffsetY}px); line-height: 1;">
              ${showLeftText ? `
                <span style="${footerStrokeCss} display: inline-flex; align-items: center; gap: 3.5px; font-size: ${leftFontSize}px; font-weight: 800; color: ${leftColor}; letter-spacing: 0.04em; line-height: 1; text-align: ${footer.leftTextAlign || 'left'};">
                  ${showIcon ? renderFooterIconHtml(footer.iconType, iconColor, iconSize) : ''}
                  <span style="display: inline-block; vertical-align: middle; line-height: 1;">${leftText}</span>
                </span>
              ` : ''}
            </div>
            <div style="display: inline-flex; align-items: center; padding-right: ${rightOffsetRight}px; transform: translateY(${-rightOffsetY}px); line-height: 1;">
              ${showRightText ? `
                <span style="${footerStrokeCss} font-size: ${rightFontSize}px; font-weight: 800; color: ${rightColor}; letter-spacing: 0.04em; line-height: 1; display: inline-block; vertical-align: middle; text-align: ${footer.rightTextAlign || 'right'};">
                  ${rightText}
                </span>
              ` : ''}
            </div>
          </div>
        </div>
        `;
      })() : ''}
    </div>
  `;
};

export const renderDynamicBackHtml = (
  config: CardTemplateConfig,
  cardIdCode: string = 'IC-SMP-2026-0001',
  websiteUrl: string = 'https://ic-attauhid.ponpes.id/',
  whatsappNumber: string = '085268680049'
): string => {
  const layout = config.layout;
  const backLayout = layout.back || {
    header: layout.header,
    rules: { x: 16, y: 46, right: 90, fontSize: 5.6 },
    verifyBadge: { x: 236, y: 44, w: 68, h: 72, show: true }
  };
  const backHeader = backLayout.header || layout.header;
  const defaultRules = [
    'Identitas resmi santri Ponpes Islamic Centre At-Tauhid.',
    'Wajib dibawa saat berkegiatan di lingkungan pesantren.',
    'Wajib menjaga kartu dari kerusakan atau kehilangan.',
    'Bila menemukan kartu ini, mohon hubungi pihak pondok.',
    'Tidak memindahtangankan kartu kepada orang lain.'
  ];
  const rules = (backLayout.customRules && backLayout.customRules.length > 0) 
    ? backLayout.customRules 
    : defaultRules;
  const showVerify = backLayout.verifyBadge?.show !== false;

  const backHeaderFont = getFontFamilyCss(backHeader.fontFamily);
  const backHeaderFontSize = backHeader.institutionFontSize || 8.5;
  const backSubtitleFontSize = backHeader.subtitleFontSize || 5.2;
  const backHeaderLineSpacing = backHeader.lineSpacing !== undefined ? backHeader.lineSpacing : 1.5;
  const backColorInstitution = backHeader.colorInstitution || config.primaryTextColor || '#1b4332';
  const backColorSubtitle = backHeader.colorSubtitle || config.secondaryTextColor || '#40916c';
  const backHeaderStrokeCss = getTextStrokeCss(backHeader.strokeWidth, backHeader.strokeColor);
  const footerStrokeCss = getTextStrokeCss(layout.footer?.strokeWidth, layout.footer?.strokeColor);

  const rulesLineSpacing = backLayout.rules.lineSpacing !== undefined ? backLayout.rules.lineSpacing : 3.5;
  const rulesFontSize = backLayout.rules.fontSize || 5.6;
  const rulesTextColor = backLayout.rules.textColor || '#1e293b';
  const rulesIconColor = backLayout.rules.iconColor || config.accentColor || '#2d6a4f';
  const cardRadius = layout.cardBorderRadius !== undefined ? layout.cardBorderRadius : 9;
  const backLogo = layout.back?.logo || layout.logo;

  // Back Footer Dynamic Configuration
  const backFooter: BackFooterConfig = backLayout.footer || layout.footer || ({} as BackFooterConfig);
  const backFooterUseBg = backFooter.useBgColor ?? false;
  const backFooterBgColor = backFooter.bgColor || config.accentColor || '#40916c';
  const backFooterH = backFooter.h || 18;
  const backFooterBottom = backFooter.bottom !== undefined ? backFooter.bottom : 0;
  const backFooterFontSize = backFooter.fontSize || 5.2;
  const backFooterLabelFontSize = Math.max(3.5, backFooterFontSize - 0.4);

  // Global default back footer colors
  const defaultLabelColor = backFooter.colorLabel || (backFooterUseBg ? '#ffffff' : (config.accentColor || '#40916c'));
  const defaultValueColor = backFooter.colorValue || (backFooterUseBg ? '#ffffff' : (config.primaryTextColor || '#1b4332'));
  const defaultIconColor = backFooter.colorIcon || (backFooterUseBg ? '#ffffff' : (config.accentColor || '#40916c'));
  const dividerColor = backFooter.colorDivider || (backFooterUseBg ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.15)');

  // Per-word / per-element color overrides
  const webLabelColor = backFooter.colorWebLabel || defaultLabelColor;
  const webValueColor = backFooter.colorWebValue || defaultValueColor;
  const webIconColor = backFooter.colorWebIcon || defaultIconColor;

  const waLabelColor = backFooter.colorWaLabel || defaultLabelColor;
  const waValueColor = backFooter.colorWaValue || defaultValueColor;
  const waIconColor = backFooter.colorWaIcon || defaultIconColor;

  const idLabelColor = backFooter.colorIdLabel || defaultLabelColor;
  const idValueColor = backFooter.colorIdValue || defaultValueColor;
  const idIconColor = backFooter.colorIdIcon || defaultIconColor;

  const backFooterStrokeCss = getTextStrokeCss(backFooter.strokeWidth, backFooter.strokeColor);

  const isSynced = backLayout.syncWithFront !== false;
  const backAccent = isSynced ? config.accentColor : (backLayout.accentColor || config.accentColor);
  const backAccentLight = isSynced ? (config.accentLightColor || config.accentColor) : (backLayout.accentLightColor || backLayout.accentColor || config.accentColor);
  const backPrimary = isSynced ? config.primaryTextColor : (backLayout.primaryTextColor || config.primaryTextColor);
  const backSecondary = isSynced ? config.secondaryTextColor : (backLayout.secondaryTextColor || config.secondaryTextColor);
  const backBgUrl = isSynced ? config.backgroundUrl : (backLayout.backgroundUrl !== undefined ? backLayout.backgroundUrl : config.backgroundUrl);
  const backOrnament = isSynced ? (layout.ornament || {}) : (backLayout.ornament || layout.ornament || {});

  const backConfig: CardTemplateConfig = {
    ...config,
    accentColor: backAccent,
    accentLightColor: backAccentLight,
    primaryTextColor: backPrimary,
    secondaryTextColor: backSecondary,
    backgroundUrl: backBgUrl,
    layout: {
      ...layout,
      ornament: backOrnament
    }
  };

  return `
    <div class="id-card-element template-classic template-image-classic id-card-back card back" style="position: relative; width: 324px; height: 204px; border-radius: ${cardRadius}px; overflow: hidden; background: #ffffff; font-family: 'Inter', system-ui, sans-serif;">
      ${backBgUrl && backBgUrl.trim() !== '' ? `<img src="${backBgUrl}" alt="" class="id-card-classic-bg-img" crossorigin="anonymous" style="position: absolute; top:0; left:0; width:100%; height:100%; object-fit: cover; z-index:1;" onerror="this.style.display='none';" />` : ''}

      ${renderIslamicBackgroundSvgHtml(backConfig, true, 'export_back')}
      ${renderHeaderBlockSvgHtml(backHeader, backPrimary, backAccent, true, 'export_back_hdr')}

      ${backLogo.show !== false ? `
      <div style="position: absolute; left: ${backLogo.x}px; top: ${backLogo.y}px; width: ${backLogo.w || 38}px; height: ${backLogo.h || 38}px; display: flex; align-items: center; justify-content: center; z-index: 5;">
        <img src="/logo-ict.png" alt="Logo" style="width: 100%; height: 100%; object-fit: contain;" />
      </div>
      ` : ''}

      <div style="position: absolute; left: ${backHeader.x}px; top: ${backHeader.y}px; right: ${backHeader.right !== undefined ? backHeader.right : 14}px; text-align: ${backHeader.textAlign || 'left'}; z-index: 5; display: flex; flex-direction: column; line-height: 1.15;">
        <div style="${backHeaderStrokeCss} font-family: ${backHeaderFont}; font-size: ${backHeaderFontSize}px; font-weight: 900; color: ${backColorInstitution}; letter-spacing: 0.04em; margin-bottom: ${backHeaderLineSpacing}px; display: block;">
          TATA TERTIB &amp; KETENTUAN KARTU
        </div>
        <div style="${backHeaderStrokeCss} font-size: ${backSubtitleFontSize}px; font-weight: 800; color: ${backColorSubtitle}; letter-spacing: 0.03em; display: block;">
          PONPES ISLAMIC CENTRE AT-TAUHID BANGKA BELITUNG
        </div>
      </div>

      <div style="position: absolute; left: ${backLayout.rules.x}px; top: ${backLayout.rules.y}px; right: ${showVerify ? (324 - backLayout.verifyBadge.x + 8) : (backLayout.rules.right !== undefined ? backLayout.rules.right : 16)}px; z-index: 5; box-sizing: border-box;">
        <ul style="list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: ${rulesLineSpacing}px;">
          ${rules.map(r => `
            <li style="display: flex; align-items: center; gap: 4px; font-size: ${rulesFontSize}px; font-weight: 600; color: ${rulesTextColor}; line-height: 1.2; padding-bottom: 2px; border-bottom: 1px dotted rgba(0,0,0,0.1);">
              <div style="width: 9.5px; height: 9.5px; border-radius: 50%; background-color: ${rulesIconColor}; color: #ffffff; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                <svg xmlns="http://www.w3.org/2000/svg" style="width: 5.5px; height: 5.5px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg>
              </div>
              <span>${r}</span>
            </li>
          `).join('')}
        </ul>
      </div>

      ${showVerify ? `
      <div style="position: absolute; left: ${backLayout.verifyBadge.x}px; top: ${backLayout.verifyBadge.y}px; width: ${backLayout.verifyBadge.w || 68}px; height: ${backLayout.verifyBadge.h || 72}px; background-color: ${backLayout.verifyBadge.bgColor || config.primaryTextColor || '#1b4332'}; border: 1.5px solid ${backLayout.verifyBadge.borderColor || config.accentColor || '#52b788'}; border-radius: 6px; padding: 5px 3px; color: #ffffff; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; text-align: center; box-sizing: border-box; box-shadow: 0 2px 6px rgba(0,0,0,0.15); z-index: 5;">
        <div style="font-family: 'Inter', sans-serif; font-size: 6px; font-weight: 900; color: #ffffff; letter-spacing: 0.06em; text-transform: uppercase; line-height: 1;">
          VERIFIKASI
        </div>
        <div style="width: 22px; height: 28px; position: relative; display: flex; align-items: center; justify-content: center;">
          <svg viewBox="0 0 48 72" fill="none" xmlns="http://www.w3.org/2000/svg" style="width: 100%; height: 100%;">
            <rect x="2" y="2" width="44" height="68" rx="8" stroke="white" strokeWidth="2.5"></rect>
            <line x1="18" y1="6" x2="30" y2="6" stroke="white" strokeWidth="2" strokeLinecap="round"></line>
            <g stroke="white" strokeWidth="2"><rect x="12" y="16" width="24" height="24" rx="2" strokeDasharray="4 2"></rect><rect x="16" y="20" width="6" height="6" fill="white"></rect><rect x="26" y="20" width="6" height="6" fill="white"></rect><rect x="16" y="30" width="6" height="6" fill="white"></rect><rect x="26" y="30" width="4" height="4" fill="white"></rect></g>
            <line x1="16" y1="52" x2="32" y2="52" stroke="white" strokeWidth="2" strokeLinecap="round"></line>
          </svg>
        </div>
      </div>
      ` : ''}

      ${(backFooter.show !== false) ? `
      <div style="position: absolute; left: ${backFooterUseBg ? '0' : '16px'}; right: ${backFooterUseBg ? '0' : '16px'}; bottom: ${backFooterBottom}px; height: ${backFooterH}px; background-color: ${backFooterUseBg ? backFooterBgColor : 'transparent'}; border-radius: ${backFooterUseBg ? `0 0 ${cardRadius}px ${cardRadius}px` : '0'}; display: flex; align-items: center; justify-content: space-between; padding: ${backFooterUseBg ? '0 14px' : '0'}; box-sizing: border-box; z-index: 5;">
        <div style="${backFooterStrokeCss} display: flex; align-items: center; gap: 3px;">
          <svg xmlns="http://www.w3.org/2000/svg" style="width: 8px; height: 8px; color: ${webIconColor};" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>
          <span style="font-size: ${backFooterLabelFontSize}px; font-weight: 900; color: ${webLabelColor};">WEB:</span>
          <span style="font-size: ${backFooterFontSize}px; font-weight: 700; color: ${webValueColor};">${websiteUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')}</span>
        </div>
        <div style="width: 1px; height: 8px; background-color: ${dividerColor};"></div>
        <div style="${backFooterStrokeCss} display: flex; align-items: center; gap: 3px;">
          <svg xmlns="http://www.w3.org/2000/svg" style="width: 8px; height: 8px; color: ${waIconColor};" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
          <span style="font-size: ${backFooterLabelFontSize}px; font-weight: 900; color: ${waLabelColor};">WA:</span>
          <span style="font-size: ${backFooterFontSize}px; font-weight: 700; color: ${waValueColor};">${whatsappNumber}</span>
        </div>
        <div style="width: 1px; height: 8px; background-color: ${dividerColor};"></div>
        <div style="${backFooterStrokeCss} display: flex; align-items: center; gap: 3px;">
          <svg xmlns="http://www.w3.org/2000/svg" style="width: 8px; height: 8px; color: ${idIconColor};" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
          <span style="font-size: ${backFooterLabelFontSize}px; font-weight: 900; color: ${idLabelColor};">ID:</span>
          <span style="font-size: ${backFooterFontSize}px; font-weight: 700; color: ${idValueColor};">${cardIdCode}</span>
        </div>
      </div>
      ` : ''}
    </div>
  `;
};
