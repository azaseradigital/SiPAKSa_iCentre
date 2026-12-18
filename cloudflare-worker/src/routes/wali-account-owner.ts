/**
 * Penentuan akun wali yang sudah ada untuk satu keluarga.
 *
 * Akun wali dibuat dari data satu anak, sehingga email akunnya berbentuk
 * {id_santri|NIS|NISN|NIK}@ortu.icentre.id (warisan lama bisa memakai no. HP).
 * Ketika wali masuk memakai data anak lain dalam keluarga yang sama, kata sandi
 * bawaan akun (tanggal lahir anak pemilik) tidak cocok. Fungsi di sini mencari
 * anak pemilik akun agar pesan bantuan bisa menyebut identitas yang benar, bukan
 * menebak "anak pertama".
 */

export interface AnakKeluarga {
  id?: unknown;
  nama?: unknown;
  id_santri?: unknown;
  nis?: unknown;
  nisn?: unknown;
  nik?: unknown;
}

export interface AkunWaliTertaut {
  email: string;
  uid: string;
}

const bersih = (v: unknown): string =>
  String(v ?? '').trim().replace(/[^a-zA-Z0-9]/g, '').toLowerCase();

function kunciAnak(anak: AnakKeluarga): Set<string> {
  const keys = new Set<string>();
  for (const nilai of [anak.id, anak.id_santri, anak.nis, anak.nisn, anak.nik]) {
    const kunci = bersih(nilai);
    if (kunci) keys.add(kunci);
  }
  return keys;
}

/**
 * Pasangkan akun dengan anak yang identitasnya menjadi bagian lokal email akun.
 * Urutan `keluarga` menentukan prioritas: kirim anak yang datanya baru diketik
 * lebih dulu, lalu saudaranya. Mengembalikan null bila tidak ada yang cocok
 * (mis. akun lama berbasis nomor HP yang tidak terikat ke satu anak).
 */
export function pilihAkunPemilik(
  keluarga: AnakKeluarga[],
  akun: AkunWaliTertaut[]
): { akun: AkunWaliTertaut; anak: AnakKeluarga } | null {
  for (const kandidat of akun) {
    const lokal = bersih(String(kandidat.email || '').split('@')[0]);
    if (!lokal || !kandidat.uid) continue;
    const anak = keluarga.find((baris) => kunciAnak(baris).has(lokal));
    if (anak) return { akun: kandidat, anak };
  }
  return null;
}

/** Akun @ortu.icentre.id pertama — dipakai bila pemilik per anak tidak terdeteksi. */
export function akunUtamaWali(akun: AkunWaliTertaut[]): AkunWaliTertaut | null {
  return (
    akun.find(
      (kandidat) =>
        Boolean(kandidat.uid) &&
        String(kandidat.email || '').toLowerCase().endsWith('@ortu.icentre.id')
    ) || null
  );
}

/**
 * Pilih akun yang dipakai untuk custom token login manual wali.
 * Urutan: akun @ortu milik anak yang diketik → akun @ortu utama → akun tertaut
 * mana pun (termasuk akun Google) yang pemiliknya cocok → akun tertaut pertama.
 * Akun Google ikut dipakai agar login ID Santri + TTL tetap jalan setelah
 * keluarga pernah menautkan akun Google.
 */
export function pilihAkunLoginWali(
  keluarga: AnakKeluarga[],
  akunTertaut: AkunWaliTertaut[]
): { akun: AkunWaliTertaut; anak: AnakKeluarga | null } | null {
  const akunOrtu = akunTertaut.filter((a) =>
    String(a.email || '').toLowerCase().endsWith('@ortu.icentre.id')
  );
  const pemilikOrtu = pilihAkunPemilik(keluarga, akunOrtu);
  if (pemilikOrtu) return pemilikOrtu;
  const utama = akunUtamaWali(akunOrtu);
  if (utama) return { akun: utama, anak: null };
  const pemilikLain = pilihAkunPemilik(keluarga, akunTertaut);
  if (pemilikLain) return pemilikLain;
  const pertama = akunTertaut.find((a) => Boolean(a.uid)) || null;
  return pertama ? { akun: pertama, anak: null } : null;
}
