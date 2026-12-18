/**
 * Uji aturan "kehadiran dibuktikan tes" di Worker:
 *   1. updateSpmb (PATCH /api/spmb/:id) — menyimpan nilai => konfirmasi_hadir 'YA',
 *      centang 'TIDAK' lama ikut tersohorkan; `konfirmasi_at` tidak direkayasa.
 *   2. updateSpmb (tanpa status/nilai) — konfirmasi tidak boleh berubah.
 *   3. updateSpmbMilestone (action 'tes') — juga menandai 'YA'.
 *   4. updateKonfirmasiHadir — menolak 'TIDAK'/'BELUM' untuk peserta yang sudah
 *      diuji, tapi tetap bebas untuk yang belum.
 *
 * Jalankan:
 *   npx esbuild _hadirtest/kehadiran.test.ts --bundle --format=esm --platform=node \
 *     --outfile=C:/Users/Asus/AppData/Local/Temp/kehadiran.mjs --log-level=error
 *   node C:/Users/Asus/AppData/Local/Temp/kehadiran.mjs
 */
import { updateSpmb, updateSpmbMilestone } from '../cloudflare-worker/src/routes/spmb';
import { updateKonfirmasiHadir } from '../cloudflare-worker/src/routes/spmb-jadwal';

type Rec = Record<string, any>;

/** D1 tiruan: menyimpan baris spmb_students lalu menerapkan UPDATE yang dikenal. */
class FakeD1 {
  rows: Rec[];
  lastSql = '';
  constructor(rows: Rec[]) { this.rows = rows; }

  prepare(sql: string) { return new FakeStmt(this, sql); }
  find(id: string) { return this.rows.find(r => r.id === id); }
}

class FakeStmt {
  args: any[] = [];
  constructor(private db: FakeD1, private sqlRaw: string) {}
  bind(...a: any[]) { this.args = a; return this; }

  private get sql() { return this.sqlRaw.replace(/\s+/g, ' ').trim(); }
  private get row() { return this.db.find(this.args[this.args.length - 1]); }

  async first<T>() {
    const sql = this.sql;
    if (/SELECT status FROM spmb_students WHERE id = \?/.test(sql)) {
      return (this.row ? { status: this.row.status } : null) as T;
    }
    if (/SELECT \* FROM spmb_students WHERE id = \?/.test(sql)) return (this.row ?? null) as T;
    throw new Error('SQL first() tak dikenal:\n' + sql);
  }

  async run() {
    const sql = this.sql;
    const row = this.row;
    if (!row) throw new Error('UPDATE tanpa baris: ' + sql);

    if (/^UPDATE spmb_students SET kelulusan = \?, status = \?/.test(sql)) {
      const [kelulusan, status, , , , nilai, , , , , , , konfirmasiHadir, now] = this.args;
      Object.assign(row, {
        kelulusan, status, nilai_akhir: nilai,
        konfirmasi_hadir: konfirmasiHadir, updated_at: now,
      });
      return { success: true };
    }
    if (/konfirmasi_hadir = CASE WHEN \? = 'SUDAH DIUJI'/.test(sql)) {
      const [status, kelulusan, catatan, statusForCase, now] = this.args;
      Object.assign(row, {
        status,
        kelulusan: kelulusan ?? row.kelulusan,
        catatan_penguji: catatan ?? row.catatan_penguji,
        konfirmasi_hadir: statusForCase === 'SUDAH DIUJI' ? 'YA' : row.konfirmasi_hadir,
        updated_at: now,
      });
      return { success: true };
    }
    if (/^UPDATE spmb_students SET konfirmasi_hadir = \?, konfirmasi_at = \?/.test(sql)) {
      const [hadir, at, now] = this.args;
      Object.assign(row, { konfirmasi_hadir: hadir, konfirmasi_at: at, updated_at: now });
      return { success: true };
    }
    throw new Error('SQL run() tak dikenal:\n' + sql);
  }

  async all() { return { results: [] }; }
  async batch() { return []; }
}

const envOf = (rows: Rec[]) => ({ DB: new FakeD1(rows) }) as any;
const req = (body: unknown) => new Request('http://worker/api/spmb/x', {
  method: 'PATCH', body: JSON.stringify(body),
}) as unknown as Request;

let gagal = 0;
function ok(nama: string, kondisi: boolean, detail?: unknown) {
  if (kondisi) { console.log('pass  ' + nama); return; }
  gagal++;
  console.log('FAIL  ' + nama + (detail === undefined ? '' : ' -> ' + JSON.stringify(detail)));
}
const bodyOf = async (res: Response) => res.json().catch(() => null);

async function main() {
  // ── 1. Simpan penilaian => kehadiran otomatis YA, konfirmasi_at tak disentuh ──
  {
    const rows: Rec[] = [{
      id: 's1', no_tes: 'SMPITA-2027-1023', lembaga: 'SMPITA', status: 'BELUM DIUJI',
      kelulusan: null, penguji: null, math_correct: 0, hafalan_benar: 0, nilai_akhir: 0,
      catatan_penguji: null, riwayat_penyakit: null, pekerjaan_orangtua: null,
      data_json: '{}', penilaian_anak_json: '{}', penilaian_ortu_json: '{}',
      konfirmasi_hadir: 'TIDAK', konfirmasi_at: '2026-10-02T00:19:16.882Z',
      wa_sent_at: null, created_at: null, updated_at: null,
    }];
    const res = await updateSpmb(req({ nilaiAkhir: 98, penguji: 'Meditoma, S.Pd.' }), envOf(rows), {} as any, null, 's1');
    ok('simpan nilai -> 200', res.status === 200, await bodyOf(res));
    ok('status jadi SUDAH DIUJI', rows[0].status === 'SUDAH DIUJI', rows[0].status);
    ok('konfirmasi_hadir tersohorkan jadi YA', rows[0].konfirmasi_hadir === 'YA', rows[0].konfirmasi_hadir);
    ok('konfirmasi_at TIDAK direkayasa', rows[0].konfirmasi_at === '2026-10-02T00:19:16.882Z', rows[0].konfirmasi_at);
  }

  // ── 2. Update profil tanpa nilai => konfirmasi tetap seperti aslinya ──
  {
    const rows: Rec[] = [{
      id: 's2', lembaga: 'SMPITA', status: 'BELUM DIUJI', kelulusan: null, penguji: null,
      math_correct: 0, hafalan_benar: 0, nilai_akhir: 0, catatan_penguji: null,
      riwayat_penyakit: null, pekerjaan_orangtua: null,
      data_json: '{"namaSiswa":"A"}', penilaian_anak_json: '{}', penilaian_ortu_json: '{}',
      konfirmasi_hadir: 'TIDAK', konfirmasi_at: 'x', wa_sent_at: null, created_at: null, updated_at: null,
    }];
    await updateSpmb(req({ data: { namaOrangTua: 'Bapak A' } }), envOf(rows), {} as any, null, 's2');
    ok('edit profil biasa tidak mengubah kehadiran', rows[0].konfirmasi_hadir === 'TIDAK', rows[0].konfirmasi_hadir);
  }

  // ── 3. Milestone 'tes' => YA ──
  {
    const rows: Rec[] = [{
      id: 's3', lembaga: 'SMPITA', status: 'BELUM DIUJI', kelulusan: null, catatan_penguji: null,
      konfirmasi_hadir: 'TIDAK', updated_at: null,
    }];
    const res = await updateSpmbMilestone(req({ action: 'tes', catatan: 'selesai' }), envOf(rows), {} as any, null, 's3');
    ok('milestone tes -> 200', res.status === 200, await bodyOf(res));
    ok('milestone tes menandai YA', rows[0].konfirmasi_hadir === 'YA', rows[0].konfirmasi_hadir);
  }

  // ── 4. Tombol konfirmasi tidak boleh menimpa peserta yang sudah diuji ──
  {
    const sudah: Rec[] = [{ id: 's4', status: 'SUDAH DIUJI', konfirmasi_hadir: 'YA', konfirmasi_at: 'a', updated_at: null }];
    const res = await updateKonfirmasiHadir(req({ konfirmasi_hadir: 'TIDAK' }), envOf(sudah), {} as any, null, 's4');
    const j = await bodyOf(res);
    ok('TIDAK ditolak untuk yang sudah diuji', res.status === 400 && j?.ok === false, j);
    ok('pesan penolakan memakai bahasa Indonesia', /sudah diuji/i.test(String(j?.error)), j?.error);
    ok('data tidak berubah', sudah[0].konfirmasi_hadir === 'YA', sudah[0].konfirmasi_hadir);

    const res2 = await updateKonfirmasiHadir(req({ konfirmasi_hadir: 'BELUM' }), envOf(sudah), {} as any, null, 's4');
    ok('BELUM juga ditolak untuk yang sudah diuji', res2.status === 400, (await bodyOf(res2)));

    const res3 = await updateKonfirmasiHadir(req({ konfirmasi_hadir: 'YA' }), envOf(sudah), {} as any, null, 's4');
    ok('YA tetap boleh', res3.status === 200, await bodyOf(res3));
  }

  // ── 5. Yang belum diuji tetap bebas ditandai tidak hadir ──
  {
    const belum: Rec[] = [{ id: 's5', status: 'BELUM DIUJI', konfirmasi_hadir: 'YA', konfirmasi_at: 'a', updated_at: null }];
    const res = await updateKonfirmasiHadir(req({ konfirmasi_hadir: 'TIDAK' }), envOf(belum), {} as any, null, 's5');
    ok('TIDAK masih boleh untuk BELUM DIUJI', res.status === 200, await bodyOf(res));
    ok('tersimpan sebagai TIDAK', belum[0].konfirmasi_hadir === 'TIDAK', belum[0].konfirmasi_hadir);

    const resBelum = await updateKonfirmasiHadir(req({ konfirmasi_hadir: 'BELUM' }), envOf(belum), {} as any, null, 's5');
    ok('BELUM menyimpan null', resBelum.status === 200 && belum[0].konfirmasi_hadir === null, belum[0]);
  }

  console.log(gagal === 0 ? '\nSEMUA TEST LULUS' : `\n${gagal} TEST GAGAL`);
  if (gagal) process.exit(1);
}

main().catch(err => { console.error(err); process.exit(1); });
