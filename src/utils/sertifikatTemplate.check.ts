/**
 * Cek skema template sertifikat: katalog, token, dan geometri di dalam bidang.
 * Jalankan: npm run check:sertifikat-template
 */
import {
  BIDANG_LEBAR_MM,
  BIDANG_TINGGI_MM,
  GAMBAR_TTD_KOSONG,
  GESER_KIRI_STEMPEL_MM,
  KUNCI_REDAKSI_SERTIFIKAT,
  REDAKSI_BAWAAN,
  TAMPILAN_BAWAAN,
  TEMPAT_TANDA_TANGAN_BAWAAN,
  UKURAN_STEMPEL_MM,
  UKURAN_TEKS_TANDA_TANGAN,
  bacaRedaksiSertifikat,
  bacaUkuranFontSertifikat,
  blokHeaderTerang,
  buatDataSertifikat,
  hitungMotif,
  idSegelSertifikat,
  isiToken,
  kolomTandaTangan,
  kotakSegelSertifikat,
  kotakStempelSertifikat,
  kotakTandaTanganSertifikat,
  labelTempatTanggal,
  luminansiWarna,
  normalisasiGambarTtd,
  normalisasiUkuranFont,
  normalisasiWarnaHeks,
  pusatTanggalTandaTangan,
  simpanUkuranFontSertifikat,
  tanggalIsoSah,
  tataLetakTandaTangan,
  terapkanTampilanSertifikat,
  terapkanUkuranFont,
  terapkanWarnaBlokHeader,
  ukuranFontBawaan,
  ukuranFontEfektif,
  ukuranLapisanTeks,
  ukuranTeksTandaTangan,
  warnaBingkaiBawaan,
  warnaBlokHeaderBawaan,
  warnaOrnamenBawaan,
  type LapisanJalur,
  type SertifikatData,
  type SertifikatTemplate,
  type TampilanSertifikat,
  type UkuranFontSertifikat,
} from './sertifikatTemplate.ts';
import {
  SERTIFIKAT_TEMPLATES,
  TEMPLATE_SERTIFIKAT_BAWAAN,
  cariTemplateSertifikat,
} from './sertifikatTemplates.ts';

let failures = 0;
const cek = (label: string, actual: unknown, expected: unknown) => {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) {
    failures++;
    console.error(`FAIL  ${label}\n      harapan: ${e}\n      hasil   : ${a}`);
  } else {
    console.log(`ok    ${label}`);
  }
};

const dataContoh: SertifikatData = {
  nama: 'Nurul Khairina',
  acara: 'Workshop Kepengasuhan Pesantren',
  jenis: 'PESERTA',
  nomor: 'WKP-D024',
  tanggal: '14 Desember 2026',
  tanggalAcara: '13–16 Desember 2026',
  lokasi: 'Ponpes IC At-Tauhid',
  ketua: 'Azali',
  penandaTangan: [{ jabatan: 'Ketua Pelaksana', nama: 'Azali' }],
  redaksiPembuka: REDAKSI_BAWAAN.pembuka,
  redaksiKegiatan: REDAKSI_BAWAAN.kegiatan,
  redaksiPenutup: REDAKSI_BAWAAN.penutup,
};

cek('bidang desain 277 × 190 mm', [BIDANG_LEBAR_MM, BIDANG_TINGGI_MM], [277, 190]);
cek('katalog berisi 7 template', SERTIFIKAT_TEMPLATES.length, 7);
cek(
  'id template unik',
  new Set(SERTIFIKAT_TEMPLATES.map(t => t.id)).size,
  SERTIFIKAT_TEMPLATES.length,
);
cek('template bawaan ada di katalog', cariTemplateSertifikat(TEMPLATE_SERTIFIKAT_BAWAAN).id, TEMPLATE_SERTIFIKAT_BAWAAN);
cek('id tak dikenal jatuh ke template bawaan', cariTemplateSertifikat('tidak-ada').id, TEMPLATE_SERTIFIKAT_BAWAAN);

cek('token nama', isiToken('Halo {{nama}}', dataContoh), 'Halo Nurul Khairina');
cek('token acara + jenis', isiToken('{{acara}} — {{jenis}}', dataContoh), 'Workshop Kepengasuhan Pesantren — PESERTA');
cek('token tak dikenal jadi kosong', isiToken('a{{tidak_ada}}b', dataContoh), 'ab');
cek('token redaksi pembuka', isiToken('{{redaksi_pembuka}}', dataContoh), 'Diberikan kepada');
cek(
  'token kegiatan mengisi acara, tanggal, lokasi',
  isiToken('{{redaksi_kegiatan}}', dataContoh),
  'Dalam kegiatan Pelatihan Workshop Kepengasuhan Pesantren\nyang diselenggarakan oleh Ponpes Islamic Centre At-Tauhid Bangka Belitung pada tanggal 13–16 Desember 2026,\nbertempat di Ponpes IC At-Tauhid.',
);
cek('token redaksi penutup', isiToken('{{redaksi_penutup}}', dataContoh), REDAKSI_BAWAAN.penutup);
cek('token jenis setelah kata pengantar', isiToken('Jenis: {{jenis}}', dataContoh), 'Jenis: PESERTA');

const eventContoh = {
  id: 'workshop-kepengasuhan-2026',
  nama: 'Workshop Kepengasuhan Pesantren',
  kategori: 'Workshop',
  lokasi: 'Ponpes IC At-Tauhid',
  tanggal_mulai: '2026-12-13',
  tanggal_selesai: '2026-12-16',
  ketua_nama: 'Azali',
  kode_sertifikat: 'WKP',
  status: 'persiapan' as const,
  catatan: '',
  created_at: '',
  updated_at: '',
};

const dataDariAcara = buatDataSertifikat(eventContoh, {
  nama: 'Nurul Khairina',
  jenis: 'peserta',
  nomor: 'WKP-D024',
  tanggal_terbit: '2026-12-14',
});
cek('data dari acara: nama', dataDariAcara.nama, 'Nurul Khairina');
cek('data dari acara: jenis', dataDariAcara.jenis, 'PESERTA');
cek('data dari acara: nomor', dataDariAcara.nomor, 'WKP-D024');
cek('data dari acara: ketua', dataDariAcara.ketua, 'Azali');
cek('data dari acara: tanggal terisi', dataDariAcara.tanggal.length > 3, true);
cek('data dari acara: satu penanda tangan bawaan', dataDariAcara.penandaTangan.length, 1);
cek('data dari acara: redaksi pembuka bawaan', dataDariAcara.redaksiPembuka, REDAKSI_BAWAAN.pembuka);
cek('data dari acara: redaksi kegiatan bawaan', dataDariAcara.redaksiKegiatan, REDAKSI_BAWAAN.kegiatan);
cek('data dari acara: redaksi penutup bawaan', dataDariAcara.redaksiPenutup, REDAKSI_BAWAAN.penutup);

const dataDuaPenanda = buatDataSertifikat(
  eventContoh,
  { nama: 'Nurul Khairina', jenis: 'peserta', nomor: 'WKP-D024', tanggal_terbit: '2026-12-14' },
  [
    { jabatan: 'Ketua Pelaksana', nama: ' Azali ' },
    { jabatan: 'Sekretaris', nama: 'Siti Aminah' },
  ],
  {
    pembuka: 'Diberikan kepada',
    kegiatan: 'Sebagai peserta aktif {{acara}}',
    penutup: 'Semoga bermanfaat.',
  },
);
cek('dua penanda tangan tersimpan', dataDuaPenanda.penandaTangan.length, 2);
cek('nama penanda tangan dirapikan', dataDuaPenanda.penandaTangan[0].nama, 'Azali');
cek('redaksi kegiatan kustom', dataDuaPenanda.redaksiKegiatan, 'Sebagai peserta aktif {{acara}}');
cek('redaksi penutup kustom', dataDuaPenanda.redaksiPenutup, 'Semoga bermanfaat.');

const dataTanpaNamaKedua = buatDataSertifikat(
  eventContoh,
  { nama: 'Nurul Khairina', jenis: 'peserta', nomor: 'WKP-D024', tanggal_terbit: '2026-12-14' },
  [
    { jabatan: 'Ketua Pelaksana', nama: 'Azali' },
    { jabatan: 'Sekretaris', nama: '   ' },
  ],
);
cek('penanda tangan tanpa nama kedua jatuh ke satu', dataTanpaNamaKedua.penandaTangan.length, 1);
cek('redaksi kosong jatuh ke bawaan', dataTanpaNamaKedua.redaksiPenutup, REDAKSI_BAWAAN.penutup);

const dataTanpaLokasi = buatDataSertifikat(
  { ...eventContoh, lokasi: '' },
  { nama: 'Nurul Khairina', jenis: 'peserta', nomor: 'WKP-D024', tanggal_terbit: '2026-12-14' },
);
cek(
  'lokasi kosong memakai nama lembaga',
  dataTanpaLokasi.lokasi,
  'Ponpes Islamic Centre At-Tauhid Bangka Belitung',
);

for (const template of SERTIFIKAT_TEMPLATES) {
  const idLapisan = new Set<string>();
  let duplikat = 0;
  let keluar = 0;
  let tokenSisa = 0;
  const diLuar = (x: number, y: number) => (
    x < -0.01 || y < -0.01 || x > BIDANG_LEBAR_MM + 0.01 || y > BIDANG_TINGGI_MM + 0.01
  );
  for (const lapisan of template.lapisan) {
    if (idLapisan.has(lapisan.id)) duplikat++;
    idLapisan.add(lapisan.id);
    if (lapisan.tipe === 'garis') {
      for (const [x, y] of [[lapisan.x1, lapisan.y1], [lapisan.x2, lapisan.y2]]) {
        if (diLuar(x, y)) keluar++;
      }
      continue;
    }
    if (lapisan.tipe === 'jalur') {
      for (const gerak of lapisan.gerak) {
        for (let i = 0; i < gerak.koord.length; i += 2) {
          if (diLuar(gerak.koord[i], gerak.koord[i + 1])) keluar++;
        }
      }
      continue;
    }
    if (lapisan.tipe === 'poligon') {
      for (const titik of lapisan.titik) {
        if (diLuar(titik.x, titik.y)) keluar++;
      }
      continue;
    }
    if (lapisan.x < -0.01 || lapisan.y < -0.01) keluar++;
    if (lapisan.x + lapisan.w > BIDANG_LEBAR_MM + 0.01) keluar++;
    if (lapisan.y + lapisan.h > BIDANG_TINGGI_MM + 0.01) keluar++;
    if (lapisan.tipe === 'teks' && isiToken(lapisan.isi, dataContoh).includes('{{')) tokenSisa++;
  }
  cek(`${template.id}: id lapisan unik`, duplikat, 0);
  cek(`${template.id}: semua lapisan di dalam bidang`, keluar, 0);
  cek(`${template.id}: tidak ada token tersisa`, tokenSisa, 0);

  const isiTeks = template.lapisan
    .filter(lapisan => lapisan.tipe === 'teks')
    .map(lapisan => lapisan.isi)
    .join('|');
  cek(
    `${template.id}: memakai token redaksi`,
    ['{{redaksi_pembuka}}', '{{redaksi_kegiatan}}', '{{redaksi_penutup}}']
      .every(token => isiTeks.includes(token)),
    true,
  );

  const zona = template.tandaTangan;
  cek(
    `${template.id}: zona tanda tangan di dalam bidang`,
    zona.x >= -0.01
      && zona.y >= -0.01
      && zona.x + zona.w <= BIDANG_LEBAR_MM + 0.01
      && zona.y + zona.h <= BIDANG_TINGGI_MM + 0.01,
    true,
  );
  const satuKolom = kolomTandaTangan(zona, 1);
  const duaKolom = kolomTandaTangan(zona, 2);
  cek(`${template.id}: satu kolom tanda tangan`, satuKolom.length, 1);
  cek(
    `${template.id}: satu kolom di dalam zona`,
    satuKolom[0].x >= zona.x - 0.01 && satuKolom[0].x + satuKolom[0].w <= zona.x + zona.w + 0.01,
    true,
  );
  cek(`${template.id}: satu kolom memakai slot kanan`, satuKolom[0], duaKolom[1]);
  cek(
    `${template.id}: tanggal satu penanda di atas kolomnya`,
    pusatTanggalTandaTangan(zona, satuKolom),
    satuKolom[0].cx,
  );
  cek(
    `${template.id}: tanggal dua penanda di tengah zona`,
    pusatTanggalTandaTangan(zona, duaKolom),
    zona.x + zona.w / 2,
  );
  cek(`${template.id}: dua kolom tanda tangan`, duaKolom.length, 2);
  cek(
    `${template.id}: dua kolom tidak bertumpuk`,
    duaKolom[0].x + duaKolom[0].w <= duaKolom[1].x + 0.01,
    true,
  );
  cek(
    `${template.id}: dua kolom di dalam zona`,
    duaKolom.every(kolom => (
      kolom.x >= zona.x - 0.01 && kolom.x + kolom.w <= zona.x + zona.w + 0.01
    )),
    true,
  );
  cek(
    `${template.id}: dua kolom menyebar ke kiri dan kanan`,
    duaKolom[0].cx < BIDANG_LEBAR_MM / 3 && duaKolom[1].cx > (BIDANG_LEBAR_MM * 2) / 3,
    true,
  );
  cek(
    `${template.id}: dua kolom simetris di tengah zona`,
    Math.abs((duaKolom[0].cx + duaKolom[1].cx) / 2 - (zona.x + zona.w / 2)) <= 0.01,
    true,
  );
  const blueprint = template.lapisan.some(lapisan => lapisan.id === 'plat-nama');
  const blokNomor = template.lapisan.filter(
    lapisan => lapisan.id === 'label-nomor' || lapisan.id === 'nomor',
  );
  cek(
    `${template.id}: blok nomor berada di area atas`,
    blueprint
      ? blokNomor.length >= 1
        && blokNomor.every(lapisan => lapisan.tipe === 'teks')
      : blokNomor.length === 2
        && blokNomor.every(lapisan => lapisan.tipe === 'teks' && lapisan.y + lapisan.h <= 40),
    true,
  );
  cek(
    `${template.id}: blok nomor tidak menyentuh zona tanda tangan`,
    blokNomor.every(lapisan => lapisan.tipe === 'teks' && lapisan.y + lapisan.h <= zona.y - 10),
    true,
  );
  const keterangan = template.lapisan.find(lapisan => lapisan.id === 'keterangan');
  const penutup = template.lapisan.find(lapisan => lapisan.id === 'penutup');
  const jenis = template.lapisan.find(lapisan => lapisan.id === 'jenis');
  cek(
    `${template.id}: blok redaksi berupa teks`,
    [keterangan?.tipe, penutup?.tipe, jenis?.tipe],
    ['teks', 'teks', 'teks'],
  );
  if (keterangan?.tipe === 'teks' && penutup?.tipe === 'teks' && jenis?.tipe === 'teks') {
    const pemisah = template.lapisan.find(lapisan => lapisan.tipe === 'garis' && lapisan.id === 'pemisah');
    const garisNama = template.lapisan.find(lapisan => lapisan.tipe === 'garis' && lapisan.id === 'garis-nama');
    cek(
      `${template.id}: redaksi di dalam bingkai`,
      [keterangan, penutup].every(lapisan => lapisan.x >= 20 && lapisan.x + lapisan.w <= BIDANG_LEBAR_MM - 20),
      true,
    );
    cek(
      `${template.id}: redaksi muat dua baris`,
      [keterangan, penutup].every(lapisan => (
        lapisan.h >= 2 * lapisan.ukuran * (25.4 / 72) * (lapisan.baris ?? 1.22)
      )),
      true,
    );
    cek(`${template.id}: jenis memakai token jenis`, jenis.isi, '{{jenis}}');
    cek(`${template.id}: jenis tebal`, jenis.tebal, true);
    cek(`${template.id}: keterangan memakai token kegiatan`, keterangan.isi, '{{redaksi_kegiatan}}');
    cek(`${template.id}: penutup memakai token penutup`, penutup.isi, '{{redaksi_penutup}}');
    cek(`${template.id}: jenis tidak menabrak keterangan`, jenis.y + jenis.h <= keterangan.y, true);
    cek(`${template.id}: keterangan tidak menabrak penutup`, keterangan.y + keterangan.h <= penutup.y, true);
    cek(
      `${template.id}: penutup tidak menabrak pemisah`,
      pemisah
        ? pemisah.tipe === 'garis' && penutup.y + penutup.h <= pemisah.y1
        : penutup.y + penutup.h <= zona.y - 2,
      true,
    );
    cek(`${template.id}: redaksi tidak menyentuh tanda tangan`, penutup.y + penutup.h <= zona.y - 2, true);
    cek(
      `${template.id}: jenis berada di bawah garis nama`,
      garisNama
        ? garisNama.tipe === 'garis' && jenis.y >= garisNama.y1 + 2
        : template.lapisan.some(lapisan => lapisan.id === 'plat-nama'),
      true,
    );
  }
}

for (const template of SERTIFIKAT_TEMPLATES) {
  for (const lapisan of template.lapisan) {
    if (lapisan.tipe !== 'motif') continue;
    const geometri = hitungMotif(lapisan.motif, lapisan.w, lapisan.h);
    const diluar = geometri.segmen.some(s => (
      [s.x1, s.x2].some(x => x < -0.02 || x > lapisan.w + 0.02)
      || [s.y1, s.y2].some(y => y < -0.02 || y > lapisan.h + 0.02)
    ));
    const poligonDiluar = (geometri.poligon ?? []).some(poligon => poligon.titik.some(([x, y]) => (
      x < -0.02 || x > lapisan.w + 0.02 || y < -0.02 || y > lapisan.h + 0.02
    )));
    cek(`${template.id}/${lapisan.id}: motif ${lapisan.motif} punya segmen`, geometri.segmen.length > 0, true);
    cek(`${template.id}/${lapisan.id}: motif di dalam kotak`, [diluar, poligonDiluar], [false, false]);
  }
}

cek('heks dinormalisasi ke huruf kecil', normalisasiWarnaHeks(' #ABC123 '), '#abc123');
cek('heks tanpa pagar ditolak', normalisasiWarnaHeks('abc123'), '');
cek('heks pendek ditolak', normalisasiWarnaHeks('#fff'), '');
cek('luminansi hitam', luminansiWarna('#000000'), 0);
cek('luminansi putih', luminansiWarna('#ffffff'), 1);
cek('header gelap tetap memakai teks terang', blokHeaderTerang('#0b5c4f'), false);
cek('header terang memakai teks gelap', blokHeaderTerang('#facc15'), true);

for (const motifBaru of ['pola-bintang', 'pola-bintang-besar', 'sudut', 'sudut-hias'] as const) {
  const geometri = hitungMotif(motifBaru, 60, 40);
  const semuaDiDalam = (x: number, y: number) => x >= -0.02 && x <= 60.02 && y >= -0.02 && y <= 40.02;
  cek(`motif ${motifBaru}: punya segmen`, geometri.segmen.length > 0, true);
  cek(
    `motif ${motifBaru}: segmen di dalam kotak`,
    geometri.segmen.every(s => semuaDiDalam(s.x1, s.y1) && semuaDiDalam(s.x2, s.y2)),
    true,
  );
  cek(
    `motif ${motifBaru}: poligon di dalam kotak`,
    (geometri.poligon ?? []).every(poligon => poligon.titik.every(([x, y]) => semuaDiDalam(x, y))),
    true,
  );
}
cek(
  'sudut-hias: dua ketebalan garis bersarang',
  new Set(hitungMotif('sudut-hias', 254, 168).segmen.map(s => s.tebal)).size,
  2,
);
cek(
  'sudut-hias: wajik terisi di empat sudut',
  hitungMotif('sudut-hias', 254, 168).poligon?.length,
  4,
);

const midnight = cariTemplateSertifikat('midnight-sacred');
cek(
  'midnight: warna tanda tangan kontras di latar gelap',
  [midnight.tandaTangan.warnaTeks, midnight.tandaTangan.warnaGaris],
  ['#E8E4D4', '#E8E4D4'],
);
cek(
  'midnight: jabatan memakai emas, nama memakai tinta terang',
  [midnight.tandaTangan.warnaJabatan, midnight.tandaTangan.warnaNama],
  ['#D4AF37', '#E8E4D4'],
);
cek('midnight: latar bergradasi navy', midnight.latarGradasi, { dari: '#0E1F3A', ke: '#0A1628' });

cek('tanggal ISO sah diterima', tanggalIsoSah('2026-12-13'), true);
cek('tanggal ISO mustahil ditolak', tanggalIsoSah('2026-02-30'), false);
cek('tanggal non-ISO ditolak', tanggalIsoSah('13/12/2026'), false);
cek('tempat tanda tangan bawaan', TEMPAT_TANDA_TANGAN_BAWAAN, 'At-Tauhid');
cek(
  'tempat & tanggal kosong memakai bawaan',
  labelTempatTanggal(dataContoh, { tempat: '', tanggal: '' }),
  'At-Tauhid, 14 Desember 2026',
);
cek(
  'tempat kustom dirapikan',
  labelTempatTanggal(dataContoh, { tempat: ' Pangkalpinang ', tanggal: '' }),
  'Pangkalpinang, 14 Desember 2026',
);
cek(
  'tanggal pelaksanaan kustom',
  labelTempatTanggal(dataContoh, { tempat: 'At-Tauhid', tanggal: '2026-12-13' }),
  'At-Tauhid, 13 Des 2026',
);
cek(
  'tempat & tanggal pelaksanaan kustom',
  labelTempatTanggal(dataContoh, { tempat: 'Pangkalpinang', tanggal: '2026-12-13' }),
  'Pangkalpinang, 13 Des 2026',
);

for (const template of SERTIFIKAT_TEMPLATES) {
  if (!template.header) continue;
  const kotakHeader = template.lapisan.find(
    lapisan => lapisan.tipe === 'kotak' && lapisan.id === template.header?.kotakId,
  );
  cek(`${template.id}: blok header menunjuk kotak berisi`, kotakHeader?.tipe === 'kotak' && !!kotakHeader.isi, true);
  cek(
    `${template.id}: teks header semuanya ada di lapisan`,
    template.header.teks.every(item => template.lapisan.some(lapisan => lapisan.tipe === 'teks' && lapisan.id === item.id)),
    true,
  );
  cek(`${template.id}: warna header bawaan terbaca`, warnaBlokHeaderBawaan(template).length, 7);
}

const warnaTeksLapisan = (template: SertifikatTemplate, id: string) => {
  const lapisan = template.lapisan.find(item => item.id === id);
  return lapisan?.tipe === 'teks' ? lapisan.warna : null;
};

const zamrud = cariTemplateSertifikat('zamrud-emas');
const zamrudTerang = terapkanWarnaBlokHeader(zamrud, '#facc15');
const pitaZamrud = zamrudTerang.lapisan.find(lapisan => lapisan.id === 'pita');
cek('zamrud: pita mengikuti warna baru', pitaZamrud?.tipe === 'kotak' ? pitaZamrud.isi : null, '#facc15');
cek('zamrud: judul jadi gelap di header terang', warnaTeksLapisan(zamrudTerang, 'judul'), '#0f172a');
cek('zamrud: nomor jadi gelap di header terang', warnaTeksLapisan(zamrudTerang, 'nomor'), '#0f172a');
cek('zamrud: subjudul jadi emas gelap', warnaTeksLapisan(zamrudTerang, 'subjudul'), '#6b5310');
const zamrudGelap = terapkanWarnaBlokHeader(zamrud, '#0b2a4a');
cek('zamrud: judul tetap putih di header gelap', warnaTeksLapisan(zamrudGelap, 'judul'), '#ffffff');
cek('zamrud: subjudul tetap emas di header gelap', warnaTeksLapisan(zamrudGelap, 'subjudul'), '#e6d7a8');
cek('zamrud: warna tidak sah diabaikan', terapkanWarnaBlokHeader(zamrud, 'hijau'), zamrud);
cek(
  'zamrud: template asli tidak ikut berubah',
  (() => {
    const pita = zamrud.lapisan.find(lapisan => lapisan.id === 'pita');
    return pita?.tipe === 'kotak' ? pita.isi : null;
  })(),
  '#0b5c4f',
);

const maroon = cariTemplateSertifikat('maroon-ornamen');
const maroonTerang = terapkanWarnaBlokHeader(maroon, '#facc15');
const pitaMaroon = maroonTerang.lapisan.find(lapisan => lapisan.id === 'pita');
cek('maroon: pita mengikuti warna baru', pitaMaroon?.tipe === 'kotak' ? pitaMaroon.isi : null, '#facc15');
cek('maroon: nomor jadi gelap di header terang', warnaTeksLapisan(maroonTerang, 'nomor'), '#3f121a');
cek('maroon: judul di bawah pita tidak berubah', warnaTeksLapisan(maroonTerang, 'judul'), '#5e1a24');

const navy = cariTemplateSertifikat('navy-classic');
cek('navy: tanpa konfigurasi blok header', navy.header, undefined);
cek('navy: warna header tidak mengubah apa pun', terapkanWarnaBlokHeader(navy, '#facc15'), navy);

for (const template of SERTIFIKAT_TEMPLATES) {
  const idBingkai = [template.bingkai?.luarId, template.bingkai?.dalamId].filter(Boolean);
  const tanpaBingkai = idBingkai.length === 0;
  cek(
    `${template.id}: metadata bingkai ada`,
    tanpaBingkai
      ? template.lapisan.some(lapisan => lapisan.tipe === 'poligon')
      : idBingkai.length > 0,
    true,
  );
  cek(
    `${template.id}: bingkai menunjuk kotak bergaris`,
    idBingkai.every(id => {
      const lapisan = template.lapisan.find(item => item.id === id);
      return lapisan?.tipe === 'kotak' && !!lapisan.garis;
    }),
    true,
  );
  cek(
    `${template.id}: warna bingkai bawaan terbaca`,
    tanpaBingkai ? true : warnaBingkaiBawaan(template).length === 7,
    true,
  );
  cek(
    `${template.id}: metadata ornamen ada`,
    (template.ornamen?.motifIds.length ?? 0) > 0,
    true,
  );
  cek(
    `${template.id}: ornamen menunjuk lapisan dekoratif`,
    (template.ornamen?.motifIds ?? []).every(id => (
      template.lapisan.some(item => item.id === id
        && ['motif', 'jalur', 'poligon', 'garis'].includes(item.tipe))
    )),
    true,
  );
  cek(`${template.id}: warna ornamen bawaan terbaca`, warnaOrnamenBawaan(template).length, 7);
  cek(
    `${template.id}: stempel segel tidak termasuk ornamen`,
    (template.ornamen?.motifIds ?? []).includes('segel-bintang'),
    false,
  );
}

const tampilanKustom: TampilanSertifikat = {
  bingkai: { tampil: true, warna: '#123456', tebal: 'tebal', membulat: false },
  ornamen: { tampil: true, warna: '#abcdef', kepekatan: 'tegas' },
  tempatTanggal: { tempat: '', tanggal: '' },
};

const kotakLapisan = (template: SertifikatTemplate, id: string) => {
  const lapisan = template.lapisan.find(item => item.id === id);
  return lapisan?.tipe === 'kotak' ? lapisan : null;
};
const motifLapisan = (template: SertifikatTemplate, id: string) => {
  const lapisan = template.lapisan.find(item => item.id === id);
  return lapisan?.tipe === 'motif' ? lapisan : null;
};

const zamrudTampilan = terapkanTampilanSertifikat(zamrud, tampilanKustom);
const zamrudLuar = kotakLapisan(zamrudTampilan, 'bingkai-luar');
const zamrudDalam = kotakLapisan(zamrudTampilan, 'bingkai-dalam');
cek('bingkai: warna luar mengikuti', zamrudLuar?.garis, '#123456');
cek('bingkai: warna dalam mengikuti', zamrudDalam?.garis, '#123456');
cek('bingkai: tebal luar 0.5 × 1.6', zamrudLuar?.tebal, 0.8);
cek('bingkai: tebal dalam 0.25 × 1.6', zamrudDalam?.tebal, 0.4);
cek('bingkai: sudut tegak menghapus radius luar', zamrudLuar?.radius, 0);
cek('bingkai: sudut tegak menghapus radius dalam', zamrudDalam?.radius, 0);
const zamrudWatermark = motifLapisan(zamrudTampilan, 'watermark');
cek('ornamen: warna mengikuti', zamrudWatermark?.warna, '#abcdef');
cek('ornamen: kepekatan 0.05 × 1.5 dibulatkan', zamrudWatermark?.opacity, 0.08);

const bawaan = terapkanTampilanSertifikat(zamrud, TAMPILAN_BAWAAN);
cek('tampilan bawaan: warna bingkai tetap', kotakLapisan(bawaan, 'bingkai-luar')?.garis, '#c9a227');
cek('tampilan bawaan: radius bingkai tetap', kotakLapisan(bawaan, 'bingkai-luar')?.radius, 3);
cek('tampilan bawaan: warna ornamen tetap', motifLapisan(bawaan, 'watermark')?.warna, '#0b5c4f');

const tersembunyi = terapkanTampilanSertifikat(zamrud, {
  bingkai: { ...TAMPILAN_BAWAAN.bingkai, tampil: false },
  ornamen: { ...TAMPILAN_BAWAAN.ornamen, tampil: false },
  tempatTanggal: { ...TAMPILAN_BAWAAN.tempatTanggal },
});
cek('bingkai disembunyikan: luar hilang', tersembunyi.lapisan.some(l => l.id === 'bingkai-luar'), false);
cek('bingkai disembunyikan: dalam hilang', tersembunyi.lapisan.some(l => l.id === 'bingkai-dalam'), false);
cek('ornamen disembunyikan: watermark hilang', tersembunyi.lapisan.some(l => l.id === 'watermark'), false);
cek('ornamen disembunyikan: stempel segel tetap', tersembunyi.lapisan.some(l => l.id === 'segel-bintang'), true);

const warnaTidakSah = terapkanTampilanSertifikat(zamrud, {
  bingkai: { ...TAMPILAN_BAWAAN.bingkai, warna: 'merah' },
  ornamen: { ...TAMPILAN_BAWAAN.ornamen, warna: 'biru' },
  tempatTanggal: { ...TAMPILAN_BAWAAN.tempatTanggal },
});
cek('bingkai: warna tidak sah diabaikan', kotakLapisan(warnaTidakSah, 'bingkai-luar')?.garis, '#c9a227');
cek('ornamen: warna tidak sah diabaikan', motifLapisan(warnaTidakSah, 'watermark')?.warna, '#0b5c4f');

const ujiPekat: SertifikatTemplate = {
  ...zamrud,
  lapisan: zamrud.lapisan.map(lapisan => (
    lapisan.id === 'watermark' && lapisan.tipe === 'motif' ? { ...lapisan, opacity: 0.8 } : lapisan
  )),
};
const pekat = terapkanTampilanSertifikat(ujiPekat, {
  ...TAMPILAN_BAWAAN,
  ornamen: { ...TAMPILAN_BAWAAN.ornamen, kepekatan: 'tegas' },
});
cek('ornamen: kepekatan dibatasi maksimal 1', motifLapisan(pekat, 'watermark')?.opacity, 1);

cek(
  'tampilan: template asli tidak ikut berubah',
  kotakLapisan(zamrud, 'bingkai-luar')?.garis,
  '#c9a227',
);

const navyTampilan = terapkanTampilanSertifikat(navy, tampilanKustom);
cek('navy: bingkai luar mengikuti warna', kotakLapisan(navyTampilan, 'bingkai-luar')?.garis, '#123456');
cek('navy: tebal luar 1.1 × 1.6', kotakLapisan(navyTampilan, 'bingkai-luar')?.tebal, 1.76);
cek('navy: arabesque mengikuti warna', motifLapisan(navyTampilan, 'ornamen-kiri-atas')?.warna, '#abcdef');
cek('navy: arabesque kepekatan 0.4 × 1.5', motifLapisan(navyTampilan, 'ornamen-kiri-atas')?.opacity, 0.6);

const maroonTampilan = terapkanTampilanSertifikat(cariTemplateSertifikat('maroon-ornamen'), tampilanKustom);
cek('maroon: bingkai utama mengikuti warna', kotakLapisan(maroonTampilan, 'bingkai')?.garis, '#123456');
cek(
  'maroon: kerawang ikut disembunyikan',
  terapkanTampilanSertifikat(cariTemplateSertifikat('maroon-ornamen'), {
    ...TAMPILAN_BAWAAN,
    ornamen: { ...TAMPILAN_BAWAAN.ornamen, tampil: false },
  }).lapisan.some(l => l.id === 'kerawang-kiri'),
  false,
);

const teksLapisan = (template: SertifikatTemplate, id: string) => {
  const lapisan = template.lapisan.find(item => item.id === id);
  return lapisan?.tipe === 'teks' ? lapisan : null;
};

for (const template of SERTIFIKAT_TEMPLATES) {
  const keterangan = teksLapisan(template, 'keterangan');
  const penutup = teksLapisan(template, 'penutup');
  const jenis = teksLapisan(template, 'jenis');
  const nama = teksLapisan(template, 'nama');
  if (nama?.hurufBesar) {
    cek(`${template.id}: keterangan 10.5pt baris 26/15.5`, [keterangan?.ukuran, keterangan?.baris], [10.5, 26 / 15.5]);
    cek(`${template.id}: penutup 11.5pt baris 24/17`, [penutup?.ukuran, penutup?.baris], [11.5, 24 / 17]);
    cek(`${template.id}: jenis 14.9pt tebal`, [jenis?.ukuran, jenis?.tebal], [14.9, true]);
    cek(`${template.id}: pembuka 13.6pt`, teksLapisan(template, 'pembuka')?.ukuran, 13.6);
    cek(`${template.id}: judul 44.8pt Cinzel`, [teksLapisan(template, 'judul')?.ukuran, teksLapisan(template, 'judul')?.font], [44.8, 'display']);
    cek(`${template.id}: nama Cormorant Garamond tebal di tengah plat`, [nama.font, nama.tebal, nama.tengahVertikal], ['garamond', true, true]);
    cek(`${template.id}: redaksi Lora, penutup Cormorant miring`, [keterangan?.font, penutup?.font, penutup?.miring], ['lora', 'garamond', true]);
  } else {
    cek(`${template.id}: keterangan 9.5pt baris 1.35`, [keterangan?.ukuran, keterangan?.baris], [9.5, 1.35]);
    cek(`${template.id}: penutup 9.5pt baris 1.35`, [penutup?.ukuran, penutup?.baris], [9.5, 1.35]);
    cek(`${template.id}: jenis 12pt tebal`, [jenis?.ukuran, jenis?.tebal], [12, true]);
    cek(`${template.id}: pembuka 10pt`, teksLapisan(template, 'pembuka')?.ukuran, 10);
  }
}

const dataNama = { ...dataContoh };
const lapisanNamaBlueprint = teksLapisan(cariTemplateSertifikat('zamrud-tradisional'), 'nama')!;
const lapisanNamaScript = teksLapisan(cariTemplateSertifikat('zamrud-emas'), 'nama')!;
cek(
  'nama pendek memakai ukuran penuh plat',
  ukuranLapisanTeks(lapisanNamaBlueprint, dataNama),
  26,
);
cek(
  'nama 24 huruf tetap muat satu baris pada plat (22.6pt)',
  ukuranLapisanTeks(lapisanNamaBlueprint, { ...dataNama, nama: 'Muhammad Abdurrahman Al' }),
  22.6,
);
cek(
  'nama panjang tanpa gelar menyusut agar satu baris (14.7pt)',
  ukuranLapisanTeks(lapisanNamaBlueprint, { ...dataNama, nama: 'Muhammad Abdurrahman Al-Fatih Billah' }),
  14.7,
);
cek(
  'nama + gelar pendek satu baris (14.6pt)',
  ukuranLapisanTeks(lapisanNamaBlueprint, {
    ...dataNama,
    nama: 'Za Ummu Raihan, Amd. Keb., C. Htech, Ctrs.',
  }),
  14.6,
);
cek(
  'nama + gelar panjang satu baris di plat (12.2pt)',
  ukuranLapisanTeks(lapisanNamaBlueprint, {
    ...dataNama,
    nama: 'Muhammad Arifin Siregar, S. Kom, Lc., M. Pd., CPS.',
  }),
  12.2,
);
cek(
  'nama + gelar panjang satu baris pada template script (24pt)',
  ukuranLapisanTeks(lapisanNamaScript, {
    ...dataNama,
    nama: 'Muhammad Arifin Siregar, S. Kom, Lc., M. Pd., CPS.',
  }),
  24,
);
cek(
  'nama kosong tetap memakai ukuran lapisan',
  ukuranLapisanTeks(lapisanNamaBlueprint, { ...dataNama, nama: '   ' }),
  26,
);

/** Tinggi kurva jalur (mm) pada posisi x tertentu, dari sampel segmen kubik. */
const yJalurPadaX = (jalur: LapisanJalur, xTarget: number): number | null => {
  let awal: [number, number] | null = null;
  let hasil: number | null = null;
  for (const gerak of jalur.gerak) {
    if (gerak.op === 'm' || gerak.op === 'l') {
      awal = gerak.koord;
      continue;
    }
    if (gerak.op !== 'c' || !awal) continue;
    const [x1, y1, x2, y2, x3, y3] = gerak.koord;
    for (let i = 0; i <= 400; i++) {
      const t = i / 400;
      const u = 1 - t;
      const x = u ** 3 * awal[0] + 3 * u ** 2 * t * x1 + 3 * u * t ** 2 * x2 + t ** 3 * x3;
      if (Math.abs(x - xTarget) > 0.15) continue;
      const y = u ** 3 * awal[1] + 3 * u ** 2 * t * y1 + 3 * u * t ** 2 * y2 + t ** 3 * y3;
      if (hasil === null || y < hasil) hasil = y;
    }
  }
  return hasil;
};

const zamrudSig = cariTemplateSertifikat('zamrud-tradisional');
const zonaZamrud = zamrudSig.tandaTangan;
const tataZamrud = tataLetakTandaTangan(zonaZamrud);
const ukuranZamrud = ukuranTeksTandaTangan(zonaZamrud);
const bawahNamaZamrud = zonaZamrud.y + tataZamrud.nama
  + ukuranZamrud.nama * (25.4 / 72) * 1.2;
const lengkungBawah = (id: string, cx: number) => {
  const lapisan = zamrudSig.lapisan.find(item => item.id === id);
  return lapisan?.tipe === 'jalur' ? yJalurPadaX(lapisan, cx) : null;
};
const kolomZamrud = kolomTandaTangan(zonaZamrud, 2);
for (const [i, kolom] of kolomZamrud.entries()) {
  const lengkung = lengkungBawah(`lengkung-bawah-${i === 0 ? 'kiri' : 'kanan'}`, kolom.cx);
  cek(
    `zamrud-tradisional: nama kolom ${i + 1} di atas lengkung emas`,
    lengkung !== null && bawahNamaZamrud <= lengkung - 0.5,
    true,
  );
}
const satuZamrud = kolomTandaTangan(zonaZamrud, 1)[0];
const lengkungSatu = lengkungBawah('lengkung-bawah-kanan', satuZamrud.cx);
cek(
  'zamrud-tradisional: satu penanda tangan juga di atas lengkung emas',
  lengkungSatu !== null && bawahNamaZamrud <= lengkungSatu - 0.5,
  true,
);

cek(
  'font bawaan zamrud',
  ukuranFontBawaan(zamrud),
  { nama: 32, keterangan: 9.5, jenis: 12 },
);
cek(
  'font efektif hanya menimpa peran yang diubah',
  ukuranFontEfektif(zamrud, { keterangan: 10 }),
  { nama: 32, keterangan: 10, jenis: 12 },
);
cek('normalisasi: nilai sama dengan bawaan dibuang', normalisasiUkuranFont(zamrud, { keterangan: 9.5 }), {});
cek(
  'normalisasi: nilai dijepit ke rentang',
  normalisasiUkuranFont(zamrud, { nama: 99, keterangan: 1 }),
  { nama: 38, keterangan: 8 },
);
cek('normalisasi: dibulatkan ke 0.5', normalisasiUkuranFont(zamrud, { jenis: 11.26 }), { jenis: 11.5 });
cek(
  'normalisasi: nilai tak sah diabaikan',
  normalisasiUkuranFont(zamrud, { keterangan: Number.NaN } as UkuranFontSertifikat),
  {},
);
cek('tanpa pengaturan: template tidak berubah', terapkanUkuranFont(zamrud, {}), zamrud);
cek('pengaturan kosong: template tidak berubah', terapkanUkuranFont(zamrud, null), zamrud);

for (const template of SERTIFIKAT_TEMPLATES) {
  const maks = terapkanUkuranFont(template, { nama: 38, keterangan: 10.5, jenis: 12 });
  const ket = teksLapisan(maks, 'keterangan');
  const pnt = teksLapisan(maks, 'penutup');
  const jns = teksLapisan(maks, 'jenis');
  const pemisah = maks.lapisan.find(l => l.id === 'pemisah');
  const blueprint = teksLapisan(template, 'nama')?.hurufBesar === true;
  cek(
    `${template.id}: ukuran font maksimum tercapai`,
    [teksLapisan(maks, 'nama')?.ukuran, ket?.ukuran, pnt?.ukuran, jns?.ukuran],
    [38, 10.5, 10.5, 12],
  );
  cek(
    `${template.id}: keterangan maksimum muat dua baris`,
    !!ket && ket.h >= 2 * 10.5 * (25.4 / 72) * (ket.baris ?? 1.22),
    true,
  );
  cek(
    `${template.id}: penutup maksimum muat dua baris`,
    !!pnt && pnt.h >= 2 * 10.5 * (25.4 / 72) * (pnt.baris ?? 1.22),
    true,
  );
  cek(
    `${template.id}: keterangan maksimum tidak menabrak penutup`,
    !!ket && !!pnt && ket.y + ket.h <= pnt.y,
    true,
  );
  cek(
    `${template.id}: penutup maksimum tidak menabrak pemisah`,
    pemisah
      ? !!pnt && pemisah.tipe === 'garis' && pnt.y + pnt.h <= pemisah.y1
      : !!pnt && pnt.y + pnt.h <= maks.tandaTangan.y - 2,
    true,
  );
  const batasBawah = blueprint ? BIDANG_TINGGI_MM : 178.01;
  cek(
    `${template.id}: zona tanda tangan tetap di dalam bidang`,
    maks.tandaTangan.y + maks.tandaTangan.h <= batasBawah,
    true,
  );
  cek(
    `${template.id}: template asli tidak ikut berubah`,
    teksLapisan(template, 'keterangan')?.ukuran,
    ukuranFontBawaan(template).keterangan,
  );
}

const zamrudMaks = terapkanUkuranFont(zamrud, { keterangan: 10.5 });
cek(
  'redaksi membesar menggeser penutup',
  teksLapisan(zamrudMaks, 'penutup')?.y !== teksLapisan(zamrud, 'penutup')?.y,
  true,
);
cek(
  'penutup mengikuti ukuran keterangan',
  teksLapisan(zamrudMaks, 'penutup')?.ukuran,
  10.5,
);
cek(
  'pemisah ikut turun saat redaksi membesar',
  (() => {
    const sebelum = zamrud.lapisan.find(l => l.id === 'pemisah');
    const sesudah = zamrudMaks.lapisan.find(l => l.id === 'pemisah');
    return sebelum?.tipe === 'garis' && sesudah?.tipe === 'garis' && sesudah.y1 > sebelum.y1;
  })(),
  true,
);
cek(
  'segel ikut turun saat redaksi membesar',
  (kotakLapisan(zamrudMaks, 'segel')?.y ?? 0) > (kotakLapisan(zamrud, 'segel')?.y ?? 0),
  true,
);
cek(
  'zona tanda tangan ikut turun saat redaksi membesar',
  (zamrudMaks.tandaTangan.y > zamrud.tandaTangan.y),
  true,
);
const hanyaNama = terapkanUkuranFont(zamrud, { nama: 36 });
cek('hanya nama berubah tidak menggeser zona tanda tangan', hanyaNama.tandaTangan.y, zamrud.tandaTangan.y);
cek('hanya nama berubah tidak mengubah tinggi redaksi', teksLapisan(hanyaNama, 'keterangan')?.h, teksLapisan(zamrud, 'keterangan')?.h);

const zamrudSempit: SertifikatTemplate = {
  ...zamrud,
  tandaTangan: { ...zamrud.tandaTangan, y: 143 },
};
const zamrudJepit = terapkanUkuranFont(zamrudSempit, { keterangan: 10.5 });
cek(
  'geseran dibatasi agar tanda tangan tetap di bidang',
  zamrudJepit.tandaTangan.y + zamrudJepit.tandaTangan.h <= 178.01,
  true,
);
cek(
  'penutup saat dijepit tidak melewati pemisah',
  (() => {
    const pnt = teksLapisan(zamrudJepit, 'penutup');
    const pemisah = zamrudJepit.lapisan.find(l => l.id === 'pemisah');
    return !!pnt && pemisah?.tipe === 'garis' && pnt.y + pnt.h <= pemisah.y1;
  })(),
  true,
);

const zamrudTradisional = cariTemplateSertifikat('zamrud-tradisional');
const sudutZamrud = zamrudTradisional.lapisan.filter(
  lapisan => lapisan.tipe === 'jalur' && lapisan.gradasi,
);
cek('zamrud-tradisional: empat sudut organik bergradasi', sudutZamrud.length, 4);
cek(
  'zamrud-tradisional: gradasi hijau blueprint',
  sudutZamrud.every(lapisan => lapisan.tipe === 'jalur'
    && lapisan.gradasi?.dari === '#0A3A22' && lapisan.gradasi?.ke === '#1C7A4A'),
  true,
);
cek(
  'zamrud-tradisional: empat lengkung emas',
  zamrudTradisional.lapisan.filter(lapisan => lapisan.tipe === 'jalur' && lapisan.garis === '#C9A24B').length,
  4,
);
cek('zamrud-tradisional: latar krem blueprint', zamrudTradisional.latar, '#FBFAF4');

const klasikBingkai = cariTemplateSertifikat('klasik-bingkai');
const polaKlasik = motifLapisan(klasikBingkai, 'pola');
cek(
  'klasik-bingkai: pola bintang besar pudar',
  [polaKlasik?.motif, polaKlasik?.warna, polaKlasik?.opacity],
  ['pola-bintang-besar', '#B8913A', 0.1],
);
cek(
  'klasik-bingkai: bingkai ganda emas-maroon',
  [kotakLapisan(klasikBingkai, 'bingkai-luar')?.garis, kotakLapisan(klasikBingkai, 'bingkai-dalam')?.garis],
  ['#B8913A', '#7A1F2B'],
);
cek(
  'klasik-bingkai: siku sudut berwajik',
  motifLapisan(klasikBingkai, 'ornamen-sudut')?.motif,
  'sudut-hias',
);

const modernMinimal = cariTemplateSertifikat('modern-minimal');
cek(
  'modern-minimal: tanpa bingkai, dua pilar dan segitiga',
  [
    modernMinimal.bingkai,
    modernMinimal.lapisan.filter(lapisan => lapisan.tipe === 'poligon').length,
  ],
  [undefined, 2],
);

cek(
  'modern-minimal: pilar hijau dan dasar emas',
  [
    kotakLapisan(modernMinimal, 'pilar-kiri')?.isi,
    kotakLapisan(modernMinimal, 'dasar-emas')?.isi,
  ],
  ['#12513A', '#C9A24B'],
);

cek('baca ukuran font tanpa localStorage', bacaUkuranFontSertifikat('tanpa-penyimpanan'), null);
simpanUkuranFontSertifikat('tanpa-penyimpanan', { nama: 30 });
cek('simpan ukuran font tanpa localStorage tidak melempar', true, true);

cek(
  'ukuran teks tanda tangan',
  [UKURAN_TEKS_TANDA_TANGAN.tanggal, UKURAN_TEKS_TANDA_TANGAN.jabatan, UKURAN_TEKS_TANDA_TANGAN.nama],
  [9.5, 9.5, 11],
);

const penyimpananUji = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (kunci: string) => penyimpananUji.get(kunci) ?? null,
    setItem: (kunci: string, nilai: string) => penyimpananUji.set(kunci, String(nilai)),
    removeItem: (kunci: string) => penyimpananUji.delete(kunci),
  },
});

localStorage.setItem(`${KUNCI_REDAKSI_SERTIFIKAT}:lama`, JSON.stringify({
  pembuka: 'Diberikan kepada',
  keterangan: 'Atas keikutsertaan dan kontribusi aktif dalam kegiatan',
  jenis: 'sebagai',
}));
cek('redaksi lama dimigrasikan ke paragraf baru', bacaRedaksiSertifikat('lama'), {
  pembuka: 'Diberikan kepada',
  kegiatan: REDAKSI_BAWAAN.kegiatan,
  penutup: REDAKSI_BAWAAN.penutup,
});

localStorage.setItem(`${KUNCI_REDAKSI_SERTIFIKAT}:lama-workshop`, JSON.stringify({
  pembuka: 'Diberikan kepada',
  keterangan: 'Telah mengikuti kegiatan workshop',
  jenis: 'sebagai',
}));
cek('keterangan lama ala panitia diganti paragraf baru', bacaRedaksiSertifikat('lama-workshop'), {
  pembuka: 'Diberikan kepada',
  kegiatan: REDAKSI_BAWAAN.kegiatan,
  penutup: REDAKSI_BAWAAN.penutup,
});

localStorage.setItem(`${KUNCI_REDAKSI_SERTIFIKAT}:pembuka-khusus`, JSON.stringify({
  pembuka: 'Dengan bangga diberikan kepada',
  keterangan: 'Telah mengikuti kegiatan workshop',
  jenis: 'sebagai',
}));
cek('pembuka kustom lama tetap dipertahankan', bacaRedaksiSertifikat('pembuka-khusus'), {
  pembuka: 'Dengan bangga diberikan kepada',
  kegiatan: REDAKSI_BAWAAN.kegiatan,
  penutup: REDAKSI_BAWAAN.penutup,
});

localStorage.setItem(`${KUNCI_REDAKSI_SERTIFIKAT}:khusus`, JSON.stringify({
  pembuka: 'Diberikan kepada',
  kegiatan: 'Dalam kegiatan {{acara}} di {{lokasi}}.',
  penutup: 'Semoga bermanfaat.',
}));
cek('redaksi kustom baru dipertahankan', bacaRedaksiSertifikat('khusus'), {
  pembuka: 'Diberikan kepada',
  kegiatan: 'Dalam kegiatan {{acara}} di {{lokasi}}.',
  penutup: 'Semoga bermanfaat.',
});

localStorage.setItem(`${KUNCI_REDAKSI_SERTIFIKAT}:bawaan-lama`, JSON.stringify({
  pembuka: 'Diberikan kepada',
  kegiatan: 'Dalam kegiatan Pelatihan {{acara}} yang diselenggarakan oleh Ponpes Islamic Centre At-Tauhid Bangka Belitung pada tanggal {{tanggal_acara}}, bertempat di {{lokasi}}.',
  penutup: REDAKSI_BAWAAN.penutup,
}));
cek('kegiatan bawaan lama ikut migrasi ke baris baru', bacaRedaksiSertifikat('bawaan-lama'), {
  pembuka: 'Diberikan kepada',
  kegiatan: REDAKSI_BAWAAN.kegiatan,
  penutup: REDAKSI_BAWAAN.penutup,
});

localStorage.setItem(`${KUNCI_REDAKSI_SERTIFIKAT}:bawaan-dua-baris`, JSON.stringify({
  pembuka: 'Diberikan kepada',
  kegiatan: 'Dalam kegiatan Pelatihan {{acara}} yang diselenggarakan oleh Ponpes Islamic Centre At-Tauhid Bangka Belitung pada tanggal {{tanggal_acara}},\nbertempat di {{lokasi}}.',
  penutup: REDAKSI_BAWAAN.penutup,
}));
cek('kegiatan bawaan dua baris ikut migrasi ke tiga baris', bacaRedaksiSertifikat('bawaan-dua-baris'), {
  pembuka: 'Diberikan kepada',
  kegiatan: REDAKSI_BAWAAN.kegiatan,
  penutup: REDAKSI_BAWAAN.penutup,
});
cek(
  'redaksi bawaan memisahkan klausa penyelenggara satu baris',
  REDAKSI_BAWAAN.kegiatan.split('\n').length,
  3,
);

localStorage.setItem(`${KUNCI_REDAKSI_SERTIFIKAT}:rusak`, JSON.stringify({ lain: true }));
cek('rekaman tak dikenal diabaikan', bacaRedaksiSertifikat('rusak'), null);

// ─── Gambar tanda tangan & stempel ──────────────────────────────────────────
cek('gambar TTD kosong dinormalisasi', normalisasiGambarTtd(null), {
  tandaTangan: [null, null],
  stempel: null,
});
cek(
  'gambar TTD dirapikan, slot ekstra dibuang',
  normalisasiGambarTtd({ tandaTangan: [' a ', '', 'c'], stempel: '  ' } as any),
  { tandaTangan: ['a', null], stempel: null },
);
cek(
  'stempel gambar dipertahankan',
  normalisasiGambarTtd({ tandaTangan: [null, 'kanan'], stempel: ' cap ' }),
  { tandaTangan: [null, 'kanan'], stempel: 'cap' },
);
cek('bawaan gambar TTD kosong', GAMBAR_TTD_KOSONG, { tandaTangan: [null, null], stempel: null });
cek(
  'layer segel dikenali',
  [idSegelSertifikat('segel'), idSegelSertifikat('segel-bintang'), idSegelSertifikat('bingkai-luar')],
  [true, true, false],
);
cek('kotak segel zamrud-emas', kotakSegelSertifikat(zamrud), { x: 128, y: 146, w: 22, h: 22 });
cek('kotak segel maroon-ornamen', kotakSegelSertifikat(maroon), { x: 127.5, y: 148, w: 22, h: 22 });
cek('template tanpa segel', kotakSegelSertifikat(cariTemplateSertifikat('klasik-bingkai')), null);

const diBidangSertifikat = (kotak: { x: number; y: number; w: number; h: number }) =>
  kotak.x >= -0.01 && kotak.y >= -0.01
  && kotak.x + kotak.w <= BIDANG_LEBAR_MM + 0.01
  && kotak.y + kotak.h <= BIDANG_TINGGI_MM + 0.01;

for (const template of SERTIFIKAT_TEMPLATES) {
  const zona = template.tandaTangan;
  const tata = tataLetakTandaTangan(zona);
  const ukuran = ukuranTeksTandaTangan(zona);
  const kolomSatu = kolomTandaTangan(zona, 1);
  const kolomDua = kolomTandaTangan(zona, 2);
  const kotakSatu = kotakTandaTanganSertifikat(zona, kolomSatu[0]);
  const kotakDua = kolomDua.map(kolom => kotakTandaTanganSertifikat(zona, kolom));
  const bawahJabatan = zona.y + tata.jabatan + ukuran.jabatan * (25.4 / 72) * 1.2;
  const batasGaris = zona.y + tata.garis - 1;
  const kotakRapi = (
    kotak: { x: number; y: number; w: number; h: number },
    kolom: { x: number; w: number },
  ) => diBidangSertifikat(kotak)
    && kotak.h > 0
    && kotak.y >= bawahJabatan - 0.02
    && kotak.y + kotak.h <= batasGaris + 0.02
    && kotak.x >= kolom.x - 0.02 && kotak.x + kotak.w <= kolom.x + kolom.w + 0.02;
  cek(`${template.id}: kotak TTD satu penanda rapi di kolomnya`, kotakRapi(kotakSatu, kolomSatu[0]), true);
  cek(
    `${template.id}: kotak TTD dua penanda rapi di kolomnya`,
    kotakDua.every((kotak, i) => kotakRapi(kotak, kolomDua[i])),
    true,
  );
  cek(
    `${template.id}: kotak TTD dua penanda tidak bertumpuk`,
    kotakDua[0].x + kotakDua[0].w <= kotakDua[1].x + 0.01,
    true,
  );
const segel = kotakSegelSertifikat(template);
const stempelSatu = kotakStempelSertifikat(zona, kolomSatu);
const stempelDua = kotakStempelSertifikat(zona, kolomDua);
const tataStempel = tataLetakTandaTangan(zona);
const garisNama = zona.y + tataStempel.nama;
const bertumpuk = (
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
) => Math.min(a.x + a.w, b.x + b.w) > Math.max(a.x, b.x)
  && Math.min(a.y + a.h, b.y + b.h) > Math.max(a.y, b.y);
const sejajarTandaTangan = (
  stempel: { x: number; y: number; w: number; h: number } | null,
  kolom: { cx: number },
) => !!stempel
  && Math.abs(stempel.y + stempel.h - garisNama) <= 0.02
  && Math.abs(stempel.x + stempel.w - (kolom.cx - GESER_KIRI_STEMPEL_MM)) <= 0.02;
cek(
  `${template.id}: kotak stempel tersedia & di dalam bidang`,
  !!stempelSatu && diBidangSertifikat(stempelSatu)
    && !!stempelDua && diBidangSertifikat(stempelDua),
  true,
);
cek(
  `${template.id}: stempel 30 mm menimpa tanda tangan penanda pertama`,
  UKURAN_STEMPEL_MM === 30
    && !!stempelSatu && stempelSatu.w === 30 && stempelSatu.h === 30
    && !!stempelDua && stempelDua.w === 30 && stempelDua.h === 30
    && !!stempelSatu && bertumpuk(stempelSatu, kotakSatu)
    && !!stempelDua && bertumpuk(stempelDua, kotakDua[0]),
  true,
);
cek(
  `${template.id}: stempel naik ke garis nama & sedikit kiri dari tengah kolom`,
  sejajarTandaTangan(stempelSatu, kolomSatu[0])
    && sejajarTandaTangan(stempelDua, kolomDua[0])
    && !!stempelSatu && stempelSatu.y + stempelSatu.h / 2 < kotakSatu.y + kotakSatu.h / 2
    && !!stempelDua && stempelDua.y + stempelDua.h / 2 < kotakDua[0].y + kotakDua[0].h / 2,
  true,
);
  if (segel) {
    cek(
      `${template.id}: stempel overlay tidak lagi memakai kotak segel`,
      !!stempelSatu && (stempelSatu.x !== segel.x || stempelSatu.y !== segel.y),
      true,
    );
  }
}

if (failures > 0) {
  console.error(`\n${failures} cek GAGAL`);
  process.exitCode = 1;
} else {
  console.log('\nsemua cek lolos');
}
