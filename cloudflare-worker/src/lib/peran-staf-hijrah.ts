/**
 * lib/peran-staf-hijrah.ts
 *
 * Menentukan `role` & `position` baris `authorized_staff` saat sinkronisasi
 * staf dari Hijrah. Satu orang bisa memegang dua amanah — Wali Kelas dan
 * Guru Tahfizh. Penugasan halaqah (`assigned_halaqah_id/_ids_json`) adalah
 * bukti amanah tahfizh dan tidak disentuh sinkronisasi, jadi jabatan Hijrah
 * (mis. "Wali Kelas") tidak boleh menghapus penanda guru_tahfidz dari staf
 * yang masih memegang halaqah. `position` tetap mengikuti jabatan Hijrah;
 * `role` menyimpan guru_tahfidz agar akses/menu tahfizh tidak hilang
 * (authRole menggabungkan role direktori + position menjadi daftar roles).
 */

export const ROLE_ISTIMEWA_HIJRAH = [
  'admin',
  'super_admin',
  'superadmin',
  'tu',
  'tata_usaha',
  'tata usaha',
  'kepala_sekolah',
  'kepala sekolah',
];

export interface PeranStaf {
  position: string;
  role: string;
}

export interface BarisStafHijrah {
  role?: string | null;
  position?: string | null;
  assigned_halaqah_id?: string | null;
  assigned_halaqah_name?: string | null;
  assigned_halaqah_ids_json?: unknown;
}

export function punyaPenugasanHalaqah(baris: BarisStafHijrah | null | undefined): boolean {
  if (!baris) return false;
  if (String(baris.assigned_halaqah_id ?? '').trim()) return true;
  if (String(baris.assigned_halaqah_name ?? '').trim()) return true;
  const mentah = baris.assigned_halaqah_ids_json;
  if (mentah == null || mentah === '') return false;
  let parsed: unknown = mentah;
  if (typeof mentah === 'string') {
    try {
      parsed = JSON.parse(mentah);
    } catch {
      return false;
    }
  }
  if (Array.isArray(parsed)) {
    return parsed.some((id) => String(id ?? '').trim().length > 0);
  }
  if (parsed && typeof parsed === 'object') {
    return Object.values(parsed as Record<string, unknown>).some(
      (id) => String(id ?? '').trim().length > 0
    );
  }
  return false;
}

export function peranDariJabatanHijrah(jabatanRaw: unknown): PeranStaf {
  const jabatan = String(jabatanRaw ?? '').trim();
  const jLower = jabatan.toLowerCase();
  let position = 'Guru';
  let role = 'guru';

  if (jLower.includes('tahfidz') || jLower.includes('tahfizh')) {
    position = 'Guru Tahfizh';
    role = 'guru_tahfidz';
  } else if (jLower.includes('wali kelas')) {
    position = 'Wali Kelas';
    role = 'wali_kelas';
  } else if (jLower.includes('kepala')) {
    position = 'Kepala Sekolah';
    role = 'kepala_sekolah';
  } else if (jLower.includes('musyrif')) {
    position = 'Musyrif';
    role = 'musyrif';
  } else if (jLower.includes('tu') || jLower.includes('tata usaha') || jLower.includes('administrasi')) {
    position = 'TU';
    role = 'tu';
  } else if (jLower.includes('kurikulum')) {
    position = 'Kurikulum';
    role = 'kurikulum';
  } else if (jLower.includes('kesiswaan')) {
    position = 'Kesiswaan';
    role = 'kesiswaan';
  } else if (jabatan && jabatan !== '-') {
    position = jabatan;
  }

  return { position, role };
}

export function resolusiPeranStafHijrah(
  peranHijrah: PeranStaf,
  barisLama: BarisStafHijrah | null | undefined
): PeranStaf {
  const roleLama = String(barisLama?.role ?? '');
  const roleLamaLower = roleLama.toLowerCase().trim();

  if (ROLE_ISTIMEWA_HIJRAH.includes(roleLamaLower)) {
    return {
      position: String(barisLama?.position || peranHijrah.position),
      role: roleLama || peranHijrah.role,
    };
  }

  // Wali Kelas / guru biasa yang masih memegang halaqah tetap membawa role
  // guru_tahfidz. Musyrif dan guru_tahfidz dari Hijrah dipertahankan apa adanya.
  if (
    punyaPenugasanHalaqah(barisLama) &&
    peranHijrah.role !== 'guru_tahfidz' &&
    peranHijrah.role !== 'musyrif'
  ) {
    return { position: peranHijrah.position, role: 'guru_tahfidz' };
  }

  return { ...peranHijrah };
}
