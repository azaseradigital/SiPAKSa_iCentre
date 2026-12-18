import React, { useEffect, useState } from 'react';
import { BookOpen, UserCheck, ArrowLeft, ClipboardList, Heart, Edit2, Save, Plus, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { halaqahRulesService, SopGuruData, SopGuruSection } from '@/services/halaqahRulesService';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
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

const DEFAULT_SECTIONS: SopGuruSection[] = [
  {
    title: "Pra-Halaqah (Persiapan)",
    rules: [
      "Hadir di tempat halaqah **sebelum jadwal dimulai** untuk menyambut santri.",
      "Memastikan kondisi tempat halaqah (masjid/kelas) dalam keadaan **bersih, rapi, dan kondusif**.",
      "Mengisi data di **Aplikasi Mootaba'ah**.",
      "Memastikan kelengkapan pribadi (mushaf standar, pakaian rapi, dan wudhu)."
    ]
  },
  {
    title: "Pelaksanaan Halaqah",
    rules: [
      "Membuka halaqah dengan **salam, membaca basmalah, dan doa pembuka majelis**.",
      "Mengecek kehadiran santri, kelengkapan seragam, serta menanyakan kabar dan kondisi kesehatan mereka.",
      "Memastikan seluruh santri **membawa mushaf standar** dan dalam keadaan **suci (telah berwudhu)**.",
      "Menyimak setoran **Ziyadah (hafalan baru)** secara teliti. Menegur dan memperbaiki kesalahan *Makharijul Huruf* maupun *Tajwid* secara langsung.",
      "Menyimak **Muroja'ah (hafalan lama)** santri sesuai dengan target harian yang telah ditetapkan.",
      "Mencatat pencapaian hafalan, kualitas bacaan, dan kedisiplinan santri secara *real-time* ke dalam **sistem mutaba'ah atau jurnal**.",
      "Menjaga ketertiban majelis. Memberikan teguran yang mendidik apabila ada santri yang bercanda, tidur, atau melanggar adab halaqah."
    ]
  },
  {
    title: "Pasca-Halaqah (Penutupan)",
    rules: [
      "Memberikan **motivasi dan nasehat (taujih)** singkat terkait keutamaan Al-Qur'an dan adab penuntut ilmu sebelum halaqah dibubarkan.",
      "Menyampaikan evaluasi umum tentang jalannya halaqah hari tersebut.",
      "Menutup kegiatan dengan **doa Kaffaratul Majelis** dan salam.",
      "Memastikan santri **merapikan kembali** posisi meja, kursi, atau rekal, serta memungut sampah di sekitar tempat halaqah."
    ]
  },
  {
    title: "Tujuan Halaqah Sore",
    rules: [
      "Meningkatkan kualitas bacaan Al-Qur’an melalui pembelajaran dan praktik Tahsin.",
      "Mempersiapkan hafalan baru secara terarah untuk setoran pada hari berikutnya.",
      "Memastikan setiap santri benar-benar memahami dan menguasai hafalan yang telah dipersiapkan.",
      "Membangun kedisiplinan, tanggung jawab, dan kemandirian santri dalam mempersiapkan hafalan."
    ]
  },
  {
    title: "Durasi dan Pembagian Waktu (30 Menit Pertama — Tahsin)",
    rules: [
      "Pembukaan dan persiapan halaqah.",
      "Penyampaian materi Tahsin sesuai target pembelajaran.",
      "Guru memberikan contoh bacaan secara talaqqi.",
      "Santri mengikuti dan mempraktikkan bacaan secara bersama maupun individu.",
      "Guru melakukan koreksi terhadap kesalahan makhraj, sifat huruf, hukum tajwid, panjang-pendek, dan aspek bacaan lainnya.",
      "Guru memastikan santri memahami materi sebelum masuk ke sesi berikutnya."
    ]
  },
  {
    title: "Durasi dan Pembagian Waktu (30 Menit Kedua — Persiapan Hafalan Baru)",
    rules: [
      "Santri mempersiapkan hafalan baru yang akan disetorkan pada hari berikutnya.",
      "Santri membaca ayat yang akan dihafal dengan memperhatikan mushaf dan menerapkan kaidah Tahsin yang telah dipelajari.",
      "Santri melakukan pengulangan hafalan secara mandiri maupun berpasangan.",
      "Guru melakukan uji acak kepada santri untuk memastikan hafalan benar-benar telah dipersiapkan, bukan sekadar dibaca atau dihafalkan tanpa penguasaan. (Misal: Melanjutkan ayat, membaca secara acak, menyebutkan awal/akhir ayat, membaca tanpa mushaf).",
      "Santri yang belum menguasai hafalan diberikan arahan dan diminta mengulang persiapannya."
    ]
  },
  {
    title: "Ketentuan Santri",
    rules: [
      "Hadir tepat waktu dan mengikuti halaqah sampai selesai.",
      "Membawa mushaf dan perlengkapan yang diperlukan.",
      "Mengikuti seluruh rangkaian kegiatan dengan tertib dan sungguh-sungguh.",
      "Menjaga adab terhadap Al-Qur’an, guru, dan teman halaqah.",
      "Tidak melakukan aktivitas lain yang tidak berkaitan dengan kegiatan halaqah.",
      "Menggunakan waktu persiapan hafalan secara efektif dan tidak bergantung kepada teman.",
      "Siap mengikuti uji acak yang dilakukan oleh guru.",
      "Mempersiapkan hafalan sesuai target yang telah ditentukan.",
      "Tidak diperkenankan mengatakan “sudah hafal” apabila belum mampu membaca hafalan dengan lancar ketika diuji."
    ]
  },
  {
    title: "Ketentuan Guru/Pembimbing Halaqah",
    rules: [
      "Memulai dan mengakhiri halaqah sesuai waktu yang telah ditentukan.",
      "Menyampaikan materi Tahsin secara terarah dan tidak menghabiskan waktu hanya untuk ceramah.",
      "Memberikan contoh bacaan yang benar sebelum santri mempraktikkannya, dan memastikan setiap santri mendapatkan kesempatan praktik.",
      "Melakukan pengawasan selama persiapan hafalan.",
      "Melakukan uji acak secara berkala dan proporsional kepada seluruh santri.",
      "Memberikan koreksi dan arahan secara langsung terhadap kesalahan santri.",
      "Mencatat santri yang belum siap atau belum mencapai target persiapan.",
      "Tidak hanya menilai kuantitas hafalan, tetapi juga memperhatikan kelancaran dan kualitas bacaan."
    ]
  },
  {
    title: "Prinsip Pelaksanaan",
    rules: [
      "Halaqah sore bukan sekadar waktu untuk membaca dan mengulang hafalan, namun harus menghasilkan bacaan santri yang semakin baik melalui pembelajaran Tahsin.",
      "Santri pulang dari halaqah dalam kondisi siap menghadapi setoran hafalan pada hari berikutnya.",
      "Uji acak menjadi bagian penting dari halaqah sore. Tujuannya bukan untuk mencari kesalahan santri, tetapi memastikan proses persiapan hafalan benar-benar berjalan.",
      "Jangan membuat sesi 30 menit kedua hanya menjadi “waktu menghafal”. Harus ada target, pengawasan, dan uji acak."
    ]
  },
  {
    title: "Indikator Keberhasilan Halaqah Sore",
    rules: [
      "Materi Tahsin tersampaikan dan dipraktikkan.",
      "Santri aktif membaca dan memperbaiki bacaannya.",
      "Setiap santri memiliki target hafalan baru yang jelas.",
      "Santri telah mempersiapkan hafalan untuk setoran berikutnya.",
      "Guru mengetahui santri yang sudah siap dan yang masih membutuhkan pembinaan.",
      "Tidak ada santri yang hanya “hadir secara fisik”, tetapi tidak melakukan proses belajar dan persiapan hafalan."
    ]
  }
];

const SopGuruTahfizhPage = () => {
  const navigate = useNavigate();
  const { roles, role } = useAuth();
  const { toast } = useToast();
  const confirm = useConfirm();
  
  const isAdmin = roles?.includes('super_admin') || roles?.includes('admin') || role === 'super_admin' || role === 'admin';

  const [sections, setSections] = useState<SopGuruSection[]>(DEFAULT_SECTIONS);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editedSections, setEditedSections] = useState<SopGuruSection[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    fetchRules();
  }, []);

  const fetchRules = async () => {
    setIsLoading(true);
    try {
      const data = await halaqahRulesService.getRules<SopGuruData>('sop_guru');
      if (data && data.sections && data.sections.length > 0) {
        setSections(data.sections);
      }
    } catch (error) {
      console.error("Error fetching SOP Guru:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEditClick = () => {
    setEditedSections(JSON.parse(JSON.stringify(sections)));
    setIsEditMode(true);
  };

  const handleCancelEdit = () => {
    setIsEditMode(false);
    setEditedSections([]);
  };

  const handleSave = async () => {
    const validSections = editedSections.map(section => ({
      ...section,
      rules: section.rules.filter(r => r.trim() !== "")
    })).filter(s => s.title.trim() !== "" || s.rules.length > 0);

    if (validSections.length === 0) {
      toast({
        title: "Peringatan",
        description: "SOP tidak boleh kosong semua.",
        variant: "destructive"
      });
      return;
    }

    setIsSaving(true);
    try {
      await halaqahRulesService.saveRules('sop_guru', { sections: validSections });
      setSections(validSections);
      setIsEditMode(false);
      toast({
        title: "Berhasil",
        description: "SOP Guru berhasil diperbarui.",
      });
    } catch (error) {
      console.error("Error saving SOP:", error);
      toast({
        title: "Gagal",
        description: "Terjadi kesalahan saat menyimpan data.",
        variant: "destructive"
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetToDefault = async () => {
    const lanjut = await confirm({
      title: 'Reset SOP ke default?',
      description: 'Semua perubahan akan hilang.',
      confirmLabel: 'Reset',
      tone: 'danger',
    });
    if (lanjut) {
      setEditedSections(JSON.parse(JSON.stringify(DEFAULT_SECTIONS)));
    }
  };

  const handleSectionTitleChange = (sIdx: number, val: string) => {
    const newSec = [...editedSections];
    newSec[sIdx].title = val;
    setEditedSections(newSec);
  };

  const handleRuleChange = (sIdx: number, rIdx: number, val: string) => {
    const newSec = [...editedSections];
    newSec[sIdx].rules[rIdx] = val;
    setEditedSections(newSec);
  };

  const handleAddRule = (sIdx: number) => {
    const newSec = [...editedSections];
    newSec[sIdx].rules.push("");
    setEditedSections(newSec);
  };

  const handleDeleteRule = (sIdx: number, rIdx: number) => {
    const newSec = [...editedSections];
    newSec[sIdx].rules = newSec[sIdx].rules.filter((_, i) => i !== rIdx);
    setEditedSections(newSec);
  };

  const handleAddSection = () => {
    setEditedSections([...editedSections, { title: "Bagian Baru", rules: [""] }]);
  };

  const handleDeleteSection = (sIdx: number) => {
    setEditedSections(editedSections.filter((_, i) => i !== sIdx));
  };

  const getIconForSection = (idx: number) => {
    if (idx === 0) return <UserCheck size={20} className="text-[#1B4332]" />;
    if (idx === 1) return <BookOpen size={20} className="text-[#1B4332]" />;
    return <ClipboardList size={20} className="text-[#1B4332]" />;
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
                  onClick={handleResetToDefault} 
                  variant="outline" 
                  size="sm"
                  className="bg-white/10 text-white border-white/20 hover:bg-white/20 hover:text-white"
                >
                  <ClipboardList size={16} className="mr-1" /> Reset Default
                </Button>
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
              <Heart size={22} color="#fff" />
            </div>
            <div>
              <div style={{ fontSize: 11, color: THEME.accentLight, letterSpacing: 3, textTransform: "uppercase", marginBottom: 2, fontWeight: 700 }}>
                Standar Operasional
              </div>
              <h1 style={{ color: "#fff", fontSize: 24, fontWeight: 800, margin: 0, fontFamily: "Georgia, serif", lineHeight: 1.2 }}>
                SOP Guru Tahfizh<br/>(Muhaffizh/ah)
              </h1>
            </div>
          </div>
          
          <p style={{ color: "rgba(255,255,255,0.7)", fontSize: 13.5, marginTop: 16, lineHeight: 1.6, maxWidth: "90%" }}>
            Pedoman standar bagi para asatidzah dalam mengelola, membimbing, dan menjaga kualitas majelis halaqah Al-Qur'an.
          </p>
        </div>

        {/* Decorative Background Elements */}
        <div style={{ position: "absolute", top: -40, right: -40, width: 200, height: 200, borderRadius: "50%", background: "rgba(201,168,76,0.05)", pointerEvents: "none" }} />
        <div style={{ position: "absolute", bottom: -20, right: 20, width: 100, height: 100, borderRadius: "50%", background: "rgba(201,168,76,0.08)", pointerEvents: "none" }} />
      </div>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 -mt-6 relative z-20">
        
        {/* ─── SECTIONS LIST ─── */}
        <div className="space-y-6">
          {!isEditMode ? (
            sections.map((section, sIdx) => (
              <div 
                key={sIdx}
                className="rounded-3xl shadow-sm overflow-hidden"
                style={{ background: THEME.card, border: `1px solid ${THEME.border}` }}
              >
                {/* Section Header */}
                <div 
                  className="px-5 py-4 border-b flex items-center gap-3"
                  style={{ borderColor: THEME.border, background: "rgba(245, 240, 232, 0.4)" }}
                >
                  <div className="w-10 h-10 rounded-full flex items-center justify-center bg-white shadow-sm shrink-0">
                    {getIconForSection(sIdx)}
                  </div>
                  <h2 className="font-bold text-[17px]" style={{ color: THEME.primary }}>
                    {section.title}
                  </h2>
                </div>
                
                {/* Section Rules */}
                <div className="p-5 space-y-4">
                  {section.rules.map((rule, rIdx) => {
                    const parts = rule.split('**');
                    return (
                      <div key={rIdx} className="flex items-start gap-3">
                        <div 
                          className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-[12px] font-bold"
                          style={{ background: THEME.bg, color: THEME.primary, border: `1px solid ${THEME.border}` }}
                        >
                          {rIdx + 1}
                        </div>
                        <div className="flex-1 text-[14.5px] leading-relaxed" style={{ color: THEME.textMid }}>
                          {parts.map((part, i) => (
                            i % 2 === 1 ? <span key={i} className="font-bold text-[#1B4332]">{part}</span> : part
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          ) : (
            <div className="space-y-8">
              {editedSections.map((section, sIdx) => (
                <div key={sIdx} className="bg-white p-5 rounded-3xl shadow-sm border border-[#E0D8CC]">
                  <div className="flex justify-between items-center mb-4">
                    <Input 
                      value={section.title}
                      onChange={(e) => handleSectionTitleChange(sIdx, e.target.value)}
                      className="font-bold text-lg flex-1 mr-4"
                      placeholder="Judul Bagian..."
                    />
                    <Button 
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteSection(sIdx)}
                      className="text-red-500 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 size={16} className="mr-1" /> Hapus Bagian
                    </Button>
                  </div>
                  
                  <div className="space-y-4 pl-4 border-l-2 border-slate-100">
                    {section.rules.map((rule, rIdx) => (
                      <div key={rIdx} className="flex gap-3 items-start">
                        <div className="flex items-center justify-center w-6 h-6 rounded-full shrink-0 bg-slate-100 font-bold text-slate-500 mt-2 text-xs">
                          {rIdx + 1}
                        </div>
                        <Textarea 
                          value={rule}
                          onChange={(e) => handleRuleChange(sIdx, rIdx, e.target.value)}
                          className="flex-1 min-h-[60px]"
                          placeholder="Tulis aturan di sini... (gunakan **teks** untuk tebal)"
                        />
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => handleDeleteRule(sIdx, rIdx)}
                          className="text-red-500 hover:text-red-700 hover:bg-red-50 mt-1"
                        >
                          <Trash2 size={18} />
                        </Button>
                      </div>
                    ))}
                    <Button 
                      onClick={() => handleAddRule(sIdx)}
                      variant="outline"
                      size="sm"
                      className="border-dashed mt-2 ml-9"
                    >
                      <Plus size={14} className="mr-1" /> Tambah Aturan
                    </Button>
                  </div>
                </div>
              ))}
              
              <Button 
                onClick={handleAddSection}
                variant="outline"
                className="w-full border-dashed bg-white"
              >
                <Plus size={16} className="mr-2" /> Tambah Bagian Baru
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SopGuruTahfizhPage;
