export function getOfficialLembagaFullName(lembaga: string): string {
  switch (lembaga) {
    case 'MTA':
      return 'Manzhumah Takhoshush Al-Qur\'an At-Tauhid (MTA At-Tauhid)';
    case 'SDITA':
      return 'SD Islam Tahfizh Al-Qur\'an At-Tauhid (SDITA At-Tauhid)';
    case 'SMPITA':
      return 'SMP Islam Tahfizh Al-Qur\'an At-Tauhid (SMPITA At-Tauhid)';
    case 'SMAITA':
      return 'SMA Islam Tahfizh Al-Qur\'an At-Tauhid (SMAITA At-Tauhid)';
    default:
      return `${lembaga} - Islamic Centre At-Tauhid`;
  }
}
