import { readFileSync, writeFileSync } from 'node:fs';
import { calculateKelulusan, bersihkanCatatanAlamat } from '../src/services/spmbService';

const SRC = 'C:/Users/Asus/sipaksa icentre/nilai-recount-src-2026-10-13.json';
const OUT = 'C:/Users/Asus/sipaksa icentre/nilai-recount-2026-10-13.sql';

const rows: any[] = (JSON.parse(readFileSync(SRC, 'utf8')) as any[])[0].results;

type Baris = {
  id: string; no_tes: string; nama: string; lembaga: string;
  math: number; hafalan: number; target: number;
  lama: number; baru: number; statusLama: string; statusBaru: string;
  punyaWa: boolean; cocokRumusLama: boolean; statusManual: boolean;
};

const terdampak: Baris[] = [];
const lewat: { sebab: string; no_tes: string; nilai: unknown; hitung: number }[] = [];

for (const r of rows) {
  const anak = JSON.parse(r.penilaian_anak_json || '{}');
  const ortu = JSON.parse(r.penilaian_ortu_json || '{}');
  const math = Number(r.math_correct) || 0;
  const hafalan = Number(r.hafalan_benar) || 0;
  const target = Number(r.min_target) || 15;
  const tersimpan = Number(r.nilai_akhir);

  const lama = calculateKelulusan(anak, ortu, math, hafalan, r.lembaga, 15);
  const baru = calculateKelulusan(anak, ortu, math, hafalan, r.lembaga, target);

  // Worker membulatkan nilai_akhir (Math.round) saat menyimpan, jadi pembandingnya pun dibulatkan.
  const lamaBulat = Math.round(lama.finalScore);
  const baruBulat = Math.round(baru.finalScore);

  if (baruBulat === lamaBulat && baru.status === lama.status) continue;   // tidak berubah oleh skala baru

  const cocok = tersimpan === lamaBulat;
  if (!cocok) {
    lewat.push({ sebab: 'nilai tersimpan bukan hasil rumus skala 15 (manual/basi)', no_tes: r.no_tes, nilai: r.nilai_akhir, hitung: lamaBulat });
    continue;
  }
  const statusManual = String(r.kelulusan || '') !== lama.status;
  terdampak.push({
    id: r.id, no_tes: r.no_tes, nama: r.nama || '', lembaga: r.lembaga, math, hafalan, target,
    lama: lamaBulat, baru: baruBulat,
    statusLama: String(r.kelulusan || 'BELUM DIUJI'), statusBaru: statusManual ? String(r.kelulusan) : baru.status,
    punyaWa: Boolean(r.wa_sent_kelulusan_at),
    cocokRumusLama: cocok, statusManual,
  });
}

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
const stmts: string[] = [
  '-- nilai-recount-2026-10-13.sql',
  '-- Hitung ulang nilai_akhir memakai target baris hafalan lembaga (SMP/SMA 10, MTA 15)',
  '-- sesudah rumus /15. Tiap UPDATE berjaga AND nilai_akhir = <lama> supaya tidak bisa terpasang dua kali',
  '-- dan tidak menimpa nilai yang diubah di luar rumus. Kelulusan hanya ikut bila sebelumnya hasil Auto.',
  '-- Nilai dibulatkan (Math.round) sama seperti Worker saat menyimpan. Status Auto dari nilaibelum dibulatkan.',
  '-- Sumber & daftar: nilai-recount-src-2026-10-13.json (nilai lama tertulis di komentar tiap UPDATE)',
];
for (const b of terdampak) {
  const setNilai = `nilai_akhir = ${b.baru}`;
  const setStatus = b.statusManual ? '' : `, kelulusan = ${q(b.statusBaru)}`;
  stmts.push(`UPDATE spmb_students SET ${setNilai}${setStatus}, updated_at = datetime('now') WHERE id = ${q(b.id)} AND nilai_akhir = ${b.lama}; -- ${b.no_tes} ${b.nama} | hafalan ${b.hafalan}/${b.target} | ${b.lama} -> ${b.baru} | ${b.statusLama} -> ${b.statusBaru}${b.statusManual ? ' (status manual dipertahankan)' : ''}${b.punyaWa ? ' | sudah kirim WA hasil' : ''}`);
}
writeFileSync(OUT, stmts.join('\n') + '\n');

const naik = terdampak.filter(b => b.baru > b.lama).length;
const sama = terdampak.filter(b => b.baru === b.lama).length;
const statusGanti = terdampak.filter(b => !b.statusManual && b.statusBaru !== b.statusLama);
console.log(`baris dianalisis      : ${rows.length}`);
console.log(`berubah oleh skala baru: ${terdampak.length} (naik ${naik}, turun ${terdampak.length - naik - sama}, tetap ${sama})`);
console.log(`status kelulusan ganti : ${statusGanti.length}`);
for (const b of terdampak) {
  console.log(`  ${b.no_tes} ${b.lembaga} H${b.hafalan}/${b.target} M${b.math} ${b.lama} -> ${b.baru}  ${b.statusLama} -> ${b.statusBaru}${b.statusManual ? ' [manual]' : ''}${b.punyaWa ? ' [WA terkirim]' : ''}  ${b.nama}`);
}
if (lewat.length) {
  console.log(`DILEWATI (${lewat.length}) — tidak dihitung ulang:`);
  lewat.forEach(l => console.log(`  ${l.no_tes}: ${l.sebab} (tersimpan ${l.nilai}, rumus ${l.hitung})`));
}
console.log(`\nSQL: ${OUT} (${terdampak.length} UPDATE)`);
