import React, { useState, useEffect } from 'react';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { CheckCircle2, Clock, AlertTriangle, ShieldCheck, MessageSquareQuote, Save } from 'lucide-react';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';
import { Link } from 'react-router-dom';
import { formatInstitution, cn } from '@/lib/utils';
import { SanctionRecord, SanctionService } from '@/services/sanctionService';
import { sanksiApi } from '@/services/sipaksaApi';
import { PedomanService } from '@/services/pedomanService';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { FileDown } from 'lucide-react';

const SKORSING_DOCS = [
  {
    title: "SOP Penanganan Pelanggaran, Skorsing & Reaktivasi",
    desc: "Dokumen resmi standar operasional penanganan bertahap dan reaktivasi santri.",
    filename: "SOP Penanganan Pelanggaran, Skorsing, dan Reaktivasi Santri.docx"
  },
  {
    title: "Surat Keputusan (SK) Sanksi Disiplin Skorsing",
    desc: "Format SK resmi skorsing sementara dari pimpinan pondok & lembar pernyataan wali.",
    filename: "Surat Keputusan Sanksi Disiplin Santri.docx"
  },
  {
    title: "Formulir Tugas Pembinaan Santri Selama Skorsing",
    desc: "Lembar target pembinaan, refleksi kesalahan, materi akhlak, dan murojaah/tahfizh.",
    filename: "Form Tugas Pembinaan Santri.docx"
  },
  {
    title: "Berita Acara Pertemuan & Pembinaan Orang Tua/Wali",
    desc: "Format berita acara kesepakatan pembinaan antara pihak pondok dan wali santri.",
    filename: "Berita Acara Pertemuan dan Pembinaan Orang Tua-Wali Santri.docx"
  },
  {
    title: "Formulir Evaluasi Kelayakan Reaktivasi Santri",
    desc: "Lembar penilaian 9 indikator kesiapan santri untuk aktif kembali ke ma'had.",
    filename: "Form Evaluasi Kelayakan Reaktivasi Santri.docx"
  },
  {
    title: "Surat Pernyataan Kesanggupan Santri & Wali",
    desc: "Format surat pernyataan kesanggupan mematuhi tata tertib dan menerima pembinaan.",
    filename: "Surat Pernyataan Kesanggupan Mematuhi Tata Tertib dan Pembinaan.docx"
  },
  {
    title: "Surat Keputusan (SK) Reaktivasi Status Santri",
    desc: "Format SK resmi pengaktifan kembali status santri pasca masa skorsing.",
    filename: "Surat Keputusan Reaktivasi Status Santri.docx"
  }
];

interface SanctionListTabProps {
  userRole: string | null;
  studentDetailsMap?: Map<string, { id: string; kelas: string; tingkat: string; guruHalaqah?: string; dormitory: string; points: number }>;
}

export const SanctionListTab: React.FC<SanctionListTabProps> = ({ userRole, studentDetailsMap }) => {
  const { toast } = useToast();
  const [records, setRecords] = useState<SanctionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [pedomanData, setPedomanData] = useState<any>(null);
  const [editingNotes, setEditingNotes] = useState<{ [key: string]: string }>({});
  const [isSavingNote, setIsSavingNote] = useState<string | null>(null);
  const [filter, setFilter] = useState<'pending' | 'resolved' | 'all'>('pending');

  useEffect(() => {
    const unsub = PedomanService.subscribeToPedoman((data) => {
      setPedomanData(data);
    });
    return () => unsub();
  }, []);

  // Sanksi records - sumber data: Cloudflare Worker (D1)
  useEffect(() => {
    sanksiApi.list()
      .then(data => {
        setRecords(data as SanctionRecord[]);
        setLoading(false);
      })
      .catch((error) => {
        console.error('Gagal memuat data sanksi:', error);
        setRecords([]);
        setLoading(false);
      });
  }, []);

  const handleResolve = async (recordId: string) => {
    if (userRole !== 'admin' && userRole !== 'super_admin' && userRole !== 'kesiswaan' && userRole !== 'kepala_sekolah') {
      toast({ title: 'Akses Ditolak', description: 'Hanya Admin, Kesiswaan, atau Kepala Sekolah yang dapat menyelesaikan sanksi.', variant: 'destructive' });
      return;
    }
    setProcessingId(recordId);
    try {
      await SanctionService.resolveSanction(recordId);
      setRecords(prev => prev.map(r =>
        r.id === recordId ? { ...r, status: 'resolved', resolvedAt: new Date().toISOString() } : r
      ));
      toast({ title: 'Sanksi Diselesaikan', description: 'Status sanksi berhasil diubah menjadi Tuntas.', variant: 'success' });
    } catch (error) {
      console.error(error);
      toast({ title: 'Gagal', description: 'Gagal memperbarui status sanksi.', variant: 'destructive' });
    } finally {
      setProcessingId(null);
    }
  };

  const handleSaveNote = async (recordId: string) => {
    const note = editingNotes[recordId];
    if (note === undefined) return;
    setIsSavingNote(recordId);
    try {
      await SanctionService.saveSanctionNote(recordId, note);
      setRecords(prev => prev.map(r => (r.id === recordId ? { ...r, kepalaNote: note } : r)));
      toast({ title: 'Catatan Disimpan', description: 'Arahan / Catatan berhasil disimpan.', variant: 'success' });
    } catch (error) {
      console.error(error);
      toast({ title: 'Gagal', description: 'Gagal menyimpan catatan.', variant: 'destructive' });
    } finally {
      setIsSavingNote(null);
    }
  };

  const filteredRecords = records.filter(r => {
    if (filter === 'all') return true;
    return r.status === filter;
  });

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-20 w-full rounded-[2.5rem]" />
        <Skeleton className="h-20 w-full rounded-[2.5rem]" />
        <Skeleton className="h-20 w-full rounded-[2.5rem]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex bg-slate-100/80 dark:bg-slate-900/60 p-1.5 rounded-2xl gap-1 w-fit border border-black/[0.02] dark:border-white/[0.02]">
          <button
            onClick={() => setFilter('pending')}
            className={cn(
              "rounded-xl px-4 py-2 text-xs font-bold transition-all duration-200",
              filter === 'pending'
                ? "bg-[#067A57] text-white shadow-sm"
                : "text-slate-500 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-800/40"
            )}
          >
            Menunggu Tindakan ({records.filter(r => r.status === 'pending').length})
          </button>
          <button
            onClick={() => setFilter('resolved')}
            className={cn(
              "rounded-xl px-4 py-2 text-xs font-bold transition-all duration-200",
              filter === 'resolved'
                ? "bg-[#067A57] text-white shadow-sm"
                : "text-slate-500 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-800/40"
            )}
          >
            Tuntas ({records.filter(r => r.status === 'resolved').length})
          </button>
          <button
            onClick={() => setFilter('all')}
            className={cn(
              "rounded-xl px-4 py-2 text-xs font-bold transition-all duration-200",
              filter === 'all'
                ? "bg-[#067A57] text-white shadow-sm"
                : "text-slate-500 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-800/40"
            )}
          >
            Semua
          </button>
        </div>

        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline" className="rounded-2xl border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/60 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-bold text-xs gap-2 hover:bg-emerald-100/80 shadow-sm">
              <FileDown className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Download Template Berkas Skorsing
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto rounded-3xl p-6">
            <DialogHeader>
              <DialogTitle className="text-base font-extrabold text-slate-800 dark:text-white flex items-center gap-2">
                <span className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300">📄</span>
                Format Dokumen & Formulir Resmi SOP Skorsing
              </DialogTitle>
            </DialogHeader>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
              Unduh berkas template Word (.docx) untuk administrasi surat peringatan, tugas pembinaan, dan reaktivasi santri Ponpes IC At-Tauhid.
            </p>
            <div className="space-y-2">
              {SKORSING_DOCS.map((doc, idx) => (
                <a
                  key={idx}
                  href={`/documents/sop-skorsing/${encodeURIComponent(doc.filename)}`}
                  download={doc.filename}
                  className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/40 border border-slate-100 dark:border-slate-800 hover:border-emerald-200 dark:hover:border-emerald-800 transition-all group"
                >
                  <div className="min-w-0 pr-2">
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-emerald-900 dark:group-hover:text-emerald-300 truncate">
                      {doc.title}
                    </div>
                    <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                      {doc.desc}
                    </div>
                  </div>
                  <Button size="sm" variant="ghost" className="shrink-0 h-8 text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100/60 dark:bg-emerald-900/60 group-hover:bg-emerald-600 group-hover:text-white rounded-xl gap-1">
                    <FileDown className="h-3.5 w-3.5" />
                    Unduh
                  </Button>
                </a>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {filteredRecords.length === 0 ? (
        <div className="bg-white dark:bg-[#0f111a] rounded-[2.5rem] p-12 border border-slate-100 dark:border-slate-800/80 text-center shadow-sm">
          <ShieldCheck className="h-12 w-12 text-emerald-500 mx-auto mb-4" />
          <h3 className="text-lg font-black text-slate-800 dark:text-white mb-1">Tidak Ada Catatan Sanksi</h3>
          <p className="text-sm font-bold text-slate-400 dark:text-slate-500">Semua santri dalam keadaan aman.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredRecords.map((rec) => {
            const student = studentDetailsMap?.get(rec.studentName);
            
            // Find the stage range from pedoman
            const bab5 = pedomanData?.bab?.find((b: any) => b.id === 'bab5');
            const stages = bab5 ? PedomanService.parseSanctionStages(bab5) : [];
            const stage = stages.find(s => s.minPoints === rec.threshold);
            const rangeText = stage ? `${stage.minPoints}-${stage.maxPoints}` : `${rec.threshold}`;

            return (
              <div 
                key={rec.id}
                className={cn(
                  "relative bg-white dark:bg-[#0f111a] rounded-[2.5rem] p-6 border transition-all duration-300 shadow-sm flex flex-col justify-between",
                  rec.status === 'resolved' ? "border-slate-100 dark:border-slate-800/80 opacity-70" : "border-rose-100 dark:border-rose-950/40 shadow-rose-50/50 dark:shadow-rose-950/5 shadow-lg"
                )}
              >
                <div>
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={cn(
                          "text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full",
                          rec.status === 'resolved' ? "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400" : "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400"
                        )}>
                          Ambang Batas: {rangeText} Poin
                        </span>
                        {rec.triggerPoints !== undefined && (
                          <span className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-950/60">
                            Terpicu di {rec.triggerPoints} Poin
                          </span>
                        )}
                        <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500">
                          {rec.createdAt ? format(new Date(rec.createdAt), 'd MMM yyyy', { locale: id }) : '...'}
                        </span>
                      </div>
                      <Link
                        to={`/students/${student?.id || encodeURIComponent(rec.studentName)}`}
                        className="text-lg font-black text-slate-800 dark:text-white hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors block leading-tight"
                      >
                        {rec.studentName}
                      </Link>
                      {student && (
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-[10px] font-bold text-slate-400 dark:text-slate-500">
                          <span>{student.kelas}</span>
                          <div className="w-1 h-1 bg-slate-200 dark:bg-slate-800 rounded-full" />
                          <span className="uppercase">{formatInstitution(student.tingkat)}</span>
                          {student.dormitory && (
                            <>
                              <div className="w-1 h-1 bg-slate-200 dark:bg-slate-800 rounded-full" />
                              <span>Asrama: {student.dormitory}</span>
                            </>
                          )}
                          {student.guruHalaqah && (
                            <>
                              <div className="w-1 h-1 bg-slate-200 dark:bg-slate-800 rounded-full" />
                              <span>Halaqah: {student.guruHalaqah}</span>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                    
                    <div className="flex flex-col items-end gap-2">
                      <div className={cn(
                        "text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full flex items-center gap-1.5",
                        rec.status === 'resolved' ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/60" : "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-100 dark:border-rose-900/60"
                      )}>
                        {rec.status === 'resolved' ? (
                          <>
                            <CheckCircle2 className="h-3 w-3" />
                            Tuntas
                          </>
                        ) : (
                          <>
                            <Clock className="h-3 w-3 animate-pulse" />
                            Menunggu Tindakan
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 bg-slate-50/50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-4">
                    <span className="text-[9px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none block mb-1">
                      Tindakan Sanksi (Buku Pedoman)
                    </span>
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-200 leading-snug">
                      {rec.description}
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                    <MessageSquareQuote className="h-3.5 w-3.5 text-slate-400" />
                    <span>Arahan / Catatan Kesiswaan / Kepala Sekolah</span>
                  </div>
                  
                  {userRole === 'admin' || userRole === 'super_admin' || userRole === 'kesiswaan' || userRole === 'kepala_sekolah' ? (
                    <div className="flex gap-2 items-start">
                      <Textarea
                        placeholder="Tulis arahan tindakan di sini..."
                        value={editingNotes[rec.id] !== undefined ? editingNotes[rec.id] : (rec.kepalaNote || '')}
                        onChange={(e) => setEditingNotes({ ...editingNotes, [rec.id]: e.target.value })}
                        className="min-h-[70px] text-xs font-bold bg-slate-50/50 dark:bg-slate-900/40 border-slate-100 dark:border-slate-800 rounded-xl focus:bg-white dark:focus:bg-slate-950 transition-all resize-none"
                        disabled={rec.status === 'resolved'}
                      />
                      {rec.status !== 'resolved' && (
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          onClick={() => handleSaveNote(rec.id)}
                          disabled={isSavingNote === rec.id}
                          className="rounded-xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 h-10 w-10 flex-shrink-0"
                        >
                          <Save className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                        </Button>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-50/50 dark:bg-slate-900/40 p-3 rounded-xl border border-slate-100 dark:border-slate-800/60 italic">
                      {rec.kepalaNote || 'Belum ada arahan tindakan.'}
                    </p>
                  )}

                  {rec.status !== 'resolved' && (userRole === 'admin' || userRole === 'super_admin' || userRole === 'kesiswaan' || userRole === 'kepala_sekolah') && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleResolve(rec.id)}
                      disabled={processingId === rec.id}
                      className="w-full bg-[#067A57] hover:bg-[#045c41] text-white font-bold rounded-xl text-xs py-2.5 shadow-sm mt-2"
                    >
                      Tandai Selesai / Tuntas
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
