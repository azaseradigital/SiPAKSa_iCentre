/**
 * Resolusi kunci tautan wali → santri kanonik (`students.id`).
 *
 * Profil `users` menyimpan tautan anak dalam bentuk campuran warisan: `students.id`
 * asli, `id_santri` bertitik, NIS/NISN, NIK polos, atau berawalan `nis_`/`nik_`.
 * Halaman klien yang membandingkan kunci mentah dengan `students.id` saja
 * menampilkan "Santri Belum Terhubung" untuk akun lama, padahal Worker sudah
 * mengizinkan login dan membaca anaknya. Helper ini menormalkan kedua sisi dengan
 * aturan yang sama seperti gerbang baca Worker (`idSantriMilikAkun`).
 */

export interface IdentitasSantri {
  id?: unknown;
  id_santri?: unknown;
  nis?: unknown;
  nisn?: unknown;
  nik?: unknown;
}

export function bersihkanKunci(value: unknown): string {
  return String(value ?? '').trim().replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
}

/**
 * Varian kunci bersih yang mungkin dipakai satu kunci tautan profil: apa adanya
 * dan tanpa prefiks `nis_`/`nik_`. Sisa impor `null`/`undefined` diabaikan agar
 * satu profil tidak mengklaim seluruh daftar santri.
 */
export function varianKunciTautan(value: unknown): string[] {
  const mentah = String(value ?? '').trim();
  if (!mentah) return [];
  const tanpaPrefiks = mentah.replace(/^(nis|nik)_/i, '');
  return Array.from(new Set([bersihkanKunci(mentah), bersihkanKunci(tanpaPrefiks)])).filter(
    (kunci) => kunci.length >= 3 && kunci !== 'null' && kunci !== 'undefined'
  );
}

function kunciIdentitas(santri: IdentitasSantri): Set<string> {
  const kunci = new Set<string>();
  for (const nilai of [santri.id, santri.id_santri, santri.nis, santri.nisn, santri.nik]) {
    for (const varian of varianKunciTautan(nilai)) kunci.add(varian);
  }
  return kunci;
}

/** True bila kunci tautan profil merujuk ke santri ini (id/NIS/NISN/NIK). */
export function cocokKunciSantri(kunci: unknown, santri: IdentitasSantri): boolean {
  const dicari = varianKunciTautan(kunci);
  if (dicari.length === 0) return false;
  const dimiliki = kunciIdentitas(santri);
  return dicari.some((k) => dimiliki.has(k));
}

/**
 * Santri yang tertaut oleh daftar kunci profil. Urutan mengikuti urutan kunci
 * (anak yang tersimpan lebih dulu tetap lebih dulu) dan duplikat dibuang.
 */
export function siswaTertaut<T extends IdentitasSantri>(kunciProfil: unknown[], siswa: T[]): T[] {
  const hasil: T[] = [];
  const sudah = new Set<string>();
  for (const kunci of kunciProfil || []) {
    for (const s of siswa || []) {
      const id = String(s.id ?? '');
      if (!id || sudah.has(id)) continue;
      if (cocokKunciSantri(kunci, s)) {
        hasil.push(s);
        sudah.add(id);
      }
    }
  }
  return hasil;
}

/**
 * Susun ulang kunci profil saat disimpan kembali: id kanonik hasil resolusi lebih
 * dulu, kunci mentah yang belum bisa diresolusi tetap dipertahankan supaya tautan
 * anak lain tidak hilang.
 */
export function susunKunciTertaut(kunciProfil: unknown[], tertaut: IdentitasSantri[]): string[] {
  const kanonik = tertaut.map((s) => String(s.id ?? '').trim()).filter(Boolean);
  const sisa = (kunciProfil || [])
    .map((k) => String(k ?? '').trim())
    .filter((k) => k && !tertaut.some((s) => cocokKunciSantri(k, s)));
  return Array.from(new Set([...kanonik, ...sisa]));
}
