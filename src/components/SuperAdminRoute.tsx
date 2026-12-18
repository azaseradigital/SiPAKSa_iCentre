import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/use-toast';

const SuperAdminRoute: React.FC = () => {
  const { currentUser, role, position, roles, positions, loading } = useAuth();
  const { toast } = useToast();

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
    // Not authenticated, redirect to login
    return <Navigate to="/login" replace />;
  }

  const userRole = (role || '').toLowerCase();
  const userPosition = (position || '').toLowerCase();
  const userRoles = (roles || []).map(r => r.toLowerCase());
  const userPositions = (positions || []).map(p => p.toLowerCase());
  
  const isAuthorized = userRole === 'admin' || 
                       userRole === 'super_admin' || 
                       userRole === 'superadmin' || 
                       userPosition === 'admin' || 
                       userPosition === 'super admin' || 
                       userPosition === 'super_admin' ||
                       userRoles.includes('admin') ||
                       userRoles.includes('super_admin') ||
                       userRoles.includes('superadmin') ||
                       userPositions.includes('admin') ||
                       userPositions.includes('super admin') ||
                       userPositions.includes('super_admin');

  if (!isAuthorized) {
    // Authenticated but not authorized, redirect to home and show a toast
    toast({
      title: 'Akses Ditolak',
      description: 'Anda tidak memiliki izin untuk mengakses halaman ini.',
      variant: 'destructive',
    });
    return <Navigate to="/home" replace />;
  }

  // Authenticated and is an admin, render child routes
  return <Outlet />;
};

export default SuperAdminRoute;