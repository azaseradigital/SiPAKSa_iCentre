import React, { useState, useEffect } from "react";
import { Navigation, LogIn, LogOut, CheckCircle2, Clock, MapPin, ShieldCheck } from "lucide-react";
import { G, GL, BG, BORDER, TEXT, MUTED, OK, DANGER, WARN, LOCATIONS, MAX_DIST, cardStyle, btnStyle, badgeStyle, sbStyle, fmt, haversine } from "@/utils/monicaShared";
import { useToast } from '@/components/ui/use-toast';

interface RadarPetugasProps {
  gps: any;
  gpsLoading: boolean;
  getGPS: (cb?: any) => void;
  attendance: Record<string, { waktuCheckIn?: string, waktuCheckOut?: string, in?: string, out?: string }>;
  onAbsen: (attendanceId: string, record: { in: string | null, out: string|null }) => Promise<void>;
  onDeleteAbsen?: (attendanceId: string) => Promise<void>;
  activeUser: any; 
  attendanceTargetId: string | null;
  setAttendanceTargetId: (id: string | null) => void;
  guruHariIni: any[];
  masterGuru: any[];
  isAdmin: boolean;
  /** Sumber roster: cloudflare = /jadwal-piket (D1), rtdb = sistem lama */
  jadwalSource?: 'cloudflare' | 'rtdb' | 'firestore';
}

// Helper: strip "Sync PTK | " or "Tanggal | " prefix from time strings
const cleanTime = (raw?: string | null): string | null => {
  if (!raw) return null;
  return raw.includes('|') ? raw.split('|')[1].trim() : raw;
};

export const RadarPetugas: React.FC<RadarPetugasProps> = ({
  gps, gpsLoading, getGPS, attendance, onAbsen, activeUser,
  attendanceTargetId, setAttendanceTargetId, guruHariIni, masterGuru, isAdmin,
  jadwalSource = 'rtdb',
}) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    getGPS();
    const t = setInterval(() => {
       getGPS();
    }, 30000);
    return () => clearInterval(t);
  }, []);

  const locationData = gps && typeof gps === "object" ? (() => {
    const dists = LOCATIONS.map(loc => ({
      name: loc.name,
      dist: Math.round(haversine(gps.lat, gps.lng, loc.lat, loc.lng))
    }));
    return dists.sort((a, b) => a.dist - b.dist)[0];
  })() : null;

  const dist = locationData?.dist || null;
  const inRange = dist !== null && dist <= MAX_DIST;

  const mySessions = activeUser ? guruHariIni.filter((x: any) => {
    const nameX = (x.nama || "").toLowerCase().replace(/\s/g, '');
    const nameMe = (activeUser.nama || activeUser.name || "").toLowerCase().replace(/\s/g, '');
    return nameX === nameMe || x.jadwalUserId === activeUser.id;
  }) : [];

  const handleAction = async (type: 'in' | 'out') => {
    if (!attendanceTargetId) return;
    
    if (!isAdmin && type === 'in' && (dist === null || dist > 500)) {
       toast({
         title: 'AFWAN: Anda berada di luar jangkauan radius sekolah untuk Absen Masuk.',
         description: 'Mendekatlah ke lokasi sekolah lalu coba lagi.',
         variant: 'destructive',
       });
       return;
    }

    setLoading(true);
    const existing = attendance[attendanceTargetId] || {};
    const record = type === 'in' ? { in: fmt(new Date()), out: null } : { in: (existing.waktuCheckIn || existing.in || ""), out: fmt(new Date()) };
    
    try {
      if (isAdmin) {
         await onAbsen(attendanceTargetId, record);
         setLoading(false);
         return;
      }

      getGPS(async () => {
         try {
           await onAbsen(attendanceTargetId, record);
           setLoading(false);
         } catch (e: any) {
           setLoading(false);
         }
      });
    } catch (e: any) {
       setLoading(false);
    }
  };

  const myRecord = attendanceTargetId ? attendance[attendanceTargetId] : null;

  return (
    <div style={{animation: "fadeIn .3s ease-out"}}>
      {/* 1. RADAR LIST */}
      <div style={{...cardStyle, borderTop: `6px solid ${G}`, marginBottom: 20}}>
        <div style={{...sbStyle, marginBottom: 18}}>
           <div>
              <div style={{fontSize: 15, fontWeight: 900, color: TEXT}}>Radar Pantau Petugas Piket</div>
              <div style={{fontSize: 10, fontWeight: 700, color: MUTED, marginTop: 2}}>Status Kehadiran Real-time</div>
           </div>
           <div style={{display: 'flex', alignItems: 'center', gap: 6}}>
             {jadwalSource === 'cloudflare' && (
               <div style={{...badgeStyle('#ecfdf5'), color: G, fontSize: 7, fontWeight: 900}}>CLOUDFLARE</div>
             )}
             <div style={{...badgeStyle(GL), color: G, fontSize: 8, fontWeight: 900}}>LIVE</div>
           </div>
        </div>
        
        <div style={{display: "flex", flexDirection: "column", gap: 12}}>
           {guruHariIni.length > 0 ? (
              guruHariIni.map((g: any) => {
                 const mg = masterGuru.find(mg => mg.nama === g.nama);
                 const teacherId = mg ? mg.id : g.nama;
                 const nmKey = String(g.nama || "").toLowerCase().trim();
                 
                 // Priority 1: Exact key match (uid_jadwalId)
                 const exactKey = `${teacherId}_${g.id}`;
                 let sessionKey = exactKey;
                 let sessionRecord: any = attendance[exactKey];

                 // Priority 2: Fallback by name — ONLY if no exact key match AND record has checkIn
                 if (!sessionRecord) {
                   const byName = Object.entries(attendance || {}).find(([, a]: [string, any]) => {
                     const aName = (a.nama || a.name || "").toLowerCase().trim();
                     return aName === nmKey && aName !== "" && (a.waktuCheckIn || a.in);
                   });
                   if (byName) {
                     sessionKey = byName[0];
                     sessionRecord = byName[1] as any;
                   }
                 }
                 
                 const cleanJamIn = cleanTime(sessionRecord?.waktuCheckIn || sessionRecord?.in);
                 const cleanJamOut = cleanTime(sessionRecord?.waktuCheckOut || sessionRecord?.out);
                 const isDone = !!cleanJamOut;
                 
                 return (
                   <div 
                     key={g.id} 
                     onClick={() => isAdmin ? setAttendanceTargetId(sessionKey) : undefined}
                     style={{display: "flex", alignItems: "center", gap: 14, paddingBottom: 12, borderBottom: `1px solid ${BORDER}22`, opacity: isDone ? 0.6 : 1, cursor: isAdmin ? 'pointer' : 'default'}}
                   >
                      <div style={{width: 36, height: 36, borderRadius: 12, background: isDone ? "#334155" : (cleanJamIn ? OK+"15" : BG), display: "flex", alignItems: "center", justifyContent: "center", border: `1.5px solid ${isDone ? "#334155" : (cleanJamIn ? OK : BORDER)}44`}}>
                         {isDone ? <ShieldCheck size={18} color="#fff" /> : (cleanJamIn ? <CheckCircle2 size={18} color={OK} strokeWidth={2.5} /> : <Clock size={18} color={MUTED} opacity={0.6} />)}
                      </div>
                      <div style={{flex: 1}}>
                         <div style={{fontSize: 14, fontWeight: 900, color: TEXT}}>{g.nama}</div>
                         <div style={{display: "flex", alignItems: "center", gap: 6, marginTop: 2}}>
                            <div style={{fontSize: 9, color: MUTED, fontWeight: 800, textTransform: "uppercase"}}>{g.jabatan}</div>
                            {g.sesi && <span style={{fontSize: 8, background: G+"10", color: G, padding: "1px 6px", borderRadius: 4, fontWeight: 900}}>{g.sesi.split("(")[0]}</span>}
                         </div>
                      </div>
                      <div style={{textAlign: "right"}}>
                         <div style={{fontSize: 11, fontWeight: 900, color: isDone ? "#475569" : (cleanJamIn ? OK : MUTED)}}>
                            {isDone ? `${cleanJamIn} - ${cleanJamOut}` : (cleanJamIn ? `Masuk: ${cleanJamIn}` : "--:--")}
                         </div>
                      </div>
                   </div>
                 );
              })
           ) : (
              <div style={{textAlign: "center", padding: "20px", color: MUTED, fontSize: 12, background: BG, borderRadius: 16, lineHeight: 1.5}}>
                Tidak ada piket terjadwal hari ini.<br />
                <span style={{fontSize: 10, opacity: 0.85}}>Atur di menu Piket Guru agar muncul di sini.</span>
              </div>
           )}
        </div>
      </div>

      {/* 2. GPS STATUS */}
      <div style={{...cardStyle, padding: 12, background: GL, border: `1.5px solid ${G}15`, marginBottom: 16}}>
         <div style={sbStyle}>
            <div style={{display: "flex", alignItems: "center", gap: 10}}>
               <div style={{width: 34, height: 34, borderRadius: 10, background: inRange ? OK : (gps && typeof gps === "object" ? WARN : DANGER), display: "flex", alignItems: "center", justifyContent: "center"}}>
                  <Navigation size={18} color="#fff" />
               </div>
               <div>
                  <div style={{fontSize: 12, fontWeight: 900, color: G}}>{inRange ? (locationData?.name || "Area Terdeteksi") : (gps === null ? "Scanning Lokasi..." : "Luar Radius Wilayah")}</div>
                  <div style={{fontSize: 9, color: MUTED}}>{gps && typeof gps === "object" ? `Jarak: ${dist} meter dari Pusat` : "Aktifkan GPS"}</div>
               </div>
            </div>
            <button onClick={() => getGPS()} disabled={gpsLoading} style={{background: G, border: "none", borderRadius: 8, width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center"}}>
               <MapPin size={16} color="#fff" />
            </button>
         </div>
      </div>

       {/* 3. YOUR SESSION / ABSEN PANEL */}
       <div style={cardStyle}>
         {!attendanceTargetId ? (
           <>
              <div style={{...sbStyle, marginBottom: 10}}>
                 <div style={{fontSize: 11, fontWeight: 900, color: TEXT}}>Sesi Bertugas Antum</div>
                 <span style={{fontSize: 7, color: G, fontWeight: 900, background: G+"11", padding: "2px 6px", borderRadius: 6}}>SiPAKSa Auth</span>
              </div>
              
              <div style={{display: "flex", flexDirection: "column", gap: 8}}>
                 {mySessions.length > 0 ? (
                    mySessions.map((s: any) => {
                        let key = `${activeUser.id}_${s.id}`;
                        const nmKeyMe = String(activeUser.nama || activeUser.name || "").toLowerCase().trim();
                        // Exact key match first, then name fallback
                        let mySessionRecord: any = attendance[key];
                        if (!mySessionRecord && nmKeyMe) {
                          const byNameMe = Object.entries(attendance || {}).find(([, a]: [string, any]) => {
                            const aName = (a.nama || a.name || "").toLowerCase().trim();
                            return aName === nmKeyMe && aName !== "" && (a.waktuCheckIn || a.in);
                          });
                          if (byNameMe) {
                            key = byNameMe[0];
                            mySessionRecord = byNameMe[1] as any;
                          }
                        }
                        const done = !!(mySessionRecord?.waktuCheckOut || mySessionRecord?.out);
                        return (
                          <button 
                             key={s.id} 
                             disabled={done}
                             onClick={() => { setAttendanceTargetId(key); }}
                             style={{
                                ...btnStyle(BG, done ? MUTED : TEXT, "16px"), 
                                width: "100%", borderRadius: 16, 
                                border: done ? `1px solid ${BORDER}` : `1px dashed ${BORDER}`, 
                                justifyContent: "space-between", fontSize: 13, fontWeight: 900, padding: 16,
                                opacity: done ? 0.6 : 1,
                                cursor: done ? "not-allowed" : "pointer"
                             }}
                          >
                             <div style={{display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 4}}>
                                <span>{s.sesi}</span>
                                <span style={{fontSize: 10, color: MUTED}}>{s.jabatan}</span>
                             </div>
                             <div style={{fontSize: 9, background: done ? MUTED : G, color: "#fff", padding: "4px 10px", borderRadius: 8}}>
                                {done ? "SELESAI" : "Mulai Bertugas"}
                             </div>
                          </button>
                        );
                    })
                 ) : (
                    <div style={{textAlign: "center", padding: 10, color: MUTED, fontSize: 11, background: BG, borderRadius: 12}}>
                       Anda tidak memiliki jadwal piket hari ini.
                    </div>
                 )}
              </div>
           </>
         ) : (
          <div style={{background: BG, borderRadius: 14, padding: 14, border: `1px solid ${BORDER}44`}}>
             <div style={{...sbStyle, marginBottom: 10}}>
                <div style={{fontSize: 11, fontWeight: 900, color: G}}>{activeUser?.nama?.toUpperCase()}</div>
                <span style={badgeStyle((myRecord?.waktuCheckOut || myRecord?.out) ? WARN : OK)}>{(myRecord?.waktuCheckOut || myRecord?.out) ? "Tugas Selesai" : "Mulai Bertugas Piket"}</span>
             </div>
             <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12}}>
                <div style={{background: "#fff", padding: 8, borderRadius: 8, border: `1px solid ${BORDER}44`}}>
                   <div style={{fontSize: 8, color: MUTED}}>MULAI PATROLI (IN)</div>
                   <div style={{fontSize: 13, fontWeight: 800, color: G}}>{cleanTime(myRecord?.waktuCheckIn || myRecord?.in) || "--:--"}</div>
                </div>
                <div style={{background: "#fff", padding: 8, borderRadius: 8, border: `1px solid ${BORDER}44`}}>
                   <div style={{fontSize: 8, color: MUTED}}>AKHIR TUGAS (OUT)</div>
                   <div style={{fontSize: 13, fontWeight: 800, color: WARN}}>{cleanTime(myRecord?.waktuCheckOut || myRecord?.out) || "--:--"}</div>
                </div>
             </div>
             
             {!(myRecord?.waktuCheckIn || myRecord?.in) && (
                <button onClick={() => handleAction('in')} disabled={loading} style={{...btnStyle(G, "#fff", "12px"), width: "100%", borderRadius: 12, fontWeight: 900, marginBottom: 8}}>
                   <LogIn size={16} style={{marginRight: 8}}/> {loading ? "Mencatat..." : "Mulai Bertugas (Absen Masuk)"}
                </button>
             )}

             {(myRecord?.waktuCheckIn || myRecord?.in) && !(myRecord?.waktuCheckOut || myRecord?.out) && (
                <button onClick={() => handleAction('out')} disabled={loading} style={{...btnStyle(WARN, "#fff", "10px"), width: "100%", borderRadius: 10, fontWeight: 800}}>
                   <LogOut size={14} style={{marginRight: 6}}/> {loading ? "Mencatat..." : "Selesai Bertugas (Absen Pulang)"}
                </button>
             )}
             
             <div style={{marginTop: 12}}>
                <button onClick={() => setAttendanceTargetId(null)} style={{width: "100%", background: "none", border: `1px solid ${BORDER}`, color: MUTED, fontSize: 9, fontWeight: 800, padding: 8, borderRadius: 8, cursor: "pointer"}}>Tutup & Batalkan Pilihan</button>
             </div>
          </div>
         )}
       </div>
    </div>
  );
};
