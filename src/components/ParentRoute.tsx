import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';

const ParentRoute = () => {
  const { currentUser, role, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex justify-center items-center h-screen bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  // Jika belum login, redirect ke halaman login
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  // Role ortu atau admin/super_admin boleh akses
  if (role !== 'ortu' && role !== 'admin' && role !== 'super_admin') {
    return <Navigate to="/home" replace />;
  }

  return <Outlet />;
};

export default ParentRoute;
