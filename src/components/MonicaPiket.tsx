import React, { useState, useMemo } from "react";
import { Camera, Plus, Check, MessageCircle, Pencil, Trash2, X, Search, Cloud, Send, LogIn, ShieldAlert, CheckCircle2, AlertCircle, XCircle, ChevronLeft, ChevronRight } from "lucide-react";
import { G, GL, CARD, BG, BORDER, TEXT, MUTED, OK, WARN, DANGER, A, CAT, PRAYER_MAP, AREAS, SHADOW, cardStyle, btnStyle, badgeStyle, rowStyle, sbStyle, inpStyle, lblStyle, TODAY, TODAY_H } from "@/utils/monicaShared";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { PedomanService, defaultPedomanData } from "@/services/pedomanService";

interface PiketProps {
  piketTab: string;
  setPiketTab: (t: string) => void;
  areas: any[];
  setAreas: (v: any) => void;
  violations: any[];
  setViolations: (v: any) => void;
  showVioForm: boolean;
  setShowVioForm: (s: boolean) => void;
  vioForm: any;
  setVioForm: (v: any) => void;
  prayerState: any;
  setPrayerState: (v: any) => void;
  prayerTimes: any;
  prayerLoading: boolean;
  prayerLoc: string;
  toggleClean: (aid: any, it: string, status: 'yes' | 'partial' | 'no') => void;
  handlePhoto: (aid: any, e: any) => void;
  photoLoading: number | null;
  fmt: (d: Date) => string;
  masterSantri: any[];
  totalSantri: number;
  addAreaNote: (aid: any, txt: string) => void;
  activeUserId: string | null;
  masterGuru: any[];
  guruHariIni: any[];
  isAdmin:boolean;
  vioTypes?: any[];
  setTab: (t: string) => void;
  pedomanData?: any;
  allowedTabs?: string[];
}

export const Piket: React.FC<PiketProps> = (props) => {
  const { piketTab, setPiketTab, activeUserId, masterGuru, vioTypes = [], setTab } = props;
  
  // Find user by ID or Name (fallback for heterogenous data sources)
  const activeUser = useMemo(() => {
    if (!activeUserId) return null;
    const matchById = masterGuru.find(g => String(g.id) === String(activeUserId));
    if (matchById) return matchById;
    
    // Fallback: If UID doesn't match roster ID but user is logged in
    // This allows logged in users who aren't in the roster yet to still see their presence hint
    return null;
  }, [activeUserId, masterGuru]);

  return (
    <div style={{animation: "fadeIn .3s ease-out", paddingBottom: 100}}>
      {/* Indikasi Piket Utama */}
      <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 20}}>
         {[
            {
              lb: "Kebersihan", 
              val: `${Math.round(props.areas.reduce((s:number, a:any) => {
                const res = a.results || {};
                const areaScore = a.items.reduce((as:number, it:string) => {
                   if (res[it] === 'yes') return as + 1;
                   if (res[it] === 'partial') return as + 0.5;
                   return as;
                }, 0);
                return s + (areaScore / a.items.length);
              }, 0) / props.areas.length * 100)}%`, 
              icon: "🧹", bg: G
            },
            {lb: "Jamaah", val: `${Math.round(props.prayerState?.reduce((s:number, p:any) => s + (p.jamaah || 0), 0) / (props.totalSantri * 5) * 100 || 0)}%`, icon: "🕌", bg: "#2563EB"}
         ].map(s => (
          <div key={s.lb} style={{
            ...cardStyle, 
            padding: "16px 10px", 
            marginBottom: 0, 
            textAlign: "center", 
            background: "#fff",
            borderBottom: `4px solid ${s.bg}33`
          }}>
            <div style={{fontSize: 20, marginBottom: 4}}>{s.icon}</div>
            <div style={{fontSize: 16, fontWeight: 900, color: TEXT}}>{s.val}</div>
            <div style={{fontSize: 8, fontWeight: 900, color: MUTED, marginTop: 4, textTransform: "uppercase", letterSpacing: 0.5}}>{s.lb}</div>
          </div>
         ))}
      </div>

      {/* Info Petugas */}
      <div style={{...rowStyle, justifyContent: "center", marginBottom: 15, opacity: 0.8}}>
         <div style={{fontSize: 10, fontWeight: 900, color: activeUser ? G : WARN, background: (activeUser ? G : WARN)+"12", padding: "6px 14px", borderRadius: 20, border: `1px dashed ${activeUser ? G : WARN}44`}}>
            📋 Petugas: {activeUser ? activeUser.nama : "(Belum Teridentifikasi)"}
         </div>
      </div>

      <div style={{margin: "0 0 20px"}}>
        <div className="no-scrollbar" style={{display: "flex", overflowX: "auto", gap: 8, paddingBottom: 10, marginBottom: 10, scrollSnapType: "x mandatory", WebkitOverflowScrolling: "touch"}}>
          {[
            ["kebersihan", "🧹 Umum"], 
            ["kbm", "🧹 Kelas"],
            ["sambut", "👔 Sambut"],
            ["sholat", "🕌 Sholat"]
          ].filter(([id]) => !props.allowedTabs || props.allowedTabs.includes(id)).map(([id, lb]) => (
            <button key={id} onClick={() => setPiketTab(id)}
              style={{
                ...btnStyle(piketTab === id ? G : CARD, piketTab === id ? "#fff" : MUTED, "8px 20px"), 
                borderRadius: 25, 
                fontSize: 11, 
                border: `1.5px solid ${piketTab === id ? G : BORDER}`,
                whiteSpace: "nowrap",
                flexShrink: 0,
                scrollSnapAlign: "start",
                boxShadow: piketTab === id ? "0 4px 12px rgba(16,78,45,0.2)" : "none"
              }}>
              {lb}
            </button>
          ))}
        </div>
      </div>

      {/* ── SECURITY OVERLAY (LOCK) ── */}
      {!activeUserId && !props.isAdmin && (
        <div style={{
          position: "fixed", top: 120, left: 15, right: 15, bottom: 90,
          background: "rgba(255,255,255,0.7)", 
          backdropFilter: "blur(4px)",
          zIndex: 200, borderRadius: 24,
          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
          padding: 30, textAlign: "center", border: `2px dashed ${G}33`
        }}>
           <div style={{width: 80, height: 80, background: G+"11", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 20}}>
              <ShieldAlert size={40} color={G} />
           </div>
           <div style={{fontSize: 18, fontWeight: 900, color: TEXT, marginBottom: 8}}>Halaman Terkunci</div>
           <div style={{fontSize: 13, color: MUTED, lineHeight: 1.6, marginBottom: 24}}>
              Afwan, sistem butuh <b>Identititas Petugas</b> yang sah untuk mencatat tugas & laporan.
           </div>
           <button onClick={() => setTab("absensi")} style={{...btnStyle(G, "#fff", "16px"), padding: "16px 24px", borderRadius: 16, fontWeight: 900, boxShadow: `0 10px 25px ${G}44`}}>
              🔑 Identifikasi Diri via PIN
           </button>
        </div>
      )}

      {piketTab === "kebersihan" && <Kebersihan areas={props.areas.filter(a => {
        if (a.type === 'kbm' || a.type === 'sambut') return false;
        const nameL = String(a.name).toLowerCase();
        if (nameL.includes('kelas') && !nameL.includes('wc')) return false;
        return true;
      })} toggleClean={props.toggleClean} handlePhoto={props.handlePhoto} photoLoading={props.photoLoading} addAreaNote={props.addAreaNote} activeUserId={props.activeUserId} isAdmin={props.isAdmin} />}
      {piketTab === "kbm" && <Kebersihan areas={props.areas.filter(a => {
        if (a.type === 'kbm') return true;
        const nameL = String(a.name).toLowerCase();
        if (nameL.includes('kelas') && !nameL.includes('wc')) return true;
        return false;
      })} showTabs={true} toggleClean={props.toggleClean} handlePhoto={props.handlePhoto} photoLoading={props.photoLoading} addAreaNote={props.addAreaNote} activeUserId={props.activeUserId} isAdmin={props.isAdmin} />}
      {piketTab === "sambut" && <SambutIndividualQuick masterSantri={props.masterSantri} activeUserId={props.activeUserId} masterGuru={props.masterGuru} fmt={props.fmt} setViolations={props.setViolations} vioTypes={vioTypes} />}
      {piketTab === "sholat" && <Sholat 
        prayerState={props.prayerState} 
        setPrayerState={props.setPrayerState} 
        prayerTimes={props.prayerTimes} 
        prayerLoading={props.prayerLoading} 
        prayerLoc={props.prayerLoc} 
        totalSantri={props.totalSantri} 
        activeUserId={props.activeUserId} 
        isAdmin={props.isAdmin}
        masterSantri={props.masterSantri}
        setViolations={props.setViolations}
        pedomanData={props.pedomanData}
        fmt={props.fmt}
        masterGuru={props.masterGuru}
        violations={props.violations}
      />}
    </div>
  );
};

const Kebersihan = ({ areas, toggleClean, handlePhoto, photoLoading, addAreaNote, activeUserId, isAdmin, showTabs }: any) => {
  const { toast } = useToast();
  const [currIdx, setCurrIdx] = useState(0);
  const [isSavingLocal, setIsSavingLocal] = useState(false);
  const area = areas[currIdx];

  const checkAllowed = () => {
    if (isAdmin) return true;
    if (!activeUserId) {
      toast({
        title: "Identifikasi diri diperlukan",
        description: "Mohon identifikasi diri terlebih dahulu via login atau absen.",
        variant: "destructive",
      });
      return false;
    }
    return true;
  };

  if (!area) return <div style={{padding: 20, textAlign: "center", color: MUTED}}>Tidak ada area untuk diperiksa.</div>;

  const results = area.results || {};
  const score = area.items.reduce((s: number, it: string) => {
     if (results[it] === 'yes') return s + 1;
     if (results[it] === 'partial') return s + 0.5;
     return s;
  }, 0);
  const totalItems = area.items.length;
  // Count how many items have been answered (any status)
  const answeredCount = area.items.filter((it: string) => results[it]).length;

  return (
    <div style={{animation: "slideInLeft .3s"}}>
      {showTabs && areas.length > 1 && (
        <div style={{
          display: "flex", overflowX: "auto", gap: 12, marginBottom: 16, 
          paddingBottom: 8, scrollbarWidth: "none", msOverflowStyle: "none"
        }} className="hide-scrollbar">
          {areas.map((a: any, idx: number) => (
            <button
              key={a.id}
              onClick={() => setCurrIdx(idx)}
              style={{
                padding: "10px 16px", borderRadius: 14, fontSize: 13, fontWeight: 800,
                whiteSpace: "nowrap", transition: "all 0.2s",
                background: currIdx === idx ? OK : "#fff",
                color: currIdx === idx ? "#fff" : TEXT,
                border: `1.5px solid ${currIdx === idx ? OK : BORDER + "44"}`,
                display: "flex", alignItems: "center", gap: 8,
                boxShadow: currIdx === idx ? `0 4px 12px ${OK}44` : "none"
              }}
            >
              <span>{a.icon}</span>
              {a.name}
            </button>
          ))}
        </div>
      )}

      <div style={{...cardStyle, padding: "24px 20px", background: "#fff", borderLeft: `8px solid ${OK}`, borderRadius: 24}}>
        <div style={{...sbStyle, marginBottom: 4, alignItems: "flex-start"}}>
           <div>
             <h2 style={{fontSize: 18, fontWeight: 900, color: OK}}>{area.name}</h2>
             <p style={{fontSize: 12, color: MUTED, marginTop: 6}}>Selesaikan checklist indikator di bawah.</p>
           </div>
           <div style={{
             background: OK + "15", color: OK, padding: "6px 14px", borderRadius: 20, 
             fontSize: 13, fontWeight: 900
           }}>
             {score} / {totalItems}
           </div>
        </div>

        <div style={{display: "flex", flexDirection: "column", gap: 20, marginTop: 24}}>
          {area.items.map((it: string) => (
             <div key={it} style={{borderBottom: `1px solid ${BORDER}22`, paddingBottom: 20}}>
                <div style={{fontSize: 14, fontWeight: 800, color: TEXT, marginBottom: 12}}>{it}</div>
                <div style={{display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8}}>
                   {[
                     {id: 'yes', lb: 'Ya', icon: <CheckCircle2 size={16} />, c: OK, pts: 1},
                     {id: 'partial', lb: 'Sebagian', icon: <AlertCircle size={16} />, c: "#D97706", pts: 0.5},
                     {id: 'no', lb: 'Tidak', icon: <XCircle size={16} />, c: DANGER, pts: 0}
                   ].map(opt => (
                     <button 
                       key={opt.id}
                       onClick={() => { if(checkAllowed()) toggleClean(area.id, it, opt.id as any); }} 
                       style={{
                         background: results[it] === opt.id ? opt.c : "#fff",
                         color: results[it] === opt.id ? "#fff" : opt.c,
                         border: `1px solid ${results[it] === opt.id ? opt.c : opt.c + "55"}`,
                         borderRadius: 16, padding: "10px 4px", fontSize: 13, fontWeight: 800,
                         display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6,
                         opacity: (results[it] && results[it] !== opt.id) ? 0.6 : 1,
                         cursor: "pointer",
                         transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
                         boxShadow: results[it] === opt.id ? `0 4px 12px ${opt.c}44` : "none"
                       }}>
                       <div style={{display: "flex", alignItems: "center", gap: 6}}>
                         {opt.icon}
                         {opt.lb}
                       </div>
                       <div style={{fontSize: 10, fontWeight: 800, opacity: results[it] === opt.id ? 0.9 : 0.7}}>
                         {opt.pts} Poin
                       </div>
                     </button>
                   ))}
                </div>
             </div>
          ))}
        </div>

        {/* Progress Footer / Pagination */}
        <div style={{...sbStyle, marginTop: 12, paddingTop: 20, alignItems: "center"}}>
            {currIdx > 0 ? (
               <button 
                 onClick={() => setCurrIdx(currIdx - 1)}
                 style={{fontSize: 14, fontWeight: 900, color: "#114227", background: "transparent", border: "none", display: "flex", alignItems: "center", gap: 4}}
               >
                 ← SEBELUMNYA
               </button>
            ) : <div style={{width: 100}} />}

            <div style={{fontSize: 13, fontWeight: 900, color: "#444"}}>
               {currIdx + 1} / {areas.length}
            </div>

            {currIdx < areas.length - 1 ? (
               <button 
                 onClick={() => setCurrIdx(currIdx + 1)}
                 style={{fontSize: 14, fontWeight: 900, color: "#114227", background: "transparent", border: "none", display: "flex", alignItems: "center", gap: 4}}
               >
                 BERIKUTNYA →
               </button>
            ) : (
                 <Button 
                   disabled={isSavingLocal}
                   onClick={async () => {
                     if (answeredCount < totalItems) {
                       toast({ 
                         title: "Laporan Belum Lengkap", 
                         description: `Ada ${totalItems - answeredCount} indikator yang belum diperiksa di area ${area.name}.`,
                         variant: "destructive"
                       });
                     } else {
                       setIsSavingLocal(true);
                       // Beri feedback visual selama 800ms
                       await new Promise(r => setTimeout(r, 800));
                       
                       toast({ 
                         title: "✅ Laporan Tersimpan", 
                         description: `Checklist ${area.name} telah berhasil dicatat. Syukron!`,
                         variant: "success"
                       });
                       setIsSavingLocal(false);
                       if (currIdx < areas.length - 1) setCurrIdx(currIdx + 1);
                     }
                   }}
                   className={answeredCount < totalItems ? "bg-gray-500 hover:bg-gray-600" : "bg-[#114227] hover:bg-[#0a2f1b]"}
                   style={{
                     color: "white", 
                     padding: "12px 18px", 
                     borderRadius: 12, 
                     fontSize: 13, 
                     fontWeight: 900, 
                     border: "none", 
                     transition: "all .3s",
                     height: "auto"
                   }}
                 >
                   {isSavingLocal ? "MENYIMPAN..." : (answeredCount < totalItems ? "BELUM LENGKAP" : "SELESAI & SIMPAN")}
                 </Button>
            )}
        </div>
      </div>
    </div>
  );
};

const SambutIndividualQuick = ({ masterSantri, activeUserId, masterGuru, fmt, setViolations, vioTypes = [] }: any) => {
   const { toast } = useToast();
   const [selSantri, setSelSantri] = useState<any>(null);
   const [quickNote, setQuickNote] = useState("");
   const [activeCat, setActiveCat] = useState<string | null>(null);

   const checkAllowed = () => { if (!activeUserId) { toast({ title: "Mohon identifikasi diri terlebih dahulu", variant: "destructive" }); return false; } return true; };
   const norm = (s: any) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
   const vioByName = new Map<string, any>((vioTypes || []).map((vt: any) => [norm(vt.name), vt]));
   const resolveVio = (name: string, points: number, fallbackIcon: string, fallbackKat = "ringan") => {
      const vt = vioByName.get(norm(name));
      return {
         n: name,
         p: Number(vt?.points ?? points) || 0,
         icon: String(vt?.icon || fallbackIcon || "⚠️"),
         kat: String(vt?.kat || fallbackKat || "ringan")
      };
   };
   
   const CAT_MODS: any = {
      tardy: { 
         lb: "⏰ TELAT", c: DANGER, icon: "⏰",
         items: [
            resolveVio("Terlambat 5 Menit", 1, "⏰"),
            resolveVio("Terlambat 10 Menit", 2, "⏰"),
            resolveVio("Terlambat 15 Menit", 3, "⏰"),
            resolveVio("Terlambat >15 Menit", 5, "⏰")
         ]
      },
      attr: { 
         lb: "👔 ATRIBUT", c: WARN, icon: "👔",
         items: [
            resolveVio("Tanpa Peci", 2, "👔"),
            resolveVio("Tidak Pakai Sepatu", 2, "👔"),
            resolveVio("Tidak Pakai Kaos Kaki", 2, "👔"),
            resolveVio("Seragam Salah", 1, "👔"),
            resolveVio("Baju Tidak Rapi", 1, "👔")
         ]
      },
      hair: { 
         lb: "✂️ RAMBUT", c: MUTED, icon: "✂️",
         items: [
            resolveVio("Rambut Gondrong", 3, "✂️"),
            resolveVio("Cukuran Tidak Rapi", 3, "✂️"),
            resolveVio("Rambut Ghoza", 5, "✂️")
         ]
      }
   };

   const logVio = (it: any) => {
      if(!selSantri || !checkAllowed()) return;
      const reporter = masterGuru.find((mg:any) => String(mg.id) === String(activeUserId))?.nama || "Admin";
      const points = Number(it?.p || 0) || 0;
      const icon = String(it?.icon || "⚠️");
      const kat = String(it?.kat || "ringan");
      const name = String(it?.n || "").trim();
      const rep = { 
         id: Date.now(), 
         name: selSantri.nama, 
         kelas: selSantri.kelas, 
         desc: name + (quickNote ? ` (${quickNote})` : ""), 
         kat, 
         points, 
         icon, 
         time: fmt(new Date()), 
         reportedBy: reporter 
      };
      setViolations(rep);
      setSelSantri(null); 
      setQuickNote("");
      setActiveCat(null);
      toast({ title: "Pelanggaran tercatat", description: `${name} untuk ${selSantri.nama}`, variant: "success" });
   };

   return (
      <div style={{...cardStyle, overflow: "visible"}} className="card-hover">
         <div style={{fontSize: 16, fontWeight: 900, marginBottom: 12, color: TEXT}}>👔 Piket Sambut (Kedisiplinan)</div>
         <div style={{fontSize: 11, color: MUTED, marginBottom: 16, lineHeight: 1.5}}>Pilih santri untuk mencatat pelanggaraan atribut atau keterlambatan pagi ini secara cepat.</div>
         
         <label style={lblStyle}>Cari Nama Santri</label>
         <SantriSearch masterSantri={masterSantri} value={selSantri?.nama} onSelect={setSelSantri} />
         
         {selSantri && (
            <div style={{marginTop: 15, animation: "popIn .3s ease-out"}}>
               <div style={{background: G+"08", padding: 15, borderRadius: 20, marginBottom: 15, border: `1.5px solid ${G}11`}}>
                  <div style={{fontSize: 15, fontWeight: 900, color: TEXT}}>{selSantri.nama}</div>
                  <div style={{fontSize: 11, color: MUTED, fontWeight: 700}}>Santri Kelas {selSantri.kelas}</div>
               </div>

               <div style={{display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 15}}>
                  {Object.keys(CAT_MODS).map(k => (
                     <button key={k} onClick={() => setActiveCat(activeCat === k ? null : k)} 
                        style={{...btnStyle(activeCat === k ? CAT_MODS[k].c : BG, activeCat === k ? "#fff" : MUTED, "10px"), fontSize: 10, fontWeight: 900, borderRadius: 14, border: `1px solid ${activeCat === k ? CAT_MODS[k].c : BORDER}44`}}>
                        {CAT_MODS[k].lb}
                     </button>
                  ))}
               </div>

               {activeCat && (
                  <div style={{background: BG, padding: 12, borderRadius: 18, marginBottom: 15, animation: "fadeIn .2s ease-out"}}>
                     <div style={{fontSize: 10, fontWeight: 900, color: MUTED, marginBottom: 10, textTransform: "uppercase"}}>Pilih Detail {CAT_MODS[activeCat].icon}:</div>
                     <div style={{display: "flex", flexDirection: "column", gap: 6}}>
                        {CAT_MODS[activeCat].items.map((it:any) => (
                           <button key={it.n} onClick={() => logVio(it)} 
                              style={{...btnStyle("#fff", TEXT, "10px 14px"), border: `1px solid ${BORDER}66`, borderRadius: 12, fontSize: 11, fontWeight: 700, justifyContent: "space-between"}}>
                              <span>{it.n}</span>
                              <span style={{fontSize: 10, color: G}}>+{it.p}pt</span>
                           </button>
                        ))}
                     </div>
                  </div>
               )}

               <label style={lblStyle}>Catatan / Keterangan Tambahan (Opsional)</label>
               <input 
                  value={quickNote} 
                  onChange={e => setQuickNote(e.target.value)} 
                  placeholder="Ketik keterangan tambahan jika ada..." 
                  style={{...inpStyle, marginBottom: 15, background: "#fff"}} 
               />

               <button onClick={() => { setSelSantri(null); setQuickNote(""); setActiveCat(null); }} style={{width: "100%", background: "none", border: "none", color: MUTED, fontSize: 11, fontWeight: 700}}>Batal</button>
            </div>
         )}
      </div>
   );
};

const Sholat = ({ prayerState, setPrayerState, prayerTimes, prayerLoc, totalSantri, activeUserId, isAdmin, masterSantri, setViolations, pedomanData, fmt, masterGuru, violations = [] }: any) => {
  const { toast } = useToast();
  const [selSantri, setSelSantri] = useState<any>(null);
  const [quickNote, setQuickNote] = useState("");
  const [vioSearch, setVioSearch] = useState("");
  
  const checkAllowed = () => { if (isAdmin) return true; if (!activeUserId) { toast({ title: "Mohon identifikasi diri terlebih dahulu", variant: "destructive" }); return false; } return true; };

  // Parse Sholat violations from Pedoman
  const sholatViolations = useMemo(() => {
    const parseFromData = (data: any) => {
      if (!data?.bab) return [];
      const bab5 = data.bab.find((b: any) => b.id === 'bab5' || b.judul.toLowerCase().includes('poin'));
      if (!bab5) return [];
      const pasalSholat = bab5.pasal.find((p: any) => p.id === 'bab5-sholat' || p.judul.toLowerCase().includes('sholat'));
      if (!pasalSholat) return [];
      
      return pasalSholat.isi.map((line: string, idx: number) => {
         const match = line.match(/^(.+?)(?:\s*[→\-\=]>\s*|\s+)(\d+)/);
         if (match) {
           return {
             id: `sholat-${idx}`,
             n: match[1].trim(),
             p: parseInt(match[2]),
             icon: "Masjid",
             kat: "sholat"
           };
         }
         return null;
      }).filter(Boolean);
    };

    const cloudVios = parseFromData(pedomanData);
    // If cloud data is missing sholat category, fallback to defaultPedomanData
    if (cloudVios.length === 0) {
       return parseFromData(defaultPedomanData);
    }
    return cloudVios;
  }, [pedomanData]);

  const filteredVios = useMemo(() => {
    if (!vioSearch) return sholatViolations;
    const kw = vioSearch.toLowerCase().split(/\s+/).filter(k => k.length > 0);
    return sholatViolations.filter((v: any) => {
       const name = v.n.toLowerCase();
       return kw.every(k => name.includes(k));
    });
  }, [sholatViolations, vioSearch]);

  const logVio = (it: any) => {
    if(!selSantri || !checkAllowed()) return;
    const reporter = masterGuru.find((mg:any) => String(mg.id) === String(activeUserId))?.nama || "Admin";
    const rep = { 
       id: Date.now(), 
       name: selSantri.nama, 
       kelas: selSantri.kelas, 
       desc: it.n + (quickNote ? ` (${quickNote})` : ""), 
       kat: it.kat, 
       points: it.p, 
       icon: it.icon, 
       time: fmt(new Date()), 
       reportedBy: reporter 
    };
    setViolations(rep);
    setSelSantri(null); 
    setQuickNote("");
    toast({ title: "Pelanggaran tercatat", description: `${it.n} untuk ${selSantri.nama}`, variant: "success" });
  };

  const recentSholatVios = useMemo(() => {
     return [...violations].reverse().filter(v => v.kat === 'sholat').slice(0, 5);
  }, [violations]);

  return (
    <div style={{animation: "slideInRight .3s"}}>
      {/* ── SECTION 1: CATAT INDIVIDU (NOW ON TOP) ── */}
      <div style={{...cardStyle, overflow: "visible", borderLeft: `8px solid ${G}`, marginBottom: 25}}>
         <div style={{fontSize: 15, fontWeight: 900, marginBottom: 4, color: TEXT}}>🕌 Catat Pelanggaran Individu</div>
         <div style={{fontSize: 10, color: MUTED, marginBottom: 16}}>Pilih santri untuk mencatat pelanggaran di masjid.</div>
         
         <label style={lblStyle}>Cari Nama Santri</label>
         <SantriSearch masterSantri={masterSantri} value={selSantri?.nama} onSelect={setSelSantri} />

         {selSantri && (
            <div style={{marginTop: 15, animation: "popIn .3s ease-out"}}>
               <div style={{background: G+"08", padding: "12px 16px", borderRadius: 16, marginBottom: 15, border: `1px solid ${G}15`}}>
                  <div style={{fontSize: 14, fontWeight: 900, color: TEXT}}>{selSantri.nama}</div>
                  <div style={{fontSize: 10, color: MUTED, fontWeight: 700}}>Kelas {selSantri.kelas}</div>
               </div>

               <div style={{...sbStyle, marginBottom: 10}}>
                  <div style={{fontSize: 10, fontWeight: 900, color: MUTED, textTransform: "uppercase"}}>Pilih Jenis Pelanggaran:</div>
                  <div style={{position: "relative", width: "50%"}}>
                    <input 
                      value={vioSearch} 
                      onChange={e => setVioSearch(e.target.value)} 
                      placeholder="Cari jenis..." 
                      style={{...inpStyle, padding: "4px 8px", fontSize: 10, height: 26, background: BG}} 
                    />
                    {vioSearch && (
                      <button onClick={() => setVioSearch("")} style={{position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", border: "none", background: "none", color: MUTED, fontSize: 12}}>×</button>
                    )}
                  </div>
               </div>

               <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 15, maxHeight: 200, overflowY: "auto", padding: "2px"}} className="no-scrollbar">
                  {vioSearch ? (
                    <>
                      {filteredVios.map((it: any) => (
                         <button key={it.id} onClick={() => logVio(it)} 
                            style={{...btnStyle("#fff", TEXT, "10px 12px"), border: `1px solid ${BORDER}66`, borderRadius: 12, fontSize: 10, fontWeight: 700, textAlign: "left", display: "flex", justifyContent: "space-between", alignItems: "center"}}>
                            <span style={{flex: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", marginRight: 4}}>{it.n}</span>
                            <span style={{fontSize: 9, color: DANGER, flexShrink: 0}}>{it.p}p</span>
                         </button>
                      ))}
                      {filteredVios.length === 0 && (
                        <div style={{gridColumn: "span 2", textAlign: "center", padding: 20, fontSize: 11, color: MUTED, fontStyle: "italic"}}>Pelanggaran tidak ditemukan...</div>
                      )}
                    </>
                  ) : (
                    <div style={{gridColumn: "span 2", textAlign: "center", padding: 20, fontSize: 11, color: MUTED, fontStyle: "italic"}}>
                      Ketik kata kunci (misal: "telat", "hp", "tilawah") untuk mencari jenis pelanggaran...
                    </div>
                  )}
               </div>

               <label style={lblStyle}>Catatan (Opsional)</label>
               <input 
                  value={quickNote} 
                  onChange={e => setQuickNote(e.target.value)} 
                  placeholder="Ketik catatan..." 
                  style={{...inpStyle, marginBottom: 15, background: "#fff", height: 40}} 
               />

               <button onClick={() => { setSelSantri(null); setQuickNote(""); setVioSearch(""); }} style={{width: "100%", background: "none", border: "none", color: MUTED, fontSize: 11, fontWeight: 700}}>Batal</button>
            </div>
         )}
      </div>

      {/* ── SECTION 2: STATISTIK JAMAAH ── */}
      <div style={{fontSize: 10, fontWeight: 900, color: MUTED, marginBottom: 12, letterSpacing: 1}}>STATISTIK JAMAAH</div>
      <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 30}}>
        {PRAYER_MAP.map(p => {
          const state = prayerState?.find((s: any) => s.id === p.key) || { jamaah: 0, masbuk: 0 };
          return (
            <div key={p.key} style={{...cardStyle, marginBottom: 0, padding: 15, border: `1px solid ${BORDER}44`}}>
               <div style={{...sbStyle, marginBottom: 10}}>
                  <div style={rowStyle}><div style={{fontSize: 18}}>{p.icon}</div><div style={{fontSize: 12, fontWeight: 900}}>{p.name}</div></div>
                  <div style={{fontSize: 9, fontWeight: 800, color: G}}>{p.ar}</div>
               </div>
               <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8}}>
                  <div style={{background: BG, padding: "8px 6px", borderRadius: 10, textAlign: "center"}}>
                     <div style={{fontSize: 7, color: MUTED, marginBottom: 2}}>JAMAAH</div>
                     <input type="number" value={state.jamaah} onChange={e => { if(checkAllowed()) {
                        const newS = [...(prayerState || [])]; 
                        const idx = newS.findIndex(x => x.id === p.key);
                        if(idx > -1) newS[idx].jamaah = parseInt(e.target.value) || 0;
                        else newS.push({id: p.key, jamaah: parseInt(e.target.value) || 0, masbuk: 0});
                        setPrayerState(newS);
                     }}} style={{background: "none", border: "none", padding: 0, fontSize: 13, fontWeight: 900, color: G, width: "100%", textAlign: "center", outline: "none"}} />
                  </div>
                  <div style={{background: BG, padding: "8px 6px", borderRadius: 10, textAlign: "center"}}>
                     <div style={{fontSize: 7, color: MUTED, marginBottom: 2}}>MASBUK</div>
                     <input type="number" value={state.masbuk} onChange={e => { if(checkAllowed()) {
                        const newS = [...(prayerState || [])]; 
                        const idx = newS.findIndex(x => x.id === p.key);
                        if(idx > -1) newS[idx].masbuk = parseInt(e.target.value) || 0;
                        else newS.push({id: p.key, jamaah: 0, masbuk: parseInt(e.target.value) || 0});
                        setPrayerState(newS);
                     }}} style={{background: "none", border: "none", padding: 0, fontSize: 13, fontWeight: 900, color: WARN, width: "100%", textAlign: "center", outline: "none"}} />
                  </div>
               </div>
            </div>
          );
        })}
      </div>

      {recentSholatVios.length > 0 && (
         <div style={{marginTop: 10}}>
            <div style={{fontSize: 10, fontWeight: 900, color: MUTED, marginBottom: 10, letterSpacing: 1}}>RIWAYAT HARI INI</div>
            <div style={{display: "flex", flexDirection: "column", gap: 8}}>
               {recentSholatVios.map((v: any) => (
                  <div key={v.id} style={{...cardStyle, marginBottom: 0, padding: "12px 15px", display: "flex", alignItems: "center", gap: 12, border: `1px solid ${BORDER}22`}}>
                     <div style={{fontSize: 20}}>🕌</div>
                     <div style={{flex: 1}}>
                        <div style={{fontSize: 12, fontWeight: 900, color: TEXT}}>{v.name}</div>
                        <div style={{fontSize: 10, color: MUTED}}>{v.desc}</div>
                     </div>
                     <div style={{textAlign: "right"}}>
                        <div style={{fontSize: 11, fontWeight: 900, color: DANGER}}>-{v.points}p</div>
                        <div style={{fontSize: 8, color: MUTED}}>{v.time}</div>
                     </div>
                  </div>
               ))}
            </div>
         </div>
      )}
    </div>
  );
};



const SantriSearch = ({ masterSantri, value, onSelect }: any) => {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const filtered = masterSantri
    .filter((s:any) => s.nama.toLowerCase().includes(search.toLowerCase()))
    .sort((a:any, b:any) => {
       const aStart = a.nama.toLowerCase().startsWith(search.toLowerCase());
       const bStart = b.nama.toLowerCase().startsWith(search.toLowerCase());
       if (aStart && !bStart) return -1;
       if (!aStart && bStart) return 1;
       return 0;
     })
    .slice(0, 10);

  return (
    <div style={{ position: "relative", marginBottom: 16 }}>
      <input style={inpStyle} placeholder="Cari santri..." value={open ? search : (value || "")} onChange={e => { setSearch(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} />
      {open && search.length > 0 && (
        <div style={{position: "absolute", top: "100%", left: 0, right: 0, background: "#fff", borderRadius: 16, marginTop: 6, boxShadow: "0 15px 45px rgba(0,0,0,0.15)", zIndex: 1500, border: `1.5px solid ${G}22`, maxHeight: 220, overflowY: "auto", animation: "popIn .2s ease-out"}}>
          {filtered.map((s:any) => (
            <div key={s.id} onClick={() => { onSelect(s); setOpen(false); }} style={{padding: "12px 16px", borderBottom: `1px solid ${BORDER}22`, cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center"}}>
               <div>
                  <div style={{fontSize: 13, fontWeight: 800, color: TEXT}}>{s.nama}</div>
                  <div style={{fontSize: 10, color: G, fontWeight: 700, marginTop: 2, background: G+"11", display: "inline-block", padding: "1px 6px", borderRadius: 4}}>📍 Kelas: {s.kelas}</div>
               </div>
               <div style={{fontSize: 10, color: MUTED, fontWeight: 800}}>PILIH &raquo;</div>
            </div>
          ))}
          {filtered.length === 0 && <div style={{padding: 20, fontSize: 11, color: MUTED, textAlign: "center", fontStyle: "italic"}}>Nama tidak ditemukan...</div>}
        </div>
      )}
    </div>
  );
};
