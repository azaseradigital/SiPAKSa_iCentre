/**
 * Cek: simpan tugas liburan mengganti dokumen hari utuh (PUT), bukan PATCH
 * deep-merge yang mempertahankan sesi tilawah/murojaah yang sudah dihapus.
 * Jalankan: npm run check:holiday-save
 */
import {
  SESI_KEYS,
  buildHolidayDayPayload,
  applyHolidayUpdates,
  makeTilawahSesiRecord,
  resetTilawahSesiItem,
  sesiQuranTerisi,
} from '@/utils/holidayTaskSave';

type Panggilan = { url: string; method: string; body?: string };
const panggilan: Panggilan[] = [];

(globalThis as any).fetch = async (url: string, init: any = {}) => {
  const method = String(init.method || 'GET').toUpperCase();
  panggilan.push({ url: String(url), method, body: init.body ? String(init.body) : undefined });
  return new Response(JSON.stringify({ ok: true, data: {} }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};

let gagal = 0;
const cek = (label: string, kondisi: boolean) => {
  if (kondisi) {
    console.log(`ok    ${label}`);
  } else {
    gagal += 1;
    console.error(`FAIL  ${label}`);
  }
};

const reset = () => { panggilan.length = 0; };

const dasarInput = () => ({
  sholat: { subuh: true, dhuhr: false, asr: false, maghrib: false, isya: false },
  tilawahSesi: makeTilawahSesiRecord(),
  murojaahSesi: {} as Record<string, any>,
  ziyadah: { juz: '', surat: '' },
  membantOrangTua: false,
  dzikirPagi: false,
  dzikirSore: false,
  verifiedByParent: false,
  verifiedByGuru: false,
  catatan: '',
  updatedAt: '2026-12-19T00:00:00.000Z',
  updatedBy: 'guru@contoh.id',
});

async function main() {
  // ── sesi yang dihapus (item kosong) tidak ikut dokumen ───────────────────────
  const input = dasarInput();
  input.tilawahSesi.subuh = {
    ...resetTilawahSesiItem('subuh'),
    juz: '30',
    surat: "Al-Qari'ah",
    awalAyat: '1',
    akhirAyat: '5',
    awalHalaman: '604',
    akhirHalaman: '604',
  };
  input.tilawahSesi.dhuha = resetTilawahSesiItem('dhuha');

  const payload = buildHolidayDayPayload(input);
  cek('sesi terisi ikut tersimpan', !!payload.tilawahSesi.subuh && payload.tilawahSesi.subuh.surat === "Al-Qari'ah");
  cek('sesi kosong (terhapus) tidak ikut', !('dhuha' in payload.tilawahSesi));
  cek('hanya sesi terisi yang tersisa', Object.keys(payload.tilawahSesi).length === 1);
  cek('field lama tilawah dikosongkan agar fallback tidak menghidupkan sesi', payload.tilawah.juz === '' && payload.tilawah.surat === '');
  cek('field lama murojaah dikosongkan', payload.murojaah.juz === '' && payload.murojaah.surat === '');
  cek('sesi murojaah kosong menjadi objek kosong', Object.keys(payload.murojaahSesi).length === 0);

  // ── semua sesi dihapus → tilawahSesi kosong ─────────────────────────────────
  const kosong = dasarInput();
  SESI_KEYS.forEach(k => {
    kosong.tilawahSesi[k] = resetTilawahSesiItem(k);
  });
  const payloadKosong = buildHolidayDayPayload(kosong);
  cek('semua sesi dihapus: tilawahSesi kosong', Object.keys(payloadKosong.tilawahSesi).length === 0);
  cek('sesiQuranTerisi false untuk record kosong', !sesiQuranTerisi(payloadKosong.tilawahSesi));
  cek('sesiQuranTerisi true untuk sesi terisi', sesiQuranTerisi(payload.tilawahSesi));

  // ── penulisan memakai PUT (ganti dokumen), bukan PATCH ───────────────────────
  reset();
  await applyHolidayUpdates({
    'holiday_tasks/01.02.003/2026-12/05': payloadKosong,
  });
  const tulis = panggilan[0];
  const tulisUrl = tulis ? decodeURIComponent(tulis.url) : '';
  cek('nilai hari dikirim dengan PUT', tulis?.method === 'PUT');
  cek('tidak ada PATCH untuk simpan hari', !panggilan.some(p => p.method === 'PATCH'));
  cek(
    'PUT ke dokumen hari yang benar',
    tulisUrl.includes('/api/docs/holiday_tasks/01.02.003/2026-12/05'),
  );
  const body = tulis?.body ? JSON.parse(tulis.body) : null;
  cek('body PUT memuat seluruh dokumen hari', !!body && typeof body.sholat === 'object' && typeof body.tilawahSesi === 'object');
  cek('body PUT tidak membawa sesi yang dihapus', !!body && Object.keys(body.tilawahSesi).length === 0);

  // ── null tetap menghapus dokumen ─────────────────────────────────────────────
  reset();
  await applyHolidayUpdates({
    'holiday_tasks/01.02.003/2026-12/06': null,
  });
  const hapus = panggilan[0];
  cek('nilai null mengirim DELETE', hapus?.method === 'DELETE');
  cek(
    'DELETE ke dokumen hari yang benar',
    !!hapus && decodeURIComponent(hapus.url).includes('/api/docs/holiday_tasks/01.02.003/2026-12/06'),
  );

  if (gagal > 0) {
    console.error(`\n${gagal} cek gagal`);
    process.exitCode = 1;
  } else {
    console.log('\nSemua cek simpan tugas liburan lolos');
  }
}

void main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
