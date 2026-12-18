import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom'; // Import Outlet
import { useAuth } from '@/contexts/AuthContext';
import { Skeleton } from '@/components/ui/skeleton';

interface ProtectedRouteProps {
  allowedRoles?: string[];
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ allowedRoles }) => {
  const { currentUser, loading, role, roles = [] } = useAuth();
  const location = useLocation();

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

  if (!currentUser) {
    // Simpan halaman yang diminta supaya setelah login user dikembalikan ke sana
    // (mis. membuka /laporan-musyrif langsung dari tautan / bookmark).
    const tujuan = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${tujuan}`} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const userRoles = [
      (role || '').toLowerCase().trim(),
      ...roles.map(r => (r || '').toLowerCase().trim()),
    ].filter(Boolean);
    const normalizedAllowed = allowedRoles.map(r => (r || '').toLowerCase().trim());
    const hasRole = userRoles.some(r => normalizedAllowed.includes(r));
    if (!hasRole) {
      return <Navigate to="/home" replace />;
    }
  }

  // Jika terautentikasi, render Outlet untuk rute anak
  return <Outlet />;
};

export default ProtectedRoute;