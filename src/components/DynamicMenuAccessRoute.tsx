import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useMenuPermissions, isOrtuStaticRoute } from '@/hooks/useMenuPermissions';
import { profileHasStaffEvidence } from '@/lib/authRole';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * Menegakkan rule dinamis Akses Menu pada URL langsung, bukan hanya pada sidebar.
 * Route tanpa rule aktif tetap memakai guard/izin statis yang telah ada.
 */
const DynamicMenuAccessRoute: React.FC = () => {
  const { currentUser, role, roles, position, positions, institution, displayName, loading: authLoading } = useAuth();
  const { loading: permissionsLoading, canAccess } = useMenuPermissions();
  const location = useLocation();

  if (authLoading || permissionsLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    );
  }

  if (!currentUser) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }

  const userIdent = {
    email: currentUser.email,
    displayName: displayName || currentUser.displayName,
    uid: currentUser.uid,
  };

  // Wali murni memakai whitelist statis (bukan rule D1 yang tak pernah memuat
  // role ortu). Akun guru-yang-juga-wali tetap dievaluasi dengan rule seperti biasa.
  const isOrtuOnly =
    role === 'ortu' && !profileHasStaffEvidence({ role, roles, position, positions });
  const allowed = isOrtuOnly
    ? isOrtuStaticRoute(location.pathname)
    : canAccess(location.pathname, [role || '', ...(roles || [])], institution || '', userIdent);

  if (!allowed) {
    if (isOrtuOnly) return <Navigate to="/ortu-dashboard" replace />;
    // /home adalah tujuan redirect staf. Bila halaman itu sendiri dicabut lewat
    // deny list per guru, redirect ke /home akan berputar — tampilkan layar
    // blokir yang jujur sebagai gantinya.
    if (location.pathname === '/home') {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
          <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center space-y-3">
            <h1 className="text-lg font-bold text-slate-800">Akses menu dicabut</h1>
            <p className="text-sm text-slate-600">
              Akses Anda ke halaman ini sedang dicabut oleh Admin. Hubungi Admin atau
              Kepala Sekolah untuk mengembalikannya.
            </p>
          </div>
        </div>
      );
    }
    return <Navigate to="/home" replace />;
  }

  return <Outlet />;
};

export default DynamicMenuAccessRoute;