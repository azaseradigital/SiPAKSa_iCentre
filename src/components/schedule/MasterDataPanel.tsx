import React, { useState, useCallback } from 'react';

const NONE_VALUE = '__none__';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Plus, Trash2, Edit, Save, X, Users, BookOpen, School,
  RefreshCw, ChevronDown, Check, Link, FileSpreadsheet, Search, AlertTriangle
} from 'lucide-react';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { ExcelImportModal } from '@/components/schedule/ExcelImportModal';
import { StaffSearchDropdown } from '@/components/schedule/StaffSearchDropdown';
import type {
  JadwalGuru, JadwalMapel, JadwalKelas, AlokasiMapel,
  Institusi, KategoriMapel, StatusGuru, HariAktif, Semester, PengaturanJadwal
} from '@/lib/scheduler/types';
import { KATEGORI_LIST, INSTITUSI_LIST, HARI_LIST, KATEGORI_COLORS, calculateDefaultJpDuration } from '@/lib/scheduler/types';
// Master data jadwal (guru/mapel/kelas/alokasi) kini lewat Cloudflare D1
// (@/services/jadwalService) — tidak ada lagi akses Firestore langsung di sini.
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import {
  saveJadwalGuru, deleteJadwalGuru, importGuruFromStaff, normTeacherName,
  saveJadwalMapel, deleteJadwalMapel,
  saveJadwalKelas, deleteJadwalKelas,
  saveAlokasiMapel, deleteAlokasiMapel
} from '@/services/jadwalService';

const WARNA_PRESET = [
  '#3b82f6','#22c55e','#a855f7','#f59e0b','#f97316',
  '#06b6d4','#ef4444','#ec4899','#14b8a6','#8b5cf6',
  '#84cc16','#0ea5e9','#6366f1','#d97706','#9333ea',
];

interface MasterDataPanelProps {
  guru: JadwalGuru[];
  mapel: JadwalMapel[];
  kelas: JadwalKelas[];
  alokasi: AlokasiMapel[];
  pengaturan?: PengaturanJadwal;
  selectedInstitusi: Institusi;
  tahunAjaran: string;
  semester: Semester;
  onRefresh: () => void;
}

// ════════════════════════════════════════════════════════════════
const MasterDataPanel: React.FC<MasterDataPanelProps> = ({
  guru, mapel, kelas, alokasi, pengaturan, selectedInstitusi,
  tahunAjaran, semester, onRefresh,
}) => {
  const [showImportModal, setShowImportModal] = useState(false);

  return (
    <>
      <Tabs defaultValue="guru" className="w-full">
        <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
          <TabsList className="w-full h-auto">
            <TabsTrigger value="guru" className="text-xs gap-1">
              <Users className="w-3.5 h-3.5" /> Guru ({guru.length})
            </TabsTrigger>
            <TabsTrigger value="mapel" className="text-xs gap-1">
              <BookOpen className="w-3.5 h-3.5" /> Mapel ({mapel.length})
            </TabsTrigger>
            <TabsTrigger value="kelas" className="text-xs gap-1">
              <School className="w-3.5 h-3.5" /> Kelas ({kelas.length})
            </TabsTrigger>
            <TabsTrigger value="alokasi" className="text-xs gap-1">
              <Link className="w-3.5 h-3.5" /> Alokasi JP ({alokasi.length})
            </TabsTrigger>
          </TabsList>

          <Button size="sm" variant="outline" className="border-green-600 text-green-700 dark:text-green-400 hover:bg-green-50 text-xs" onClick={() => setShowImportModal(true)}>
            <FileSpreadsheet className="w-3.5 h-3.5 mr-1 text-green-600" /> Import Excel
          </Button>
        </div>

      <TabsContent value="guru">
        <GuruTab guru={guru} selectedInstitusi={selectedInstitusi} onRefresh={onRefresh} mapel={mapel} />
      </TabsContent>
      <TabsContent value="mapel">
        <MapelTab mapel={mapel} pengaturan={pengaturan} selectedInstitusi={selectedInstitusi} onRefresh={onRefresh} />
      </TabsContent>
      <TabsContent value="kelas">
        <KelasTab kelas={kelas} guru={guru} selectedInstitusi={selectedInstitusi} tahunAjaran={tahunAjaran} onRefresh={onRefresh} />
      </TabsContent>
      <TabsContent value="alokasi">
        <AlokasiTab
          alokasi={alokasi} kelas={kelas} mapel={mapel} guru={guru}
          selectedInstitusi={selectedInstitusi} tahunAjaran={tahunAjaran} semester={semester}
          onRefresh={onRefresh}
        />
      </TabsContent>
      </Tabs>

      {showImportModal && (
        <ExcelImportModal
          open={showImportModal}
          onClose={() => setShowImportModal(false)}
          selectedInstitusi={selectedInstitusi}
          tahunAjaran={tahunAjaran}
          semester={semester}
          onSuccess={onRefresh}
        />
      )}
    </>
  );
};

// ════════════════════════════════════════════════════════════════
// GURU TAB
// ════════════════════════════════════════════════════════════════
const GuruTab: React.FC<{ guru: JadwalGuru[]; selectedInstitusi: Institusi; onRefresh: () => void; mapel: JadwalMapel[] }> = ({
  guru, selectedInstitusi, onRefresh, mapel
}) => {
  const { toast } = useToast();
  const confirm = useConfirm();
  const { authorizedStaffList, loadingAuthorizedStaff } = useAuthorizedStaff();

  const staffList = React.useMemo(() => {
    return (authorizedStaffList || []).filter(s => s.name && s.email);
  }, [authorizedStaffList]);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editData, setEditData] = useState<Partial<JadwalGuru>>({});
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  const openAdd = () => {
    setShowSuggestions(false);
    setEditData({
      id: crypto.randomUUID(),
      kodeGuru: '',
      nama: '',
      email: '',
      institusi: [selectedInstitusi],
      status: 'aktif',
      warna: WARNA_PRESET[Math.floor(Math.random() * WARNA_PRESET.length)],
      maksimalJamHari: 8,
      maksimalJamMinggu: 40,
      hariLibur: [],
      jamTidakBersedia: [],
      mapelDiampu: [],
    });
    setDialogOpen(true);
  };

  const openEdit = (g: JadwalGuru) => {
    setShowSuggestions(false);
    setEditData({ ...g });
    setDialogOpen(true);
  };

  const [showDuplicatesModal, setShowDuplicatesModal] = useState(false);
  const [selectedDuplicateIds, setSelectedDuplicateIds] = useState<string[]>([]);

  const duplicateGroups = React.useMemo(() => {
    const map = new Map<string, JadwalGuru>();
    const groups: { original: JadwalGuru; duplicate: JadwalGuru }[] = [];

    guru.forEach(g => {
      if (!g.institusi || g.institusi.length === 0 || g.institusi.includes(selectedInstitusi)) {
        const nameNorm = normTeacherName(g.nama);
        if (!nameNorm) return;
        if (map.has(nameNorm)) {
          groups.push({
            original: map.get(nameNorm)!,
            duplicate: g,
          });
        } else {
          map.set(nameNorm, g);
        }
      }
    });
    return groups;
  }, [guru, selectedInstitusi]);

  const openDuplicatesModal = () => {
    setSelectedDuplicateIds(duplicateGroups.map(g => g.duplicate.id));
    setShowDuplicatesModal(true);
  };

  const handleConfirmDeleteDuplicates = async () => {
    if (selectedDuplicateIds.length === 0) return;
    setSaving(true);
    try {
      let cleaned = 0;
      for (const id of selectedDuplicateIds) {
        await deleteJadwalGuru(id);
        cleaned++;
      }
      toast({ title: 'Berhasil Dibereskan', description: `${cleaned} data guru duplikat telah dihapus.` });
      setShowDuplicatesModal(false);
      onRefresh();
    } catch {
      toast({ title: 'Gagal', description: 'Gagal membersihkan data duplikat', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!editData.nama?.trim() || !editData.email?.trim()) {
      toast({ title: 'Validasi', description: 'Nama dan email wajib diisi', variant: 'destructive' });
      return;
    }

    const trimmedNama = editData.nama.trim().toLowerCase();
    const trimmedEmail = editData.email.trim().toLowerCase();

    // Check duplicate in same institution
    const isDuplicate = guru.some(g => {
      if (g.id === editData.id) return false;
      const matchInstitusi = (g.institusi || []).includes(selectedInstitusi);
      if (!matchInstitusi) return false;
      const matchNama = (g.nama || '').trim().toLowerCase() === trimmedNama;
      const matchEmail = (g.email || '').trim().toLowerCase() === trimmedEmail;
      return matchNama || matchEmail;
    });

    if (isDuplicate) {
      toast({
        title: 'Duplikat Guru Terdeteksi!',
        description: `Guru dengan nama "${editData.nama}" atau email "${editData.email}" sudah terdaftar di lembaga ini.`,
        variant: 'destructive',
      });
      return;
    }

    setSaving(true);
    try {
      await saveJadwalGuru(editData as JadwalGuru);
      toast({ title: 'Berhasil', description: `Guru "${editData.nama}" disimpan` });
      setDialogOpen(false);
      onRefresh();
    } catch {
      toast({ title: 'Gagal', description: 'Gagal menyimpan guru', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (g: JadwalGuru) => {
    const okHapus = await confirm({
      title: `Hapus guru "${g.nama}"?`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!okHapus) return;
    try {
      await deleteJadwalGuru(g.id);
      toast({ title: 'Dihapus', description: `${g.nama} dihapus` });
      onRefresh();
    } catch {
      toast({ title: 'Gagal', description: 'Gagal menghapus', variant: 'destructive' });
    }
  };

  const handleSyncStaff = async () => {
    if (!staffList || staffList.length === 0) {
      toast({ title: 'Tidak Ada Data Pegawai', description: 'Data pegawai (SDM) tidak ditemukan.' });
      return;
    }
    setSaving(true);
    try {
      await importGuruFromStaff(staffList, selectedInstitusi);
      toast({
        title: '✅ Sync Pegawai Berhasil!',
        description: `Guru/pegawai dari database SDM telah disinkronkan ke Jadwal Pelajaran.`
      });
      onRefresh();
    } catch (err: any) {
      toast({ title: 'Gagal Sync', description: err?.message || 'Gagal sinkron data pegawai', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const filtered = guru.filter(g =>
    g.nama.toLowerCase().includes(search.toLowerCase()) ||
    g.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <>
      <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
        <Input
          placeholder="Cari nama/email guru..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="max-w-xs text-sm"
        />
        <div className="flex items-center gap-2 flex-wrap">
          {duplicateGroups.length > 0 && (
            <Button size="sm" variant="destructive" onClick={openDuplicatesModal} disabled={saving} className="text-xs">
              <Trash2 className="w-3.5 h-3.5 mr-1" /> Pratinjau &amp; Hapus {duplicateGroups.length} Duplikat
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={handleSyncStaff} disabled={saving} className="text-xs font-semibold text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
            <RefreshCw className="w-3.5 h-3.5 mr-1" /> Sync dari Data Pegawai ({staffList.length})
          </Button>
          <Button size="sm" onClick={openAdd}>
            <Plus className="w-3.5 h-3.5 mr-1" /> Tambah Guru
          </Button>
        </div>
      </div>

      <ScrollArea className="h-[360px]">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-8">#</TableHead>
              <TableHead>Nama Guru</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Maks JP</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">Belum ada data guru</TableCell></TableRow>
            ) : filtered.map((g, i) => (
              <TableRow key={g.id}>
                <TableCell className="text-muted-foreground text-xs">{i + 1}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: g.warna }} />
                    <span className="font-medium text-sm">{g.nama}</span>
                  </div>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">{g.email}</TableCell>
                <TableCell className="text-xs">{g.maksimalJamMinggu} JP/pekan</TableCell>
                <TableCell>
                  <Badge variant={g.status === 'aktif' ? 'default' : 'secondary'} className="text-[10px]">
                    {g.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(g)}>
                      <Edit className="w-3.5 h-3.5" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-red-500 hover:text-red-700" onClick={() => handleDelete(g)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </ScrollArea>

      {/* Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editData.kodeGuru ? 'Edit Guru' : 'Tambah Guru'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 overflow-y-auto max-h-[calc(85vh-160px)] pr-1 sm:pr-2 py-1">
            <div className="grid grid-cols-2 gap-3">
              {/* Modern Staff Search Dropdown Component */}
              <div className="col-span-2">
                <StaffSearchDropdown
                  staffList={staffList}
                  loading={loadingAuthorizedStaff}
                  value={editData.nama || ''}
                  selectedEmail={editData.email}
                  onSelect={(staff) => {
                    const initials = (staff.name || staff.email)
                      .split(/\s+/)
                      .map(w => w[0])
                      .join('')
                      .toUpperCase()
                      .substring(0, 4);

                    setEditData(p => ({
                      ...p,
                      nama: staff.name,
                      email: staff.email,
                      kodeGuru: p.kodeGuru || initials,
                      jabatan: staff.position || p.jabatan || 'Guru Mapel',
                    }));

                    toast({
                      title: 'Data Staff Terhubung!',
                      description: `Terhubung dengan: ${staff.name} (${staff.position || 'Staff'})`,
                    });
                  }}
                  onChangeText={(text) => {
                    setEditData(p => ({ ...p, nama: text }));
                  }}
                  onClear={() => {
                    setEditData(p => ({ ...p, nama: '', email: '', kodeGuru: '' }));
                  }}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Kode Guru</Label>
                <Input value={editData.kodeGuru || ''} onChange={e => setEditData(p => ({ ...p, kodeGuru: e.target.value.toUpperCase() }))} placeholder="AFZ" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Email *</Label>
                <Input value={editData.email || ''} onChange={e => setEditData(p => ({ ...p, email: e.target.value }))} type="email" placeholder="guru@attauhid.sch.id" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Maks JP/Hari</Label>
                <Input type="number" min={1} max={12} value={editData.maksimalJamHari || 8} onChange={e => setEditData(p => ({ ...p, maksimalJamHari: +e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Maks JP/Pekan</Label>
                <Input type="number" min={1} max={60} value={editData.maksimalJamMinggu || 40} onChange={e => setEditData(p => ({ ...p, maksimalJamMinggu: +e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Status</Label>
                <Select value={editData.status || 'aktif'} onValueChange={v => setEditData(p => ({ ...p, status: v as StatusGuru }))}>
                  <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="aktif">Aktif</SelectItem>
                    <SelectItem value="cuti">Cuti</SelectItem>
                    <SelectItem value="resign">Resign</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Warna</Label>
                <div className="flex flex-wrap gap-1 pt-1">
                  {WARNA_PRESET.map(w => (
                    <button
                      key={w}
                      className="w-5 h-5 rounded-full border-2 transition-transform hover:scale-110"
                      style={{ backgroundColor: w, borderColor: editData.warna === w ? '#1e293b' : 'transparent' }}
                      onClick={() => setEditData(p => ({ ...p, warna: w }))}
                    />
                  ))}
                </div>
              </div>
              <div className="col-span-2 space-y-1">
                <Label className="text-xs font-semibold">Hari Libur</Label>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {HARI_LIST.map(h => (
                    <button
                      key={h}
                      onClick={() => {
                        const hariLibur = editData.hariLibur || [];
                        setEditData(p => ({
                          ...p,
                          hariLibur: hariLibur.includes(h) ? hariLibur.filter(x => x !== h) : [...hariLibur, h]
                        }));
                      }}
                      className={`px-2 py-1 rounded text-xs font-medium border transition-colors ${(editData.hariLibur || []).includes(h) ? 'bg-red-100 border-red-400 text-red-700' : 'bg-muted border-border'}`}
                    >
                      {h.substring(0, 3)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
          
          <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t">
            <Button variant="outline" onClick={() => setDialogOpen(false)} className="w-full sm:w-auto h-9 text-xs">Batal</Button>
            <Button onClick={handleSave} disabled={saving} className="w-full sm:w-auto h-9 text-xs bg-blue-600 hover:bg-blue-700">
              {saving ? <RefreshCw className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Save className="w-3.5 h-3.5 mr-1" />}
              Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Pratinjau Guru Duplikat */}
      <Dialog open={showDuplicatesModal} onOpenChange={setShowDuplicatesModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600 font-bold text-base">
              <AlertTriangle className="w-5 h-5" /> Pratinjau {duplicateGroups.length} Data Guru Duplikat
            </DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground">
            Berikut daftar guru yang terdeteksi ganda di modul jadwal. Anda dapat memeriksa rincian data (email/kode) dan memilih mana yang ingin dihapus:
          </p>

          <div className="max-h-[360px] overflow-y-auto space-y-3 my-2 pr-1">
            {duplicateGroups.map((group, idx) => {
              const isChecked = selectedDuplicateIds.includes(group.duplicate.id);
              return (
                <div key={group.duplicate.id} className="border rounded-lg p-3 bg-card space-y-2 text-xs shadow-sm">
                  <div className="flex items-center justify-between border-b pb-2">
                    <span className="font-bold text-sm text-foreground flex items-center gap-2">
                      <span className="bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300 text-[11px] px-2 py-0.5 rounded-full font-semibold">
                        #{idx + 1}
                      </span>
                      {group.original.nama}
                    </span>
                    <label className="flex items-center gap-1.5 cursor-pointer text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 px-2 py-1 rounded hover:bg-red-100">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedDuplicateIds(prev => [...prev, group.duplicate.id]);
                          } else {
                            setSelectedDuplicateIds(prev => prev.filter(id => id !== group.duplicate.id));
                          }
                        }}
                        className="rounded border-red-400 text-red-600 focus:ring-red-500"
                      />
                      Hapus Duplikat Ini
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[11px]">
                    <div className="bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-md p-2.5 space-y-0.5">
                      <p className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center justify-between text-[11px]">
                        <span>✅ Data 1 (Simpan Utuh)</span>
                        <Badge variant="outline" className="text-[9px] border-emerald-300 text-emerald-700 bg-white dark:bg-slate-900">Primer</Badge>
                      </p>
                      <p className="font-semibold text-slate-800 dark:text-slate-200 text-xs">{group.original.nama}</p>
                      <p className="text-muted-foreground truncate">{group.original.email || '(tanpa email)'}</p>
                      <p className="text-[10px] text-emerald-700 dark:text-emerald-400 pt-0.5">Kode: {group.original.kodeGuru || '-'} | Maks: {group.original.maksimalJamMinggu || 40} JP/pekan</p>
                    </div>

                    <div className="bg-red-50/80 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-md p-2.5 space-y-0.5">
                      <p className="font-bold text-red-800 dark:text-red-300 flex items-center justify-between text-[11px]">
                        <span>❌ Data 2 (Akan Dihapus)</span>
                        <Badge variant="destructive" className="text-[9px]">Duplikat</Badge>
                      </p>
                      <p className="font-semibold text-slate-800 dark:text-slate-200 text-xs">{group.duplicate.nama}</p>
                      <p className="text-muted-foreground truncate">{group.duplicate.email || '(tanpa email)'}</p>
                      <p className="text-[10px] text-red-700 dark:text-red-400 pt-0.5">Kode: {group.duplicate.kodeGuru || '-'} | Maks: {group.duplicate.maksimalJamMinggu || 40} JP/pekan</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t">
            <Button variant="outline" onClick={() => setShowDuplicatesModal(false)} className="text-xs">Batal</Button>
            <Button
              variant="destructive"
              onClick={handleConfirmDeleteDuplicates}
              disabled={saving || selectedDuplicateIds.length === 0}
              className="text-xs bg-red-600 hover:bg-red-700 font-semibold"
            >
              {saving ? <RefreshCw className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Trash2 className="w-3.5 h-3.5 mr-1" />}
              Hapus ({selectedDuplicateIds.length}) Duplikat Terpilih
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </>
    );
  };

// ════════════════════════════════════════════════════════════════
// MAPEL TAB
// ════════════════════════════════════════════════════════════════
const MapelTab: React.FC<{ mapel: JadwalMapel[]; pengaturan?: PengaturanJadwal | null; selectedInstitusi: Institusi; onRefresh: () => void }> = ({
  mapel, pengaturan, selectedInstitusi, onRefresh
}) => {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editData, setEditData] = useState<Partial<JadwalMapel>>({});
  const [saving, setSaving] = useState(false);

  const defaultJpDuration = calculateDefaultJpDuration(pengaturan);

  const openAdd = () => {
    setEditData({
      id: crypto.randomUUID(),
      kode: '',
      namaMapel: '',
      durasiPerJP: defaultJpDuration,
      kategori: 'Umum',
      prioritasPagi: false,
      warna: WARNA_PRESET[0],
      institusi: [selectedInstitusi],
    });
    setDialogOpen(true);
  };

  const handleSyncDuration = async () => {
    if (mapel.length === 0) return;
    setSaving(true);
    try {
      for (const m of mapel) {
        if (m.durasiPerJP !== defaultJpDuration) {
          await saveJadwalMapel({ ...m, durasiPerJP: defaultJpDuration });
        }
      }
      toast({ title: '🔄 Durasi Tersinkron', description: `Durasi seluruh mapel berhasil disinkronkan ke ${defaultJpDuration} menit/JP` });
      onRefresh();
    } catch {
      toast({ title: 'Gagal', description: 'Gagal menyinkronkan durasi mapel', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!editData.namaMapel?.trim() || !editData.kode?.trim()) {
      toast({ title: 'Validasi', description: 'Nama dan kode mapel wajib diisi', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      await saveJadwalMapel(editData as JadwalMapel);
      toast({ title: 'Berhasil', description: `Mapel "${editData.namaMapel}" disimpan` });
      setDialogOpen(false);
      onRefresh();
    } catch {
      toast({ title: 'Gagal', description: 'Gagal menyimpan', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (m: JadwalMapel) => {
    const okHapus = await confirm({
      title: `Hapus mapel "${m.namaMapel}"?`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!okHapus) return;
    try {
      await deleteJadwalMapel(m.id);
      onRefresh();
    } catch {
      toast({ title: 'Gagal', description: 'Gagal menghapus', variant: 'destructive' });
    }
  };

  return (
    <>
      <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
        <Button
          size="sm"
          variant="outline"
          className="h-8 text-xs bg-blue-50 text-blue-700 border-blue-300 hover:bg-blue-100 dark:bg-blue-950/40 dark:text-blue-300 font-semibold"
          onClick={handleSyncDuration}
          disabled={saving || mapel.length === 0}
        >
          <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${saving ? 'animate-spin' : ''}`} />
          Sinkronkan Durasi Menit ({defaultJpDuration} mnt/JP)
        </Button>

        <Button size="sm" onClick={openAdd} className="h-8 text-xs font-semibold">
          <Plus className="w-3.5 h-3.5 mr-1" /> Tambah Mapel
        </Button>
      </div>

      <ScrollArea className="h-[360px]">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Kode</TableHead>
              <TableHead>Nama Mapel</TableHead>
              <TableHead>Kategori</TableHead>
              <TableHead>Durasi ({defaultJpDuration} mnt)</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {mapel.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">Belum ada mata pelajaran</TableCell></TableRow>
            ) : mapel.map(m => (
              <TableRow key={m.id}>
                <TableCell>
                  <div className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: m.warna }} />
                    <span className="font-mono text-xs font-bold">{m.kode}</span>
                  </div>
                </TableCell>
                <TableCell className="text-sm font-medium">{m.namaMapel}</TableCell>
                <TableCell>
                  <Badge variant="outline" className="text-[10px]" style={{ borderColor: KATEGORI_COLORS[m.kategori], color: KATEGORI_COLORS[m.kategori] }}>
                    {m.kategori}
                  </Badge>
                </TableCell>
                <TableCell className="text-xs font-mono font-semibold">{m.durasiPerJP || defaultJpDuration} mnt</TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => { setEditData({ ...m }); setDialogOpen(true); }}>
                      <Edit className="w-3.5 h-3.5" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-red-500" onClick={() => handleDelete(m)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </ScrollArea>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Form Mata Pelajaran</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Kode *</Label>
              <Input value={editData.kode || ''} onChange={e => setEditData(p => ({ ...p, kode: e.target.value.toUpperCase() }))} placeholder="MTK" />
            </div>
            <div className="space-y-1">
              <Label>Nama Mapel *</Label>
              <Input value={editData.namaMapel || ''} onChange={e => setEditData(p => ({ ...p, namaMapel: e.target.value }))} placeholder="Matematika" />
            </div>
            <div className="space-y-1">
              <Label>Kategori</Label>
              <Select value={editData.kategori || 'Umum'} onValueChange={v => setEditData(p => ({ ...p, kategori: v as KategoriMapel }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {KATEGORI_LIST.map(k => <SelectItem key={k} value={k}>{k}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Durasi JP (menit)</Label>
              <Input type="number" value={editData.durasiPerJP || 45} onChange={e => setEditData(p => ({ ...p, durasiPerJP: +e.target.value }))} />
            </div>
            <div className="col-span-2 space-y-1">
              <Label>Warna</Label>
              <div className="flex flex-wrap gap-1">
                {WARNA_PRESET.map(w => (
                  <button key={w} className="w-5 h-5 rounded-full border-2 transition-transform hover:scale-110"
                    style={{ backgroundColor: w, borderColor: editData.warna === w ? '#1e293b' : 'transparent' }}
                    onClick={() => setEditData(p => ({ ...p, warna: w }))} />
                ))}
              </div>
            </div>
            <div className="col-span-2 flex items-center gap-2">
              <input type="checkbox" id="prioritasPagi" checked={!!editData.prioritasPagi}
                onChange={e => setEditData(p => ({ ...p, prioritasPagi: e.target.checked }))}
                className="accent-violet-600" />
              <Label htmlFor="prioritasPagi" className="cursor-pointer">Prioritaskan di jam pagi (JP 1-3)</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Batal</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? <RefreshCw className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Save className="w-3.5 h-3.5 mr-1" />} Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

// ════════════════════════════════════════════════════════════════
// TEACHER SEARCH DROPDOWN (MODE CARI NAMA)
// ════════════════════════════════════════════════════════════════
const TeacherSearchDropdown: React.FC<{
  guruList: JadwalGuru[];
  selectedId: string;
  onSelect: (guru: JadwalGuru | null) => void;
}> = ({ guruList, selectedId, onSelect }) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const selectedGuru = useCallback(() => guruList.find(g => g.id === selectedId), [guruList, selectedId])();

  const filtered = (function() {
    const active = guruList.filter(g => !g.status || g.status === 'aktif');
    if (!search.trim()) return active;
    const q = search.toLowerCase();
    return active.filter(g =>
      g.nama.toLowerCase().includes(q) ||
      g.email.toLowerCase().includes(q) ||
      (g.kodeGuru && g.kodeGuru.toLowerCase().includes(q))
    );
  })();

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between h-9 text-xs font-normal bg-background border-input hover:bg-accent hover:text-accent-foreground"
        >
          {selectedGuru ? (
            <span className="flex items-center gap-2 truncate font-semibold text-slate-800 dark:text-slate-200">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: selectedGuru.warna || '#3b82f6' }} />
              {selectedGuru.nama}
            </span>
          ) : (
            <span className="text-muted-foreground">🔍 Ketik untuk cari nama wali kelas...</span>
          )}
          <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[320px] sm:w-[380px] p-2 shadow-lg border-border" align="start">
        <div className="space-y-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Cari nama ustadz / ustadzah..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-8 h-8 text-xs bg-slate-50 dark:bg-slate-900"
              autoFocus
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2 top-2 text-xs text-muted-foreground hover:text-foreground"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="max-h-[220px] overflow-y-auto space-y-1 pr-1 text-xs">
            <button
              type="button"
              className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between transition-colors ${!selectedId ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-bold' : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-muted-foreground'}`}
              onClick={() => {
                onSelect(null);
                setOpen(false);
              }}
            >
              <span>– Tidak Ada Wali Kelas –</span>
              {!selectedId && <Check className="w-3.5 h-3.5 text-blue-600" />}
            </button>

            {filtered.length === 0 ? (
              <p className="text-center py-4 text-xs text-muted-foreground italic">
                Tidak ada nama guru yang cocok "{search}"
              </p>
            ) : (
              filtered.map(g => {
                const isSelected = g.id === selectedId;
                return (
                  <button
                    key={g.id}
                    type="button"
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between transition-colors ${isSelected ? 'bg-blue-600 text-white font-bold' : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'}`}
                    onClick={() => {
                      onSelect(g);
                      setOpen(false);
                      setSearch('');
                    }}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: g.warna || '#3b82f6' }} />
                      <div className="truncate">
                        <p className="truncate text-xs font-semibold">{g.nama}</p>
                        {g.email && <p className={`truncate text-[10px] ${isSelected ? 'text-blue-100' : 'text-muted-foreground'}`}>{g.email}</p>}
                      </div>
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
};

// ════════════════════════════════════════════════════════════════
// KELAS TAB
// ════════════════════════════════════════════════════════════════
const KelasTab: React.FC<{ kelas: JadwalKelas[]; guru: JadwalGuru[]; selectedInstitusi: Institusi; tahunAjaran: string; onRefresh: () => void }> = ({
  kelas, guru, selectedInstitusi, tahunAjaran, onRefresh
}) => {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editData, setEditData] = useState<Partial<JadwalKelas>>({});
  const [saving, setSaving] = useState(false);

  const openAdd = () => {
    setEditData({
      id: crypto.randomUUID(),
      kodeKelas: '',
      namaKelas: '',
      tingkat: '',
      rombel: 'A',
      institusi: selectedInstitusi,
      tahunAjaran,
      waliKelasId: '',
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!editData.namaKelas?.trim()) {
      toast({ title: 'Validasi', description: 'Nama kelas wajib diisi', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      await saveJadwalKelas(editData as JadwalKelas);
      toast({ title: 'Berhasil', description: 'Kelas disimpan' });
      setDialogOpen(false);
      onRefresh();
    } catch {
      toast({ title: 'Gagal', description: 'Gagal menyimpan', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="flex justify-end mb-3">
        <Button size="sm" onClick={openAdd}><Plus className="w-3.5 h-3.5 mr-1" /> Tambah Kelas</Button>
      </div>
      <ScrollArea className="h-[360px]">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Kode</TableHead>
              <TableHead>Nama Kelas</TableHead>
              <TableHead>Wali Kelas</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {kelas.length === 0 ? (
              <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-8">Belum ada kelas</TableCell></TableRow>
            ) : kelas.map(k => {
              const wk = guru.find(g => g.id === k.waliKelasId);
              return (
                <TableRow key={k.id}>
                  <TableCell className="font-mono text-xs">{k.kodeKelas}</TableCell>
                  <TableCell className="font-medium text-sm">{k.namaKelas}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{wk?.nama || '–'}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => { setEditData({ ...k }); setDialogOpen(true); }}>
                        <Edit className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-red-500" onClick={async () => {
                        const okHapusKelas = await confirm({
                          title: `Hapus kelas "${k.namaKelas}"?`,
                          confirmLabel: 'Hapus',
                          tone: 'danger',
                        });
                        if (!okHapusKelas) return;
                        await deleteJadwalKelas(k.id);
                        onRefresh();
                      }}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </ScrollArea>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Form Kelas</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Kode Kelas</Label>
              <Input value={editData.kodeKelas || ''} onChange={e => setEditData(p => ({ ...p, kodeKelas: e.target.value.toUpperCase() }))} placeholder="VII-A" />
            </div>
            <div className="space-y-1">
              <Label>Nama Kelas *</Label>
              <Input value={editData.namaKelas || ''} onChange={e => setEditData(p => ({ ...p, namaKelas: e.target.value }))} placeholder="Kelas VII A" />
            </div>
            <div className="space-y-1">
              <Label>Tingkat</Label>
              <Input value={editData.tingkat || ''} onChange={e => setEditData(p => ({ ...p, tingkat: e.target.value }))} placeholder="VII / VIII / 1 / 2" />
            </div>
            <div className="space-y-1">
              <Label>Rombel</Label>
              <Input value={editData.rombel || ''} onChange={e => setEditData(p => ({ ...p, rombel: e.target.value.toUpperCase() }))} placeholder="A" />
            </div>
            <div className="col-span-2 space-y-1">
              <Label className="text-xs font-semibold">Wali Kelas</Label>
              <TeacherSearchDropdown
                guruList={guru}
                selectedId={editData.waliKelasId || ''}
                onSelect={(selectedGuru) => {
                  setEditData(p => ({
                    ...p,
                    waliKelasId: selectedGuru ? selectedGuru.id : '',
                    waliKelasNama: selectedGuru ? selectedGuru.nama : ''
                  }));
                }}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Batal</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? <RefreshCw className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Save className="w-3.5 h-3.5 mr-1" />} Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

// ════════════════════════════════════════════════════════════════
// ALOKASI TAB
// ════════════════════════════════════════════════════════════════
const AlokasiTab: React.FC<{
  alokasi: AlokasiMapel[]; kelas: JadwalKelas[]; mapel: JadwalMapel[];
  guru: JadwalGuru[]; selectedInstitusi: Institusi; tahunAjaran: string;
  semester: Semester; onRefresh: () => void;
}> = ({ alokasi, kelas, mapel, guru, selectedInstitusi, tahunAjaran, semester, onRefresh }) => {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editData, setEditData] = useState<Partial<AlokasiMapel>>({});
  const [saving, setSaving] = useState(false);
  const [filterKelas, setFilterKelas] = useState('');

  const openAdd = () => {
    setEditData({
      id: '',
      kelasId: kelas[0]?.id || '',
      mapelId: mapel[0]?.id || '',
      guruId: guru[0]?.id || '',
      jpPerMinggu: 2,
      tahunAjaran,
      semester,
      institusi: selectedInstitusi,
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!editData.kelasId || !editData.mapelId || !editData.guruId) {
      toast({ title: 'Validasi', description: 'Kelas, mapel, dan guru wajib dipilih', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const id = `${editData.kelasId}_${editData.mapelId}_${editData.guruId}_${tahunAjaran}_${semester}`.replace(/\//g, '-');
      await saveAlokasiMapel({ ...editData, id } as AlokasiMapel);
      toast({ title: 'Berhasil', description: 'Alokasi disimpan' });
      setDialogOpen(false);
      onRefresh();
    } catch {
      toast({ title: 'Gagal', description: 'Gagal menyimpan', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const filteredAlokasi = filterKelas
    ? alokasi.filter(a => a.kelasId === filterKelas)
    : alokasi;

  return (
    <>
      <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
        <Select value={filterKelas || NONE_VALUE} onValueChange={v => setFilterKelas(v === NONE_VALUE ? '' : v)}>
          <SelectTrigger className="max-w-[160px] text-xs">
            <SelectValue placeholder="Filter kelas..." />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE_VALUE}>Semua Kelas</SelectItem>
            {kelas.map(k => <SelectItem key={k.id} value={k.id}>{k.namaKelas}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button size="sm" onClick={openAdd} disabled={kelas.length === 0 || mapel.length === 0 || guru.length === 0}>
          <Plus className="w-3.5 h-3.5 mr-1" /> Tambah Alokasi
        </Button>
      </div>

      {kelas.length === 0 || mapel.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground text-sm">
          Tambah kelas dan mapel terlebih dahulu
        </div>
      ) : (
        <ScrollArea className="h-[360px]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Kelas</TableHead>
                <TableHead>Mata Pelajaran</TableHead>
                <TableHead>Guru</TableHead>
                <TableHead>JP/Pekan</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAlokasi.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">Belum ada alokasi</TableCell></TableRow>
              ) : filteredAlokasi.map(a => {
                const k = kelas.find(k => k.id === a.kelasId);
                const m = mapel.find(m => m.id === a.mapelId);
                const g = guru.find(g => g.id === a.guruId);
                return (
                  <TableRow key={a.id}>
                    <TableCell className="text-xs font-medium">{k?.namaKelas || '–'}</TableCell>
                    <TableCell>
                      {m && <div className="flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-sm" style={{ backgroundColor: m.warna }} />
                        <span className="text-xs">{m.namaMapel}</span>
                      </div>}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{g?.nama || '–'}</TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="text-xs">{a.jpPerMinggu} JP</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-red-500" onClick={async () => {
                        const okHapusAlokasi = await confirm({
                          title: 'Hapus alokasi ini?',
                          confirmLabel: 'Hapus',
                          tone: 'danger',
                        });
                        if (!okHapusAlokasi) return;
                        await deleteAlokasiMapel(a.id);
                        onRefresh();
                      }}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </ScrollArea>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Tambah Alokasi Mapel</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Kelas</Label>
              <Select value={editData.kelasId || ''} onValueChange={v => setEditData(p => ({ ...p, kelasId: v }))}>
                <SelectTrigger><SelectValue placeholder="Pilih kelas" /></SelectTrigger>
                <SelectContent>
                  {kelas.map(k => <SelectItem key={k.id} value={k.id}>{k.namaKelas}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Mata Pelajaran</Label>
              <Select value={editData.mapelId || ''} onValueChange={v => setEditData(p => ({ ...p, mapelId: v }))}>
                <SelectTrigger><SelectValue placeholder="Pilih mapel" /></SelectTrigger>
                <SelectContent>
                  {mapel.map(m => <SelectItem key={m.id} value={m.id}>{m.namaMapel}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Guru Pengampu</Label>
              <Select value={editData.guruId || ''} onValueChange={v => setEditData(p => ({ ...p, guruId: v }))}>
                <SelectTrigger><SelectValue placeholder="Pilih guru" /></SelectTrigger>
                <SelectContent>
                  {guru.filter(g => g.status === 'aktif').map(g => <SelectItem key={g.id} value={g.id}>{g.nama}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>JP per Pekan</Label>
              <Input type="number" min={1} max={20} value={editData.jpPerMinggu || 2}
                onChange={e => setEditData(p => ({ ...p, jpPerMinggu: +e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Batal</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? <RefreshCw className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Save className="w-3.5 h-3.5 mr-1" />} Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default MasterDataPanel;
