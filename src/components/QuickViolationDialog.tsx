import React, { useState, useMemo, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ShieldAlert, AlertCircle, Sparkles, X, ChevronRight, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PedomanService } from '@/services/pedomanService';
import { ScrollArea } from '@/components/ui/scroll-area';

interface QuickViolationDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  studentName: string;
  currentPoints: number;
  pedomanData: any;
  onSave: (data: {
    jenisPelanggaran: string;
    pointsAdded: number;
    keterangan: string;
  }) => Promise<void>;
  loading?: boolean;
}

export const QuickViolationDialog: React.FC<QuickViolationDialogProps> = ({
  isOpen,
  onOpenChange,
  studentName,
  currentPoints,
  pedomanData,
  onSave,
  loading = false,
}) => {
  const [activeCat, setActiveCat] = useState<string>("Kehadiran");
  const [selectedVio, setSelectedVio] = useState<any>(null);
  const [keterangan, setKeterangan] = useState("");

  const parsedVios = useMemo(() => {
    if (!pedomanData?.bab?.[4]) return [];
    return PedomanService.parseViolations(pedomanData.bab[4]);
  }, [pedomanData]);

  const categories = useMemo(() => {
    const cats = Array.from(new Set(parsedVios.map((v: any) => v.kat)));
    if (cats.includes('REWARD')) {
      return [...cats.filter(c => c !== 'REWARD'), 'REWARD'];
    }
    return cats;
  }, [parsedVios]);

  useEffect(() => {
    if (isOpen) {
      setSelectedVio(null);
      setKeterangan("");
      if (categories.length > 0 && !categories.includes(activeCat)) {
        setActiveCat(categories[0]);
      }
    }
  }, [isOpen, categories, activeCat]);

  const handleSave = async () => {
    if (!selectedVio) return;
    await onSave({
      jenisPelanggaran: selectedVio.name,
      pointsAdded: selectedVio.points,
      keterangan: keterangan || `Pelanggaran dicatat melalui menu Absensi`,
    });
    onOpenChange(false);
  };

  const getStatusColor = (p: number) => {
    if (p >= 80) return "#ef4444";
    if (p >= 31) return "#f59e0b";
    return "#10b981";
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[400px] p-0 overflow-hidden rounded-[2.5rem] border-none shadow-2xl">
        <DialogHeader className="p-6 pb-0">
          <div className="flex justify-between items-start">
            <div>
              <DialogTitle className="text-xl font-black tracking-tight text-slate-900 dark:text-slate-50">Catat Pelanggaran</DialogTitle>
              <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-widest mt-1">{studentName}</p>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-black uppercase text-slate-600 dark:text-slate-300 mb-0.5 tracking-tighter">Poin Saat Ini</div>
              <div className="text-lg font-black leading-none" style={{ color: getStatusColor(currentPoints) }}>
                {currentPoints} <span className="text-[10px]">PTS</span>
              </div>
            </div>
          </div>
        </DialogHeader>

        <div className="p-6 pt-4 space-y-4">
          {/* Categories */}
          <div className="flex overflow-x-auto gap-2 pb-2 no-scrollbar -mx-2 px-2">
            {categories.map(cat => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCat(cat)}
                className={cn(
                  "flex-shrink-0 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border",
                  activeCat === cat
                    ? "bg-primary text-primary-foreground border-primary shadow-lg shadow-primary/20"
                    : "bg-slate-50 dark:bg-muted/50 text-slate-600 dark:text-slate-300 border-slate-100 dark:border-border hover:bg-slate-100 dark:hover:bg-muted"
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Violation List */}
          <ScrollArea className="h-[240px] rounded-2xl border border-slate-50 bg-slate-50/50 dark:bg-muted/50 p-2">
            <div className="space-y-1.5">
              {parsedVios.filter((v: any) => v.kat === activeCat).map((v: any) => {
                const isSelected = selectedVio?.id === v.id;
                const isReward = v.isKebaikan;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVio(v)}
                    className={cn(
                      "w-full flex justify-between items-center p-3 rounded-xl transition-all border text-left",
                      isSelected
                        ? (isReward ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500 text-emerald-900 dark:text-emerald-100" : "bg-rose-50 dark:bg-rose-950/30 border-rose-500 text-rose-900 dark:text-rose-100 shadow-md")
                        : "bg-white dark:bg-card border-transparent hover:border-slate-200 text-slate-700 dark:text-slate-200"
                    )}
                  >
                    <div className="flex-1 pr-4">
                      <div className="text-[12px] font-bold leading-tight">{v.name}</div>
                      {isReward && <div className="text-[8px] font-black text-emerald-700 dark:text-emerald-400 uppercase tracking-tighter mt-0.5">Apresiasi Kebaikan</div>}
                    </div>
                    <div className={cn(
                      "text-xs font-black px-2 py-1 rounded-lg",
                      isSelected 
                        ? (isReward ? "bg-emerald-500 text-white" : "bg-rose-500 text-white") 
                        : (isReward ? "text-emerald-500 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30" : "text-rose-500 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30")
                    )}>
                      {v.points > 0 ? `+${v.points}` : v.points}
                    </div>
                  </button>
                );
              })}
            </div>
          </ScrollArea>

          {selectedVio && (
            <div className="animate-in slide-in-from-bottom-2 duration-300">
               <div className="bg-white dark:bg-card rounded-2xl border border-slate-100 dark:border-border p-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", selectedVio.isKebaikan ? "bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400" : "bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400")}>
                       {selectedVio.isKebaikan ? <Sparkles size={18}/> : <AlertCircle size={18}/>}
                    </div>
                    <div>
                      <div className="text-[10px] font-black uppercase text-slate-600 dark:text-slate-300 leading-none mb-1">Terpilih</div>
                      <div className="text-[12px] font-black text-slate-800 dark:text-slate-100 leading-tight line-clamp-1">{selectedVio.name}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] font-black uppercase text-slate-600 dark:text-slate-300 leading-none mb-1">Tambahan</div>
                    <div className={cn("text-lg font-black leading-none", selectedVio.isKebaikan ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400")}>
                      {selectedVio.points > 0 ? `+${selectedVio.points}` : selectedVio.points}
                    </div>
                  </div>
               </div>
            </div>
          )}
        </div>

        <DialogFooter className="p-6 bg-slate-50/50 dark:bg-muted/50 border-t border-slate-100 dark:border-border flex-row gap-2">
           <Button 
             variant="outline" 
             onClick={() => onOpenChange(false)}
             className="flex-1 h-12 rounded-xl text-[10px] font-black uppercase tracking-widest border-slate-200 dark:border-border"
           >
             Batal
           </Button>
           <Button 
             disabled={!selectedVio || loading}
             onClick={handleSave}
             className={cn(
               "flex-[2] h-12 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg transition-all",
               selectedVio?.isKebaikan 
                ? "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200" 
                : "bg-rose-600 hover:bg-rose-700 shadow-rose-200"
             )}
           >
             {loading ? 'Menyimpan...' : 'Simpan Pelanggaran'}
           </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
