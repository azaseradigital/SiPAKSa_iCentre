import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useLembaga, LembagaType, LEMBAGA_LIST } from '@/contexts/LembagaContext';
import { 
  Building2, 
  BookOpen, 
  Layers, 
  ArrowRight, 
  Sparkles, 
  LogOut, 
  Home, 
  ChevronRight
} from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';

interface LembagaCardData {
  id: LembagaType;
  code: string;
  fullName: string;
  category: string;
  desc: string;
  tags: string[];
  gradient: string;
  borderClass: string;
  badgeBg: string;
  badgeText: string;
  btnBg: string;
  btnHover: string;
  accentColor: string;
  icon: React.ReactNode;
}

export default function SelectLembagaPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { currentUser, role, logout } = useAuth();
  const { setActiveLembaga, activeLembaga, canSwitchLembaga, userAssignedLembaga } = useLembaga();

  const [rememberPreference, setRememberPreference] = useState(() => Boolean(localStorage.getItem('ict_remember_lembaga')));
  const [hoveredCard, setHoveredCard] = useState<LembagaType | null>(null);

  const handleToggleRemember = (checked: boolean) => {
    setRememberPreference(checked);
    // Tanpa ini, mengosongkan centang hanya terlihat sampai halaman dimuat ulang.
    if (!checked) localStorage.removeItem('ict_remember_lembaga');
  };

  const lembagaCards: LembagaCardData[] = [
    {
      id: 'MTA',
      code: 'MTA',
      fullName: "Manzhumah Takhoshush Al-Qur'an At-Tauhid",
      category: "Program Takhoshush Al-Qur'an",
      desc: "Program intensif takhoshush hafalan Al-Qur'an, mutqin, tajwid bersanad, dan adab penghafal Al-Qur'an.",
      tags: ["📖 Takhoshush Tahfizh", "🎯 Mutqin 30 Juz", "🕌 Asrama Takhoshush"],
      gradient: "from-teal-900/90 via-slate-900 to-teal-950",
      borderClass: "border-teal-500/40 hover:border-teal-400 hover:shadow-teal-500/20",
      badgeBg: "bg-teal-500/15 border-teal-500/30",
      badgeText: "text-teal-300",
      btnBg: "bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white shadow-teal-900/40",
      btnHover: "group-hover:border-teal-400",
      accentColor: "#0d9488",
      icon: <BookOpen className="w-7 h-7 text-teal-400" />
    },
    {
      id: 'SDITA',
      code: 'SDITA',
      fullName: "SD Islam Tahfizh Al-Qur'an At-Tauhid",
      category: "Pendidikan Dasar & Tahfizh",
      desc: "Pendidikan dasar formal yang mengintegrasikan kurikulum nasional dengan penanaman akidah shahihah & tahfizh.",
      tags: ["📚 Kurikulum Dasar", "🌱 Adab & Sunnah", "✨ Tahfizh Qur'an"],
      gradient: "from-amber-950/80 via-slate-900 to-amber-950/90",
      borderClass: "border-amber-500/40 hover:border-amber-400 hover:shadow-amber-500/20",
      badgeBg: "bg-amber-500/15 border-amber-500/30",
      badgeText: "text-amber-300",
      btnBg: "bg-gradient-to-r from-amber-600 to-yellow-600 hover:from-amber-500 hover:to-yellow-500 text-white shadow-amber-900/40",
      btnHover: "group-hover:border-amber-400",
      accentColor: "#d97706",
      icon: <BookOpen className="w-7 h-7 text-amber-400" />
    },
    {
      id: 'SMPITA',
      code: 'SMPITA',
      fullName: "SMP Islam Tahfizh Al-Qur'an At-Tauhid",
      category: "Pendidikan Menengah Pertama & Tahfizh",
      desc: "Pendidikan tingkat menengah pertama dengan fokus penguatan tahfizh Al-Qur'an, diniyah, dan kemandirian santri.",
      tags: ["📘 Menengah Pertama", "🌟 Target Hafalan", "🏃 Kemandirian"],
      gradient: "from-blue-950/80 via-slate-900 to-blue-950/90",
      borderClass: "border-blue-500/40 hover:border-blue-400 hover:shadow-blue-500/20",
      badgeBg: "bg-blue-500/15 border-blue-500/30",
      badgeText: "text-blue-300",
      btnBg: "bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white shadow-blue-900/40",
      btnHover: "group-hover:border-blue-400",
      accentColor: "#2563eb",
      icon: <BookOpen className="w-7 h-7 text-blue-400" />
    },
    {
      id: 'SMAITA',
      code: 'SMAITA',
      fullName: "SMA Islam Tahfizh Al-Qur'an At-Tauhid",
      category: "Pendidikan Menengah Atas & Tahfizh",
      desc: "Pendidikan tingkat atas dengan orientasi kelulusan 30 juz mutqin, penguasaan diniyah, serta persiapan jenjang universitas.",
      tags: ["🎓 Menengah Atas", "👑 Mutqin 30 Juz", "💡 Kepemimpinan"],
      gradient: "from-indigo-950/80 via-slate-900 to-purple-950/90",
      borderClass: "border-indigo-500/40 hover:border-indigo-400 hover:shadow-indigo-500/20",
      badgeBg: "bg-indigo-500/15 border-indigo-500/30",
      badgeText: "text-indigo-300",
      btnBg: "bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white shadow-indigo-900/40",
      btnHover: "group-hover:border-indigo-400",
      accentColor: "#4f46e5",
      icon: <BookOpen className="w-7 h-7 text-indigo-400" />
    },
  ];

  const handleSelectLembaga = (selectedId: LembagaType) => {
    setActiveLembaga(selectedId);
    if (rememberPreference) {
      localStorage.setItem('ict_remember_lembaga', selectedId);
    }
    toast({
      title: "Ruang Kerja Dipilih",
      description: `Memilih: ${LEMBAGA_LIST[selectedId]?.shortName || selectedId}`,
      variant: "success",
      duration: 1500,
    });

    if (currentUser) {
      navigate('/home');
    } else {
      navigate(`/login?lembaga=${selectedId}`);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/');
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between selection:bg-emerald-500 selection:text-white font-sans relative overflow-x-hidden">
      {/* Background Subtle Gradient Blobs */}
      <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-emerald-500/10 rounded-full blur-3xl pointer-events-none -z-10 animate-pulse" style={{ animationDuration: '8s' }} />
      <div className="absolute top-1/3 right-1/4 w-[600px] h-[600px] bg-blue-500/10 rounded-full blur-3xl pointer-events-none -z-10 animate-pulse" style={{ animationDuration: '10s' }} />
      <div className="absolute bottom-10 left-1/3 w-[450px] h-[450px] bg-purple-500/10 rounded-full blur-3xl pointer-events-none -z-10" />

      {/* Top Header Bar */}
      <header className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md sticky top-0 z-40 px-4 sm:px-8 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 p-0.5 shadow-lg shadow-emerald-950/50 flex items-center justify-center">
            <img src="/logo-ict.png" alt="Logo ICT" className="w-full h-full object-contain rounded-lg p-1" />
          </div>
          <div>
            <h1 className="text-sm font-extrabold tracking-tight text-white flex items-center gap-1.5">
              <span>iCentre</span>
              <span className="text-emerald-400">Smart</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-semibold border border-slate-700">PORTAL ASATIDZAH</span>
            </h1>
            <p className="text-[11px] text-slate-400 font-medium">Islamic Centre At-Tauhid Bangka Belitung</p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white bg-slate-900/80 hover:bg-slate-800 border border-slate-800 transition-colors"
          >
            <Home size={14} />
            <span className="hidden sm:inline">Beranda Depan</span>
          </button>

          {currentUser ? (
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-300 hover:text-rose-200 bg-rose-950/30 hover:bg-rose-900/40 border border-rose-800/40 transition-colors"
              title="Keluar Akun"
            >
              <LogOut size={14} />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          ) : (
            <button
              onClick={() => navigate('/login')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-emerald-300 hover:text-emerald-200 bg-emerald-950/30 hover:bg-emerald-900/40 border border-emerald-800/40 transition-colors"
            >
              <span>Login</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 flex-1 flex flex-col justify-center">
        
        {/* Title Section */}
        <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs font-semibold mb-3">
            <Sparkles size={14} className="text-emerald-400 animate-spin" style={{ animationDuration: '6s' }} />
            <span>Pilih Ruang Kerja Anda</span>
          </div>

          <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight mb-3">
            Pilih <span className="bg-clip-text text-transparent bg-gradient-to-r from-emerald-400 via-teal-300 to-blue-400">Lembaga Resmi</span> Ponpes
          </h2>
          
          <p className="text-sm sm:text-base text-slate-400 leading-relaxed max-w-2xl mx-auto">
            Masuk ke ruang kerja lembaga yang Anda kelola untuk menampilkan data santri, presensi, target tahfizh, dan penilaian secara terfokus tanpa distraksi data lembaga lain.
          </p>

          {/* User Info Pill */}
          {currentUser && (
            <div className="mt-4 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800 text-xs text-slate-300">
              <span className="w-2 h-2 rounded-full bg-emerald-500 ring-4 ring-emerald-500/20" />
              <span>Login sebagai: <strong>{currentUser.email}</strong></span>
              {role && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 font-bold border border-emerald-800/60 uppercase text-[10px]">
                  {role}
                </span>
              )}
            </div>
          )}
        </div>

        {/* 4 Official Institutions Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6 mb-8">
          {lembagaCards.map((card) => {
            const isHovered = hoveredCard === card.id;
            const isCurrentlyActive = activeLembaga === card.id;

            return (
              <div
                key={card.id}
                onMouseEnter={() => setHoveredCard(card.id)}
                onMouseLeave={() => setHoveredCard(null)}
                onClick={() => handleSelectLembaga(card.id)}
                className={`group relative rounded-2xl bg-gradient-to-b ${card.gradient} border ${card.borderClass} p-5 sm:p-6 transition-all duration-300 flex flex-col justify-between shadow-xl cursor-pointer hover:-translate-y-1.5 hover:shadow-2xl overflow-hidden`}
              >
                {/* Subtle Inner Glow Background */}
                <div 
                  className="absolute -top-16 -right-16 w-32 h-32 rounded-full blur-2xl opacity-20 transition-opacity duration-300 group-hover:opacity-40 pointer-events-none"
                  style={{ backgroundColor: card.accentColor }}
                />

                {/* Top Section */}
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="w-12 h-12 rounded-xl bg-slate-900/80 border border-slate-700/60 flex items-center justify-center shadow-inner group-hover:scale-110 transition-transform">
                      {card.icon}
                    </div>

                    <div className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${card.badgeBg} ${card.badgeText}`}>
                      {card.code}
                    </div>
                  </div>

                  <span className="text-[11px] font-semibold tracking-wide uppercase text-slate-400 block mb-1">
                    {card.category}
                  </span>

                  <h3 className="text-lg font-black text-white leading-snug mb-2 group-hover:text-emerald-300 transition-colors">
                    {card.fullName}
                  </h3>

                  <p className="text-xs text-slate-300/90 leading-relaxed mb-4">
                    {card.desc}
                  </p>
                </div>

                {/* Bottom Section */}
                <div>
                  {/* Tags */}
                  <div className="flex flex-wrap gap-1.5 mb-5">
                    {card.tags.map((tag, idx) => (
                      <span key={idx} className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-slate-900/70 text-slate-300 border border-slate-800">
                        {tag}
                      </span>
                    ))}
                  </div>

                  {/* Action Button */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectLembaga(card.id);
                    }}
                    className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold transition-all duration-200 flex items-center justify-center gap-2 shadow-lg ${card.btnBg}`}
                  >
                    <span>Masuk Ruang {card.code}</span>
                    <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Optional 5th Choice: Semua Lembaga (Khusus Mudir / Admin) */}
        {canSwitchLembaga && (
          <div className="max-w-3xl mx-auto w-full mb-6">
            <div 
              onClick={() => handleSelectLembaga('ALL')}
              className="group p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 border border-slate-700/70 hover:border-emerald-500/50 hover:bg-slate-850/90 transition-all duration-200 cursor-pointer shadow-lg flex flex-col sm:flex-row items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3.5 text-center sm:text-left">
                <div className="w-11 h-11 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-emerald-400 shrink-0">
                  <Layers className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center justify-center sm:justify-start gap-2">
                    <h4 className="text-sm font-bold text-white group-hover:text-emerald-300 transition-colors">
                      Pusat Terpadu (Semua 4 Lembaga)
                    </h4>
                    <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-emerald-950 text-emerald-300 border border-emerald-800">
                      ADMIN / MUDIR
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Akses agregat seluruh santri, musyrif, keuangan, dan rekapitulasi data gabungan 4 lembaga.
                  </p>
                </div>
              </div>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleSelectLembaga('ALL');
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-200 bg-slate-800 group-hover:bg-emerald-600 group-hover:text-white border border-slate-700 group-hover:border-emerald-500 transition-all duration-200 flex items-center gap-1.5 shrink-0"
              >
                <span>Buka Pusat Terpadu</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}

        {/* Preference Checkbox & Quick Note */}
        <div className="text-center space-y-3 max-w-lg mx-auto">
          <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-slate-400 hover:text-slate-300 select-none">
            <input
              type="checkbox"
              checked={rememberPreference}
              onChange={(e) => handleToggleRemember(e.target.checked)}
              className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500/40 w-4 h-4"
            />
            <span>Ingat pilihan lembaga ini untuk login berikutnya di perangkat ini</span>
          </label>

          <p className="text-[11px] text-slate-500">
            * Anda tetap dapat berganti lembaga kapan saja melalui tombol pemilih lembaga di pojok atas layar.
          </p>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/60 bg-slate-950/60 py-4 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>&copy; {new Date().getFullYear()} Pondok Pesantren Islamic Centre At-Tauhid Babel</span>
          <div className="flex items-center gap-4 text-slate-400">
            <span className="hover:text-slate-200 cursor-pointer" onClick={() => navigate('/ppak')}>Layanan PPAK Santri</span>
            <span>&bull;</span>
            <span className="hover:text-slate-200 cursor-pointer" onClick={() => navigate('/login')}>Login Wali</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
