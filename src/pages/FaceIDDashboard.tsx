import React, { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Users,
  CheckCircle,
  AlertTriangle,
  UserPlus,
  RefreshCw,
  Activity,
  Sparkles,
  Scan,
  UserCheck,
  Zap,
  Search,
  CheckCircle2,
  ShieldCheck
} from 'lucide-react';
import { FaceRecognitionV2, RecognitionResult } from '@/services/faceRecognitionServiceV2';
import { useFaceRecognitionV2 } from '@/hooks/useFaceRecognitionV2';
import { FaceAutoScannerV2 } from '@/components/FaceAutoScannerV2';
import { FaceEnrollmentStationV2 } from '@/components/FaceEnrollmentStationV2';
import { useStudentData } from '@/hooks/useStudentData';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';

export const FaceIDDashboard: React.FC = () => {
  const { toast } = useToast();
  const { students = [] } = useStudentData();
  const { localIndex, isIndexLoading, refreshIndex } = useFaceRecognitionV2({ autoLoad: true });

  const [activeTab, setActiveTab] = useState<'scanner' | 'enroll' | 'overview'>('scanner');
  const [searchQuery, setSearchQuery] = useState('');

  // Enrolled IDs Set
  const enrolledIds = useMemo(() => {
    return new Set((localIndex?.vectors || []).map((v) => v.personId));
  }, [localIndex]);

  // Testing states
  const [scanHistory, setScanHistory] = useState<Array<{ id: string; nama: string; similarity: number; time: string }>>([]);
  const [selectedStudentForEnroll, setSelectedStudentForEnroll] = useState<any | null>(null);
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState(false);

  const handleFaceMatch = (result: RecognitionResult) => {
    const newLog = {
      id: result.personId,
      nama: result.nama,
      similarity: Math.round(result.similarity * 100),
      time: new Date().toLocaleTimeString('id-ID'),
    };
    setScanHistory((prev) => [newLog, ...prev.slice(0, 19)]);
    toast({
      title: 'Wajah Dikenali! ✨',
      description: `${result.nama} (${Math.round(result.similarity * 100)}% akurasi)`,
      duration: 2500,
    });
  };

  const filteredStudents = useMemo(() => {
    return (students || []).filter((s) => {
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return s.nama.toLowerCase().includes(q) || (s.kelas && s.kelas.toLowerCase().includes(q));
    });
  }, [students, searchQuery]);

  const totalCount = students.length;
  const enrolledCount = localIndex?.personCount || 0;
  const coveragePercent = totalCount > 0 ? Math.round((enrolledCount / totalCount) * 100) : 0;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/90 p-5 rounded-2xl border border-slate-800 shadow-xl backdrop-blur">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shadow-inner">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">Face ID V.2</h1>
              <span className="px-2.5 py-0.5 text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded-full">
                {enrolledCount} Santri Terdaftar
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-400">Pengenalan wajah cerdas on-device tanpa jeda</p>
          </div>
        </div>

        <Button
          onClick={() => refreshIndex()}
          disabled={isIndexLoading}
          variant="outline"
          size="sm"
          className="border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs rounded-xl"
        >
          <RefreshCw className={cn('w-3.5 h-3.5 mr-2', isIndexLoading && 'animate-spin text-emerald-400')} />
          Segarkan Data
        </Button>
      </div>

      {/* Modern Clean Tabs */}
      <div className="flex gap-2 border-b border-slate-800 pb-3">
        <button
          onClick={() => setActiveTab('scanner')}
          className={cn(
            'flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all',
            activeTab === 'scanner'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
          )}
        >
          <Scan className="w-4 h-4" />
          Uji Scan Wajah (1:N)
        </button>

        <button
          onClick={() => setActiveTab('enroll')}
          className={cn(
            'flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all',
            activeTab === 'enroll'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
          )}
        >
          <UserPlus className="w-4 h-4" />
          Pendaftaran Wajah Santri
        </button>

        <button
          onClick={() => setActiveTab('overview')}
          className={cn(
            'flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all',
            activeTab === 'overview'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
          )}
        >
          <Activity className="w-4 h-4" />
          Ringkasan & Status
        </button>
      </div>

      {/* Tab 1: Live Scanner */}
      {activeTab === 'scanner' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <FaceAutoScannerV2
              onFaceMatch={handleFaceMatch}
              title="Scanner Otomatis Face ID"
              description="Arahkan kamera ke wajah santri. Nama dan akurasi akan langsung terdeteksi."
            />
          </div>

          <Card className="bg-slate-900 border-slate-800 text-white shadow-xl">
            <CardHeader className="border-b border-slate-800 p-4">
              <CardTitle className="text-sm font-bold flex items-center gap-2 text-slate-100">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Hasil Pemindaian Live
              </CardTitle>
              <CardDescription className="text-xs text-slate-400">
                Daftar santri yang terdeteksi oleh kamera scanner
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 space-y-2.5 max-h-[440px] overflow-y-auto">
              {scanHistory.length === 0 ? (
                <div className="py-16 text-center text-slate-500 text-xs">
                  Arahkan wajah ke kamera di sebelah kiri untuk mendeteksi.
                </div>
              ) : (
                scanHistory.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-slate-800/70 border border-slate-700 text-xs">
                    <div>
                      <div className="font-bold text-slate-200">{item.nama}</div>
                      <div className="text-[10px] text-slate-400">Waktu: {item.time}</div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">
                      {item.similarity}% match
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab 2: Pendaftaran Wajah Santri */}
      {activeTab === 'enroll' && (
        <Card className="bg-slate-900 border-slate-800 text-white p-5 sm:p-6 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5 pb-4 border-b border-slate-800">
            <div>
              <h2 className="text-lg font-bold flex items-center gap-2 text-white">
                <UserPlus className="w-5 h-5 text-emerald-400" />
                Daftar Santri untuk Perekaman Wajah
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Pilih santri untuk membuka kamera perekaman wajah instan (1-Klik Simpan).
              </p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Cari nama santri / kelas..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-800/80 border border-slate-700 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500 transition-all"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 max-h-[520px] overflow-y-auto pr-1">
            {filteredStudents.slice(0, 60).map((st) => {
              const isEnrolled = enrolledIds.has(st.id);

              return (
                <div
                  key={st.id}
                  onClick={() => {
                    setSelectedStudentForEnroll(st);
                    setIsEnrollModalOpen(true);
                  }}
                  className={cn(
                    'p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between group',
                    isEnrolled
                      ? 'bg-slate-800/40 border-slate-700/80 hover:border-emerald-500 hover:bg-slate-800'
                      : 'bg-slate-800/80 border-slate-700 hover:border-blue-500 hover:bg-slate-800'
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-bold text-slate-200 truncate">{st.nama}</span>
                      {isEnrolled ? (
                        <span className="shrink-0 px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          Aktif
                        </span>
                      ) : (
                        <span className="shrink-0 px-2 py-0.5 text-[10px] font-bold rounded-full bg-slate-700 text-slate-300">
                          Belum Ada
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {st.kelas || 'Santri'} • {st.tingkat || 'Pondok'}
                    </div>
                  </div>

                  <Button
                    size="sm"
                    className={cn(
                      'mt-3 w-full text-xs h-8 font-semibold rounded-lg transition-all',
                      isEnrolled
                        ? 'bg-slate-700/80 group-hover:bg-emerald-600 text-slate-200 group-hover:text-white'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    )}
                  >
                    {isEnrolled ? 'Daftar Ulang Wajah' : '📸 Daftarkan Wajah'}
                  </Button>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Tab 3: Ringkasan & Statistik */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="bg-slate-900 border-slate-800 text-white shadow-lg">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-semibold text-slate-400">Total Santri</CardTitle>
                <Users className="w-4 h-4 text-slate-400" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{totalCount}</div>
                <p className="text-[11px] text-slate-400 mt-1">Data santri pondok</p>
              </CardContent>
            </Card>

            <Card className="bg-slate-900 border-emerald-800/40 text-white shadow-lg">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-semibold text-emerald-400">Wajah Terdaftar</CardTitle>
                <CheckCircle className="w-4 h-4 text-emerald-400" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-emerald-400">{enrolledCount}</div>
                <p className="text-[11px] text-emerald-400 mt-1">{coveragePercent}% siap absensi</p>
              </CardContent>
            </Card>

            <Card className="bg-slate-900 border-amber-800/40 text-white shadow-lg">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-semibold text-amber-400">Belum Terdaftar</CardTitle>
                <AlertTriangle className="w-4 h-4 text-amber-400" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-amber-400">{Math.max(0, totalCount - enrolledCount)}</div>
                <p className="text-[11px] text-amber-400 mt-1">Perlu didaftarkan</p>
              </CardContent>
            </Card>

            <Card className="bg-slate-900 border-blue-800/40 text-white shadow-lg">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-semibold text-blue-400">Kecepatan Deteksi</CardTitle>
                <Zap className="w-4 h-4 text-blue-400" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-blue-400">~300ms</div>
                <p className="text-[11px] text-blue-400 mt-1">AI On-Device (Instan)</p>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Modal Pendaftaran Wajah 1-Klik */}
      {isEnrollModalOpen && selectedStudentForEnroll && (
        <FaceEnrollmentStationV2
          isOpen={isEnrollModalOpen}
          onClose={() => {
            setIsEnrollModalOpen(false);
            setSelectedStudentForEnroll(null);
          }}
          student={selectedStudentForEnroll}
          operatorId="ADMIN"
          onSuccess={() => {
            refreshIndex();
          }}
        />
      )}
    </div>
  );
};
export default FaceIDDashboard;
