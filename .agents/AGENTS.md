# Custom Rules

## Project Map
- Root application: React 18 + TypeScript + Vite with Firebase Auth, Firestore, Realtime Database, and Storage.
- Production frontend deployment targets Cloudflare Pages via the root `npm run deploy` script. Do not use `firebase deploy` or treat Firebase Hosting as the deployment target unless the user explicitly requests a legacy deployment.
- Keep route ownership in [src/App.tsx](../src/App.tsx); pages/features belong in [src/pages/](../src/pages/), shared UI and guards in [src/components/](../src/components/), auth/global state in [src/contexts/](../src/contexts/), and domain access in [src/services/](../src/services/) or [src/integrations/](../src/integrations/).
- [cloudflare-worker/](../cloudflare-worker/) is a separate Wrangler + D1 backend. [laporan-koordinator-musyrif/](../laporan-koordinator-musyrif/) is a separate React/Vite app. [sipelta/](../sipelta/) is a separate vanilla HTML/JavaScript + Supabase app. Do not mix their data or configuration with the root Firebase app.
- Treat [README.md](../README.md) as a starter placeholder; use the linked project documentation below for operational details.

## Development Checks
- Root: `npm run dev`, `npm run build`, `npm run lint`, and `npm run preview`.
- Cloudflare Worker: `cd cloudflare-worker`, then use the commands documented in [cloudflare-worker/DEPLOY.md](../cloudflare-worker/DEPLOY.md).
- Musyrif app: `cd laporan-koordinator-musyrif`, then use its `dev`, `build`, `lint`, and `preview` scripts.
- There is no root test script or configured Jest/Vitest/Playwright runner. Use the narrowest available build/lint check and document manual verification; do not claim a full test suite passed.
- TypeScript is intentionally permissive in the root app. A successful build does not prove strict type safety.

## Change Safety
- Before fixing a regression, search [CHANGELOG_FIXES.md](../CHANGELOG_FIXES.md) for the symptom or component and read the matching entry only.
- Before changing permissions, inspect the existing route guards (`ProtectedRoute`, `AdminRoute`, `SuperAdminRoute`, and `AdaptiveLayout`) and preserve the established RBAC flow.
- Avoid adding Firebase realtime listeners for data that only needs a one-time read. Follow [FIREBASE_OPTIMIZATION_README.md](../FIREBASE_OPTIMIZATION_README.md) and the listener audit.
- Destructive data operations must preserve backup, confirmation, audit-log, and RBAC behavior described in [SECURITY_IMPLEMENTATION_GUIDE.md](../SECURITY_IMPLEMENTATION_GUIDE.md).
- Never commit credentials, service-account exports, or fallback service keys. Treat existing credential-like files as sensitive and verify whether a requested change exposes them.

## Project References
- [PERBEDAAN_SIPAKSA_vs_SIPELTA.md](../PERBEDAAN_SIPAKSA_vs_SIPELTA.md) explains the product boundary.
- [SIPAKSA_ROLE_SYSTEM.md](../SIPAKSA_ROLE_SYSTEM.md) defines roles and access expectations.
- [PANDUAN_DEPLOYMENT_PTK.md](../PANDUAN_DEPLOYMENT_PTK.md) covers the root deployment workflow.

## Zipping Project Files
Gunakan `npm run zip` (`node scripts/zip-dist.cjs`) untuk membuat `dist.zip`. Skrip ini memastikan seluruh path dalam arsip ZIP menggunakan separator forward slash (`/`) standar UNIX. Hindari PowerShell `Compress-Archive` bawaan Windows karena menulis separator backslash (`\`) yang menyebabkan Cloudflare Pages gagal mengenali folder `assets/` dan merespons MIME type `text/html` (404 fallback). Jika terpaksa menggunakan `Compress-Archive`, ALWAYS gunakan `\*` untuk source path (misal: `Compress-Archive -Path dist\* -DestinationPath dist.zip -Force`).

## Daftar Lembaga Resmi Ponpes Islamic Centre At-Tauhid
Sistem memiliki 4 Lembaga resmi (PPAK BUKAN lembaga, melainkan program pembinaan Al-Qur'an keluarga):
1. **MTA** : **Manzhumah Takhoshush Al-Qur'an At-Tauhid** (MTA At-Tauhid)
2. **SDITA** : **SD Islam Tahfizh Al-Qur'an At-Tauhid** (SDITA At-Tauhid)
3. **SMPITA** : **SMP Islam Tahfizh Al-Qur'an At-Tauhid** (SMPITA At-Tauhid)
4. **SMAITA** : **SMA Islam Tahfizh Al-Qur'an At-Tauhid** (SMAITA At-Tauhid)

*Catatan Penting:* 
- Singkatan "ITA" adalah kepanjangan dari **"Islam Tahfizh Al-Qur'an"** (BUKAN Islam Terpadu).
- Singkatan "MTA" adalah **"Manzhumah Takhoshush Al-Qur'an"** (BUKAN Madrasah dan BUKAN Tahfizh).
- **PPAK** adalah program khusus Wali Santri (Pembinaan Al-Qur'an Keluarga), bukan lembaga/jenjang sekolah.
- **Kurikulum MTA**: Wajib 30 Juz (6 Tahun), berurutan **MUNDUR PENUH dari Juz 30 ke Juz 1 dan berakhir di QS. Al-Fatihah** (berbeda dengan SDITA, SMPITA, SMAITA yang 5 Juz).

## Penanganan Nama Guru Tahfizh & Asatidzah (GELAR WAJIB DIPERTAHANKAN)
- **ATURAN MUTLAK**: Guru dan Asatidzah mengedit nama resmi mereka masing-masing di sistem, termasuk gelar akademik (seperti `S.Pd.`, `M.Pd.`, `S.Kom.`, `A.Md.`, `S.Ag.`, `S.E.`, `S.M.`, `Lc.`, dll.) maupun gelar kehormatan lainnya.
- **DILARANG KERAS** menghapus, memotong, memfilter, atau menghilangkan gelar dari nama guru (`cleanTeacherName` atau regex gelar tidak boleh mengganti/menimpa nama guru yang disimpan atau dikirim ke Mootabaah / database lain).
- Nama yang disimpan, ditampilkan di UI, dan dikirim/disinkronkan ke server Mootabaah (`listGuruHalaqoh`) HARUS PERSIS nama asli lengkap beserta gelar yang diinput oleh masing-masing guru.
- Untuk deduplikasi atau pengecekan apakah guru sudah ada di Mootabaah, lakukan pencocokan non-destruktif (misal: normalisasi string hanya saat membandingkan key, tetapi **data yang dikirim/disimpan tetap nama asli bergelar utuh**).
