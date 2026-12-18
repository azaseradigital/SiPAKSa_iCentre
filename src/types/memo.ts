import type { MemoLetterhead } from '../config/memoLetterhead';

export interface MemoTable {
  id: string;
  title: string;
  headers: string[];
  rows: string[][];
}

export interface MemoData {
  id: string;
  user_id: string;
  /**
   * Lembaga pembuat memo — menentukan kop surat & siapa yang boleh melihatnya.
   * Memo lama tidak punya field ini dan dianggap milik MTA.
   */
  institution?: string;
  /** Snapshot kop yang dipakai memo ini (hasil suntingan pemohon, opsional). */
  letterhead?: Partial<MemoLetterhead>;
  memo_number: string;
  document_title?: string;
  subject: string;
  from: string;
  to: string;
  show_from_to?: boolean;
  show_mudir?: boolean;
  date: string;
  tables: MemoTable[];
  opening?: string;
  description: string;
  signatory_name: string;
  signatory_role: string;
  logo_left_url?: string;
  logo_right_url?: string;
  signature_url?: string;
  stamp_url?: string;
  mudir_signature_url?: string;
  mudir_stamp_url?: string;
  mudir_name?: string;
  created_at?: string;
  updated_at?: string;
  status: 'draft' | 'final' | 'sent_to_foundation';
  sent_to_foundation_at?: string;
}
