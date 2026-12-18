/**
 * Cek: helper murni siaran kegiatan (YouTube, tampilan proyektor, sesi).
 * Jalankan: npm run check:siaran-ui
 */
import {
  halamanValid,
  idYouTube,
  kelasHurufPengumuman,
  parseVideoSiaran,
  sesiBerjalanRundown,
  tampilanProyektor,
  urlSiaranPublik,
} from './siaranKegiatan.ts';

let failures = 0;
const cek = (label: string, kondisi: boolean) => {
  if (kondisi) {
    console.log(`ok    ${label}`);
  } else {
    failures += 1;
    console.error(`FAIL  ${label}`);
  }
};

// ── YouTube ──────────────────────────────────────────────────────────────────
cek('watch ID', idYouTube('https://www.youtube.com/watch?v=dQw4w9WgXcQ') === 'dQw4w9WgXcQ');
cek('watch dengan parameter lain', idYouTube('https://youtube.com/watch?v=dQw4w9WgXcQ&t=30s') === 'dQw4w9WgXcQ');
cek('youtu.be ID', idYouTube('https://youtu.be/dQw4w9WgXcQ') === 'dQw4w9WgXcQ');
cek('shorts ID', idYouTube('https://www.youtube.com/shorts/dQw4w9WgXcQ') === 'dQw4w9WgXcQ');
cek('embed ID', idYouTube('https://www.youtube.com/embed/dQw4w9WgXcQ') === 'dQw4w9WgXcQ');
cek('live ID', idYouTube('https://www.youtube.com/live/dQw4w9WgXcQ') === 'dQw4w9WgXcQ');
cek('ID pendek ditolak', idYouTube('https://youtu.be/abc') === null);
cek('domain lain ditolak', idYouTube('https://vimeo.com/12345678901') === null);
cek('bukan URL ditolak', idYouTube('bukan url') === null);
cek('kosong ditolak', idYouTube('') === null);

const yt = parseVideoSiaran('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
cek('video youtube jadi embed nocookie', yt?.jenis === 'youtube' && yt.embedUrl.includes('youtube-nocookie.com/embed/dQw4w9WgXcQ'));
const mp4 = parseVideoSiaran('https://res.cloudinary.com/x/video/upload/v1/a.mp4?x=1');
cek('berkas mp4 dengan query dianggap berkas', mp4?.jenis === 'berkas' && mp4.src.endsWith('.mp4?x=1'));
cek('javascript: ditolak', parseVideoSiaran('javascript:alert(1)') === null);
cek('halaman HTML biasa ditolak', parseVideoSiaran('https://contoh.com/halaman') === null);

// ── Halaman ──────────────────────────────────────────────────────────────────
cek('halaman negatif dijepit ke 0', halamanValid(-3, 5) === 0);
cek('halaman melewati akhir dijepit', halamanValid(99, 5) === 4);
cek('halaman tanpa slide = 0', halamanValid(2, 0) === 0);
cek('halaman desimal dipotong', halamanValid(1.9, 5) === 1);

// ── Tampilan proyektor ───────────────────────────────────────────────────────
const dasar = {
  aktif: true,
  tampilan: 'materi' as const,
  pengumuman: '',
  video_url: '',
  halaman: 1,
  materi: { id: 'm1', judul: 'Sesi 1', slides: ['https://a/1.png', 'https://a/2.png'] },
  diubah_pada: '2026-12-14T00:00:00Z',
};
cek('nonaktif = idle', tampilanProyektor({ ...dasar, aktif: false }).jenis === 'idle');
cek('materi aktif menampilkan slide ke-2', (() => {
  const t = tampilanProyektor(dasar);
  return t.jenis === 'materi' && t.halaman === 1 && t.slides.length === 2;
})());
cek('materi tanpa slide jatuh ke idle', tampilanProyektor({ ...dasar, materi: { id: 'm1', judul: 'X', slides: [] } }).jenis === 'idle');
cek('materi null jatuh ke idle', tampilanProyektor({ ...dasar, materi: null }).jenis === 'idle');
cek('pengumuman kosong jatuh ke idle', tampilanProyektor({ ...dasar, tampilan: 'pengumuman', pengumuman: '  ' }).jenis === 'idle');
cek('pengumuman berisi ditampilkan', (() => {
  const t = tampilanProyektor({ ...dasar, tampilan: 'pengumuman', pengumuman: '  Kumpul di aula ' });
  return t.jenis === 'pengumuman' && t.teks === 'Kumpul di aula';
})());
cek('video tidak sah jatuh ke idle', tampilanProyektor({ ...dasar, tampilan: 'video', video_url: 'javascript:x' }).jenis === 'idle');
cek('video sah ditampilkan', tampilanProyektor({ ...dasar, tampilan: 'video', video_url: 'https://youtu.be/dQw4w9WgXcQ' }).jenis === 'video');
cek('tampilan tak dikenal jatuh ke idle', tampilanProyektor({ ...dasar, tampilan: 'aneh' as any }).jenis === 'idle');

// ── Sesi berjalan ────────────────────────────────────────────────────────────
// 2026-12-14 08:30 WIB = 01:30 UTC
const now = new Date('2026-12-14T01:30:00Z');
const rundown = [
  { tanggal: '2026-12-14', waktu_mulai: '08.00', waktu_selesai: '09.15', agenda: 'Sesi A' },
  { tanggal: '2026-12-14', waktu_mulai: '09.15', waktu_selesai: '10.00', agenda: 'Sesi B' },
  { tanggal: '2026-12-15', waktu_mulai: '08.00', waktu_selesai: '09.15', agenda: 'Hari 2' },
];
cek('sesi berjalan sesuai jam WIB', sesiBerjalanRundown(rundown, now)?.agenda === 'Sesi A');
cek('batas akhir eksklusif (09.15 = Sesi B)',
  sesiBerjalanRundown(rundown, new Date('2026-12-14T02:15:00Z'))?.agenda === 'Sesi B');
cek('agenda hari lain diabaikan',
  sesiBerjalanRundown(rundown, new Date('2026-12-15T01:30:00Z'))?.agenda === 'Hari 2');
cek('di luar sesi = null',
  sesiBerjalanRundown(rundown, new Date('2026-12-14T06:00:00Z')) === null);
cek('jam non-numerik dilewati', sesiBerjalanRundown([
  { tanggal: '2026-12-14', waktu_mulai: 'Pagi', waktu_selesai: '', agenda: 'Pagi' },
], now) === null);

// ── Lain-lain ────────────────────────────────────────────────────────────────
cek('kelas huruf pendek paling besar', kelasHurufPengumuman('Halo') === kelasHurufPengumuman('Halo semua'));
cek('kelas huruf panjang mengecil',
  kelasHurufPengumuman('x'.repeat(300)) !== kelasHurufPengumuman('x'.repeat(10)));
cek('url siaran tanpa slash ganda',
  urlSiaranPublik('workshop-2026', 'https://icentresmart.my.id/') === 'https://icentresmart.my.id/siaran/workshop-2026');

if (failures > 0) {
  console.error(`\n${failures} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek util siaran UI lulus');
