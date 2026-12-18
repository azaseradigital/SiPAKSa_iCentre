import React, { useState, useMemo, useEffect } from 'react';
import { PedomanService } from '@/services/pedomanService';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { CalendarIcon, UserPlus, Search, Zap, X, Sparkles } from 'lucide-react';
import { format } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import { InstitutionFilterButtons } from '@/components/InstitutionFilterButtons';
import { findTopMatches } from '@/utils/violationMatcher';
import { cn } from '@/lib/utils';
import { FaceScannerCard } from './FaceScannerCard';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';

interface BulkViolationFormProps {
  allStudents: string[];
  studentDetailsMap: Map<string, { kelas: string; tingkat: string }>;
  onSubmit: (data: {
    tanggal: Date;
    selectedStudents: string[];
    jenisPelanggaran: string;
    keterangan: string;
    pointsAdded: number;
  }) => void;
  loading: boolean;
  pedomanData: any;
}

export const BulkViolationForm: React.FC<BulkViolationFormProps> = ({
  allStudents,
  studentDetailsMap,
  onSubmit,
  loading,
  pedomanData,
}) => {
  const [tanggal, setTanggal] = useState<Date>(new Date());
  const [selectedStudents, setSelectedStudents] = useState<Set<string>>(new Set());
  const [jenisPelanggaran, setJenisPelanggaran] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [pointsAdded, setPointsAdded] = useState(1);
  const [selectedInstitution, setSelectedInstitution] = useState('all');
  const [selectedClass, setSelectedClass] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCat, setActiveCat] = useState('Kehadiran');
  const [vioSearchTerm, setVioSearchTerm] = useState("");
  const [isFaceScannerOpen, setIsFaceScannerOpen] = useState(false);
  const { toast } = useToast();

  const handleFaceMatchBulk = (student: { id: string; nama: string; kelas?: string }) => {
    setSelectedStudents((prev) => {
      const next = new Set(prev);
      if (!next.has(student.nama)) {
        next.add(student.nama);
        toast({
          title: 'Santri Terpilih! ✨',
          description: `${student.nama} (${student.kelas || 'Santri'}) ditambahkan ke daftar pelanggar.`,
        });
      } else {
        toast({
          title: 'Sudah Ada di Daftar',
          description: `${student.nama} sudah terpilih.`,
        });
      }
      return next;
    });
  };

  const parsedVios = useMemo(() => {
    if (!pedomanData?.bab?.[4]) return [];
    return PedomanService.parseViolations(pedomanData.bab[4]);
  }, [pedomanData]);

  const vioSearchResults = useMemo(() => {
    if (!vioSearchTerm.trim()) return [];
    return findTopMatches(vioSearchTerm, parsedVios, 5);
  }, [vioSearchTerm, parsedVios]);

  // Get unique institutions
  const institutions = useMemo(() => {
    const instSet = new Set<string>();
    allStudents.forEach(student => {
      const details = studentDetailsMap.get(student);
      if (details) {
        const inst = details.tingkat === 'SMP' || details.tingkat === 'SMPITA' ? 'SMPITA' :
                     details.tingkat === 'SMA' || details.tingkat === 'SMAITA' ? 'SMAITA' : 'MTA';
        if (inst && inst.trim() !== "") instSet.add(inst);
      }
    });
    return Array.from(instSet).sort();
  }, [allStudents, studentDetailsMap]);

  // Get classes for selected institution
  const classes = useMemo(() => {
    if (selectedInstitution === 'all') return [];
    const classSet = new Set<string>();
    allStudents.forEach(student => {
      const details = studentDetailsMap.get(student);
      if (details) {
        const inst = details.tingkat === 'SMP' || details.tingkat === 'SMPITA' ? 'SMPITA' :
                     details.tingkat === 'SMA' || details.tingkat === 'SMAITA' ? 'SMAITA' : 'MTA';
        if (inst === selectedInstitution && details.kelas && details.kelas.trim() !== "") {
          classSet.add(details.kelas);
        }
      }
    });
    return Array.from(classSet).sort();
  }, [allStudents, studentDetailsMap, selectedInstitution]);

  // Filter students
  const filteredStudents = useMemo(() => {
    return allStudents.filter(student => {
      const details = studentDetailsMap.get(student);
      if (!details) return false;

      // Filter by institution
      if (selectedInstitution !== 'all') {
        const inst = details.tingkat === 'SMP' || details.tingkat === 'SMPITA' ? 'SMPITA' :
                     details.tingkat === 'SMA' || details.tingkat === 'SMAITA' ? 'SMAITA' : 'MTA';
        if (inst !== selectedInstitution) return false;
      }

      // Filter by class
      if (selectedClass !== 'all' && details.kelas !== selectedClass) return false;

      // Filter by search query
      if (searchQuery && !student.toLowerCase().includes(searchQuery.toLowerCase())) return false;

      return true;
    });
  }, [allStudents, studentDetailsMap, selectedInstitution, selectedClass, searchQuery]);

  const vioCategories = useMemo(() => {
    return Array.from(new Set(parsedVios.map((v: any) => v.kat)));
  }, [parsedVios]);

  // Update points when violation type changes
  useEffect(() => {
    const match = parsedVios.find(v => v.name === jenisPelanggaran);
    if (match) {
      setPointsAdded(match.points);
    }
  }, [jenisPelanggaran, parsedVios]);

  const toggleStudent = (studentName: string) => {
    const newSelected = new Set(selectedStudents);
    if (newSelected.has(studentName)) {
      newSelected.delete(studentName);
    } else {
      newSelected.add(studentName);
    }
    setSelectedStudents(newSelected);
  };

  const toggleSelectAll = () => {
    if (selectedStudents.size === filteredStudents.length && filteredStudents.length > 0) {
      setSelectedStudents(new Set());
    } else {
      setSelectedStudents(new Set(filteredStudents));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedStudents.size === 0 || !jenisPelanggaran) return;

    onSubmit({
      tanggal,
      selectedStudents: Array.from(selectedStudents),
      jenisPelanggaran,
      keterangan,
      pointsAdded,
    });

    // Reset form
    setSelectedStudents(new Set());
    setJenisPelanggaran('');
    setKeterangan('');
    setPointsAdded(1);
  };

  return (
    <div className="bg-white dark:bg-[#181c27] rounded-3xl p-5 mb-8 border border-slate-100 dark:border-white/10 shadow-sm">
      <div className="mb-5">
        <h2 className="text-lg font-serif font-bold text-slate-800 dark:text-[#f0f2f7] flex items-center gap-2 mb-1">
          <UserPlus className="h-5 w-5" /> Input Pelanggaran Massal
        </h2>
        <p className="text-xs font-medium text-slate-500 dark:text-[#8a90a8]">Pilih beberapa santri sekaligus untuk mencatat pelanggaran yang sama</p>
      </div>
      
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        {/* Date Picker */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold tracking-wider uppercase text-slate-500 dark:text-[#50566e]">Tanggal Pelanggaran</label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    'w-full justify-start text-left font-normal h-[52px] text-[15px] rounded-2xl bg-slate-50 dark:bg-[#0f1117]/50 border-slate-200 dark:border-white/10 dark:text-[#f0f2f7]',
                    !tanggal && 'text-slate-400'
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {tanggal ? format(tanggal, 'PPP', { locale: localeId }) : 'Pilih tanggal'}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
                <Calendar
                  mode="single"
                  selected={tanggal}
                  onSelect={(date) => date && setTanggal(date)}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>

        <div className="space-y-3">
          <label className="text-xs font-semibold tracking-wider uppercase text-slate-500 dark:text-[#50566e]">Jenis Pelanggaran</label>
          
          {/* Smart Search Bar */}
          <div className="relative group">
            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-emerald-500 transition-colors">
              <Search size={16} />
            </div>
            <Input
              value={vioSearchTerm}
              onChange={(e) => setVioSearchTerm(e.target.value)}
              placeholder="Cari aturan (misal: Rambut, Telat, HP...)"
              className="h-[52px] pl-11 pr-4 rounded-2xl bg-slate-50 dark:bg-[#0f1117]/50 border-slate-200 dark:border-white/10 text-[15px] focus:ring-2 focus:ring-emerald-500/20"
            />
            {vioSearchTerm && (
              <button 
                type="button"
                onClick={() => setVioSearchTerm("")}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {!vioSearchTerm && (
            <div className="flex overflow-x-auto gap-2 pb-1 no-scrollbar -mx-1 px-1">
               {vioCategories.map(cat => (
                 <button 
                   key={cat} 
                   type="button"
                   onClick={() => setActiveCat(cat)}
                   className={cn(
                     "flex-shrink-0 px-4 py-1.5 rounded-xl text-[10px] font-bold transition-all border",
                     activeCat === cat 
                      ? "bg-primary text-primary-foreground border-primary shadow-sm" 
                      : "bg-white text-slate-500 border-slate-100 dark:bg-[#0f1117] dark:border-white/10"
                   )}
                 >
                   {cat}
                 </button>
               ))}
            </div>
          )}

          <div className="max-h-[220px] overflow-y-auto p-1 rounded-2xl border border-slate-100 dark:border-white/5 bg-slate-50/50 dark:bg-black/20 no-scrollbar space-y-2">
            {vioSearchTerm ? (
              vioSearchResults.length > 0 ? (
                vioSearchResults.map(({ match: v, score }) => {
                  const isSelected = jenisPelanggaran === v.name;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setJenisPelanggaran(v.name);
                        setPointsAdded(v.points);
                      }}
                      className={cn(
                        "w-full flex justify-between items-center p-3 rounded-xl transition-all border text-left",
                        isSelected 
                          ? "bg-red-50 border-red-500 text-red-900"
                          : "bg-white border-transparent dark:bg-[#181c27] text-slate-700 dark:text-slate-300"
                      )}
                    >
                      <div className="flex flex-col">
                        <span className="text-[13px] font-bold leading-tight">{v.name}</span>
                        <span className="text-[9px] text-slate-400 font-bold uppercase tracking-tight mt-0.5">{v.kat}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className={cn("text-sm font-black", isSelected ? "text-red-600" : "text-slate-400")}>
                          {v.points > 0 ? `+${v.points}` : v.points}
                        </div>
                        {score >= 1000 && <Zap size={10} className="text-emerald-500" />}
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="p-8 text-center text-slate-400 italic text-xs">
                  Tidak ditemukan aturan...
                </div>
              )
            ) : (
              parsedVios.filter(v => v.kat === activeCat).map(v => {
                const isSelected = jenisPelanggaran === v.name;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setJenisPelanggaran(v.name);
                      setPointsAdded(v.points);
                    }}
                    className={cn(
                      "w-full flex justify-between items-center p-3 rounded-xl transition-all border text-left",
                      isSelected 
                        ? "bg-red-50 border-red-500 text-red-900"
                        : "bg-white border-transparent dark:bg-[#181c27] text-slate-700 dark:text-slate-300 shadow-sm"
                    )}
                  >
                    <span className="text-[13px] font-bold leading-tight flex-1 pr-2">{v.name}</span>
                    <div className={cn("text-sm font-black", isSelected ? "text-red-600" : "text-slate-400")}>
                      {v.points > 0 ? `+${v.points}` : v.points}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Points */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold tracking-wider uppercase text-slate-500 dark:text-[#50566e]">Poin Pelanggaran</label>
          <div className="relative">
            <Input
              type="number"
              value={pointsAdded}
              onChange={(e) => setPointsAdded(parseInt(e.target.value) || 0)}
              className="h-[52px] text-xl font-black rounded-2xl bg-slate-50 dark:bg-[#0f1117]/50 border-slate-200 dark:border-white/10 dark:text-[#f0f2f7] pl-4"
            />
            <div className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black uppercase text-slate-400">Poin Per Santri</div>
          </div>
        </div>

        {/* Description */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold tracking-wider uppercase text-slate-500 dark:text-[#50566e]">Keterangan (Opsional)</label>
          <Textarea
            value={keterangan}
            onChange={(e) => setKeterangan(e.target.value)}
            placeholder="Tambahkan keterangan jika diperlukan"
            rows={3}
            className="min-h-[100px] rounded-2xl bg-slate-50 dark:bg-[#0f1117]/50 border-slate-200 dark:border-white/10 dark:text-[#f0f2f7] p-4 text-[15px]"
          />
        </div>

        {/* Student Selection */}
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <label className="text-xs font-semibold tracking-wider uppercase text-slate-500 dark:text-[#50566e]">Pilih Santri ({selectedStudents.size})</label>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsFaceScannerOpen(true)}
                className="h-8 rounded-xl border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 text-xs font-bold gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Scan Wajah
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={toggleSelectAll}
                className="h-8 rounded-xl border-slate-200 dark:border-white/10 dark:bg-transparent dark:text-gray-300 text-xs"
              >
                {selectedStudents.size === filteredStudents.length && filteredStudents.length > 0
                  ? 'Batal Pilih Semua'
                  : 'Pilih Semua'}
              </Button>
            </div>
          </div>

          {/* Modal Pemindai Wajah Massal */}
          <Dialog open={isFaceScannerOpen} onOpenChange={setIsFaceScannerOpen}>
            <DialogContent className="max-w-md w-[95vw] p-0 overflow-hidden bg-slate-900 border-slate-700 text-white rounded-2xl">
              <FaceScannerCard
                onFaceMatch={handleFaceMatchBulk}
                onClose={() => setIsFaceScannerOpen(false)}
                title="Scan Wajah Pelanggar (Massal)"
                description="Arahkan kamera ke santri satu per satu. Santri yang terdeteksi otomatis masuk daftar."
              />
            </DialogContent>
          </Dialog>

          {/* Filters */}
          <div className="space-y-3 p-4 bg-slate-50/50 dark:bg-[#1e2235]/30 rounded-2xl border border-slate-100 dark:border-white/5">
            <div>
              <label className="text-xs font-semibold tracking-wider uppercase text-slate-500 dark:text-[#50566e] mb-2 block">Lembaga</label>
              <InstitutionFilterButtons
                selectedInstitution={selectedInstitution}
                onSelectInstitution={(inst) => {
                  setSelectedInstitution(inst);
                  setSelectedClass('all');
                }}
                institutions={institutions}
              />
            </div>

            {selectedInstitution !== 'all' && (
              <div>
                <label className="text-xs font-semibold tracking-wider uppercase text-slate-500 dark:text-[#50566e] mb-2 block mt-3">Kelas</label>
                <Select value={selectedClass} onValueChange={setSelectedClass}>
                  <SelectTrigger className="h-10 rounded-xl bg-white dark:bg-[#0f1117] border-slate-200 dark:border-white/10">
                      <SelectValue placeholder="Semua Kelas" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua Kelas</SelectItem>
                      {classes.map(cls => (
                        <SelectItem key={cls} value={cls}>{cls}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

            <div>
              <label className="text-xs font-semibold tracking-wider uppercase text-slate-500 dark:text-[#50566e] mb-2 block mt-3">Cari Nama</label>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ketik nama santri..."
                className="w-full px-4 h-11 text-[14px] bg-white dark:bg-[#0f1117] dark:text-[#f0f2f7] border border-slate-200 dark:border-white/10 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Student List */}
          <ScrollArea className="h-[260px] border border-slate-200 dark:border-white/10 rounded-2xl p-3 bg-slate-50/50 dark:bg-[#0f1117]/30">
              <div className="space-y-2">
                {filteredStudents.length > 0 ? (
                  filteredStudents.map((studentName, index) => {
                    const details = studentDetailsMap.get(studentName);
                    return (
                      <div
                        key={`${studentName}-${index}`}
                        className="flex items-center space-x-3 p-2.5 hover:bg-slate-100 dark:hover:bg-[#181c27] rounded-xl transition-colors cursor-pointer"
                        onClick={() => toggleStudent(studentName)}
                      >
                        <Checkbox
                          id={studentName}
                          checked={selectedStudents.has(studentName)}
                          onCheckedChange={() => toggleStudent(studentName)}
                        />
                        <div className="flex-1 flex flex-col justify-center select-none">
                          <span className="text-[14px] font-semibold text-slate-800 dark:text-[#f0f2f7] leading-tight">{studentName}</span>
                          {details && (
                            <span className="text-[11px] text-slate-500 dark:text-[#50566e] font-medium leading-tight mt-0.5">
                              {details.kelas} • {details.tingkat}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-center text-[13px] text-slate-400 dark:text-[#50566e] py-8">
                    Tidak ada santri yang sesuai filter.
                  </p>
                )}
              </div>
            </ScrollArea>
          </div>

          {/* Submit Button */}
          <div className="pt-2">
            <Button
              type="submit"
              className="w-full h-14 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[15px] tracking-wide shadow-[0_8px_16px_rgba(5,150,105,0.2)] dark:shadow-[0_8px_16px_rgba(5,150,105,0.1)] transition-all"
              disabled={loading || selectedStudents.size === 0 || !jenisPelanggaran}
            >
              {loading ? 'Menyimpan...' : `Simpan Massal (${selectedStudents.size} santri)`}
            </Button>
          </div>
        </form>
    </div>
  );
};
