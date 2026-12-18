import React, { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, ArrowLeft, Edit2, Save, Plus, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { halaqahRulesService, TataTertibData } from '@/services/halaqahRulesService';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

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

const DEFAULT_RULES = [
  "Hadir di halaqah **tepat waktu** sesuai jadwal yang telah ditentukan.",
  "Mengikuti halaqah dengan **berpakaian rapi dan sopan**, menggunakan seragam yang telah ditetapkan serta mengenakan peci (bagi santri putra).",
  "Datang ke halaqah dalam keadaan **telah berwudhu** (apabila memungkinkan).",
  "Membawa **Mushaf Al-Qur'an pribadi** yang tidak boleh ganti ganti mushaf.",
  "Sebelum halaqah dimulai, santri **wajib telah mempersiapkan hafalan, muroja'ah, dan setoran**, sehingga tidak menghabiskan waktu untuk mengulang dari awal ketika giliran tiba.",
  "Menjaga ketenangan selama halaqah berlangsung. Tidak diperkenankan berbicara, bercanda, mengganggu teman, atau membuat keributan.",
  "Memperhatikan guru ketika memberikan arahan, bimbingan, atau menyimak bacaan santri lain.",
  "Tidak diperkenankan tidur, bermalas-malasan, atau menyandarkan diri dengan sikap yang tidak mencerminkan adab terhadap Al-Qur'an.",
  "Tidak diperkenankan makan selama halaqah berlangsung. Minum diperbolehkan seperlunya dengan membawa botol minum pribadi dan tidak meminta milik teman.",
  "Izin ke toilet hanya diperbolehkan **satu kali** selama halaqah berlangsung, kecuali dalam keadaan darurat. Pada waktu yang sama hanya **satu santri** yang diizinkan keluar dengan batas waktu maksimal **5 menit**.",
  "Tidak membawa buku, catatan, atau bahan bacaan lain selain yang diperintahkan oleh guru halaqah.",
  "Tidak membawa mainan, alat elektronik, atau barang-barang lain yang tidak berkaitan dengan kegiatan pembelajaran, kecuali atas izin guru.",
  "Tidak mencoret mushaf, buku, meja, dinding, atau fasilitas pondok, serta tidak bermain-main dengan perlengkapan belajar.",
  "Menjaga kebersihan dan kerapian tempat halaqah sebelum maupun setelah kegiatan selesai.",
  "Menghormati guru dan teman dengan bertutur kata yang baik, bersikap sopan, dan saling membantu dalam kebaikan.",
  "Tidak meninggalkan halaqah sebelum mendapat izin dari guru pembimbing.",
  "Santri wajib melaksanakan seluruh arahan dan ketentuan yang diberikan oleh guru halaqah selama tidak bertentangan dengan syariat Islam."
];

const TataTertibHalaqahPage = () => {
  const navigate = useNavigate();
  const { roles, role } = useAuth();
  const { toast } = useToast();
  
  const isAdmin = roles?.includes('super_admin') || roles?.includes('admin') || role === 'super_admin' || role === 'admin';
  
  const [rules, setRules] = useState<string[]>(DEFAULT_RULES);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editedRules, setEditedRules] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    fetchRules();
  }, []);

  const fetchRules = async () => {
    setIsLoading(true);
    try {
      const data = await halaqahRulesService.getRules<TataTertibData>('tata_tertib');
      if (data && data.rules && data.rules.length > 0) {
        setRules(data.rules);
      }
    } catch (error) {
      console.error("Error fetching rules:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEditClick = () => {
    setEditedRules([...rules]);
    setIsEditMode(true);
  };

  const handleCancelEdit = () => {
    setIsEditMode(false);
    setEditedRules([]);
  };

  const handleSave = async () => {
    const validRules = editedRules.filter(r => r.trim() !== "");
    if (validRules.length === 0) {
      toast({
        title: "Peringatan",
        description: "Aturan tidak boleh kosong semua.",
        variant: "destructive"
      });
      return;
    }

    setIsSaving(true);
    try {
      await halaqahRulesService.saveRules('tata_tertib', { rules: validRules });
      setRules(validRules);
      setIsEditMode(false);
      toast({
        title: "Berhasil",
        description: "Tata tertib berhasil diperbarui.",
      });
    } catch (error) {
      console.error("Error saving rules:", error);
      toast({
        title: "Gagal",
        description: "Terjadi kesalahan saat menyimpan data.",
        variant: "destructive"
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRuleChange = (index: number, value: string) => {
    const newRules = [...editedRules];
    newRules[index] = value;
    setEditedRules(newRules);
  };

  const handleAddRule = () => {
    setEditedRules([...editedRules, ""]);
  };

  const handleDeleteRule = (index: number) => {
    const newRules = editedRules.filter((_, i) => i !== index);
    setEditedRules(newRules);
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
          
          <div className="flex items-center gap-4 mb-2">
            <div 
              className="w-12 h-12 rounded-full flex items-center justify-center shrink-0 shadow-lg"
              style={{ background: `radial-gradient(circle, ${THEME.accent} 0%, #8B6914 100%)` }}
            >
              <BookOpen size={22} color="#fff" />
            </div>
            <div>
              <div style={{ fontSize: 11, color: THEME.accentLight, letterSpacing: 3, textTransform: "uppercase", marginBottom: 2, fontWeight: 700 }}>
                Panduan Adab
              </div>
              <h1 style={{ color: "#fff", fontSize: 24, fontWeight: 800, margin: 0, fontFamily: "Georgia, serif", lineHeight: 1.2 }}>
                Tata Tertib<br/>Halaqah Al-Qur'an
              </h1>
            </div>
          </div>
          
          <p style={{ color: "rgba(255,255,255,0.7)", fontSize: 13.5, marginTop: 16, lineHeight: 1.6, maxWidth: "90%" }}>
            Dalam rangka menjaga adab, kedisiplinan, dan keberkahan majelis Al-Qur'an, setiap santri wajib mematuhi tata tertib berikut:
          </p>
        </div>

        {/* Decorative Background Elements */}
        <div style={{ position: "absolute", top: -40, right: -40, width: 200, height: 200, borderRadius: "50%", background: "rgba(201,168,76,0.05)", pointerEvents: "none" }} />
        <div style={{ position: "absolute", bottom: -20, right: 20, width: 100, height: 100, borderRadius: "50%", background: "rgba(201,168,76,0.08)", pointerEvents: "none" }} />
      </div>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 -mt-6 relative z-20">
        
        {/* ─── RULES LIST ─── */}
        <div className="space-y-3">
          {!isEditMode ? (
            rules.map((rule, idx) => {
              const parts = rule.split('**');
              return (
                <div 
                  key={idx}
                  className="flex items-start gap-4 p-5 rounded-2xl shadow-sm transition-all duration-300"
                  style={{ background: THEME.card, border: `1px solid ${THEME.border}` }}
                >
                  <div 
                    className="flex items-center justify-center w-8 h-8 rounded-full shrink-0 mt-0.5"
                    style={{ background: "rgba(201,168,76,0.15)", color: THEME.primary }}
                  >
                    <span className="font-bold text-[14px]">{idx + 1}</span>
                  </div>
                  
                  <div className="flex-1 text-[15px] leading-relaxed" style={{ color: THEME.textMid }}>
                    {parts.map((part, i) => (
                      i % 2 === 1 ? <span key={i} className="font-bold text-[#1B4332]">{part}</span> : part
                    ))}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-[#E0D8CC]">
              <div className="space-y-4">
                {editedRules.map((rule, idx) => (
                  <div key={idx} className="flex gap-3 items-start">
                    <div className="flex items-center justify-center w-8 h-8 rounded-full shrink-0 bg-slate-100 font-bold text-slate-500 mt-1">
                      {idx + 1}
                    </div>
                    <Textarea 
                      value={rule}
                      onChange={(e) => handleRuleChange(idx, e.target.value)}
                      className="flex-1 min-h-[80px]"
                      placeholder="Tulis aturan di sini... (gunakan **teks** untuk tebal)"
                    />
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      onClick={() => handleDeleteRule(idx)}
                      className="text-red-500 hover:text-red-700 hover:bg-red-50 mt-1"
                    >
                      <Trash2 size={18} />
                    </Button>
                  </div>
                ))}
              </div>
              <Button 
                onClick={handleAddRule}
                variant="outline"
                className="w-full mt-4 border-dashed"
              >
                <Plus size={16} className="mr-2" /> Tambah Aturan
              </Button>
            </div>
          )}
        </div>

        {/* ─── SANCTIONS SECTION ─── */}
        <div 
          className="mt-8 rounded-3xl p-6 md:p-8 relative overflow-hidden"
          style={{ background: `linear-gradient(135deg, ${THEME.primary}, ${THEME.primaryLight})` }}
        >
          <div style={{ position: "absolute", top: -20, left: -20, width: 120, height: 120, borderRadius: "50%", background: "rgba(255,255,255,0.05)", pointerEvents: "none" }} />
          <div style={{ position: "absolute", bottom: -20, right: -20, width: 100, height: 100, borderRadius: "50%", background: "rgba(201,168,76,0.1)", pointerEvents: "none" }} />
          
          <div className="relative z-10 flex flex-col md:flex-row md:items-center gap-6">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 bg-white/10 backdrop-blur-sm border border-white/20">
              <CheckCircle2 size={28} color={THEME.accentLight} />
            </div>
            
            <div>
              <h2 className="text-white font-bold text-lg mb-2 font-serif">Penerapan Sanksi</h2>
              <p className="text-white/80 text-sm leading-relaxed mb-4">
                Pelanggaran terhadap tata tertib halaqah akan dikenakan sanksi berupa:
              </p>
              <ul className="space-y-2">
                <li className="flex items-center gap-2 text-white/90 text-sm">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#C9A84C]" />
                  Teguran lisan oleh guru pembimbing.
                </li>
                <li className="flex items-center gap-2 text-white/90 text-sm">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#C9A84C]" />
                  Penambahan poin kedisiplinan.
                </li>
                <li className="flex items-center gap-2 text-white/90 text-sm">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#C9A84C]" />
                  Pemberitahuan kepada orang tua/wali santri (untuk pelanggaran berulang).
                </li>
              </ul>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default TataTertibHalaqahPage;
