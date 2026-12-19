/**
 * routes/kedisiplinan-rekap.ts
 * Rekap agregat modul Kedisiplinan.
 *
 * - rekap-santri: ringkasan per santri & per indikator dari observasi adab dan
 *   pendampingan. Sengaja TIDAK membuat peringkat moral; urutan nama A-Z.
 * - rekap-guru: ringkasan disiplin per staf dari data nyata yang sudah ada
 *   (presensi, izin PTK, absensi PTK, piket, keaktifan guru tahfizh, tindakan,
 *   keteladanan, supervisi). Sumber tanpa data ditulis null, bukan nol palsu.
 */

import { Env } from '../types';
import { json, error } from '../cors';
import { str, isValidDate, isValidPeriode } from './kedisiplinan-shared';

function dateRangeError(url: URL, corsHeaders: Headers): Response | null {
  const start = str(url.searchParams.get('start_date'));
  const end = str(url.searchParams.get('end_date'));
  if (start && !isValidDate(start)) return error('start_date harus berformat YYYY-MM-DD', 400, corsHeaders);
  if (end && !isValidDate(end)) return error('end_date harus berformat YYYY-MM-DD', 400, corsHeaders);
  return null;
}

// ── Rekap santri ────────────────────────────────────────────────────────────

interface StatusCounts {
  total: number;
  B0: number;
  B1: number;
  B2: number;
  B3: number;
  BT: number;
}

function emptyStatus(): StatusCounts {
  return { total: 0, B0: 0, B1: 0, B2: 0, B3: 0, BT: 0 };
}

interface SantriRekap {
  santriId: string | null;
  santriNama: string;
  kelas: string | null;
  lembaga: string | null;
  observasi: StatusCounts;
  pendampingan: { total: number; belum: number; membaik: number; stabil: number; memburuk: number };
}

function gabungNilai<T>(lama: T | null | undefined, baru: T | null | undefined): T | null {
  if (lama !== null && lama !== undefined) return lama;
  if (baru !== null && baru !== undefined) return baru;
  return null;
}

export async function rekapSantri(
  request: Request,
  env: Env,
  corsHeaders: Headers
): Promise<Response> {
  const url = new URL(request.url);
  const badDate = dateRangeError(url, corsHeaders);
  if (badDate) return badDate;

  const santriId = str(url.searchParams.get('santri_id'));
  const lembaga = str(url.searchParams.get('lembaga'));
  const kelas = str(url.searchParams.get('kelas'));
  const startDate = str(url.searchParams.get('start_date'));
  const endDate = str(url.searchParams.get('end_date'));

  const where: string[] = ['is_deleted = 0'];
  const params: string[] = [];
  if (santriId) { where.push('santri_id = ?'); params.push(santriId); }
  if (lembaga) { where.push('lembaga = ?'); params.push(lembaga); }
  if (kelas) { where.push('kelas = ?'); params.push(kelas); }
  if (startDate) { where.push('tanggal >= ?'); params.push(startDate); }
  if (endDate) { where.push('tanggal <= ?'); params.push(endDate); }
  const whereSql = where.join(' AND ');

  const kunciExpr = "COALESCE(NULLIF(santri_id, ''), 'nama:' || LOWER(santri_nama))";

  const { results: obsRows } = await env.DB.prepare(`
    SELECT ${kunciExpr} AS kunci, MAX(santri_id) AS santri_id, MAX(santri_nama) AS santri_nama,
           MAX(kelas) AS kelas, MAX(lembaga) AS lembaga, COUNT(*) AS total,
           SUM(CASE WHEN status = 'B0' THEN 1 ELSE 0 END) AS b0,
           SUM(CASE WHEN status = 'B1' THEN 1 ELSE 0 END) AS b1,
           SUM(CASE WHEN status = 'B2' THEN 1 ELSE 0 END) AS b2,
           SUM(CASE WHEN status = 'B3' THEN 1 ELSE 0 END) AS b3,
           SUM(CASE WHEN status = 'BT' THEN 1 ELSE 0 END) AS bt
      FROM adab_observasi
     WHERE ${whereSql}
     GROUP BY kunci
     ORDER BY LOWER(MAX(santri_nama)) ASC
  `).bind(...params).all<any>();

  const { results: indikatorRows } = await env.DB.prepare(`
    SELECT o.indikator_kode,
           COUNT(*) AS total,
           COUNT(DISTINCT COALESCE(NULLIF(o.santri_id, ''), LOWER(o.santri_nama))) AS jumlah_santri,
           SUM(CASE WHEN o.status = 'B0' THEN 1 ELSE 0 END) AS b0,
           SUM(CASE WHEN o.status = 'B1' THEN 1 ELSE 0 END) AS b1,
           SUM(CASE WHEN o.status = 'B2' THEN 1 ELSE 0 END) AS b2,
           SUM(CASE WHEN o.status = 'B3' THEN 1 ELSE 0 END) AS b3,
           SUM(CASE WHEN o.status = 'BT' THEN 1 ELSE 0 END) AS bt,
           MAX(o.tanggal) AS terakhir_tanggal,
           i.adab_kode, i.indikator, m.judul AS adab_judul, m.rumpun, m.rumpun_label
      FROM adab_observasi o
      JOIN adab_indikator i ON i.kode = o.indikator_kode
      JOIN adab_master m ON m.kode = i.adab_kode
     WHERE ${whereSql.replace(/\b(is_deleted|santri_id|lembaga|kelas|tanggal)\b/g, 'o.$1')}
     GROUP BY o.indikator_kode
     ORDER BY o.indikator_kode ASC
  `).bind(...params).all<any>();

  const { results: pdpRows } = await env.DB.prepare(`
    SELECT ${kunciExpr} AS kunci, MAX(santri_id) AS santri_id, MAX(santri_nama) AS santri_nama,
           MAX(kelas) AS kelas, MAX(lembaga) AS lembaga, COUNT(*) AS total,
           SUM(CASE WHEN evaluasi_status = 'belum' THEN 1 ELSE 0 END) AS belum,
           SUM(CASE WHEN evaluasi_status = 'membaik' THEN 1 ELSE 0 END) AS membaik,
           SUM(CASE WHEN evaluasi_status = 'stabil' THEN 1 ELSE 0 END) AS stabil,
           SUM(CASE WHEN evaluasi_status = 'memburuk' THEN 1 ELSE 0 END) AS memburuk
      FROM pendampingan_santri
     WHERE ${whereSql}
     GROUP BY kunci
  `).bind(...params).all<any>();

  const mapSantri = new Map<string, SantriRekap>();
  const ambilSantri = (row: any): SantriRekap => {
    const kunci = String(row.kunci);
    let item = mapSantri.get(kunci);
    if (!item) {
      item = {
        santriId: row.santri_id ?? null,
        santriNama: row.santri_nama,
        kelas: row.kelas ?? null,
        lembaga: row.lembaga ?? null,
        observasi: emptyStatus(),
        pendampingan: { total: 0, belum: 0, membaik: 0, stabil: 0, memburuk: 0 },
      };
      mapSantri.set(kunci, item);
    } else {
      item.santriId = gabungNilai(item.santriId, row.santri_id ?? null);
      item.kelas = gabungNilai(item.kelas, row.kelas ?? null);
      item.lembaga = gabungNilai(item.lembaga, row.lembaga ?? null);
    }
    return item;
  };

  for (const row of (obsRows || []) as any[]) {
    const item = ambilSantri(row);
    item.observasi = {
      total: Number(row.total) || 0,
      B0: Number(row.b0) || 0,
      B1: Number(row.b1) || 0,
      B2: Number(row.b2) || 0,
      B3: Number(row.b3) || 0,
      BT: Number(row.bt) || 0,
    };
  }
  for (const row of (pdpRows || []) as any[]) {
    const item = ambilSantri(row);
    item.pendampingan = {
      total: Number(row.total) || 0,
      belum: Number(row.belum) || 0,
      membaik: Number(row.membaik) || 0,
      stabil: Number(row.stabil) || 0,
      memburuk: Number(row.memburuk) || 0,
    };
  }

  const santri = [...mapSantri.values()].sort((a, b) =>
    a.santriNama.localeCompare(b.santriNama, 'id', { sensitivity: 'base' })
  );

  const indikator = ((indikatorRows || []) as any[]).map(r => ({
    indikatorKode: r.indikator_kode,
    adabKode: r.adab_kode,
    adabJudul: r.adab_judul,
    rumpun: r.rumpun,
    rumpunLabel: r.rumpun_label,
    indikator: r.indikator,
    jumlahSantri: Number(r.jumlah_santri) || 0,
    terakhirTanggal: r.terakhir_tanggal ?? null,
    total: Number(r.total) || 0,
    B0: Number(r.b0) || 0,
    B1: Number(r.b1) || 0,
    B2: Number(r.b2) || 0,
    B3: Number(r.b3) || 0,
    BT: Number(r.bt) || 0,
  }));

  const totalObservasi = santri.reduce((n, s) => n + s.observasi.total, 0);
  const totalPendampingan = santri.reduce((n, s) => n + s.pendampingan.total, 0);

  return json({
    ok: true,
    data: {
      filter: {
        santriId: santriId || null,
        lembaga: lembaga || null,
        kelas: kelas || null,
        startDate: startDate || null,
        endDate: endDate || null,
      },
      santri,
      indikator,
      totalObservasi,
      totalPendampingan,
    },
  }, 200, corsHeaders);
}

// ── Rekap guru ──────────────────────────────────────────────────────────────

const TINGKAT_TINDAKAN = ['pengingat', 'teguran_lisan', 'teguran_tertulis', 'pembinaan', 'sk'];

function periodeSekarangWib(): string {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 7);
}

function periodeBounds(periode: string): { mulai: string; selesai: string } {
  const y = Number(periode.slice(0, 4));
  const m = Number(periode.slice(5, 7));
  const hariTerakhir = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { mulai: `${periode}-01`, selesai: `${periode}-${String(hariTerakhir).padStart(2, '0')}` };
}

function overlapHari(mulai: string, selesai: string, batasMulai: string, batasSelesai: string): number {
  if (!isValidDate(mulai) || !isValidDate(selesai)) return 0;
  const a = Math.max(Date.parse(`${mulai}T00:00:00Z`), Date.parse(`${batasMulai}T00:00:00Z`));
  const b = Math.min(Date.parse(`${selesai}T00:00:00Z`), Date.parse(`${batasSelesai}T00:00:00Z`));
  if (b < a) return 0;
  return Math.round((b - a) / 86400000) + 1;
}

function parseJsonObject(text: unknown): Record<string, any> {
  if (typeof text !== 'string' || !text) return {};
  try {
    const v = JSON.parse(text);
    return v && typeof v === 'object' ? (v as Record<string, any>) : {};
  } catch {
    return {};
  }
}

function pick<T>(map: Map<string, T>, keys: string[]): T | null {
  for (const k of keys) {
    if (!k) continue;
    const v = map.get(k);
    if (v !== undefined && v !== null) return v;
  }
  return null;
}

function bulat2(n: number): number {
  return Math.round(n * 100) / 100;
}

export async function rekapGuru(
  request: Request,
  env: Env,
  corsHeaders: Headers
): Promise<Response> {
  const url = new URL(request.url);
  const periode = str(url.searchParams.get('periode')) || periodeSekarangWib();
  if (!isValidPeriode(periode)) {
    return error('periode harus berformat YYYY-MM', 400, corsHeaders);
  }
  const lembagaFilter = str(url.searchParams.get('lembaga'));
  const { mulai, selesai } = periodeBounds(periode);

  // 1. Roster staf aktif.
  let rosterSql = `SELECT id, name, email, role, position, institution, auth_uid, status
                     FROM authorized_staff
                    WHERE (status IS NULL OR LOWER(status) != 'nonaktif')`;
  const rosterParams: string[] = [];
  if (lembagaFilter) {
    rosterSql += ' AND LOWER(institution) = LOWER(?)';
    rosterParams.push(lembagaFilter);
  }
  rosterSql += ' ORDER BY LOWER(name) ASC';
  const { results: rosterRows } = await env.DB.prepare(rosterSql).bind(...rosterParams).all<any>();
  const roster = (rosterRows || []) as any[];

  // 2. Presensi (staff_attendance).
  const { results: presensiRows } = await env.DB.prepare(
    'SELECT uid, date, check_in FROM staff_attendance WHERE date LIKE ?'
  ).bind(`${periode}-%`).all<any>();
  const petaPresensi = new Map<string, { hari: Set<string>; hadir: Set<string>; terakhir: string | null }>();
  for (const r of (presensiRows || []) as any[]) {
    const uid = str(r.uid);
    const date = str(r.date);
    if (!uid || !date) continue;
    let e = petaPresensi.get(uid);
    if (!e) { e = { hari: new Set(), hadir: new Set(), terakhir: null }; petaPresensi.set(uid, e); }
    e.hari.add(date);
    if (str(r.check_in)) {
      e.hadir.add(date);
      if (!e.terakhir || date > e.terakhir) e.terakhir = date;
    }
  }

  // 3. Izin PTK (baris beririsan dengan periode, dihitung per hari irisan).
  const { results: izinRows } = await env.DB.prepare(`
    SELECT uid, jenis, tanggal_mulai, tanggal_selesai
      FROM izin_ptk
     WHERE tanggal_mulai <= ? AND tanggal_selesai >= ?
  `).bind(selesai, mulai).all<any>();
  const petaIzin = new Map<string, { jumlah: number; hari: number; perJenis: Record<string, number> }>();
  for (const r of (izinRows || []) as any[]) {
    const uid = str(r.uid);
    if (!uid) continue;
    const hari = overlapHari(str(r.tanggal_mulai), str(r.tanggal_selesai), mulai, selesai);
    if (hari <= 0) continue;
    const jenis = str(r.jenis).toLowerCase() || 'lainnya';
    let e = petaIzin.get(uid);
    if (!e) { e = { jumlah: 0, hari: 0, perJenis: { sakit: 0, izin: 0, cuti: 0, dinas: 0 } }; petaIzin.set(uid, e); }
    e.jumlah += 1;
    e.hari += hari;
    e.perJenis[jenis] = (e.perJenis[jenis] || 0) + hari;
  }

  // 4. Absensi PTK per kegiatan.
  const { results: ptkRows } = await env.DB.prepare(
    'SELECT uid, tanggal, status FROM ptk_absensi WHERE tanggal LIKE ?'
  ).bind(`${periode}-%`).all<any>();
  const petaPtk = new Map<string, { total: number; perStatus: Record<string, number> }>();
  for (const r of (ptkRows || []) as any[]) {
    const uid = str(r.uid);
    if (!uid) continue;
    const status = str(r.status) || 'Tanpa Status';
    let e = petaPtk.get(uid);
    if (!e) { e = { total: 0, perStatus: {} }; petaPtk.set(uid, e); }
    e.total += 1;
    e.perStatus[status] = (e.perStatus[status] || 0) + 1;
  }

  // 5. Piket guru (piket_attendance; piket_id = `${uid}_${jadwalId}` atau peta warisan akhir pekan).
  const { results: piketRows } = await env.DB.prepare(`
    SELECT date, piket_id, waktu_check_in, raw_json
      FROM piket_attendance
     WHERE date LIKE ? OR date LIKE ? OR (date = 'weekend' AND piket_id LIKE ?)
  `).bind(`${periode}-%`, `weekend/${periode}-%`, `${periode}-%`).all<any>();
  const petaPiket = new Map<string, Set<string>>();
  const catatPiket = (uid: string, tanggal: string) => {
    if (!uid || !tanggal || tanggal.slice(0, 7) !== periode) return;
    let set = petaPiket.get(uid);
    if (!set) { set = new Set(); petaPiket.set(uid, set); }
    set.add(tanggal);
  };
  for (const r of (piketRows || []) as any[]) {
    const dateVal = str(r.date);
    if (dateVal === 'weekend') {
      const tanggal = str(r.piket_id);
      if (tanggal.slice(0, 7) !== periode) continue;
      const raw = parseJsonObject(r.raw_json);
      for (const [k, v] of Object.entries(raw)) {
        if (!k.includes('_') || v === null || v === undefined || v === false) continue;
        const rec = v && typeof v === 'object' ? (v as Record<string, any>) : {};
        const uid = str(rec.uid) || k.split('_')[0];
        catatPiket(uid, tanggal);
      }
      continue;
    }
    const tanggal = dateVal.startsWith('weekend/') ? dateVal.slice('weekend/'.length) : dateVal;
    if (tanggal.slice(0, 7) !== periode) continue;
    const piketId = str(r.piket_id);
    const raw = parseJsonObject(r.raw_json);
    const uid = piketId.includes('_') ? piketId.split('_')[0] : str(raw.uid);
    const adaCheckin = Boolean(str(r.waktu_check_in) || str(raw.waktuCheckIn ?? raw.in));
    if (adaCheckin) catatPiket(uid, tanggal);
  }

  // 6. Keaktifan guru tahfizh (per staff_id = authorized_staff.id).
  const { results: tahfizhRows } = await env.DB.prepare(`
    SELECT staff_id,
           COUNT(*) AS total_hari,
           COALESCE(SUM(CASE WHEN hari_wajib = 1 THEN 1 ELSE 0 END), 0) AS hari_wajib,
           COALESCE(SUM(CASE WHEN hari_wajib = 1 AND terpenuhi = 1 THEN 1 ELSE 0 END), 0) AS hari_terpenuhi,
           COALESCE(SUM(CASE WHEN hari_wajib = 1 AND terpenuhi = 0 THEN 1 ELSE 0 END), 0) AS hari_bolong,
           COALESCE(SUM(entri), 0) AS total_entri
      FROM guru_tahfizh_harian
     WHERE tanggal LIKE ?
     GROUP BY staff_id
  `).bind(`${periode}-%`).all<any>();
  const petaTahfizh = new Map<string, Record<string, number>>();
  for (const r of (tahfizhRows || []) as any[]) {
    petaTahfizh.set(str(r.staff_id), {
      hariTercatat: Number(r.total_hari) || 0,
      hariWajib: Number(r.hari_wajib) || 0,
      hariTerpenuhi: Number(r.hari_terpenuhi) || 0,
      hariBolong: Number(r.hari_bolong) || 0,
      totalEntri: Number(r.total_entri) || 0,
    });
  }

  // 7. Tindakan pembinaan guru (guru_tindakan).
  const { results: tindakanRows } = await env.DB.prepare(`
    SELECT id, staff_id, periode_bulan, tingkat, status, dibuat_pada
      FROM guru_tindakan
     WHERE periode_bulan = ?
     ORDER BY dibuat_pada ASC
  `).bind(periode).all<any>();
  const petaTindakan = new Map<string, {
    total: number;
    perTingkat: Record<string, number>;
    terakhir: { id: string; tingkat: string; status: string; periodeBulan: string; dibuatPada: string | null } | null;
  }>();
  for (const r of (tindakanRows || []) as any[]) {
    const staffId = str(r.staff_id);
    if (!staffId) continue;
    let e = petaTindakan.get(staffId);
    if (!e) {
      const perTingkat: Record<string, number> = {};
      for (const t of TINGKAT_TINDAKAN) perTingkat[t] = 0;
      e = { total: 0, perTingkat, terakhir: null };
      petaTindakan.set(staffId, e);
    }
    const tingkat = str(r.tingkat);
    e.total += 1;
    e.perTingkat[tingkat] = (e.perTingkat[tingkat] || 0) + 1;
    e.terakhir = {
      id: r.id,
      tingkat,
      status: r.status,
      periodeBulan: r.periode_bulan,
      dibuatPada: r.dibuat_pada ?? null,
    };
  }

  // 8. Keteladanan guru (uid bisa auth uid atau staff id).
  const { results: keteladananRows } = await env.DB.prepare(
    'SELECT id, uid, indikator_key, nilai FROM guru_keteladanan WHERE is_deleted = 0 AND periode = ?'
  ).bind(periode).all<any>();
  const petaKeteladanan = new Map<string, any[]>();
  for (const r of (keteladananRows || []) as any[]) {
    const uid = str(r.uid);
    if (!uid) continue;
    const list = petaKeteladanan.get(uid) || [];
    list.push(r);
    petaKeteladanan.set(uid, list);
  }

  // 9. Supervisi (dicocokkan lewat nama guru).
  const { results: supUmumRows } = await env.DB.prepare(`
    SELECT teacher_name, percentage FROM general_supervisions
     WHERE supervision_date LIKE ? OR period = ?
  `).bind(`${periode}-%`, periode).all<any>();
  const { results: supTahfidzRows } = await env.DB.prepare(`
    SELECT teacher_name, percentage FROM tahfidz_supervisions
     WHERE supervision_date LIKE ? OR period = ?
  `).bind(`${periode}-%`, periode).all<any>();
  const agregatSupervisi = (rows: any[]) => {
    const map = new Map<string, { jumlah: number; persen: number[] }>();
    for (const r of rows || []) {
      const nama = str(r.teacher_name).toLowerCase();
      if (!nama) continue;
      let e = map.get(nama);
      if (!e) { e = { jumlah: 0, persen: [] }; map.set(nama, e); }
      e.jumlah += 1;
      const p = r.percentage === null || r.percentage === undefined ? NaN : Number(r.percentage);
      if (Number.isFinite(p)) e.persen.push(p);
    }
    return map;
  };
  const petaSupUmum = agregatSupervisi(supUmumRows || ([] as any[]));
  const petaSupTahfidz = agregatSupervisi(supTahfidzRows || ([] as any[]));
  const ambilSupervisi = (map: Map<string, { jumlah: number; persen: number[] }>, nama: string) => {
    const e = map.get(nama.toLowerCase().trim());
    if (!e) return null;
    const rata = e.persen.length
      ? bulat2(e.persen.reduce((a, b) => a + b, 0) / e.persen.length)
      : null;
    return { jumlah: e.jumlah, rataPersentase: rata };
  };

  const guru = roster.map((s: any) => {
    const authUid = str(s.auth_uid);
    const staffId = str(s.id);
    const keys = [authUid, staffId].filter(Boolean);

    const presensi = pick(petaPresensi, keys);
    const izin = pick(petaIzin, keys);
    const ptk = pick(petaPtk, keys);
    const piket = pick(petaPiket, keys);

    let keteladanan: Record<string, unknown> | null = null;
    if (keys.length) {
      const terlihat = new Map<string, any>();
      for (const k of keys) {
        for (const r of petaKeteladanan.get(k) || []) terlihat.set(String(r.id), r);
      }
      if (terlihat.size > 0) {
        const perNilai: Record<string, number> = { terlaksana: 0, sebagian: 0, belum: 0 };
        const perIndikator: Record<string, Record<string, number>> = {};
        for (const r of terlihat.values()) {
          const nilai = str(r.nilai);
          perNilai[nilai] = (perNilai[nilai] || 0) + 1;
          const key = str(r.indikator_key);
          if (!perIndikator[key]) perIndikator[key] = { terlaksana: 0, sebagian: 0, belum: 0 };
          perIndikator[key][nilai] = (perIndikator[key][nilai] || 0) + 1;
        }
        keteladanan = { total: terlihat.size, perNilai, perIndikator };
      }
    }

    return {
      staffId,
      uid: authUid || null,
      nama: s.name,
      jabatan: s.position || s.role || null,
      lembaga: s.institution || null,
      presensi: presensi ? {
        hariTercatat: presensi.hari.size,
        hariCheckIn: presensi.hadir.size,
        checkInTerakhir: presensi.terakhir,
      } : null,
      izin: izin ? { jumlah: izin.jumlah, hari: izin.hari, perJenis: izin.perJenis } : null,
      piket: piket ? { hari: piket.size } : null,
      ptkAbsensi: ptk ? { total: ptk.total, perStatus: ptk.perStatus } : null,
      tahfizh: staffId ? (petaTahfizh.get(staffId) ?? null) : null,
      tindakan: staffId ? (petaTindakan.get(staffId) ?? null) : null,
      keteladanan,
      supervisi: {
        umum: ambilSupervisi(petaSupUmum, str(s.name)),
        tahfidz: ambilSupervisi(petaSupTahfidz, str(s.name)),
      },
    };
  });

  return json({
    ok: true,
    data: {
      periode,
      rentang: { mulai, selesai },
      lembaga: lembagaFilter || null,
      guru,
      catatanSumber: 'Presensi, izin, dan absensi PTK dicocokkan lewat UID login staf; piket dari kunci uid_jadwal; '
        + 'keaktifan tahfizh dan tindakan lewat ID staf; supervisi dicocokkan lewat nama guru. '
        + 'Sumber tanpa data ditampilkan null.',
    },
  }, 200, corsHeaders);
}
