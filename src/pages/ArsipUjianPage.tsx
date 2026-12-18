/**
 * ArsipUjianPage.tsx
 * Halaman Arsip Hasil Ujian yang Dihapus (Soft Delete)
 * Admin dapat restore atau hapus permanen
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import { useAuth } from '@/contexts/AuthContext';
import { useMenuPermissions } from '@/hooks/useMenuPermissions';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';

// ─── TYPES ──────────────────────────────────────────────────────────────────

interface SesiUjian {
  id: string;
  juz: number;
  santri_id: string;
  santri_name: string;
  tipe_ujian?: string;
  paket?: number;
  generated_at: string;
  locked_at: string;
  status: 'aktif' | 'selesai';
  soal: any[];
  total_skor?: number;
  rata_rata?: number;
  keterangan?: 'lulus' | 'tidak_lulus';
  tajwid?: {
    total: number;
  };
  deleted?: boolean;
  deleted_at?: string;
  deleted_by?: string;
}

// ─── CONSTANTS ───────────────────────────────────────────────────────────────

const C = {
  bg: '#0B1120',
  card: '#131D30',
  cardB: '#1D2B42',
  gold: '#C9A84C',
  text: '#F0EAD6',
  muted: '#6B82A8',
  dim: '#3A4D6A',
  ok: '#22C55E',
  warn: '#F59E0B',
  err: '#EF4444',
  primary: '#667eea',
};

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────

const ArsipUjianContent: React.FC = () => {
  const navigate = useNavigate();
  const { role } = useAuth();
  
  const isAdmin = role === 'admin' || role === 'super_admin';
  const { toast } = useToast();
  const confirm = useConfirm();
  
  const [archivedSessions, setArchivedSessions] = useState<SesiUjian[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterAge, setFilterAge] = useState<string>('all'); // all, 30days, 90days, 1year

  // Redirect if not admin
  useEffect(() => {
    if (!isAdmin) {
      toast({ title: 'Hanya admin yang dapat mengakses halaman Arsip', variant: 'destructive' });
      navigate('/');
    }
  }, [isAdmin, navigate]);

  // Load archived sessions (one-time fetch: archive is not a live dashboard)
  useEffect(() => {
    let isMounted = true;

    const loadArchivedSessions = async () => {
      try {
        const res = await fetch('https://sipaksa.azaseradigital.workers.dev/api/sesi-ujian?deleted=1&limit=5000&include_soal=0');
        const resJson = await res.json();
        if (!isMounted) return;

        if (resJson?.ok && Array.isArray(resJson.data)) {
          const list: SesiUjian[] = resJson.data
            .filter((s: any) => s.deleted === true)
            .sort((a: any, b: any) => new Date(b.deleted_at || b.locked_at || 0).getTime() - new Date(a.deleted_at || a.locked_at || 0).getTime());

          setArchivedSessions(list);
        } else {
          setArchivedSessions([]);
        }
      } catch (error) {
        console.error('Error loading archived sessions:', error);
        if (isMounted) setArchivedSessions([]);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadArchivedSessions();
    return () => {
      isMounted = false;
    };
  }, []);

  // Restore session
  const handleRestore = async (sessionId: string, sessionName: string) => {
    const confirmed = await confirm({
      title: 'Restore hasil ujian?',
      description: `Santri: ${sessionName} (ID: ${sessionId}). Data akan dikembalikan ke Hasil Ujian.`,
      confirmLabel: 'Restore',
    });

    if (!confirmed) return;

    try {
      await fetch(`https://sipaksa.azaseradigital.workers.dev/api/sesi-ujian/${sessionId}/restore`, {
        method: 'POST'
      });
      setArchivedSessions(prev => prev.filter(s => s.id !== sessionId));
      toast({ title: 'Data berhasil di-restore' });
    } catch (error) {
      console.error('Error restoring session:', error);
      toast({ title: 'Gagal restore data', description: 'Silakan coba lagi.', variant: 'destructive' });
    }
  };

  // Permanent delete
  const handlePermanentDelete = async (sessionId: string, sessionName: string) => {
    const confirmed = await confirm({
      title: 'Hapus permanen hasil ujian?',
      description: `Santri: ${sessionName} (ID: ${sessionId}). Data akan dihapus selamanya dan tidak bisa dikembalikan.`,
      confirmLabel: 'Hapus Permanen',
      tone: 'danger',
    });

    if (!confirmed) return;

    // Double confirmation
    const doubleConfirm = await confirm({
      title: 'Konfirmasi terakhir',
      description: 'Tindakan ini permanen dan tidak dapat dibatalkan.',
      confirmLabel: 'Hapus Permanen',
      tone: 'danger',
    });

    if (!doubleConfirm) return;

    try {
      await fetch(`https://sipaksa.azaseradigital.workers.dev/api/sesi-ujian/${sessionId}`, {
        method: 'DELETE'
      });
      setArchivedSessions(prev => prev.filter(s => s.id !== sessionId));
      toast({ title: 'Data berhasil dihapus permanen' });
    } catch (error) {
      console.error('Error permanent deleting session:', error);
      toast({ title: 'Gagal menghapus data', description: 'Silakan coba lagi.', variant: 'destructive' });
    }
  };

  // Bulk permanent delete old data
  const handleBulkDeleteOld = async (days: number) => {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);

    const oldSessions = archivedSessions.filter(s => {
      const deletedDate = new Date(s.deleted_at || s.locked_at);
      return deletedDate < cutoffDate;
    });

    if (oldSessions.length === 0) {
      toast({ title: `Tidak ada arsip lebih dari ${days} hari` });
      return;
    }

    const confirmed = await confirm({
      title: `Hapus ${oldSessions.length} data lebih dari ${days} hari?`,
      description: 'Data akan dihapus selamanya dan tidak bisa dikembalikan.',
      confirmLabel: 'Hapus Permanen',
      tone: 'danger',
    });

    if (!confirmed) return;

    try {
      const API_BASE = 'https://sipaksa.azaseradigital.workers.dev';
      await Promise.all(
        oldSessions.map(s =>
          fetch(`${API_BASE}/api/sesi-ujian/${s.id}`, { method: 'DELETE' })
        )
      );
      setArchivedSessions(prev => prev.filter(s => !oldSessions.some(o => o.id === s.id)));
      toast({ title: `${oldSessions.length} data lama berhasil dihapus permanen` });
    } catch (error) {
      console.error('Error bulk deleting:', error);
      toast({ title: 'Gagal menghapus data', description: 'Silakan coba lagi.', variant: 'destructive' });
    }
  };

  // Filter by age
  const filteredByAge = archivedSessions.filter(session => {
    if (filterAge === 'all') return true;
    
    const deletedDate = new Date(session.deleted_at || session.locked_at);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - deletedDate.getTime()) / (1000 * 60 * 60 * 24));
    
    if (filterAge === '30days') return diffDays <= 30;
    if (filterAge === '90days') return diffDays <= 90;
    if (filterAge === '1year') return diffDays <= 365;
    
    return true;
  });

  // Filter by search
  const filteredSessions = filteredByAge.filter(session => {
    if (!searchQuery) return true;
    const search = searchQuery.toLowerCase();
    return session.santri_name?.toLowerCase().includes(search) ||
           session.tipe_ujian?.toLowerCase().includes(search);
  });

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getDaysAgo = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Hari ini';
    if (diffDays === 1) return 'Kemarin';
    if (diffDays < 30) return `${diffDays} hari lalu`;
    if (diffDays < 365) return `${Math.floor(diffDays / 30)} bulan lalu`;
    return `${Math.floor(diffDays / 365)} tahun lalu`;
  };

  if (loading) {
    return (
      <div style={{ 
        minHeight: '100vh', 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center',
        background: C.bg 
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ 
            width: 48, 
            height: 48, 
            border: `4px solid ${C.gold}33`, 
            borderTop: `4px solid ${C.gold}`, 
            borderRadius: '50%', 
            animation: 'spin 1s linear infinite',
            margin: '0 auto 16px'
          }} />
          <p style={{ color: C.muted, fontSize: 14 }}>Memuat arsip...</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: C.bg, padding: '20px 0' }}>
      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 20px' }}>
        {/* Header */}
        <div style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
            <button
              onClick={() => navigate(-1)}
              style={{
                background: 'transparent',
                border: `1px solid ${C.dim}`,
                borderRadius: 8,
                padding: '8px 12px',
                color: C.muted,
                fontSize: 14,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 6
              }}
            >
              ← Kembali
            </button>
            <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700, color: C.text }}>
              🗄️ Arsip Hasil Ujian
            </h1>
          </div>
          <p style={{ margin: 0, color: C.muted, fontSize: 14 }}>
            Data yang dihapus dapat di-restore atau dihapus permanen
          </p>
        </div>

        {/* Stats & Actions */}
        <div style={{ 
          background: C.card, 
          border: `1px solid ${C.cardB}`, 
          borderRadius: 12, 
          padding: 20, 
          marginBottom: 20,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 16
        }}>
          <div>
            <div style={{ fontSize: 32, fontWeight: 700, color: C.gold }}>
              {archivedSessions.length}
            </div>
            <div style={{ fontSize: 12, color: C.muted, textTransform: 'uppercase' }}>
              Data di Arsip
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              onClick={() => handleBulkDeleteOld(30)}
              style={{
                background: `${C.warn}15`,
                border: `1px solid ${C.warn}40`,
                borderRadius: 8,
                padding: '8px 16px',
                color: C.warn,
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              🗑️ Hapus &gt; 30 Hari
            </button>
            <button
              onClick={() => handleBulkDeleteOld(90)}
              style={{
                background: `${C.err}15`,
                border: `1px solid ${C.err}40`,
                borderRadius: 8,
                padding: '8px 16px',
                color: C.err,
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              🗑️ Hapus &gt; 90 Hari
            </button>
            <button
              onClick={() => handleBulkDeleteOld(365)}
              style={{
                background: `${C.err}25`,
                border: `1px solid ${C.err}`,
                borderRadius: 8,
                padding: '8px 16px',
                color: C.err,
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              🗑️ Hapus &gt; 1 Tahun
            </button>
          </div>
        </div>

        {/* Filters */}
        <div style={{ 
          background: C.card, 
          border: `1px solid ${C.cardB}`, 
          borderRadius: 12, 
          padding: 16, 
          marginBottom: 20,
          display: 'flex',
          gap: 12,
          flexWrap: 'wrap',
          alignItems: 'center'
        }}>
          <input
            type="text"
            placeholder="Cari santri atau tipe ujian..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            style={{
              flex: 1,
              minWidth: 200,
              background: C.bg,
              border: `1px solid ${C.cardB}`,
              borderRadius: 8,
              padding: '10px 14px',
              color: C.text,
              fontSize: 14
            }}
          />
          
          <select
            value={filterAge}
            onChange={e => setFilterAge(e.target.value)}
            style={{
              background: C.bg,
              border: `1px solid ${C.cardB}`,
              borderRadius: 8,
              padding: '10px 14px',
              color: C.text,
              fontSize: 14,
              cursor: 'pointer'
            }}
          >
            <option value="all">Semua Waktu</option>
            <option value="30days">≤ 30 Hari</option>
            <option value="90days">≤ 90 Hari</option>
            <option value="1year">≤ 1 Tahun</option>
          </select>

          <span style={{ fontSize: 13, color: C.muted }}>
            {filteredSessions.length} dari {archivedSessions.length} data
          </span>
        </div>

        {/* Archived Sessions List */}
        {filteredSessions.length === 0 ? (
          <div style={{ 
            background: C.card, 
            border: `1px solid ${C.cardB}`, 
            borderRadius: 12, 
            padding: 60, 
            textAlign: 'center' 
          }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>📭</div>
            <h3 style={{ margin: '0 0 8px', color: C.text, fontSize: 18 }}>
              Arsip Kosong
            </h3>
            <p style={{ margin: 0, color: C.muted, fontSize: 14 }}>
              Tidak ada data yang dihapus
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {filteredSessions.map(session => (
              <div
                key={session.id}
                style={{
                  background: C.card,
                  border: `1px solid ${C.cardB}`,
                  borderRadius: 12,
                  padding: 20,
                  transition: 'all 0.2s'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
                  {/* Info */}
                  <div style={{ flex: 1, minWidth: 250 }}>
                    <h3 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 700, color: C.text }}>
                      {session.santri_name}
                    </h3>
                    <div style={{ fontSize: 13, color: C.muted, marginBottom: 8 }}>
                      Juz {session.juz} • {session.tipe_ujian || 'Pekanan'} • Paket {session.paket || 1}
                    </div>
                    <div style={{ fontSize: 12, color: C.dim }}>
                      Dihapus: {formatDate(session.deleted_at || session.locked_at)} ({getDaysAgo(session.deleted_at || session.locked_at)})
                    </div>
                    {session.rata_rata !== undefined && (
                      <div style={{ marginTop: 8 }}>
                        <span style={{ 
                          fontSize: 24, 
                          fontWeight: 700, 
                          color: (session.rata_rata || 0) >= 75 ? C.ok : C.err 
                        }}>
                          {session.rata_rata.toFixed(1)}
                        </span>
                        <span style={{ fontSize: 12, color: C.muted, marginLeft: 8 }}>
                          Tajwid: {session.tajwid?.total || 0}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      onClick={() => handleRestore(session.id, session.santri_name)}
                      style={{
                        background: `${C.ok}15`,
                        border: `1px solid ${C.ok}40`,
                        borderRadius: 8,
                        padding: '10px 16px',
                        color: C.ok,
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: 'pointer',
                        transition: 'all 0.2s'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = `${C.ok}30`;
                        e.currentTarget.style.borderColor = C.ok;
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = `${C.ok}15`;
                        e.currentTarget.style.borderColor = `${C.ok}40`;
                      }}
                    >
                      ↩️ Restore
                    </button>
                    <button
                      onClick={() => handlePermanentDelete(session.id, session.santri_name)}
                      style={{
                        background: `${C.err}15`,
                        border: `1px solid ${C.err}40`,
                        borderRadius: 8,
                        padding: '10px 16px',
                        color: C.err,
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: 'pointer',
                        transition: 'all 0.2s'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = `${C.err}30`;
                        e.currentTarget.style.borderColor = C.err;
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = `${C.err}15`;
                        e.currentTarget.style.borderColor = `${C.err}40`;
                      }}
                    >
                      🗑️ Hapus Permanen
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

const ArsipUjianPage: React.FC = () => {
  const { role, roles, institution } = useAuth();
  const { canAccess, loading: permLoading } = useMenuPermissions();
  const navigate = useNavigate();

  const isAllowed = permLoading
    ? true
    : canAccess('/arsip-ujian', [role || '', ...(roles || [])], institution || '');

  if (!permLoading && !isAllowed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white rounded-3xl shadow-xl border border-slate-200 p-8 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-red-100 flex items-center justify-center mx-auto text-3xl">
            🔒
          </div>
          <h2 className="text-xl font-black text-slate-800">Akses Ditutup</h2>
          <p className="text-sm text-slate-500">
            Halaman Arsip Ujian belum dibuka untuk unit Anda saat ini.
            Hubungi Admin jika ada pertanyaan.
          </p>
          <button
            onClick={() => navigate('/')}
            className="mt-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl transition-colors"
          >
            ← Kembali ke Beranda
          </button>
        </div>
      </div>
    );
  }

  return <ArsipUjianContent />;
};

export default ArsipUjianPage;
