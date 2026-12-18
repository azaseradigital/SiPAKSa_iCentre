export interface AutoTeacherSelectionParams {
  selectedTeacherName: string;
  lastAutoSelectedTeacher: string;
  displayName?: string;
  teacherList: string[];
  isSameTeacher: (a: string, b: string) => boolean;
}

/**
 * Guru yang harus dipilih otomatis; `null` berarti pilihan manual pengguna
 * dipertahankan sehingga refresh daftar santri tidak menimpanya.
 */
export function resolveAutoSelectedTeacher(params: AutoTeacherSelectionParams): string | null {
  const { selectedTeacherName, lastAutoSelectedTeacher, displayName, teacherList, isSameTeacher } = params;
  const isManualSelection = !!selectedTeacherName && selectedTeacherName !== lastAutoSelectedTeacher;
  if (isManualSelection) return null;

  if (displayName) {
    const match = teacherList.find(t => isSameTeacher(t, displayName));
    if (match) return match;
    if (teacherList.length > 0) return displayName;
    return null;
  }

  if (teacherList.length > 0 && !selectedTeacherName) return teacherList[0];
  return null;
}
