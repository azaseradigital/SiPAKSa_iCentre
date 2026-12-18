import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldCheck, CheckCircle2, XCircle, Save, ChevronLeft, CheckCheck } from "lucide-react";
// Entri muroqobah ditulis ke Cloudflare D1 (koleksi: muroqobah).
import { ref, push, set } from '@/services/d1/rtdbShim';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { useNotifications } from '@/contexts/NotificationContext';
import { Button } from '@/components/ui/button';
import { AdminDataService, AsramaData } from '@/services/adminDataService';
import { G, BG, BORDER, TEXT, MUTED, OK, WARN, DANGER, cardStyle, btnStyle, badgeStyle, sbStyle, inpStyle, lblStyle } from "@/utils/monicaShared";
import { MuroqobahService } from '@/services/muroqobahService';

export default function MuroqobahPage() {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const { notifyAdmins } = useNotifications();
  
  const [asrama, setAsrama] = useState<string>("");
  const [catIdx, setCatIdx] = useState(0);
  const [checklist, setChecklist] = useState<Record<string, 'yes' | 'no' | 'partial'>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [asramaList, setAsramaList] = useState<AsramaData[]>([]);
  const [dynamicCats, setDynamicCats] = useState<any[]>([]);

  React.useEffect(() => {
    const unsubAsrama = AdminDataService.subscribeToAsrama(setAsramaList);
    const unsubSettings = MuroqobahService.subscribeToSettings(setDynamicCats);
    return () => {
      unsubAsrama();
      unsubSettings();
    };
  }, []);

  // Active user mapping
  const activeUserId = currentUser?.uid;
  const activeUserName = currentUser?.displayName || currentUser?.email || "Admin";

  const currentCat = dynamicCats.length > 0 ? dynamicCats[catIdx] : null;

  const checkAllowed = () => {
    if (!activeUserId) {
      toast({
        title: "⛔ Akses Ditolak",
        description: "Anda harus login untuk mengisi checklist muroqobah.",
        variant: "destructive"
      });
      return false;
    }
    // Bypass the "piket" check as planned
    return true;
  };

  const handleStatus = (item: string, status: 'yes' | 'no' | 'partial') => {
    if (!checkAllowed()) return;
    setChecklist(prev => ({ ...prev, [`${currentCat.id}_${item}`]: status }));
  };

  const handleMarkAllYes = () => {
    if (!checkAllowed() || !currentCat) return;
    setChecklist(prev => {
      const next = { ...prev };
      currentCat.items.forEach((item: string) => {
        next[`${currentCat.id}_${item}`] = 'yes';
      });
      return next;
    });
  };

  const handleSave = async () => {
    if (!asrama) { toast({ title: 'Pilih asrama terlebih dahulu', variant: 'destructive' }); return; }
    if (Object.keys(checklist).length === 0) { toast({ title: 'Isi checklist terlebih dahulu', variant: 'destructive' }); return; }

    setLoading(true);
    
    const totalItems = dynamicCats.reduce((acc, cat) => acc + cat.items.length, 0);
    const score = Object.values(checklist).filter(v => v === 'yes').length;

    // Monica data structure payload
    const data = {
      asrama,
      officerId: activeUserId,
      officerName: activeUserName,
      date: new Date().toISOString().split('T')[0],
      time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      results: checklist,
      notes: notes,
      score: score,
      maxScore: totalItems,
      percentage: totalItems > 0 ? Math.round((score / totalItems) * 100) : 0,
      timestamp: new Date().getTime()
    };

    try {
      const muroqobahRef = ref(null, 'muroqobah');
      const newRef = push(muroqobahRef);
      await set(newRef, data);

      const asramaName = asramaList.find(a => a.id === asrama)?.name ?? asrama;
      const notifType = data.percentage < 70 ? 'warning' : 'success';
      await notifyAdmins(
        `Muroqobah ${asramaName}: ${data.percentage}% (${activeUserName})`,
        notifType,
        '/muroqobah-report'
      );

      toast({
        title: "✅ Sukses",
        description: "Laporan Muroqobah Berhasil Disimpan!"
      });
      
      setChecklist({});
      setNotes({});
      setAsrama("");
      setCatIdx(0);
      setShowSummary(false);
    } catch (e) {
      console.error(e);
      toast({
        title: "⚠️ Gagal",
        description: "Gagal menyimpan ke cloud. Cek koneksi.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  if (!asrama) {
    return (
      <div className="container mx-auto p-4 md:p-8" style={{animation: "fadeIn .3s", maxWidth: '1152px'}}>
        <div style={{...cardStyle, background: `linear-gradient(135deg, ${G}, #1a6d3e)`, color: "#fff", border: "none"}}>
           <div style={sbStyle}>
              <div>
                 <div style={{fontSize: 18, fontWeight: 900}}>Muroqobah Asrama</div>
                 <div style={{fontSize: 11, opacity: 0.8, marginTop: 4, marginBottom: 12}}>Monitoring harian kegiatan & adab santri.</div>
                 {/* Tombol Rekap Laporan */}
                 <Button 
                   variant="secondary" 
                   size="sm" 
                   className="bg-white/20 hover:bg-white/30 text-white border-none h-8 px-4 text-[10px] font-black uppercase"
                   onClick={() => navigate('/muroqobah-report')}
                 >
                   Lihat Rekap Laporan
                 </Button>
              </div>
              <ShieldCheck size={40} opacity={0.3} />
           </div>
        </div>

        <div style={{...lblStyle, marginTop: 20, marginBottom: 12}}>Pilih Asrama yang Akan Diperiksa:</div>
        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12}}>
           {asramaList.map((a: any) => (
             <div key={a.id} onClick={() => setAsrama(a.id)}
               style={{...cardStyle, margin: 0, padding: "20px 16px", textAlign: "center", cursor: "pointer", transition: ".2s"}}>
                <div style={{fontSize: 28, marginBottom: 8}}>🏠</div>
                <div style={{fontSize: 13, fontWeight: 900, color: G}}>{a.name}</div>
                <div style={{fontSize: 9, color: MUTED, marginTop: 4}}>🛡️ {a.musyrif || "Musyrif"}</div>
             </div>
           ))}
        </div>
        <style>{`
          @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        `}</style>
      </div>
    );
  }

  const completedCount = currentCat ? currentCat.items.filter((it: string) => checklist[`${currentCat.id}_${it}`]).length : 0;

  if (!currentCat) {
    return <div className="p-8 text-center">Memuat konfigurasi...</div>;
  }

  return (
    <div className="container mx-auto p-4 md:p-8" style={{animation: "slideInRight .3s", maxWidth: '1152px'}}>
      <div style={{...sbStyle, marginBottom: 16}}>
         <button onClick={() => setAsrama("")} style={{background: BG, border: `1px solid ${BORDER}`, borderRadius: 10, padding: "8px 12px", fontSize: 11, fontWeight: 800, color: MUTED, display: "flex", alignItems: "center", gap: 6}}>
            <ChevronLeft size={16} /> Ganti Asrama
         </button>
         <div style={{textAlign: "right"}}>
            <div style={{fontSize: 14, fontWeight: 900, color: G}}>{asramaList.find(a => a.id === asrama)?.name}</div>
            <div style={{fontSize: 9, color: MUTED, fontWeight: 700}}>Musyrif: <span style={{color: TEXT}}>{asramaList.find(a => a.id === asrama)?.musyrif || "-"}</span></div>
         </div>
      </div>

      {/* Indikasi Kategori - Dashboard Style */}
      <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 20}}>
         {dynamicCats.map(c => {
           const done = c.items.filter(it => checklist[`${c.id}_${it}`]).length;
           const total = c.items.length;
           const pct = total > 0 ? Math.round((done / total) * 100) : 0;
           return (
             <div key={c.id} style={{
               ...cardStyle, margin: 0, padding: "14px 12px", border: "none",
               background: `linear-gradient(135deg, ${c.color}15, ${c.color}25)`,
               borderLeft: `4px solid ${c.color}`
             }}>
                <div style={sbStyle}>
                   <div style={{fontSize: 20}}>{c.icon}</div>
                   <div style={{fontSize: 14, fontWeight: 900, color: c.color}}>{pct}%</div>
                </div>
                <div style={{fontSize: 11, fontWeight: 900, color: TEXT, marginTop: 8}}>{c.name}</div>
                <div style={{fontSize: 8, color: MUTED, marginTop: 2, fontWeight: 700}}>{done}/{total} BERES</div>
             </div>
           );
         })}
      </div>

      {/* Progress Kategori Tabs */}
      <div style={{display: "flex", gap: 8, overflowX: "auto", paddingBottom: 15, marginBottom: 10, paddingLeft: 4, paddingRight: 4, borderBottom: `1px solid ${BORDER}33`}}>
         {dynamicCats.map((c, idx) => {
           const done = c.items.filter(it => checklist[`${c.id}_${it}`]).length;
           const total = c.items.length;
           const isComplete = done === total && total > 0;
           return (
             <div key={c.id} onClick={() => setCatIdx(idx)}
               style={{
                 flexShrink: 0, padding: "8px 14px", borderRadius: 12, cursor: "pointer", transition: ".3s",
                 background: catIdx === idx ? c.color : BG,
                 border: `1.5px solid ${catIdx === idx ? c.color : BORDER+"44"}`,
                 position: "relative"
               }}>
               <div style={{fontSize: 11, fontWeight: 900, color: catIdx === idx ? "#fff" : MUTED, display: "flex", alignItems: "center", gap: 5}}>
                  {c.icon} {c.name}
               </div>
               {done > 0 && !isComplete && (
                 <div style={{
                   position: "absolute", top: -5, right: -5, background: DANGER, 
                   color: "#fff", fontSize: 8, fontWeight: 900, borderRadius: "50%", width: 14, height: 14, 
                   display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid #fff"
                 }}>{done}</div>
               )}
             </div>
           );
         })}
      </div>

      <div style={{...cardStyle, borderLeft: `6px solid ${currentCat.color}`, padding: "20px 16px"}}>
         <div style={{...sbStyle, marginBottom: 18}}>
            <div>
               <div style={{fontSize: 15, fontWeight: 900, color: currentCat.color}}>{currentCat.name}</div>
               <div style={{fontSize: 10, color: MUTED, marginTop: 3}}>Selesaikan checklist indikator di bawah.</div>
            </div>
            <div style={{display: "flex", alignItems: "center", gap: 8}}>
               <button
                 type="button"
                 onClick={handleMarkAllYes}
                 style={{background: `${OK}15`, color: OK, border: `1px solid ${OK}44`, borderRadius: 8, padding: "6px 10px", fontSize: 10, fontWeight: 800, cursor: "pointer", display: "flex", alignItems: "center", gap: 4}}
               >
                 <CheckCheck size={14} /> Ya Semua
               </button>
               <div style={{...badgeStyle(currentCat.color), fontSize: 11, padding: "6px 12px"}}>{completedCount} / {currentCat.items.length}</div>
            </div>
         </div>

         <div style={{display: "flex", flexDirection: "column", gap: 14}}>
            {currentCat.items.map((it: string, i: number) => {
              const status = checklist[`${currentCat.id}_${it}`];
              return (
                <div key={i} style={{paddingBottom: 14, borderBottom: i === currentCat.items.length - 1 ? "none" : `1px solid ${BORDER}44`}}>
                   <div style={{fontSize: 13, fontWeight: 700, color: TEXT, marginBottom: 10, lineHeight: 1.4}}>{it}</div>
                   <div style={{display: "flex", gap: 8}}>
                      <button onClick={() => handleStatus(it, 'yes')}
                        style={{flex: 1, ...btnStyle(status === 'yes' ? OK : "#fff", status === 'yes' ? "#fff" : OK, "10px"), border: `1.5px solid ${status === 'yes' ? OK : OK+"33"}`, boxShadow: "none", fontSize: 11}}>
                         <CheckCircle2 size={16} /> Ya
                      </button>

                      <button onClick={() => handleStatus(it, 'no')}
                        style={{flex: 1, ...btnStyle(status === 'no' ? DANGER : "#fff", status === 'no' ? "#fff" : DANGER, "10px"), border: `1.5px solid ${status === 'no' ? DANGER : DANGER+"33"}`, boxShadow: "none", fontSize: 11}}>
                         <XCircle size={16} /> Tidak
                      </button>
                   </div>
                   {status && (
                     <input 
                       placeholder="Tambah catatan khusus..."
                       value={notes[`${currentCat.id}_${it}`] || ""}
                       onChange={e => setNotes(prev => ({ ...prev, [`${currentCat.id}_${it}`]: e.target.value }))}
                       style={{...inpStyle, marginTop: 10, fontSize: 11, padding: "8px 12px", background: BG, border: "none"}}
                     />
                   )}
                </div>
              );
            })}
         </div>

         <div style={{marginTop: 24, display: "flex", justifyContent: "space-between", alignItems: "center"}}>
            <button 
              onClick={() => setCatIdx(p => Math.max(0, p - 1))}
              disabled={catIdx === 0}
              style={{background: "none", border: "none", color: catIdx === 0 ? MUTED : G, fontWeight: 800, fontSize: 12, cursor: "pointer", opacity: catIdx === 0 ? 0.4 : 1}}> 
              ← SEBELUMNYA 
            </button>
            <div style={{fontSize: 10, color: MUTED, fontWeight: 900}}>{catIdx + 1} / {dynamicCats.length}</div>
            {catIdx < dynamicCats.length - 1 ? (
               <button 
                 onClick={() => setCatIdx(p => p + 1)}
                 style={{background: "none", border: "none", color: G, fontWeight: 900, fontSize: 12, cursor: "pointer"}}> 
                 BERIKUTNYA → 
               </button>
            ) : (
               <button 
                 onClick={() => setShowSummary(true)}
                 style={{...btnStyle(G, "#fff", "10px 20px"), borderRadius: 12, fontSize: 12}}>
                 SELESAI & SIMPAN
               </button>
            )}
         </div>
      </div>

      {showSummary && (
        <div style={{position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 2000, display: "flex", alignItems: "flex-end", justifyContent: "center"}}>
           <div style={{width: "100%", maxWidth: 430, background: "#fff", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: "26px 20px 120px", animation: "slideUp 0.3s"}}>
              <div style={{...sbStyle, marginBottom: 20}}>
                 <div style={{fontSize: 18, fontWeight: 900}}>Ringkasan Laporan</div>
                 <XCircle size={24} color={MUTED} onClick={() => setShowSummary(false)} style={{cursor: "pointer"}} />
              </div>
              <div style={{background: BG, padding: 16, borderRadius: 16, marginBottom: 20}}>
                 <div style={{fontSize: 12, marginBottom: 8}}>Asrama: <b>{asramaList.find(a => a.id === asrama)?.name}</b></div>
                 <div style={{fontSize: 12, marginBottom: 8}}>Total Checklist: <b>{Object.keys(checklist).length} Poin</b></div>
                 <div style={{fontSize: 11, color: MUTED}}>Pastikan semua data sudah benar sebelum dikirim ke cloud.</div>
              </div>
              <button 
                onClick={handleSave}
                disabled={loading}
                style={{...btnStyle(G, "#fff", "16px"), width: "100%", borderRadius: 16, fontWeight: 900, gap: 10}}>
                <Save size={20} /> {loading ? "Sedang Menyimpan..." : "KIRIM KE CLOUD SEKARANG"}
              </button>
           </div>
        </div>
      )}
      <style>{`
        @keyframes slideInRight { from { transform: translateX(20px); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
        @keyframes slideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }
      `}</style>
    </div>
  );
}