import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { CalendarIcon, PlusCircle, AlertTriangle, Search, Sparkles } from 'lucide-react';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { StudentSearchCombobox, StudentOption } from './StudentSearchCombobox';
import { VioTypeParsed, defaultPedomanData, PedomanService } from '@/services/pedomanService';
import { FaceScannerCard } from './FaceScannerCard';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';

interface PelanggaranFormProps {
  handleSubmit: (e: React.FormEvent) => void;
  tanggal: Date | undefined;
  setTanggal: (date: Date | undefined) => void;
  namaSantri: string;
  handleStudentSelect: (name: string) => void;
  kelas: string;
  tingkat: string;
  jenisPelanggaran: string;
  setJenisPelanggaran: (value: string) => void;
  keterangan: string;
  setKeterangan: (value: string) => void;
  pointsAdded: number;
  setPointsAdded: (points: number) => void;
  loading: boolean;
  allStudents: StudentOption[];
  pelanggaranOptions: string[];
  onOpenAddCustomDialog: () => void;
  userRole: string | null;
  studentTotalPoints?: number;
  violationsList?: VioTypeParsed[];
}

export const PelanggaranForm: React.FC<PelanggaranFormProps> = ({
  handleSubmit,
  tanggal,
  setTanggal,
  namaSantri,
  handleStudentSelect,
  kelas,
  tingkat,
  jenisPelanggaran,
  setJenisPelanggaran,
  keterangan,
  setKeterangan,
  pointsAdded,
  setPointsAdded,
  loading,
  allStudents,
  pelanggaranOptions,
  onOpenAddCustomDialog,
  userRole,
  studentTotalPoints = 0,
  violationsList = [],
}) => {
  const { toast } = useToast();
  const [activeCategory, setActiveCategory] = useState("A. Kehadiran");
  const [searchQuery, setSearchQuery] = useState("");
  const [isFaceScannerOpen, setIsFaceScannerOpen] = useState(false);

  const getStatusInfo = (points: number) => {
    if (points === 0) return { label: 'STATUS AMAN', color: 'bg-[#067A57] text-white' };
    if (points < 10) return { label: 'STATUS AMAN', color: 'bg-[#067A57] text-white' };
    if (points < 25) return { label: 'PERINGATAN', color: 'bg-amber-500 text-white' };
    return { label: 'SANKSI BERAT', color: 'bg-rose-600 text-white' };
  };

  const status = getStatusInfo(studentTotalPoints);

  const categories = [
    "A. Kehadiran",
    "B. Etika & Kepribadian",
    "C. Administrasi & Barang Terlarang",
    "Sholat",
    "D. Pengerusakan & Kriminal",
    "REWARD"
  ];

  // Parse default rules if violationsList is empty to prevent showing nothing
  const defaultParsedVios = React.useMemo(() => {
    return defaultPedomanData.bab[4] ? PedomanService.parseViolations(defaultPedomanData.bab[4]) : [];
  }, []);

  const allVios = violationsList.length > 0 ? violationsList : defaultParsedVios;

  const filteredViolations = React.useMemo(() => {
    if (searchQuery.trim() !== "") {
      return allVios.filter(v => 
        v.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
        v.kat.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    return allVios.filter(v => v.kat === activeCategory);
  }, [allVios, activeCategory, searchQuery]);

  const handleFaceDetectedForViolation = (student: { id: string; nama: string; kelas?: string; tingkat?: string }) => {
    handleStudentSelect(student.nama);
    setIsFaceScannerOpen(false);
    toast({
      title: 'Santri Teridentifikasi! ✨',
      description: `${student.nama} (${student.kelas || 'Santri'}) berhasil dipilih.`,
    });
  };

  const isRewardMode = activeCategory === "REWARD" || pointsAdded < 0;

  return (
    <Card className="border border-black/[0.04] dark:border-white/[0.04] rounded-[32px] p-2 shadow-sm bg-white dark:bg-[#0f111a]">
      <CardHeader className="px-6 pt-6 pb-2">
        <CardTitle className="text-xl font-black text-slate-800 dark:text-white tracking-tight flex items-center justify-between">
          <span>{isRewardMode ? "Data Reward & Apresiasi Santri ✨" : "Data Pelanggaran Santri"}</span>
          {isRewardMode && (
            <Badge className="bg-emerald-500 text-white text-[10px] uppercase font-bold tracking-wider">
              Mode Apresiasi
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      
      <form onSubmit={(e) => {
        if (activeCategory === 'REWARD' && pointsAdded > 0) {
          setPointsAdded(-Math.abs(pointsAdded));
        }
        handleSubmit(e);
      }}>
        <CardContent className="space-y-5 px-6 pb-6">
          {/* Tanggal Pelanggaran */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none">
              Tanggal Pelanggaran
            </label>
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className="w-full text-left font-bold text-slate-700 dark:text-slate-200 bg-[#E2E8F0]/40 dark:bg-slate-900/60 hover:bg-[#E2E8F0]/60 transition-all rounded-2xl p-4 flex items-center gap-3 text-sm border-0"
                >
                  <CalendarIcon className="h-4.5 w-4.5 text-slate-400" />
                  {tanggal ? format(tanggal, "MMMM do, yyyy", { locale: id }) : <span>Pilih tanggal</span>}
                </button>
              </PopoverTrigger>
              <PopoverContent
                className="w-auto p-0"
                align="start"
                side="bottom"
                sideOffset={8}
                avoidCollisions={true}
                collisionPadding={{ top: 16, bottom: 16, left: 16, right: 16 }}
              >
                <Calendar mode="single" selected={tanggal} onSelect={setTanggal} initialFocus />
              </PopoverContent>
            </Popover>
          </div>
          
          {/* Nama Santri */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none">
                Nama Santri
              </label>
              <button
                type="button"
                onClick={() => setIsFaceScannerOpen(true)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 bg-emerald-500/10 dark:bg-emerald-500/20 px-2.5 py-1 rounded-lg border border-emerald-500/20 transition-all hover:bg-emerald-500/20"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Scan Wajah Pelanggar
              </button>
            </div>
            <StudentSearchCombobox
              students={allStudents}
              value={namaSantri}
              onChange={handleStudentSelect}
              placeholder="Cari dan pilih nama santri"
            />
          </div>

          {/* Modal Pemindai Wajah Pelanggaran */}
          <Dialog open={isFaceScannerOpen} onOpenChange={setIsFaceScannerOpen}>
            <DialogContent className="max-w-md w-[95vw] p-0 overflow-hidden bg-slate-900 border-slate-700 text-white rounded-2xl">
              <FaceScannerCard
                onFaceMatch={handleFaceDetectedForViolation}
                onClose={() => setIsFaceScannerOpen(false)}
                title="Scan Wajah Santri Pelanggar"
                description="Arahkan kamera ke santri yang melanggar untuk mengisi form otomatis."
              />
            </DialogContent>
          </Dialog>

          {/* Akumulasi Poin display if a student is selected */}
          {namaSantri && (
            <div className="bg-slate-50/50 dark:bg-slate-900/30 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-4 flex items-center justify-between shadow-inner">
              <div className="space-y-1">
                <span className="text-[9px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none">
                  Akumulasi Poin
                </span>
                <p className="text-base font-bold text-slate-800 dark:text-slate-100 leading-none">
                  <span className="text-emerald-600 dark:text-emerald-400 font-extrabold text-lg mr-1">
                    {studentTotalPoints}
                  </span> 
                  POIN
                </p>
              </div>
              <span className={cn("px-3.5 py-1.5 rounded-xl text-[10px] font-black tracking-wider uppercase shadow-sm", status.color)}>
                {status.label}
              </span>
            </div>
          )}
          
          {/* Grid fields for Classes and Institution */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none">
                Kelas
              </label>
              <div className="bg-[#E2E8F0]/20 dark:bg-slate-900/40 rounded-xl p-3 h-11 text-xs font-bold flex items-center text-slate-600 dark:text-slate-300">
                {kelas || "-"}
              </div>
            </div>
            
            <div className="space-y-1.5">
              <label className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none">
                Lembaga
              </label>
              <div className="bg-[#E2E8F0]/20 dark:bg-slate-900/40 rounded-xl p-3 h-11 text-xs font-bold flex items-center text-slate-600 dark:text-slate-300">
                {tingkat || "-"}
              </div>
            </div>
          </div>
          
          {/* Rules and Category Filter Section */}
          <div className="space-y-3 pt-2">
            <label className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none">
              2. Jenis Pelanggaran
            </label>

            {/* Search Rule */}
            <div className="relative flex items-center">
              <Search className="absolute left-3.5 h-4 w-4 text-slate-400 pointer-events-none" />
              <Input
                type="text"
                placeholder="Cari aturan (misal: Rambat, Telat, HP...)"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="rounded-xl border-slate-200 dark:border-slate-800 h-11 text-xs bg-slate-50/50 dark:bg-slate-950 pl-10"
              />
            </div>

            {/* Category Pills */}
            <div className="flex flex-wrap gap-1.5 py-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setActiveCategory(cat);
                    setSearchQuery("");
                  }}
                  className={cn(
                    "rounded-xl px-4 py-2 text-[10px] font-black uppercase tracking-wider transition-all border",
                    activeCategory === cat && searchQuery === ""
                      ? cat === "REWARD"
                        ? "bg-[#0B1528] text-white border-transparent"
                        : "border-emerald-600 text-emerald-600 dark:border-emerald-500 dark:text-emerald-400 bg-emerald-50/20"
                      : "border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* List of Violation Options matching filter */}
            <div className="max-h-[220px] overflow-y-auto border border-slate-100 dark:border-slate-800/80 rounded-2xl p-2 space-y-2 bg-slate-50/20 dark:bg-slate-950/20">
              {filteredViolations.length > 0 ? (
                filteredViolations.map((vio) => (
                  <div
                    key={vio.id}
                    onClick={() => {
                      setJenisPelanggaran(vio.name);
                      setPointsAdded(vio.points);
                    }}
                    className={cn(
                      "p-3 rounded-xl border transition-all cursor-pointer flex justify-between items-center group",
                      jenisPelanggaran === vio.name
                        ? "border-emerald-600 dark:border-emerald-500 bg-emerald-50/30 dark:bg-emerald-950/20"
                        : "border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    )}
                  >
                    <div>
                      <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100 leading-snug">
                        {vio.name}
                      </h4>
                      <p className="text-[9px] font-extrabold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest mt-1 flex items-center gap-1">
                        {vio.kat === 'REWARD' ? '✨ APRESIASI KEBAIKAN' : '⚠️ PELANGGARAN'}
                      </p>
                    </div>
                    <span className={cn(
                      "text-xs font-extrabold px-3 py-1 rounded-xl leading-none",
                      vio.points < 0 
                        ? "bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400" 
                        : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                    )}>
                      {vio.points > 0 ? `+${vio.points}` : vio.points}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400 dark:text-slate-500 text-center py-4">
                  Tidak ada aturan yang cocok.
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5 relative">
              <label className={cn(
                "text-[10px] font-extrabold uppercase tracking-widest leading-none",
                isRewardMode ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400 dark:text-slate-500"
              )}>
                {isRewardMode ? "Poin Reward / Remisi (Pengurang Poin)" : "Poin Pelanggaran (Ditambah)"}
              </label>
              <div className="relative flex items-center">
                <Input
                  type="number"
                  value={pointsAdded}
                  onChange={(e) => {
                    const raw = parseInt(e.target.value) || 0;
                    setPointsAdded(activeCategory === 'REWARD' ? -Math.abs(raw) : raw);
                  }}
                  disabled={
                    userRole !== 'admin' &&
                    userRole !== 'super_admin' &&
                    userRole !== 'kesiswaan' &&
                    userRole !== 'kepala_sekolah' &&
                    userRole !== 'admin_asrama'
                  }
                  className={cn(
                    "rounded-xl border-slate-200 dark:border-slate-800 h-11 text-xs pr-10",
                    isRewardMode 
                      ? "bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-300 font-bold border-emerald-300 dark:border-emerald-800" 
                      : "bg-slate-50 dark:bg-slate-900"
                  )}
                />
                <div className={cn("absolute right-3", isRewardMode ? "text-emerald-500" : "text-rose-500")}>
                  {isRewardMode ? <Sparkles className="h-4.5 w-4.5" /> : <AlertTriangle className="h-4.5 w-4.5" />}
                </div>
              </div>
              <p className={cn("text-[10px] italic mt-1.5 leading-none", isRewardMode ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-slate-400 dark:text-slate-500")}>
                {isRewardMode 
                  ? `* Nilai poin santri akan otomatis berkurang sebesar ${Math.abs(pointsAdded || 0)} poin`
                  : "* Angka poin dikunci oleh sistem (khusus petugas)"
                }
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none">
                Keterangan (Opsional)
              </label>
              <Textarea 
                value={keterangan} 
                onChange={e => setKeterangan(e.target.value)} 
                placeholder={isRewardMode ? "Jelaskan detail prestasi / kebaikan santri jika perlu" : "Jelaskan detail pelanggaran jika perlu"} 
                className="rounded-xl border-slate-200 dark:border-slate-800 text-xs bg-white dark:bg-slate-950 min-h-[60px]"
              />
            </div>
          </div>
        </CardContent>
        
        <CardFooter className="flex justify-end gap-3 px-6 pb-6 pt-2">
          <Button 
            type="submit" 
            disabled={loading} 
            className={cn(
              "rounded-2xl px-6 py-2.5 text-white font-bold text-xs transition-all shadow-sm w-full h-12",
              isRewardMode ? "bg-emerald-600 hover:bg-emerald-700" : "bg-emerald-600 hover:bg-emerald-700"
            )}
          >
            {loading ? 'Menyimpan...' : (isRewardMode ? '✨ Simpan Reward / Apresiasi' : 'Simpan Data')}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
};