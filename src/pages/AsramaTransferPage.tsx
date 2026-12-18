import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export default function AsramaTransferPage() {
  const navigate = useNavigate();

  useEffect(() => {
    navigate('/asrama-management?tab=transfer', { replace: true });
  }, [navigate]);

  return (
    <div className="flex items-center justify-center min-h-screen bg-slate-100">
      <div className="text-slate-500 font-bold text-sm">Redirecting...</div>
    </div>
  );
}
