export interface AcademicEventLike {
  id?: string;
  title: string;
  startDate: string;
  endDate: string;
  cat: 'akademik' | 'ujian' | 'libur' | 'kegiatan';
  desc?: string;
  lembaga?: string;
  tp?: string;
}

export function normalizeAcademicTp(value?: string | null): string {
  if (!value) return '2025/2026';
  const trimmed = value.trim();
  const match = trimmed.match(/(\d{4})\s*/);
  if (!match) return trimmed;
  const startYear = match[1];
  const endYear = String(Number(startYear) + 1);
  return `${startYear}/${endYear}`;
}

export function buildAcademicPresetEventsForTp(tp: string, baseEvents: AcademicEventLike[]): AcademicEventLike[] {
  const normalizedTp = normalizeAcademicTp(tp);
  const [startYear] = normalizedTp.split('/').map(Number);

  return baseEvents.map((event) => {
    const [y, m, d] = event.startDate.split('-').map(Number);
    const shiftedDate = new Date(startYear, m - 1, d);
    const shiftedStart = `${shiftedDate.getFullYear()}-${String(shiftedDate.getMonth() + 1).padStart(2, '0')}-${String(shiftedDate.getDate()).padStart(2, '0')}`;

    const [endY, endM, endD] = event.endDate.split('-').map(Number);
    const shiftedEndDate = new Date(startYear, endM - 1, endD);
    const shiftedEnd = `${shiftedEndDate.getFullYear()}-${String(shiftedEndDate.getMonth() + 1).padStart(2, '0')}-${String(shiftedEndDate.getDate()).padStart(2, '0')}`;

    return {
      ...event,
      startDate: shiftedStart,
      endDate: shiftedEnd,
      tp: normalizedTp,
    };
  });
}

export function isAcademicEventInTp(event: Partial<AcademicEventLike>, tp: string): boolean {
  const normalizedTp = normalizeAcademicTp(tp);
  return event.tp ? event.tp === normalizedTp : true;
}

export function getEventDisplayAbbr(ev: { title: string; abbr?: string }): string {
  if (ev.abbr && ev.abbr.trim()) return ev.abbr.trim();

  const title = ev.title ? ev.title.trim() : '';
  if (!title) return '';
  if (title.length <= 12) return title;

  const lower = title.toLowerCase();
  if (lower.includes('hari pertama')) return 'Hari Pertama';
  if (lower.includes('mpls')) return 'MPLS';
  if (lower.includes('bela negara')) return 'Bela Negara';
  if (lower.includes('kemerdekaan') || lower.includes('hut ri')) return 'HUT RI';
  if (lower.includes('anbk')) return 'ANBK';
  if (lower.includes('sulingjar')) return 'Sulingjar';
  if (lower.includes('maulid')) return 'Maulid Nabi';
  if (lower.includes('tengah semester') || lower.includes('asts') || lower.includes('pts')) return 'ASTS';
  if (lower.includes('akhir semester') && lower.includes('libur')) return 'Libur Sem 1';
  if (lower.includes('akhir semester') || lower.includes('psas') || lower.includes('pas')) return 'PSAS 1';
  if (lower.includes('laporan hasil') || lower.includes('rapor')) return 'Rapor Sem 1';
  if (lower.includes('porsenitas')) return 'Porsenitas';
  if (lower.includes('tahun baru')) return 'Tahun Baru';
  if (lower.includes('isro') || lower.includes('isra')) return 'Isra Miraj';
  if (lower.includes('awal ramadhan') || lower.includes('awal ramadan')) return 'Libur Ramadan';
  if (lower.includes('pesantren')) return 'Pesantren';
  if (lower.includes('idul fitri') && lower.includes('libur')) return 'Libur Idul Fitri';
  if (lower.includes('idul fitri')) return 'Idul Fitri';
  if (lower.includes('nyepi')) return 'Hari Nyepi';
  if (lower.includes('imlek')) return 'Tahun Baru Imlek';
  if (lower.includes('kemah')) return 'Kemah Besar';
  if (lower.includes('genre')) return 'Genre Sekolah';

  const words = title.split(/\s+/).filter(w => !['dan', 'ke', 'di', 'pada', 'yang', 'dan/atau', 'atau', 'tp', 't.p'].includes(w.toLowerCase()));
  if (words.length >= 2) {
    const combined = `${words[0]} ${words[1]}`;
    if (combined.length <= 12) return combined;
  }
  return title.slice(0, 10) + '…';
}

export interface UserAuthPermissions {
  role?: string | null;
  position?: string | null;
  roles?: (string | null | undefined)[];
  positions?: (string | null | undefined)[];
}

/**
 * Memeriksa apakah user memiliki hak edit di Kalender (Admin, Super Admin, Kepala Sekolah, Kesiswaan, TU).
 * Mendukung single string (role/position) dan array (roles[]/positions[]) dengan substring matching (misal 'kesiswaan', 'waka_kesiswaan').
 */
export function canEditKalender(auth: UserAuthPermissions): boolean {
  const roleLower = (auth.role || '').toLowerCase();
  const posLower = (auth.position || '').toLowerCase();
  const rolesLower = (auth.roles || []).filter(Boolean).map(r => String(r).toLowerCase());
  const positionsLower = (auth.positions || []).filter(Boolean).map(p => String(p).toLowerCase());

  return (
    // Single string checks
    roleLower === 'admin' ||
    roleLower === 'super_admin' ||
    roleLower === 'superadmin' ||
    roleLower.includes('kepala_sekolah') ||
    roleLower.includes('kepsek') ||
    roleLower.includes('kesiswaan') ||
    roleLower === 'tu' ||
    roleLower.includes('tata_usaha') ||
    posLower.includes('admin') ||
    posLower.includes('super admin') ||
    posLower.includes('kepala sekolah') ||
    posLower.includes('kepsek') ||
    posLower.includes('kesiswaan') ||
    posLower.includes('tata usaha') ||
    posLower.includes('staf tu') ||
    // Array roles[] checks
    rolesLower.includes('admin') ||
    rolesLower.includes('super_admin') ||
    rolesLower.includes('superadmin') ||
    rolesLower.some(r => r.includes('kesiswaan')) ||
    rolesLower.some(r => r.includes('kepala_sekolah') || r.includes('kepsek')) ||
    rolesLower.some(r => r.includes('tu') || r.includes('tata_usaha')) ||
    // Array positions[] checks
    positionsLower.includes('admin') ||
    positionsLower.includes('super admin') ||
    positionsLower.some(p => p.includes('kesiswaan')) ||
    positionsLower.some(p => p.includes('kepala sekolah') || p.includes('kepsek')) ||
    positionsLower.some(p => p.includes('tata usaha') || p.includes('staf tu'))
  );
}

