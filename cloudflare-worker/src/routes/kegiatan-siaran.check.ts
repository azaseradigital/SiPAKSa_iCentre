/**
 * Cek: modul siaran kegiatan (validasi, state, materi, payload publik).
 * Jalankan lewat esbuild bundling (lihat package.json script check:siaran-kegiatan).
 */
import {
  publicSiaranKegiatan,
  daftarMateriSiaran,
  simpanMateriSiaran,
  hapusMateriSiaran,
  simpanStateSiaran,
  pilihSesiBerjalan,
  tautanVideoSah,
} from './kegiatan-siaran.ts';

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
  event: Row | null;
  rundown: Row[];
  materi: Row[];
  state: Row | null;
}

function buatEnv(data: Data) {
  const DB = {
    prepare(sql: string) {
      const s = sql.replace(/\s+/g, ' ').trim();
      const state = { sql: s, params: [] as any[] };
      const api: any = {
        bind(...p: any[]) {
          state.params = p;
          return api;
        },
        async all() {
          if (s.includes('FROM kegiatan_panitia_rundown')) {
            return { results: data.rundown.filter(r => r.kegiatan_id === state.params[0] && r.tanggal === state.params[1]) };
          }
          if (s.startsWith('SELECT * FROM kegiatan_panitia_siaran_materi WHERE kegiatan_id = ? ORDER BY')) {
            return { results: data.materi.filter(r => r.kegiatan_id === state.params[0]) };
          }
          return { results: [] };
        },
        async first() {
          if (s.includes('FROM kegiatan_panitia WHERE id = ?')) {
            return data.event && data.event.id === state.params[0] ? data.event : null;
          }
          if (s.includes('FROM kegiatan_panitia_siaran_state WHERE kegiatan_id = ?')) return data.state;
          if (s.includes('SELECT * FROM kegiatan_panitia_siaran_materi WHERE id = ? AND kegiatan_id = ?')) {
            return data.materi.find(r => r.id === state.params[0] && r.kegiatan_id === state.params[1]) ?? null;
          }
          if (s.includes('SELECT id FROM kegiatan_panitia_siaran_materi WHERE id = ? AND kegiatan_id = ?')) {
            const found = data.materi.find(r => r.id === state.params[0] && r.kegiatan_id === state.params[1]);
            return found ? { id: found.id } : null;
          }
          if (s.includes('COALESCE(MAX(urutan), 0) + 1')) {
            const rows = data.materi.filter(r => r.kegiatan_id === state.params[0]);
            return { next: Math.max(0, ...rows.map(r => Number(r.urutan) || 0)) + 1 };
          }
          return null;
        },
        async run() {
          const p = state.params;
          if (s.startsWith('INSERT INTO kegiatan_panitia_siaran_materi')) {
            const row = {
              id: p[0], kegiatan_id: p[1], judul: p[2], slides: p[3], urutan: p[4],
              created_at: p[5], updated_at: p[6],
            };
            const idx = data.materi.findIndex(r => r.id === row.id);
            if (idx >= 0) data.materi[idx] = { ...data.materi[idx], ...row };
            else data.materi.push(row);
          } else if (s.startsWith('UPDATE kegiatan_panitia_siaran_state SET halaman = ?')) {
            if (data.state && data.state.kegiatan_id === p[2] && data.state.materi_id === p[3] && data.state.halaman > p[4]) {
              data.state.halaman = p[0];
              data.state.diubah_pada = p[1];
            }
          } else if (s.startsWith('DELETE FROM kegiatan_panitia_siaran_materi')) {
            data.materi = data.materi.filter(r => !(r.id === p[0] && r.kegiatan_id === p[1]));
          } else if (s.startsWith("UPDATE kegiatan_panitia_siaran_state SET materi_id = ''")) {
            if (data.state && data.state.kegiatan_id === p[1] && data.state.materi_id === p[2]) {
              data.state.materi_id = '';
              data.state.halaman = 0;
              if (data.state.tampilan === 'materi') data.state.tampilan = 'idle';
              data.state.diubah_pada = p[0];
            }
          } else if (s.startsWith('INSERT INTO kegiatan_panitia_siaran_state')) {
            data.state = {
              kegiatan_id: p[0], aktif: p[1], tampilan: p[2], materi_id: p[3],
              halaman: p[4], pengumuman: p[5], video_url: p[6], diubah_oleh: p[7], diubah_pada: p[8],
            };
          }
          return { success: true };
        },
      };
      return api;
    },
  };
  return { env: { DB } as any };
}

const cors = new Headers();
const user = { email: 'Panitia@Contoh.com', uid: 'u1' } as any;

const req = (body: unknown) =>
  new Request('https://contoh/api/kegiatan-panitia/ev/siaran', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

const dataAwal = (): Data => ({
  event: { id: 'ev', nama: 'Workshop Uji', lokasi: 'Bangka', tanggal_mulai: '2026-12-14', tanggal_selesai: '2026-12-16' },
  rundown: [],
  materi: [],
  state: null,
});

async function bacaJson(res: Response) {
  return res.json() as Promise<any>;
}

async function jalankan() {
  // ── Helper murni ──────────────────────────────────────────────────────────
  cek('tautan youtube watch sah', tautanVideoSah('https://www.youtube.com/watch?v=abc123XYZ_-'));
  cek('tautan youtu.be sah', tautanVideoSah('https://youtu.be/abc123XYZ_-'));
  cek('berkas mp4 dengan query sah', tautanVideoSah('https://res.cloudinary.com/x/video/upload/a.mp4?x=1'));
  cek('javascript: ditolak', !tautanVideoSah('javascript:alert(1)'));
  cek('url acak ditolak', !tautanVideoSah('https://contoh.com/halaman'));
  cek('url relatif ditolak', !tautanVideoSah('/video.mp4'));

  const sesi = pilihSesiBerjalan([
    { agenda: 'Pagi', waktu_mulai: 'Pagi', waktu_selesai: '' },
    { agenda: 'Sesi A', waktu_mulai: '08.00', waktu_selesai: '09.15' },
    { agenda: 'Sesi B', waktu_mulai: '09:15', waktu_selesai: '10.00' },
  ], 8 * 60 + 30);
  cek('sesi berjalan dipilih sesuai rentang', sesi?.agenda === 'Sesi A');
  cek('batas akhir tidak ikut sesi sebelumnya', pilihSesiBerjalan([
    { agenda: 'A', waktu_mulai: '08.00', waktu_selesai: '09.15' },
    { agenda: 'B', waktu_mulai: '09.15', waktu_selesai: '10.00' },
  ], 9 * 60 + 15)?.agenda === 'B');
  cek('di luar semua sesi = null', pilihSesiBerjalan([
    { agenda: 'A', waktu_mulai: '08.00', waktu_selesai: '09.15' },
  ], 600) === null);

  // ── Publik awal ───────────────────────────────────────────────────────────
  {
    const data = dataAwal();
    const { env } = buatEnv(data);
    const res = await publicSiaranKegiatan(env, 'ev', cors);
    const body = await bacaJson(res);
    cek('publik acara ada = 200', res.status === 200);
    cek('siaran awal tidak aktif + idle', body.data.siaran.aktif === false && body.data.siaran.tampilan === 'idle');
    cek('materi awal null', body.data.siaran.materi === null);

    const tidakAda = await publicSiaranKegiatan(env, 'tidak-ada', cors);
    cek('acara tak dikenal = 404', tidakAda.status === 404);
    cek('404 tidak membocorkan state', (await bacaJson(tidakAda)).data === undefined);
  }

  // ── Materi ────────────────────────────────────────────────────────────────
  {
    const data = dataAwal();
    const { env } = buatEnv(data);

    const judulKosong = await simpanMateriSiaran(req({ judul: '  ', slides: ['https://a/1.png'] }), env, 'ev', null, cors);
    cek('judul kosong ditolak 400', judulKosong.status === 400);

    const tanpaSlide = await simpanMateriSiaran(req({ judul: 'Materi', slides: [] }), env, 'ev', null, cors);
    cek('tanpa slide ditolak 400', tanpaSlide.status === 400);

    const slideTidakAman = await simpanMateriSiaran(
      req({ judul: 'Materi', slides: ['http://a/1.png', 'javascript:alert(1)'] }), env, 'ev', null, cors,
    );
    cek('slide non-https disaring → 400', slideTidakAman.status === 400);

    const simpan = await simpanMateriSiaran(
      req({ judul: 'Sesi 1', slides: ['https://res.cloudinary.com/a.jpg', 'https://res.cloudinary.com/b.jpg', 'https://res.cloudinary.com/c.jpg'] }),
      env, 'ev', null, cors,
    );
    const hasil = await bacaJson(simpan);
    cek('materi valid tersimpan', simpan.status === 200 && Boolean(hasil.data.id) && hasil.data.slides.length === 3);

    const ubahTidakAda = await simpanMateriSiaran(
      req({ judul: 'X', slides: ['https://a/1.png'] }), env, 'ev', 'srn_hantu', cors,
    );
    cek('ubah materi yang tidak ada = 404', ubahTidakAda.status === 404);

    const daftar = await daftarMateriSiaran(env, 'ev', cors);
    const daftarBody = await bacaJson(daftar);
    cek('daftar materi memuat slide terurut', daftarBody.data.materi.length === 1 && daftarBody.data.materi[0].slides[1].endsWith('b.jpg'));

    // ── State ───────────────────────────────────────────────────────────────
    const materiTanpaPilih = await simpanStateSiaran(req({ tampilan: 'materi', aktif: true, halaman: 0 }), env, 'ev', user, cors);
    cek('tampilan materi tanpa materi = 400', materiTanpaPilih.status === 400);

    const pengumumanKosong = await simpanStateSiaran(req({ tampilan: 'pengumuman', aktif: true, pengumuman: '  ' }), env, 'ev', user, cors);
    cek('pengumuman kosong = 400', pengumumanKosong.status === 400);

    const videoJahat = await simpanStateSiaran(req({ tampilan: 'video', aktif: true, video_url: 'javascript:alert(1)' }), env, 'ev', user, cors);
    cek('video URL tidak sah = 400', videoJahat.status === 400);

    const videoSah = await simpanStateSiaran(
      req({ tampilan: 'video', aktif: true, video_url: 'https://youtu.be/abc123XYZ_-' }), env, 'ev', user, cors,
    );
    cek('video YouTube sah = 200', videoSah.status === 200);

    const materiAktif = await simpanStateSiaran(
      req({ tampilan: 'materi', aktif: true, materi_id: hasil.data.id, halaman: 99 }), env, 'ev', user, cors,
    );
    const materiAktifBody = await bacaJson(materiAktif);
    cek('halaman dijepit ke slide terakhir', materiAktif.status === 200 && materiAktifBody.data.state.halaman === 2);

    const materiAcaraLain = await simpanStateSiaran(
      req({ tampilan: 'materi', aktif: true, materi_id: 'srn_milik_acara_lain', halaman: 0 }), env, 'ev', user, cors,
    );
    cek('materi acara lain ditolak', materiAcaraLain.status === 400);

    const publik = await bacaJson(await publicSiaranKegiatan(env, 'ev', cors));
    cek('publik memuat state aktif + slide', publik.data.siaran.aktif === true
      && publik.data.siaran.tampilan === 'materi'
      && publik.data.siaran.materi.slides.length === 3
      && publik.data.siaran.halaman === 2);
    cek('publik tidak membocorkan email pengubah', !JSON.stringify(publik).includes('Panitia@Contoh.com'));

    // Halaman dijepit ulang bila materi diperbarui dengan slide lebih sedikit.
    await simpanMateriSiaran(
      req({ judul: 'Sesi 1 revisi', slides: ['https://res.cloudinary.com/a.jpg'] }),
      env, 'ev', hasil.data.id, cors,
    );
    cek('update materi menjepit halaman state', data.state?.halaman === 0);

    const kosongkan = await simpanStateSiaran(req({ tampilan: 'pengumuman', aktif: true, pengumuman: 'Kumpul di aula' }), env, 'ev', user, cors);
    cek('pengumuman tersimpan', kosongkan.status === 200 && data.state?.pengumuman === 'Kumpul di aula' && data.state?.aktif === 1);

    // ── Hapus materi ────────────────────────────────────────────────────────
    await simpanStateSiaran(
      req({ tampilan: 'materi', aktif: true, materi_id: hasil.data.id, halaman: 0 }), env, 'ev', user, cors,
    );
    const hapus = await hapusMateriSiaran(env, 'ev', hasil.data.id, cors);
    cek('hapus materi = 200', hapus.status === 200 && data.materi.length === 0);
    cek('state kembali idle + materi dikosongkan', data.state?.materi_id === '' && data.state?.tampilan === 'idle' && data.state?.halaman === 0);

    const hapusLagi = await hapusMateriSiaran(env, 'ev', hasil.data.id, cors);
    cek('hapus materi sudah tidak ada = 404', hapusLagi.status === 404);
  }

  if (failures > 0) {
    console.error(`\n${failures} cek gagal`);
    process.exit(1);
  }
  console.log('\nSemua cek siaran kegiatan lulus');
}

void jalankan();
