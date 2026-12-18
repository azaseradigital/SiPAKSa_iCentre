import React, { useState, useEffect, useMemo, useCallback } from 'react';

// Sentinel value for "no filter" / "none" SelectItem (Radix doesn't allow value="")
const NONE_VALUE = '__none__';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import {
  CalendarDays, Sparkles, Save, FileSpreadsheet, RefreshCw,
  CheckCircle2, AlertCircle, Settings, Settings2, BarChart3, BookOpen,
  Users, Lock, Unlock, Printer, School, ChevronDown, Eye,
  Database, Filter, Plus
} from 'lucide-react';
import {
  getJadwalGuruList, getJadwalMapelList, getJadwalKelasList,
  getAlokasiMapelList, getPengaturanJadwal, savePengaturanJadwal,
  getDraftJadwal, saveDraftJadwal, publishJadwal,
  getDefaultPengaturanSMPITA, importGuruFromStaff
} from '@/services/jadwalService';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import type {
  JadwalGuru, JadwalMapel, JadwalKelas, AlokasiMapel,
  PengaturanJadwal, SlotJadwal, DraftJadwal, ScheduleStats,
  ScheduleConflict, Institusi, Semester, HariAktif,
} from '@/lib/scheduler/types';
import { INSTITUSI_LIST, HARI_LIST, KATEGORI_COLORS } from '@/lib/scheduler/types';
import { validateSchedule } from '@/lib/scheduler/validator';
import ScheduleGrid from '@/components/schedule/ScheduleGrid';
import MasterDataPanel from '@/components/schedule/MasterDataPanel';
import GenerateWizard from '@/components/schedule/GenerateWizard';
import StatsDashboard from '@/components/schedule/StatsDashboard';
import PrintExportModal from '@/components/schedule/PrintExportModal';
import { ExcelImportModal } from '@/components/schedule/ExcelImportModal';
import { ScheduleSettingsModal } from '@/components/schedule/ScheduleSettingsModal';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';

// ── Constants ──────────────────────────────────────────────────────────
const TAHUN_AJARAN_OPTIONS = ['2025/2026', '2026/2027', '2027/2028'];
const DEFAULT_STATS: ScheduleStats = {
  totalSlots: 0, filledSlots: 0, emptySlots: 0,
  conflictCount: 0, teacherLoad: {}, completionRate: 0
};

// ══════════════════════════════════════════════════════════════════════════
// MAIN PAGE
// ══════════════════════════════════════════════════════════════════════════
const JadwalPelajaranPage: React.FC = () => {
  const { toast } = useToast();
  const confirm = useConfirm();
  const { authorizedStaffList } = useAuthorizedStaff();

  // ── Filter state ────────────────────────────────────────────────────
  const [selectedInstitusi, setSelectedInstitusi] = useState<Institusi>('SMPITA');
  const [tahunAjaran, setTahunAjaran] = useState('2025/2026');
  const [semester, setSemester] = useState<Semester>('Ganjil');
  const [filterHari, setFilterHari] = useState<HariAktif | 'semua'>('semua');
  const [filterKelas, setFilterKelas] = useState<string>(NONE_VALUE);

  // ── Master data ─────────────────────────────────────────────────────
  const [guru, setGuru] = useState<JadwalGuru[]>([]);
  const [mapel, setMapel] = useState<JadwalMapel[]>([]);
  const [kelas, setKelas] = useState<JadwalKelas[]>([]);
  const [alokasi, setAlokasi] = useState<AlokasiMapel[]>([]);
  const [pengaturan, setPengaturan] = useState<PengaturanJadwal | null>(null);

  // ── Schedule state ─────────────────────────────────────────────────
  const [slots, setSlots] = useState<SlotJadwal[]>([]);
  const [conflicts, setConflicts] = useState<ScheduleConflict[]>([]);
  const [stats, setStats] = useState<ScheduleStats>(DEFAULT_STATS);
  const [draftStatus, setDraftStatus] = useState<'draft' | 'published' | null>(null);

  // ── UI state ────────────────────────────────────────────────────────
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showGenerateWizard, setShowGenerateWizard] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [activeTab, setActiveTab] = useState('jadwal');
  const [viewMode, setViewMode] = useState<'grid-hari' | 'list-guru' | 'list-kelas'>('grid-hari');

  // ── Load all data ───────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      let currentGuru = await getJadwalGuruList(selectedInstitusi);

      // Auto-sync with Database Pegawai (SDM / Authorized Staff)
      if (authorizedStaffList && authorizedStaffList.length > 0) {
        currentGuru = await importGuruFromStaff(authorizedStaffList, selectedInstitusi);
      }

      const [mapelList, kelasList, alokasiList, pengaturanData, draftData] = await Promise.all([
        getJadwalMapelList(selectedInstitusi),
        getJadwalKelasList(selectedInstitusi),
        getAlokasiMapelList(selectedInstitusi, tahunAjaran, semester),
        getPengaturanJadwal(selectedInstitusi, tahunAjaran, semester),
        getDraftJadwal(selectedInstitusi, tahunAjaran, semester),
      ]);

      setGuru(currentGuru);
      setMapel(mapelList);
      setKelas(kelasList);
      setAlokasi(alokasiList);

      // Use default pengaturan if none found
      const peng = pengaturanData || getDefaultPengaturanSMPITA(tahunAjaran, semester);
      setPengaturan(peng);

      if (draftData) {
        setSlots(draftData.slots || []);
        setDraftStatus(draftData.status);
        if (draftData.stats) setStats(draftData.stats);
      } else {
        setSlots([]);
        setDraftStatus(null);
        setStats(DEFAULT_STATS);
      }

    } catch (err) {
      toast({ title: 'Gagal memuat data', description: String(err), variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [selectedInstitusi, tahunAjaran, semester, toast, authorizedStaffList]);

  useEffect(() => { loadData(); }, [loadData]);

  // ── Validate whenever slots change ──────────────────────────────────
  useEffect(() => {
    if (!pengaturan || slots.length === 0) {
      setConflicts([]);
      return;
    }
    const validation = validateSchedule({ slots, guru, mapel, kelas, alokasi, pengaturan });
    setConflicts([...validation.errors, ...validation.warnings]);
  }, [slots, guru, mapel, kelas, alokasi, pengaturan]);

  // ── Handle generate result ──────────────────────────────────────────
  const handleGenerateSuccess = useCallback((output: { slots: SlotJadwal[]; stats: ScheduleStats; conflicts: ScheduleConflict[] }) => {
    setSlots(output.slots);
    setStats(output.stats);
    setConflicts(output.conflicts);
    setDraftStatus('draft');
    toast({
      title: '✅ Jadwal berhasil digenerate',
      description: `${output.stats.filledSlots} slot terisi, ${output.stats.conflictCount} konflik`,
    });
  }, [toast]);

  // ── Save draft ──────────────────────────────────────────────────────
  const handleSaveDraft = async () => {
    if (!pengaturan) return;
    setSaving(true);
    try {
      const id = `${selectedInstitusi}_${tahunAjaran}_${semester}`.replace(/\//g, '-');
      const draft: DraftJadwal = {
        id,
        institusi: selectedInstitusi,
        tahunAjaran,
        semester,
        status: 'draft',
        slots,
        generatedAt: new Date().toISOString(),
        stats,
      };
      await saveDraftJadwal(draft);
      setDraftStatus('draft');
      toast({ title: '💾 Draft tersimpan', description: 'Jadwal disimpan sebagai draft' });
    } catch {
      toast({ title: 'Gagal menyimpan', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  // ── Publish ─────────────────────────────────────────────────────────
  const handlePublish = async () => {
    const ok = await confirm({
      title: 'Publikasikan jadwal?',
      description: 'Jadwal akan dipublikasikan ke semua guru dan kelas.',
      confirmLabel: 'Publikasikan',
    });
    if (!ok) return;
    setSaving(true);
    try {
      await publishJadwal(selectedInstitusi, tahunAjaran, semester);
      setDraftStatus('published');
      toast({ title: '🚀 Jadwal Dipublikasikan!', description: 'Jadwal sudah bisa dilihat semua guru & kelas' });
    } catch {
      toast({ title: 'Gagal mempublikasikan', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  // ── Lock/unlock slot ────────────────────────────────────────────────
  const handleLockToggle = useCallback((slotId: string, locked: boolean) => {
    setSlots(prev => prev.map(s => s.id === slotId ? { ...s, isLocked: locked } : s));
    toast({
      title: locked ? '🔒 Slot dikunci' : '🔓 Slot dibuka',
      description: locked ? 'Slot tidak akan diubah saat re-generate' : 'Slot akan dipertimbangkan saat generate',
    });
  }, [toast]);

  // ── Delete slot ─────────────────────────────────────────────────────
  const handleDeleteSlot = useCallback((slotId: string) => {
    const slot = slots.find(s => s.id === slotId);
    if (slot?.isLocked) {
      toast({ title: 'Slot terkunci', description: 'Unlock slot terlebih dahulu', variant: 'destructive' });
      return;
    }
    setSlots(prev => prev.filter(s => s.id !== slotId));
  }, [slots, toast]);

  // ── Summary badges ──────────────────────────────────────────────────
  const errorCount = useMemo(() => conflicts.filter(c => c.severity === 'error').length, [conflicts]);
  const warnCount = useMemo(() => conflicts.filter(c => c.severity === 'warning').length, [conflicts]);

  // ── Scheduler input ─────────────────────────────────────────────────
  const schedulerInput = useMemo(() => ({
    institusi: selectedInstitusi,
    tahunAjaran,
    semester,
    kelas,
    guru: guru.filter(g => g.status === 'aktif'),
    mapel,
    alokasi,
    pengaturan: pengaturan || getDefaultPengaturanSMPITA(tahunAjaran, semester),
    lockedSlots: slots.filter(s => s.isLocked),
  }), [selectedInstitusi, tahunAjaran, semester, kelas, guru, mapel, alokasi, pengaturan, slots]);

  return (
    <div className="bg-gradient-to-br from-slate-50 via-blue-50/30 to-violet-50/20 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="max-w-[1600px] mx-auto p-4 space-y-4">

        {/* ── PAGE HEADER ─────────────────────────────────────────── */}
        <div className="bg-white dark:bg-card rounded-2xl border border-border/50 shadow-sm p-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Title */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center shadow-lg shadow-info/20">
                <CalendarDays className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-foreground dark:text-white">Jadwal Pelajaran</h1>
                <p className="text-xs text-muted-foreground">Auto Scheduler — iCentre At-Tauhid</p>
              </div>
              {draftStatus && (
                <Badge variant={draftStatus === 'published' ? 'default' : 'secondary'} className="text-xs">
                  {draftStatus === 'published' ? '✅ Published' : '📝 Draft'}
                </Badge>
              )}
            </div>

            {/* Filter bar */}
            <div className="flex flex-wrap items-center gap-2">
              <Select value={selectedInstitusi} onValueChange={v => setSelectedInstitusi(v as Institusi)}>
                <SelectTrigger className="w-28 text-xs h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {INSTITUSI_LIST.map(i => <SelectItem key={i} value={i}>{i}</SelectItem>)}
                </SelectContent>
              </Select>

              <Select value={tahunAjaran} onValueChange={setTahunAjaran}>
                <SelectTrigger className="w-28 text-xs h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TAHUN_AJARAN_OPTIONS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>

              <Select value={semester} onValueChange={v => setSemester(v as Semester)}>
                <SelectTrigger className="w-24 text-xs h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Ganjil">Ganjil</SelectItem>
                  <SelectItem value="Genap">Genap</SelectItem>
                </SelectContent>
              </Select>

              <Button size="sm" variant="outline" className="h-8 text-xs" onClick={loadData} disabled={loading}>
                <RefreshCw className={`w-3.5 h-3.5 mr-1 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            </div>

            {/* Action buttons */}
            <div className="flex items-center gap-2 flex-wrap">
              {/* Conflict badges */}
              {errorCount > 0 && (
                <Badge variant="destructive" className="text-xs gap-1">
                  <AlertCircle className="w-3 h-3" />
                  {errorCount} Error
                </Badge>
              )}
              {warnCount > 0 && (
                <Badge className="text-xs gap-1 bg-warning">
                  <AlertCircle className="w-3 h-3" />
                  {warnCount} Warn
                </Badge>
              )}

              <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => setShowSettingsModal(true)}>
                <Settings className="w-3.5 h-3.5 mr-1 text-muted-foreground dark:text-muted-foreground" />
                Jam & Hari
              </Button>

              <Button size="sm" variant="outline" className="h-8 text-xs border-primary text-primary dark:text-primary hover:bg-primary/10" onClick={() => setShowImportModal(true)}>
                <FileSpreadsheet className="w-3.5 h-3.5 mr-1 text-primary" />
                Import Excel
              </Button>

              <Button
                size="sm"
                className="h-8 bg-info hover:bg-info/90 text-xs"
                onClick={() => setShowGenerateWizard(true)}
              >
                <Sparkles className="w-3.5 h-3.5 mr-1" />
                Generate
              </Button>

              <Button size="sm" variant="outline" className="h-8 text-xs" onClick={handleSaveDraft} disabled={saving || slots.length === 0}>
                {saving ? <RefreshCw className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Save className="w-3.5 h-3.5 mr-1" />}
                Simpan
              </Button>

              <Button
                size="sm"
                className="h-8 bg-primary hover:bg-primary/90 text-xs"
                onClick={handlePublish}
                disabled={saving || slots.length === 0 || errorCount > 0}
              >
                <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                Publikasikan
              </Button>

              <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => setShowPrintModal(true)} disabled={slots.length === 0}>
                <Printer className="w-3.5 h-3.5 mr-1" />
                Export
              </Button>
            </div>
          </div>
        </div>

        {/* ── MAIN CONTENT TABS ────────────────────────────────────── */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="w-full">
            <TabsTrigger value="jadwal" className="text-xs rounded-lg gap-1.5">
              <CalendarDays className="w-3.5 h-3.5" />
              Grid Jadwal
              {slots.length > 0 && (
                <Badge variant="secondary" className="text-[10px] ml-1 px-1.5">{slots.length}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="guru-view" className="text-xs rounded-lg gap-1.5">
              <Users className="w-3.5 h-3.5" />
              Per Guru
            </TabsTrigger>
            <TabsTrigger value="kelas-view" className="text-xs rounded-lg gap-1.5">
              <School className="w-3.5 h-3.5" />
              Per Kelas
            </TabsTrigger>
            <TabsTrigger value="master-data" className="text-xs rounded-lg gap-1.5">
              <Database className="w-3.5 h-3.5" />
              Master Data
            </TabsTrigger>
            <TabsTrigger value="statistik" className="text-xs rounded-lg gap-1.5">
              <BarChart3 className="w-3.5 h-3.5" />
              Statistik
              {errorCount > 0 && <div className="w-1.5 h-1.5 bg-destructive rounded-full" />}
            </TabsTrigger>
          </TabsList>

          {/* ══════════════ GRID JADWAL TAB ══════════════════════════ */}
          <TabsContent value="jadwal" className="mt-3">
            <div className="bg-white dark:bg-card rounded-2xl border border-border/50 shadow-sm p-4">
              {/* Sub-filter */}
              <div className="flex items-center gap-2 mb-4 flex-wrap">
                <Filter className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <Select value={filterHari} onValueChange={v => setFilterHari(v as any)}>
                  <SelectTrigger className="w-28 text-xs h-8">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="semua">Semua Hari</SelectItem>
                    {HARI_LIST.filter(h => pengaturan?.hariAktif.includes(h)).map(h => (
                      <SelectItem key={h} value={h}>{h}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={filterKelas} onValueChange={setFilterKelas}>
                  <SelectTrigger className="w-32 text-xs h-8">
                    <SelectValue placeholder="Semua Kelas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE_VALUE}>Semua Kelas</SelectItem>
                    {kelas.map(k => <SelectItem key={k.id} value={k.id}>{k.namaKelas}</SelectItem>)}
                  </SelectContent>
                </Select>
                <div className="ml-auto text-xs text-muted-foreground">
                  {loading ? '⏳ Memuat...' : `${slots.length} slot • ${kelas.length} kelas • ${guru.filter(g => g.status === 'aktif').length} guru`}
                </div>
              </div>

              {loading ? (
                <div className="flex items-center justify-center py-20">
                  <div className="text-center space-y-2">
                    <RefreshCw className="w-8 h-8 animate-spin text-info mx-auto" />
                    <p className="text-sm text-muted-foreground">Memuat data jadwal...</p>
                  </div>
                </div>
              ) : !pengaturan ? (
                <EmptyState
                  icon={<Settings2 className="w-12 h-12" />}
                  title="Pengaturan belum ada"
                  desc="Pengaturan slot waktu akan dibuat otomatis"
                />
              ) : (
                <ScheduleGrid
                  slots={slots}
                  guru={guru}
                  mapel={mapel}
                  kelas={kelas}
                  pengaturan={pengaturan}
                  conflicts={conflicts}
                  filterHari={filterHari}
                  filterKelas={filterKelas !== NONE_VALUE ? filterKelas : undefined}
                  canEdit={true}
                  onLockToggle={handleLockToggle}
                  onDelete={handleDeleteSlot}
                />
              )}
            </div>
          </TabsContent>

          {/* ══════════════ PER GURU TAB ═════════════════════════════ */}
          <TabsContent value="guru-view" className="mt-3">
            <div className="bg-white dark:bg-card rounded-2xl border border-border/50 shadow-sm p-4">
              <GuruView
                guru={guru}
                mapel={mapel}
                kelas={kelas}
                slots={slots}
                pengaturan={pengaturan}
                onOpenMaster={() => setActiveTab('master')}
                onOpenWizard={() => setShowGenerateWizard(true)}
              />
            </div>
          </TabsContent>

          {/* ══════════════ PER KELAS TAB ════════════════════════════ */}
          <TabsContent value="kelas-view" className="mt-3">
            <div className="bg-white dark:bg-card rounded-2xl border border-border/50 shadow-sm p-4">
              <KelasView
                guru={guru}
                mapel={mapel}
                kelas={kelas}
                slots={slots}
                pengaturan={pengaturan}
                onOpenMaster={() => setActiveTab('master')}
                onOpenWizard={() => setShowGenerateWizard(true)}
              />
            </div>
          </TabsContent>

          {/* ══════════════ MASTER DATA TAB ══════════════════════════ */}
          <TabsContent value="master-data" className="mt-3">
            <div className="bg-white dark:bg-card rounded-2xl border border-border/50 shadow-sm p-4">
              <MasterDataPanel
                guru={guru}
                mapel={mapel}
                kelas={kelas}
                alokasi={alokasi}
                pengaturan={pengaturan}
                selectedInstitusi={selectedInstitusi}
                tahunAjaran={tahunAjaran}
                semester={semester}
                onRefresh={loadData}
              />
            </div>
          </TabsContent>

          {/* ══════════════ STATISTIK TAB ════════════════════════════ */}
          <TabsContent value="statistik" className="mt-3">
            <div className="bg-white dark:bg-card rounded-2xl border border-border/50 shadow-sm p-4">
              <StatsDashboard
                slots={slots}
                guru={guru}
                mapel={mapel}
                kelas={kelas}
                alokasi={alokasi}
                conflicts={conflicts}
                stats={stats}
              />
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* ── MODALS ────────────────────────────────────────────────── */}
      {showGenerateWizard && pengaturan && (
        <GenerateWizard
          open={showGenerateWizard}
          onClose={() => setShowGenerateWizard(false)}
          onSuccess={handleGenerateSuccess}
          schedulerInput={schedulerInput}
        />
      )}

      {showPrintModal && pengaturan && (
        <PrintExportModal
          open={showPrintModal}
          onClose={() => setShowPrintModal(false)}
          slots={slots}
          guru={guru}
          mapel={mapel}
          kelas={kelas}
          pengaturan={pengaturan}
          institusi={selectedInstitusi}
          tahunAjaran={tahunAjaran}
          semester={semester}
        />
      )}

      {showImportModal && (
        <ExcelImportModal
          open={showImportModal}
          onClose={() => setShowImportModal(false)}
          selectedInstitusi={selectedInstitusi}
          tahunAjaran={tahunAjaran}
          semester={semester}
          onSuccess={loadData}
        />
      )}

      {showSettingsModal && pengaturan && (
        <ScheduleSettingsModal
          open={showSettingsModal}
          onClose={() => setShowSettingsModal(false)}
          pengaturan={pengaturan}
          onSuccess={(updated) => {
            setPengaturan(updated);
            loadData();
          }}
        />
      )}
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════
// GURU VIEW COMPONENT
// ══════════════════════════════════════════════════════════════════════════
const GuruView: React.FC<{
  guru: JadwalGuru[]; mapel: JadwalMapel[]; kelas: JadwalKelas[];
  slots: SlotJadwal[]; pengaturan: PengaturanJadwal | null;
  onOpenMaster?: () => void;
  onOpenWizard?: () => void;
}> = ({ guru, mapel, kelas, slots, pengaturan, onOpenMaster, onOpenWizard }) => {
  const [selectedGuru, setSelectedGuru] = useState(guru[0]?.id || '');
  const guruData = guru.find(g => g.id === selectedGuru);

  const guruSlots = useMemo(() =>
    slots.filter(s => s.guruId === selectedGuru).sort((a, b) => {
      const hariOrder = HARI_LIST.indexOf(a.hari as any) - HARI_LIST.indexOf(b.hari as any);
      return hariOrder !== 0 ? hariOrder : a.jpKe - b.jpKe;
    }),
    [slots, selectedGuru]
  );

  const totalJP = guruSlots.length;
  const maxJP = guruData?.maksimalJamMinggu || 40;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <Select value={selectedGuru} onValueChange={setSelectedGuru}>
          <SelectTrigger className="w-60">
            <SelectValue placeholder="Pilih guru..." />
          </SelectTrigger>
          <SelectContent>
            {guru.filter(g => !g.status || g.status === 'aktif').map(g => (
              <SelectItem key={g.id} value={g.id}>{g.nama}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {guruData && (
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full" style={{ backgroundColor: guruData.warna }} />
              <span className="text-sm font-medium">{guruData.nama}</span>
            </div>
            <Badge variant={totalJP > maxJP ? 'destructive' : 'secondary'} className="text-xs">
              {totalJP}/{maxJP} JP
            </Badge>
          </div>
        )}
      </div>

      {/* JP progress */}
      {guruData && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Beban Mengajar</span>
            <span className={totalJP > maxJP ? 'text-destructive dark:text-red-300 font-bold' : ''}>{Math.round((totalJP / maxJP) * 100)}%</span>
          </div>
          <div className="w-full bg-muted rounded-full h-2">
            <div
              className={`h-2 rounded-full transition-all ${totalJP > maxJP ? 'bg-destructive' : totalJP > maxJP * 0.8 ? 'bg-warning' : 'bg-info'}`}
              style={{ width: `${Math.min((totalJP / maxJP) * 100, 100)}%` }}
            />
          </div>
        </div>
      )}

      <ScrollArea className="h-[400px]">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Hari</TableHead>
              <TableHead>JP</TableHead>
              <TableHead>Waktu</TableHead>
              <TableHead>Mata Pelajaran</TableHead>
              <TableHead>Kelas</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {guruSlots.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground py-10">
                  <div className="space-y-3 max-w-md mx-auto">
                    <p className="text-sm font-medium text-foreground dark:text-foreground">
                      {selectedGuru ? `Belum ada jadwal mengajar untuk ${guruData?.nama || ''}` : 'Pilih guru terlebih dahulu'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Jadwal guru ini belum terisi karena Alokasi JP mapel belum ditentukan atau jadwal otomatis belum disusukan.
                    </p>
                    {selectedGuru && (
                      <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
                        {onOpenMaster && (
                          <Button size="sm" variant="outline" className="text-xs border-info/30 text-info hover:bg-info/10" onClick={onOpenMaster}>
                            <Plus className="w-3.5 h-3.5 mr-1 text-info" /> Atur Alokasi JP Mapel
                          </Button>
                        )}
                        {onOpenWizard && (
                          <Button size="sm" className="text-xs bg-primary hover:bg-primary/90 text-primary-foreground font-semibold" onClick={onOpenWizard}>
                            <Sparkles className="w-3.5 h-3.5 mr-1" /> Susun Jadwal Otomatis
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ) : guruSlots.map(s => {
              const m = mapel.find(m => m.id === s.mapelId);
              const k = kelas.find(k => k.id === s.kelasId);
              const sw = pengaturan?.slotWaktu.find(w => w.jpKe === s.jpKe);
              return (
                <TableRow key={s.id}>
                  <TableCell className="font-medium text-sm">{s.hari}</TableCell>
                  <TableCell className="text-xs">JP {s.jpKe}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{sw ? `${sw.mulai}–${sw.selesai}` : '–'}</TableCell>
                  <TableCell>
                    {m && (
                      <div className="flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-sm" style={{ backgroundColor: m.warna }} />
                        <span className="text-xs">{m.namaMapel}</span>
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-xs font-medium">{k?.namaKelas || '–'}</TableCell>
                  <TableCell>
                    {s.isLocked
                      ? <Badge variant="outline" className="text-[10px] gap-1"><Lock className="w-2.5 h-2.5" />Locked</Badge>
                      : <Badge variant="secondary" className="text-[10px]">Aktif</Badge>
                    }
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </ScrollArea>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════
// KELAS VIEW COMPONENT
// ══════════════════════════════════════════════════════════════════════════
const KelasView: React.FC<{
  guru: JadwalGuru[]; mapel: JadwalMapel[]; kelas: JadwalKelas[];
  slots: SlotJadwal[]; pengaturan: PengaturanJadwal | null;
  onOpenMaster?: () => void;
  onOpenWizard?: () => void;
}> = ({ guru, mapel, kelas, slots, pengaturan, onOpenMaster, onOpenWizard }) => {
  const [selectedKelas, setSelectedKelas] = useState(kelas[0]?.id || '');
  const kelasData = kelas.find(k => k.id === selectedKelas);

  const kelasSlots = useMemo(() =>
    slots.filter(s => s.kelasId === selectedKelas).sort((a, b) => {
      const hariOrder = HARI_LIST.indexOf(a.hari as any) - HARI_LIST.indexOf(b.hari as any);
      return hariOrder !== 0 ? hariOrder : a.jpKe - b.jpKe;
    }),
    [slots, selectedKelas]
  );

  const waliKelas = guru.find(g => g.id === kelasData?.waliKelasId);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <Select value={selectedKelas} onValueChange={setSelectedKelas}>
          <SelectTrigger className="w-52">
            <SelectValue placeholder="Pilih kelas..." />
          </SelectTrigger>
          <SelectContent>
            {kelas.map(k => <SelectItem key={k.id} value={k.id}>{k.namaKelas}</SelectItem>)}
          </SelectContent>
        </Select>

        {waliKelas && (
          <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Users className="w-3.5 h-3.5" />
            Wali: <span className="font-medium text-foreground">{waliKelas.nama}</span>
          </div>
        )}

        <Badge variant="secondary" className="text-xs ml-auto">
          {kelasSlots.length} JP/pekan
        </Badge>
      </div>

      <ScrollArea className="h-[400px]">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Hari</TableHead>
              <TableHead>JP</TableHead>
              <TableHead>Waktu</TableHead>
              <TableHead>Mata Pelajaran</TableHead>
              <TableHead>Guru</TableHead>
              <TableHead>Kategori</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {kelasSlots.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground py-10">
                  <div className="space-y-3 max-w-md mx-auto">
                    <p className="text-sm font-medium text-foreground dark:text-foreground">
                      {selectedKelas ? `Belum ada jadwal pelajaran untuk ${kelasData?.namaKelas || ''}` : 'Pilih kelas terlebih dahulu'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Jadwal kelas ini belum terisi karena Alokasi JP Mapel kelas ini belum ditentukan atau penyusunan jadwal otomatis belum dijalankan.
                    </p>
                    {selectedKelas && (
                      <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
                        {onOpenMaster && (
                          <Button size="sm" variant="outline" className="text-xs border-info/30 text-info hover:bg-info/10" onClick={onOpenMaster}>
                            <Plus className="w-3.5 h-3.5 mr-1 text-info" /> Atur Alokasi JP Kelas Ini
                          </Button>
                        )}
                        {onOpenWizard && (
                          <Button size="sm" className="text-xs bg-primary hover:bg-primary/90 text-primary-foreground font-semibold" onClick={onOpenWizard}>
                            <Sparkles className="w-3.5 h-3.5 mr-1" /> Susun Jadwal Otomatis
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ) : kelasSlots.map(s => {
              const m = mapel.find(m => m.id === s.mapelId);
              const g = guru.find(g => g.id === s.guruId);
              const sw = pengaturan?.slotWaktu.find(w => w.jpKe === s.jpKe);
              return (
                <TableRow key={s.id}>
                  <TableCell className="font-medium text-sm">{s.hari}</TableCell>
                  <TableCell className="text-xs">JP {s.jpKe}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{sw ? `${sw.mulai}–${sw.selesai}` : '–'}</TableCell>
                  <TableCell>
                    {m && (
                      <div className="flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-sm" style={{ backgroundColor: m.warna }} />
                        <span className="text-xs font-medium">{m.namaMapel}</span>
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-xs">{g?.nama || '–'}</TableCell>
                  <TableCell>
                    {m && (
                      <Badge
                        variant="outline"
                        className="text-[10px]"
                        style={{ borderColor: KATEGORI_COLORS[m.kategori], color: KATEGORI_COLORS[m.kategori] }}
                      >
                        {m.kategori}
                      </Badge>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </ScrollArea>
    </div>
  );
};

// ── Empty State helper ─────────────────────────────────────────────────
const EmptyState = ({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) => (
  <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
    <div className="text-muted-foreground/30 mb-4">{icon}</div>
    <p className="text-lg font-medium">{title}</p>
    <p className="text-sm">{desc}</p>
  </div>
);

export default JadwalPelajaranPage;
