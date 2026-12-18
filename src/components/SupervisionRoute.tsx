import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Skeleton } from '@/components/ui/skeleton';

export const isYayasanContext = (
  role?: string | null,
  position?: string | null,
  roles: string[] = [],
  positions: string[] = []
): boolean => {
  const allValues = [role || '', position || '', ...roles, ...positions]
    .map(value => value.toLowerCase().trim());
  return allValues.some(value =>
    value === 'pengurus_yayasan' || value === 'pengurus yayasan' || value === 'yayasan'
  );
};

export const hasSupervisionAccess = (
  role?: string,
  position?: string,
  roles: string[] = [],
  positions: string[] = []
): boolean => {
  const allRoles = [role || '', ...roles].map(r => r.toLowerCase().trim());
  const allPositions = [position || '', ...positions].map(p => p.toLowerCase().trim());

  const matchesAny = (list: string[], keyword: string) => list.some(item => item.includes(keyword));

  // 1. Admin Utama / Super Admin
  const isAdminUtama = matchesAny(allRoles, 'admin') || matchesAny(allPositions, 'admin');

  // 2. Kepala Sekolah
  const isKepalaSekolah = matchesAny(allRoles, 'kepala') || matchesAny(allPositions, 'kepala');

  // 3. Kesiswaan
  const isKesiswaan = matchesAny(allRoles, 'kesiswaan') || matchesAny(allPositions, 'kesiswaan');

  // 4. Yayasan
  const isYayasan = matchesAny(allRoles, 'yayasan') || matchesAny(allPositions, 'yayasan');

  return isAdminUtama || isKepalaSekolah || isKesiswaan || isYayasan;
};

export const hasQuestionManagementAccess = (
  role?: string,
  position?: string,
  roles: string[] = [],
  positions: string[] = []
): boolean => {
  const allRoles = [role || '', ...roles].map(r => r.toLowerCase().trim());
  const allPositions = [position || '', ...positions].map(p => p.toLowerCase().trim());

  const matchesAny = (list: string[], keyword: string) => list.some(item => item.includes(keyword));

  const isAdminUtama = matchesAny(allRoles, 'admin') || matchesAny(allPositions, 'admin');
  const isKepalaSekolah = matchesAny(allRoles, 'kepala') || matchesAny(allPositions, 'kepala');

  return isAdminUtama || isKepalaSekolah;
};

const SupervisionRoute: React.FC = () => {
  const { currentUser, role, position, roles, positions, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-10 w-24" />
        </div>
      </div>
    );
  }

  const isAllowed = currentUser && hasSupervisionAccess(role, position, roles || [], positions || []);

  if (!isAllowed) {
    console.log(`[SupervisionRoute] Access denied for user: ${currentUser?.email}, Role: '${role}', Position: '${position}'`);
    return <Navigate to="/home" replace />;
  }

  return <Outlet />;
};

export const SupervisionWriteRoute: React.FC = () => {
  const { role, position, roles, positions, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Skeleton className="h-10 w-full max-w-md" />
      </div>
    );
  }

  if (isYayasanContext(role, position, roles || [], positions || [])) {
    const listRoute = location.pathname.startsWith('/general-supervision')
      ? '/general-supervision'
      : '/tahfidz-supervision';
    return <Navigate to={listRoute} replace />;
  }

  return <Outlet />;
};

export default SupervisionRoute;
