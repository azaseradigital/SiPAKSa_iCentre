/**
 * SiPAKSa Cloudflare Worker — Main Entry Point
 *
 * Base URL: https://sipaksa.azaseradigital.workers.dev
 *
 * Endpoints:
 *   GET  /                              → health check
 *   GET  /api/health                    → health check detail
 *
 *   GET    /api/sesi-ujian              → list sesi ujian
 *   GET    /api/sesi-ujian/:id          → detail sesi
 *   POST   /api/sesi-ujian              → buat sesi baru
 *   PATCH  /api/sesi-ujian/:id          → update partial
 *   DELETE /api/sesi-ujian/:id          → soft delete
 *   POST   /api/sesi-ujian/:id/restore  → restore dari arsip
 *
 *   GET    /api/bank-soal               → list bank soal
 *   GET    /api/bank-soal/:id           → detail soal
 *   POST   /api/bank-soal               → tambah soal
 *   PUT    /api/bank-soal/:id           → update soal
 *   DELETE /api/bank-soal/:id           → hapus soal
 *   POST   /api/bank-soal/bulk          → upsert massal (auto-seed)
 *   POST   /api/bank-soal/bulk-delete   → hapus massal berdasar daftar id
 */

import { Env } from './types';
import { getCorsHeaders, handlePreflight, json, error } from './cors';
import { parseRoute } from './router';
import { getAuthUser } from './auth';
import {
  listSesi, getSesi, createSesi, updateSesi, deleteSesi, restoreSesi, recoverHiddenSesi,
} from './routes/sesi-ujian';
import {
  listBankSoal, getBankSoal, createBankSoal, updateBankSoal, deleteBankSoal,
  bulkUpsertBankSoal, bulkDeleteBankSoal,
} from './routes/bank-soal';
import { runMigration } from './routes/migrate';
import {
  listStudents, getStudent, getStudentByNfc, getStudentsByPhone,
  createStudent, updateStudent, patchStudent, deleteStudent,
  bulkCreateStudents, bulkUpsertStudents, bulkDeleteStudents, bulkPatchStudents, listSetoranSantri,
  lembagaSummary, listStudentsByLembaga, backfillIdSantri,
} from './routes/students';
import type { AksesKunciBaca } from './routes/students';
import { handleSyncHijrah, performHijrahSync } from './routes/sync-hijrah';
import {
  handleSyncRustbase, performRustbaseSantriSync, rustbaseTerkonfigurasi,
} from './routes/sync-rustbase';
import { listSpmb, getSpmb, updateSpmb, updateSpmbMilestone, pushSpmbMilestoneHijrah } from './routes/spmb';
import { handleSpmbSoal } from './routes/spmb-soal';
import { handleSpmbConfig } from './routes/spmb-config';
import {
  handleSpmbJadwal, handleSpmbTugasHafalan, handleSpmbDokumen,
  assignJadwalToSantri, assignJadwalBulk,
  updateKonfirmasiHadir, markWaSent, markWaSentBulk,
} from './routes/spmb-jadwal';
import {
  listStaff, getStaff, createStaff, updateStaff, deleteStaff, verifyStaffClaim,
  listAdminUsers, getUserProfile
} from './routes/staff';
import {
  listClassrooms, getClassroom, listHalaqah, getHalaqah,
  upsertHalaqah, updateHalaqah, deleteHalaqah,
  createClassroom, updateClassroom, deleteClassroom, classroomOps,
  listClassroomMembers, upsertClassroomMember, updateClassroomMember,
  listAcademicYears, upsertAcademicYear, updateAcademicYear, deleteAcademicYear,
} from './routes/academic';
import {
  listPelanggaran, getPelanggaran, createPelanggaran, listSanksi,
  updatePelanggaran, deletePelanggaran, createSanksi, updateSanksi, createArsipSanksi,
  updateArsipSanksi, deleteArsipSanksi
} from './routes/pelanggaran';
import {
  listViolationTypes, upsertViolationType, updateViolationType, deleteViolationType
} from './routes/violation-types';
import {
  listDormitories, upsertDormitory, updateDormitory, deleteDormitory
} from './routes/dormitories';
import { handleAttendance, createAbsensiSantri, updateAbsensiSantri, deleteAbsensiSantri, bulkUpsertAbsensiSantri } from './routes/attendance';
import { handleIzinPtk } from './routes/izin-ptk';
import { handleKedisiplinan } from './routes/kedisiplinan';
import { handleCalendar } from './routes/calendar';
import { handleRaport } from './routes/raport';
import { handleIjazah } from './routes/ijazah';
import { handleDiniyah } from './routes/diniyah';
import { handleArabiyyah } from './routes/arabiyyah';
import {
  listGeneralSupervisions,
  getGeneralSupervision,
  saveGeneralSupervision,
  deleteGeneralSupervision,
  listTahfidzSupervisions,
  getTahfidzSupervision,
  saveTahfidzSupervision,
  deleteTahfidzSupervision,
} from './routes/supervision';
import {
  handleTahfidzAnnualSchedules,
  handleTahfidzSupervisionSchedules,
  handleTahfidzSupervisionTemplate,
} from './routes/supervision-data';
import {
  listMenuPermissions,
  getMenuPermission,
  upsertMenuPermission,
  bulkUpsertMenuPermissions,
  deleteMenuPermission,
} from './routes/menu-permissions';
import { signCloudinaryUpload } from './routes/cloudinary';
import {
  listSpmbBiaya,
  createSpmbBiaya,
  updateSpmbBiaya,
  deleteSpmbBiaya,
  reorderSpmbBiaya,
} from './routes/spmb-biaya';
import {
  listPiketUmum,
  savePiketUmum,
  updatePiketUmumRow,
  deletePiketUmumRow,
  getRotasi,
  saveRotasi,
  getAreas,
  saveAreas,
  getTabs,
  saveTabs,
  autofillPiketUmum,
  isiPiketMendatang,
} from './routes/piket-umum';
import { handlePiketJadwal } from './routes/piket-jadwal';
import { handlePpak } from './routes/ppak';
import { handleJadwalAkademik } from './routes/jadwal-akademik';
import { handleGiatLapor } from './routes/giat-lapor';
import { handleKegiatanPanitia } from './routes/kegiatan-panitia';
import { handleDocs, koleksiWajibLogin } from './routes/app-docs';
import { handleSurat } from './routes/surat';
import {
  listNotifications, createNotification, markNotificationRead,
  markAllNotificationsRead, deleteNotification,
  listKegiatan, upsertKegiatan, deleteKegiatan,
  listCardTemplates, upsertCardTemplate, deleteCardTemplate,
} from './routes/notifications';
import { generateWithGemini } from './routes/gemini';
import { handleSsoMootabaah } from './routes/sso';
import {
  listUsers, upsertUser, deleteUser, bulkDeleteUsers, waliLoginLinks,
  listPendingUsers, upsertPendingUser, deletePendingUser, bulkDeletePendingUsers,
} from './routes/user-profiles';
import { waliGoogleLogin } from './routes/wali-google-login';
import { resetWaliPassword } from './routes/wali-reset';
import {
  createSystemBackup, listSystemBackups, getSystemBackup,
  deleteSystemBackup, restoreSystemBackup,
} from './routes/system-backups';
import { handleTahfizhKeaktifan, snapshotCronHarian } from './routes/tahfizh-keaktifan';

const FIREBASE_PROJECT_IDS = ['sipaksa-icentre-874ee', 'icentre-attauhid'];

export default {
  async fetch(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const method = request.method.toUpperCase();
    const corsHeaders = getCorsHeaders(request, env.ALLOWED_ORIGINS || '*');

    // ── CORS Preflight ────────────────────────────────────────────────────────
    const preflight = handlePreflight(request, env.ALLOWED_ORIGINS || '*');
    if (preflight) return preflight;

    // ── Health check ─────────────────────────────────────────────────────────
    if (url.pathname === '/' || url.pathname === '/api/health') {
      return json({
        ok: true,
        data: {
          service: 'SiPAKSa API',
          version: '1.0.0',
          environment: env.ENVIRONMENT || 'development',
          timestamp: new Date().toISOString(),
        },
      }, 200, corsHeaders);
    }

    // ── Parse route ──────────────────────────────────────────────────────────
    const route = parseRoute(url);
    if (!route) {
      return error('Endpoint tidak ditemukan', 404, corsHeaders);
    }
    const { resource, id, action } = route;

    // ── Auth (optional — tidak wajib untuk read, wajib untuk write) ───────────
    let user = null;
    try {
      user = await getAuthUser(request, FIREBASE_PROJECT_IDS);
    } catch (authErr) {
      // Token ada tapi invalid
      return error(`Unauthorized: ${(authErr as Error).message}`, 401, corsHeaders);
    }

    // Proteksi write endpoints — harus login atau sertakan valid API key
    // (sesi-ujian dikecualikan agar ujian tidak terputus).
    // `diniyah` tidak lagi dikecualikan: input nilai & settings kini membawa
    // token Firebase dari halaman input dan dari Raport Diniyah di aplikasi.
    // `staff` tidak lagi dikecualikan sejak 2026-10-13: "Tambah akun" yang anonim
    // melahirkan baris authorized_staff tanpa role. GET /api/staff tetap publik
    // karena dipakai AuthContext/googleAuthService/globalStaffCache sebelum login.
    // `students` tidak lagi dikecualikan sejak 2026-10-23: tulis santri anonim
    // dipakai script lama, tapi konsekuensinya data pribadi anak bisa ditulis
    // siapa pun. Sync Hijrah memakai performHijrahSync() internal (bukan HTTP).
    // Sejak 2026-10-24 `x-api-key` adalah kredensial BACA saja: kunci yang sama
    // dikirim ke pihak luar (mis. Hijrah), jadi tidak boleh membuka satu pun
    // mutasi — sebelumnya ia lolos gerbang ini dan juga melompati cek peran.
    const apiKey = request.headers.get('x-api-key');
    const isApiKeyValid = Boolean(env.API_SECRET_KEY && apiKey === env.API_SECRET_KEY);
    const isMootabaahKeyValid = Boolean(env.MOOTABAAH_READ_KEY && apiKey === env.MOOTABAAH_READ_KEY);
    const aksesKunciBaca: AksesKunciBaca = isMootabaahKeyValid ? 'mootabaah' : isApiKeyValid ? 'mesin' : null;
    const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);
    // Satu-satunya POST /api/staff yang boleh tanpa sesi: verify-claim, dipakai
    // staf membuktikan NIY/no. HP di halaman pendaftaran mandiri (saat itu ia
    // belum punya akun). Endpoint ini hanya menjawab ya/tidak + identitas dasar.
    const isStaffClaim = resource === 'staff' && id === 'verify-claim';
    // Formulir pendaftaran acara publik: peserta luar boleh menulis tanpa akun.
    // Handler tetap memvalidasi acara terbuka, duplikat nomor, dan honeypot.
    // jadwal-peserta juga publik: verifikasinya kode pendaftaran + nomor WA.
    const isPublicDaftar = resource === 'kegiatan-panitia'
      && (action === 'daftar-publik' || action === 'jadwal-peserta');
    if (isMutation && !isStaffClaim && !isPublicDaftar && !user && resource !== 'sesi-ujian' && resource !== 'sync' && resource !== 'admin-users' && resource !== 'spmb-biaya' && resource !== 'pending-users' && resource !== 'wali-login-links') {
      return error('Unauthorized: Login diperlukan — tulis data butuh sesi login staf, x-api-key hanya membuka jalur baca', 401, corsHeaders);
    }

    // ── Route dispatch ────────────────────────────────────────────────────────
    try {

      // ── /api/sesi-ujian ───────────────────────────────────────────────────
      if (resource === 'sesi-ujian') {
        if (!id) {
          if (method === 'GET')  return listSesi(request, env, corsHeaders, user);
          if (method === 'POST') return createSesi(request, env, corsHeaders, user);
          return error('Method tidak didukung', 405, corsHeaders);
        }

        if (id === 'recover-hidden' || id === 'bulk-restore') {
          if (method === 'POST') return recoverHiddenSesi(request, env, corsHeaders, user);
          return error('Method tidak didukung', 405, corsHeaders);
        }

        if (action === 'restore') {
          if (method === 'POST') return restoreSesi(request, env, corsHeaders, user, id);
          return error('Method tidak didukung', 405, corsHeaders);
        }

        if (method === 'GET')    return getSesi(request, env, corsHeaders, user, id);
        if (method === 'PATCH')  return updateSesi(request, env, corsHeaders, user, id);
        if (method === 'DELETE') return deleteSesi(request, env, corsHeaders, user, id);
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/bank-soal ────────────────────────────────────────────────────
      if (resource === 'bank-soal') {
        if (id === 'bulk') {
          if (method === 'POST') return bulkUpsertBankSoal(request, env, corsHeaders, user);
          return error('Method tidak didukung untuk /api/bank-soal/bulk (hanya POST)', 405, corsHeaders);
        }
        if (id === 'bulk-delete') {
          if (method === 'POST') return bulkDeleteBankSoal(request, env, corsHeaders, user);
          return error('Method tidak didukung untuk /api/bank-soal/bulk-delete (hanya POST)', 405, corsHeaders);
        }
        if (!id) {
          if (method === 'GET')  return listBankSoal(request, env, corsHeaders, user);
          if (method === 'POST') return createBankSoal(request, env, corsHeaders, user);
          return error('Method tidak didukung', 405, corsHeaders);
        }

        if (method === 'GET')    return getBankSoal(request, env, corsHeaders, user, id);
        if (method === 'PUT')    return updateBankSoal(request, env, corsHeaders, user, id);
        if (method === 'DELETE') return deleteBankSoal(request, env, corsHeaders, user, id);
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/setoran ──────────────────────────────────────────────────────
      if (resource === 'setoran') {
        if (method === 'GET') return listSetoranSantri(request, env, corsHeaders, user);
        return error('Method tidak didukung untuk /api/setoran (hanya GET)', 405, corsHeaders);
      }

      // ── /api/students ─────────────────────────────────────────────────────
      if (resource === 'students') {
        // Special sub-routes sebelum ID check
        if (id === 'by-nfc' && action) {
          return getStudentByNfc(request, env, corsHeaders, user, action);
        }
        if (id === 'by-phone' && action) {
          return getStudentsByPhone(request, env, corsHeaders, user, action);
        }
        // GET  /api/students/lembaga         → aggregate summary per lembaga
        if (id === 'lembaga' && !action && method === 'GET') {
          return lembagaSummary(request, env, corsHeaders, user);
        }
        // GET  /api/students/by-lembaga/:lembaga  → list full detail santri per lembaga
        // Kunci baca (`mesin`/`mootabaah`) hanya membuka jalur BACA dengan kolom
        // terbatas (lihat redaksiMesin/redaksiMootabaah di routes/students.ts);
        // tulis tetap wajib login.
        if (id === 'by-lembaga' && action && method === 'GET') {
          return listStudentsByLembaga(request, env, corsHeaders, user, action, aksesKunciBaca);
        }
        if (id === 'bulk' && method === 'POST') {
          return bulkCreateStudents(request, env, corsHeaders, user);
        }
        if (id === 'bulk-upsert' && method === 'POST') {
          return bulkUpsertStudents(request, env, corsHeaders, user);
        }
        if (id === 'bulk-delete' && method === 'POST') {
          return bulkDeleteStudents(request, env, corsHeaders, user);
        }
        if (id === 'bulk-patch' && method === 'POST') {
          return bulkPatchStudents(request, env, corsHeaders, user);
        }
        // POST /api/students/backfill-id-santri → isi ID Santri yang masih kosong
        if (id === 'backfill-id-santri' && method === 'POST') {
          return backfillIdSantri(request, env, corsHeaders, user);
        }

        if (!id) {
          if (method === 'GET')  return listStudents(request, env, corsHeaders, user, aksesKunciBaca);
          if (method === 'POST') return createStudent(request, env, corsHeaders, user);
          return error('Method tidak didukung', 405, corsHeaders);
        }

        if (method === 'GET')    return getStudent(request, env, corsHeaders, user, id, aksesKunciBaca);
        if (method === 'PUT')    return updateStudent(request, env, corsHeaders, user, id);
        if (method === 'PATCH')  return patchStudent(request, env, corsHeaders, user, id);
        if (method === 'DELETE') return deleteStudent(request, env, corsHeaders, user, id);
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/spmb-config ──────────────────────────────────────────────────
      if (resource === 'spmb-config') {
        return handleSpmbConfig(request, env, corsHeaders, user, id, action);
      }

      // ── /api/spmb-soal ───────────────────────────────────────────────────
      // Format URL: /api/spmb-soal/{subResource?}/{id?}
      // subResource = id di router (pilihan-ganda | analisis-suara | hafalan)
      // id          = action di router (nomor soal / paket id)
      if (resource === 'spmb-soal') {
        return handleSpmbSoal(request, env, corsHeaders, user, id, action);
      }

      // ── /api/spmb ─────────────────────────────────────────────────────────
      if (resource === 'spmb') {
        if (!id) {
          if (method === 'GET') return listSpmb(request, env, corsHeaders, user);
          return error('Method tidak didukung', 405, corsHeaders);
        }
        if (action === 'milestone') {
          if (method === 'POST') return updateSpmbMilestone(request, env, corsHeaders, user, id);
          return error('Method tidak didukung', 405, corsHeaders);
        }
        if (action === 'push-milestone') {
          if (method === 'POST') return pushSpmbMilestoneHijrah(request, env, corsHeaders, user, id);
          return error('Method tidak didukung', 405, corsHeaders);
        }
        // Jadwal & Konfirmasi actions
        if (action === 'jadwal' && method === 'PATCH') return assignJadwalToSantri(request, env, corsHeaders, user, id);
        if (action === 'konfirmasi' && method === 'PATCH') return updateKonfirmasiHadir(request, env, corsHeaders, user, id);
        if (action === 'wa-sent' && method === 'PATCH') return markWaSent(request, env, corsHeaders, user, id);
        if (method === 'GET')   return getSpmb(request, env, corsHeaders, user, id);
        if (method === 'PATCH') return updateSpmb(request, env, corsHeaders, user, id);
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/spmb-jadwal ──────────────────────────────────────────────────
      if (resource === 'spmb-jadwal') {
        // Bulk assign & bulk mark WA
        if (id === 'bulk-assign' && method === 'POST') return assignJadwalBulk(request, env, corsHeaders, user);
        if (id === 'bulk-wa-sent' && method === 'POST') return markWaSentBulk(request, env, corsHeaders, user);
        return handleSpmbJadwal(request, env, corsHeaders, user, id);
      }

      // ── /api/spmb-tugas-hafalan ───────────────────────────────────────────
      if (resource === 'spmb-tugas-hafalan') {
        return handleSpmbTugasHafalan(request, env, corsHeaders, user, id);
      }

      // ── /api/spmb-dokumen-persyaratan ─────────────────────────────────────
      if (resource === 'spmb-dokumen-persyaratan') {
        return handleSpmbDokumen(request, env, corsHeaders, user, id);
      }

      // ── /api/surat — arsip surat resmi + kotak masuk Yayasan ──────────────
      if (resource === 'surat') {
        return handleSurat(request, env, corsHeaders, user, id, action);
      }

      // ── /api/sync ─────────────────────────────────────────────────────────
      if (resource === 'sync') {
        if (id === 'hijrah') {
          return handleSyncHijrah(request, env, corsHeaders, user);
        }
        if (id === 'rustbase') {
          return handleSyncRustbase(request, env, corsHeaders, user);
        }
        return error('Sync endpoint tidak ditemukan', 404, corsHeaders);
      }

      // ── /api/admin ────────────────────────────────────────────────────────
      if (resource === 'admin') {
        if (id === 'migrate' && method === 'POST') {
          return runMigration(request, env, corsHeaders, user);
        }
        return error('Admin endpoint tidak ditemukan', 404, corsHeaders);
      }

      // ── /api/staff ────────────────────────────────────────────────────────
      if (resource === 'staff') {
        if (id === 'verify-claim') {
          if (method === 'POST') return verifyStaffClaim(request, env, corsHeaders);
          return error('Method tidak didukung', 405, corsHeaders);
        }
        if (!id) {
          if (method === 'GET')  return listStaff(request, env, corsHeaders, user);
          if (method === 'POST') return createStaff(request, env, corsHeaders, user);
          return error('Method tidak didukung', 405, corsHeaders);
        }
        if (method === 'GET')    return getStaff(request, env, corsHeaders, user, id);
        if (method === 'PATCH')  return updateStaff(request, env, corsHeaders, user, id);
        if (method === 'DELETE') return deleteStaff(request, env, corsHeaders, user, id);
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/admin-users ──────────────────────────────────────────────────
      if (resource === 'admin-users') {
        if (method === 'GET') return listAdminUsers(request, env, corsHeaders, user);
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/users ────────────────────────────────────────────────────────
      if (resource === 'users') {
        if (id === 'bulk-delete' && method === 'POST') return bulkDeleteUsers(request, env, corsHeaders, user);
        if (!id && method === 'GET')  return listUsers(request, env, corsHeaders, user);
        if (id && method === 'GET')   return getUserProfile(request, env, corsHeaders, user, id);
        if (id && method === 'PUT')   return upsertUser(request, env, corsHeaders, user, id);
        if (id && method === 'DELETE') return deleteUser(request, env, corsHeaders, user, id);
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/pending-users ────────────────────────────────────────────────
      if (resource === 'pending-users') {
        if (id === 'bulk-delete' && method === 'POST') return bulkDeletePendingUsers(request, env, corsHeaders, user);
        if (!id && method === 'GET')   return listPendingUsers(request, env, corsHeaders, user);
        if (id && method === 'PUT')    return upsertPendingUser(request, env, corsHeaders, user, id);
        if (id && method === 'DELETE') return deletePendingUser(request, env, corsHeaders, user, id);
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/wali-login-links ─────────────────────────────────────────────
      // POST /api/wali-login-links/google → login Google ulang yang sudah
      // pernah lolos verifikasi ID Santri (tautan wali_google_links).
      if (resource === 'wali-login-links') {
        if (id === 'google' && method === 'POST') return waliGoogleLogin(request, env, corsHeaders);
        if (method === 'POST') return waliLoginLinks(request, env, corsHeaders);
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/wali-reset-password ──────────────────────────────────────────
      // Reset sandi akun wali era NIK/HP (email virtual tak bisa terima link reset).
      if (resource === 'wali-reset-password') {
        if (method === 'POST') return resetWaliPassword(request, env, corsHeaders, user);
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/system-backups ───────────────────────────────────────────────
      // Arsip pencadang pra-hapus (pengganti Firestore `data_backups`).
      if (resource === 'system-backups') {
        if (!id && method === 'POST')  return createSystemBackup(request, env, corsHeaders, user);
        if (!id && method === 'GET')   return listSystemBackups(request, env, corsHeaders, user);
        if (id && action === 'restore' && method === 'POST') return restoreSystemBackup(env, corsHeaders, user, id);
        if (id && method === 'GET')    return getSystemBackup(env, corsHeaders, user, id);
        if (id && method === 'DELETE') return deleteSystemBackup(env, corsHeaders, user, id);
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/classrooms ───────────────────────────────────────────────────
      if (resource === 'classrooms') {
        if (id === 'ops' && method === 'POST') return classroomOps(request, env, corsHeaders, user);
        if (!id) {
          if (method === 'GET')  return listClassrooms(request, env, corsHeaders, user);
          if (method === 'POST') return createClassroom(request, env, corsHeaders, user);
          return error('Method tidak didukung', 405, corsHeaders);
        }
        if (method === 'GET')    return getClassroom(request, env, corsHeaders, user, id, action);
        if (method === 'PATCH')  return updateClassroom(request, env, corsHeaders, user, id);
        if (method === 'DELETE') return deleteClassroom(env, corsHeaders, user, id);
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/classroom-members ────────────────────────────────────────────
      if (resource === 'classroom-members') {
        if (!id) {
          if (method === 'GET')  return listClassroomMembers(request, env, corsHeaders, user);
          if (method === 'POST') return upsertClassroomMember(request, env, corsHeaders, user);
          return error('Method tidak didukung', 405, corsHeaders);
        }
        if (method === 'PATCH') return updateClassroomMember(request, env, corsHeaders, user, id);
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/academic-years ───────────────────────────────────────────────
      if (resource === 'academic-years') {
        if (!id) {
          if (method === 'GET')  return listAcademicYears(env, corsHeaders);
          if (method === 'POST') return upsertAcademicYear(request, env, corsHeaders, user);
          return error('Method tidak didukung', 405, corsHeaders);
        }
        if (method === 'PATCH')  return updateAcademicYear(request, env, corsHeaders, user, id);
        if (method === 'DELETE') return deleteAcademicYear(env, corsHeaders, user, id);
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/halaqah ──────────────────────────────────────────────────────
      if (resource === 'halaqah') {
        if (!id) {
          if (method === 'GET') return listHalaqah(request, env, corsHeaders, user);
          if (method === 'POST') return upsertHalaqah(request, env, corsHeaders, user);
          return error('Method tidak didukung', 405, corsHeaders);
        }
        if (method === 'GET') return getHalaqah(request, env, corsHeaders, user, id);
        if (method === 'PATCH') return updateHalaqah(request, env, corsHeaders, user, id);
        if (method === 'DELETE') return deleteHalaqah(env, corsHeaders, user, id);
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/pelanggaran ──────────────────────────────────────────────────
      if (resource === 'pelanggaran') {
        if (!id) {
          if (method === 'GET')  return listPelanggaran(request, env, corsHeaders, user);
          if (method === 'POST') return createPelanggaran(request, env, corsHeaders, user);
          return error('Method tidak didukung', 405, corsHeaders);
        }
        if (method === 'GET')    return getPelanggaran(request, env, corsHeaders, user, id);
        if (method === 'PATCH')  return updatePelanggaran(request, env, corsHeaders, user, id);
        if (method === 'DELETE') return deletePelanggaran(request, env, corsHeaders, user, id);
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/sanksi ───────────────────────────────────────────────────────
      if (resource === 'sanksi') {
        if (!id) {
          if (method === 'GET')  return listSanksi(request, env, corsHeaders, user, null);
          if (method === 'POST') return createSanksi(request, env, corsHeaders, user);
          return error('Method tidak didukung', 405, corsHeaders);
        }
        if (id === 'arsip') {
          if (!action) {
            if (method === 'GET')  return listSanksi(request, env, corsHeaders, user, 'arsip');
            if (method === 'POST') return createArsipSanksi(request, env, corsHeaders, user);
            return error('Method tidak didukung', 405, corsHeaders);
          }
          // action = id arsip
          if (method === 'PATCH')  return updateArsipSanksi(request, env, corsHeaders, user, action);
          if (method === 'DELETE') return deleteArsipSanksi(env, corsHeaders, user, action);
          return error('Method tidak didukung', 405, corsHeaders);
        }
        if (method === 'GET')    return listSanksi(request, env, corsHeaders, user, id);
        if (method === 'PATCH')  return updateSanksi(request, env, corsHeaders, user, id);
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/violation-types ──────────────────────────────────────────────
      if (resource === 'violation-types') {
        if (!id) {
          if (method === 'GET')  return listViolationTypes(request, env, corsHeaders);
          if (method === 'POST') return upsertViolationType(request, env, corsHeaders, user);
          return error('Method tidak didukung', 405, corsHeaders);
        }
        if (method === 'PATCH')  return updateViolationType(request, env, corsHeaders, user, id);
        if (method === 'DELETE') return deleteViolationType(env, corsHeaders, user, id);
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/dormitories ──────────────────────────────────────────────────
      if (resource === 'dormitories') {
        if (!id) {
          if (method === 'GET')  return listDormitories(request, env, corsHeaders);
          if (method === 'POST') return upsertDormitory(request, env, corsHeaders, user);
          return error('Method tidak didukung', 405, corsHeaders);
        }
        if (method === 'PATCH')  return updateDormitory(request, env, corsHeaders, user, id);
        if (method === 'DELETE') return deleteDormitory(env, corsHeaders, user, id);
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/attendance ───────────────────────────────────────────────────
      if (resource === 'attendance') {
        // Sub-resource: santri
        if (id === 'santri') {
          if (!action) {
            if (method === 'GET')  return handleAttendance(request, env, corsHeaders, user, 'santri');
            if (method === 'POST') return createAbsensiSantri(request, env, corsHeaders, user);
            return error('Method tidak didukung', 405, corsHeaders);
          }
          if (action === 'bulk' && method === 'POST') return bulkUpsertAbsensiSantri(request, env, corsHeaders, user);
          // action = record id
          if (method === 'PATCH')  return updateAbsensiSantri(request, env, corsHeaders, user, action);
          if (method === 'DELETE') return deleteAbsensiSantri(request, env, corsHeaders, user, action);
          return error('Method tidak didukung', 405, corsHeaders);
        }
        // staff / piket / ptk: GET dan operasi tulis ditangani handler yang sama
        // (attendanceWrite di routes/attendance.ts), jadi rute REST-nya langsung
        // berfungsi dan klien tidak perlu lagi penanda body lewat /santri.
        if (method === 'GET' || id === 'staff' || id === 'piket' || id === 'ptk') {
          return handleAttendance(request, env, corsHeaders, user, id);
        }
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/izin-ptk ─────────────────────────────────────────────────────
      if (resource === 'izin-ptk') {
        return handleIzinPtk(request, env, corsHeaders, user, id);
      }

      // ── /api/kedisiplinan ─────────────────────────────────────────────────
      if (resource === 'kedisiplinan') {
        return handleKedisiplinan(request, env, corsHeaders, user, id, action);
      }

      // ── /api/calendar ─────────────────────────────────────────────────────
      if (resource === 'calendar') {
        return handleCalendar(request, env, corsHeaders, user, id);
      }

      // ── /api/raport ───────────────────────────────────────────────────────
      if (resource === 'raport') {
        return handleRaport(request, env, corsHeaders, user, id, action);
      }

      // ── /api/ijazah ───────────────────────────────────────────────────────
      if (resource === 'ijazah') {
        return handleIjazah(request, env, corsHeaders, user, id, action);
      }

      // ── /api/diniyah ──────────────────────────────────────────────────────
      if (resource === 'diniyah') {
        return handleDiniyah(request, env, corsHeaders, user, id, action);
      }

      // ── /api/arabiyyah ────────────────────────────────────────────────────
      // Format URL: /api/arabiyyah/{content|mutabaah|setoran|config}/{id?}
      if (resource === 'arabiyyah') {
        return handleArabiyyah(request, env, corsHeaders, user, id, action);
      }

      // ── /api/general-supervisions ─────────────────────────────────────────────
      if (resource === 'general-supervisions') {
        if (!id) {
          if (method === 'GET') return listGeneralSupervisions(request, env, corsHeaders, user);
          if (method === 'POST') return saveGeneralSupervision(request, env, corsHeaders, user, null);
          return error('Method tidak didukung', 405, corsHeaders);
        }
        if (method === 'GET') return getGeneralSupervision(request, env, corsHeaders, user, id);
        if (method === 'POST') return saveGeneralSupervision(request, env, corsHeaders, user, id);
        if (method === 'DELETE') return deleteGeneralSupervision(request, env, corsHeaders, user, id);
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/tahfidz-supervisions ─────────────────────────────────────────────
      if (resource === 'tahfidz-supervisions') {
        if (!id) {
          if (method === 'GET') return listTahfidzSupervisions(request, env, corsHeaders, user);
          if (method === 'POST') return saveTahfidzSupervision(request, env, corsHeaders, user, null);
          return error('Method tidak didukung', 405, corsHeaders);
        }
        if (method === 'GET') return getTahfidzSupervision(request, env, corsHeaders, user, id);
        if (method === 'POST') return saveTahfidzSupervision(request, env, corsHeaders, user, id);
        if (method === 'DELETE') return deleteTahfidzSupervision(request, env, corsHeaders, user, id);
        return error('Method tidak didukung', 405, corsHeaders);
      }

      if (resource === 'tahfidz-supervision-schedules') {
        return handleTahfidzSupervisionSchedules(request, env, corsHeaders, id, user);
      }

      if (resource === 'tahfidz-annual-schedules') {
        return handleTahfidzAnnualSchedules(request, env, corsHeaders, user);
      }

      if (resource === 'tahfidz-supervision-template') {
        return handleTahfidzSupervisionTemplate(request, env, corsHeaders);
      }

      // ── /api/menu-permissions ─────────────────────────────────────────────
      if (resource === 'menu-permissions') {
        if (id === 'bulk' && method === 'POST') {
          return bulkUpsertMenuPermissions(request, env, corsHeaders, user);
        }
        if (!id) {
          if (method === 'GET') return listMenuPermissions(request, env, corsHeaders);
          return error('Method tidak didukung', 405, corsHeaders);
        }
        if (method === 'GET')    return getMenuPermission(request, env, corsHeaders, id);
        if (method === 'PUT')    return upsertMenuPermission(request, env, corsHeaders, id, user);
        if (method === 'DELETE') return deleteMenuPermission(request, env, corsHeaders, id, user);
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/spmb-biaya ───────────────────────────────────────────────────
      if (resource === 'spmb-biaya') {
        if (id === 'reorder' && method === 'POST') return reorderSpmbBiaya(request, env, corsHeaders);
        if (!id) {
          if (method === 'GET')  return listSpmbBiaya(request, env, corsHeaders);
          if (method === 'POST') return createSpmbBiaya(request, env, corsHeaders);
          return error('Method tidak didukung', 405, corsHeaders);
        }
        if (method === 'PUT')    return updateSpmbBiaya(request, env, corsHeaders, id);
        if (method === 'DELETE') return deleteSpmbBiaya(request, env, corsHeaders, id);
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/piket-umum ───────────────────────────────────────────────────
      if (resource === 'piket-umum') {
        // /api/piket-umum/autofill — isi hari kerja yang masih kosong
        if (id === 'autofill') {
          if (method === 'POST') return autofillPiketUmum(request, env, corsHeaders, user);
          return error('Method tidak didukung', 405, corsHeaders);
        }
        // /api/piket-umum/rotasi
        if (id === 'rotasi') {
          if (method === 'GET') return getRotasi(request, env, corsHeaders, user);
          if (method === 'PUT') return saveRotasi(request, env, corsHeaders, user);
          return error('Method tidak didukung', 405, corsHeaders);
        }
        // /api/piket-umum/areas
        if (id === 'areas') {
          if (method === 'GET') return getAreas(request, env, corsHeaders, user);
          if (method === 'PUT') return saveAreas(request, env, corsHeaders, user);
          return error('Method tidak didukung', 405, corsHeaders);
        }
        // /api/piket-umum/tabs
        if (id === 'tabs') {
          if (method === 'GET') return getTabs(request, env, corsHeaders, user);
          if (method === 'PUT') return saveTabs(request, env, corsHeaders, user);
          return error('Method tidak didukung', 405, corsHeaders);
        }
        // /api/piket-umum/:id  (PATCH / DELETE)
        if (id) {
          if (method === 'PATCH')  return updatePiketUmumRow(request, env, corsHeaders, user, id);
          if (method === 'DELETE') return deletePiketUmumRow(request, env, corsHeaders, user, id);
          return error('Method tidak didukung', 405, corsHeaders);
        }
        // /api/piket-umum  (GET / POST)
        if (method === 'GET')  return listPiketUmum(request, env, corsHeaders, user);
        if (method === 'POST') return savePiketUmum(request, env, corsHeaders, user);
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/piket-jadwal (petugas — Cloudflare D1, bukan Firestore) ──────
      if (resource === 'piket-jadwal') {
        return handlePiketJadwal(request, env, corsHeaders, user, id || undefined, action || undefined);
      }

      // ── /api/ppak ─────────────────────────────────────────────────────────
      if (resource === 'ppak') {
        return handlePpak(request, env, corsHeaders, user, id, action);
      }

      // ── /api/jadwal-akademik ───────────────────────────────────────────────
      if (resource === 'jadwal-akademik') {
        return handleJadwalAkademik(request, env, corsHeaders, user, id, action);
      }

      // ── /api/giat-lapor ───────────────────────────────────────────────────
      if (resource === 'giat-lapor') {
        return handleGiatLapor(request, env, corsHeaders, user, id, action);
      }

      // ── /api/kegiatan-panitia ─────────────────────────────────────────────
      // Modul panitia kegiatan (acara, tugas, peserta, rundown, absensi, sertifikat).
      if (resource === 'kegiatan-panitia') {
        return await handleKegiatanPanitia(request, env, corsHeaders, user, id, action);
      }

      // ── /api/docs — penyimpanan dokumen JSON generik (pengganti Firestore/RTDB) ─
      // /api/docs                      → daftar koleksi + jumlah dokumen
      // /api/docs/:collection          → list / upsert banyak / hapus banyak
      // /api/docs/:collection/:id      → read / replace / merge / delete
      if (resource === 'docs') {
        // Koleksi berisi data pribadi (laporan musyrif) tidak boleh dibaca anonim.
        if (method === 'GET' && koleksiWajibLogin(id) && !user) {
          return error('Unauthorized: Login diperlukan untuk membaca koleksi ini', 401, corsHeaders);
        }
        return handleDocs(request, env, corsHeaders, id, action);
      }

      // ── /api/notifications ────────────────────────────────────────────────
      if (resource === 'notifications') {
        if (id === 'mark-all-read' && method === 'POST') return markAllNotificationsRead(request, env, corsHeaders);
        if (!id) {
          if (method === 'GET')  return listNotifications(request, env, corsHeaders);
          if (method === 'POST') return createNotification(request, env, corsHeaders);
        } else {
          if (method === 'PATCH')  return markNotificationRead(request, env, corsHeaders, id);
          if (method === 'DELETE') return deleteNotification(request, env, corsHeaders, id);
        }
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/kegiatan ─────────────────────────────────────────────────────
      if (resource === 'kegiatan') {
        if (!id) {
          if (method === 'GET')  return listKegiatan(request, env, corsHeaders);
          if (method === 'POST') return upsertKegiatan(request, env, corsHeaders);
        } else {
          if (method === 'PUT')    return upsertKegiatan(request, env, corsHeaders, id);
          if (method === 'DELETE') return deleteKegiatan(env, corsHeaders, id);
        }
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/card-templates ───────────────────────────────────────────────
      if (resource === 'card-templates') {
        if (!id) {
          if (method === 'GET')  return listCardTemplates(request, env, corsHeaders);
          if (method === 'POST') return upsertCardTemplate(request, env, corsHeaders);
        } else {
          if (method === 'PUT')    return upsertCardTemplate(request, env, corsHeaders, id);
          if (method === 'DELETE') return deleteCardTemplate(env, corsHeaders, id);
        }
        return error('Method tidak didukung', 405, corsHeaders);
      }

      // ── /api/cloudinary ─────────────────────────────────────────────────
      // Penandatanganan upload dilakukan di server supaya api_secret
      // tidak pernah sampai ke browser.
      if (resource === 'cloudinary') {
        if (id === 'sign' && method === 'POST') {
          return signCloudinaryUpload(request, env, corsHeaders, user);
        }
        return error('Endpoint tidak ditemukan', 404, corsHeaders);
      }

      // ── /api/ai ─────────────────────────────────────────────────────────
      // Proxy Gemini supaya API key tidak ikut ke browser.
      if (resource === 'ai') {
        if (id === 'gemini' && method === 'POST') {
          return generateWithGemini(request, env, corsHeaders, user);
        }
        return error('Endpoint tidak ditemukan', 404, corsHeaders);
      }

      // ── /api/sso ──────────────────────────────────────────────────────────
      // Tukar sesi login SiPAKSa menjadi sesi aplikasi sibling (Mootaba'ah).
      // Token SiPAKSa tidak bisa dipakai langsung di sana karena beda Firebase
      // project, jadi custom token dicetak di sini. Lihat routes/sso.ts.
      if (resource === 'sso') {
        if (id === 'mootabaah' && method === 'POST') {
          return handleSsoMootabaah(env, corsHeaders, user);
        }
        return error('Endpoint tidak ditemukan', 404, corsHeaders);
      }

      // ── /api/keaktifan-tahfizh ────────────────────────────────────────────
      // Bekuan keaktifan guru tahfizh per hari + rekap bulanan untuk pembinaan.
      // /api/keaktifan-tahfizh/rekap?bulan=YYYY-MM
      // /api/keaktifan-tahfizh/saya|harian|kalender|libur|pengecualian|tindakan|sanggahan
      if (resource === 'keaktifan-tahfizh') {
        return handleTahfizhKeaktifan(request, env, corsHeaders, user, id, action);
      }

      return error(`Resource '${resource}' tidak ditemukan`, 404, corsHeaders);

    } catch (err) {
      console.error('[Worker] Unhandled error:', err);
      return error(
        env.ENVIRONMENT === 'production'
          ? 'Terjadi kesalahan internal'
          : `Internal error: ${(err as Error).message}`,
        500,
        corsHeaders
      );
    }
  },

  // ── Scheduled Cron Trigger (Otomatis setiap hari) ──────────────────────────
  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(
      performHijrahSync(env, 'spmb')
        .then(res => console.log('[Cron Sync Hijrah SPMB] Success:', JSON.stringify(res)))
        .catch(err => console.error('[Cron Sync Hijrah SPMB] Error:', err))
    );
    // Mirror santri D1 → RustBase hanya jalan setelah kredensialnya diisi;
    // tanpa URL/key cron tidak mengeluh tiap hari.
    if (rustbaseTerkonfigurasi(env)) {
      ctx.waitUntil(
        performRustbaseSantriSync(env)
          .then(res => console.log('[Cron Sync RustBase Santri] Success:', JSON.stringify(res)))
          .catch(err => console.error('[Cron Sync RustBase Santri] Error:', err))
      );
    }
    ctx.waitUntil(
      snapshotCronHarian(env)
        .then(res => console.log('[Cron Snapshot Tahfizh] Success:', JSON.stringify(res)))
        .catch(err => console.error('[Cron Snapshot Tahfizh] Error:', err))
    );
    // Piket umum: jadwal yang sudah ada tidak pernah disentuh, jadi hari yang
    // disusun wali kelas tetap miliknya. Cron hanya mengisi tanggal kosong.
    ctx.waitUntil(
      isiPiketMendatang(env)
        .then(res => console.log('[Cron Autofill Piket] Success:', JSON.stringify(res)))
        .catch(err => console.error('[Cron Autofill Piket] Error:', err))
    );
    // Pembatas login wali disimpan di D1; bilah percobaan yang lebih tua dari
    // satu jam tidak lagi berpengaruh, jadi dibuang agar tabelnya kecil.
    ctx.waitUntil(
      env.DB.prepare('DELETE FROM wali_login_attempts WHERE jendela < ?')
        .bind(Math.floor(Date.now() / 1000) - 3600)
        .run()
        .then(res => console.log('[Cron Bersihkan Percobaan Login] Success:', JSON.stringify(res)))
        .catch(err => console.error('[Cron Bersihkan Percobaan Login] Error:', err))
    );
  },
};
