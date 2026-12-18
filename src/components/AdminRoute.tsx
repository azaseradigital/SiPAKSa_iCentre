import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Skeleton } from '@/components/ui/skeleton';

const AdminRoute: React.FC = () => {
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

  const userRoles = roles || [];
  const userPositions = positions || [];

  const isKesiswaan = (role || '').toLowerCase().includes('kesiswaan') ||
                      (position || '').toLowerCase().includes('kesiswaan') ||
                      userRoles.some(r => (r || '').toLowerCase().includes('kesiswaan')) ||
                      userPositions.some(p => (p || '').toLowerCase().includes('kesiswaan'));

  // Periksa apakah pengguna adalah admin ATAU memiliki posisi TU/Kepala Sekolah/Kesiswaan/Admin/Super Admin
  const hasRequiredAccess = currentUser && (
    role === 'admin' ||
    role === 'super_admin' ||
    role === 'superadmin' ||
    role === 'kepala_sekolah' ||
    role === 'kepsek' ||
    role === 'tu' ||
    role === 'tata_usaha' ||
    userRoles.includes('admin') ||
    userRoles.includes('super_admin') ||
    userRoles.includes('superadmin') ||
    userRoles.includes('kepala_sekolah') ||
    userRoles.includes('kepsek') ||
    userRoles.includes('tu') ||
    userRoles.includes('tata_usaha') ||
    position === 'TU' ||
    position === 'Tata Usaha' ||
    position === 'Kepala Sekolah' ||
    position === 'Admin' ||
    position === 'Super Admin' ||
    userPositions.includes('TU') ||
    userPositions.includes('Tata Usaha') ||
    userPositions.includes('Kepala Sekolah') ||
    userPositions.includes('Admin') ||
    userPositions.includes('Super Admin') ||
    isKesiswaan
  );

  if (!hasRequiredAccess) {
    console.log(`Access denied. Current user authenticated: ${!!currentUser}, Role: '${role}', Position: '${position}'`);
    return <Navigate to="/home" replace />;
  }

  // Jika terautentikasi dan memiliki akses yang diperlukan, render Outlet untuk rute anak
  return <Outlet />;
};

export default AdminRoute;