/**
 * Codemod pembersihan palet: memetakan kelas warna hardcoded ke token tema.
 *
 *   node scripts/palette-tokenize.mjs            # dry-run (hanya hitung)
 *   node scripts/palette-tokenize.mjs --write    # tulis perubahan
 *   node scripts/palette-tokenize.mjs src/pages/A.tsx --write
 *
 * Aturan sengaja konservatif:
 * - Permukaan gelap (bg-*-800..950 tanpa prefix dark) dibiarkan.
 * - Teks terang di atas warna (text-*-50..200) dibiarkan.
 * - Gradien (from-/via-/to-) tidak disentuh karena bagian identitas.
 */
import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_FILES = [
  'src/pages/AsramaManagementPage.tsx',
  'src/pages/OrtuDashboardPage.tsx',
  'src/pages/StudentDatabasePage.tsx',
  'src/pages/SpmbManagementPage.tsx',
  'src/pages/HalaqahPage.tsx',
  'src/pages/PpakPage.tsx',
];

const FAMILY_TOKEN = {
  emerald: 'primary',
  green: 'primary',
  teal: 'primary',
  red: 'destructive',
  rose: 'destructive',
  amber: 'warning',
  yellow: 'warning',
  orange: 'warning',
  lime: 'warning',
  blue: 'info',
  sky: 'info',
  cyan: 'info',
  indigo: 'info',
  purple: 'info',
  violet: 'info',
  fuchsia: 'info',
  pink: 'info',
};

const NEUTRAL = new Set(['slate', 'gray', 'zinc', 'neutral', 'stone']);
const UTILS = 'bg|text|border|divide|ring|fill|stroke|placeholder|decoration|outline';

const CLASS_RE = new RegExp(
  `(?<prefix>(?:[a-z-]+:)*)?(?<util>${UTILS})-(?<fam>${[...Object.keys(FAMILY_TOKEN), ...NEUTRAL].join('|')})-(?<shade>\\d{2,3})(?<op>/\\d{1,3})?`,
  'g',
);

function mapShade(kind, shade, token, isDark) {
  const n = Number(shade);
  if (kind === 'bg') {
    if (isDark) {
      if (n >= 900) return `${token}/10`;
      if (n === 800) return `${token}/15`;
      if (n === 700) return `${token}/20`;
      if (n >= 400) return token;
      return null;
    }
    if (n <= 200) return `${token}/10`;
    if (n <= 400) return `${token}/20`;
    if (n <= 700) return token;
    return null;
  }
  if (kind === 'text') {
    if (n >= 500) return token;
    if (n === 400 || n === 300) return token;
    return null;
  }
  if (kind === 'border' || kind === 'divide') {
    if (n >= 400) return token;
    return `${token}/30`;
  }
  // ring, fill, stroke, placeholder, decoration, outline
  return token;
}

function mapNeutral(kind, shade, isDark) {
  const n = Number(shade);
  if (isDark) {
    if (kind === 'bg') {
      if (n >= 950) return 'background';
      if (n >= 900) return 'card';
      if (n === 800) return 'muted';
      return null;
    }
    if (kind === 'text') {
      if (n <= 300) return 'foreground';
      if (n <= 500) return 'muted-foreground';
      return null;
    }
    if (kind === 'border' || kind === 'divide') {
      if (n >= 700) return 'border';
      return null;
    }
    if (kind === 'ring') return 'ring';
    return null;
  }
  if (kind === 'text') {
    if (n >= 700) return 'foreground';
    if (n >= 400) return 'muted-foreground';
    return null;
  }
  if (kind === 'bg') {
    if (n === 50) return 'muted/50';
    if (n <= 200) return 'muted';
    return null;
  }
  if (kind === 'border' || kind === 'divide') {
    if (n <= 300) return 'border';
    return null;
  }
  if (kind === 'ring') return 'ring';
  return null;
}

function transform(source) {
  const hits = [];
  const out = source.replace(CLASS_RE, (full, ...args) => {
    const groups = args[args.length - 1];
    const { prefix = '', util, fam, shade, op = '' } = groups;
    const isDark = prefix.includes('dark:');
    let replacement;
    if (NEUTRAL.has(fam)) {
      const mapped = mapNeutral(util, shade, isDark);
      if (!mapped) return full;
      replacement = `${prefix}${util}-${mapped}`;
    } else {
      const token = FAMILY_TOKEN[fam];
      let mapped = mapShade(util, shade, token, isDark);
      if (!mapped) return full;
      // Kembalikan nuansa hover: sedikit lebih redup dari dasar.
      if (prefix.includes('hover:') && !isDark && util === 'bg' && !mapped.includes('/')) mapped = `${token}/90`;
      if (prefix.includes('hover:') && !isDark && util === 'text' && !mapped.includes('/')) mapped = `${token}/80`;
      replacement = `${prefix}${util}-${mapped}`;
    }
    if (op && !replacement.endsWith(op)) replacement += op;
    if (replacement !== full) hits.push(`${full} → ${replacement}`);
    return replacement;
  });
  return { out, hits };
}

const argv = process.argv.slice(2);
const write = argv.includes('--write');
const files = argv.filter((a) => !a.startsWith('--'));
const targets = files.length ? files : DEFAULT_FILES;

let total = 0;
for (const file of targets) {
  const src = fs.readFileSync(file, 'utf8');
  const { out, hits } = transform(src);
  const remaining = (out.match(CLASS_RE) || []).length;
  const before = (src.match(CLASS_RE) || []).length;
  total += before - remaining;
  console.log(`${path.basename(file)}: ${before} → ${remaining} kelas palet (${hits.length} diubah)`);
  if (write && hits.length) fs.writeFileSync(file, out);
  if (process.env.DETAIL) console.log(hits.slice(0, 40).join('\n'));
}
console.log(`Total berkurang: ${total}${write ? ' (ditulis)' : ' (dry-run)'}`);
