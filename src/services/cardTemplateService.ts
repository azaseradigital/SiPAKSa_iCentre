// ============================================================
// CARD TEMPLATE SERVICE — Cloudflare D1
//
// card_templates dulu koleksi Firestore; sekarang dilayani rute
// /api/card-templates (tabel `card_templates` di D1). Kolom `layout` bertipe
// TEXT sehingga objek CardTemplateLayout disimpan/dibaca sebagai JSON string.
// ============================================================

import { getAuth } from 'firebase/auth';

const BASE_URL = import.meta.env.VITE_SIPAKSA_API_URL
  || 'https://sipaksa.azaseradigital.workers.dev';

export interface CardElementPosition {
  x: number; // in px or % relative to card width (card size is 324px x 204px)
  y: number; // in px or % relative to card height
  w?: number;
  h?: number;
  right?: number;
  textAlign?: 'left' | 'center' | 'right';
  fontSize?: number;
  show?: boolean; // toggle element visibility
  borderWidth?: number; // e.g. 0 to 4 px (0 = no border)
  borderRadius?: number; // e.g. 0 to 24 px
  borderColor?: string;
  bgColor?: string; // 'transparent' or hex color
  useBorder?: boolean;
}

export type HeaderBlockShape = 
  | 'none'              // Tanpa Blok (Transparan / Teks Langsung)
  | 'full-solid'        // Blok Persegi Penuh (Solid Banner)
  | 'islamic-arch'      // Blok Lengkung Mihrab / Kubah
  | 'curved-wave'       // Blok Gelombang Halus
  | 'diagonal-cut'      // Blok Potongan Diagonal
  | 'floating-capsule'  // Blok Kapsul / Badge Melayang
  | 'gold-ribbon-bar'   // Blok Pita Lis Emas
  | 'andalusian-notch'; // Blok Lekukan Andalusia / Maroko

export type FooterBlockShape = 
  | 'none'                // Tanpa Blok (Transparan)
  | 'full-solid'          // Blok Persegi Bawah Penuh
  | 'curved-wave-up'      // Blok Gelombang Melengkung Naik
  | 'islamic-arch-up'     // Blok Kubah / Mihrab Melengkung Naik
  | 'floating-capsule'    // Blok Kapsul Melayang
  | 'diagonal-cut'        // Blok Potongan Diagonal Asimetris
  | 'gold-ribbon-bar'     // Blok Pita Lis Emas Ganda
  | 'andalusian-notch'    // Blok Lekukan Andalusia / Maroko
  | 'dual-floating-badge'; // Blok Dua Badge Terpisah (Kiri & Kanan)

export interface HeaderLayoutConfig extends CardElementPosition {
  fontFamily?: string; // 'Cinzel' | 'Inter' | 'Playfair Display' | 'Montserrat' | 'Merriweather' | 'Amiri'
  institutionFontSize?: number; // e.g. 7.5 - 12 px (default: 9.5)
  subtitleFontSize?: number; // e.g. 4.5 - 8 px (default: 5.5)
  locationFontSize?: number; // e.g. 4.0 - 7 px (default: 5.2)
  lineSpacing?: number; // margin/gap between header lines in px (default: 1.5)
  colorSubtitle?: string; // custom color for "PONPES ISLAMIC CENTRE AT-TAUHID"
  colorInstitution?: string; // custom color for "SMP Islam Tahfizh..."
  colorLocation?: string; // custom color for "PANGKALPINANG..."
  strokeWidth?: number; // text outline/stroke width in px (0 to 2.5)
  strokeColor?: string; // text outline/stroke color (e.g. #ffffff)
  
  // Header Block Shape & Customization
  blockShape?: HeaderBlockShape;
  blockBgColor?: string;
  blockBgColor2?: string;
  blockBorderColor?: string;
  blockBorderSize?: number; // 0 to 4 px
  blockHeight?: number; // 36 to 56 px (default: 44)
  blockOpacity?: number; // 0.1 to 1.0 (default: 1.0)
}

export type DividerStyle = 'dotted' | 'solid' | 'dashed' | 'double' | 'none';
export type DividerWidthMode = 'auto' | 'full';

export interface InfoLayoutConfig extends CardElementPosition {
  fontFamily?: string; // for Student Name ('Inter' | 'Cinzel' | 'Playfair Display' | 'Montserrat' | 'Merriweather' | 'Amiri' | etc.)
  nameFontSize?: number; // e.g. 7.0 - 16.0 px (default: 9.5)
  nameLetterSpacing?: number; // e.g. -0.05 to 0.15 em (default: 0.02)
  nameLineHeight?: number; // e.g. 1.0 to 1.6 (default: 1.2)
  nameUppercase?: boolean; // format name in UPPERCASE (default: true)
  nameGapTop?: number; // gap above name in px (default: 1.0)
  nameGapBottom?: number; // gap between name and divider line in px (default: 3.5)
  colorName?: string;
  nameStrokeWidth?: number; // text outline/stroke width for name in px
  nameStrokeColor?: string;

  // Label "NAMA SANTRI"
  showNameLabel?: boolean; // show "NAMA SANTRI" label (default: true)
  nameLabelText?: string; // custom text (default: 'NAMA SANTRI')
  nameLabelFontSize?: number; // e.g. 3.5 - 8.0 px (default: 5.0)
  nameLabelLetterSpacing?: number; // default: 0.04em
  colorNameLabel?: string;
  nameLabelGapBottom?: number; // gap between label and name text (default: 1.0)

  // Divider (Garis Pembatas)
  dividerStyle?: DividerStyle; // 'dotted' | 'solid' | 'dashed' | 'double' | 'none' (default: 'dotted')
  dividerWidthMode?: DividerWidthMode; // 'auto' | 'full' (default: 'auto')
  dividerThickness?: number; // 0.5 to 4.0 px (default: 1.5)
  dividerSpacing?: number; // gap above divider (alias for nameGapBottom)
  dividerGapBottom?: number; // gap between divider line and info table in px (default: 6.0)
  colorDivider?: string;

  // Baris Informasi (NIS & KELAS)
  labelFontSize?: number; // e.g. 4.0 - 9.0 px (default: 5.2)
  valueFontSize?: number; // e.g. 5.0 - 11.0 px (default: 6.5)
  labelColWidth?: number; // width of label column in px (default: 28)
  colonGap?: number; // horizontal padding around ':' in px (default: 3)
  rowSpacing?: number; // gap between NIS and KELAS row in px (default: 3.0)
  rowHeight?: number; // height of each info row in px (default: 14.0)
  colorLabel?: string;
  colorValue?: string;
  colorColon?: string;
  valueFontFamily?: string;
}

export interface BackFooterConfig {
  y?: number;
  h?: number;
  bottom?: number;
  left?: number;
  right?: number;
  fontSize?: number;
  show?: boolean;
  useBgColor?: boolean;
  bgColor?: string;
  colorLabel?: string;
  colorValue?: string;
  colorIcon?: string;
  colorDivider?: string;
  strokeWidth?: number;
  strokeColor?: string;
  colorWebLabel?: string;
  colorWebValue?: string;
  colorWebIcon?: string;
  colorWaLabel?: string;
  colorWaValue?: string;
  colorWaIcon?: string;
  colorIdLabel?: string;
  colorIdValue?: string;
  colorIdIcon?: string;
}

export interface BackCardLayout {
  logo?: CardElementPosition;
  header?: HeaderLayoutConfig;
  rules: {
    x: number;
    y: number;
    right?: number;
    fontSize?: number;
    lineSpacing?: number;
    textColor?: string;
    iconColor?: string;
  };
  verifyBadge: {
    x: number;
    y: number;
    w?: number;
    h?: number;
    show: boolean;
    bgColor?: string;
    borderColor?: string;
  };
  footer?: BackFooterConfig;
  customRules?: string[];

  // Independent Front-Back Customization
  syncWithFront?: boolean; // default: true (mengikuti warna & ornamen depan)
  accentColor?: string;
  accentLightColor?: string;
  primaryTextColor?: string;
  secondaryTextColor?: string;
  backgroundUrl?: string;
  ornament?: IslamicOrnamentConfig;
}

export type IslamicPatternType = 
  | 'arabesque-star' // Bintang 8 / Rub El Hizb
  | 'moroccan-arch'  // Kubah / Mihrab Lengkung Islami
  | 'islamic-lattice' // Kisi-kisi Geometris Arab
  | 'floral-mandala' // Mandala Puspa Arabesque
  | 'star-12'        // Bintang 12 Segi Klasik
  | 'none';          // Polos Tanpa Pola

export type IslamicCornerType = 
  | 'star-badge'     // Bintang 8 Emas Berlingkar
  | 'crescent-star'  // Bulan Sabit & Bintang
  | 'lantern'        // Lentera / Fanous Ramadhan
  | 'mosque-dome'    // Kubah Masjid Elegan
  | 'floral-corner'  // Sulur Sudut Arabesque
  | 'none';          // Tanpa Ornamen Sudut

export type IslamicWatermarkType = 
  | 'logo'           // Watermark Logo Ponpes ICT
  | 'mandala'        // Watermark Mandala Bintang 8 Islami
  | 'dome'           // Watermark Siluet Kubah Masjid
  | 'none';          // Tanpa Watermark

export type VectorWaveStyle = 
  | 'flowing-curve'  // Gelombang Anggun Lengkung Kanan
  | 'diagonal-ribbon' // Pita Diagonal Elegan
  | 'bottom-wave'    // Gelombang Lapisan Bawah
  | 'none';          // Tanpa Gelombang Vektor

export interface IslamicOrnamentConfig {
  enableVectorOrnaments?: boolean; // Tampilkan ornamen vektor latar (default: true)
  pattern?: IslamicPatternType;
  patternOpacity?: number; // 0.01 - 0.25 (default: 0.04)
  patternColor?: string;
  
  cornerOrnament?: IslamicCornerType;
  cornerPosition?: 'top-right' | 'top-left' | 'both-top' | 'all-corners';
  cornerColor?: string;
  cornerSize?: number; // 16 - 45px (default: 24)
  cornerOpacity?: number; // 0.1 - 1.0 (default: 0.45)

  watermark?: IslamicWatermarkType;
  watermarkOpacity?: number; // 0.01 - 0.25 (default: 0.06)
  watermarkSize?: number; // 60 - 180px (default: 120)
  watermarkColor?: string;

  waveStyle?: VectorWaveStyle;
  waveOpacity?: number; // 0.1 - 1.0 (default: 1.0)
  showGoldRibbon?: boolean; // Garis pita kilau emas (default: true)
  waveColor1?: string; // Warna gelombang utama
  waveColor2?: string; // Warna gelombang sekunder / aksen
  waveRibbonColor?: string; // Warna pita kilau emas
  
  showBorderFrame?: boolean; // Bingkai Garis Ganda Islami
  frameColor?: string;
  frameStyle?: 'single' | 'double' | 'dashed' | 'gold-accent';
}

export interface CardTemplateLayout {
  logo: CardElementPosition;
  header: HeaderLayoutConfig;
  qr: CardElementPosition;
  info: InfoLayoutConfig;
  footer: {
    y?: number;
    h?: number;
    bottom?: number;
    left?: number;
    right?: number;
    fontSize?: number;
    show?: boolean;
    useBgColor: boolean;
    bgColor?: string;
    bgColor2?: string;
    textColor?: string;
    leftTextColor?: string;
    rightTextColor?: string;
    iconColor?: string;
    showIcon?: boolean;
    iconType?: 'shield' | 'star' | 'sparkles' | 'calendar' | 'globe' | 'badge' | 'none';
    iconSize?: number;
    text?: string;
    showLeftText?: boolean;
    leftTextX?: number; // geser X / margin kiri
    leftTextY?: number; // geser Y vertikal (naik/turun)
    leftTextAlign?: 'left' | 'center' | 'right';
    leftFontSize?: number;
    rightText?: string;
    showRightText?: boolean;
    rightTextRight?: number; // geser dari kanan
    rightTextX?: number; // posisi X absolut
    rightTextY?: number; // geser Y vertikal (naik/turun)
    rightTextAlign?: 'left' | 'center' | 'right';
    rightFontSize?: number;
    strokeWidth?: number;
    strokeColor?: string;
    borderTopColor?: string;
    borderTopWidth?: number;
    positionMode?: 'auto' | 'free';
    blockShape?: FooterBlockShape;
    blockOpacity?: number;
  };
  cardBorderRadius?: number; // 0 for sharp/siku-siku, 9 for standard rounded, up to 20 for extra rounded
  ornament?: IslamicOrnamentConfig;
  back?: BackCardLayout;
}

export interface CardTemplateConfig {
  id?: string;
  name: string;
  description?: string;
  backgroundUrl: string; // base64 or storage url
  accentColor: string; // Used for borders, icons, accent texts
  accentLightColor?: string;
  primaryTextColor: string; // Used for titles, names
  secondaryTextColor: string; // Used for labels, subheadings
  layout: CardTemplateLayout;
  isActive: boolean;
  createdAt?: any;
  updatedAt?: any;
}

export const DEFAULT_BACK_LAYOUT: BackCardLayout = {
  logo: { x: 14, y: 10, w: 38, h: 38, show: true },
  header: { 
    x: 58, 
    y: 8, 
    right: 14, 
    textAlign: 'left',
    fontFamily: 'Cinzel',
    institutionFontSize: 8.5,
    subtitleFontSize: 5.2,
    lineSpacing: 1.5
  },
  rules: { 
    x: 16, 
    y: 46, 
    right: 90, 
    fontSize: 5.6,
    lineSpacing: 3.5
  },
  verifyBadge: { 
    x: 236, 
    y: 44, 
    w: 68, 
    h: 72, 
    show: true 
  }
};

export const DEFAULT_TEMPLATE_LAYOUT: CardTemplateLayout = {
  logo: { x: 14, y: 10, w: 38, h: 38 },
  header: { 
    x: 58, 
    y: 8, 
    right: 14, 
    textAlign: 'left',
    fontFamily: 'Cinzel',
    institutionFontSize: 9.5,
    subtitleFontSize: 5.5,
    locationFontSize: 5.2,
    lineSpacing: 1.5
  },
  qr: { x: 15, y: 56, w: 64, h: 64 },
  info: { 
    x: 90, 
    y: 54, 
    right: 14, 
    textAlign: 'left',
    fontFamily: 'Cinzel',
    nameFontSize: 9.5,
    labelFontSize: 5.2,
    valueFontSize: 6.5,
    rowSpacing: 3
  },
  footer: { y: 184, h: 18, useBgColor: false, bgColor: '#2d6a4f', textColor: '#ffffff' },
  back: { ...DEFAULT_BACK_LAYOUT }
};

export const DEFAULT_TEMPLATE_LAYOUT_CENTERED: CardTemplateLayout = {
  logo: { x: 143, y: 10, w: 38, h: 38 },
  header: { 
    x: 14, 
    y: 52, 
    right: 14, 
    textAlign: 'center',
    fontFamily: 'Cinzel',
    institutionFontSize: 9.5,
    subtitleFontSize: 5.5,
    locationFontSize: 5.2,
    lineSpacing: 1.5
  },
  qr: { x: 248, y: 106, w: 60, h: 60 },
  info: { 
    x: 14, 
    y: 106, 
    right: 80, 
    textAlign: 'left',
    fontFamily: 'Cinzel',
    nameFontSize: 9.5,
    labelFontSize: 5.2,
    valueFontSize: 6.5,
    rowSpacing: 3
  },
  footer: { y: 184, h: 20, useBgColor: true, bgColor: '#2563eb', textColor: '#ffffff' },
  back: {
    header: { 
      x: 14, 
      y: 10, 
      right: 14, 
      textAlign: 'center',
      fontFamily: 'Cinzel',
      institutionFontSize: 8.5,
      subtitleFontSize: 5.2,
      lineSpacing: 1.5
    },
    rules: { 
      x: 16, 
      y: 42, 
      right: 90, 
      fontSize: 5.6,
      lineSpacing: 3.5
    },
    verifyBadge: { 
      x: 236, 
      y: 42, 
      w: 68, 
      h: 72, 
      show: true 
    }
  }
};

// Segmen rute Worker memakai tanda hubung (/api/card-templates), bukan nama tabel.
const COLLECTION_NAME = 'card-templates';

const cloneLayout = (layout: CardTemplateLayout): CardTemplateLayout =>
  JSON.parse(JSON.stringify(layout)) as CardTemplateLayout;

/** Kolom `layout` bertipe TEXT di D1 — kembalikan menjadi objek CardTemplateLayout. */
const parseLayout = (raw: unknown): CardTemplateLayout => {
  if (raw && typeof raw === 'object') return raw as CardTemplateLayout;
  if (typeof raw === 'string' && raw.trim().startsWith('{')) {
    try {
      return JSON.parse(raw) as CardTemplateLayout;
    } catch {
      /* ikut fallback di bawah */
    }
  }
  return cloneLayout(DEFAULT_TEMPLATE_LAYOUT);
};

/** Baris tabel D1 (snake_case) -> bentuk objek yang dipakai halaman. */
const rowToTemplate = (r: any): CardTemplateConfig => ({
  id: r.id,
  name: r.name || '',
  description: r.description || '',
  backgroundUrl: r.background_url || '',
  accentColor: r.accent_color || '',
  accentLightColor: r.accent_light_color || '',
  primaryTextColor: r.primary_text_color || '',
  secondaryTextColor: r.secondary_text_color || '',
  layout: parseLayout(r.layout),
  isActive: r.is_active === undefined ? true : !!r.is_active,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

async function cardTemplateFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  try {
    const user = getAuth().currentUser;
    const token = user ? await user.getIdToken() : null;
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {
    /* permintaan tanpa token hanya berhasil untuk baca */
  }
  const resp = await fetch(`${BASE_URL}/api/${COLLECTION_NAME}${path}`, { ...init, headers });
  const text = await resp.text();
  let json: any = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = null; }
  if (!resp.ok || !json || json.ok === false) {
    throw new Error((json && json.error) || `HTTP ${resp.status} pada ${path}`);
  }
  return json.data as T;
}

export const CardTemplateService = {
  // Subscribe to all templates (pengganti onSnapshot: polling ke D1)
  subscribeToTemplates: (callback: (templates: CardTemplateConfig[]) => void) => {
    let berhenti = false;
    let signature = '';

    const tarik = async () => {
      if (berhenti) return;
      try {
        const templates = await CardTemplateService.getTemplates();
        const json = JSON.stringify(templates);
        if (json !== signature) {
          signature = json;
          if (!berhenti) callback(templates);
        }
      } catch (error) {
        console.error("Error subscribing to card templates:", error);
        callback([]);
      }
    };

    void tarik();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void tarik();
    }, 20_000);

    return () => {
      berhenti = true;
      window.clearInterval(timer);
    };
  },

  // Get all templates
  getTemplates: async (): Promise<CardTemplateConfig[]> => {
    try {
      const rows = await cardTemplateFetch<any[]>('');
      return rows.map(rowToTemplate);
    } catch (error) {
      console.error("Error fetching card templates:", error);
      return [];
    }
  },

  // Helper to remove any undefined values recursively for clean D1 payload
  cleanFirestorePayload: (obj: any): any => {
    if (obj === undefined) {
      return null;
    }
    if (obj === null) {
      return null;
    }
    if (Array.isArray(obj)) {
      return obj
        .map(item => CardTemplateService.cleanFirestorePayload(item))
        .filter(item => item !== undefined);
    }
    if (typeof obj === 'object') {
      const cleaned: Record<string, any> = {};
      for (const [key, value] of Object.entries(obj)) {
        if (value !== undefined) {
          cleaned[key] = CardTemplateService.cleanFirestorePayload(value);
        }
      }
      return cleaned;
    }
    return obj;
  },

  // Save or update template
  saveTemplate: async (template: CardTemplateConfig): Promise<string> => {
    const isNew = !template.id;
    const id = isNew ? crypto.randomUUID() : template.id!;
    const ts = new Date().toISOString();
    
    // Clean all undefined values recursively before sending to D1
    const cleanedTemplate = CardTemplateService.cleanFirestorePayload(template);

    const payload = {
      ...cleanedTemplate,
      id,
      // layout disimpan sebagai teks JSON (kolom TEXT di tabel card_templates)
      layout: JSON.stringify(cleanedTemplate?.layout ?? DEFAULT_TEMPLATE_LAYOUT),
      updatedAt: ts,
      ...(isNew ? { createdAt: ts } : {})
    };

    await cardTemplateFetch(`/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) });
    return id;
  },

  // Delete template
  deleteTemplate: async (id: string): Promise<void> => {
    await cardTemplateFetch(`/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }
};
