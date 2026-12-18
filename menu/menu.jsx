import React, { useState, useEffect } from 'react';
import { 
  UserCheck, 
  AlertCircle, 
  BookOpen, 
  Calendar, 
  Bell, 
  Users, 
  Briefcase, 
  FileText, 
  Eye, 
  ClipboardList, 
  Heart, 
  DollarSign, 
  User, 
  Home, 
  MessageCircle,
  Globe,
  CreditCard,
  Settings,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

export default function PonpesApp() {
  const [activeTab, setActiveTab] = useState('home');
  const [currentSlide, setCurrentSlide] = useState(0);
  const userName = "Ahmad";

  // Auto slide every 4 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 4000);

    return () => clearInterval(interval);
  }, []);

  const slides = [
    {
      image: 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=800&q=80',
      title: 'Kegiatan Tahfidz Pagi',
      desc: 'Santri sedang menghafal Al-Quran'
    },
    {
      image: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=800&q=80',
      title: 'Pembelajaran Kitab',
      desc: 'Kajian kitab kuning bersama ustadz'
    },
    {
      image: 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=800&q=80',
      title: 'Kegiatan Olahraga',
      desc: 'Santri berlatih futsal'
    }
  ];

  const menuItems = [
    { icon: UserCheck, label: 'Absensi', color: 'bg-emerald-500', isNew: false },
    { icon: AlertCircle, label: 'Pelanggaran', color: 'bg-rose-500', isNew: false },
    { icon: BookOpen, label: 'Tahfidz', color: 'bg-teal-500', isNew: false },
    { icon: Calendar, label: 'Jadwal Kegiatan', color: 'bg-blue-500', isNew: false },
    { icon: Bell, label: 'Pengumuman', color: 'bg-amber-500', isNew: true },
    { icon: Users, label: 'Wali Santri', color: 'bg-purple-500', isNew: false },
    { icon: Briefcase, label: 'Giat Kepsek', color: 'bg-indigo-600', isNew: false },
    { icon: FileText, label: 'Laporan Santri', color: 'bg-cyan-500', isNew: false },
    { icon: Eye, label: 'Muroqobah', color: 'bg-green-600', isNew: false },
    { icon: ClipboardList, label: 'SPMB', color: 'bg-orange-500', isNew: false },
    { icon: Heart, label: 'Motivasi', color: 'bg-pink-500', isNew: false },
    { icon: DollarSign, label: 'Donasi', color: 'bg-lime-600', isNew: false },
    { icon: Globe, label: 'Website Pondok', color: 'bg-sky-500', isNew: false },
    { icon: CreditCard, label: 'Pembayaran', color: 'bg-violet-500', isNew: true },
    { icon: Settings, label: 'Pengaturan', color: 'bg-slate-600', isNew: false },
  ];

  const nextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % slides.length);
  };

  const prevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length);
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-500 to-teal-500 px-6 py-6 shadow-lg">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-md">
              <BookOpen className="text-emerald-600" size={24} strokeWidth={2.5} />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">Ponpes IC At Tauhid</h1>
              <p className="text-xs text-emerald-100">Portal Guru & Wali Santri</p>
            </div>
          </div>
          <div className="relative">
            <div className="w-10 h-10 bg-white bg-opacity-20 rounded-full flex items-center justify-center">
              <Bell className="text-white" size={20} />
            </div>
            <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center font-bold">3</span>
          </div>
        </div>
        
        <div className="bg-white bg-opacity-20 backdrop-blur-sm rounded-2xl p-3">
          <p className="text-xs text-white font-medium">السَّلاَمُ عَلَيْكُمْ</p>
          <p className="text-lg font-bold text-white mt-0.5">{userName}</p>
          <p className="text-xs text-emerald-100 mt-0.5">Semoga hari ini penuh berkah</p>
        </div>
      </div>

      {/* Slider Kegiatan Santri */}
      <div className="px-6 py-6">
        <h2 className="text-lg font-bold text-gray-800 mb-4">Kegiatan Santri</h2>
        <div className="relative rounded-3xl overflow-hidden shadow-xl">
          <div className="relative h-52 overflow-hidden">
            {slides.map((slide, index) => (
              <div
                key={index}
                className={`absolute inset-0 transition-all duration-700 ease-in-out ${
                  index === currentSlide 
                    ? 'opacity-100 translate-x-0' 
                    : index < currentSlide 
                      ? 'opacity-0 -translate-x-full' 
                      : 'opacity-0 translate-x-full'
                }`}
              >
                <img 
                  src={slide.image} 
                  alt={slide.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent"></div>
                <div className="absolute bottom-0 left-0 right-0 p-5">
                  <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/20">
                    <h3 className="text-white font-bold text-base">{slide.title}</h3>
                    <p className="text-white/90 text-sm mt-1">{slide.desc}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
          
          <button 
            onClick={prevSlide}
            className="absolute left-3 top-1/2 -translate-y-1/2 bg-white/90 backdrop-blur-sm rounded-full p-2.5 shadow-lg hover:bg-white hover:scale-110 transition-all z-10"
          >
            <ChevronLeft className="text-gray-800" size={20} strokeWidth={2.5} />
          </button>
          
          <button 
            onClick={nextSlide}
            className="absolute right-3 top-1/2 -translate-y-1/2 bg-white/90 backdrop-blur-sm rounded-full p-2.5 shadow-lg hover:bg-white hover:scale-110 transition-all z-10"
          >
            <ChevronRight className="text-gray-800" size={20} strokeWidth={2.5} />
          </button>
          
          <div className="absolute bottom-5 left-0 right-0 flex justify-center space-x-2 z-10">
            {slides.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentSlide(index)}
                className={`h-2 rounded-full transition-all duration-300 ${
                  currentSlide === index 
                    ? 'bg-white w-8 shadow-lg' 
                    : 'bg-white/50 w-2 hover:bg-white/70'
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Menu Grid */}
      <div className="px-6 pb-6">
        <h2 className="text-lg font-bold text-gray-800 mb-4">Menu Utama</h2>
        <div className="grid grid-cols-3 gap-5">
          {menuItems.map((item, index) => {
            const Icon = item.icon;
            return (
              <button
                key={index}
                className="flex flex-col items-center space-y-2 active:scale-95 transition-transform"
              >
                <div className="relative">
                  <div className={`${item.color} w-16 h-16 rounded-full flex items-center justify-center shadow-lg hover:shadow-xl transition-shadow`}>
                    <Icon className="text-white" size={28} strokeWidth={2} />
                  </div>
                  {item.isNew && (
                    <div className="absolute -top-1 -right-1 bg-purple-600 text-white text-xs font-bold px-2 py-0.5 rounded-full shadow-md">
                      New
                    </div>
                  )}
                </div>
                <span className="text-xs text-gray-700 text-center font-medium leading-tight">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Info Banner */}
      <div className="px-6 pb-6">
        <div className="bg-white rounded-2xl p-4 shadow-md border-l-4 border-emerald-500">
          <div className="flex items-start space-x-3">
            <div className="w-10 h-10 bg-emerald-500 rounded-full flex items-center justify-center flex-shrink-0">
              <Bell className="text-white" size={18} />
            </div>
            <div>
              <h3 className="font-bold text-gray-800 text-sm">Pengumuman Terbaru</h3>
              <p className="text-xs text-gray-600 mt-1">Libur Hari Raya Idul Fitri 1446 H dimulai tanggal 30 Maret 2025</p>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Navigation */}
      <div className="fixed bottom-0 left-0 right-0 bg-white shadow-2xl border-t border-gray-100">
        <div className="flex justify-around items-center px-6 py-3">
          <button
            onClick={() => setActiveTab('home')}
            className="flex flex-col items-center space-y-1 py-2"
          >
            <div className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
              activeTab === 'home' ? 'bg-emerald-500' : 'bg-transparent'
            }`}>
              <Home 
                className={activeTab === 'home' ? 'text-white' : 'text-gray-400'} 
                size={22} 
                strokeWidth={2}
              />
            </div>
            <span className={`text-xs font-medium ${
              activeTab === 'home' ? 'text-emerald-600' : 'text-gray-400'
            }`}>
              Beranda
            </span>
          </button>
          
          <button
            onClick={() => setActiveTab('absensi')}
            className="flex flex-col items-center space-y-1 py-2"
          >
            <div className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
              activeTab === 'absensi' ? 'bg-emerald-500' : 'bg-transparent'
            }`}>
              <UserCheck 
                className={activeTab === 'absensi' ? 'text-white' : 'text-gray-400'} 
                size={22} 
                strokeWidth={2}
              />
            </div>
            <span className={`text-xs font-medium ${
              activeTab === 'absensi' ? 'text-emerald-600' : 'text-gray-400'
            }`}>
              Absensi
            </span>
          </button>
          
          <button
            onClick={() => setActiveTab('pesan')}
            className="flex flex-col items-center space-y-1 py-2"
          >
            <div className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
              activeTab === 'pesan' ? 'bg-emerald-500' : 'bg-transparent'
            }`}>
              <MessageCircle 
                className={activeTab === 'pesan' ? 'text-white' : 'text-gray-400'} 
                size={22} 
                strokeWidth={2}
              />
            </div>
            <span className={`text-xs font-medium ${
              activeTab === 'pesan' ? 'text-emerald-600' : 'text-gray-400'
            }`}>
              Pesan
            </span>
          </button>
          
          <button
            onClick={() => setActiveTab('profil')}
            className="flex flex-col items-center space-y-1 py-2"
          >
            <div className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
              activeTab === 'profil' ? 'bg-emerald-500' : 'bg-transparent'
            }`}>
              <User 
                className={activeTab === 'profil' ? 'text-white' : 'text-gray-400'} 
                size={22} 
                strokeWidth={2}
              />
            </div>
            <span className={`text-xs font-medium ${
              activeTab === 'profil' ? 'text-emerald-600' : 'text-gray-400'
            }`}>
              Profil
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}