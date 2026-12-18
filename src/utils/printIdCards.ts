import QRCode from 'qrcode';
import { formatInstitution } from '@/lib/utils';
// @ts-ignore
import html2pdf from 'html2pdf.js';
import html2canvas from 'html2canvas';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { renderFrontCardHtml } from '@/components/StudentCardFront';
import { renderBackCardHtml } from '@/components/StudentCardBack';
import { renderDynamicFrontHtml, renderDynamicBackHtml } from '@/components/DynamicCardRenderer';
import { CardTemplateConfig } from '@/services/cardTemplateService';
import { CardColorTheme, CardLayout, CardOrientation } from '@/utils/studentCardThemes';

export type CardSideOption = 'both' | 'front-only' | 'back-only' | boolean;

export const printIdCardsHtml = async (
  studentsWithCode: string[], 
  studentDetailsMap: Map<string, any>,
  includeBackCard: CardSideOption = 'front-only',
  layoutType: 'a4' | 'single' | 'merged-jpg' | 'barcode-only' = 'single',
  cardTemplate: 'vector' | 'classic' | 'classic2' | 'classic3' | 'classic4' | 'modern' | string = 'vector',
  colorTheme: CardColorTheme = 'emerald-gold',
  cardLayout: CardLayout = 'modern-wave',
  customTemplateConfig?: CardTemplateConfig,
  cardOrientation: CardOrientation = 'landscape'
): Promise<string | void> => {
  const renderFront = includeBackCard !== 'back-only';
  const renderBack = includeBackCard === true || includeBackCard === 'both' || includeBackCard === 'back-only';
  const cardsPerStudent = (renderFront ? 1 : 0) + (renderBack ? 1 : 0);

  let cardsHtml = '';
  let cardCount = 0;
  const totalCards = studentsWithCode.length * (cardsPerStudent || 1);
  const cardsPerPage = cardOrientation === 'portrait' ? 9 : 8;
  
  let commonDormitory = '';
  if (layoutType === 'barcode-only') {
    const dorms = new Set(studentsWithCode.map(key => studentDetailsMap.get(key)?.dormitory).filter(Boolean));
    if (dorms.size === 1) {
      commonDormitory = Array.from(dorms)[0] as string;
    } else if (dorms.size > 1) {
      commonDormitory = 'Asrama Campuran';
    } else {
      commonDormitory = 'Santri';
    }
  }
  
  const cleanCode = (code: any) => String(code || '').replace(/^(nis_?|nisn_?|nik_?)/i, '').trim();

  for (const uniqueKey of studentsWithCode) {
    const details = studentDetailsMap.get(uniqueKey);
    if (!details) throw new Error(`Detail tidak ditemukan untuk: ${uniqueKey}`);

    const studentName = details.nama || (uniqueKey.includes('|') ? uniqueKey.split('|')[0] : uniqueKey);
    const studentId = details.id || (uniqueKey.includes('|') ? uniqueKey.split('|')[1] : '');
    
    // QR data url: encode id_santri (or nisn/nis/id/name)
    const idSantri = cleanCode(details.id_santri || '');
    let nisLabel = 'NISN';
    let displayNisn = cleanCode(details.originalNisn || details.nisn || details.originalNis || details.nis || '-');
    if (details.tingkat === 'MTA' || details.tingkat === 'MTA (MA)') {
      nisLabel = 'NIS';
      displayNisn = cleanCode(details.originalNis || details.nis || details.originalNisn || details.nisn || '-');
    }
    
    const qrContent = idSantri || displayNisn || cleanCode(details.id || studentId || studentName || 'SANTRI');
    
    // QR data url with high resolution
    const qrDataUrl = await QRCode.toDataURL(qrContent, { 
      width: 600, 
      margin: 1,
      color: { dark: '#000000ff', light: '#ffffff00' }
    });
    
    if (layoutType === 'barcode-only') {
      if (cardCount === 0 || cardCount % 30 === 0) {
        cardsHtml += `<div class="page-title">Asrama: ${commonDormitory}</div>`;
      }
      
      cardsHtml += `
        <div class="barcode-box">
          <img src="${qrDataUrl}" alt="QR Code" />
          <div class="name">${studentName}</div>
          <div class="nis">${displayNisn} - ${details.kelas || '-'}</div>
        </div>
      `;
      cardCount++;
      if (cardCount % 30 === 0 && cardCount < totalCards) {
        cardsHtml += `<div class="html2pdf__page-break" style="clear:both;"></div>`;
      }
      continue;
    }
    
    // FRONT CARD
    if (renderFront) {
      if (customTemplateConfig) {
        cardsHtml += renderDynamicFrontHtml(
          customTemplateConfig,
          studentName,
          displayNisn,
          nisLabel,
          details.kelas || '-',
          details.tingkat || '',
          qrDataUrl,
          '2026/2027',
          idSantri
        );
      } else {
        cardsHtml += renderFrontCardHtml(
          studentName,
          displayNisn,
          nisLabel,
          details.kelas || '-',
          details.tingkat || '',
          qrDataUrl,
          '2026/2027',
          cardTemplate as any,
          colorTheme,
          cardLayout,
          idSantri,
          cardOrientation
        );
      }
      
      cardCount++;
      if (cardCount % cardsPerPage === 0 && cardCount < totalCards) {
        cardsHtml += `<div class="html2pdf__page-break" style="clear:both;"></div>`;
      }
    }

    // BACK CARD
    if (renderBack) {
      const cardCode = `IC-${formatInstitution(details.tingkat)}-2026-${String(cardCount).padStart(4, '0')}`;
      if (customTemplateConfig) {
        cardsHtml += renderDynamicBackHtml(
          customTemplateConfig,
          cardCode,
          'https://ic-attauhid.ponpes.id/',
          '085268680049'
        );
      } else {
        cardsHtml += renderBackCardHtml(
          cardCode,
          'https://ic-attauhid.ponpes.id/',
          '085268680049',
          cardTemplate as any,
          colorTheme,
          cardLayout,
          cardOrientation
        );
      }
      
      cardCount++;
      if (cardCount % cardsPerPage === 0 && cardCount < totalCards) {
        cardsHtml += `<div class="html2pdf__page-break" style="clear:both;"></div>`;
      }
    }
  }

  // Create a hidden wrapper container
  const wrapper = document.createElement('div');
  wrapper.style.position = 'absolute';
  wrapper.style.left = '-9999px';
  wrapper.style.top = '0';
  wrapper.style.zIndex = '-9999';
  wrapper.style.opacity = '0.01';
  wrapper.style.pointerEvents = 'none';
  wrapper.style.width = '800px';
  
  wrapper.innerHTML = `
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800;900&family=Inter:wght@400;500;600;700;800;900&family=IBM+Plex+Mono:wght@500;600;700&display=swap');
      
      /* Theme Palettes */
      .theme-emerald-gold { --theme-primary: #064e3b; --theme-primary-deep: #032b21; --theme-bg: #faf8f5; --theme-bg-alt: #f1f5f9; --theme-accent: #d97706; --theme-accent-light: #f59e0b; --theme-text: #0f172a; --theme-text-muted: #64748b; --theme-border: #d97706; }
      .theme-navy-gold { --theme-primary: #0f2942; --theme-primary-deep: #081726; --theme-bg: #f8fafc; --theme-bg-alt: #edf2f7; --theme-accent: #d97706; --theme-accent-light: #fbbf24; --theme-text: #0f172a; --theme-text-muted: #64748b; --theme-border: #d97706; }
      .theme-maroon-gold { --theme-primary: #6b1426; --theme-primary-deep: #450a16; --theme-bg: #fffbeb; --theme-bg-alt: #fef3c7; --theme-accent: #d97706; --theme-accent-light: #f59e0b; --theme-text: #1f1114; --theme-text-muted: #78716c; --theme-border: #d97706; }
      .theme-royal-silver { --theme-primary: #1e3a8a; --theme-primary-deep: #172554; --theme-bg: #ffffff; --theme-bg-alt: #f1f5f9; --theme-accent: #64748b; --theme-accent-light: #94a3b8; --theme-text: #0f172a; --theme-text-muted: #64748b; --theme-border: #94a3b8; }
      .theme-teal-gold { --theme-primary: #0f5953; --theme-primary-deep: #042f2c; --theme-bg: #f0fdfa; --theme-bg-alt: #ccfbf1; --theme-accent: #d97706; --theme-accent-light: #f59e0b; --theme-text: #0f172a; --theme-text-muted: #64748b; --theme-border: #d97706; }
      .theme-black-gold { --theme-primary: #18181b; --theme-primary-deep: #09090b; --theme-bg: #fafaf9; --theme-bg-alt: #f4f4f5; --theme-accent: #ca8a04; --theme-accent-light: #eab308; --theme-text: #09090b; --theme-text-muted: #71717a; --theme-border: #ca8a04; }
      .theme-purple-gold { --theme-primary: #4c1d95; --theme-primary-deep: #2e1065; --theme-bg: #faf5ff; --theme-bg-alt: #f3e8ff; --theme-accent: #d97706; --theme-accent-light: #fbbf24; --theme-text: #1e1b4b; --theme-text-muted: #6b21a8; --theme-border: #d97706; }
      .theme-chocolate-gold { --theme-primary: #451a03; --theme-primary-deep: #270e02; --theme-bg: #fefce8; --theme-bg-alt: #fef08a; --theme-accent: #d97706; --theme-accent-light: #f59e0b; --theme-text: #291807; --theme-text-muted: #78716c; --theme-border: #d97706; }
      .theme-forest-copper { --theme-primary: #14532d; --theme-primary-deep: #052e16; --theme-bg: #f0fdf4; --theme-bg-alt: #dcfce7; --theme-accent: #c2410c; --theme-accent-light: #ea580c; --theme-text: #0f172a; --theme-text-muted: #64748b; --theme-border: #ea580c; }
      .theme-white-platinum { --theme-primary: #334155; --theme-primary-deep: #1e293b; --theme-bg: #ffffff; --theme-bg-alt: #f8fafc; --theme-accent: #64748b; --theme-accent-light: #94a3b8; --theme-text: #0f172a; --theme-text-muted: #64748b; --theme-border: #94a3b8; }
      
      .page-title {
        text-align: center;
        font-family: 'Inter', sans-serif;
        font-size: 16px;
        font-weight: 700;
        margin-bottom: 5mm;
        clear: both;
        width: 100%;
        color: #0f172a;
      }

      .barcode-box {
        width: 32mm;
        height: 38mm;
        float: left;
        margin: 1.5mm;
        padding: 2mm;
        border: 1px solid #ddd;
        border-radius: 4px;
        background: #fff;
        text-align: center;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-start;
        page-break-inside: avoid;
        box-sizing: border-box;
      }

      .barcode-box img {
        width: 28mm;
        height: 28mm;
        object-fit: contain;
      }

      .barcode-box .name {
        font-family: 'Inter', sans-serif;
        font-weight: 700;
        font-size: 7px;
        line-height: 1.1;
        margin-top: 2px;
        height: 16px;
        overflow: hidden;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        color: #0f172a;
      }

      .barcode-box .nis {
        font-family: 'IBM Plex Mono', monospace;
        font-size: 6px;
        color: #555;
        margin-top: auto;
      }

      #id-card-print-container {
        font-family: 'Inter', sans-serif;
        width: 190mm;
        box-sizing: border-box;
      }

      .id-card-element {
        position: relative;
        width: 323.5px;
        height: 204px;
        border-radius: 10px;
        overflow: hidden;
        background-color: var(--theme-bg, #faf8f5);
        color: var(--theme-text, #0f172a);
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
        border: 1.5px solid var(--theme-border, #d97706);
        box-sizing: border-box;
        font-family: 'Inter', system-ui, -apple-system, sans-serif;
        page-break-inside: avoid;
        float: left;
        margin: 5px;
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
        text-rendering: optimizeLegibility;
      }

      .id-card-element.orientation-portrait {
        width: 204px !important;
        height: 323.5px !important;
        min-width: 204px !important;
        max-width: 204px !important;
        min-height: 323.5px !important;
        max-height: 323.5px !important;
        margin: 4px !important;
        float: left !important;
        display: flex !important;
        flex-direction: column !important;
        justify-content: space-between !important;
      }

      .id-card-portrait-content {
        height: 100%;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }

      .id-card-portrait-header {
        padding: 8px 8px 4px 8px;
        text-align: center;
        border-bottom: 1px solid rgba(217, 119, 6, 0.25);
        background: linear-gradient(180deg, rgba(255, 255, 255, 0.85) 0%, rgba(255, 255, 255, 0.4) 100%);
      }

      .id-card-portrait-logo {
        width: 32px;
        height: 32px;
        object-fit: contain;
        margin: 0 auto 3px auto;
        display: block;
      }

      .id-card-portrait-eyebrow {
        font-size: 5.2px !important;
        font-weight: 800 !important;
        letter-spacing: 0.08em !important;
        text-transform: uppercase !important;
        color: var(--theme-primary, #064e3b) !important;
        display: block !important;
        line-height: 1.1 !important;
      }

      .id-card-portrait-title {
        font-size: 8.5px !important;
        font-weight: 900 !important;
        color: var(--theme-primary-deep, #032b21) !important;
        text-transform: uppercase !important;
        display: block !important;
        line-height: 1.15 !important;
        margin-top: 1.5px !important;
      }

      .id-card-portrait-sub {
        font-size: 5px !important;
        font-weight: 700 !important;
        color: var(--theme-accent, #d97706) !important;
        letter-spacing: 0.06em !important;
        display: block !important;
        line-height: 1.1 !important;
      }

      .id-card-portrait-body {
        padding: 6px 10px 4px 10px;
        display: flex;
        flex-direction: column;
        align-items: center;
        flex: 1;
        justify-content: center;
        text-align: center;
      }

      .id-card-portrait-badge {
        display: inline-block;
        padding: 1.5px 6px;
        font-size: 5.2px;
        font-weight: 800;
        text-transform: uppercase;
        background-color: var(--theme-primary, #064e3b);
        color: #ffffff;
        border-radius: 9999px;
        margin-bottom: 4px;
      }

      .id-card-portrait-name {
        font-size: 10.5px !important;
        font-weight: 900 !important;
        color: var(--theme-text, #0f172a) !important;
        text-transform: uppercase !important;
        line-height: 1.25 !important;
        margin-bottom: 4px !important;
        border-bottom: 1.5px solid var(--theme-accent, #d97706);
        padding-bottom: 2px !important;
        width: 100%;
      }

      .id-card-portrait-table {
        width: 100%;
        border-collapse: collapse;
        margin-top: 2px;
      }

      .id-card-portrait-table td {
        padding: 1px 0;
        font-size: 6.8px;
        line-height: 1.15;
      }

      .id-card-portrait-table td.label-cell {
        width: 45px;
        font-weight: 700;
        color: var(--theme-text-muted, #64748b);
        text-align: left;
        text-transform: uppercase;
        font-size: 5.8px;
      }

      .id-card-portrait-table td.colon-cell {
        width: 8px;
        font-weight: 700;
        color: var(--theme-text-muted, #64748b);
        text-align: center;
      }

      .id-card-portrait-table td.value-cell {
        font-weight: 800;
        color: var(--theme-text, #0f172a);
        text-align: left;
      }

      .id-card-portrait-qr-wrap {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        margin: 3px 0;
      }

      .id-card-portrait-qr-box {
        width: 66px;
        height: 66px;
        background: #ffffff;
        border: 1px solid rgba(217, 119, 6, 0.4);
        border-radius: 6px;
        padding: 3px;
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
        box-sizing: border-box;
      }

      .id-card-portrait-qr-box img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        display: block;
      }

      .id-card-portrait-qr-caption {
        font-size: 4.8px;
        font-weight: 700;
        color: var(--theme-text-muted, #64748b);
        text-transform: uppercase;
        letter-spacing: 0.05em;
        margin-top: 2px;
      }

      .id-card-portrait-footer {
        background: linear-gradient(90deg, var(--theme-primary-deep, #032b21) 0%, var(--theme-primary, #064e3b) 100%);
        color: #ffffff;
        padding: 4px 6px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 5.2px;
        font-weight: 700;
        border-top: 1px solid var(--theme-accent, #d97706);
      }

      .id-card-portrait-back-header {
        padding: 6px 8px 3px;
        text-align: center;
        border-bottom: 1px solid rgba(217, 119, 6, 0.25);
      }

      .id-card-portrait-back-title {
        font-size: 6.5px;
        font-weight: 900;
        color: var(--theme-primary-deep, #032b21);
        text-transform: uppercase;
        letter-spacing: 0.05em;
      }

      .id-card-portrait-back-sub {
        font-size: 4.8px;
        font-weight: 700;
        color: var(--theme-accent, #d97706);
        letter-spacing: 0.04em;
      }

      .id-card-portrait-rules {
        list-style: none;
        padding: 4px 8px;
        margin: 0;
        display: flex;
        flex-direction: column;
        gap: 3px;
        flex: 1;
      }

      .id-card-portrait-rule-item {
        display: flex;
        align-items: flex-start;
        gap: 3px;
        font-size: 5.5px;
        line-height: 1.25;
        color: var(--theme-text, #0f172a);
      }

      .id-card-portrait-rule-icon {
        width: 7px;
        height: 7px;
        color: var(--theme-accent, #d97706);
        flex-shrink: 0;
        margin-top: 0.5px;
      }

      .id-card-lattice {
        position: absolute;
        inset: 0;
        background-image: 
          radial-gradient(circle at 50% 50%, rgba(0, 0, 0, 0.035) 1px, transparent 1px),
          linear-gradient(45deg, rgba(0, 0, 0, 0.02) 1px, transparent 1px),
          linear-gradient(-45deg, rgba(0, 0, 0, 0.02) 1px, transparent 1px);
        background-size: 16px 16px, 12px 12px, 12px 12px;
        pointer-events: none;
        z-index: 1;
      }

      .id-card-watermark {
        position: absolute;
        width: 125px;
        height: 125px;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -44%);
        opacity: 0.05;
        pointer-events: none;
        z-index: 1;
        object-fit: contain;
      }

      .id-card-wave-decoration {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        z-index: 1;
      }

      /* Global Typography & Row Styles */
      .id-card-eyebrow {
        font-family: 'Inter', system-ui, -apple-system, sans-serif !important;
        font-size: 5.8px !important;
        font-weight: 700 !important;
        letter-spacing: 0.08em !important;
        text-transform: uppercase !important;
        color: var(--theme-primary, #064e3b) !important;
        margin-bottom: 1.5px !important;
        line-height: 1.1 !important;
        display: block !important;
      }

      .id-card-institution-title {
        font-family: 'Inter', system-ui, -apple-system, sans-serif !important;
        font-size: 11px !important;
        font-weight: 900 !important;
        color: var(--theme-primary-deep, #032b21) !important;
        white-space: nowrap !important;
        letter-spacing: 0.03em !important;
        text-transform: uppercase !important;
        line-height: 1.15 !important;
        display: block !important;
        margin-bottom: 1.5px !important;
      }

      .id-card-institution-title.long-title {
        font-size: 9.5px !important;
      }

      .id-card-sub-header {
        font-family: 'Inter', system-ui, -apple-system, sans-serif !important;
        font-size: 5.5px !important;
        font-weight: 700 !important;
        color: var(--theme-accent, #d97706) !important;
        letter-spacing: 0.06em !important;
        line-height: 1.1 !important;
        display: block !important;
      }

      .id-card-data-label {
        font-size: 5.5px !important;
        font-weight: 800 !important;
        letter-spacing: 0.08em !important;
        text-transform: uppercase !important;
        color: var(--theme-text-muted, #64748b) !important;
        margin-bottom: 2px !important;
        line-height: 1 !important;
        display: block !important;
      }

      .id-card-name-val {
        font-family: 'Inter', system-ui, -apple-system, sans-serif !important;
        font-size: 11px !important;
        font-weight: 900 !important;
        color: var(--theme-text, #0f172a) !important;
        line-height: 1.35 !important;
        padding-bottom: 2px !important;
        white-space: nowrap !important;
        overflow: visible !important;
        text-transform: uppercase !important;
        display: block !important;
      }

      .id-card-accent-divider {
        border-bottom: 1.5px dotted var(--theme-accent, #d97706) !important;
        margin: 3px 0 6px 0 !important;
        width: 100% !important;
        display: block !important;
      }

      .id-card-data-row {
        display: flex !important;
        align-items: center !important;
        gap: 4px !important;
        height: 15px !important;
        margin-bottom: 3.5px !important;
        line-height: 1 !important;
      }

      .id-card-row-icon {
        width: 10px !important;
        height: 10px !important;
        color: var(--theme-primary, #064e3b) !important;
        flex-shrink: 0 !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        transform: none !important;
        margin: 0 !important;
        padding: 0 !important;
      }

      .id-card-field-tag {
        font-size: 7px !important;
        font-weight: 800 !important;
        color: var(--theme-text-muted, #64748b) !important;
        width: 32px !important;
        text-transform: uppercase !important;
        line-height: 1 !important;
        display: inline-flex !important;
        align-items: center !important;
        flex-shrink: 0 !important;
      }

      .id-card-colon {
        font-size: 8px !important;
        font-weight: 800 !important;
        color: var(--theme-text-muted, #64748b) !important;
        width: 6px !important;
        text-align: center !important;
        line-height: 1 !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        flex-shrink: 0 !important;
      }

      .id-card-mono-val {
        font-family: 'IBM Plex Mono', monospace !important;
        font-size: 8.5px !important;
        font-weight: 700 !important;
        color: var(--theme-text, #0f172a) !important;
        line-height: 1 !important;
        display: inline-flex !important;
        align-items: center !important;
      }

      .id-card-qr-frame {
        width: 64px !important;
        height: 64px !important;
        background: #ffffff !important;
        border-radius: 7px !important;
        padding: 3px !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08) !important;
        box-sizing: border-box !important;
      }

      .id-card-qr-frame img {
        width: 100% !important;
        height: 100% !important;
        object-fit: contain !important;
      }

      .id-card-solid-footer {
        position: absolute !important;
        left: 0 !important;
        right: 0 !important;
        bottom: 0 !important;
        height: 25px !important;
        background-color: var(--theme-primary, #064e3b) !important;
        border-top: 1.8px solid var(--theme-accent, #d97706) !important;
        display: flex !important;
        align-items: center !important;
        justify-content: space-between !important;
        padding: 0 14px !important;
        box-sizing: border-box !important;
        z-index: 5 !important;
      }

      .id-card-footer-text-l {
        font-family: 'Inter', system-ui, -apple-system, sans-serif !important;
        font-size: 5.8px !important;
        font-weight: 800 !important;
        color: #ffffff !important;
        letter-spacing: 0.04em !important;
        display: flex !important;
        align-items: center !important;
        gap: 4.5px !important;
        line-height: 1 !important;
      }

      .id-card-footer-shield-icon {
        width: 8px !important;
        height: 8px !important;
        color: var(--theme-accent-light, #fbbf24) !important;
        flex-shrink: 0 !important;
        display: block !important;
        margin-top: -0.5px !important;
      }

      .id-card-footer-text-r {
        font-family: 'Inter', system-ui, -apple-system, sans-serif !important;
        font-size: 5.8px !important;
        font-weight: 800 !important;
        color: var(--theme-accent-light, #fbbf24) !important;
        letter-spacing: 0.02em !important;
        line-height: 1 !important;
      }

      /* Layout 1: Modern Wave */
      .layout-modern-wave .id-card-front-content {
        position: relative;
        width: 100%;
        height: 100%;
        box-sizing: border-box;
        z-index: 3;
      }

      .layout-modern-wave .id-card-header-row {
        position: absolute;
        left: 12px;
        top: 10px;
        right: 12px;
        display: flex;
        align-items: center;
        gap: 8px;
        z-index: 5;
      }

      .layout-modern-wave .id-card-logo-natural {
        width: 38px;
        height: 38px;
        object-fit: contain;
        flex-shrink: 0;
      }

      .layout-modern-wave .id-card-header-texts {
        display: flex;
        flex-direction: column;
        line-height: 1.15;
        text-align: left;
      }

      .layout-modern-wave .id-card-body-area {
        position: absolute;
        left: 14px;
        top: 54px;
        right: 14px;
        bottom: 27px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        z-index: 4;
      }

      .layout-modern-wave .id-card-student-data {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        text-align: left;
      }

      .layout-modern-wave .id-card-qr-section {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        margin-right: 4px;
      }

      /* Layout 2: Classic Ribbon (QR Kiri) */
      .layout-classic-ribbon .id-card-front-content {
        position: relative;
        width: 100%;
        height: 100%;
        box-sizing: border-box;
        z-index: 3;
      }

      .layout-classic-ribbon .id-card-header-row {
        position: absolute;
        left: 12px;
        top: 10px;
        right: 12px;
        display: flex;
        align-items: center;
        gap: 8px;
        z-index: 5;
      }

      .layout-classic-ribbon .id-card-logo-natural {
        width: 38px;
        height: 38px;
        object-fit: contain;
        flex-shrink: 0;
      }

      .layout-classic-ribbon .id-card-header-texts {
        display: flex;
        flex-direction: column;
        line-height: 1.15;
        text-align: left;
      }

      .layout-classic-ribbon .id-card-body-area {
        position: absolute;
        left: 14px;
        top: 54px;
        right: 14px;
        bottom: 27px;
        display: flex;
        flex-direction: row-reverse;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        z-index: 4;
      }

      .layout-classic-ribbon .id-card-student-data {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        text-align: left;
        margin-left: 6px;
      }

      .layout-classic-ribbon .id-card-qr-section {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        margin-left: 2px;
      }

      /* Layout 3: Executive Banner */
      .layout-executive-banner .id-card-front-header {
        position: relative;
        height: 48px;
        background: linear-gradient(135deg, var(--theme-primary, #064e3b) 0%, var(--theme-primary-deep, #032b21) 100%);
        display: flex;
        align-items: center;
        padding: 0 10px;
        gap: 8px;
        box-sizing: border-box;
        z-index: 4;
      }

      .layout-executive-banner .id-card-header-texts {
        display: flex;
        flex-direction: column;
        text-align: left;
        min-width: 0;
      }

      .layout-executive-banner .id-card-eyebrow {
        font-family: 'Inter', system-ui, -apple-system, sans-serif !important;
        font-size: 5.5px !important;
        font-weight: 700 !important;
        letter-spacing: 0.08em !important;
        text-transform: uppercase !important;
        color: #ffffff !important;
        margin-bottom: 1.5px !important;
        line-height: 1.1 !important;
        display: block !important;
      }

      .layout-executive-banner .id-card-institution-title {
        font-family: 'Inter', system-ui, -apple-system, sans-serif !important;
        font-size: 11px !important;
        font-weight: 900 !important;
        color: #ffffff !important;
        letter-spacing: 0.03em !important;
        text-transform: uppercase !important;
        line-height: 1.15 !important;
        display: block !important;
        margin-bottom: 1.5px !important;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.4) !important;
      }

      .layout-executive-banner .id-card-institution-title.long-title {
        font-size: 9.5px !important;
      }

      .layout-executive-banner .id-card-sub-header {
        font-family: 'Inter', system-ui, -apple-system, sans-serif !important;
        font-size: 5.5px !important;
        font-weight: 700 !important;
        color: var(--theme-accent-light, #fbbf24) !important;
        letter-spacing: 0.06em !important;
        line-height: 1.1 !important;
        display: block !important;
      }

      .layout-executive-banner .id-card-header-gold-bar {
        height: 2.5px;
        background: linear-gradient(90deg, var(--theme-accent-light, #f59e0b), var(--theme-accent, #d97706) 50%, var(--theme-accent-light, #f59e0b) 100%);
        width: 100%;
        z-index: 4;
        position: relative;
      }

      .layout-executive-banner .id-card-front-body {
        position: relative;
        height: 125px;
        display: flex;
        padding: 0 12px;
        gap: 10px;
        align-items: center;
        justify-content: space-between;
        box-sizing: border-box;
        z-index: 4;
      }

      .layout-executive-banner .id-card-front-footer {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        height: 26px;
        background-color: var(--theme-bg-alt, #f1f5f9);
        border-top: 1px solid rgba(0,0,0,0.08);
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 12px;
        box-sizing: border-box;
        z-index: 4;
      }

      /* Classic Template Image */
      .id-card-element.template-image-classic {
        border: none !important;
        background-color: transparent !important;
      }

      .id-card-classic-bg-img {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: fill;
        pointer-events: none;
        z-index: 1;
        image-rendering: -webkit-optimize-contrast;
        image-rendering: high-quality;
      }

      .id-card-classic-logo-container {
        position: absolute;
        left: 14px;
        top: 14px;
        width: 44px;
        height: 44px;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 5;
      }

      .id-card-classic-logo-img {
        width: 36px;
        height: 36px;
        object-fit: contain;
      }

      .id-card-classic-header {
        position: absolute;
        left: 64px;
        top: 12px;
        right: 22px;
        z-index: 5;
        display: flex;
        flex-direction: column;
        line-height: 1.15;
        text-align: left;
      }

      .id-card-classic-qr-container {
        position: absolute;
        left: 15px;
        top: 65px;
        width: 70px;
        display: flex;
        flex-direction: column;
        align-items: center;
        z-index: 5;
      }

      .id-card-classic-info {
        position: absolute;
        left: 95px;
        top: 58px;
        right: 18px;
        z-index: 5;
        text-align: left;
      }

      .id-card-classic-footer {
        position: absolute;
        left: 24px;
        right: 24px;
        bottom: 4px;
        height: 24px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        z-index: 5;
        color: #ffffff;
        padding: 0 4px;
        box-sizing: border-box;
      }

      /* Classic Back Card Styles */
      .id-card-classic-back-header {
        position: absolute;
        left: 64px;
        top: 12px;
        right: 18px;
        z-index: 5;
        display: flex;
        flex-direction: column;
        text-align: left;
      }

      .id-card-classic-back-title {
        font-family: 'Cinzel', serif !important;
        font-size: 8px !important;
        font-weight: 900 !important;
        color: #064e3b !important;
        letter-spacing: 0.02em !important;
        line-height: 1.15 !important;
        margin-bottom: 2px !important;
        display: block !important;
        border: none !important;
      }

      .id-card-classic-back-sub {
        font-size: 5px !important;
        font-weight: 800 !important;
        color: #475569 !important;
        letter-spacing: 0.03em !important;
        line-height: 1 !important;
        display: block !important;
      }

      .id-card-classic-back-body {
        position: absolute;
        left: 16px;
        top: 42px;
        right: 16px;
        bottom: 28px;
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 10px;
        z-index: 5;
        box-sizing: border-box;
      }

      .id-card-classic-back-rules-col {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
      }

      .id-card-classic-rules-list {
        list-style: none;
        padding: 0;
        margin: 0;
        display: flex;
        flex-direction: column;
        gap: 2.5px;
      }

      .id-card-classic-rules-item {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 5.3px;
        font-weight: 600;
        color: #1e293b;
        line-height: 1.15;
        padding-bottom: 1.5px;
        border-bottom: 1px dotted rgba(0, 0, 0, 0.08);
      }

      .id-card-classic-rules-item:last-child {
        border-bottom: none;
      }

      .id-card-classic-rule-icon {
        width: 8.5px;
        height: 8.5px;
        border-radius: 50%;
        background-color: #064e3b;
        color: #ffffff;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }

      .id-card-classic-rule-icon svg {
        width: 5px;
        height: 5px;
      }

      .id-card-classic-back-verify {
        width: 66px;
        height: 68px;
        background-color: #064e3b;
        border: 1px solid #d97706;
        border-radius: 6px;
        padding: 5px 3px;
        color: #ffffff;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 4px;
        text-align: center;
        box-sizing: border-box;
        box-shadow: 0 2px 6px rgba(0,0,0,0.15);
        flex-shrink: 0;
      }

      .id-card-classic-verify-title {
        font-family: 'Inter', system-ui, -apple-system, sans-serif !important;
        font-size: 6px !important;
        font-weight: 900 !important;
        color: #ffffff !important;
        letter-spacing: 0.06em !important;
        text-transform: uppercase !important;
        line-height: 1 !important;
        margin: 0 !important;
      }

      .id-card-classic-phone-frame {
        width: 24px;
        height: 32px;
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      /* Template 2: Gelombang Biru (kartu santri2.png) */
      .id-card-classic2-logo-container {
        position: absolute;
        left: 12px;
        top: 8px;
        width: 36px;
        height: 36px;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 5;
        filter: drop-shadow(0 1px 3px rgba(0,0,0,0.25));
      }

      .id-card-classic2-logo-img {
        width: 34px;
        height: 34px;
        object-fit: contain;
      }

      .id-card-classic2-header {
        position: absolute;
        left: 52px;
        top: 6px;
        right: 14px;
        z-index: 5;
        display: flex;
        flex-direction: column;
        line-height: 1.15;
        text-align: left;
      }

      .id-card-classic2-eyebrow {
        font-size: 5.5px !important;
        font-weight: 800 !important;
        letter-spacing: 0.08em !important;
        text-transform: uppercase !important;
        color: #ffffff !important;
        margin-bottom: 2px !important;
        line-height: 1.1 !important;
        display: block !important;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.6) !important;
      }

      .id-card-classic2-institution {
        font-family: 'Cinzel', serif !important;
        font-size: 10.5px !important;
        font-weight: 900 !important;
        color: #0f172a !important;
        white-space: nowrap !important;
        letter-spacing: 0.01em !important;
        line-height: 1.15 !important;
        display: block !important;
        margin-top: 1px !important;
      }

      .id-card-classic2-sub {
        font-size: 5.5px !important;
        font-weight: 800 !important;
        color: #0284c7 !important;
        letter-spacing: 0.05em !important;
        line-height: 1.1 !important;
        display: block !important;
      }

      .id-card-classic2-qr-container {
        position: absolute;
        left: 16px;
        top: 50px;
        width: 66px;
        display: flex;
        flex-direction: column;
        align-items: center;
        z-index: 5;
      }

      .id-card-classic2-qr-frame {
        width: 64px !important;
        height: 64px !important;
        background: #ffffff !important;
        border-radius: 7px !important;
        border: 1.5px solid #0284c7 !important;
        padding: 3px !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1) !important;
        box-sizing: border-box !important;
      }

      .id-card-classic2-qr-frame img {
        width: 100% !important;
        height: 100% !important;
        object-fit: contain !important;
      }

      .id-card-classic2-info {
        position: absolute;
        left: 92px;
        top: 48px;
        right: 16px;
        z-index: 5;
        text-align: left;
      }

      .id-card-classic2-divider {
        border-bottom: 1.5px dotted #0284c7 !important;
        margin: 3px 0 6px 0 !important;
        width: 90% !important;
        display: block !important;
      }

      .id-card-classic2-row-icon {
        width: 10px !important;
        height: 10px !important;
        color: #1e3a8a !important;
        flex-shrink: 0 !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        transform: translateY(1.2px) !important;
      }

      .id-card-classic2-footer {
        position: absolute;
        left: 16px;
        right: 16px;
        bottom: 5px;
        height: 18px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        z-index: 5;
        color: #ffffff;
        padding: 0 4px;
        box-sizing: border-box;
      }

      .id-card-classic2-footer-text-l {
        display: flex;
        align-items: center;
        gap: 3px;
        font-size: 5.2px;
        font-weight: 800;
        color: #ffffff;
        letter-spacing: 0.04em;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.6);
      }

      .id-card-classic2-footer-text-r {
        font-size: 5.5px;
        font-weight: 800;
        color: #bae6fd;
        letter-spacing: 0.04em;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.6);
      }

      /* Classic 2 Back Card */
      .id-card-classic2-back-header {
        position: absolute;
        left: 52px;
        top: 6px;
        right: 14px;
        z-index: 5;
        display: flex;
        flex-direction: column;
        text-align: left;
      }

      .id-card-classic2-back-title {
        font-family: 'Cinzel', serif !important;
        font-size: 8.5px !important;
        font-weight: 900 !important;
        color: #ffffff !important;
        letter-spacing: 0.04em !important;
        line-height: 1.15 !important;
        margin-bottom: 2px !important;
        display: block !important;
        border: none !important;
        text-shadow: 0 1px 3px rgba(0, 0, 0, 0.7) !important;
      }

      .id-card-classic2-back-sub {
        font-size: 5.2px !important;
        font-weight: 800 !important;
        color: #0f172a !important;
        letter-spacing: 0.03em !important;
        line-height: 1 !important;
        display: block !important;
        margin-top: 1px !important;
      }

      .id-card-classic2-back-body {
        position: absolute;
        left: 16px;
        top: 48px;
        right: 16px;
        bottom: 22px;
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 10px;
        z-index: 5;
        box-sizing: border-box;
      }

      .id-card-classic2-back-rules-col {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
      }

      .id-card-classic2-rules-list {
        list-style: none;
        padding: 0;
        margin: 0;
        display: flex;
        flex-direction: column;
        gap: 3.5px;
      }

      .id-card-classic2-rules-item {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 5.6px;
        font-weight: 600;
        color: #1e293b;
        line-height: 1.2;
        padding-bottom: 2px;
        border-bottom: 1px dotted rgba(0, 0, 0, 0.1);
      }

      .id-card-classic2-rules-item:last-child {
        border-bottom: none;
      }

      .id-card-classic2-rule-icon {
        width: 9.5px;
        height: 9.5px;
        border-radius: 50%;
        background-color: #1e3a8a;
        color: #ffffff;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }

      .id-card-classic2-rule-icon svg {
        width: 5.5px;
        height: 5.5px;
      }

      .id-card-classic2-back-verify {
        width: 68px;
        height: 72px;
        background-color: #1e3a8a;
        border: 1.5px solid #38bdf8;
        border-radius: 6px;
        padding: 5px 3px;
        color: #ffffff;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 4px;
        text-align: center;
        box-sizing: border-box;
        box-shadow: 0 2px 6px rgba(0,0,0,0.15);
        flex-shrink: 0;
      }

      .id-card-classic2-verify-title {
        font-family: 'Inter', system-ui, -apple-system, sans-serif !important;
        font-size: 6px !important;
        font-weight: 900 !important;
        color: #ffffff !important;
        letter-spacing: 0.06em !important;
        text-transform: uppercase !important;
        line-height: 1 !important;
        margin: 0 !important;
      }

      .id-card-classic2-back-footer {
        position: absolute;
        left: 20px;
        right: 20px;
        bottom: 2px;
        height: 16px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        z-index: 5;
        box-sizing: border-box;
      }

      .id-card-classic2-footer-item {
        display: flex;
        align-items: center;
        gap: 3.5px;
      }

      .id-card-classic2-footer-icon {
        width: 8px;
        height: 8px;
        color: #38bdf8;
        flex-shrink: 0;
      }

      .id-card-classic2-footer-text-box {
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: 2.5px;
        line-height: 1;
      }

      .id-card-classic2-footer-label {
        font-size: 4.8px !important;
        font-weight: 900 !important;
        color: #38bdf8 !important;
        letter-spacing: 0.03em !important;
      }

      .id-card-classic2-footer-val {
        font-size: 5.2px !important;
        font-weight: 700 !important;
        color: #ffffff !important;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5) !important;
      }

      .id-card-classic2-footer-divider {
        width: 1px;
        height: 8px;
        background-color: rgba(255, 255, 255, 0.3);
      }

      /* TEMPLATE 3: GELOMBANG HIJAU (kartu-santri3-template.png) */
      .id-card-classic3-logo-container {
        position: absolute;
        left: 14px;
        top: 10px;
        width: 40px;
        height: 40px;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 5;
      }

      .id-card-classic3-logo-img {
        width: 36px;
        height: 36px;
        object-fit: contain;
      }

      .id-card-classic3-header {
        position: absolute;
        left: 60px;
        top: 8px;
        right: 14px;
        z-index: 5;
        display: flex;
        flex-direction: column;
        line-height: 1.15;
        text-align: left;
      }

      .id-card-classic3-eyebrow {
        font-size: 5.5px !important;
        font-weight: 800 !important;
        letter-spacing: 0.08em !important;
        text-transform: uppercase !important;
        color: #2d6a4f !important;
        margin-bottom: 2px !important;
        line-height: 1.1 !important;
        display: block !important;
      }

      .id-card-classic3-institution {
        font-family: 'Cinzel', serif !important;
        font-size: 10px !important;
        font-weight: 900 !important;
        color: #1b4332 !important;
        white-space: nowrap !important;
        letter-spacing: 0.01em !important;
        line-height: 1.15 !important;
        display: block !important;
        margin-top: 1px !important;
      }

      .id-card-classic3-institution.long-title {
        font-size: 7.5px !important;
      }

      .id-card-classic3-sub {
        font-size: 5.2px !important;
        font-weight: 800 !important;
        color: #40916c !important;
        letter-spacing: 0.05em !important;
        line-height: 1.1 !important;
        display: block !important;
      }

      .id-card-classic3-qr-container {
        position: absolute;
        left: 15px;
        top: 58px;
        width: 68px;
        display: flex;
        flex-direction: column;
        align-items: center;
        z-index: 5;
      }

      .id-card-classic3-qr-frame {
        width: 64px !important;
        height: 64px !important;
        background: #ffffff !important;
        border-radius: 7px !important;
        border: 1.5px solid #52b788 !important;
        padding: 3px !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08) !important;
        box-sizing: border-box !important;
      }

      .id-card-classic3-qr-frame img {
        width: 100% !important;
        height: 100% !important;
        object-fit: contain !important;
      }

      .id-card-classic3-info {
        position: absolute;
        left: 92px;
        top: 50px;
        right: 14px;
        z-index: 5;
        text-align: left;
      }

      .id-card-classic3-divider {
        border-bottom: 1.5px dotted #52b788 !important;
        margin: 3px 0 6px 0 !important;
        width: 100% !important;
        display: block !important;
      }

      .id-card-classic3-row-icon {
        width: 10px !important;
        height: 10px !important;
        color: #2d6a4f !important;
        flex-shrink: 0 !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        transform: translateY(1.2px) !important;
      }

      .id-card-classic3-footer {
        position: absolute;
        left: 14px;
        right: 14px;
        bottom: 5px;
        height: 18px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        z-index: 5;
        padding: 0 4px;
        box-sizing: border-box;
      }

      .id-card-classic3-footer-text-l {
        display: flex;
        align-items: center;
        gap: 3px;
        font-size: 5.2px;
        font-weight: 800;
        color: #1b4332;
        letter-spacing: 0.04em;
      }

      .id-card-classic3-footer-text-r {
        font-size: 5.5px;
        font-weight: 800;
        color: #2d6a4f;
        letter-spacing: 0.04em;
      }

      /* TEMPLATE 4: BIRU NAVY MODERN (kartu-santri4-template.png) */
      .id-card-classic4-logo-container {
        position: absolute;
        left: 14px;
        top: 10px;
        width: 38px;
        height: 38px;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 5;
      }

      .id-card-classic4-logo-img {
        width: 34px;
        height: 34px;
        object-fit: contain;
      }

      .id-card-classic4-header {
        position: absolute;
        left: 58px;
        top: 8px;
        right: 14px;
        z-index: 5;
        display: flex;
        flex-direction: column;
        line-height: 1.15;
        text-align: left;
      }

      .id-card-classic4-eyebrow {
        font-size: 5.5px !important;
        font-weight: 800 !important;
        letter-spacing: 0.08em !important;
        text-transform: uppercase !important;
        color: #bfdbfe !important;
        margin-bottom: 2px !important;
        line-height: 1.1 !important;
        display: block !important;
      }

      .id-card-classic4-institution {
        font-family: 'Cinzel', serif !important;
        font-size: 10px !important;
        font-weight: 900 !important;
        color: #ffffff !important;
        white-space: nowrap !important;
        letter-spacing: 0.01em !important;
        line-height: 1.15 !important;
        display: block !important;
        margin-top: 1px !important;
      }

      .id-card-classic4-institution.long-title {
        font-size: 7.5px !important;
      }

      .id-card-classic4-sub {
        font-size: 5.2px !important;
        font-weight: 800 !important;
        color: #93c5fd !important;
        letter-spacing: 0.05em !important;
        line-height: 1.1 !important;
        display: block !important;
      }

      .id-card-classic4-divider {
        width: 40px;
        height: 1.5px;
        background: #3b82f6;
        margin-top: 3px;
      }

      .id-card-classic4-qr-container {
        position: absolute;
        left: 15px;
        top: 56px;
        width: 68px;
        display: flex;
        flex-direction: column;
        align-items: center;
        z-index: 5;
      }

      .id-card-classic4-qr-frame {
        width: 64px !important;
        height: 64px !important;
        background: #ffffff !important;
        border-radius: 7px !important;
        border: 1.5px solid #3b82f6 !important;
        padding: 3px !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12) !important;
        box-sizing: border-box !important;
      }

      .id-card-classic4-qr-frame img {
        width: 100% !important;
        height: 100% !important;
        object-fit: contain !important;
      }

      .id-card-classic4-info {
        position: absolute;
        left: 92px;
        top: 50px;
        right: 14px;
        z-index: 5;
        text-align: left;
      }

      .id-card-classic4-footer {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        height: 18px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        z-index: 5;
        padding: 0 14px;
        box-sizing: border-box;
      }

      .id-card-classic4-footer-text-l {
        display: flex;
        align-items: center;
        gap: 3px;
        font-size: 5.2px;
        font-weight: 800;
        color: #bfdbfe;
        letter-spacing: 0.04em;
      }

      .id-card-classic4-footer-text-r {
        font-size: 5.5px;
        font-weight: 800;
        color: #93c5fd;
        letter-spacing: 0.04em;
      }

      /* Tampak Belakang (Back Card) - Spacious & Clean */
      .id-card-back-container {
        position: relative;
        width: 100%;
        height: 100%;
        box-sizing: border-box;
        z-index: 3;
      }

      .id-card-back-header-row {
        position: absolute;
        left: 12px;
        top: 8px;
        right: 12px;
        display: flex;
        align-items: center;
        gap: 7px;
        z-index: 5;
      }

      .id-card-back-logo-img {
        width: 26px;
        height: 26px;
        object-fit: contain;
        flex-shrink: 0;
      }

      .id-card-back-header-title-box {
        display: flex;
        flex-direction: column;
        text-align: left;
      }

      .id-card-back-title-main {
        font-family: 'Cinzel', serif !important;
        font-size: 8.5px !important;
        font-weight: 900 !important;
        color: var(--theme-primary, #064e3b) !important;
        letter-spacing: 0.02em !important;
        line-height: 1.2 !important;
        margin-bottom: 2px !important;
        display: block !important;
        border: none !important;
      }

      .id-card-back-title-sub {
        font-size: 5.2px !important;
        font-weight: 800 !important;
        color: var(--theme-text-muted, #475569) !important;
        letter-spacing: 0.04em !important;
        line-height: 1 !important;
        display: block !important;
      }

      .id-card-back-body-grid {
        position: absolute;
        left: 12px;
        top: 46px;
        right: 12px;
        bottom: 25px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        z-index: 5;
        box-sizing: border-box;
      }

      .id-card-back-rules-col {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
      }

      .id-card-back-rules-list {
        list-style: none;
        padding: 0;
        margin: 0;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      .id-card-back-rules-item {
        display: flex;
        align-items: center;
        gap: 4.5px;
        font-size: 5.8px;
        font-weight: 600;
        color: var(--theme-text, #334155);
        line-height: 1.2;
        padding-bottom: 2px;
        border-bottom: 1px dotted rgba(0, 0, 0, 0.1);
      }

      .id-card-back-rules-item:last-child {
        border-bottom: none;
      }

      .id-card-back-rule-icon {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background-color: var(--theme-primary, #064e3b);
        color: #ffffff;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }

      .id-card-back-rule-icon svg {
        width: 5.5px;
        height: 5.5px;
      }

      .id-card-back-verify-box {
        width: 72px;
        height: 76px;
        background-color: var(--theme-primary, #064e3b);
        border: 1.5px solid var(--theme-accent, #d97706);
        border-radius: 6px;
        padding: 6px 4px;
        color: #ffffff;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 5px;
        text-align: center;
        flex-shrink: 0;
        box-sizing: border-box;
        box-shadow: 0 2px 6px rgba(0,0,0,0.12);
      }

      .id-card-back-verify-title {
        font-family: 'Inter', system-ui, -apple-system, sans-serif !important;
        font-size: 6.2px !important;
        font-weight: 900 !important;
        color: #ffffff !important;
        letter-spacing: 0.06em !important;
        text-transform: uppercase !important;
        line-height: 1 !important;
        margin: 0 !important;
      }

      .id-card-back-phone-frame {
        width: 26px;
        height: 36px;
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .id-card-back-footer-bar {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        height: 22px;
        background-color: var(--theme-primary, #064e3b);
        border-top: 1.5px solid var(--theme-accent, #d97706);
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 10px;
        color: #ffffff;
        box-sizing: border-box;
        z-index: 5;
      }

      .id-card-back-footer-item {
        display: flex;
        align-items: center;
        gap: 3px;
        white-space: nowrap;
      }

      .id-card-back-footer-icon {
        width: 7.5px;
        height: 7.5px;
        color: var(--theme-accent-light, #fbbf24);
        flex-shrink: 0;
      }

      .id-card-back-footer-text-box {
        display: flex;
        flex-direction: column;
        line-height: 1;
      }

      .id-card-back-footer-label {
        font-size: 4px;
        font-weight: 800;
        color: var(--theme-accent-light, #fbbf24);
        letter-spacing: 0.04em;
      }

      .id-card-back-footer-val {
        font-family: 'IBM Plex Mono', monospace;
        font-weight: 600;
        font-size: 5px;
        color: #ffffff;
      }

      .id-card-back-footer-divider {
        width: 1px;
        height: 10px;
        background-color: rgba(255, 255, 255, 0.25);
      }

      .clear {
        clear: both;
      }
    </style>
    <div id="id-card-print-container">
      ${cardsHtml}
      <div class="clear"></div>
    </div>
  `;
  
  document.body.appendChild(wrapper);

  try {
    await document.fonts.ready;
    
    try {
      await Promise.all([
        document.fonts.load('800 12px Cinzel'),
        document.fonts.load('700 12px Inter'),
        document.fonts.load('600 10px IBM Plex Mono'),
      ]);
    } catch { /* fallback */ }

    // Wait for all images inside wrapper to load fully with native dimensions
    const images = Array.from(wrapper.querySelectorAll('img'));
    await Promise.all(images.map(img => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve(true);
      return new Promise((resolve) => {
        img.onload = () => resolve(true);
        img.onerror = () => resolve(false);
      });
    }));
    
    await new Promise(resolve => setTimeout(resolve, 800));
    
    const element = wrapper.querySelector('#id-card-print-container');
    const renderScale = 5;

    if (layoutType === 'single') {
      const zip = new JSZip();
      const folder = zip.folder("Kartu_Santri");
      
      if (element && folder) {
        const cards = element.querySelectorAll('.card');
        for (let i = 0; i < cards.length; i++) {
          const card = cards[i] as HTMLElement;
          const nameEl = card.querySelector('.name');
          let fileName = `Kartu_${i+1}`;
          
          if (nameEl && nameEl.textContent) {
             fileName = nameEl.textContent.trim().replace(/[^a-z0-9]/gi, '_');
          } else if (card.classList.contains('back')) {
             const prevCard = cards[i-1];
             if (prevCard) {
                 const prevNameEl = prevCard.querySelector('.name');
                 if (prevNameEl && prevNameEl.textContent) {
                     fileName = prevNameEl.textContent.trim().replace(/[^a-z0-9]/gi, '_');
                 }
             }
             fileName += '_Belakang';
          }
          
          fileName = `${fileName}_${i}`;
          
          const canvas = await html2canvas(card, { 
            scale: renderScale, 
            useCORS: true, 
            allowTaint: false,
            letterRendering: true, 
            logging: false, 
            scrollX: 0, 
            scrollY: 0,
            backgroundColor: '#ffffff',
            imageTimeout: 15000
          } as any);
          const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.98));
          if (blob) {
            folder.file(`${fileName}.jpg`, blob);
          }
        }
        
        const content = await zip.generateAsync({ type: 'blob' });
        saveAs(content, `Kartu_Santri_${new Date().getTime()}.zip`);
      }
    } else if (layoutType === 'merged-jpg') {
      if (!element) throw new Error("Print container tidak ditemukan di DOM.");
      
      const cards = element.querySelectorAll('.card');
      if (cards.length === 0) {
        throw new Error(`Kartu kosong.`);
      }

      const card0El = cards[0] as HTMLElement;
      const canvas1 = await html2canvas(card0El, { 
        scale: renderScale, 
        useCORS: true, 
        letterRendering: true, 
        logging: false, 
        allowTaint: false, 
        scrollX: 0, 
        scrollY: 0,
        backgroundColor: '#ffffff',
        imageTimeout: 15000
      } as any);
      if (!canvas1 || canvas1.width === 0) throw new Error("Canvas 1 gagal diproses.");
      
      let finalCanvas = canvas1;
      
      if (cards.length > 1) {
         const card1El = cards[1] as HTMLElement;
         const canvas2 = await html2canvas(card1El, { 
           scale: renderScale, 
           useCORS: true, 
           letterRendering: true, 
           logging: false, 
           allowTaint: false, 
           scrollX: 0, 
           scrollY: 0,
           backgroundColor: '#ffffff',
           imageTimeout: 15000
         } as any);
         if (!canvas2 || canvas2.width === 0) throw new Error("Canvas 2 gagal diproses.");
         
         finalCanvas = document.createElement('canvas');
         if (cardOrientation === 'portrait') {
           finalCanvas.width = canvas1.width + canvas2.width + 40;
           finalCanvas.height = Math.max(canvas1.height, canvas2.height);
           const ctx = finalCanvas.getContext('2d');
           if (ctx) {
             ctx.imageSmoothingEnabled = true;
             ctx.imageSmoothingQuality = 'high';
             ctx.fillStyle = '#ffffff';
             ctx.fillRect(0, 0, finalCanvas.width, finalCanvas.height);
             ctx.drawImage(canvas1, 0, 0);
             ctx.drawImage(canvas2, canvas1.width + 40, 0);
           }
         } else {
           finalCanvas.width = Math.max(canvas1.width, canvas2.width);
           finalCanvas.height = canvas1.height + canvas2.height + 40;
           const ctx = finalCanvas.getContext('2d');
           if (ctx) {
             ctx.imageSmoothingEnabled = true;
             ctx.imageSmoothingQuality = 'high';
             ctx.fillStyle = '#ffffff';
             ctx.fillRect(0, 0, finalCanvas.width, finalCanvas.height);
             ctx.drawImage(canvas1, 0, 0);
             ctx.drawImage(canvas2, 0, canvas1.height + 40);
           }
         }
      }
      
      const dataUrl = finalCanvas.toDataURL('image/jpeg', 0.98);
      if (!dataUrl || dataUrl.length < 20) throw new Error("Gagal mengkonversi gambar ke format JPG.");
      
      return dataUrl;
    } else {
        const pdfFilename = layoutType === 'barcode-only' && commonDormitory 
          ? `QR_Absen_${commonDormitory.replace(/[^a-zA-Z0-9]/g, '_')}_${new Date().getTime()}.pdf`
          : `Kartu_Santri_${new Date().getTime()}.pdf`;
          
        const opt = {
          margin:       [10, 10, 10, 10],
          filename:     pdfFilename,
          image:        { type: 'jpeg', quality: 0.98 },
          html2canvas:  { scale: 5, useCORS: true, letterRendering: true, logging: false, backgroundColor: '#ffffff' },
          jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' },
          pagebreak:    { mode: ['css', 'legacy'] }
        };

      if (element) {
        await html2pdf().set(opt as any).from(element as HTMLElement).save();
      }
    }
  } catch (error: any) {
    console.error("Error generating PDF/ZIP/JPG:", error);
    throw new Error(error?.message || "Terjadi kesalahan saat memproses kartu.");
  } finally {
    document.body.removeChild(wrapper);
  }
};
