import React, { useState, useEffect, useMemo } from 'react';
import { ArrowRight, GraduationCap, Search, CheckSquare, Square, AlertTriangle, Users, RefreshCw, ChevronDown } from 'lucide-react';
// RTDB sudah ditinggalkan: _ids hanya dipakai sebagai pembuat id (push().key),
// jadi shim D1 dipakai — tanpa tulisan apa pun ke app_documents.
import { ref, push } from '@/services/d1/rtdbShim';
import { createStudentD1, updateStudentD1 } from '@/services/studentSyncService';
import { getStudents, invalidateStudentCache } from '@/services/globalStudentCache';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SelectGroup, SelectLabel } from '@/components/ui/select';
import { formatInstitution } from '@/lib/utils';
import { listUserProfiles, upsertUserProfile } from '@/services/userProfileService';

type Student = {
  id: string;
  nama: string;
  nis?: string;
  nisn?: string;
  nik?: string;
  noTes?: string;
  kelas: string;
  tingkat: string;
  jenisKelamin?: string;
  tanggalLahir?: string;
  tempatLahir?: string;
  namaAyah?: string;
  namaIbu?: string;
  hpOrtu?: string;
  dormitory?: string;
  targetJuz?: number;
  angkatan?: string;
  status?: string;
  guruHalaqah?: string;
  totalHafalan?: number;
};

type PromotionConfig = {
  id: string;
  category: string;
  fromTingkat: string;
  fromKelasPattern: 'calon' | 'last_grade' | 'all';
  toTingkat: string;
  toKelas: string;
  label: string;
};

const PROMOTION_OPTIONS: PromotionConfig[] = [
  // 1. Calon Santri / Pendaftar Baru
  { id: 'calon_sd_to_sd', category: 'Calon Santri / Pendaftar Baru', fromTingkat: 'SDITA', fromKelasPattern: 'calon', toTingkat: 'SDITA', toKelas: '1A', label: 'Calon SD → SDITA Kelas 1' },
  { id: 'calon_smp_to_smp', category: 'Calon Santri / Pendaftar Baru', fromTingkat: 'SMPITA', fromKelasPattern: 'calon', toTingkat: 'SMPITA', toKelas: '7A', label: 'Calon SMP → SMPITA Kelas 7' },
  { id: 'calon_sma_to_sma', category: 'Calon Santri / Pendaftar Baru', fromTingkat: 'SMAITA', fromKelasPattern: 'calon', toTingkat: 'SMAITA', toKelas: '10A', label: 'Calon SMA → SMAITA Kelas 10' },

  // 2. Calon Santri ke MTA
  { id: 'calon_smp_to_mta', category: 'Calon Santri ke MTA', fromTingkat: 'SMPITA', fromKelasPattern: 'calon', toTingkat: 'MTA', toKelas: 'MTA 1', label: 'Calon SMP → MTA Kelas 1' },
  { id: 'calon_sma_to_mta', category: 'Calon Santri ke MTA', fromTingkat: 'SMAITA', fromKelasPattern: 'calon', toTingkat: 'MTA', toKelas: 'MTA 1', label: 'Calon SMA → MTA Kelas 1' },

  // 3. Kelulusan Akhir Jenjang (Promosi Naik Jenjang)
  { id: 'sd6_to_smp7', category: 'Kelulusan Akhir Jenjang', fromTingkat: 'SDITA', fromKelasPattern: 'last_grade', toTingkat: 'SMPITA', toKelas: '7A', label: 'SD Kelas 6 → SMP Kelas 7' },
  { id: 'smp9_to_sma10', category: 'Kelulusan Akhir Jenjang', fromTingkat: 'SMPITA', fromKelasPattern: 'last_grade', toTingkat: 'SMAITA', toKelas: '10A', label: 'SMP Kelas 9 → SMA Kelas 10' },
  { id: 'sma12_to_mta', category: 'Kelulusan Akhir Jenjang', fromTingkat: 'SMAITA', fromKelasPattern: 'last_grade', toTingkat: 'MTA', toKelas: 'MTA 1', label: 'SMA Kelas 12 → MTA' },

  // 4. Mutasi / Pindah Lembaga Antar Lembaga (Semua Kelas)
  { id: 'smp_all_to_mta', category: 'Mutasi / Pindah Lembaga (Semua Kelas)', fromTingkat: 'SMPITA', fromKelasPattern: 'all', toTingkat: 'MTA', toKelas: 'MTA 1', label: 'SMP (Semua Kelas) → MTA' },
  { id: 'sma_all_to_mta', category: 'Mutasi / Pindah Lembaga (Semua Kelas)', fromTingkat: 'SMAITA', fromKelasPattern: 'all', toTingkat: 'MTA', toKelas: 'MTA 1', label: 'SMA (Semua Kelas) → MTA' },
  { id: 'mta_all_to_smp', category: 'Mutasi / Pindah Lembaga (Semua Kelas)', fromTingkat: 'MTA', fromKelasPattern: 'all', toTingkat: 'SMPITA', toKelas: '7A', label: 'MTA (Semua Kelas) → SMPITA' },
  { id: 'mta_all_to_sma', category: 'Mutasi / Pindah Lembaga (Semua Kelas)', fromTingkat: 'MTA', fromKelasPattern: 'all', toTingkat: 'SMAITA', toKelas: '10A', label: 'MTA (Semua Kelas) → SMAITA' }
];

const PromosiJenjangPage: React.FC = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedConfig, setSelectedConfig] = useState<PromotionConfig>(PROMOTION_OPTIONS[0]);
  const [filterKelas, setFilterKelas] = useState('Semua');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0, success: 0, fail: 0 });
  const [targetKelas, setTargetKelas] = useState('');
  const [targetAngkatan, setTargetAngkatan] = useState(new Date().getFullYear().toString());
  const [nonContinuingIds, setNonContinuingIds] = useState<Set<string>>(new Set());
  const { toast } = useToast();
  const confirmDialog = useConfirm();

  useEffect(() => {
    loadStudents();
  }, [selectedConfig]);

  useEffect(() => {
    setTargetKelas(selectedConfig.toKelas);
  }, [selectedConfig]);

  const loadStudents = async () => {
    setLoading(true);
    setSelected(new Set());
    setNonContinuingIds(new Set());
    try {
      const allStudentsData = await getStudents(true);
      const allStudents: Student[] = [];
      allStudentsData.forEach(s => {
        const sTingkat = (s.tingkat || s.lembaga || '').toUpperCase();
        const sKelas = (s.kelas || '').toLowerCase();
        const sStatus = (s.status || 'Aktif').toLowerCase();

        // Hanya load santri dengan status aktif
        if (sStatus === 'aktif') {
          if (sTingkat === selectedConfig.fromTingkat) {
            let isEligible = false;

            if (selectedConfig.fromKelasPattern === 'calon') {
              isEligible = sKelas.includes('calon');
            } else if (selectedConfig.fromKelasPattern === 'last_grade') {
              if (selectedConfig.fromTingkat === 'SDITA') isEligible = sKelas.startsWith('6');
              else if (selectedConfig.fromTingkat === 'SMPITA') isEligible = sKelas.startsWith('9');
              else if (selectedConfig.fromTingkat === 'SMAITA') isEligible = (sKelas.startsWith('12') || sKelas.includes('12'));
            } else if (selectedConfig.fromKelasPattern === 'all') {
              isEligible = !sKelas.includes('calon');
            }

            if (isEligible) {
              allStudents.push({
                id: s.id,
                nama: s.nama,
                nis: s.nis,
                nisn: s.nisn,
                nik: s.nik,
                kelas: s.kelas,
                tingkat: s.tingkat || s.lembaga,
                jenisKelamin: s.jenisKelamin,
                tanggalLahir: s.tanggalLahir,
                tempatLahir: s.tempatLahir,
                namaAyah: s.namaAyah,
                namaIbu: s.namaIbu,
                hpOrtu: s.hpOrtu,
                dormitory: s.dormitory,
                targetJuz: s.targetJuz,
                angkatan: s.angkatan,
                status: s.status,
                guruHalaqah: s.guruHalaqah,
              });
            }
          }
        }
      });
      setStudents(allStudents);
    } catch (e) {
      console.error(e);
      toast({ title: 'Gagal memuat data santri', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  // Daftar kelas unik untuk filter
  const kelasList = useMemo(() => {
    const set = new Set(students.map(s => s.kelas));
    return ['Semua', ...Array.from(set).sort()];
  }, [students]);

  const filtered = useMemo(() => {
    return students.filter(s => {
      const matchKelas = filterKelas === 'Semua' || s.kelas === filterKelas;
      const matchSearch = !search || s.nama.toLowerCase().includes(search.toLowerCase()) ||
        (s.nis || '').includes(search);
      return matchKelas && matchSearch;
    });
  }, [students, filterKelas, search]);

  const toggleAll = () => {
    if (selected.size === filtered.length) {
      setSelected(new Set());
      setNonContinuingIds(new Set());
    } else {
      setSelected(new Set(filtered.map(s => s.id)));
    }
  };

  const toggleOne = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) {
      next.delete(id);
      setNonContinuingIds(prev => {
        const nextSet = new Set(prev);
        nextSet.delete(id);
        return nextSet;
      });
    } else {
      next.add(id);
    }
    setSelected(next);
  };

  const handlePromote = async () => {
    if (selected.size === 0) {
      toast({ title: 'Pilih santri terlebih dahulu', variant: 'destructive' });
      return;
    }
    if (!targetKelas) {
      toast({ title: 'Isi target kelas terlebih dahulu', variant: 'destructive' });
      return;
    }

    const selectedStudents = students.filter(s => selected.has(s.id));
    const nonContinuingCount = selectedStudents.filter(s => nonContinuingIds.has(s.id)).length;
    const continuingCount = selectedStudents.length - nonContinuingCount;

    const isTransfer = selectedConfig.fromKelasPattern === 'all' || selectedConfig.fromKelasPattern === 'calon';
    const actionLabel = isTransfer ? 'perpindahan/mutasi' : 'kelulusan';
    const continueLabel = isTransfer ? 'Mutasi & Lanjut' : 'Lulus & Lanjut';
    const stopLabel = isTransfer ? 'Mutasi (Keluar)' : 'Lulus (Keluar)';

    const lanjut = await confirmDialog({
      title: `Proses ${actionLabel} ${selected.size} santri dari ${selectedConfig.fromTingkat}?`,
      description: `${continuingCount} santri akan ${continueLabel} ke ${selectedConfig.toTingkat} kelas ${targetKelas} (dibuatkan record baru). ${nonContinuingCount} santri hanya akan ${stopLabel} (Keluar / tidak lanjut ke ${selectedConfig.toTingkat}).`,
      confirmLabel: 'Lanjutkan',
      tone: 'primary',
    });
    if (!lanjut) return;

    setProcessing(true);
    setProgress({ current: 0, total: selectedStudents.length, success: 0, fail: 0 });

    // Load semua user untuk update santriIds
    const usersData = await listUserProfiles();

    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < selectedStudents.length; i++) {
      const s = selectedStudents[i];
      const isContinuing = !nonContinuingIds.has(s.id);
      try {
        if (isContinuing) {
          // 1. Buat record baru di jenjang baru via Cloudflare D1
          const newStudentId = push(ref('_ids')).key!;
          const newStudentData: any = {
            id: newStudentId,
            nama: s.nama,
            nis: '',         // NIS baru akan diisi kemudian
            nisn: s.nisn || '',
            nik: s.nik || '',
            noTes: '',
            kelas: targetKelas,
            tingkat: selectedConfig.toTingkat,
            lembaga: selectedConfig.toTingkat,
            jenisKelamin: s.jenisKelamin || '',
            tanggalLahir: s.tanggalLahir || '',
            tempatLahir: s.tempatLahir || '',
            namaAyah: s.namaAyah || '',
            namaIbu: s.namaIbu || '',
            hpOrtu: s.hpOrtu || '',
            dormitory: s.dormitory || 'Non Asrama',
            angkatan: targetAngkatan,
            status: 'aktif',
            points: 0,
            totalHafalan: s.totalHafalan || 0,
            previousId: s.id,          // Referensi ke record lama
            previousTingkat: s.tingkat || '',
            createdAt: new Date().toISOString(),
          };
          if (s.targetJuz !== undefined) {
            newStudentData.targetJuz = s.targetJuz;
          }
          await createStudentD1(newStudentData);

          // 2. Update status record lama menjadi "Lulus" dengan referensi record baru
          await updateStudentD1(s.id, {
            status: 'Lulus',
            lulusAt: new Date().toISOString(),
            nextStudentId: newStudentId,
          });

          // 3. Update santriIds di akun orang tua
          const cleanPhone = (phone: string) => {
            if (!phone) return '';
            return String(phone).trim().replace(/[\s\-\(\)\+]/g, '').replace(/^62/, '0');
          };
          const studentPhone = cleanPhone(s.hpOrtu || '');

          usersData.forEach(async (u: any) => {
            const userSantriIds: string[] = u.santriIds || (u.santriId ? [u.santriId] : []);
            if (userSantriIds.includes(s.id)) {
              // Tambahkan ID baru, pertahankan ID lama (untuk histori)
              const newSantriIds = [...new Set([...userSantriIds, newStudentId])];
              await upsertUserProfile(u.uid, {
                santriIds: newSantriIds,
                updatedAt: new Date(),
              });
            }
          });
        } else {
          // Hanya tandai sebagai "Lulus" di record lama via Cloudflare D1
          await updateStudentD1(s.id, {
            status: 'Lulus',
            lulusAt: new Date().toISOString(),
          });
        }

        successCount++;
      } catch (err) {
        console.error(`Gagal promosi/lulus santri ${s.nama}:`, err);
        failCount++;
      }

      setProgress({ current: i + 1, total: selectedStudents.length, success: successCount, fail: failCount });
      await new Promise(r => setTimeout(r, 100));
    }

    setProcessing(false);
    toast({
      title: 'Promosi Selesai',
      description: `${successCount} santri berhasil dipromosikan, ${failCount} gagal.`,
      variant: successCount > 0 ? 'success' : 'destructive',
    });

    // Refresh data
    await loadStudents();
    setSelected(new Set());
  };

  const getStatusColor = (status?: string) => {
    const s = (status || '').toLowerCase();
    if (s === 'lulus') return 'bg-green-100 text-green-700 border-green-200';
    if (s === 'aktif') return 'bg-blue-100 text-blue-700 border-blue-200';
    if (s === 'non-aktif') return 'bg-gray-100 text-gray-500 border-gray-200';
    return 'bg-gray-100 text-gray-500 border-gray-200';
  };

  const progressPercent = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg">
          <GraduationCap className="text-white" size={24} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Promosi Naik Jenjang</h1>
          <p className="text-gray-500 text-sm">Pindahkan santri ke jenjang pendidikan berikutnya</p>
        </div>
      </div>

      {/* Konfigurasi Promosi */}
      <Card className="border-indigo-100 bg-indigo-50/50">
        <CardHeader className="pb-3">
          <CardTitle className="text-base text-indigo-800">⚙️ Konfigurasi Promosi</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-700">Jenjang Promosi</label>
              <Select
                value={selectedConfig.id}
                onValueChange={v => {
                  const cfg = PROMOTION_OPTIONS.find(o => o.id === v);
                  if (cfg) setSelectedConfig(cfg);
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from(new Set(PROMOTION_OPTIONS.map(o => o.category))).map(cat => (
                    <SelectGroup key={cat}>
                      <SelectLabel className="bg-indigo-50/50 text-indigo-700 font-bold">{cat}</SelectLabel>
                      {PROMOTION_OPTIONS.filter(o => o.category === cat).map(opt => (
                        <SelectItem key={opt.id} value={opt.id} className="pl-6">
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-700">Target Kelas Baru</label>
              <Input
                value={targetKelas}
                onChange={e => setTargetKelas(e.target.value)}
                placeholder="contoh: 7A, 7B, 10A..."
              />
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-700">Angkatan Masuk</label>
              <Input
                value={targetAngkatan}
                onChange={e => setTargetAngkatan(e.target.value)}
                placeholder="contoh: 2025"
              />
            </div>
          </div>

          <div className="mt-4 p-3 rounded-lg bg-white border border-indigo-200 flex items-center gap-3">
            <div className="text-center">
              <div className="text-lg font-bold text-indigo-700">{selectedConfig.fromTingkat}</div>
              <div className="text-xs text-gray-500">Asal</div>
            </div>
            <ArrowRight className="text-indigo-400" size={20} />
            <div className="text-center">
              <div className="text-lg font-bold text-purple-700">{selectedConfig.toTingkat}</div>
              <div className="text-xs text-gray-500">Tujuan</div>
            </div>
            <div className="ml-auto text-sm text-gray-600">
              Kelas target: <span className="font-semibold text-purple-700">{targetKelas || '—'}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Peringatan */}
      <div className="flex items-start gap-3 p-4 rounded-lg bg-amber-50 border border-amber-200">
        <AlertTriangle className="text-amber-500 mt-0.5 flex-shrink-0" size={18} />
        <div className="text-sm text-amber-800">
          <strong>Perhatian:</strong> Proses ini akan membuat <em>record baru</em> untuk setiap santri yang dipilih di jenjang baru,
          dan menandai record lama sebagai <strong>"Lulus"</strong>. Akun orang tua akan otomatis diperbarui untuk mencakup keduanya.
          Proses ini <strong>tidak dapat dibatalkan</strong>.
        </div>
      </div>

      {/* Filter & Search */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Users size={18} className="text-indigo-500" />
              Daftar Santri
              {!loading && (
                <Badge variant="secondary">{students.length} santri</Badge>
              )}
            </CardTitle>
            <Button variant="outline" size="sm" onClick={loadStudents} disabled={loading}>
              <RefreshCw size={14} className={loading ? 'animate-spin mr-1' : 'mr-1'} />
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-3 mb-4">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <Input
                className="pl-9"
                placeholder="Cari nama atau NIS..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <Select value={filterKelas} onValueChange={setFilterKelas}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Filter Kelas" />
              </SelectTrigger>
              <SelectContent>
                {kelasList.map(k => (
                  <SelectItem key={k} value={k}>{k === 'Semua' ? 'Semua Kelas' : `Kelas ${k}`}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Tabel Santri */}
          {loading ? (
            <div className="py-16 text-center text-gray-400">Memuat data santri...</div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-gray-400">Tidak ada santri ditemukan</div>
          ) : (
            <div className="rounded-lg border overflow-hidden">
              {/* Header tabel */}
              <div className="flex items-center gap-3 px-4 py-2.5 bg-gray-50 border-b text-sm font-medium text-gray-600">
                <button onClick={toggleAll} className="flex items-center gap-1.5 text-indigo-600 hover:text-indigo-800">
                  {selected.size === filtered.length && filtered.length > 0
                    ? <CheckSquare size={18} />
                    : <Square size={18} />
                  }
                  <span>{selected.size === filtered.length && filtered.length > 0 ? 'Batal Semua' : `Pilih Semua (${filtered.length})`}</span>
                </button>
                <span className="ml-auto text-gray-400">{selected.size} dipilih</span>
              </div>

              {/* Baris santri */}
              <div className="divide-y max-h-[500px] overflow-y-auto">
                {filtered.map(s => (
                  <div
                    key={s.id}
                    onClick={() => toggleOne(s.id)}
                    className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors hover:bg-gray-50 ${selected.has(s.id) ? 'bg-indigo-50' : ''}`}
                  >
                    {selected.has(s.id)
                      ? <CheckSquare size={18} className="text-indigo-600 flex-shrink-0" />
                      : <Square size={18} className="text-gray-300 flex-shrink-0" />
                    }
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-gray-900 truncate">{s.nama}</div>
                      <div className="text-xs text-gray-500 flex gap-2 mt-0.5">
                        <span>{s.kelas}</span>
                        {s.nis && <span>NIS: {s.nis}</span>}
                        {s.jenisKelamin && <span>{s.jenisKelamin === 'L' ? '♂' : '♀'}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0" onClick={e => e.stopPropagation()}>
                      {selected.has(s.id) && (
                        <div className="flex items-center gap-1.5 bg-white border border-slate-250 px-2.5 py-1 rounded-xl shadow-sm">
                          <input
                            type="checkbox"
                            id={`lanjut-${s.id}`}
                            checked={!nonContinuingIds.has(s.id)}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setNonContinuingIds(prev => {
                                const next = new Set(prev);
                                if (checked) {
                                  next.delete(s.id);
                                } else {
                                  next.add(s.id);
                                }
                                return next;
                              });
                            }}
                            className="rounded text-indigo-650 focus:ring-indigo-500 h-3.5 w-3.5 cursor-pointer accent-indigo-600"
                          />
                          <label htmlFor={`lanjut-${s.id}`} className="text-[10px] font-bold text-slate-600 cursor-pointer select-none">
                            Lanjut ke {selectedConfig.toTingkat}
                          </label>
                        </div>
                      )}
                      
                      <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${getStatusColor(s.status)}`}>
                        {s.status || 'aktif'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Progress */}
      {processing && (
        <Card className="border-indigo-200 bg-indigo-50">
          <CardContent className="pt-5 space-y-3">
            <div className="flex justify-between text-sm font-medium text-indigo-800">
              <span>Sedang memproses...</span>
              <span>{progressPercent}%</span>
            </div>
            <Progress value={progressPercent} className="h-2.5" />
            <div className="flex gap-6 text-sm text-center">
              <div>
                <div className="font-bold text-gray-800">{progress.current} / {progress.total}</div>
                <div className="text-gray-500 text-xs">Diproses</div>
              </div>
              <div>
                <div className="font-bold text-green-600">{progress.success}</div>
                <div className="text-gray-500 text-xs">Berhasil</div>
              </div>
              <div>
                <div className="font-bold text-red-500">{progress.fail}</div>
                <div className="text-gray-500 text-xs">Gagal</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tombol Aksi */}
      <div className="flex justify-end gap-3">
        <Button
          variant="outline"
          onClick={() => setSelected(new Set())}
          disabled={processing || selected.size === 0}
        >
          Batal Pilihan
        </Button>
        <Button
          onClick={handlePromote}
          disabled={processing || selected.size === 0}
          className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white gap-2"
        >
          <GraduationCap size={16} />
          Promosikan {selected.size > 0 ? `${selected.size} Santri` : ''}
        </Button>
      </div>
    </div>
  );
};

export default PromosiJenjangPage;
