/**
 * Aturan sinkronisasi form Edit Santri dari prop `student`.
 * Form hanya dimuat ulang saat dialog dibuka atau beralih ke santri lain,
 * supaya isian yang sedang diketik tidak tertimpa ketika komponen induk
 * membuat ulang objek `student` akibat re-render.
 */
export interface EditStudentIdentity {
  id?: string;
  id_santri?: string;
  nama?: string;
}

export function getEditStudentSyncKey(student: EditStudentIdentity | null | undefined): string {
  if (!student) return '';
  return String(student.id || student.id_santri || student.nama || '');
}

export function shouldSyncEditStudentForm(params: {
  isOpen: boolean;
  lastSyncedKey: string | null;
  studentKey: string;
}): boolean {
  if (!params.isOpen || !params.studentKey) return false;
  return params.lastSyncedKey !== params.studentKey;
}
