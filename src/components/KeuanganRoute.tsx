import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/use-toast';
import { hasFinancialAccess } from '@/components/AppSidebar';

const KeuanganRoute: React.FC = () => {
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
    return <Navigate to="/login" replace />;
  }

  const isAllowed = hasFinancialAccess(role, position, roles || [], positions || []);

  if (!isAllowed) {
    console.log(`[KeuanganRoute] Access denied for user: ${currentUser?.email}, Role: '${role}', Position: '${position}'`);
    toast({
      title: 'Akses Ditolak',
      description: 'Menu Laporan & Keuangan hanya boleh diakses oleh Kepala Sekolah dan Super Admin.',
      variant: 'destructive',
    });
    return <Navigate to="/home" replace />;
  }

  return <Outlet />;
};

export default KeuanganRoute;
