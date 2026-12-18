import React, { useState, useEffect, useRef, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { PedomanService, PedomanData, VioTypeParsed } from "@/services/pedomanService";
import { SanctionService } from "@/services/sanctionService";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Edit2, 
  Save, 
  RotateCcw, 
  Plus, 
  Trash2, 
  X,
  FileCheck,
  Zap
} from "lucide-react";
import { useViolationTypes } from "@/hooks/useViolationTypes";
// Riwayat pelanggaran punya tabel + rute D1 sendiri, jadi tidak lewat shim RTDB:
//   baca  -> GET  /api/pelanggaran
//   tulis -> PATCH /api/pelanggaran/{id} (status, dan pointsAppliedAt ke raw_json)
import { studentsApi, pelanggaranApi } from "@/services/sipaksaApi";
import { getStudents, invalidateStudentCache } from "@/services/globalStudentCache";
import { useConfirm } from "@/components/layout";

const THEME = {
  primary: "#1B4332",
  primaryLight: "#2D6A4F",
  accent: "#C9A84C",
  accentLight: "#F0D080",
  danger: "#7B1E1E",
  bg: "#F5F0E8",
  card: "#FFFFFF",
  textDark: "#1A1A1A",
  textMid: "#4A4A4A",
  textLight: "#888888",
  border: "#E0D8CC"
};

// --- COMPONENTS ---

const SplashScreen = ({ data, onEnter }: { data: PedomanData; onEnter: () => void }) => {
  return (
    <div style={{
      minHeight: "calc(100vh - 56px)",
      background: `linear-gradient(165deg, ${THEME.primary} 0%, #0D2B1F 60%, #1a3a2e 100%)`,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      padding: "32px 24px",
      position: "relative",
      overflow: "hidden"
    }}>
      <svg style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", opacity: 0.06, pointerEvents: "none" }} viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice">
        {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
          <g key={i} transform={`translate(${i * 55}, ${i * 90})`}>
            <polygon points="40,0 80,20 80,60 40,80 0,60 0,20" fill="none" stroke="#C9A84C" strokeWidth="0.8" />
            <polygon points="40,10 70,25 70,55 40,70 10,55 10,25" fill="none" stroke="#C9A84C" strokeWidth="0.4" />
          </g>
        ))}
      </svg>

      <div style={{
        width: 90, height: 90, borderRadius: "50%",
        background: `radial-gradient(circle, ${THEME.accent} 0%, #8B6914 100%)`,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: 38, marginBottom: 24,
        boxShadow: `0 0 0 8px rgba(201,168,76,0.15), 0 0 0 16px rgba(201,168,76,0.07)`,
      }} className="animate-pulse">
        🕌
      </div>

      <div style={{ textAlign: "center", marginBottom: 40 }}>
        <div style={{
          fontSize: 11, letterSpacing: 4, color: THEME.accentLight,
          textTransform: "uppercase", marginBottom: 10, opacity: 0.8
        }}>
          {data.subtitle}
        </div>
        <h1 style={{
          color: "#FFFFFF", fontSize: 26, fontWeight: 800,
          margin: "0 0 6px", lineHeight: 1.2, fontFamily: "Georgia, serif"
        }}>
          {data.pesantren.split(' IC-')[0]} IC At-Tauhid<br />Bangka Belitung
        </h1>
        <div style={{
          height: 2, width: 60, background: THEME.accent,
          margin: "14px auto", borderRadius: 2
        }} />
        <p style={{
          color: "rgba(255,255,255,0.65)", fontSize: 13, lineHeight: 1.6,
          maxWidth: 280, margin: "0 auto"
        }}>
          SMPITA · SMAITA · MTA
        </p>
      </div>

      <div style={{
        background: "rgba(255,255,255,0.06)", borderRadius: 16,
        padding: "20px 24px", marginBottom: 40, maxWidth: 320,
        border: "1px solid rgba(201,168,76,0.2)"
      }}>
        <p style={{
          color: "rgba(255,255,255,0.8)", fontSize: 12.5, lineHeight: 1.7,
          fontStyle: "italic", textAlign: "center", margin: 0
        }}>
          "{data.visi}"
        </p>
      </div>

      <button onClick={onEnter} style={{
        background: `linear-gradient(135deg, ${THEME.accent}, #8B6914)`,
        color: "#1A0A00", border: "none", borderRadius: 50,
        padding: "16px 48px", fontSize: 15, fontWeight: 700,
        cursor: "pointer", letterSpacing: 1,
        boxShadow: "0 8px 24px rgba(201,168,76,0.35)",
        transition: "transform 0.15s"
      }} className="hover:scale-105 active:scale-95 transition-all">
        Buka Pedoman →
      </button>
    </div>
  );
};

interface SearchResultItem {
  babId: string;
  babNomor: string;
  babJudul: string;
  pasalId: string;
  pasalJudul: string;
  matchingLines: string[];
}

const HomeScreen = ({ 
  data, 
  onSelectBab, 
  isAdmin, 
  onEditMode 
}: { 
  data: PedomanData; 
  onSelectBab: (id: string, pasalId?: string) => void; 
  isAdmin: boolean;
  onEditMode: () => void;
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);

  const handleSearch = (q: string) => {
    setSearchQuery(q);
    if (q.trim().length < 2) { setSearchResults([]); return; }
    const lq = q.toLowerCase();
    const results: SearchResultItem[] = [];
    data.bab.forEach(bab => {
      bab.pasal.forEach(pasal => {
        const inTitle = pasal.judul.toLowerCase().includes(lq);
        const matchingLines = pasal.isi.filter(i => i.toLowerCase().includes(lq));
        if (inTitle || matchingLines.length > 0) {
          results.push({ 
            babId: bab.id, 
            babNomor: bab.nomor,
            babJudul: bab.judul, 
            pasalId: pasal.id, 
            pasalJudul: pasal.judul,
            matchingLines: matchingLines.slice(0, 3)
          });
        }
      });
    });
    setSearchResults(results.slice(0, 10));
  };

  return (
    <div style={{ minHeight: "calc(100vh - 56px)", background: THEME.bg, paddingBottom: 60 }}>
      <div style={{
        background: `linear-gradient(135deg, ${THEME.primary}, #0D2B1F)`,
        padding: "20px 20px 32px",
        position: "relative"
      }}>
        <div className="max-w-3xl mx-auto relative">
        <div style={{ position: "absolute", top: -20, right: -20, width: 120, height: 120, borderRadius: "50%", background: "rgba(201,168,76,0.08)", pointerEvents: "none" }} />
        
        <button 
          onClick={() => window.history.back()}
          style={{
            background: "rgba(255,255,255,0.15)", border: "none", borderRadius: 10,
            color: "#fff", fontSize: 18, cursor: "pointer", width: 34, height: 34,
            display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 16
          }}
        >←</button>
        
        {isAdmin && (
          <button 
            onClick={onEditMode}
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              background: "rgba(255,255,255,0.1)",
              border: "1px solid rgba(255,255,255,0.2)",
              borderRadius: "50%",
              width: 40,
              height: 40,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "white"
            }}
            className="hover:bg-white/20 transition-all"
          >
            <Edit2 size={18} />
          </button>
        )}

        <div style={{ fontSize: 11, color: THEME.accentLight, letterSpacing: 3, textTransform: "uppercase", marginBottom: 6 }}>{data.subtitle}</div>
        <h1 style={{ color: "#fff", fontSize: 22, fontWeight: 800, margin: "0 0 4px", fontFamily: "Georgia, serif" }}>
          {data.pesantren.split(' IC-')[0]} IC At-Tauhid<br />Bangka Belitung
        </h1>
        <p style={{ color: "rgba(255,255,255,0.5)", fontSize: 12, margin: "0 0 20px" }}>SMPITA · SMAITA · MTA</p>

        <div style={{ position: "relative", zIndex: 50 }}>
          <input
            value={searchQuery}
            onChange={e => handleSearch(e.target.value)}
            placeholder="Cari peraturan, pasal, sanksi, larangan..."
            style={{
              width: "100%", padding: "12px 16px 12px 40px",
              borderRadius: 12, border: "none",
              fontSize: 13.5, background: "rgba(255,255,255,0.12)",
              color: "#fff", outline: "none", boxSizing: "border-box",
              backdropFilter: "blur(8px)"
            }}
          />
          <span style={{ position: "absolute", left: 13, top: "50%", transform: "translateY(-50%)", fontSize: 16 }}>🔍</span>
          {searchQuery && (
            <button onClick={() => { setSearchQuery(""); setSearchResults([]); }}
              style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", color: "rgba(255,255,255,0.6)", fontSize: 18, cursor: "pointer" }}>×</button>
          )}

          {searchResults.length > 0 && (
            <div style={{
              position: "absolute", left: 0, right: 0, top: "calc(100% + 8px)",
              background: "#fff", borderRadius: 14, boxShadow: "0 16px 40px rgba(0,0,0,0.3)",
              zIndex: 100, overflow: "hidden", maxHeight: 380, overflowY: "auto",
              border: `1px solid ${THEME.border}`
            }}>
              <div style={{ 
                padding: "8px 14px", 
                background: "#f8f9fa", 
                borderBottom: `1px solid ${THEME.border}`, 
                fontSize: 11, 
                fontWeight: 700, 
                color: THEME.primary,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center"
              }}>
                <span>HASIL PENCARIAN ({searchResults.length})</span>
                <span style={{ fontSize: 10, color: THEME.textLight, fontWeight: 400 }}>Klik untuk membuka</span>
              </div>
              {searchResults.map((r, i) => (
                <button key={i} onClick={() => { onSelectBab(r.babId, r.pasalId); setSearchQuery(""); setSearchResults([]); }}
                  style={{
                    display: "block", width: "100%", padding: "12px 14px",
                    background: "none", border: "none", textAlign: "left",
                    cursor: "pointer", borderBottom: i < searchResults.length - 1 ? `1px solid ${THEME.border}` : "none",
                    transition: "background 0.15s"
                  }}
                  className="hover:bg-amber-50/70"
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 2 }}>
                    <span style={{ fontSize: 10, background: THEME.primary, color: "#fff", padding: "1px 6px", borderRadius: 4, fontWeight: 700 }}>
                      BAB {r.babNomor}
                    </span>
                    <span style={{ fontSize: 11, color: THEME.primaryLight, fontWeight: 600 }}>
                      {r.babJudul}
                    </span>
                  </div>
                  <div style={{ fontSize: 13.5, color: THEME.textDark, fontWeight: 700, marginTop: 2 }}>
                    {r.pasalJudul}
                  </div>
                  {r.matchingLines && r.matchingLines.length > 0 && (
                    <div style={{ marginTop: 5, display: "flex", flexDirection: "column", gap: 3 }}>
                      {r.matchingLines.map((line, idx) => (
                        <div key={idx} style={{ fontSize: 11.5, color: THEME.textMid, background: "#f5f0e8", padding: "4px 8px", borderRadius: 6, lineHeight: 1.4 }}>
                          {line}
                        </div>
                      ))}
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}

          {searchQuery.trim().length >= 2 && searchResults.length === 0 && (
            <div style={{
              position: "absolute", left: 0, right: 0, top: "calc(100% + 8px)",
              background: "#fff", borderRadius: 14, boxShadow: "0 16px 40px rgba(0,0,0,0.3)",
              zIndex: 100, padding: "16px", textAlign: "center", border: `1px solid ${THEME.border}`
            }}>
              <div style={{ fontSize: 22, marginBottom: 4 }}>🔍</div>
              <div style={{ fontSize: 13, fontWeight: 700, color: THEME.textDark }}>Tidak ditemukan</div>
              <div style={{ fontSize: 11, color: THEME.textLight, marginTop: 2 }}>
                Tidak ada aturan atau pasal yang cocok dengan &ldquo;{searchQuery}&rdquo;
              </div>
            </div>
          )}
        </div>
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, padding: "16px 16px 8px", overflowX: "auto" }} className="no-scrollbar max-w-3xl mx-auto">
        {[
          { label: "Bab", val: data.bab.length.toString(), icon: "📂" },
          { label: "Pasal", val: data.bab.reduce((acc, b) => acc + b.pasal.length, 0).toString(), icon: "📝" },
          { label: "Aturan", val: data.bab.reduce((acc, b) => acc + b.pasal.reduce((pacc, p) => pacc + p.isi.length, 0), 0).toString(), icon: "📋" },
          { label: "Sanksi", val: "4 Jenis", icon: "⚡" }
        ].map((s, i) => (
          <div key={i} style={{
            minWidth: 85, background: "#fff", borderRadius: 16, padding: "14px 10px",
            textAlign: "center", flexShrink: 0,
            boxShadow: "0 4px 12px rgba(0,0,0,0.04)",
            border: `1px solid ${THEME.border}`,
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center"
          }} className="hover:translate-y-[-2px] transition-all">
            <div style={{ fontSize: 20, marginBottom: 4, filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.1))" }}>{s.icon}</div>
            <div style={{ fontSize: 16, fontWeight: 800, color: THEME.primary, lineHeight: 1 }}>{s.val}</div>
            <div style={{ fontSize: 9, color: THEME.textLight, fontWeight: 700, textTransform: "uppercase", marginTop: 4, letterSpacing: 0.5 }}>{s.label}</div>
          </div>
        ))}
      </div>

      <div style={{ padding: "8px 16px 0" }} className="max-w-3xl mx-auto">
        <div style={{ fontSize: 11, fontWeight: 700, color: THEME.textLight, letterSpacing: 2, textTransform: "uppercase", marginBottom: 12, marginLeft: 4 }}>
          Daftar Isi
        </div>
        {data.bab.map((bab) => (
          <button key={bab.id} onClick={() => onSelectBab(bab.id)}
            style={{
              display: "flex", alignItems: "center", width: "100%",
              background: THEME.card, border: `1px solid ${THEME.border}`,
              borderRadius: 14, padding: "14px 16px", marginBottom: 10,
              cursor: "pointer", textAlign: "left",
              boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
            }} className="hover:scale-[1.02] transition-transform">
            <div style={{
              width: 42, height: 42, borderRadius: 12,
              background: bab.color.includes("#7B1E1E")
                ? "linear-gradient(135deg, #7B1E1E, #5a1515)"
                : `linear-gradient(135deg, ${THEME.primary}, ${THEME.primaryLight})`,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 20, marginRight: 14, flexShrink: 0
            }}>
              {bab.icon}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 10, color: bab.color.includes("#7B1E1E") ? "#c05050" : THEME.primaryLight, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 2 }}>
                BAB {bab.nomor}
              </div>
              <div style={{ fontSize: 14.5, fontWeight: 700, color: THEME.textDark, lineHeight: 1.2 }}>{bab.judul}</div>
              <div style={{ fontSize: 11, color: THEME.textLight, marginTop: 2 }}>{bab.pasal.length} pasal / bagian</div>
            </div>
            <span style={{ color: THEME.textLight, fontSize: 18, marginLeft: 8 }}>›</span>
          </button>
        ))}
      </div>
    </div>
  );
};

const SKORSING_DOCUMENTS = [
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

const BabScreen = ({ 
  data, 
  babId, 
  pasalId, 
  onBack,
  isAdmin,
  onUpdatePedoman
}: { 
  data: PedomanData; 
  babId: string; 
  pasalId: string | null; 
  onBack: () => void;
  isAdmin: boolean;
  onUpdatePedoman: (newData: PedomanData) => Promise<void>;
}) => {
  const { violationTypes, deleteViolationType } = useViolationTypes();
  const { toast } = useToast();
  const [isFormalizing, setIsFormalizing] = useState(false);

  const pendingDrafts = useMemo(() => {
    return (violationTypes || []).filter(v => v.isDraft && v.status === 'pending');
  }, [violationTypes]);

  const handleFormalize = async (draft: any, targetPasalId: string) => {
    if (!isAdmin) return;
    setIsFormalizing(true);
    try {
      // 1. Update Pedoman Data
      const newData = JSON.parse(JSON.stringify(data));
      const bab = newData.bab.find((b: any) => b.id === 'bab5');
      const pasal = bab?.pasal.find((p: any) => p.id === targetPasalId);
      
      if (pasal) {
        pasal.isi.push(`${draft.name} → ${draft.points} poin`);
        await onUpdatePedoman(newData);
      }

      // 2. Retroactively apply points to students
      // Pelanggaran disimpan di tabel D1 `pelanggaran` (rute /api/pelanggaran) —
      // dulu dibaca dari node RTDB 'pelanggaran' lalu per-field di-update lewat
      // update(ref(rtdb), { 'pelanggaran/<id>/status': ... }).
      const allStudents = (await getStudents({ includeInactive: true })) as any[];
      const pointsByStudent = new Map<string, number>();
      const appliedAt = new Date().toISOString();

      const semuaPelanggaran = await pelanggaranApi.listAll({ search: draft.name });
      const pelPending = semuaPelanggaran.filter(
        (rec: any) => rec.jenisPelanggaran === draft.name && rec.status === 'pending'
      );

      for (const rec of pelPending) {
        // status = kolom nyata; pointsAppliedAt ikut tersimpan di raw_json rute PATCH.
        await pelanggaranApi.update(rec.id, { status: 'applied', pointsAppliedAt: appliedAt } as any);

        // Find student to add points
        const student = allStudents.find(st => st.nama === rec.namaSantri);
        if (student) {
          const currentPoints = pointsByStudent.get(student.id) ?? (student.points || 0);
          pointsByStudent.set(student.id, Math.min(100, currentPoints + (rec.pointsAdded || draft.points)));
        }
      }

      if (pointsByStudent.size > 0) {
        const groupByPoints = new Map<number, string[]>();
        for (const [studentId, points] of pointsByStudent) {
          const bucket = groupByPoints.get(points) || [];
          bucket.push(studentId);
          groupByPoints.set(points, bucket);
        }
        for (const [points, ids] of groupByPoints) {
          await studentsApi.bulkPatch(ids, { points });
        }
        invalidateStudentCache();
      }

      // 2.5 Trigger Sanction checks for affected students
      for (const [studentId, points] of pointsByStudent) {
        const student = allStudents.find(st => st.id === studentId);
        if (student) {
          await SanctionService.checkAndTriggerSanction(studentId, student.nama, points);
        }
      }

      // 3. Remove draft from violationTypes
      await deleteViolationType(draft.id);

      toast({ title: "Formalisasi Berhasil!", description: `Aturan "${draft.name}" telah masuk buku pedoman dan poin santri telah diperbarui.` });
    } catch (err) {
      console.error(err);
      toast({ title: "Gagal Formalisasi", variant: "destructive" });
    } finally {
      setIsFormalizing(false);
    }
  };

  const bab = data.bab.find(b => b.id === babId);
  const [expanded, setExpanded] = useState<string | null>(pasalId || null);
  const refs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (pasalId && refs.current[pasalId]) {
      setTimeout(() => refs.current[pasalId]?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
      setExpanded(pasalId);
    }
  }, [pasalId]);

  if (!bab) return null;
  const isDanger = bab.color.includes("#7B1E1E");

  return (
    <div style={{ minHeight: "calc(100vh - 56px)", background: THEME.bg, paddingBottom: 40 }}>
      <div style={{
        background: isDanger
          ? "linear-gradient(135deg, #7B1E1E, #4a1010)"
          : `linear-gradient(135deg, ${THEME.primary}, #0D2B1F)`,
        padding: "0 0 24px",
        position: "sticky", top: 0, zIndex: 10
      }}>
        <div style={{ display: "flex", alignItems: "center", padding: "16px 16px 0" }}>
          <button onClick={onBack} style={{
            background: "rgba(255,255,255,0.15)", border: "none", borderRadius: 10,
            color: "#fff", fontSize: 20, cursor: "pointer", width: 38, height: 38,
            display: "flex", alignItems: "center", justifyContent: "center", marginRight: 12
          }}>←</button>
          <div>
            <div style={{ fontSize: 10, color: THEME.accentLight, letterSpacing: 2, textTransform: "uppercase" }}>BAB {bab.nomor}</div>
            <h2 style={{ color: "#fff", margin: 0, fontSize: 18, fontWeight: 800, fontFamily: "Georgia, serif" }}>{bab.judul}</h2>
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, padding: "12px 16px 0", overflowX: "auto" }} className="no-scrollbar">
          {bab.pasal.map(p => (
            <button key={p.id} onClick={() => {
              setExpanded(p.id);
              setTimeout(() => refs.current[p.id]?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
            }} style={{
              flexShrink: 0, padding: "6px 12px", borderRadius: 20,
              background: expanded === p.id ? THEME.accent : "rgba(255,255,255,0.15)",
              border: "none", color: expanded === p.id ? "#1A0A00" : "rgba(255,255,255,0.8)",
              fontSize: 11.5, fontWeight: 600, cursor: "pointer",
              whiteSpace: "nowrap"
            }}>
              {p.judul.length > 22 ? p.judul.substring(0, 22) + "…" : p.judul}
            </button>
          ))}
        </div>
      </div>

      <div style={{ padding: "16px 16px 0" }} className="max-w-3xl mx-auto">
        {bab.pasal.map((pasal, i) => (
          <div key={pasal.id} ref={el => refs.current[pasal.id] = el}
            style={{ marginBottom: 12 }}>
            <button onClick={() => setExpanded(expanded === pasal.id ? null : pasal.id)}
              style={{
                display: "flex", alignItems: "center", justifyContent: "space-between",
                width: "100%", background: expanded === pasal.id
                  ? (isDanger ? "#7B1E1E" : THEME.primary)
                  : THEME.card,
                border: `1px solid ${expanded === pasal.id ? "transparent" : THEME.border}`,
                borderRadius: expanded === pasal.id ? "14px 14px 0 0" : 14,
                padding: "14px 16px", cursor: "pointer", textAlign: "left",
                boxShadow: "0 2px 8px rgba(0,0,0,0.05)"
              }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 10, color: expanded === pasal.id ? "rgba(255,255,255,0.6)" : THEME.textLight, marginBottom: 2, letterSpacing: 1 }}>
                  {i + 1} / {bab.pasal.length}
                </div>
                <div style={{ fontSize: 14, fontWeight: 700, color: expanded === pasal.id ? "#fff" : THEME.textDark, lineHeight: 1.3 }}>
                  {pasal.judul}
                </div>
              </div>
              <span style={{ fontSize: 18, color: expanded === pasal.id ? "#fff" : THEME.textLight, transition: "transform 0.2s", transform: expanded === pasal.id ? "rotate(90deg)" : "none" }}>›</span>
            </button>

            {expanded === pasal.id && (
              <div style={{
                background: THEME.card, borderRadius: "0 0 14px 14px",
                border: `1px solid ${THEME.border}`, borderTop: "none",
                padding: "8px 0"
              }}>
                {pasal.isi.map((item, j) => {
                  const isWarning = item.startsWith("⚠️");
                  const isProhibit = item.startsWith("❌");
                  const isOK = item.startsWith("✅");
                  
                  let bg = "transparent";
                  let borderLeft = "none";
                  let textColor = THEME.textDark;

                  if (isWarning) { bg = "#FFF8E7"; borderLeft = `3px solid ${THEME.accent}`; textColor = "#6B4C00"; }
                  else if (isProhibit) { bg = "#FFF0F0"; borderLeft = "3px solid #E53E3E"; textColor = "#7B1E1E"; }
                  else if (isOK) { bg = "#F0FFF4"; borderLeft = `3px solid #38A169`; textColor = "#1B4332"; }

                  return (
                    <div key={j} style={{
                      padding: "10px 16px",
                      background: bg,
                      borderLeft: borderLeft,
                      borderBottom: j < pasal.isi.length - 1 ? `1px solid ${THEME.border}` : "none"
                    }}>
                      <p style={{
                        margin: 0, fontSize: 13.5, color: textColor,
                        lineHeight: 1.65
                      }}>
                        {item}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}

        {/* --- DRAFT REVIEW SECTION (Only Bab 5 & Admin) --- */}
        {bab.id === 'bab5' && isAdmin && pendingDrafts.length > 0 && (
          <div style={{ marginTop: 32, padding: 16, background: "#fff", borderRadius: 16, border: "2px dashed #C9A84C" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
              <Zap size={20} className="text-amber-600" />
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: THEME.primary }}>Tinjau Pelanggaran Darurat</h3>
            </div>
            <p style={{ fontSize: 12, color: THEME.textMid, marginBottom: 16 }}>
              Petugas telah mencatat pelanggaran berikut yang belum ada di buku. Resmikan ke pedoman untuk menerapkan poin ke rapot santri.
            </p>
            
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {pendingDrafts.map(draft => (
                <div key={draft.id} style={{ padding: 12, background: "#F5F0E8", borderRadius: 12, marginBottom: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: 10 }}>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700 }}>{draft.name}</div>
                      <div style={{ fontSize: 12, color: THEME.danger, fontWeight: 800 }}>{draft.points} Poin</div>
                    </div>
                    <Badge variant="outline" className="bg-amber-100 text-amber-800 border-amber-200">DRAFT</Badge>
                  </div>
                  
                  <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 8 }}>
                    <Select onValueChange={(val) => handleFormalize(draft, val)}>
                      <SelectTrigger className="h-9 bg-white text-xs">
                        <SelectValue placeholder="Resmikan ke Pasal..." />
                      </SelectTrigger>
                      <SelectContent>
                        {bab.pasal.slice(1).map(p => (
                          <SelectItem key={p.id} value={p.id}>{p.judul}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="text-rose-600 h-9"
                      onClick={() => deleteViolationType(draft.id)}
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* --- DOWNLOAD SECTION (Bab 6: SOP & Formulir Skorsing) --- */}
        {bab.id === 'bab6' && (
          <div style={{ marginTop: 24, padding: 18, background: "#fff", borderRadius: 16, border: `1px solid ${THEME.border}`, boxShadow: "0 4px 16px rgba(0,0,0,0.04)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: "#FEF3C7", color: "#B45309", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>
                📥
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: THEME.primary }}>
                  Download Formulir & Dokumen Resmi SOP Skorsing
                </h3>
                <p style={{ margin: "2px 0 0", fontSize: 11.5, color: THEME.textLight }}>
                  Format template resmi (.docx) Pondok Pesantren Islamic Centre At-Tauhid
                </p>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 14 }}>
              {SKORSING_DOCUMENTS.map((doc, idx) => (
                <a
                  key={idx}
                  href={`/documents/sop-skorsing/${encodeURIComponent(doc.filename)}`}
                  download={doc.filename}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "11px 14px",
                    background: "#F9FAFB",
                    border: "1px solid #E5E7EB",
                    borderRadius: 12,
                    textDecoration: "none",
                    transition: "all 0.15s"
                  }}
                  className="hover:bg-amber-50/80 hover:border-amber-300 group"
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                    <span style={{ fontSize: 20, flexShrink: 0 }}>📄</span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 700, color: THEME.textDark }} className="group-hover:text-amber-900 truncate">
                        {doc.title}
                      </div>
                      <div style={{ fontSize: 10.5, color: THEME.textLight, marginTop: 1 }}>
                        {doc.desc}
                      </div>
                    </div>
                  </div>
                  <div style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: THEME.primary,
                    background: "#ECFDF5",
                    padding: "5px 12px",
                    borderRadius: 8,
                    flexShrink: 0,
                    marginLeft: 8,
                    display: "flex",
                    alignItems: "center",
                    gap: 4
                  }} className="group-hover:bg-amber-600 group-hover:text-white transition-colors">
                    <span>Unduh</span>
                    <span>↓</span>
                  </div>
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const PedomanPage = () => {
  const { role } = useAuth();
  const isAdmin = role === 'admin' || role === 'super_admin';
  const { toast } = useToast();
  const confirm = useConfirm();

  const [screen, setScreen] = useState<"splash" | "home" | "bab">("splash");
  const [selectedBab, setSelectedBab] = useState<string | null>(null);
  const [selectedPasal, setSelectedPasal] = useState<string | null>(null);
  
  const [loading, setLoading] = useState(true);
  const [pedomanData, setPedomanData] = useState<PedomanData | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [localData, setLocalData] = useState<PedomanData | null>(null);

  useEffect(() => {
    const unsubscribe = PedomanService.subscribeToPedoman((data) => {
      setPedomanData(data);
      setLocalData(JSON.parse(JSON.stringify(data)));
      setLoading(false);
    });
    return () => {};
  }, []);

  const handleSelectBab = (babId: string, pasalId: string | null = null) => {
    setSelectedBab(babId);
    setSelectedPasal(pasalId);
    setScreen("bab");
  };

  const saveToFirebase = async () => {
    if (!localData) return;
    try {
      await PedomanService.updatePedoman(localData);
      setEditMode(false);
      toast({ title: "✅ Berhasil disimpan!", description: "Peraturan telah diperbarui." });
    } catch (error) {
      toast({ title: "❌ Gagal menyimpan", variant: "destructive" });
    }
  };

  const resetToDefault = async () => {
    const ok = await confirm({
      title: 'Kembalikan ke pedoman awal?',
      description: 'Semua perubahan yang tersimpan akan hilang dan diganti konten bawaan.',
      confirmLabel: 'Reset',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await PedomanService.resetToDefault();
      setEditMode(false);
      toast({ title: "✅ Berhasil direset", description: "Pedoman kembali ke pengaturan awal." });
    } catch (error) {
      toast({ title: "❌ Gagal meriset", variant: "destructive" });
    }
  };

  if (loading || !pedomanData || !localData) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh] bg-[#F5F0E8]">
        <div className="w-12 h-12 border-4 border-amber-600 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-amber-800 font-bold">Memuat Buku Pedoman...</p>
      </div>
    );
  }

  if (editMode && isAdmin) {
    return (
      <div className="-m-4 md:-m-6 min-h-[calc(100vh-56px)] bg-[#F5F0E8] pb-40">
        <div className="sticky top-0 z-50 bg-[#1B4332] text-white p-4 flex items-center justify-between shadow-lg">
          <div className="flex items-center gap-2">
            <Edit2 size={20} className="text-amber-400" />
            <h2 className="font-bold">Edit Mode</h2>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => setEditMode(false)} className="text-white hover:bg-white/10">
              <X className="mr-2 h-4 w-4" /> Batal
            </Button>
            <Button 
                variant="outline" 
                size="sm" 
                onClick={resetToDefault} 
                className="bg-transparent border-white/30 text-white hover:bg-rose-600 hover:border-transparent transition-all"
            >
              <RotateCcw className="mr-2 h-4 w-4" /> Reset
            </Button>
            <Button size="sm" onClick={saveToFirebase} className="bg-amber-500 hover:bg-amber-600 text-slate-900 border-none">
              <Save className="mr-2 h-4 w-4" /> Simpan
            </Button>
          </div>
        </div>

        <div className="p-4 space-y-8 max-w-2xl mx-auto">
          <section className="bg-white p-6 rounded-2xl shadow-sm border border-[#E0D8CC]">
            <h3 className="text-xs font-bold text-emerald-700 uppercase mb-4 tracking-widest">Informasi Utama</h3>
            <div className="space-y-4">
              <div>
                <label className="text-[10px] font-bold text-gray-400 uppercase">Nama Pesantren</label>
                <Input value={localData.pesantren} onChange={(e) => setLocalData({...localData, pesantren: e.target.value})} />
              </div>
              <div>
                <label className="text-[10px] font-bold text-gray-400 uppercase">Subtitle Buku</label>
                <Input value={localData.subtitle} onChange={(e) => setLocalData({...localData, subtitle: e.target.value})} />
              </div>
              <div>
                <label className="text-[10px] font-bold text-gray-400 uppercase">Visi</label>
                <Textarea value={localData.visi} onChange={(e) => setLocalData({...localData, visi: e.target.value})} rows={3} />
              </div>
            </div>
          </section>

          {localData.bab.map((bab, bIdx) => (
            <section key={bab.id} className="bg-white rounded-2xl shadow-sm border border-[#E0D8CC] overflow-hidden">
               <div className="bg-gray-50 p-4 border-b border-[#E0D8CC] flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-black text-gray-300">BAB {bab.nomor}</span>
                    <Input 
                      className="font-bold border-none bg-transparent focus-visible:ring-0 p-0 text-gray-900 w-auto" 
                      value={bab.judul} 
                      onChange={(e) => {
                        const newBab = [...localData.bab];
                        newBab[bIdx].judul = e.target.value;
                        setLocalData({...localData, bab: newBab});
                      }}
                    />
                  </div>
                  <div className="flex gap-2">
                    <Input 
                        className="w-10 h-10 p-1 text-center text-xl bg-white border-dashed" 
                        value={bab.icon} 
                        onChange={(e) => {
                          const newBab = [...localData.bab];
                          newBab[bIdx].icon = e.target.value;
                          setLocalData({...localData, bab: newBab});
                        }}
                    />
                  </div>
               </div>

               <div className="p-4 space-y-6">
                 {bab.pasal.map((pasal, pIdx) => (
                    <div key={pasal.id} className="border-l-2 border-amber-200 pl-4 py-2 space-y-3">
                       <div className="flex items-center justify-between">
                          <Input 
                            className="font-bold text-emerald-800 border-none bg-emerald-50 focus-visible:ring-emerald-200 h-8" 
                            value={pasal.judul} 
                            onChange={(e) => {
                              const newBab = [...localData.bab];
                              newBab[bIdx].pasal[pIdx].judul = e.target.value;
                              setLocalData({...localData, bab: newBab});
                            }}
                          />
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-rose-300 hover:text-rose-600" onClick={() => {
                             const newBab = [...localData.bab];
                             newBab[bIdx].pasal.splice(pIdx, 1);
                             setLocalData({...localData, bab: newBab});
                          }}>
                             <Trash2 size={14} />
                          </Button>
                       </div>

                       <div className="space-y-2">
                          {pasal.isi.map((item, iIdx) => (
                            <div key={iIdx} className="flex gap-2 group">
                               <Input 
                                 className="text-xs h-9 bg-gray-50 border-gray-100 group-hover:border-amber-200 transition-all" 
                                 value={item} 
                                 onChange={(e) => {
                                   const newBab = [...localData.bab];
                                   newBab[bIdx].pasal[pIdx].isi[iIdx] = e.target.value;
                                   setLocalData({...localData, bab: newBab});
                                 }}
                               />
                               <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 opacity-0 group-hover:opacity-100 text-gray-300 hover:text-rose-600 transition-all" onClick={() => {
                                  const newBab = [...localData.bab];
                                  newBab[bIdx].pasal[pIdx].isi.splice(iIdx, 1);
                                  setLocalData({...localData, bab: newBab});
                               }}>
                                  <Trash2 size={12} />
                               </Button>
                            </div>
                          ))}
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="w-full h-8 text-gray-400 hover:text-amber-600 hover:bg-amber-50"
                            onClick={() => {
                              const newBab = [...localData.bab];
                              newBab[bIdx].pasal[pIdx].isi.push("• ");
                              setLocalData({...localData, bab: newBab});
                            }}
                          >
                            <Plus size={14} className="mr-2" /> Tambah Butir Peraturan
                          </Button>
                       </div>
                    </div>
                 ))}
                 <Button 
                    className="w-full bg-emerald-700 hover:bg-emerald-800 text-white"
                    onClick={() => {
                        const newBab = [...localData.bab];
                        const id = `new-pasal-${Date.now()}`;
                        newBab[bIdx].pasal.push({ id, judul: "Pasal Baru", isi: ["✅ Butir pertama"] });
                        setLocalData({...localData, bab: newBab});
                    }}
                 >
                    <Plus className="mr-2" /> Tambah Pasal di BAB Ini
                 </Button>
               </div>
            </section>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="-m-4 md:-m-6">
      {screen === "splash" && <SplashScreen data={pedomanData} onEnter={() => setScreen("home")} />}
      {screen === "home" && (
        <HomeScreen 
          data={pedomanData} 
          onSelectBab={handleSelectBab} 
          isAdmin={isAdmin} 
          onEditMode={() => setEditMode(true)} 
        />
      )}
      {screen === "bab" && (
        <BabScreen
          data={pedomanData}
          babId={selectedBab!}
          pasalId={selectedPasal}
          onBack={() => setScreen("home")}
          isAdmin={isAdmin}
          onUpdatePedoman={PedomanService.updatePedoman}
        />
      )}
    </div>
  );
};

export default PedomanPage;
