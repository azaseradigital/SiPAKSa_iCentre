import { useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { formatInstitution } from '@/lib/utils';

const ADMIN_ROLES = ['admin', 'super_admin', 'superadmin'];

function isAdminRole(role?: string | null, roles?: string[] | null): boolean {
  const r = (role || '').toLowerCase().trim();
  const list = (roles || []).map(x => String(x).toLowerCase().trim());
  return ADMIN_ROLES.some(a => r === a || list.includes(a));
}

/** Staf yang ditugaskan ke unit/kelas TK (lembaga TKTA). */
export function useIsTktaAssigned(): boolean {
  const { institution, assignedLembaga, assignedClass } = useAuth();

  return useMemo(
    () => [assignedLembaga, institution, assignedClass]
      .some(value => formatInstitution(value || '') === 'TKTA'),
    [institution, assignedLembaga, assignedClass]
  );
}

/**
 * TKTA hanya boleh dilihat oleh staf TKTA itu sendiri dan admin pusat.
 * Staf lembaga lain tidak boleh melihat TKTA di dashboard, laporan, maupun
 * filter lembaga.
 */
export function useCanSeeTkta(): boolean {
  const { role, roles } = useAuth();
  const isTktaAssigned = useIsTktaAssigned();
  return useMemo(() => isAdminRole(role, roles) || isTktaAssigned, [role, roles, isTktaAssigned]);
}
