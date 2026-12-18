#!/usr/bin/env node
/**
 * Audit konsistensi UI halaman.
 *
 * Pemakaian:
 *   node scripts/ui-audit.mjs
 *   node scripts/ui-audit.mjs --out docs/ui-audit-baseline.md
 *   node scripts/ui-audit.mjs --json > docs/ui-audit-baseline.json
 *   node scripts/ui-audit.mjs --strict
 *
 * --strict mengembalikan exit code 1 bila ada halaman non-cetak yang masih
 * memakai alert()/confirm() atau <table> mentah. Jalankan hanya setelah
 * migrasi halaman terkait, bukan pada baseline awal.
 */

import { promises as fs } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PAGES_DIR = path.join(ROOT, 'src', 'pages');

const PRINT_HEAVY = new Set([
  'ArsipUjianPage.tsx',
  'BankSoalGuideMobilePage.tsx',
  'BankSoalGuidePage.tsx',
  'BankSoalPage.tsx',
  'CertificatePage.tsx',
  'HasilUjianPage.tsx',
  'IjazahPage.tsx',
  'LeaderboardTvPage.tsx',
  'MemoFormPage.tsx',
  'MemoYayasanPage.tsx',
  'PanduanUjianKelas7Page.tsx',
  'RaportDiniyahPage.tsx',
  'RaportKepribadianPage.tsx',
  'RaportPage.tsx',
  'StandarPenilaianPage.tsx',
]);

const PUBLIC_SHELL = new Set([
  'ForgotPasswordPage.tsx',
  'LandingPage.tsx',
  'LoginPage.tsx',
  'RegisterPage.tsx',
  'SelectLembagaPage.tsx',
]);

const PALETTE =
  /(?:^|[\s"'`])(?:bg|text|border|ring|fill|stroke|from|via|to|divide|placeholder|decoration|outline|shadow)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/g;

const checks = [
  // Dianggap pelanggaran hanya dialog bawaan browser. `await confirm({...})`
  // dari ConfirmProvider sengaja tidak dihitung.
  { key: 'alert', label: 'alert/confirm', re: /(?<!await)(?:^|[^\w.])(?:window\.)?(?:alert|confirm)\s*\(/g },
  // `prompt({...})` dari usePrompt bukan dialog bawaan; hanya hitung
  // prompt() dengan argumen non-objek (dialog browser asli).
  { key: 'prompt', label: 'prompt()', re: /(?:^|[^\w.])(?:window\.)?prompt\s*\((?!\s*\{)/g },
  { key: 'rawTable', label: '<table> mentah', re: /<table\b/g },
  { key: 'minScreen', label: 'min-h/h-screen', re: /\b(?:min-)?h-screen\b/g },
  { key: 'fontBlack', label: 'font-black', re: /\bfont-black\b/g },
  { key: 'palette', label: 'kelas palet hardcoded', re: PALETTE },
  { key: 'inlineColor', label: 'inline style warna', re: /style=\{\{[^}]*\b(?:color|backgroundColor|borderColor)\s*:/g },
  { key: 'hex', label: 'hex warna', re: /#[0-9a-fA-F]{3,8}\b/g },
  { key: 'pageHeader', label: '<PageHeader>', re: /<PageHeader\b/g },
  { key: 'toast', label: 'toast', re: /\btoast\s*\(/g },
  { key: 'dark', label: 'dark:', re: /\bdark:/g },
];

function parseArgs(argv) {
  const out = { json: false, strict: false, outFile: null, top: 20 };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--json') out.json = true;
    else if (arg === '--strict') out.strict = true;
    else if (arg === '--out') out.outFile = argv[++i] || null;
    else if (arg === '--top') out.top = Number(argv[++i]) || 20;
  }
  return out;
}

async function walk(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else if (/\.(tsx?|jsx?)$/.test(entry.name)) files.push(full);
  }
  return files;
}

function countMatches(text, re) {
  const copy = new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`);
  return (text.match(copy) || []).length;
}

function countBgWhiteWithoutDark(text) {
  return text
    .split(/\r?\n/)
    .filter((line) => /\bbg-white\b/.test(line) && !/\bdark:/.test(line)).length;
}

async function analyse(file) {
  const text = await fs.readFile(file, 'utf8');
  const rel = path.relative(PAGES_DIR, file).split(path.sep).join('/');
  const name = path.basename(file);
  const result = {
    file: rel,
    lines: text.split(/\r?\n/).length,
    exempt: PRINT_HEAVY.has(name) ? 'cetak' : PUBLIC_SHELL.has(name) ? 'publik' : '',
  };
  for (const check of checks) result[check.key] = countMatches(text, check.re);
  result.bgWhiteNoDark = countBgWhiteWithoutDark(text);
  result.weight =
    result.alert * 5 +
    result.prompt * 5 +
    result.rawTable * 2 +
    result.minScreen * 2 +
    result.inlineColor +
    result.fontBlack * 0.2 +
    (result.exempt ? 0 : result.bgWhiteNoDark * 0.2);
  return result;
}

function sum(rows, key) {
  return rows.reduce((total, row) => total + (row[key] || 0), 0);
}

function toMarkdown(rows, top) {
  const now = new Date().toISOString();
  const total = {
    files: rows.length,
    lines: sum(rows, 'lines'),
    alert: sum(rows, 'alert'),
    prompt: sum(rows, 'prompt'),
    rawTable: sum(rows, 'rawTable'),
    minScreen: sum(rows, 'minScreen'),
    fontBlack: sum(rows, 'fontBlack'),
    palette: sum(rows, 'palette'),
    inlineColor: sum(rows, 'inlineColor'),
    hex: sum(rows, 'hex'),
    pageHeader: sum(rows, 'pageHeader'),
    bgWhiteNoDark: sum(rows, 'bgWhiteNoDark'),
  };
  const sorted = [...rows].sort((a, b) => b.weight - a.weight).slice(0, top);
  const lines = [
    '# Audit UI - Baseline',
    '',
    `Dibuat: ${now}`,
    '',
    'Dihasilkan oleh `npm run ui:audit -- --out docs/ui-audit-baseline.md`.',
    'Angka ini adalah baseline Fase 0; target migrasi menurunkan kolom alert/confirm,',
    'table mentah, min-h-screen, dan warna hardcoded di halaman non-cetak.',
    '',
    '## Ringkasan',
    '',
    '| Metrik | Jumlah |',
    '| --- | ---: |',
    `| Halaman diperiksa | ${total.files} |`,
    `| Baris kode halaman | ${total.lines} |`,
    `| alert()/confirm() | ${total.alert} |`,
    `| prompt() | ${total.prompt} |`,
    `| <table> mentah | ${total.rawTable} |`,
    `| min-h-screen/h-screen | ${total.minScreen} |`,
    `| font-black | ${total.fontBlack} |`,
    `| kelas palet hardcoded | ${total.palette} |`,
    `| inline style warna | ${total.inlineColor} |`,
    `| hex warna | ${total.hex} |`,
    `| bg-white tanpa dark: | ${total.bgWhiteNoDark} |`,
    `| <PageHeader> | ${total.pageHeader} |`,
    '',
    `## ${top} halaman prioritas`,
    '',
    '| File | Baris | Alert | Prompt | Table | min-h | Palet | Inline | Hex | Keterangan |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |',
    ...sorted.map(
      (r) =>
        `| ${r.file} | ${r.lines} | ${r.alert} | ${r.prompt} | ${r.rawTable} | ${r.minScreen} | ${r.palette} | ${r.inlineColor} | ${r.hex} | ${r.exempt || '-'} |`,
    ),
    '',
    '## Catatan',
    '',
    '- Halaman bertanda `cetak` dikecualikan dari target warna/tabel karena memuat',
    '  pratinjau dokumen (ijazah, raport, sertifikat, bank soal, memo).',
    '- Halaman `publik` memakai shell sendiri (landing/login) dan tidak dihitung',
    '  sebagai pelanggaran palet.',
    '- `bg-white tanpa dark:` dihitung per baris dan hanya indikator awal;',
    '  audit visual tetap diperlukan.',
    '',
  ];
  return lines.join('\n');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  let files;
  try {
    files = await walk(PAGES_DIR);
  } catch (error) {
    console.error(`Tidak bisa membaca ${PAGES_DIR}: ${error.message}`);
    process.exit(1);
  }

  const rows = await Promise.all(files.map(analyse));
  rows.sort((a, b) => b.weight - a.weight);

  if (args.json) {
    process.stdout.write(
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          totals: {
            files: rows.length,
            lines: sum(rows, 'lines'),
            alert: sum(rows, 'alert'),
            prompt: sum(rows, 'prompt'),
            rawTable: sum(rows, 'rawTable'),
            minScreen: sum(rows, 'minScreen'),
            palette: sum(rows, 'palette'),
            inlineColor: sum(rows, 'inlineColor'),
            hex: sum(rows, 'hex'),
            pageHeader: sum(rows, 'pageHeader'),
          },
          rows,
        },
        null,
        2,
      ),
    );
    return;
  }

  const markdown = toMarkdown(rows, args.top);
  if (args.outFile) {
    const outPath = path.resolve(ROOT, args.outFile);
    await fs.mkdir(path.dirname(outPath), { recursive: true });
    await fs.writeFile(outPath, markdown, 'utf8');
    console.log(`Baseline ditulis ke ${path.relative(ROOT, outPath)}`);
  }

  const header = ['File', 'Baris', 'Alert', 'Table', 'min-h', 'Palet', 'Inline', 'Hex', 'Ket'];
  const table = rows.slice(0, args.top).map((r) => [
    r.file,
    String(r.lines),
    String(r.alert),
    String(r.rawTable),
    String(r.minScreen),
    String(r.palette),
    String(r.inlineColor),
    String(r.hex),
    r.exempt || '-',
  ]);
  const widths = header.map((h, i) => Math.max(h.length, ...table.map((row) => row[i].length)));
  const format = (row) => row.map((cell, i) => cell.padEnd(widths[i])).join('  ');
  console.log(format(header));
  console.log(widths.map((w) => '-'.repeat(w)).join('  '));
  table.forEach((row) => console.log(format(row)));

  console.log('');
  console.log(`Halaman: ${rows.length} | alert/confirm: ${sum(rows, 'alert')} | table mentah: ${sum(rows, 'rawTable')} | min-h-screen: ${sum(rows, 'minScreen')} | palet: ${sum(rows, 'palette')} | inline warna: ${sum(rows, 'inlineColor')} | hex: ${sum(rows, 'hex')}`);

  if (args.strict) {
    const blocking = rows.filter(
      (r) => !r.exempt && (r.alert > 0 || r.prompt > 0 || r.rawTable > 0),
    );
    if (blocking.length > 0) {
      console.error('');
      console.error(`strict: ${blocking.length} halaman non-cetak masih memakai alert/prompt/table mentah.`);
      process.exit(1);
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
