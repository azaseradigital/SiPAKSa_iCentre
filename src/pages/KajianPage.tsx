import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ChevronLeft, 
  Calendar, 
  Clock, 
  MapPin, 
  Youtube, 
  Facebook, 
  Instagram, 
  ExternalLink,
  BookOpen,
  User,
  Radio
} from 'lucide-react';
import { AdminDataService, KajianData, ChannelDakwah } from '@/services/adminDataService';

const KajianPage = () => {
  const navigate = useNavigate();
  const [kajians, setKajians] = useState<KajianData[]>([]);
  const [channels, setChannels] = useState<ChannelDakwah[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);

    const unsubKajian = AdminDataService.subscribeToKajian(
      (data) => {
        setKajians(data.filter(k => k.isActive));
      },
      () => {
        setKajians([]);
        setLoading(false);
      }
    );
    const unsubChannels = AdminDataService.subscribeToChannels(
      (data) => {
        setChannels(data.filter(c => c.isActive));
        setLoading(false);
      },
      () => {
        setChannels([]);
        setLoading(false);
      }
    );

    return () => {
      unsubKajian();
      unsubChannels();
    };
  }, []);

  const getPlatformIcon = (platform: string) => {
    switch (platform.toLowerCase()) {
      case 'youtube': return <Youtube size={18} />;
      case 'facebook': return <Facebook size={18} />;
      case 'instagram': return <Instagram size={18} />;
      default: return <ExternalLink size={18} />;
    }
  };

  return (
    <div className="pb-12">
      {/* Header */}
      <div className="bg-emerald-700 pt-12 pb-20 px-6 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white rounded-full -mr-20 -mt-20 blur-3xl" />
          <div className="absolute bottom-0 left-0 w-48 h-48 bg-white rounded-full -ml-10 -mb-10 blur-2xl" />
        </div>
        
        <button 
          onClick={() => navigate('/')}
          className="relative z-10 w-10 h-10 bg-white/20 backdrop-blur-lg rounded-full flex items-center justify-center text-white mb-6"
        >
          <ChevronLeft size={24} />
        </button>
        
        <div className="relative z-10">
          <h1 className="text-3xl font-black text-white mb-2">Kajian Ilmiah</h1>
          <p className="text-emerald-100 text-sm font-medium tracking-wide">Jadwal Kajian & Media Dakwah Sunnah</p>
        </div>
      </div>

      <div className="px-6 -mt-10 relative z-20">
        {/* Jadwal Kajian Section */}
        <section className="mb-10">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center text-emerald-700">
              <Calendar size={18} strokeWidth={2.5} />
            </div>
            <h2 className="text-lg font-extrabold text-slate-800">Jadwal Kajian Rutin</h2>
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2].map(i => (
                <div key={i} className="h-32 bg-white rounded-3xl animate-pulse" />
              ))}
            </div>
          ) : kajians.length > 0 ? (
            <div className="grid gap-4">
              {kajians.map((kajian) => (
                <div key={kajian.id} className="bg-white rounded-[32px] p-6 shadow-sm border border-emerald-50/50 group hover:shadow-xl hover:shadow-emerald-900/5 transition-all">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${kajian.type === 'rutin' ? 'bg-blue-50 text-blue-600' : 'bg-amber-50 text-amber-600'}`}>
                        {kajian.type}
                      </span>
                      <h3 className="text-xl font-extrabold text-slate-900 mt-2 leading-tight">{kajian.title}</h3>
                    </div>
                    <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600 group-hover:scale-110 transition-transform">
                      <BookOpen size={24} />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-y-3 gap-x-2">
                    <div className="flex items-center gap-2 text-slate-500">
                      <User size={14} className="text-emerald-500" />
                      <span className="text-xs font-bold">{kajian.ustadz}</span>
                    </div>
                    {kajian.date && (
                      <div className="flex items-center gap-2 text-slate-500">
                        <Calendar size={14} className="text-emerald-500" />
                        <span className="text-xs font-bold">{kajian.date}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-slate-500">
                      <Calendar size={14} className="text-emerald-500" />
                      <span className="text-xs font-bold">{kajian.day}</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-500">
                      <Clock size={14} className="text-emerald-500" />
                      <span className="text-xs font-bold">{kajian.time}</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-500">
                      <MapPin size={14} className="text-emerald-500" />
                      <span className="text-xs font-bold truncate">{kajian.location}</span>
                    </div>
                  </div>

                  {kajian.desc && (
                    <p className="mt-4 text-xs text-slate-400 font-medium line-clamp-2 leading-relaxed">
                      {kajian.desc}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-3xl p-10 text-center border-2 border-dashed border-emerald-100">
              <p className="text-slate-400 font-bold">Belum ada jadwal kajian terbaru.</p>
            </div>
          )}
        </section>

        {/* Media Dakwah Section */}
        <section>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center text-blue-700">
              <Radio size={18} strokeWidth={2.5} />
            </div>
            <h2 className="text-lg font-extrabold text-slate-800">Media Dakwah Sunnah</h2>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 gap-4">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className="h-20 bg-white rounded-2xl animate-pulse" />
              ))}
            </div>
          ) : channels.length > 0 ? (
            <div className="grid grid-cols-2 gap-4">
              {channels.map((channel) => (
                <a 
                  key={channel.id}
                  href={channel.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-white p-4 rounded-3xl flex items-center gap-3 shadow-sm border border-blue-50/50 hover:border-blue-200 hover:shadow-lg transition-all"
                >
                  <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400 group-hover:text-blue-600 transition-colors">
                    {getPlatformIcon(channel.platform)}
                  </div>
                  <div>
                    <h4 className="text-[13px] font-black text-slate-800 leading-tight">{channel.name}</h4>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">{channel.platform}</p>
                  </div>
                </a>
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-3xl p-8 text-center border border-slate-100">
              <p className="text-slate-400 text-sm font-bold">Channel dakwah belum tersedia.</p>
            </div>
          )}
        </section>
      </div>

      <footer className="mt-12 text-center px-6">
        <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.2em]">Ponpes IC At Tauhid Bangka Belitung</p>
      </footer>
    </div>
  );
};

export default KajianPage;
