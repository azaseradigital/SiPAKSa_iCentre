import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useHalaqahSore, HalaqahSoreGroup } from '@/hooks/useHalaqahSore';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import { isSameTeacher } from '@/hooks/useStudentData';
import { isKandidatGuruHalaqah, punyaPenugasanHalaqah } from '@/utils/guruHalaqahOptions';
import { studentsApi } from '@/services/sipaksaApi';
import { invalidateStudentCache } from '@/services/globalStudentCache';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  Users, 
  Search, 
  ArrowRight,
  Clock,
  MapPin,
  Settings,
  GitMerge,
  AlertTriangle
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';

interface HalaqahSorePageProps {
  isEmbedded?: boolean;
}

export default function HalaqahSorePage({ isEmbedded = false }: HalaqahSorePageProps = {}) {
  const { currentUser, role, position, institution, roles, positions, assignedHalaqahId, assignedHalaqahName, assignedHalaqahIds } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { groups, loading, updateGroupSettings, refetchStudents } = useHalaqahSore();
  const { authorizedStaffList } = useAuthorizedStaff();

  const isAdmin = useMemo(() => {
    const r = (role || '').toLowerCase();
    const p = (position || '').toLowerCase();
    const userRoles = (roles || []).map(r => r.toLowerCase());
    const userPositions = (positions || []).map(p => p.toLowerCase());
    return (
      r === 'admin' ||
      r === 'super_admin' ||
      r === 'superadmin' ||
      p === 'admin' ||
      p === 'super admin' ||
      p === 'super_admin' ||
      userRoles.includes('admin') ||
      userRoles.includes('super_admin') ||
      userRoles.includes('superadmin') ||
      userPositions.includes('admin') ||
      userPositions.includes('super admin') ||
      userPositions.includes('super_admin')
    );
  }, [role, position, roles, positions]);

  const isKepsek = useMemo(() => {
    const userRoles = (roles || []).map(r => r.toLowerCase());
    const userPositions = (positions || []).map(p => p.toLowerCase());
    if (isAdmin) return false;
    return (
      role === 'kepala_sekolah' ||
      position === 'Kepala Sekolah' ||
      userRoles.includes('kepala_sekolah') ||
      userPositions.includes('kepala sekolah') ||
      userPositions.includes('kepala_sekolah')
    );
  }, [role, position, roles, positions, isAdmin]);

  const isHalaqahTeacher = useMemo(() => {
    const r = (role || '').toLowerCase();
    const p = (position || '').toLowerCase();
    const userRoles = (roles || []).map(r => r.toLowerCase());
    const userPositions = (positions || []).map(p => p.toLowerCase());

    if (isAdmin || isKepsek) return false;
    if (
      p.includes('tata usa') ||
      p.includes('kepala sek') ||
      userRoles.includes('tu') ||
      userPositions.some(pos => pos.includes('tata usa') || pos.includes('kepala sek') || pos === 'tu')
    ) {
      return false;
    }

    return (
      r === 'staff' ||
      r === 'user' ||
      r === 'tahfidz' ||
      r === 'guru_tahfidz' ||
      r === 'guru_halaqah' ||
      r === 'guru' ||
      p.includes('halaqah') ||
      p.includes('tahfizh') ||
      p.includes('tahfidz') ||
      userRoles.some(ur => ['staff','user','tahfidz','guru_tahfidz','guru_halaqah','guru'].includes(ur)) ||
      userPositions.some(up => up.includes('halaqah') || up.includes('tahfizh') || up.includes('tahfidz')) ||
      punyaPenugasanHalaqah({ assignedHalaqahId, assignedHalaqahName, assignedHalaqahIds })
    );
  }, [role, position, roles, positions, isAdmin, isKepsek, assignedHalaqahId, assignedHalaqahName, assignedHalaqahIds]);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedInst, setSelectedInst] = useState(isKepsek && institution ? institution : 'all');
  const [selectedGroup, setSelectedGroup] = useState<HalaqahSoreGroup | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // Edit State
  const [editGuruPendamping, setEditGuruPendamping] = useState('');
  const [editHari, setEditHari] = useState<string[]>([]);
  const [editJamMulai, setEditJamMulai] = useState('');
  const [editJamSelesai, setEditJamSelesai] = useState('');
  const [editLokasi, setEditLokasi] = useState('');
  const [editKelas, setEditKelas] = useState('none');
  const [editAbjad, setEditAbjad] = useState('none');
  const [isSaving, setIsSaving] = useState(false);

  // Merge Duplicate State
  const [isMergeModalOpen, setIsMergeModalOpen] = useState(false);
  const [mergeTargetGroups, setMergeTargetGroups] = useState<HalaqahSoreGroup[]>([]);
  const [mergeCanonicalName, setMergeCanonicalName] = useState('');
  const [isMerging, setIsMerging] = useState(false);

  // Detect duplicate groups (same teacher name fuzzy match, same lembaga)
  const duplicateGroupSets = useMemo(() => {
    const sets: HalaqahSoreGroup[][] = [];
    const visited = new Set<string>();
    groups.forEach(g => {
      if (visited.has(g.id)) return;
      const duplicates = groups.filter(other =>
        other.id !== g.id &&
        other.lembaga === g.lembaga &&
        isSameTeacher(g.guruUtama, other.guruUtama)
      );
      if (duplicates.length > 0) {
        const groupSet = [g, ...duplicates];
        groupSet.forEach(x => visited.add(x.id));
        sets.push(groupSet);
      }
    });
    return sets;
  }, [groups]);

  const duplicateGroupIds = useMemo(() =>
    new Set(duplicateGroupSets.flatMap(set => set.map(g => g.id))),
    [duplicateGroupSets]
  );

  const handleOpenMerge = (groupSet: HalaqahSoreGroup[]) => {
    setMergeTargetGroups(groupSet);
    // Default canonical name = the one with most students
    const sorted = [...groupSet].sort((a, b) => b.students.length - a.students.length);
    setMergeCanonicalName(sorted[0].guruUtama);
    setIsMergeModalOpen(true);
  };

  const handleConfirmMerge = async () => {
    if (!mergeCanonicalName || mergeTargetGroups.length === 0) return;
    setIsMerging(true);
    try {
      const ids: string[] = [];
      // Update all students in ALL groups to use the canonical name
      mergeTargetGroups.forEach(g => {
        g.students.forEach((s: any) => {
          if (s.guruHalaqah !== mergeCanonicalName) {
            ids.push(s.id);
          }
        });
      });

      if (ids.length > 0) {
        await studentsApi.bulkPatch(ids, { guruHalaqah: mergeCanonicalName });
        invalidateStudentCache();
      }

      toast({
        title: '✅ Grup Berhasil Digabungkan',
        description: `${ids.length} data santri diperbarui ke nama "${mergeCanonicalName}".`,
        variant: 'default'
      });
      setIsMergeModalOpen(false);
      setMergeTargetGroups([]);
      refetchStudents();
    } catch (err) {
      toast({ title: 'Gagal Menggabungkan', description: 'Terjadi kesalahan.', variant: 'destructive' });
    } finally {
      setIsMerging(false);
    }
  };

  const filteredGroups = useMemo(() => {
    return groups.filter(g => {
      // If user is a teacher (and not admin/kepsek), they can only see their own halaqah sore
      if (isHalaqahTeacher && !isAdmin && !isKepsek) {
        if (!currentUser?.displayName) return false;
        const myName = currentUser.displayName.toLowerCase().trim();
        const isUtama = g.guruUtama.toLowerCase().trim() === myName;
        const isPendamping = g.guruPendamping.toLowerCase().trim() === myName;
        if (!isUtama && !isPendamping) {
          return false;
        }
      }

      const matchesSearch = searchQuery === '' || 
                            g.guruUtama.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            g.guruPendamping.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesInst = selectedInst === 'all' || g.lembaga === selectedInst;
      
      return matchesSearch && matchesInst;
    });
  }, [groups, searchQuery, selectedInst, isHalaqahTeacher, isAdmin, isKepsek, currentUser]);

  const totalSantri = useMemo(() => filteredGroups.reduce((acc, g) => acc + g.students.length, 0), [filteredGroups]);
  const totalGuruUtama = useMemo(() => new Set(filteredGroups.map(g => g.guruUtama)).size, [filteredGroups]);
  const totalGuruPendamping = useMemo(() => new Set(filteredGroups.filter(g => g.guruPendamping).map(g => g.guruPendamping)).size, [filteredGroups]);

  const kelasOptions = useMemo(() => {
    if (!selectedGroup) return [];
    if (selectedGroup.lembaga === 'SMPITA') return ['7', '8', '9'];
    if (selectedGroup.lembaga === 'SMAITA') return ['10', '11', '12'];
    if (selectedGroup.lembaga === 'SDITA') return ['1', '2', '3', '4', '5', '6'];
    return [];
  }, [selectedGroup]);

  const abjadOptions = useMemo(() => {
    if (!selectedGroup) return [];
    if (selectedGroup.lembaga === 'SMAITA') return ['A', 'B'];
    if (selectedGroup.lembaga === 'SMPITA' || selectedGroup.lembaga === 'SDITA') return ['A', 'B', 'C', 'D'];
    return [];
  }, [selectedGroup]);

  const handleOpenEdit = (group: HalaqahSoreGroup) => {
    setSelectedGroup(group);
    setEditGuruPendamping(group.guruPendamping || 'none');
    
    // Convert to array if it was a string for backward compatibility
    const savedHari = group.jadwal?.hari || [];
    setEditHari(typeof savedHari === 'string' ? [savedHari].filter(Boolean) : savedHari);
    
    setEditJamMulai(group.jadwal?.jamMulai || '');
    setEditJamSelesai(group.jadwal?.jamSelesai || '');
    setEditLokasi(group.jadwal?.lokasi || '');
    
    const r = group.jadwal?.ruangan || '';
    const match = r.match(/^(\d+)([A-Z]+)$/i);
    if (match) {
      setEditKelas(match[1]);
      setEditAbjad(match[2].toUpperCase());
    } else {
      setEditKelas('none');
      setEditAbjad('none');
    }
    
    setIsEditModalOpen(true);
  };

  const handleSaveEdit = async () => {
    if (!selectedGroup) return;
    setIsSaving(true);
    
    const guruPendampingToSave = editGuruPendamping === 'none' ? '' : editGuruPendamping;
    const ruanganToSave = (editKelas !== 'none' && editAbjad !== 'none') ? `${editKelas}${editAbjad}` : '';

    const success = await updateGroupSettings(selectedGroup.id, {
      guruPendamping: guruPendampingToSave,
      jadwal: {
        hari: editHari,
        jamMulai: editJamMulai,
        jamSelesai: editJamSelesai,
        lokasi: editLokasi,
        ruangan: ruanganToSave
      }
    });

    setIsSaving(false);
    if (success) {
      toast({ title: 'Berhasil', description: 'Pengaturan Halaqah Sore diperbarui', variant: 'default' });
      setIsEditModalOpen(false);
    } else {
      toast({ title: 'Gagal', description: 'Gagal menyimpan pengaturan', variant: 'destructive' });
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-slate-500 font-medium">Memuat data halaqah sore...</div>;
  }

  return (
    <div className={cn("flex flex-col", isEmbedded && "min-h-0 bg-transparent")}>
      {!isEmbedded && (
        <div className="bg-gradient-to-r from-blue-600 to-cyan-500 p-8 md:p-10 text-white shadow-lg">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-4">
              <div className="p-4 bg-white/20 rounded-2xl backdrop-blur-md">
                <Users className="w-8 h-8" />
              </div>
              <div>
                <h1 className="text-3xl font-black tracking-tight">
                  {(isHalaqahTeacher && !isAdmin && !isKepsek) ? 'Daftar Halaqah Sore' : 'Manajemen Halaqah Sore'}
                </h1>
                <p className="text-blue-50/80 font-medium mt-1">
                  {(isHalaqahTeacher && !isAdmin && !isKepsek)
                    ? 'Monitoring kelompok tahfizh sore'
                    : 'Grup virtual gabungan berdasarkan guru utama halaqah pagi.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <main className={cn("flex-1 max-w-7xl w-full mx-auto space-y-6", isEmbedded ? "p-3 sm:p-5" : "p-4 md:p-6")}>

        {/* Duplicate Groups Warning Banner */}
        {isAdmin && duplicateGroupSets.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col md:flex-row items-start md:items-center gap-4">
            <div className="flex items-center gap-3 flex-1">
              <div className="p-2 bg-amber-100 rounded-xl shrink-0">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <p className="text-sm font-black text-amber-800">Terdeteksi {duplicateGroupSets.length} Grup Ganda</p>
                <p className="text-xs text-amber-600 font-medium mt-0.5">
                  Guru yang sama memiliki lebih dari 1 grup karena perbedaan penulisan nama.
                  Gunakan tombol <strong>Gabungkan</strong> pada kartu yang ditandai untuk menyatukannya.
                </p>
              </div>
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="rounded-3xl border-none shadow-sm bg-white p-5">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Grup</p>
            <p className="text-2xl font-black text-blue-600">{filteredGroups.length}</p>
          </Card>
          <Card className="rounded-3xl border-none shadow-sm bg-white p-5">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Guru Utama</p>
            <p className="text-2xl font-black text-indigo-600">{totalGuruUtama}</p>
          </Card>
          <Card className="rounded-3xl border-none shadow-sm bg-white p-5">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Guru Pendamping</p>
            <p className="text-2xl font-black text-emerald-600">{totalGuruPendamping}</p>
          </Card>
          <Card className="rounded-3xl border-none shadow-sm bg-white p-5">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Santri</p>
            <p className="text-2xl font-black text-slate-800">{totalSantri}</p>
          </Card>
        </div>

        <Card className="rounded-[2rem] border-none shadow-xl bg-white overflow-hidden">
          <div className="p-6 md:p-8 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="space-y-2 col-span-1 md:col-span-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Cari Data</label>
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <Input 
                    placeholder="Nama Kelompok / Guru..." 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-12 h-14 bg-slate-50 border-none rounded-2xl font-bold text-slate-700"
                  />
                </div>
              </div>
              <div className="space-y-2 col-span-1 md:col-span-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Lembaga</label>
                <Select value={selectedInst} onValueChange={setSelectedInst} disabled={isKepsek}>
                  <SelectTrigger className="h-14 bg-slate-50 border-none rounded-2xl font-bold text-slate-700">
                    <SelectValue placeholder="Semua Lembaga" />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl border-none shadow-2xl">
                    <SelectItem value="all">Semua Lembaga</SelectItem>
                    <SelectItem value="MTA">MTA</SelectItem>
                    <SelectItem value="SMPITA">SMPITA</SelectItem>
                    <SelectItem value="SMAITA">SMAITA</SelectItem>
                    <SelectItem value="SDITA">SDITA</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <div className="p-0 border-t border-slate-100">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-6 md:p-8 pt-6">
              {filteredGroups.length === 0 ? (
                <div className="col-span-full py-12 text-center text-slate-500 font-medium">
                Tidak ada data halaqah sore yang ditemukan.
              </div>
              ) : (
                filteredGroups.map(group => {
                  const isDuplicate = isAdmin && duplicateGroupIds.has(group.id);
                  const duplicateSet = isDuplicate
                    ? duplicateGroupSets.find(set => set.some(g => g.id === group.id))
                    : undefined;
                  return (
                  <Card key={group.id} className={`rounded-3xl border transition-all duration-300 group flex flex-col overflow-hidden ${
                    isDuplicate
                      ? 'border-amber-300 shadow-amber-100 shadow-xl'
                      : 'border-slate-100 hover:border-emerald-300 hover:shadow-xl'
                  }`}>
                    <CardHeader className="p-5 pb-3 bg-white">
                      <div className="flex justify-between items-start">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 font-bold uppercase tracking-wider text-[10px]">
                            {group.lembaga}
                          </Badge>
                          {isDuplicate && (
                            <Badge className="bg-amber-100 text-amber-700 border-amber-300 font-bold text-[10px]">
                              ⚠ Ganda
                            </Badge>
                          )}
                        </div>
                        <Badge variant="secondary" className="bg-slate-100 text-slate-600 font-semibold text-[10px]">
                          {group.students.length} Santri
                        </Badge>
                      </div>
                      <CardTitle className="text-lg font-black text-slate-800 mt-2 leading-tight">
                        Halaqah Sore<br/>
                        <span className={isDuplicate ? 'text-amber-600' : 'text-emerald-700'}>{group.guruUtama}</span>
                      </CardTitle>
                      <CardDescription className="text-xs font-medium text-slate-500 mt-1 flex items-center gap-1">
                        <Users className="w-3 h-3" />
                        Pendamping: {group.guruPendamping || <span className="italic text-slate-400">Belum Ada</span>}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="p-5 pt-0 bg-white flex-1">
                      <div className="bg-slate-50 rounded-xl p-3 text-xs space-y-2 border border-slate-100">
                        <div className="flex items-center gap-2 text-slate-600 font-medium">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          {group.jadwal?.hari && group.jadwal.hari.length > 0 ? (
                            <span>
                              {Array.isArray(group.jadwal.hari) ? group.jadwal.hari.join(', ') : group.jadwal.hari}, {group.jadwal.jamMulai} - {group.jadwal.jamSelesai}
                            </span>
                          ) : (
                            <span className="italic text-slate-400">Jadwal belum diatur</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-slate-600 font-medium">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          {group.jadwal?.lokasi ? (
                            <span>{group.jadwal.lokasi} {group.jadwal.ruangan && `(${group.jadwal.ruangan})`}</span>
                          ) : (
                            <span className="italic text-slate-400">Lokasi belum diatur</span>
                          )}
                        </div>
                      </div>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="w-full mt-4 h-9 rounded-lg border-slate-200 font-bold text-slate-600 hover:bg-slate-50"
                        onClick={() => navigate(`/halaqah-sore/${group.id}`)}
                      >
                        Lihat Detail <ArrowRight className="w-4 h-4 ml-1" />
                      </Button>
                    </CardContent>
                    
                    {(isAdmin || isKepsek) && (
                      <div className={`p-4 pt-0 border-t border-slate-100 space-y-2 ${
                        isDuplicate ? 'bg-amber-50' : 'bg-slate-50'
                      }`}>
                        {isDuplicate && duplicateSet && (
                          <Button
                            className="w-full bg-amber-500 hover:bg-amber-600 text-white font-bold border-none shadow-sm"
                            onClick={() => handleOpenMerge(duplicateSet)}
                          >
                            <GitMerge className="w-4 h-4 mr-2" /> Gabungkan Grup Ganda
                          </Button>
                        )}
                        <Button 
                          className="w-full bg-white hover:bg-slate-100 text-slate-700 border-slate-200"
                          variant="outline"
                          onClick={() => handleOpenEdit(group)}
                        >
                          <Settings className="w-4 h-4 mr-2" /> Atur Halaqah
                        </Button>
                      </div>
                    )}
                  </Card>
                  );
                })
              )}
            </div>
          </div>
        </Card>
      </main>

      {/* Merge Duplicate Modal */}
      <Dialog open={isMergeModalOpen} onOpenChange={setIsMergeModalOpen}>
        <DialogContent className="w-[95vw] sm:max-w-[480px] max-h-[85vh] p-0 overflow-hidden bg-white rounded-3xl border-none shadow-2xl flex flex-col">
          <DialogHeader className="p-6 pb-4 border-b border-slate-100 shrink-0">
            <DialogTitle className="text-lg font-black text-slate-800 flex items-center gap-2">
              <GitMerge className="w-5 h-5 text-amber-500" />
              Gabungkan Grup Ganda
            </DialogTitle>
            <DialogDescription className="text-sm font-medium text-slate-500">
              Grup berikut terdeteksi sebagai guru yang sama dengan penulisan berbeda.
              Pilih nama yang akan digunakan sebagai nama resmi, lalu klik Gabungkan.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Show all duplicate groups */}
            <div className="space-y-2">
              <p className="text-xs font-black text-slate-500 uppercase tracking-widest">Grup yang akan digabungkan:</p>
              {mergeTargetGroups.map(g => (
                <div key={g.id} className="flex items-center justify-between bg-slate-50 rounded-xl px-4 py-3 border border-slate-200">
                  <div>
                    <p className="text-sm font-black text-slate-800">{g.guruUtama}</p>
                    <p className="text-xs text-slate-500 font-medium">{g.lembaga} • {g.students.length} Santri</p>
                  </div>
                  <Badge variant="outline" className="text-[10px] font-bold">{g.lembaga}</Badge>
                </div>
              ))}
            </div>

            {/* Canonical name picker */}
            <div className="space-y-2">
              <label className="text-xs font-black text-slate-700 uppercase tracking-widest">Pilih Nama Resmi yang Digunakan</label>
              <Select value={mergeCanonicalName} onValueChange={setMergeCanonicalName}>
                <SelectTrigger className="w-full h-12 rounded-xl font-bold text-slate-700">
                  <SelectValue placeholder="Pilih nama resmi..." />
                </SelectTrigger>
                <SelectContent>
                  {mergeTargetGroups.map(g => (
                    <SelectItem key={g.id} value={g.guruUtama}>
                      {g.guruUtama} ({g.students.length} santri)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-slate-400 font-medium">
                Semua data santri di grup lain akan diperbarui menggunakan nama ini.
              </p>
            </div>
          </div>

          <DialogFooter className="p-4 border-t border-slate-100 shrink-0 gap-2">
            <Button variant="outline" onClick={() => setIsMergeModalOpen(false)} className="rounded-xl font-bold h-11">Batal</Button>
            <Button
              onClick={handleConfirmMerge}
              disabled={isMerging || !mergeCanonicalName}
              className="rounded-xl font-bold h-11 bg-amber-500 hover:bg-amber-600 text-white"
            >
              {isMerging ? 'Menggabungkan...' : <><GitMerge className="w-4 h-4 mr-2" />Gabungkan Sekarang</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Modal */}
      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
        <DialogContent className="w-[95vw] sm:max-w-[450px] max-h-[85vh] p-0 overflow-hidden bg-white rounded-3xl border-none shadow-2xl flex flex-col">
          <DialogHeader className="p-6 pb-4 border-b border-slate-100 shrink-0">
            <DialogTitle className="text-lg font-black text-slate-800">Pengaturan Halaqah Sore</DialogTitle>
            <DialogDescription className="text-sm font-medium text-slate-500">
              Ubah guru pendamping dan jadwal untuk {selectedGroup?.guruUtama} ({selectedGroup?.lembaga}).
            </DialogDescription>
          </DialogHeader>

          <div className="p-6 overflow-y-auto flex-1 space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700">Guru Pendamping</label>
              <Select value={editGuruPendamping} onValueChange={setEditGuruPendamping}>
                <SelectTrigger className="w-full h-11 rounded-xl">
                  <SelectValue placeholder="Pilih Guru Pendamping" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">-- Tidak Ada --</SelectItem>
                  {Array.from(new Set(authorizedStaffList.filter(staff =>
                    isKandidatGuruHalaqah(staff)
                  ).map(s => s.name?.trim()).filter(Boolean))).sort().map(name => (
                    <SelectItem key={name} value={name}>{name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700">Hari</label>
                <div className="flex flex-wrap gap-2">
                  {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Ahad'].map(h => (
                    <Badge 
                      key={h} 
                      variant={editHari.includes(h) ? "default" : "outline"}
                      className={`cursor-pointer hover:bg-emerald-100 transition-colors ${editHari.includes(h) ? 'bg-emerald-600 hover:bg-emerald-700' : ''}`}
                      onClick={() => {
                        setEditHari(prev => 
                          prev.includes(h) ? prev.filter(d => d !== h) : [...prev, h]
                        )
                      }}
                    >
                      {h}
                    </Badge>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-700">Mulai</label>
                  <Input type="time" value={editJamMulai} onChange={e => setEditJamMulai(e.target.value)} className="h-11 rounded-xl px-2 text-xs font-bold" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-700">Selesai</label>
                  <Input type="time" value={editJamSelesai} onChange={e => setEditJamSelesai(e.target.value)} className="h-11 rounded-xl px-2 text-xs font-bold" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700">Lokasi</label>
                <Input value={editLokasi} onChange={e => setEditLokasi(e.target.value)} placeholder="Misal: Masjid" className="h-11 rounded-xl" />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700">Ruangan</label>
                {kelasOptions.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2">
                    <Select value={editKelas} onValueChange={setEditKelas}>
                      <SelectTrigger className="h-11 rounded-xl">
                        <SelectValue placeholder="Kelas" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">-- Kelas --</SelectItem>
                        {kelasOptions.map(k => (
                          <SelectItem key={k} value={k}>{k}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={editAbjad} onValueChange={setEditAbjad}>
                      <SelectTrigger className="h-11 rounded-xl">
                        <SelectValue placeholder="Ruang" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">-- Ruang --</SelectItem>
                        {abjadOptions.map(a => (
                          <SelectItem key={a} value={a}>{a}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : (
                  <div className="h-11 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-400 italic flex items-center">
                    Tidak ada pilihan
                  </div>
                )}
              </div>
            </div>
          </div>

          <DialogFooter className="p-4 border-t border-slate-100 shrink-0 gap-2">
            <Button variant="outline" onClick={() => setIsEditModalOpen(false)} className="rounded-xl font-bold h-11">Batal</Button>
            <Button onClick={handleSaveEdit} disabled={isSaving} className="rounded-xl font-bold h-11 bg-emerald-600 hover:bg-emerald-700 text-white">
              {isSaving ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
