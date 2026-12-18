import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { AlertCircle, Search, Trash2, RefreshCw, Users } from 'lucide-react';
import { studentsApi } from '@/services/sipaksaApi';
import { getStudents, invalidateStudentCache } from '@/services/globalStudentCache';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

// Daftar nama Musyrif
const MUSYRIF_NAMES = [
  'Ustadz Wahyudi Abu Amr',
  'Ustadz Ibrohim',
  'Ustadz Wahyudi',
  'Davin',
  'Akh Ahmad Subhi',
  'Dzaky Akmal',
  'Imam',
  'Septian'
];

const isMusyrif = (name: string | undefined): boolean => {
  if (!name) return false;
  const nameLower = name.toLowerCase().trim();
  return MUSYRIF_NAMES.some(musyrif => 
    nameLower.includes(musyrif.toLowerCase()) || 
    musyrif.toLowerCase().includes(nameLower)
  );
};

export default function ForceCleanupPage() {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [nis, setNis] = useState('0126331951');
  const [studentData, setStudentData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [activeTab, setActiveTab] = useState('single');
  
  // Bulk cleanup states
  const [allStudents, setAllStudents] = useState<any[]>([]);
  const [problematicStudents, setProblematicStudents] = useState<any[]>([]);
  const [loadingAll, setLoadingAll] = useState(false);

  // Load all students for bulk tab
  useEffect(() => {
    if (activeTab === 'bulk') {
      loadAllStudents();
    }
  }, [activeTab]);

  const loadAllStudents = async () => {
    setLoadingAll(true);
    try {
      const studentsList = (await getStudents({ includeInactive: true })) as any[];

      setAllStudents(studentsList);

      // Filter problematic students
      const problematic = studentsList.filter(s =>
        (s.guruHalaqah && isMusyrif(s.guruHalaqah)) ||
        (s.namaHalaqah && isMusyrif(s.namaHalaqah))
      );

      setProblematicStudents(problematic);

      toast({
        title: '✅ Data Dimuat',
        description: `Ditemukan ${problematic.length} santri dengan data bermasalah`,
        variant: 'default'
      });
    } catch (error) {
      console.error('Load error:', error);
      toast({
        title: '❌ Error',
        description: 'Gagal memuat data santri',
        variant: 'destructive'
      });
    } finally {
      setLoadingAll(false);
    }
  };

  const handleSearch = async () => {
    if (!nis) return;
    
    setLoading(true);
    try {
      const studentsList = (await getStudents({ includeInactive: true })) as any[];
      const found = studentsList.find(s =>
        s.nis === nis || s.nisn === nis || s.id?.includes(nis) || s.nama?.toLowerCase().includes(nis.toLowerCase())
      );

      if (found) {
        setStudentData(found);
        toast({
          title: '✅ Santri Ditemukan',
          description: `Nama: ${found.nama}`,
          variant: 'default'
        });
      } else {
        toast({
          title: '❌ Tidak Ditemukan',
          description: `Santri dengan NIS/Nama "${nis}" tidak ditemukan`,
          variant: 'destructive'
        });
        setStudentData(null);
      }
    } catch (error) {
      console.error('Search error:', error);
      toast({
        title: '❌ Error',
        description: 'Gagal mencari data santri',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleForceCleanup = async () => {
    if (!studentData) return;
    
    const confirmed = await confirm({
      title: `Hapus guruHalaqah dari ${studentData.nama}?`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!confirmed) return;
    
    setProcessing(true);
    try {
      await studentsApi.bulkPatch([studentData.id], { guruHalaqah: null, namaHalaqah: null });
      invalidateStudentCache();
      
      toast({
        title: '✅ Berhasil Dibersihkan',
        description: `Data ${studentData.nama} telah diperbarui. Refresh halaman profil (Ctrl+Shift+R).`,
        variant: 'default',
        duration: 10000
      });
      
      // Refresh data
      await handleSearch();
    } catch (error) {
      console.error('Cleanup error:', error);
      toast({
        title: '❌ Gagal',
        description: 'Terjadi kesalahan saat membersihkan data',
        variant: 'destructive'
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleBulkCleanup = async () => {
    if (problematicStudents.length === 0) return;
    
    const confirmed = await confirm({
      title: `Bersihkan ${problematicStudents.length} santri sekaligus?`,
      confirmLabel: 'Bersihkan',
      tone: 'danger',
    });
    if (!confirmed) return;
    
    setProcessing(true);
    try {
      await studentsApi.bulkPatch(problematicStudents.map(s => s.id), { guruHalaqah: null, namaHalaqah: null });
      invalidateStudentCache();
      
      toast({
        title: '✅ Bulk Cleanup Berhasil',
        description: `${problematicStudents.length} santri telah dibersihkan. Refresh browser (Ctrl+Shift+R).`,
        variant: 'default',
        duration: 10000
      });
      
      // Reload data
      await loadAllStudents();
    } catch (error) {
      console.error('Bulk cleanup error:', error);
      toast({
        title: '❌ Gagal',
        description: 'Terjadi kesalahan saat bulk cleanup',
        variant: 'destructive'
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleCleanupSingle = async (student: any) => {
    const confirmed = await confirm({
      title: `Bersihkan data ${student.nama}?`,
      confirmLabel: 'Bersihkan',
      tone: 'danger',
    });
    if (!confirmed) return;
    
    setProcessing(true);
    try {
      await studentsApi.bulkPatch([student.id], { guruHalaqah: null, namaHalaqah: null });
      invalidateStudentCache();
      
      toast({
        title: '✅ Berhasil',
        description: `${student.nama} telah dibersihkan`,
        variant: 'default'
      });
      
      // Reload data
      await loadAllStudents();
    } catch (error) {
      console.error('Cleanup error:', error);
      toast({
        title: '❌ Gagal',
        description: 'Terjadi kesalahan',
        variant: 'destructive'
      });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6 pb-20 max-w-6xl mx-auto">
      <div className="bg-gradient-to-br from-rose-600 to-pink-700 p-8 rounded-[2rem] text-white shadow-xl">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-white/20 rounded-2xl backdrop-blur-md">
            <AlertCircle className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-3xl font-black tracking-tight">Force Cleanup Tool</h1>
            <p className="text-rose-100/80 font-medium">Cek & cleanup data santri secara manual</p>
          </div>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="w-full">
          <TabsTrigger value="single">
            <Search className="w-4 h-4 mr-2" />
            Cari Per Santri
          </TabsTrigger>
          <TabsTrigger value="bulk">
            <Users className="w-4 h-4 mr-2" />
            Semua Santri ({problematicStudents.length})
          </TabsTrigger>
        </TabsList>

        {/* Tab: Single Search */}
        <TabsContent value="single" className="space-y-6">
          <Card className="rounded-[2rem] border-none shadow-xl bg-white">
            <CardHeader>
              <CardTitle className="text-xl font-black">Cari Santri by NIS atau Nama</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex gap-3">
                <Input
                  value={nis}
                  onChange={(e) => setNis(e.target.value)}
                  placeholder="Masukkan NIS atau Nama..."
                  className="h-14 rounded-2xl border-slate-100 bg-slate-50 font-bold"
                  onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                />
                <Button
                  onClick={handleSearch}
                  disabled={loading}
                  className="h-14 px-8 rounded-2xl bg-blue-600 hover:bg-blue-700 font-black"
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <Search className="w-5 h-5 mr-2" />
                      Cari
                    </>
                  )}
                </Button>
              </div>

              {studentData && (
                <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 space-y-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-xl font-black text-slate-900">{studentData.nama}</h3>
                      <div className="flex gap-2 mt-2">
                        <Badge variant="outline">{studentData.kelas}</Badge>
                        <Badge variant="outline">{studentData.tingkat}</Badge>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-200">
                    <div>
                      <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">NIS</p>
                      <p className="text-sm font-bold text-slate-700">{studentData.nis || '-'}</p>
                    </div>
                    <div>
                      <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Asrama</p>
                      <p className="text-sm font-bold text-slate-700">{studentData.dormitory || '-'}</p>
                    </div>
                    <div>
                      <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Guru Halaqah</p>
                      <p className={`text-sm font-bold ${studentData.guruHalaqah ? 'text-rose-600' : 'text-emerald-600'}`}>
                        {studentData.guruHalaqah || '✓ Kosong (Sudah Bersih)'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Nama Halaqah</p>
                      <p className={`text-sm font-bold ${studentData.namaHalaqah ? 'text-rose-600' : 'text-emerald-600'}`}>
                        {studentData.namaHalaqah || '✓ Kosong (Sudah Bersih)'}
                      </p>
                    </div>
                  </div>

                  {(studentData.guruHalaqah || studentData.namaHalaqah) && (
                    <div className="pt-4 border-t border-slate-200">
                      <div className="bg-amber-50 p-4 rounded-xl border border-amber-200 flex gap-3 mb-4">
                        <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
                        <p className="text-xs font-bold text-amber-700">
                          Data ini masih berisi guru halaqah. Klik tombol di bawah untuk membersihkan.
                        </p>
                      </div>
                      <Button
                        onClick={handleForceCleanup}
                        disabled={processing}
                        className="w-full h-14 rounded-2xl bg-rose-600 hover:bg-rose-700 font-black"
                      >
                        {processing ? (
                          <>
                            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                            Memproses...
                          </>
                        ) : (
                          <>
                            <Trash2 className="w-5 h-5 mr-2" />
                            Force Cleanup Sekarang
                          </>
                        )}
                      </Button>
                    </div>
                  )}

                  {!studentData.guruHalaqah && !studentData.namaHalaqah && (
                    <div className="pt-4 border-t border-slate-200">
                      <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-200 flex gap-3">
                        <AlertCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                        <p className="text-xs font-bold text-emerald-700">
                          ✅ Data sudah bersih! Tidak ada guru halaqah yang perlu dibersihkan.
                          <br />
                          <br />
                          Jika masih muncul di UI, coba:
                          <br />
                          1. Hard refresh (Ctrl+Shift+R)
                          <br />
                          2. Logout & login ulang
                          <br />
                          3. Clear browser cache
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab: Bulk Cleanup */}
        <TabsContent value="bulk" className="space-y-6">
          <Card className="rounded-[2rem] border-none shadow-xl bg-white">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-xl font-black">Semua Santri Bermasalah</CardTitle>
                  <p className="text-sm text-slate-500 font-medium mt-1">
                    Daftar santri yang masih memiliki musyrif sebagai guru halaqah
                  </p>
                </div>
                <Button
                  onClick={loadAllStudents}
                  disabled={loadingAll}
                  variant="outline"
                  className="rounded-xl font-bold h-10"
                >
                  {loadingAll ? (
                    <div className="w-4 h-4 border-2 border-slate-600 border-t-transparent rounded-full animate-spin mr-2" />
                  ) : (
                    <RefreshCw className="w-4 h-4 mr-2" />
                  )}
                  Refresh
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {loadingAll ? (
                <div className="text-center py-12">
                  <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                  <p className="text-slate-500 font-bold">Memuat data...</p>
                </div>
              ) : problematicStudents.length === 0 ? (
                <div className="text-center py-12">
                  <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <AlertCircle className="w-8 h-8 text-emerald-600" />
                  </div>
                  <p className="text-slate-900 font-black text-lg mb-2">✨ Semua Data Sudah Bersih!</p>
                  <p className="text-slate-500 font-medium">Tidak ada santri dengan data bermasalah</p>
                </div>
              ) : (
                <>
                  <div className="bg-amber-50 p-5 rounded-2xl border border-amber-200 flex items-center justify-between">
                    <div className="flex gap-3">
                      <AlertCircle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-black text-amber-900">
                          Ditemukan {problematicStudents.length} santri dengan data bermasalah
                        </p>
                        <p className="text-xs font-medium text-amber-700 mt-1">
                          Klik "Cleanup Semua" untuk membersihkan sekaligus
                        </p>
                      </div>
                    </div>
                    <Button
                      onClick={handleBulkCleanup}
                      disabled={processing}
                      className="h-12 px-6 rounded-xl bg-rose-600 hover:bg-rose-700 font-black"
                    >
                      {processing ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                          Proses...
                        </>
                      ) : (
                        <>
                          <Trash2 className="w-4 h-4 mr-2" />
                          Cleanup Semua
                        </>
                      )}
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {problematicStudents.map((student) => (
                      <div key={student.id} className="bg-slate-50 p-4 rounded-2xl border border-slate-100 hover:border-rose-200 transition-all">
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <h4 className="text-sm font-black text-slate-900">{student.nama}</h4>
                            <div className="flex gap-1 mt-1">
                              <Badge variant="outline" className="text-[9px]">{student.kelas}</Badge>
                              <Badge variant="outline" className="text-[9px]">{student.tingkat}</Badge>
                            </div>
                          </div>
                          <Button
                            onClick={() => handleCleanupSingle(student)}
                            disabled={processing}
                            size="sm"
                            variant="outline"
                            className="rounded-lg h-8 text-xs font-bold border-rose-200 hover:bg-rose-50"
                          >
                            <Trash2 className="w-3 h-3 mr-1" />
                            Cleanup
                          </Button>
                        </div>
                        <div className="space-y-1 text-xs">
                          {student.guruHalaqah && (
                            <div className="flex items-center gap-2">
                              <span className="text-slate-400 font-bold">Guru:</span>
                              <span className="text-rose-600 font-black">{student.guruHalaqah}</span>
                            </div>
                          )}
                          {student.namaHalaqah && (
                            <div className="flex items-center gap-2">
                              <span className="text-slate-400 font-bold">Halaqah:</span>
                              <span className="text-rose-600 font-black">{student.namaHalaqah}</span>
                            </div>
                          )}
                          <div className="flex items-center gap-2">
                            <span className="text-slate-400 font-bold">Asrama:</span>
                            <span className="text-slate-700 font-bold">{student.dormitory || '-'}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Card className="rounded-[2rem] border-none shadow-xl bg-gradient-to-br from-blue-50 to-indigo-50">
        <CardContent className="p-6">
          <div className="flex gap-3">
            <AlertCircle className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
            <div className="text-xs font-medium text-blue-700 leading-relaxed">
              <p className="font-black mb-2">ℹ️ Cara Menggunakan:</p>
              <p className="mb-2"><strong>Tab "Cari Per Santri":</strong></p>
              <ol className="space-y-1 ml-4 list-decimal mb-3">
                <li>Masukkan NIS atau Nama santri</li>
                <li>Klik "Cari" untuk melihat data</li>
                <li>Jika ada guru halaqah, klik "Force Cleanup"</li>
              </ol>
              <p className="mb-2"><strong>Tab "Semua Santri":</strong></p>
              <ol className="space-y-1 ml-4 list-decimal">
                <li>Klik tab untuk melihat semua santri bermasalah</li>
                <li>Klik "Cleanup Semua" untuk bulk cleanup</li>
                <li>Atau cleanup satu per satu dengan tombol di setiap card</li>
              </ol>
              <p className="mt-3 font-black">⚠️ Setelah cleanup, selalu hard refresh browser (Ctrl+Shift+R)</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
