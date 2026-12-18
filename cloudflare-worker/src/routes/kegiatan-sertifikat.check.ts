/**
 * Cek: penerbitan sertifikat kegiatan massal (saveSertifikat).
 * D1 asli menolak >100 parameter terikat per statement, jadi env.DB tiruan di
 * bawah menegakkan batas yang sama agar regresi tidak lolos.
 * Jalankan lewat esbuild bundling (lihat package.json script check:kegiatan-sertifikat).
 */
import { saveSertifikat, deleteSertifikatMassal, bacaSertifikatTtd, simpanSertifikatTtd } from './kegiatan-panitia.ts';

let failures = 0;
const cek = (label: string, kondisi: boolean) => {
  if (kondisi) {
    console.log(`ok    ${label}`);
  } else {
    failures += 1;
    console.error(`FAIL  ${label}`);
  }
};

type Row = Record<string, any>;

interface Data {
  peserta: Row[];
  sertifikat: Row[];
  ttd?: Row[];
}

function buatEnv(data: Data) {
  const eksekusi = (sql: string, params: any[]) => {
    if (params.length > 100) {
      throw new Error('D1_ERROR: too many SQL variables (maks 100 parameter per statement)');
    }

    if (sql.includes('FROM kegiatan_panitia_peserta p') && sql.includes('EXISTS')) {
      const [eventId, jenis, eventIdPeserta, ...ids] = params;
      return {
        results: data.peserta
          .filter(row => row.kegiatan_id === eventIdPeserta && ids.includes(row.id))
          .map(row => ({
            id: row.id,
            nama: row.nama,
            sudah: data.sertifikat.some(s =>
              s.kegiatan_id === eventId && s.kegiatan_id === eventIdPeserta
              && s.jenis === jenis && s.peserta_id === row.id) ? 1 : 0,
          })),
      };
    }

    if (sql.includes('SELECT id, nama FROM kegiatan_panitia_peserta WHERE kegiatan_id = ? AND id IN')) {
      const [eventId, ...ids] = params;
      return {
        results: data.peserta
          .filter(row => row.kegiatan_id === eventId && ids.includes(row.id))
          .map(row => ({ id: row.id, nama: row.nama })),
      };
    }

    if (sql.includes('SELECT peserta_id FROM kegiatan_panitia_sertifikat WHERE kegiatan_id = ? AND jenis = ? AND peserta_id IN')) {
      const [eventId, jenis, ...ids] = params;
      return {
        results: data.sertifikat
          .filter(row => row.kegiatan_id === eventId && row.jenis === jenis && ids.includes(row.peserta_id))
          .map(row => ({ peserta_id: row.peserta_id })),
      };
    }

    if (sql.includes('SELECT nomor FROM kegiatan_panitia_sertifikat WHERE kegiatan_id = ? AND nomor LIKE ?')) {
      const [eventId, pola] = params;
      const prefix = String(pola).replace(/%$/, '');
      return {
        results: data.sertifikat
          .filter(row => row.kegiatan_id === eventId && String(row.nomor).startsWith(prefix))
          .map(row => ({ nomor: row.nomor })),
      };
    }

    if (sql.startsWith('INSERT INTO kegiatan_panitia_sertifikat (')) {
      const jumlahPlaceholder = (sql.match(/\?/g) || []).length;
      const lebarBaris = 10;
      if (params.length !== jumlahPlaceholder || params.length % lebarBaris !== 0) {
        throw new Error('D1_ERROR: jumlah parameter INSERT tidak cocok');
      }
      for (let i = 0; i < params.length; i += lebarBaris) {
        const [id, kegiatan_id, peserta_id, nama, jenis, nomor, tanggal_terbit, status, created_at, updated_at] =
          params.slice(i, i + lebarBaris);
        const bentrok = data.sertifikat.some(row => row.kegiatan_id === kegiatan_id && nomor !== '' && row.nomor === nomor);
        if (bentrok) throw new Error(`D1_ERROR: UNIQUE constraint failed: kegiatan_panitia_sertifikat.kegiatan_id, nomor (${nomor})`);
        data.sertifikat.push({
          id, kegiatan_id, peserta_id, nama, jenis, nomor, tanggal_terbit, status, created_at, updated_at,
        });
      }
      return { results: [] };
    }

    if (sql.startsWith('DELETE FROM kegiatan_panitia_sertifikat WHERE kegiatan_id = ? AND id IN')) {
      const [eventId, ...ids] = params;
      const sebelum = data.sertifikat.length;
      data.sertifikat = data.sertifikat.filter(
        row => !(row.kegiatan_id === eventId && ids.includes(row.id)),
      );
      return { results: [], meta: { changes: sebelum - data.sertifikat.length } };
    }

    if (sql.startsWith('SELECT ttd_1, ttd_2, stempel, updated_at FROM kegiatan_panitia_sertifikat_ttd WHERE kegiatan_id = ?')) {
      const [eventId] = params;
      return { results: (data.ttd ?? []).filter(row => row.kegiatan_id === eventId) };
    }

    if (sql.startsWith('DELETE FROM kegiatan_panitia_sertifikat_ttd WHERE kegiatan_id = ?')) {
      const [eventId] = params;
      const sebelum = (data.ttd ?? []).length;
      data.ttd = (data.ttd ?? []).filter(row => row.kegiatan_id !== eventId);
      return { results: [], meta: { changes: sebelum - (data.ttd ?? []).length } };
    }

    if (sql.startsWith('INSERT INTO kegiatan_panitia_sertifikat_ttd')) {
      if (params.length !== 7) throw new Error('D1_ERROR: jumlah parameter INSERT ttd tidak cocok');
      const [kegiatan_id, ttd_1, ttd_2, stempel, diunggah_oleh, diunggah_oleh_nama, updated_at] = params;
      data.ttd ??= [];
      const ada = data.ttd.find(row => row.kegiatan_id === kegiatan_id);
      const baris = { kegiatan_id, ttd_1, ttd_2, stempel, diunggah_oleh, diunggah_oleh_nama, updated_at };
      if (ada) Object.assign(ada, baris);
      else data.ttd.push(baris);
      return { results: [] };
    }

    throw new Error(`Kueri tak dikenal di cek: ${sql}`);
  };

  const DB = {
    prepare(sqlMentah: string) {
      const sql = sqlMentah.replace(/\s+/g, ' ').trim();
      let params: any[] = [];
      const api: any = {
        bind(...p: any[]) {
          params = p;
          return api;
        },
        async all() { return eksekusi(sql, params); },
        async first() {
          const hasil = eksekusi(sql, params).results;
          return hasil[0] ?? null;
        },
        async run() { return { success: true, ...eksekusi(sql, params) }; },
        async _jalankan() { return { success: true, ...eksekusi(sql, params) }; },
      };
      return api;
    },
    async batch(statements: any[]) {
      const cadangan = {
        peserta: [...data.peserta],
        sertifikat: [...data.sertifikat],
        ttd: [...(data.ttd ?? [])],
      };
      try {
        const hasil = [];
        for (const stmt of statements) hasil.push(await stmt._jalankan());
        return hasil;
      } catch (err) {
        data.peserta = cadangan.peserta;
        data.sertifikat = cadangan.sertifikat;
        data.ttd = cadangan.ttd;
        throw err;
      }
    },
  };

  return { DB } as any;
}

const req = (body: Record<string, unknown>, method = 'POST') => new Request('https://contoh/api/kegiatan-panitia/ev/sertifikat', {
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

const bacaJson = async (resp: Response) => resp.json() as Promise<any>;

const event = { id: 'ev', kode_sertifikat: 'WKP', tanggal_selesai: '2026-12-16' };
const cors = new Headers();

async function jalankan() {
  // ── 1. Terbitkan 120 peserta sekaligus (melebihi batas 100 parameter D1) ──
  {
    const data: Data = {
      peserta: Array.from({ length: 120 }, (_, i) => ({
        id: `pst_${String(i + 1).padStart(3, '0')}`,
        kegiatan_id: 'ev',
        nama: `Peserta ${i + 1}`,
      })),
      sertifikat: [],
    };
    const env = buatEnv(data);
    const ids = data.peserta.map(row => row.id);
    const resp = await saveSertifikat(
      req({ jenis: 'peserta', tanggal_terbit: '2026-12-15', status: 'terbit', peserta_ids: ids }),
      env, event, 'ev', null, cors,
    );
    const body = await bacaJson(resp);
    cek('120 peserta = HTTP 200', resp.status === 200 && body.ok === true);
    cek('120 sertifikat tersimpan', body.data?.created === 120 && data.sertifikat.length === 120);
    const nomor = data.sertifikat.map(row => row.nomor);
    cek('nomor urut WKP/2026/001..120', nomor[0] === 'WKP/2026/001' && nomor[119] === 'WKP/2026/120'
      && new Set(nomor).size === 120);
    cek('nama & peserta terpetakan sesuai permintaan',
      data.sertifikat[0].nama === 'Peserta 1' && data.sertifikat[0].peserta_id === 'pst_001'
      && data.sertifikat[119].nama === 'Peserta 120' && data.sertifikat[119].peserta_id === 'pst_120');

    // ── 2. Permintaan ulang: semua sudah punya sertifikat jenis ini ────────
    const ulang = await saveSertifikat(
      req({ jenis: 'peserta', tanggal_terbit: '2026-12-15', status: 'terbit', peserta_ids: ids }),
      env, event, 'ev', null, cors,
    );
    const ulangBody = await bacaJson(ulang);
    cek('permintaan ulang dilewati semua', ulang.status === 200
      && ulangBody.data?.created === 0 && ulangBody.data?.skipped === 120
      && data.sertifikat.length === 120);

    // ── 3. Sebagian sudah ada + id ganda + id asing ────────────────────────
    data.peserta.push(
      { id: 'pst_121', kegiatan_id: 'ev', nama: 'Peserta 121' },
      { id: 'pst_122', kegiatan_id: 'ev', nama: 'Peserta 122' },
    );
    const campur = await saveSertifikat(
      req({
        jenis: 'peserta',
        tanggal_terbit: '2026-12-15',
        status: 'terbit',
        peserta_ids: ['pst_001', 'pst_001', 'pst_121', 'pst_122', 'pst_121', 'pst_asing'],
      }),
      env, event, 'ev', null, cors,
    );
    const campurBody = await bacaJson(campur);
    const baru = data.sertifikat.filter(row => row.nomor && Number(row.nomor.slice(-3)) > 120);
    cek('hanya peserta baru yang dibuat (dedupe)', campur.status === 200
      && campurBody.data?.created === 2 && data.sertifikat.length === 122);
    cek('nomor lanjut dari nomor tertinggi', baru.map(row => row.nomor).join(',') === 'WKP/2026/121,WKP/2026/122');

    // ── 4. Jenis lain tidak dianggap duplikat, nomor tetap unik ────────────
    const panitia = await saveSertifikat(
      req({
        jenis: 'panitia',
        tanggal_terbit: '2026-12-15',
        status: 'draft',
        peserta_ids: ids,
      }),
      env, event, 'ev', null, cors,
    );
    const panitiaBody = await bacaJson(panitia);
    cek('jenis panitia untuk 120 peserta = 120 sertifikat', panitia.status === 200
      && panitiaBody.data?.created === 120
      && data.sertifikat.filter(row => row.jenis === 'panitia').length === 120);
    cek('nomor jenis panitia lanjut 123..', data.sertifikat.some(row => row.jenis === 'panitia' && row.nomor === 'WKP/2026/123'));
    cek('nomor semua sertifikat unik', new Set(data.sertifikat.map(row => row.nomor)).size === data.sertifikat.length);

    // ── 5. Penerima manual ─────────────────────────────────────────────────
    const manual = await saveSertifikat(
      req({ nama: 'Ustadz Tamu', jenis: 'narasumber', tanggal_terbit: '2026-12-15', status: 'terbit' }),
      env, event, 'ev', null, cors,
    );
    const manualBody = await bacaJson(manual);
    const terakhir = data.sertifikat[data.sertifikat.length - 1];
    cek('penerima manual dibuat', manual.status === 200 && manualBody.data?.created === 1
      && terakhir.peserta_id === '' && terakhir.nama === 'Ustadz Tamu' && terakhir.jenis === 'narasumber');

    // ── 6. Semua id asing ditolak 400 ──────────────────────────────────────
    const asing = await saveSertifikat(
      req({ jenis: 'peserta', peserta_ids: ['pst_asing'] }),
      env, event, 'ev', null, cors,
    );
    const asingBody = await bacaJson(asing);
    cek('id asing semua = 400', asing.status === 400 && asingBody.error === 'Peserta tidak ditemukan pada acara ini');

    // ── 7. Hapus massal: 120 id (melebihi batas parameter jika tak dipecah) ─
    const sebelumHapus = data.sertifikat.filter(row => row.kegiatan_id === 'ev').length;
    const btarget = data.sertifikat.filter(row => row.kegiatan_id === 'ev')
      .slice(0, 120)
      .map(row => row.id);
    const hapusMassal = await deleteSertifikatMassal(
      req({ ids: [...btarget, btarget[0], 'srt_tidak_ada'] }, 'DELETE'),
      env, 'ev', cors,
    );
    const hapusBody = await bacaJson(hapusMassal);
    cek('hapus massal 120 id = HTTP 200, 120 terhapus', hapusMassal.status === 200
      && hapusBody.data?.deleted === 120
      && data.sertifikat.filter(row => row.kegiatan_id === 'ev').length === sebelumHapus - 120);

    // ── 8. Isolasi acara lain: id acara lain tidak ikut terhapus ───────────
    data.sertifikat.push({ id: 'srt_ev2_1', kegiatan_id: 'ev2', nama: 'Acara Lain', jenis: 'peserta', nomor: 'X/2026/001' });
    const sisaEv = data.sertifikat.find(row => row.kegiatan_id === 'ev')!;
    const isolasi = await deleteSertifikatMassal(
      req({ ids: [sisaEv.id, 'srt_ev2_1'] }, 'DELETE'),
      env, 'ev', cors,
    );
    const isolasiBody = await bacaJson(isolasi);
    cek('id acara lain tidak terhapus', isolasi.status === 200
      && isolasiBody.data?.deleted === 1
      && data.sertifikat.some(row => row.id === 'srt_ev2_1')
      && !data.sertifikat.some(row => row.id === sisaEv.id));

    // ── 9. Validasi: ids kosong 400, id tak ada 200 deleted 0 ──────────────
    const kosong = await deleteSertifikatMassal(req({ ids: [] }, 'DELETE'), env, 'ev', cors);
    const kosongBody = await bacaJson(kosong);
    cek('ids kosong = 400', kosong.status === 400 && kosongBody.error === 'Pilih minimal satu sertifikat');
    const hampa = await deleteSertifikatMassal(req({ ids: ['srt_tidak_ada'] }, 'DELETE'), env, 'ev', cors);
    const hampaBody = await bacaJson(hampa);
    cek('id tak ada = 200 deleted 0', hampa.status === 200 && hampaBody.data?.deleted === 0);
  }

  // ── 10. Gambar TTD & stempel sertifikat per acara ───────────────────────
  {
    const data: Data = { peserta: [], sertifikat: [], ttd: [] };
    const env = buatEnv(data);
    const pengguna = { uid: 'u1', email: 'panitia@contoh.id' } as any;
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

    const awal = await bacaSertifikatTtd(env, 'ev', cors);
    const awalBody = await bacaJson(awal);
    cek('TTD kosong: GET 200 dengan dua slot null', awal.status === 200
      && awalBody.ok === true
      && JSON.stringify(awalBody.data?.tandaTangan) === JSON.stringify([null, null])
      && awalBody.data?.stempel === null);

    const simpan = await simpanSertifikatTtd(
      req({ tandaTangan: [png, '  '], stempel: png }, 'PUT'),
      env, 'ev', cors, pengguna,
    );
    const simpanBody = await bacaJson(simpan);
    cek('TTD disimpan: 200, slot kedua kosong jadi null', simpan.status === 200
      && JSON.stringify(simpanBody.data?.tandaTangan) === JSON.stringify([png, null])
      && simpanBody.data?.stempel === png);
    cek('TTD disimpan lengkap di tabel (pengunggah + waktu)', data.ttd?.length === 1
      && data.ttd[0].kegiatan_id === 'ev' && data.ttd[0].ttd_1 === png
      && data.ttd[0].ttd_2 === null && data.ttd[0].stempel === png
      && data.ttd[0].diunggah_oleh === 'u1'
      && data.ttd[0].diunggah_oleh_nama === 'panitia@contoh.id'
      && typeof data.ttd[0].updated_at === 'string' && data.ttd[0].updated_at.length > 0);

    const baca = await bacaSertifikatTtd(env, 'ev', cors);
    const bacaBody = await bacaJson(baca);
    cek('TTD terbaca ulang oleh perangkat lain', baca.status === 200
      && JSON.stringify(bacaBody.data?.tandaTangan) === JSON.stringify([png, null])
      && bacaBody.data?.stempel === png
      && typeof bacaBody.data?.updatedAt === 'string');

    const acaraLain = await bacaSertifikatTtd(env, 'ev2', cors);
    const acaraLainBody = await bacaJson(acaraLain);
    cek('gambar acara lain tidak terbawa', acaraLain.status === 200
      && JSON.stringify(acaraLainBody.data?.tandaTangan) === JSON.stringify([null, null])
      && acaraLainBody.data?.stempel === null);

    const perbarui = await simpanSertifikatTtd(
      req({ tandaTangan: [null, png], stempel: null }, 'PUT'),
      env, 'ev', cors, pengguna,
    );
    const perbaruiBody = await bacaJson(perbarui);
    cek('TTD diperbarui tanpa menggandakan baris', perbarui.status === 200
      && data.ttd?.length === 1
      && JSON.stringify(perbaruiBody.data?.tandaTangan) === JSON.stringify([null, png])
      && perbaruiBody.data?.stempel === null);

    const polaSalah = await simpanSertifikatTtd(
      req({ tandaTangan: ['bukan-gambar', null], stempel: null }, 'PUT'),
      env, 'ev', cors, pengguna,
    );
    const polaSalahBody = await bacaJson(polaSalah);
    cek('TTD bukan PNG/JPEG ditolak 400', polaSalah.status === 400
      && polaSalahBody.error === 'Tanda tangan harus berkas PNG/JPEG');

    const stempelSalah = await simpanSertifikatTtd(
      req({ tandaTangan: [null, null], stempel: 'data:text/html;base64,AAAA' }, 'PUT'),
      env, 'ev', cors, pengguna,
    );
    const stempelSalahBody = await bacaJson(stempelSalah);
    cek('stempel bukan PNG/JPEG ditolak 400', stempelSalah.status === 400
      && stempelSalahBody.error === 'Stempel harus berkas PNG/JPEG');

    const kebesaran = await simpanSertifikatTtd(
      req({ tandaTangan: [`data:image/png;base64,${'A'.repeat(500_001)}`, null], stempel: null }, 'PUT'),
      env, 'ev', cors, pengguna,
    );
    const kebesaranBody = await bacaJson(kebesaran);
    cek('gambar terlalu besar ditolak 413', kebesaran.status === 413
      && kebesaranBody.error === 'Gambar terlalu besar. Gunakan hasil pindai yang sudah diperkecil.');
    cek('permintaan ditolak tidak mengubah data', data.ttd?.length === 1
      && data.ttd[0].ttd_2 === png && data.ttd[0].stempel === null);

    const hapus = await simpanSertifikatTtd(
      req({ tandaTangan: [null, null], stempel: null }, 'PUT'),
      env, 'ev', cors, pengguna,
    );
    const hapusBody = await bacaJson(hapus);
    const sesudahHapus = await bacaJson(await bacaSertifikatTtd(env, 'ev', cors));
    cek('semua gambar kosong menghapus baris', hapus.status === 200
      && JSON.stringify(hapusBody.data?.tandaTangan) === JSON.stringify([null, null])
      && hapusBody.data?.stempel === null
      && data.ttd?.length === 0
      && JSON.stringify(sesudahHapus.data?.tandaTangan) === JSON.stringify([null, null])
      && sesudahHapus.data?.stempel === null);
  }

  if (failures > 0) {
    console.error(`\n${failures} cek gagal`);
    process.exit(1);
  }
  console.log('\nSemua cek penerbitan sertifikat lulus');
}

void jalankan();
