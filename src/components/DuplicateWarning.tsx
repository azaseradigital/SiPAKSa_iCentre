/**
 * DuplicateWarning - Komponen peringatan duplikat santri
 *
 * Tampilan berbeda sesuai tingkat keparahan:
 *   critical → merah, blokir keras
 *   warning  → oranye, minta konfirmasi
 *   info     → biru/abu, nama kebetulan sama tapi identitas berbeda
 */

import React from 'react';
import { ShieldAlert, AlertTriangle, Info } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import type { DuplicateCheckResult, DuplicateMatch } from '@/hooks/useDuplicateCheck';
import { isActiveStudentRecord } from '@/utils/studentDuplicatePolicy';

// ─── Label tipe match ──────────────────────────────────────────────────────

function matchTypeLabel(type: DuplicateMatch['type']): string {
  switch (type) {
    case 'nik_only':      return 'NIK Sama';
    case 'nisn_only':     return 'NISN Sama';
    case 'nis_only':      return 'NIS Sama';
    case 'name_nik':      return 'Nama + NIK';
    case 'name_nisn':     return 'Nama + NISN';
    case 'name_nis':      return 'Nama + NIS';
    case 'name_parent':   return 'Nama + Ortu';
    case 'name_phone':    return 'Nama + HP Ortu';
    case 'name_birthdate':return 'Nama + Tgl Lahir';
    case 'name_only':     return 'Nama Sama';
    default:              return type;
  }
}

// ─── Konfigurasi tampilan per severity ────────────────────────────────────

function severityConfig(severity: DuplicateMatch['severity']) {
  switch (severity) {
    case 'critical':
      return {
        border: 'border-red-400 bg-red-50 dark:bg-red-950/40 dark:border-red-700',
        icon: <ShieldAlert className="h-4 w-4 text-red-500" />,
        titleColor: 'text-red-700 dark:text-red-400',
        badgeVariant: 'destructive' as const,
        title: '🚫 Duplikat Terkonfirmasi',
        desc: 'Data ini sangat mungkin sudah ada di database berdasarkan identitas yang cocok.',
      };
    case 'warning':
      return {
        border: 'border-orange-400 bg-orange-50 dark:bg-orange-950/40 dark:border-orange-700',
        icon: <AlertTriangle className="h-4 w-4 text-orange-500" />,
        titleColor: 'text-orange-700 dark:text-orange-400',
        badgeVariant: 'secondary' as const,
        title: '⚠️ Kemungkinan Duplikat',
        desc: 'Nama dan sebagian data cocok. Periksa kembali sebelum menyimpan.',
      };
    case 'info':
    default:
      return {
        border: 'border-blue-300 bg-blue-50 dark:bg-blue-950/40 dark:border-blue-700',
        icon: <Info className="h-4 w-4 text-blue-500" />,
        titleColor: 'text-blue-700 dark:text-blue-400',
        badgeVariant: 'outline' as const,
        title: 'ℹ️ Nama Kebetulan Sama',
        desc: 'Nama ini sudah ada, namun NIK/NISN/NIS dan data lain berbeda — kemungkinan orang yang berbeda. Aman dilanjutkan.',
      };
  }
}

// ─── Komponen utama ────────────────────────────────────────────────────────

interface DuplicateWarningProps {
  result: DuplicateCheckResult;
  className?: string;
}

function MatchRow({ match }: { match: DuplicateMatch }) {
  const s = match.matchedStudent;
  const isActive = isActiveStudentRecord(s.status);
  const statusLower = String(s.status || '').toLowerCase();
  const classLower = String(s.kelas || '').toLowerCase();
  const isCalon = !isActive && (statusLower.includes('calon') || classLower.includes('calon'));
  const angkatan = String(s.angkatan ?? '').trim();
  const cfg = severityConfig(match.severity);

  return (
    <div className="flex items-start gap-2.5 py-2 border-b border-current/10 last:border-0">
      <Badge variant={cfg.badgeVariant} className="text-[10px] shrink-0 mt-0.5 px-1.5">
        {matchTypeLabel(match.type)}
      </Badge>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-gray-800 dark:text-gray-200 truncate">
          {s.nama}
        </p>
        <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 flex flex-wrap gap-x-2">
          {s.tingkat && <span>{s.tingkat}</span>}
          {s.kelas  && <span>Kelas {s.kelas}</span>}
          {isCalon ? (
            <span className="text-orange-600 font-medium">
              ● Calon{angkatan ? ` ${angkatan}` : ''} (jenjang berikutnya)
            </span>
          ) : (
            <span className={isActive ? 'text-emerald-600 font-medium' : 'text-gray-400'}>
              {isActive ? '● Aktif' : `● ${s.status || 'Tidak Aktif'}`}
            </span>
          )}
        </p>
        <p className="text-[11px] text-gray-600 dark:text-gray-300 mt-0.5 italic">
          {match.reason}
        </p>
      </div>
    </div>
  );
}

export function DuplicateWarning({ result, className = '' }: DuplicateWarningProps) {
  if (!result.hasDuplicate) return null;

  // Tentukan severity tertinggi dari semua match
  const highestSeverity: DuplicateMatch['severity'] =
    result.matches.some(m => m.severity === 'critical') ? 'critical' :
    result.matches.some(m => m.severity === 'warning')  ? 'warning'  : 'info';

  const cfg = severityConfig(highestSeverity);

  return (
    <Alert className={`border-2 ${cfg.border} ${className}`}>
      {cfg.icon}
      <AlertTitle className={`text-sm font-semibold ${cfg.titleColor}`}>
        {cfg.title}
      </AlertTitle>
      <AlertDescription className="mt-2 space-y-0">
        <div className="rounded-md overflow-hidden divide-y divide-gray-100 border border-gray-200 bg-white dark:bg-gray-900">
          {result.matches.map((match, i) => (
            <MatchRow key={i} match={match} />
          ))}
        </div>
        <p className={`text-[11px] mt-2 ${cfg.titleColor} opacity-80`}>
          {cfg.desc}
        </p>
      </AlertDescription>
    </Alert>
  );
}

// ─── Badge inline (untuk tabel/list) ──────────────────────────────────────

export function DuplicateInlineBadge({ result }: { result: DuplicateCheckResult }) {
  if (!result.hasDuplicate) return null;
  const isCritical = result.matches.some(m => m.severity === 'critical');
  const isWarning  = result.matches.some(m => m.severity === 'warning');
  return (
    <Badge
      variant={isCritical ? 'destructive' : isWarning ? 'secondary' : 'outline'}
      className="text-xs gap-1"
    >
      {isCritical ? <ShieldAlert className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
      {isCritical ? 'Duplikat Terkonfirmasi' : isWarning ? 'Perlu Dicek' : 'Nama Sama'}
    </Badge>
  );
}
