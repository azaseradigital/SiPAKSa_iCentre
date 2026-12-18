import React from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { profileHasStaffEvidence } from '@/lib/authRole';
import SidebarLayout from './SidebarLayout';
import ParentLayout from './ParentLayout';

const AdaptiveLayout: React.FC = () => {
  const { currentUser, role, roles, position, positions, loading } = useAuth();

  if (loading || (currentUser && !role)) {
    return (
      <div className="flex justify-center items-center h-screen bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  const isStaff = profileHasStaffEvidence({ role, roles, position, positions });
  if (role === 'ortu' && !isStaff) {
    return <ParentLayout />;
  }

  return <SidebarLayout />;
};

export default AdaptiveLayout;
