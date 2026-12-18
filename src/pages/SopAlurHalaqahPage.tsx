import React, { useEffect, useState } from 'react';
import { Clock, BookOpen, Users, CheckCircle2, ArrowLeft, Heart, Sun, Sunset, Edit2, Save, Plus, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { halaqahRulesService, SopAlurData, AlurHalaqahItem } from '@/services/halaqahRulesService';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';

const THEME = {
  primary: "#1B4332",
  primaryLight: "#2D6A4F",
  accent: "#C9A84C",
  accentLight: "#F0D080",
  bg: "#F5F0E8",
  card: "#FFFFFF",
  textDark: "#1A1A1A",
  textMid: "#4A4A4A",
  textLight: "#888888",
  border: "#E0D8CC"
};

const DEFAULT_TIMELINE: AlurHalaqahItem[] = [
  {
    time: "Menit 01 - 05",
    duration: "5 Menit",
    title: "Pembukaan & Persiapan",
    details: [
      "Guru membuka halaqah dengan salam dan doa pembuka majelis.",
      "Mengecek kehadiran santri dan mengisi Absensi santri di App SiPAKSa.",
      "Memastikan santri sudah dalam keadaan berwudhu dan siap dengan mushaf masing-masing."
    ]
  },
  {
    time: "Menit 06 - 15",
    duration: "10 Menit",
    title: "Muroja'ah Klasikal / Bersama",
    details: [
      "Membaca hafalan secara bersama-sama (klasikal) yang dipimpin oleh guru atau ketua halaqah.",
      "Fokus pada perbaikan *Makharijul Huruf* dan pemanasan lisan sebelum setoran individu."
    ]
  },
  {
    time: "Menit 16 - 55",
    duration: "40 Menit",
    title: "Setoran Ziyadah (Hafalan Baru)",
    details: [
      "Santri maju satu per satu untuk menyetorkan hafalan baru (Ziyadah).",
      "Guru menyimak dengan teliti, membenarkan kesalahan, dan mencatat nilai di buku mutaba'ah.",
      "Santri yang belum mendapat giliran wajib mengulang hafalannya secara mandiri (tidak boleh ngobrol)."
    ]
  },
  {
    time: "Menit 56 - 65",
    duration: "10 Menit",
    title: "Setoran Muroja'ah (Hafalan Lama)",
    details: [
      "Waktu khusus untuk menyetorkan hafalan lama (Muroja'ah) sesuai target.",
      "Bagi santri yang ziyadahnya cepat selesai, bisa langsung melanjutkan setoran muroja'ah."
    ]
  },
  {
    time: "Menit 66 - 70",
    duration: "5 Menit",
    title: "Evaluasi & Penutupan",
    details: [
      "Guru memberikan evaluasi harian, nasehat (taujih), dan motivasi kepada para santri.",
      "Berdoa Kaffaratul Majelis bersama-sama.",
      "Santri merapikan tempat halaqah sebelum membubarkan diri."
    ]
  }
];

const SopAlurHalaqahPage = () => {
  const navigate = useNavigate();
  const { roles, role } = useAuth();
  const { toast } = useToast();
  
  const isAdmin = roles?.includes('super_admin') || roles?.includes('admin') || role === 'super_admin' || role === 'admin';

  const [timeline, setTimeline] = useState<AlurHalaqahItem[]>(DEFAULT_TIMELINE);
  const [headerTitle, setHeaderTitle] = useState("Alur KBM\nHalaqah 70 Menit");
  const [headerSubtitle1, setHeaderSubtitle1] = useState("Pagi (Ba'da Shubuh)");
  const [headerSubtitle2, setHeaderSubtitle2] = useState("Sore (Ba'da Ashar)");

  const [isEditMode, setIsEditMode] = useState(false);
  const [editedTimeline, setEditedTimeline] = useState<AlurHalaqahItem[]>([]);
  const [editedHeaderTitle, setEditedHeaderTitle] = useState("");
  const [editedHeaderSubtitle1, setEditedHeaderSubtitle1] = useState("");
  const [editedHeaderSubtitle2, setEditedHeaderSubtitle2] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    fetchRules();
  }, []);

  const fetchRules = async () => {
    setIsLoading(true);
    try {
      const data = await halaqahRulesService.getRules<SopAlurData>('alur_halaqah');
      if (data && data.timeline && data.timeline.length > 0) {
        setTimeline(data.timeline);
        if (data.headerTitle) setHeaderTitle(data.headerTitle);
        if (data.headerSubtitle1) setHeaderSubtitle1(data.headerSubtitle1);
        if (data.headerSubtitle2) setHeaderSubtitle2(data.headerSubtitle2);
      }
    } catch (error) {
      console.error("Error fetching Alur Halaqah:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEditClick = () => {
    setEditedTimeline(JSON.parse(JSON.stringify(timeline)));
    setEditedHeaderTitle(headerTitle);
    setEditedHeaderSubtitle1(headerSubtitle1);
    setEditedHeaderSubtitle2(headerSubtitle2);
    setIsEditMode(true);
  };

  const handleCancelEdit = () => {
    setIsEditMode(false);
    setEditedTimeline([]);
  };

  const handleSave = async () => {
    const validTimeline = editedTimeline.map(item => ({
      ...item,
      details: item.details.filter(d => d.trim() !== "")
    })).filter(item => item.title.trim() !== "" || item.details.length > 0);

    if (validTimeline.length === 0) {
      toast({
        title: "Peringatan",
        description: "Alur kegiatan tidak boleh kosong semua.",
        variant: "destructive"
      });
      return;
    }

    setIsSaving(true);
    try {
      await halaqahRulesService.saveRules('alur_halaqah', { 
        timeline: validTimeline,
        headerTitle: editedHeaderTitle,
        headerSubtitle1: editedHeaderSubtitle1,
        headerSubtitle2: editedHeaderSubtitle2
      });
      setTimeline(validTimeline);
      setHeaderTitle(editedHeaderTitle);
      setHeaderSubtitle1(editedHeaderSubtitle1);
      setHeaderSubtitle2(editedHeaderSubtitle2);
      setIsEditMode(false);
      toast({
        title: "Berhasil",
        description: "Alur KBM berhasil diperbarui.",
      });
    } catch (error) {
      console.error("Error saving Alur:", error);
      toast({
        title: "Gagal",
        description: "Terjadi kesalahan saat menyimpan data.",
        variant: "destructive"
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleItemChange = (idx: number, field: keyof AlurHalaqahItem, val: string) => {
    const newTl = [...editedTimeline];
    newTl[idx] = { ...newTl[idx], [field]: val };
    setEditedTimeline(newTl);
  };

  const handleDetailChange = (tIdx: number, dIdx: number, val: string) => {
    const newTl = [...editedTimeline];
    newTl[tIdx].details[dIdx] = val;
    setEditedTimeline(newTl);
  };

  const handleAddDetail = (tIdx: number) => {
    const newTl = [...editedTimeline];
    newTl[tIdx].details.push("");
    setEditedTimeline(newTl);
  };

  const handleDeleteDetail = (tIdx: number, dIdx: number) => {
    const newTl = [...editedTimeline];
    newTl[tIdx].details = newTl[tIdx].details.filter((_, i) => i !== dIdx);
    setEditedTimeline(newTl);
  };

  const handleAddItem = () => {
    setEditedTimeline([...editedTimeline, { time: "", duration: "", title: "Kegiatan Baru", details: [""] }]);
  };

  const handleDeleteItem = (tIdx: number) => {
    setEditedTimeline(editedTimeline.filter((_, i) => i !== tIdx));
  };

  const getIconForItem = (idx: number) => {
    if (idx === 0) return <Users size={18} className="text-[#1B4332]" />;
    if (idx === 1) return <BookOpen size={18} className="text-[#1B4332]" />;
    if (idx === 2) return <CheckCircle2 size={18} className="text-[#1B4332]" />;
    if (idx === 3) return <Clock size={18} className="text-[#1B4332]" />;
    return <Heart size={18} className="text-[#1B4332]" />;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: THEME.bg }}>
        <div className="animate-pulse w-12 h-12 rounded-full border-4 border-[#C9A84C] border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-20" style={{ background: THEME.bg }}>
      {/* ─── HEADER HERO SECTION ─── */}
      <div 
        className="relative overflow-hidden pt-8 pb-12 px-5 md:pt-12 md:pb-16"
        style={{ background: `linear-gradient(135deg, ${THEME.primary}, #0D2B1F)` }}
      >
        <div className="max-w-3xl mx-auto relative z-10">
          <div className="flex justify-between items-start">
            <button 
              onClick={() => navigate(-1)}
              className="flex items-center justify-center w-10 h-10 rounded-xl mb-6 transition-all active:scale-95"
              style={{ background: "rgba(255,255,255,0.15)", color: "#fff" }}
            >
              <ArrowLeft size={20} />
            </button>

            {isAdmin && !isEditMode && (
              <button
                onClick={handleEditClick}
                className="flex items-center justify-center w-10 h-10 rounded-xl transition-all active:scale-95 hover:bg-white/20"
                style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.2)", color: "#fff" }}
              >
                <Edit2 size={18} />
              </button>
            )}

            {isEditMode && (
              <div className="flex gap-2">
                <Button 
                  onClick={handleCancelEdit} 
                  variant="outline" 
                  size="sm"
                  className="bg-white/10 text-white border-white/20 hover:bg-white/20 hover:text-white"
                >
                  <X size={16} className="mr-1" /> Batal
                </Button>
                <Button 
                  onClick={handleSave} 
                  disabled={isSaving}
                  size="sm"
                  className="bg-[#C9A84C] text-[#1B4332] hover:bg-[#F0D080]"
                >
                  <Save size={16} className="mr-1" /> {isSaving ? 'Menyimpan...' : 'Simpan'}
                </Button>
              </div>
            )}
          </div>
          
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div 
                className="w-12 h-12 rounded-full flex items-center justify-center shrink-0 shadow-lg"
                style={{ background: `radial-gradient(circle, ${THEME.accent} 0%, #8B6914 100%)` }}
              >
                <Clock size={22} color="#fff" />
              </div>
              <div>
                <div style={{ fontSize: 11, color: THEME.accentLight, letterSpacing: 3, textTransform: "uppercase", marginBottom: 2, fontWeight: 700 }}>
                  Standar Operasional
                </div>
                {isEditMode ? (
                  <textarea
                    value={editedHeaderTitle}
                    onChange={(e) => setEditedHeaderTitle(e.target.value)}
                    className="bg-white/10 text-white font-bold p-2 rounded border border-white/30 w-full mb-2"
                    style={{ fontSize: 20, fontFamily: "Georgia, serif" }}
                    rows={2}
                  />
                ) : (
                  <h1 style={{ color: "#fff", fontSize: 24, fontWeight: 800, margin: 0, fontFamily: "Georgia, serif", lineHeight: 1.2, whiteSpace: 'pre-wrap' }}>
                    {headerTitle}
                  </h1>
                )}
              </div>
            </div>

            {/* Target Card */}
            <div 
              className="px-5 py-4 rounded-2xl backdrop-blur-sm"
              style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.15)" }}
            >
              <div className="text-white/70 text-[11px] uppercase tracking-wider mb-2 font-semibold">Waktu Pelaksanaan</div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
                <div className="flex items-center gap-2">
                  <Sun size={16} className="text-[#C9A84C]" />
                  {isEditMode ? (
                    <input
                      type="text"
                      value={editedHeaderSubtitle1}
                      onChange={(e) => setEditedHeaderSubtitle1(e.target.value)}
                      className="bg-white/10 text-white p-1 rounded border border-white/30 text-sm"
                    />
                  ) : (
                    <span className="text-white font-medium text-sm">{headerSubtitle1}</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Sunset size={16} className="text-[#C9A84C]" />
                  {isEditMode ? (
                    <input
                      type="text"
                      value={editedHeaderSubtitle2}
                      onChange={(e) => setEditedHeaderSubtitle2(e.target.value)}
                      className="bg-white/10 text-white p-1 rounded border border-white/30 text-sm"
                    />
                  ) : (
                    <span className="text-white font-medium text-sm">{headerSubtitle2}</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Decorative Background Elements */}
        <div style={{ position: "absolute", top: -40, right: -40, width: 200, height: 200, borderRadius: "50%", background: "rgba(201,168,76,0.05)", pointerEvents: "none" }} />
      </div>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 -mt-6 relative z-20">
        
        <div className="space-y-4">
          {!isEditMode ? (
            timeline.map((item, idx) => (
              <div 
                key={idx}
                className="relative pl-6 sm:pl-8 pb-4"
              >
                {/* Timeline Line */}
                {idx !== timeline.length - 1 && (
                  <div 
                    className="absolute left-[11px] sm:left-[15px] top-8 bottom-0 w-[2px]"
                    style={{ background: `linear-gradient(to bottom, ${THEME.accentLight} 0%, rgba(201,168,76,0.1) 100%)` }}
                  />
                )}
                
                {/* Timeline Dot */}
                <div 
                  className="absolute left-0 sm:left-1 top-2 w-6 h-6 rounded-full flex items-center justify-center shadow-sm"
                  style={{ background: THEME.card, border: `2px solid ${THEME.accent}` }}
                >
                  <div className="w-2 h-2 rounded-full" style={{ background: THEME.primary }} />
                </div>

                {/* Content Card */}
                <div 
                  className="ml-2 rounded-2xl shadow-sm overflow-hidden"
                  style={{ background: THEME.card, border: `1px solid ${THEME.border}` }}
                >
                  <div 
                    className="px-4 py-3 flex items-center justify-between border-b"
                    style={{ borderColor: THEME.border, background: "rgba(245, 240, 232, 0.4)" }}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full flex items-center justify-center bg-white shadow-sm shrink-0">
                        {getIconForItem(idx)}
                      </div>
                      <div>
                        <h3 className="font-bold text-[15px]" style={{ color: THEME.primary }}>{item.title}</h3>
                        <div className="text-[12px] font-medium" style={{ color: THEME.accent }}>{item.time}</div>
                      </div>
                    </div>
                    <div 
                      className="px-3 py-1 rounded-full text-[12px] font-bold shrink-0"
                      style={{ background: "rgba(201,168,76,0.15)", color: THEME.primary }}
                    >
                      {item.duration}
                    </div>
                  </div>
                  
                  <div className="p-4 space-y-2.5">
                    {item.details.map((detail, dIdx) => {
                      const parts = detail.split('**');
                      return (
                        <div key={dIdx} className="flex items-start gap-2.5">
                          <div className="w-1.5 h-1.5 rounded-full mt-2 shrink-0" style={{ background: THEME.accent }} />
                          <p className="text-[14px] leading-relaxed m-0" style={{ color: THEME.textMid }}>
                            {parts.map((part, i) => (
                              i % 2 === 1 ? <span key={i} className="font-bold text-[#1B4332]">{part}</span> : part
                            ))}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="space-y-8">
              {editedTimeline.map((item, tIdx) => (
                <div key={tIdx} className="bg-white p-5 rounded-3xl shadow-sm border border-[#E0D8CC]">
                  <div className="flex justify-between items-center mb-4">
                    <Input 
                      value={item.title}
                      onChange={(e) => handleItemChange(tIdx, 'title', e.target.value)}
                      className="font-bold text-lg flex-1 mr-2"
                      placeholder="Judul Kegiatan..."
                    />
                    <Button 
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteItem(tIdx)}
                      className="text-red-500 hover:text-red-700 hover:bg-red-50 shrink-0"
                    >
                      <Trash2 size={16} className="mr-1" /> Hapus
                    </Button>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div>
                      <label className="text-xs text-slate-500 mb-1 block">Waktu (cth: Menit 01 - 05)</label>
                      <Input 
                        value={item.time}
                        onChange={(e) => handleItemChange(tIdx, 'time', e.target.value)}
                        placeholder="Menit 01 - 05"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-slate-500 mb-1 block">Durasi (cth: 5 Menit)</label>
                      <Input 
                        value={item.duration}
                        onChange={(e) => handleItemChange(tIdx, 'duration', e.target.value)}
                        placeholder="5 Menit"
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-4 pl-4 border-l-2 border-slate-100 mt-4">
                    <label className="text-xs text-slate-500 mb-1 block">Detail Kegiatan:</label>
                    {item.details.map((detail, dIdx) => (
                      <div key={dIdx} className="flex gap-3 items-start">
                        <div className="flex items-center justify-center w-6 h-6 rounded-full shrink-0 bg-slate-100 font-bold text-slate-500 mt-2 text-xs">
                          {dIdx + 1}
                        </div>
                        <Textarea 
                          value={detail}
                          onChange={(e) => handleDetailChange(tIdx, dIdx, e.target.value)}
                          className="flex-1 min-h-[60px]"
                          placeholder="Tulis detail di sini... (gunakan **teks** untuk tebal)"
                        />
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => handleDeleteDetail(tIdx, dIdx)}
                          className="text-red-500 hover:text-red-700 hover:bg-red-50 mt-1"
                        >
                          <Trash2 size={18} />
                        </Button>
                      </div>
                    ))}
                    <Button 
                      onClick={() => handleAddDetail(tIdx)}
                      variant="outline"
                      size="sm"
                      className="border-dashed mt-2 ml-9"
                    >
                      <Plus size={14} className="mr-1" /> Tambah Detail
                    </Button>
                  </div>
                </div>
              ))}
              
              <Button 
                onClick={handleAddItem}
                variant="outline"
                className="w-full border-dashed bg-white"
              >
                <Plus size={16} className="mr-2" /> Tambah Kegiatan Baru
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SopAlurHalaqahPage;
