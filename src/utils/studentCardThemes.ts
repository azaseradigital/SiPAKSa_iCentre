export type CardColorTheme = 
  | 'emerald-gold'
  | 'navy-gold'
  | 'maroon-gold'
  | 'royal-silver'
  | 'teal-gold'
  | 'black-gold'
  | 'purple-gold'
  | 'chocolate-gold'
  | 'forest-copper'
  | 'white-platinum';

export type CardLayout = 
  | 'modern-wave'      // Sesuai prompt: Logo kiri atas, Data dinamis tengah/kiri, QR di sisi kanan, wave aksen
  | 'classic-ribbon'   // QR di kiri, Data di kanan berbingkai ribbon
  | 'executive-banner'; // Header banner penuh di atas, data di tengah, QR di kanan bawah

export type CardOrientation = 'landscape' | 'portrait';

export interface ThemeConfig {
  id: CardColorTheme;
  name: string;
  badge: string;
  primary: string;
  primaryDeep: string;
  bg: string;
  bgAlt: string;
  accent: string;
  accentLight: string;
  text: string;
  textMuted: string;
  border: string;
  description: string;
}

export const CARD_THEMES: Record<CardColorTheme, ThemeConfig> = {
  'emerald-gold': {
    id: 'emerald-gold',
    name: 'Emerald Gold',
    badge: '🌿 Emerald Gold (Resmi)',
    primary: '#064e3b',
    primaryDeep: '#032b21',
    bg: '#faf8f5',
    bgAlt: '#f1f5f9',
    accent: '#d97706',
    accentLight: '#f59e0b',
    text: '#0f172a',
    textMuted: '#64748b',
    border: '#d97706',
    description: 'Mewah, Islami, eksklusif, resmi'
  },
  'navy-gold': {
    id: 'navy-gold',
    name: 'Navy Gold',
    badge: '⚓ Navy Gold',
    primary: '#0f2942',
    primaryDeep: '#081726',
    bg: '#f8fafc',
    bgAlt: '#edf2f7',
    accent: '#d97706',
    accentLight: '#fbbf24',
    text: '#0f172a',
    textMuted: '#64748b',
    border: '#d97706',
    description: 'Formal, elegan, profesional, premium'
  },
  'maroon-gold': {
    id: 'maroon-gold',
    name: 'Maroon Gold',
    badge: '🍷 Maroon Gold',
    primary: '#6b1426',
    primaryDeep: '#450a16',
    bg: '#fffbeb',
    bgAlt: '#fef3c7',
    accent: '#d97706',
    accentLight: '#f59e0b',
    text: '#1f1114',
    textMuted: '#78716c',
    border: '#d97706',
    description: 'Mewah, klasik, berwibawa'
  },
  'royal-silver': {
    id: 'royal-silver',
    name: 'Royal Blue Silver',
    badge: '💎 Royal Blue Silver',
    primary: '#1e3a8a',
    primaryDeep: '#172554',
    bg: '#ffffff',
    bgAlt: '#f1f5f9',
    accent: '#64748b',
    accentLight: '#94a3b8',
    text: '#0f172a',
    textMuted: '#64748b',
    border: '#94a3b8',
    description: 'Modern, bersih, futuristik, profesional'
  },
  'teal-gold': {
    id: 'teal-gold',
    name: 'Teal Gold',
    badge: '🌊 Teal Gold',
    primary: '#0f5953',
    primaryDeep: '#042f2c',
    bg: '#f0fdfa',
    bgAlt: '#ccfbf1',
    accent: '#d97706',
    accentLight: '#f59e0b',
    text: '#0f172a',
    textMuted: '#64748b',
    border: '#d97706',
    description: 'Modern Islami, segar, eksklusif'
  },
  'black-gold': {
    id: 'black-gold',
    name: 'Black Gold',
    badge: '🖤 Black Gold',
    primary: '#18181b',
    primaryDeep: '#09090b',
    bg: '#fafaf9',
    bgAlt: '#f4f4f5',
    accent: '#ca8a04',
    accentLight: '#eab308',
    text: '#09090b',
    textMuted: '#71717a',
    border: '#ca8a04',
    description: 'Sangat premium, eksklusif, berkelas'
  },
  'purple-gold': {
    id: 'purple-gold',
    name: 'Purple Gold',
    badge: '🔮 Purple Gold',
    primary: '#4c1d95',
    primaryDeep: '#2e1065',
    bg: '#faf5ff',
    bgAlt: '#f3e8ff',
    accent: '#d97706',
    accentLight: '#fbbf24',
    text: '#1e1b4b',
    textMuted: '#6b21a8',
    border: '#d97706',
    description: 'Mewah, unik, modern, berkarakter'
  },
  'chocolate-gold': {
    id: 'chocolate-gold',
    name: 'Chocolate Gold',
    badge: '🍫 Chocolate Gold',
    primary: '#451a03',
    primaryDeep: '#270e02',
    bg: '#fefce8',
    bgAlt: '#fef08a',
    accent: '#d97706',
    accentLight: '#f59e0b',
    text: '#291807',
    textMuted: '#78716c',
    border: '#d97706',
    description: 'Hangat, klasik, premium, Islami'
  },
  'forest-copper': {
    id: 'forest-copper',
    name: 'Forest Green Copper',
    badge: '🌲 Forest Green Copper',
    primary: '#14532d',
    primaryDeep: '#052e16',
    bg: '#f0fdf4',
    bgAlt: '#dcfce7',
    accent: '#c2410c',
    accentLight: '#ea580c',
    text: '#0f172a',
    textMuted: '#64748b',
    border: '#ea580c',
    description: 'Natural, mewah, eksklusif, berbeda'
  },
  'white-platinum': {
    id: 'white-platinum',
    name: 'White Platinum',
    badge: '⚪ White Platinum',
    primary: '#334155',
    primaryDeep: '#1e293b',
    bg: '#ffffff',
    bgAlt: '#f8fafc',
    accent: '#64748b',
    accentLight: '#94a3b8',
    text: '#0f172a',
    textMuted: '#64748b',
    border: '#94a3b8',
    description: 'Minimalis, modern, bersih, premium'
  },
};

export const CARD_LAYOUTS: { id: CardLayout; name: string; description: string }[] = [
  {
    id: 'modern-wave',
    name: 'Modern Wave (QR Kanan)',
    description: 'Logo kiri atas natural, Data dinamis luas di kiri-tengah, QR di sisi kanan tanpa border tebal'
  },
  {
    id: 'classic-ribbon',
    name: 'Classic Ribbon (QR Kiri)',
    description: 'QR Code di kiri dengan badge ID, Data dinamis di kanan dengan garis aksen ribbon'
  },
  {
    id: 'executive-banner',
    name: 'Executive Banner (Header Penuh)',
    description: 'Header banner gradien elegan di bagian atas, data santri di tengah, QR Code di kanan'
  }
];
