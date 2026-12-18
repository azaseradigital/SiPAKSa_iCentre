import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Skeleton } from '@/components/ui/skeleton';

const AsramaRoute: React.FC = () => {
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

  // Allowed roles for managing all dormitories
  const hasAccess = currentUser && (
    role === 'super_admin' ||
    role === 'admin' ||
    role === 'admin_asrama' ||
    userRoles.includes('super_admin') ||
    userRoles.includes('admin') ||
    userRoles.includes('admin_asrama') ||
    position === 'Super Admin' ||
    position === 'Admin' ||
    position === 'Admin Asrama' ||
    userPositions.includes('Super Admin') ||
    userPositions.includes('Admin') ||
    userPositions.includes('Admin Asrama')
  );

  if (!hasAccess) {
    console.log(`Dormitory access denied. Current user: ${!!currentUser}, Role: '${role}', Position: '${position}'`);
    return <Navigate to="/home" replace />;
  }

  return <Outlet />;
};

export default AsramaRoute;
