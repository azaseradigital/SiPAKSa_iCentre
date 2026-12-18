/**
 * spmbWaMessage.ts — SATU redaksi pesan WA untuk semua tombol WhatsApp SPMB.
 *
 * Isi modul: `buildPesanWaJadwalTes` (jadwal tes) dan `buildPesanWaKelulusan`
 * (pengumuman hasil seleksi). Keduanya memakai normalisasi nomor, label lembaga,
 * dan penutup yang sama agar wali santri mengenali pesan dari panitia yang sama.
 *
 * Kenapa modul ini ada:
 * Dua fitur kirim WA sebelumnya menyalin sendiri teks pesannya dan hasilnya beda:
 *  - tombol "WA" pada kartu peserta (SpmbManagementPage.handleSendWA) memakai
 *    format ringkas yang membaca `data.tanggalTes` / `data.jamTes` di dalam
 *    `data_json`. Kolom itu sudah mati — verifikasi D1 2026-10-10: 0 dari 131
 *    baris `spmb_students` memilikinya — sehingga pesan yang terkirim selalu
 *    berbunyi "📅 -" dan "⏰ -" tanpa tempat tes.
 *  - tombol 💬 "Lihat draf pesan WA" di tab Jadwal Tes (SpmbJadwalTab
 *    .generatePesanWA) memakai format lengkap yang membaca slot dari tabel
 *    `spmb_jadwal_tes` (hari, jam mulai–selesai, tempat, catatan) ditambah tugas
 *    hafalan dan dokumen persyaratan.
 * Sejak 2026-10-10 kedua tombol memanggil `buildPesanWaJadwalTes` di file ini,
 * jadi wali santri menerima teks yang sama persis dari mana pun panitia menekan
 * tombol. Teksnya identik dengan versi tab (dipilih user sebagai acuan).
 *
 * Catatan isi yang sengaja TIDAK dipindah dari versi ringkas lama: baris
 * "• Tes Matematika Dasar" dan "• Wawancara ortu/wali". Versi slot memakai blok
 * "📋 YANG PERLU DIBAWA" dari tabel dokumen persyaratan.
 */

// ─── Bentuk data minimal (sengaja struktural agar tidak ada import melingkar) ──

import { kelompokLembaga } from './spmbLembaga';

export interface WaPeserta {
  noTes?: string | null;
  lembaga?: string | null;
  lembagaName?: string | null;
  data?: {
    namaSiswa?: string | null;
    alumni?: string | null;
    kontakOrtu?: string | null;
    /** Unit TK tercatat lembaga 'SDITA' di data pendaftar; dua kunci ini yang
     *  membedakan, lihat `kelompokLembaga()` di lib/spmbLembaga.ts. */
    unitId?: string | null;
    unitName?: string | null;
  } | null;
}

export interface WaSlotJadwal {
  id?: string;
  lembaga?: string | null;
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  tempat: string;
  nama_sesi?: string | null;
  catatan?: string | null;
}

export interface WaTugasHafalan {
  lembaga: string;
  tipe_santri: string;
  label: string;
  deskripsi: string;
  aktif: number | boolean;
  urutan?: number;
}

export interface WaDokumenPersyaratan {
  lembaga: string;
  nama_dokumen: string;
  keterangan?: string | null;
  aktif: number | boolean;
  urutan?: number;
}

// ─── Label lembaga & tanggal ──────────────────────────────────────────────────

export const LEMBAGA_WA_LABEL: Record<string, string> = {
  TKTA: 'TK IT At-Tauhid',
  SMPITA: 'SMP IT At-Tauhid',
  SMAITA: 'SMA IT At-Tauhid',
  MTA: 'MTA At-Tauhid',
  SDITA: 'SD IT At-Tauhid',
  PPAK: 'PPAK At-Tauhid',
};

/** Kode lembaga → nama baik untuk pesan. Kode tak dikenal memakai kode apa adanya; kosong → ''. */
export const lembagaWaLabel = (kode?: string | null): string => {
  const key = String(kode ?? '').trim().toUpperCase();
  if (!key) return '';
  return LEMBAGA_WA_LABEL[key] ?? key;
};

/** "2026-10-09" → "Jumat, 09 Oktober 2026" (locale id-ID). */
export const formatTanggalIndonesia = (iso?: string | null): string => {
  if (!iso) return '-';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('id-ID', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
};

const aktif = (v?: number | boolean | null) => Number(v) === 1 || v === true;
const urut = <T extends { urutan?: number }>(rows: T[]) =>
  [...rows].sort((a, b) => Number(a.urutan ?? 0) - Number(b.urutan ?? 0));

// ─── Nomor WhatsApp ───────────────────────────────────────────────────────────

/**
 * Normalisasi nomor kontak ortu menjadi format 62xxx.
 * Mengembalikan null bila terlalu pendek untuk dikirim (dulu versi kartu hanya
 * memanggil alert() dan versi tab menghasilkan tautan wa.me yang cacat).
 */
export const formatNomorWa = (kontak?: string | null): string | null => {
  const digits = String(kontak ?? '').replace(/\D/g, '');
  if (!digits) return null;
  let nomor = digits;
  if (nomor.startsWith('0')) nomor = `62${nomor.slice(1)}`;
  else if (nomor.startsWith('8')) nomor = `62${nomor}`;
  else if (!nomor.startsWith('62')) nomor = `62${nomor}`;
  return nomor.length >= 11 ? nomor : null;
};

/** Tautan wa.me dengan isi pesan ter-encode. null bila nomor tidak valid. */
export const buildWaLink = (kontak: string | null | undefined, pesan: string): string | null => {
  const nomor = formatNomorWa(kontak);
  if (!nomor) return null;
  return `https://wa.me/${nomor}?text=${encodeURIComponent(pesan)}`;
};

// ─── Pengumuman hasil seleksi (kelulusan) ─────────────────────────────────────

export type StatusKelulusanWa = 'LULUS' | 'CADANGAN' | 'TIDAK LULUS';

export interface BuildPesanWaKelulusanParams {
  peserta: WaPeserta;
  /** Nilai `kelulusan` dari D1; 'GAGAL' dilayani sama dengan 'TIDAK LULUS'. */
  kelulusan: string;
  /** Override nama lembaga; default: label dari `peserta.lembaga`. */
  lembagaName?: string;
  tahunAjaran?: string;
}

/**
 * Susun draf pesan WA pengumuman hasil seleksi.
 *
 * Sengaja TIDAK mengulang nominal uang pangkal, link pembayaran, atau nilai tes:
 * angka-angka itu milik Surat Keterangan Lulus (jsPDF di SpmbManagementPage) dan
 * menyalinnya ke sini akan menciptakan sumber kedua yang bisa berbeda — persis
 * bug yang membuat pesan jadwal lama terkirim dengan "📅 -". Pesan ini hanya
 * mengabarkan status + langkah berikutnya, lalu merujuk ke suratnya.
 */
export const buildPesanWaKelulusan = ({
  peserta,
  kelulusan,
  lembagaName,
  tahunAjaran = '2027/2028',
}: BuildPesanWaKelulusanParams): string => {
  const nama = peserta.data?.namaSiswa || '-';
  const noTes = peserta.noTes || '-';
  const lembaga = (lembagaName || lembagaWaLabel(kelompokLembaga(peserta))).trim()
    || 'Pondok Pesantren Islamic Centre At-Tauhid';

  const status = String(kelulusan ?? '').toUpperCase().replace(/[_-]+/g, ' ').trim();
  const pembuka = `Assalamu'alaikum Bapak/Ibu wali dari *${nama}*,

Berdasarkan hasil Seleksi Penerimaan Murid Baru *${lembaga}* Tahun Ajaran ${tahunAjaran}, ananda:

👤 *${nama}*
🔢 No. Tes: *${noTes}*
`;
  const penutup = `\n\n_Jazakallahu khairan._\n*Panitia SPMB ${lembaga}*`;

  if (status === 'LULUS') {
    return `${pembuka}
dinyatakan ✅ *LULUS*.

📌 *LANGKAH BERIKUTNYA*
• Daftar ulang ke Staf Tata Usaha sekolah
• Menyerahkan surat pernyataan dan berkas persyaratan
• Melunasi uang pangkal sesuai ketentuan pada Surat Keterangan Lulus

Surat Keterangan Lulus bisa diminta kepada panitia lewat pesan ini.

Mohon konfirmasi dengan membalas: *SIAP DAFTAR ULANG* atau *BATAL*${penutup}`;
  }

  if (status === 'CADANGAN') {
    return `${pembuka}
dinyatakan ⏳ *CADANGAN (WAITING LIST)*.

📌 *ARTINYA*
Ananda memenuhi syarat seleksi, namun belum masuk daya tampung yang tersedia saat ini. Bila ada peserta lulus yang tidak melakukan daftar ulang, ananda berpeluang naik menurut urutan hasil tes.

Mohon menunggu sampai batas pendaftaran ulang selesai. Konfirmasi kesediaan ananda dengan membalas: *BERMINAT* atau *BATAL*${penutup}`;
  }

  // TIDAK LULUS / GAGAL / nilai kosong — redaksi sengaja halus: ini dibaca orang
  // tua di rumah, bukan panitia. Jangan menyebut nilai, nama penguji, atau peringkat.
  return `${pembuka}
dinyatakan 📋 *BELUM LULUS*.

Kami mengapresiasi semangat dan kerja keras ananda mengikuti tes ini. Daya tampung yang terbatas membuat kami belum dapat menerima seluruh peserta yang ikut seleksi tahun ajaran ini.

📌 Ananda masih dapat mencoba kembali pada kesempatan berikutnya. Silakan hubungi panitia SPMB melalui pesan ini bila ingin mengetahui hasil penilaian ananda secara rinci.

Terima kasih atas kepercayaan Bapak/Ibu kepada *${lembaga}*. Semoga ananda tetap semangat${penutup}`;
};

// ─── Generator pesan ──────────────────────────────────────────────────────────

export interface BuildPesanWaParams {
  peserta: WaPeserta;
  slot: WaSlotJadwal;
  tugasHafalan?: WaTugasHafalan[];
  dokumenPersyaratan?: WaDokumenPersyaratan[];
  /** Override nama lembaga; default: label dari `peserta.lembaga`. */
  lembagaName?: string;
}

/**
 * Susun draf pesan WA jadwal tes. Isi tugas hafalan & dokumen mengikuti lembaga
 * dan status alumni/non-alumni pendaftar, persis seperti yang dipakai tab Jadwal.
 */
export const buildPesanWaJadwalTes = ({
  peserta,
  slot,
  tugasHafalan = [],
  dokumenPersyaratan = [],
  lembagaName,
}: BuildPesanWaParams): string => {
  const nama = peserta.data?.namaSiswa || '-';
  const noTes = peserta.noTes || '-';
  const isAlumni = String(peserta.data?.alumni ?? '').toUpperCase() === 'YA';
  // Nama yang dibaca orang tua mengikuti kelompok calon (TK = "TK IT At-Tauhid"),
  // sementara tugas hafalan & berkas masih memakai `peserta.lembaga` karena TK
  // menumpang baris konfigurasinya SDITA. Nilai LEMBAGA_WA_LABEL sudah berakhir
  // dengan "At-Tauhid" — jangan ditempel kata itu lagi di template.
  const lembaga = (lembagaName || lembagaWaLabel(kelompokLembaga(peserta))).trim()
    || 'Pondok Pesantren Islamic Centre At-Tauhid';

  const tugasAktif = urut(
    (tugasHafalan || []).filter(t =>
      t.lembaga === peserta.lembaga && t.tipe_santri === (isAlumni ? 'alumni' : 'non_alumni') && aktif(t.aktif)
    )
  );
  const dokumenAktif = urut(
    (dokumenPersyaratan || []).filter(d => d.lembaga === peserta.lembaga && aktif(d.aktif))
  );

  let tugasStr = '';
  if (tugasAktif.length > 0) {
    tugasStr = `\n📖 *TUGAS HAFALAN*\n`;
    tugasStr += isAlumni ? `_(Calon santri Alumni)_\n` : `_(Calon santri Non-Alumni)_\n`;
    tugasAktif.forEach(t => {
      tugasStr += `• *${t.label}*: ${t.deskripsi}\n`;
    });
  }

  const dokumenStr = dokumenAktif.length > 0
    ? `\n📋 *YANG PERLU DIBAWA*\n` + dokumenAktif.map(d => `• ${d.nama_dokumen}${d.keterangan ? ` _(${d.keterangan})_` : ''}`).join('\n')
    : '';

  const catatan = slot.catatan ? `\n📌 *Catatan*: ${slot.catatan}\n` : '';

  return `Assalamu'alaikum Bapak/Ibu wali dari *${nama}*,

Kami dari *${lembaga}* menyampaikan jadwal Tes Masuk:

📋 *JADWAL TES*
📅 Hari/Tgl  : ${formatTanggalIndonesia(slot.tanggal)}
⏰ Waktu     : ${slot.jam_mulai} – ${slot.jam_selesai} WIB
📍 Tempat    : ${slot.tempat}
🔢 No. Tes   : *${noTes}*
${catatan}${tugasStr}${dokumenStr}

⚠️ Mohon hadir *15 menit sebelum* waktu tes.
Konfirmasi kehadiran dengan membalas pesan ini: *HADIR* atau *TIDAK HADIR*.

_Jazakallahu khairan._
*Panitia SPMB ${lembaga}*`;
};
