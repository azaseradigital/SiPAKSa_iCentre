import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { VioTypeParsed } from "@/services/pedomanService";
import { CheckCircle2, AlertCircle, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface ViolationSelectionDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  query: string;
  suggestions: { match: VioTypeParsed; score: number }[];
  onSelect: (match: VioTypeParsed) => void;
  onAddCustom: () => void;
}

export const ViolationSelectionDialog: React.FC<ViolationSelectionDialogProps> = ({
  isOpen,
  onOpenChange,
  query,
  suggestions,
  onSelect,
  onAddCustom,
}) => {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[400px] rounded-3xl p-0 overflow-hidden border-none shadow-2xl">
        <div className="bg-gradient-to-br from-slate-900 to-slate-800 p-6 text-white text-center relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 rounded-full -mr-16 -mt-16 blur-3xl"></div>
          <div className="relative z-10 flex flex-col items-center">
            <div className="w-12 h-12 bg-amber-500/20 rounded-2xl flex items-center justify-center mb-4 border border-amber-500/30">
              <AlertCircle className="w-6 h-6 text-amber-500" />
            </div>
            <DialogTitle className="text-xl font-bold mb-2 font-serif">Konfirmasi Aturan</DialogTitle>
            <DialogDescription className="text-slate-300 text-sm">
              Sistem menemukan beberapa aturan yang mirip untuk: <br/>
              <span className="text-amber-400 font-bold italic">"{query}"</span>
            </DialogDescription>
          </div>
        </div>

        <div className="p-4 bg-slate-50 dark:bg-[#181c27] space-y-3">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Aturan Paling Mendekati:</p>
          
          {suggestions.map((suggestion, idx) => (
            <button
              key={idx}
              onClick={() => onSelect(suggestion.match)}
              className="w-full text-left p-4 rounded-2xl bg-white dark:bg-[#0f1117] border border-slate-200 dark:border-white/5 hover:border-amber-500 dark:hover:border-amber-500 group transition-all shadow-sm active:scale-[0.98]"
            >
              <div className="flex justify-between items-start">
                <div className="flex-1 pr-4">
                  <div className="text-xs font-black text-amber-600 dark:text-amber-500 mb-1 uppercase tracking-tighter flex items-center gap-1">
                    {suggestion.match.kat}
                  </div>
                  <div className="text-[14px] font-bold text-slate-800 dark:text-slate-200 leading-tight group-hover:text-amber-600 transition-colors">
                    {suggestion.match.name}
                  </div>
                </div>
                <div className="flex flex-col items-end">
                  <div className="text-lg font-black text-red-600 dark:text-red-500">
                    +{suggestion.match.points}
                  </div>
                  <div className="text-[8px] font-bold text-slate-400 uppercase tracking-tighter">Poin</div>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <div className="h-1 flex-1 bg-slate-100 dark:bg-white/5 rounded-full overflow-hidden">
                  <div 
                    className={cn(
                        "h-full transition-all duration-1000",
                        idx === 0 ? "bg-amber-500" : "bg-slate-300 dark:bg-slate-700"
                    )}
                    style={{ width: `${Math.min(100, (suggestion.score / 1000) * 100)}%` }}
                  />
                </div>
                <ChevronRight className="w-4 h-4 text-slate-300 ml-3 group-hover:translate-x-1 transition-transform" />
              </div>
            </button>
          ))}

          <button
            onClick={onAddCustom}
            className="w-full p-4 rounded-2xl bg-amber-50 dark:bg-amber-500/5 border border-dashed border-amber-300 dark:border-amber-500/30 text-amber-700 dark:text-amber-400 text-xs font-bold hover:bg-amber-100 dark:hover:bg-amber-500/10 transition-colors flex items-center justify-center gap-2"
          >
            Aturan tidak ditemukan di atas? <span className="underline underline-offset-4">Pakai Pelanggaran Darurat</span>
          </button>
        </div>

        <DialogFooter className="p-4 bg-white dark:bg-[#0f1117] border-t border-slate-100 dark:border-white/5">
          <Button 
            variant="ghost" 
            onClick={() => onOpenChange(false)} 
            className="w-full py-6 text-slate-500 font-bold"
          >
            Batal
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
