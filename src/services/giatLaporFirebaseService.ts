/**
 * giatLaporFirebaseService.ts
 *
 * CRUD untuk modul "Giat Lapor": Memo/Surat internal (`internal_memos`),
 * Laporan Kegiatan Kepala Sekolah (`principal_reports`), dan RAB (`rab_budgets`).
 *
 * PERUBAHAN PENTING: tidak lagi menyentuh Firestore. Semua baca/tulis lewat
 * Worker + Cloudflare D1 melalui src/services/d1/giatLaporApi.ts. Nama dan
 * signature fungsi yang diekspor sengaja dipertahankan supaya MemoListPage,
 * MemoYayasanPage, MemoFormPage, ReportsPage, CreateReportPage, ViewReportPage,
 * RABPage, dan RABListPage tidak perlu berubah.
 *
 * Pemetaan MemoData <-> baris `internal_memos`:
 *   from / to            <-> from_field / to_field  (kata kunci SQL)
 *   show_mudir/…from_to  <-> integer 0/1            (dinormalisasi ke boolean)
 *   tables               <-> kolom TEXT berisi JSON; serializeTables() tetap
 *                          dipakai (tiap baris tabel = JSON string), Worker yang
 *                          stringify/parse array-nya.
 *   sent_to_foundation_at, institution, letterhead : kolom D1 hasil migration
 *                          039/040.
 *
 * Laporan dan RAB punya lebih banyak field daripada kolom D1-nya. Field yang tidak
 * punya kolom ikut disimpan di dalam kolom JSON yang sudah ada (Worker menyimpan
 * apa adanya lalu JSON.parse saat baca):
 *   principal_reports.items          -> { __kind: 'principal_report', data: {...} }
 *   rab_budgets.weekly_summary       -> { __kind: 'rab', summary, extra }
 * Kolom natif (date/period/status/institution_name/…) tetap diisi agar barisnya
 * masih bisa dibaca/diurutkan langsung dari SQL. Saat baca, amplop itu dibuka;
 * baris tanpa amplop (mis. dibuat lewat SQL manual) tetap terbaca normal.
 */
import type { MemoData, MemoTable } from '../types/memo';
import type { ReportData } from '../types/report';
import type { RABData, RABStatus, ExpenseItem, WeeklyBudgetSummary } from '../types/rab';
import { giatLaporApi, type RawMemoRow, type RawReportRow, type RawRabRow } from './d1/giatLaporApi';

type MemoStatus = MemoData['status'];
const MEMO_STATUSES: MemoStatus[] = ['draft', 'final', 'sent_to_foundation'];

/** Buang nilai undefined / objek hidup sebelum dikirim sebagai JSON. */
const toPlain = <T>(data: T): T => JSON.parse(JSON.stringify(data ?? null)) as T;

// ============================================
// PRINCIPAL REPORTS CRUD
// ============================================

interface ReportEnvelope {
  __kind: 'principal_report';
  data: Partial<ReportData>;
}

const isReportEnvelope = (v: unknown): v is ReportEnvelope =>
  !!v && typeof v === 'object' && !Array.isArray(v) && (v as ReportEnvelope).__kind === 'principal_report';

const toReport = (row: RawReportRow): ReportData => {
  const env = isReportEnvelope(row.items) ? row.items.data : {};
  return {
    id: String(row.id),
    date: String(env.date ?? row.date ?? ''),
    principalName: String(env.principalName ?? row.title ?? ''),
    schoolName: String(env.schoolName ?? row.institution_name ?? ''),
    period: (env.period ?? row.period ?? '') as ReportData['period'],
    activities: Array.isArray(env.activities) ? env.activities : [],
    achievements: Array.isArray(env.achievements) ? env.achievements : [],
    challenges: Array.isArray(env.challenges) ? env.challenges : [],
    plans: Array.isArray(env.plans) ? env.plans : [],
    principalEvaluation: env.principalEvaluation && typeof env.principalEvaluation === 'object'
      ? env.principalEvaluation : {},
    foundationEvaluation: env.foundationEvaluation && typeof env.foundationEvaluation === 'object'
      ? env.foundationEvaluation : undefined,
    foundationComment: env.foundationComment ?? (row.notes ? String(row.notes) : undefined),
    submittedAt: env.submittedAt,
    status: (env.status ?? row.status ?? 'draft') as ReportData['status'],
    signaturePrincipal: env.signaturePrincipal ?? null,
    signatureFoundation: env.signatureFoundation ?? null,
    created_at: row.created_at ?? env.created_at ?? undefined,
    updated_at: row.updated_at ?? env.updated_at ?? undefined,
  };
};

const reportPayload = (report: Partial<ReportData>): Record<string, unknown> => ({
  // Kolom natif D1 — dipakai ORDER / filter / pembacaan manual di SQL.
  title: report.principalName ?? '',
  subject: `Laporan ${report.period || '-'} ${report.date || ''}`.trim(),
  institution_name: report.schoolName ?? '',
  date: report.date ?? '',
  period: report.period ?? '',
  status: report.status ?? 'draft',
  notes: report.foundationComment ?? '',
  user_id: '',
  // ReportData lebih kaya daripada kolom D1: seluruh isi disimpan di `items`.
  items: { __kind: 'principal_report', data: toPlain(report) } satisfies ReportEnvelope,
  created_at: report.created_at,
});

export const getReports = async (): Promise<ReportData[]> => {
  try {
    const rows = await giatLaporApi.listReports();
    return (rows || []).map(toReport);
  } catch (error) {
    console.error('Error fetching principal reports:', error);
    return [];
  }
};

export const getReportById = async (id: string): Promise<ReportData | null> => {
  try {
    if (!id) return null;
    return toReport(await giatLaporApi.getReport(id));
  } catch (error) {
    console.error('Error fetching report by ID:', error);
    return null;
  }
};

export const saveReport = async (report: Partial<ReportData>): Promise<string> => {
  try {
    const now = new Date().toISOString();
    const payload = reportPayload({ ...report, updated_at: now });

    if (report.id && report.id.trim() !== '') {
      const id = report.id.trim();
      await giatLaporApi.updateReport(id, payload);
      return id;
    }
    const created = await giatLaporApi.createReport({ ...payload, created_at: now });
    return created?.id ?? '';
  } catch (error) {
    console.error('Error saving report:', error);
    throw error;
  }
};

export const deleteReport = async (id: string): Promise<void> => {
  if (!id || typeof id !== 'string' || id.trim() === '') {
    console.warn('deleteReport ignored: ID is empty or invalid', id);
    return;
  }
  try {
    await giatLaporApi.deleteReport(id.trim());
  } catch (error) {
    console.error('Error deleting report:', error);
    throw error;
  }
};

// ============================================
// RAB BUDGETS CRUD
// ============================================

interface RabEnvelope {
  __kind: 'rab';
  summary: WeeklyBudgetSummary | null;
  extra: Partial<RABData>;
}

const isRabEnvelope = (v: unknown): v is RabEnvelope =>
  !!v && typeof v === 'object' && !Array.isArray(v) && (v as RabEnvelope).__kind === 'rab';

const asExpenseItems = (v: unknown): ExpenseItem[] => (Array.isArray(v) ? (v as ExpenseItem[]) : []);

const asWeeklySummary = (v: unknown): WeeklyBudgetSummary | undefined => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
  const s = v as WeeklyBudgetSummary;
  return Array.isArray(s?.total) ? s : undefined;
};

const toRAB = (row: RawRabRow): RABData => {
  const env = isRabEnvelope(row.weekly_summary) ? row.weekly_summary : null;
  const extra: Partial<RABData> = env?.extra ?? {};
  return {
    id: String(row.id),
    user_id: row.user_id ?? '',
    status: (row.status ?? 'draft') as RABStatus,
    submittedAt: extra.submittedAt,
    reviewedAt: extra.reviewedAt,
    reviewComment: extra.reviewComment,
    rabType: extra.rabType ?? 'lembaga',
    activityName: extra.activityName ?? '',
    institutionName: row.institution_name ?? '',
    period: row.period ?? '',
    year: String(row.year ?? ''),
    routineExpenses: asExpenseItems(row.routine_expenses),
    incidentalExpenses: asExpenseItems(row.incidental_expenses),
    weeklySummary: env ? env.summary ?? undefined : asWeeklySummary(row.weekly_summary),
    signatureKabidUmum: extra.signatureKabidUmum ?? null,
    signatureBendaharaYayasan: extra.signatureBendaharaYayasan ?? null,
    signatureSekretarisYayasan: extra.signatureSekretarisYayasan ?? null,
    signatureKetuaYayasan: extra.signatureKetuaYayasan ?? null,
    signatureKepalaMTA: extra.signatureKepalaMTA ?? null,
    created_at: row.created_at ?? undefined,
    updated_at: row.updated_at ?? undefined,
  };
};

/** Field RABData yang tidak punya kolom di `rab_budgets`. */
const RAB_EXTRA_FIELDS = [
  'submittedAt', 'reviewedAt', 'reviewComment',
  'rabType', 'activityName',
  'signatureKabidUmum', 'signatureBendaharaYayasan', 'signatureSekretarisYayasan',
  'signatureKetuaYayasan', 'signatureKepalaMTA',
] as const;

const rabPayload = (rab: Partial<RABData>): Record<string, unknown> => {
  const extra: Record<string, unknown> = {};
  for (const key of RAB_EXTRA_FIELDS) {
    if (rab[key] !== undefined) extra[key] = rab[key];
  }
  return {
    user_id: rab.user_id ?? '',
    institution_name: rab.institutionName ?? '',
    period: rab.period ?? '',
    year: rab.year ?? '',
    status: rab.status ?? 'draft',
    routine_expenses: rab.routineExpenses ?? [],
    incidental_expenses: rab.incidentalExpenses ?? [],
    // Amplop: weeklySummary asli + field tanpa kolom D1.
    weekly_summary: { __kind: 'rab', summary: rab.weeklySummary ?? null, extra } satisfies RabEnvelope,
    created_at: rab.created_at,
  };
};

export const getRABs = async (): Promise<RABData[]> => {
  try {
    const rows = await giatLaporApi.listRabs();
    return (rows || []).map(toRAB);
  } catch (error) {
    console.error('Error fetching RAB list:', error);
    return [];
  }
};

/** /api/giat-lapor/rab/:id tidak punya GET satu baris — ambil daftar lalu cari. */
export const getRABById = async (id: string): Promise<RABData | null> => {
  try {
    if (!id) return null;
    const rows = await giatLaporApi.listRabs();
    const row = (rows || []).find((r) => String(r.id) === id);
    return row ? toRAB(row) : null;
  } catch (error) {
    console.error('Error fetching RAB by ID:', error);
    return null;
  }
};

export const saveRAB = async (rab: Partial<RABData>): Promise<string> => {
  try {
    const now = new Date().toISOString();
    const payload = rabPayload({ ...rab, updated_at: now });

    if (rab.id && rab.id.trim() !== '') {
      const id = rab.id.trim();
      await giatLaporApi.updateRab(id, payload);
      return id;
    }
    const created = await giatLaporApi.createRab({ ...payload, created_at: now });
    return created?.id ?? '';
  } catch (error) {
    console.error('Error saving RAB:', error);
    throw error;
  }
};

export const deleteRAB = async (id: string): Promise<void> => {
  if (!id || typeof id !== 'string' || id.trim() === '') {
    console.warn('deleteRAB ignored: ID is empty or invalid', id);
    return;
  }
  try {
    await giatLaporApi.deleteRab(id.trim());
  } catch (error) {
    console.error('Error deleting RAB:', error);
    throw error;
  }
};

// ============================================
// INTERNAL MEMOS CRUD
// ============================================

// Setiap baris tabel di-serialize menjadi JSON string sebelum simpan, dan
// deserialkan kembali saat membaca (kolom `tables` D1 memuat array ini sebagai
// JSON; bentuknya sama dengan 3 baris yang lebih dulu ada di D1).
const serializeTables = (tables: any[]): any[] => {
  if (!Array.isArray(tables)) return tables;
  return tables.map(t => ({
    ...t,
    rows: Array.isArray(t.rows) ? t.rows.map((r: any) => JSON.stringify(r)) : t.rows
  }));
};

const deserializeTables = (tables: any[]): any[] => {
  if (!Array.isArray(tables)) return tables;
  return tables.map(t => ({
    ...t,
    rows: Array.isArray(t.rows)
      ? t.rows.map((r: any) => {
          if (typeof r === 'string') {
            try { return JSON.parse(r); } catch { return r; }
          }
          return r;
        })
      : t.rows
  }));
};

/** Worker sudah JSON.parse kolom `tables`; tetap tahan bila yang datang string. */
const asTableList = (value: unknown): any[] => {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

/** 0/1 (atau boolean/string) -> boolean yang pasti untuk UI. */
const asBool = (value: unknown): boolean =>
  value === true || value === 1 || value === '1' || value === 'true';

const asText = (value: unknown): string => (value === null || value === undefined ? '' : String(value));

const asMemoStatus = (value: unknown): MemoStatus => {
  const s = asText(value);
  return (MEMO_STATUSES as string[]).includes(s) ? (s as MemoStatus) : 'draft';
};

/** `letterhead` bisa berupa objek (Worker JSON) atau string JSON mentah. */
const asLetterhead = (value: unknown): MemoData['letterhead'] => {
  if (value && typeof value === 'object') return value as MemoData['letterhead'];
  if (typeof value === 'string' && value.trim()) {
    try { return JSON.parse(value) as MemoData['letterhead']; } catch { return undefined; }
  }
  return undefined;
};

const toMemo = (row: RawMemoRow): MemoData => ({
  id: String(row.id),
  user_id: asText(row.user_id),
  institution: row.institution ? asText(row.institution) : undefined,
  letterhead: asLetterhead(row.letterhead),
  memo_number: asText(row.memo_number),
  document_title: asText(row.document_title) || 'MEMO INTERNAL',
  subject: asText(row.subject),
  // Kolom D1 bernama from_field/to_field karena `from`/`to` kata kunci SQL.
  from: asText(row.from_field),
  to: asText(row.to_field),
  show_from_to: asBool(row.show_from_to),
  show_mudir: asBool(row.show_mudir),
  date: asText(row.date),
  tables: deserializeTables(asTableList(row.tables)) as MemoTable[],
  opening: asText(row.opening),
  description: asText(row.description),
  signatory_name: asText(row.signatory_name),
  signatory_role: asText(row.signatory_role),
  logo_left_url: asText(row.logo_left_url),
  logo_right_url: asText(row.logo_right_url),
  signature_url: asText(row.signature_url),
  stamp_url: asText(row.stamp_url),
  mudir_signature_url: asText(row.mudir_signature_url),
  mudir_stamp_url: asText(row.mudir_stamp_url),
  mudir_name: asText(row.mudir_name),
  created_at: row.created_at ? asText(row.created_at) : undefined,
  updated_at: row.updated_at ? asText(row.updated_at) : undefined,
  status: asMemoStatus(row.status),
  sent_to_foundation_at: row.sent_to_foundation_at ? asText(row.sent_to_foundation_at) : undefined,
});

const memoPayload = (memo: Partial<MemoData>): Record<string, unknown> => ({
  user_id: memo.user_id ?? '',
  memo_number: memo.memo_number ?? '',
  document_title: memo.document_title ?? 'MEMO INTERNAL',
  subject: memo.subject ?? '',
  // `from`/`to` dibaca Worker lebih dulu; from_field/to_field ikut dikirim agar
  // cocok dengan nama kolom D1 bila rute berubah.
  from: memo.from ?? '',
  to: memo.to ?? '',
  from_field: memo.from ?? '',
  to_field: memo.to ?? '',
  date: memo.date ?? '',
  opening: memo.opening ?? '',
  description: memo.description ?? '',
  signatory_name: memo.signatory_name ?? '',
  signatory_role: memo.signatory_role ?? '',
  status: memo.status ?? 'draft',
  tables: serializeTables(memo.tables ?? []),
  signature_url: memo.signature_url ?? '',
  stamp_url: memo.stamp_url ?? '',
  mudir_name: memo.mudir_name ?? '',
  mudir_signature_url: memo.mudir_signature_url ?? '',
  mudir_stamp_url: memo.mudir_stamp_url ?? '',
  // Worker menyimpannya sebagai 0/1.
  show_mudir: memo.show_mudir === true,
  show_from_to: memo.show_from_to === true,
  logo_left_url: memo.logo_left_url ?? '',
  logo_right_url: memo.logo_right_url ?? '',
  sent_to_foundation_at: memo.sent_to_foundation_at ?? null,
  institution: memo.institution ?? null,
  letterhead: memo.letterhead ?? null,
  created_at: memo.created_at,
});

export const getMemos = async (): Promise<MemoData[]> => {
  try {
    const rows = await giatLaporApi.listMemos();
    return (rows || []).map(toMemo);
  } catch (error) {
    console.error('Error fetching memos:', error);
    return [];
  }
};

export const getMemoById = async (id: string): Promise<MemoData | null> => {
  try {
    if (!id) return null;
    return toMemo(await giatLaporApi.getMemo(id));
  } catch (error) {
    console.error('Error fetching memo by ID:', error);
    return null;
  }
};

export const saveMemo = async (memo: Partial<MemoData>): Promise<string> => {
  try {
    const now = new Date().toISOString();
    const payload = toPlain(memoPayload({ ...memo, updated_at: now }));

    if (memo.id && memo.id.trim() !== '') {
      const id = memo.id.trim();
      await giatLaporApi.updateMemo(id, payload);
      return id;
    }
    const created = await giatLaporApi.createMemo({ ...payload, created_at: now });
    return created?.id ?? '';
  } catch (error) {
    console.error('Error saving memo:', error);
    throw error;
  }
};

export const deleteMemo = async (id: string): Promise<void> => {
  if (!id || typeof id !== 'string' || id.trim() === '') {
    console.warn('deleteMemo ignored: ID is empty or invalid', id);
    return;
  }
  try {
    await giatLaporApi.deleteMemo(id.trim());
  } catch (error) {
    console.error('Error deleting memo:', error);
    throw error;
  }
};
