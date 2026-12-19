// ─── Env bindings ────────────────────────────────────────────────────────────
export interface Env {
  DB: D1Database;
  // Bucket berkas (R2 `sipaksa-files`). Opsional: selagi R2 belum diaktifkan
  // pada akun, arsip surat memakai Cloudinary `raw` sebagai gantinya —
  // lihat routes/surat-storage.ts. Cukup uncomment [[r2_buckets]] di
  // wrangler.toml untuk berpindah, tanpa mengubah kode.
  FILES?: R2Bucket;
  ENVIRONMENT: string;
  ALLOWED_ORIGINS: string;
  HIJRAH_TOKEN?: string;                 // Secret token integrasi Hijrah API
  FIREBASE_SERVICE_ACCOUNT_KEY?: string; // JSON string dari Firebase service account
  API_SECRET_KEY?: string;               // Optional internal key
  // Cloudinary — dipakai server-side untuk menandatangani upload.
  // Sengaja TIDAK pernah dikirim ke browser (lihat routes/cloudinary.ts).
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_API_KEY?: string;
  CLOUDINARY_API_SECRET?: string;       // SECRET — wajib via `wrangler secret put`
  // Gemini — dipakai server-side oleh /api/ai/gemini (lihat routes/gemini.ts).
  // Sengaja TIDAK dikirim ke browser; dulu ada di VITE_GEMINI_API_KEY (bocor).
  GEMINI_API_KEY?: string;              // SECRET — wajib via `wrangler secret put`
  // SSO Mootaba'ah — JSON service account Firebase project `mootabaah`. Hanya
  // dipakai server untuk mencetak custom token di /api/sso/mootabaah (routes/sso.ts);
  // tidak pernah dikirim ke browser.
  MOOTABAAH_FIREBASE_SERVICE_ACCOUNT_KEY?: string;  // SECRET — via `wrangler secret put`
  // Mootaba'ah API — dibaca cron snapshot keaktifan guru tahfizh
  // (routes/tahfizh-keaktifan.ts). URL default sudah benar; key sama dengan
  // VITE_MOOTABAAH_API_KEY yang dipakai browser, jadi bukan rahasia baru.
  MOOTABAAH_API_URL?: string;
  MOOTABAAH_API_KEY?: string;
  // Kunci baca khusus admin Mootaba'ah (internal pesantren): `x-api-key` yang
  // hanya membuka GET data santri dengan tambahan 7 kolom kependudukan/kontak.
  // Terpisah dari API_SECRET_KEY (yang juga dipegang Hijrah) agar tidak melebar.
  MOOTABAAH_READ_KEY?: string;           // SECRET — via `wrangler secret put`
  // RustBase — cermin satu arah D1 `students` → project SiPAKSa (`santri`).
  // URL boleh di [vars]; service key HANYA secret lewat `wrangler secret put`.
  RUSTBASE_URL?: string;
  RUSTBASE_SERVICE_KEY?: string;         // SECRET — via `wrangler secret put RUSTBASE_SERVICE_KEY`
}

// ─── Domain types ─────────────────────────────────────────────────────────────
export interface SesiUjian {
  id: string;
  santri_id?: string | null;
  santri_name: string;
  kelas?: string | null;
  tingkat?: string | null;
  juz: number;
  tipe_ujian?: string | null;
  marhalah?: string | null;
  paket?: number;
  generated_at: string;
  locked_at: string;
  selesai_at?: string | null;
  durasi_detik?: number | null;
  status: 'aktif' | 'selesai' | 'dibatalkan';
  total_skor?: number | null;
  nilai_hafalan?: number | null;
  nilai_tajwid?: number | null;
  rata_rata?: number | null;
  keterangan?: 'lulus' | 'tidak_lulus' | null;
  examiner_name?: string | null;
  penguji?: string | null;
  soal: SoalGenerated[];
  tajwid?: TajwidResult | null;
  audit_log?: AuditLog | null;
  surah_names?: string[] | null;
  materi_display?: string | null;
  catatan?: string | null;
  deleted?: boolean;
  deleted_at?: string | null;
  deleted_by?: string | null;
  restored_at?: string | null;
  restored_by?: string | null;
  progress_errors?: Record<string, { kr: number; ks: number; kb: number }> | null;
  progress_question_index?: number | null;
  progress_timer?: number | null;
  progress_saved_at?: string | null;
}

export interface SoalGenerated {
  id: string;
  tipe: string;
  pertanyaan: string;
  tampil: string;
  info: string;
  jawaban_ref: string;
  jawaban_info: string;
  level: string;
  source_id: string | number;
  skor?: number;
  maxScore?: number;
  kr?: number;
  ks?: number;
  kb?: number;
  nomor_surah?: number;
  nomor_ayat?: number;
  halaman?: number;
  juz?: number;
}

export interface TajwidResult {
  assessments?: Record<string, string>;
  makhraj?: number;
  sifat?: number;
  ghunnah?: number;
  mad?: number;
  total: number;
}

export interface AuditLog {
  timestamp: string;
  santri_id?: string | null;
  santri_name: string;
  juz: number;
  paket_dipilih: number;
  paket_rekomendasi?: number | null;
  alasan_rekomendasi?: string | null;
  sesuai_rekomendasi: boolean;
  warning?: string | null;
}

// Re-export Student type from routes (untuk konsistensi)
export type { Student } from './routes/students';

export interface BankSoalItem {
  id: string;
  juz: number;
  surah: string;
  nomor_surah: number;
  nomor_ayat: number;
  halaman: number;
  teks_ayat: string;
  potongan_tengah: string;
  level: 'mudah' | 'sedang' | 'sulit';
  created_at?: string;
}

// ─── API response helpers ─────────────────────────────────────────────────────
export interface ApiSuccess<T = unknown> {
  ok: true;
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiError {
  ok: false;
  error: string;
  code?: number;
}

export type ApiResponse<T = unknown> = ApiSuccess<T> | ApiError;
