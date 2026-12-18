import React, { useState, useRef, useEffect } from 'react';
import { 
  Play, 
  Pause, 
  Volume2, 
  VolumeX, 
  Radio as RadioIcon, 
  ChevronLeft,
  Music,
  ExternalLink,
  Wifi,
  WifiOff
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';

interface Station {
  id: string;
  name: string;
  location: string;
  url: string;
  logoColor: string;
  description: string;
}

const stations: Station[] = [
  { 
    id: 'rodja', 
    name: 'Radio Rodja', 
    location: 'Bogor - 756 AM', 
    url: 'https://radioislamindonesia.com/rodja.mp3',
    logoColor: 'bg-emerald-600',
    description: 'Menebar Cahaya Sunnah'
  },
  { 
    id: 'tarbiyah', 
    name: 'Radio Tarbiyah Sunnah', 
    location: 'Bandung - 1476 AM', 
    url: 'https://radioislamindonesia.com/tarbiyah.mp3',
    logoColor: 'bg-indigo-600',
    description: 'Pusat Ilmu dan Tarbiyah'
  },
  { 
    id: 'muslim', 
    name: 'Radio Muslim', 
    location: 'Jogja - 1467 AM', 
    url: 'https://radioislamindonesia.com/muslim.mp3',
    logoColor: 'bg-blue-600',
    description: 'Memurnikan Aqidah Menebar Sunnah'
  },
  { 
    id: 'aliman', 
    name: 'Radio Al-Iman', 
    location: 'Surabaya - 846 AM', 
    url: 'https://radioislamindonesia.com/aliman.mp3',
    logoColor: 'bg-rose-600',
    description: 'Sarana Menuntut Ilmu Syar\'i'
  },
  { 
    id: 'syiar', 
    name: 'Radio Syiar Tauhid', 
    location: 'Jabodetabek - Offline', 
    url: 'https://radioislamindonesia.com/syiautauhid.mp3',
    logoColor: 'bg-amber-600',
    description: 'Dakwah Tauhid dan As-Sunnah'
  },
  { 
    id: 'mutiara', 
    name: 'Radio Mutiara Qur\'an', 
    location: 'Indonesia', 
    url: 'https://radioislamindonesia.com/mutiaraquran.mp3',
    logoColor: 'bg-teal-600',
    description: 'Indahnya Bersama Al-Qur\'an'
  }
];

const RadioDakwahPage = () => {
  const navigate = useNavigate();
  const [currentStation, setCurrentStation] = useState<Station | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = "";
      }
    };
  }, []);

  const handlePlayStation = (station: Station) => {
    if (currentStation?.id === station.id) {
      togglePlay();
      return;
    }

    setIsLoading(true);
    setError(null);
    setCurrentStation(station);
    
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = station.url;
      audioRef.current.load();
      
      audioRef.current.play()
        .then(() => {
          setIsPlaying(true);
          setIsLoading(false);
        })
        .catch((err) => {
          if (err.name === 'AbortError') return;
          console.error("Playback error:", err);
          setError("Gagal memutar stream. Periksa koneksi internet Anda.");
          setIsLoading(false);
          setIsPlaying(false);
        });
    }
  };

  const togglePlay = () => {
    if (!audioRef.current || !currentStation || isLoading) return;

    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      setIsLoading(true);
      audioRef.current.play()
        .then(() => {
          setIsPlaying(true);
          setIsLoading(false);
        })
        .catch((err) => {
          if (err.name === 'AbortError') return;
          setIsLoading(false);
          setError("Gagal memutar ulang.");
        });
    }
  };

  const handleVolumeChange = (value: number[]) => {
    const newVolume = value[0];
    setVolume(newVolume);
    if (audioRef.current) {
      audioRef.current.volume = newVolume;
    }
    if (newVolume > 0 && isMuted) {
      setIsMuted(false);
    }
  };

  const toggleMute = () => {
    if (!audioRef.current) return;
    const nextMute = !isMuted;
    setIsMuted(nextMute);
    audioRef.current.volume = nextMute ? 0 : volume;
  };

  return (
    <div className="min-h-screen bg-[#F4F1F8] font-sans pb-32">
      {/* Hidden Audio Element */}
      <audio 
        ref={audioRef} 
        preload="none" 
        onWaiting={() => setIsLoading(true)}
        onPlaying={() => setIsLoading(false)}
        onEnded={() => setIsPlaying(false)}
        onError={() => {
          setError("Stream tidak tersedia saat ini.");
          setIsLoading(false);
          setIsPlaying(false);
        }}
      />

      {/* Top Navigation */}
      <div className="bg-white/80 backdrop-blur-md sticky top-0 z-50 border-b border-indigo-100 flex items-center h-16 px-4">
        <button 
          onClick={() => navigate(-1)}
          className="absolute left-4 w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-100 transition-colors z-50"
          aria-label="Back"
        >
          <ChevronLeft size={24} className="text-indigo-900" />
        </button>
        <div className="flex-1 flex items-center justify-center">
           <h1 className="text-lg font-black text-indigo-900 tracking-tight">Radio Dakwah</h1>
        </div>
      </div>

      <div className="w-full px-6 pt-8 space-y-6">
        {/* Header Info */}
        <div className="text-center space-y-2">
           <div className="w-20 h-20 bg-gradient-to-br from-indigo-500 to-indigo-700 rounded-[2rem] flex items-center justify-center mx-auto shadow-2xl shadow-indigo-500/30 ring-4 ring-white">
              <RadioIcon size={36} className="text-white animate-pulse" />
           </div>
           <h2 className="text-xl font-black text-indigo-950 mt-5 tracking-tight">Jendela Ilmu Sunnah</h2>
           <p className="text-[10px] text-indigo-400 font-bold uppercase tracking-[0.2em]">Live Audio Streaming</p>
        </div>

        {/* Status Indicator */}
        {error && (
          <div className="bg-rose-50 border border-rose-100/50 rounded-2xl p-4 flex items-center gap-3">
             <div className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center text-rose-600">
                <WifiOff size={18} />
             </div>
             <p className="text-[10px] font-bold text-rose-600 flex-1 leading-tight">{error}</p>
          </div>
        )}

        {/* Station Grid (Native List Style) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1 mb-2">
             <h3 className="text-[10px] font-black text-indigo-900/40 uppercase tracking-[0.2em]">Daftar Stasiun</h3>
             <div className="px-2 py-0.5 bg-indigo-50 rounded-md">
                <span className="text-[8px] font-black text-indigo-400">{stations.length} Available</span>
             </div>
          </div>
          
          <div className="space-y-2.5">
            {stations.map((station) => (
              <div 
                key={station.id}
                className={`flex items-center gap-4 p-3 rounded-[1.8rem] transition-all cursor-pointer tap-active ${
                  currentStation?.id === station.id 
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' 
                    : 'bg-white border border-indigo-50/50 shadow-sm hover:shadow-md'
                }`}
                onClick={() => handlePlayStation(station)}
              >
                 <div className={`${currentStation?.id === station.id ? 'bg-white/20' : station.logoColor} w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-md`}>
                    <RadioIcon size={18} />
                 </div>
                 
                 <div className="flex-1 min-w-0">
                    <h4 className={`font-bold text-sm truncate ${currentStation?.id === station.id ? 'text-white' : 'text-indigo-950'}`}>
                       {station.name}
                    </h4>
                    <div className="flex items-center gap-1.5 mt-0.5">
                       <span className={`text-[9px] font-bold uppercase tracking-wide ${currentStation?.id === station.id ? 'text-indigo-100' : 'text-indigo-400'}`}>
                          {station.location}
                       </span>
                    </div>
                 </div>

                 <div className="shrink-0 ml-2">
                    {currentStation?.id === station.id && isPlaying ? (
                       <div className="flex gap-0.5 items-end h-3 w-5 mb-0.5">
                          <div className={`w-1 rounded-full animate-bounce ${currentStation?.id === station.id ? 'bg-white' : 'bg-indigo-500'}`} style={{ height: '60%', animationDelay: '0s' }} />
                          <div className={`w-1 rounded-full animate-bounce ${currentStation?.id === station.id ? 'bg-white' : 'bg-indigo-500'}`} style={{ height: '100%', animationDelay: '0.2s' }} />
                          <div className={`w-1 rounded-full animate-bounce ${currentStation?.id === station.id ? 'bg-white' : 'bg-indigo-500'}`} style={{ height: '40%', animationDelay: '0.4s' }} />
                       </div>
                    ) : (
                       <div className={`w-8 h-8 rounded-full flex items-center justify-center ${currentStation?.id === station.id ? 'bg-white/20 text-white' : 'bg-indigo-50 text-indigo-600 opacity-60'}`}>
                          <Play size={14} className="fill-current" />
                       </div>
                    )}
                 </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Modern Minimalist Mini-Player */}
      {currentStation && (
        <div className="fixed bottom-0 left-0 right-0 z-50 animate-in fade-in slide-in-from-bottom-5 duration-300">
           {/* Progress Line Simulation (Volume) */}
           <div className="absolute top-0 left-0 h-[2px] bg-indigo-500/20 w-full">
              <div 
                className="h-full bg-indigo-600 transition-all duration-300" 
                style={{ width: `${(isMuted ? 0 : volume) * 100}%` }} 
              />
           </div>

           <div className="bg-white/95 backdrop-blur-3xl border-t border-indigo-50 px-5 py-3 shadow-[0_-10px_30px_rgba(0,0,0,0.04)]">
              <div className="flex items-center gap-4">
                 {/* Compact Art */}
                 <div className={`${currentStation.logoColor} w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-sm shrink-0`}>
                    {isLoading ? (
                       <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                       <RadioIcon size={18} />
                    )}
                 </div>
                 
                 {/* Text Info */}
                 <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                       <h4 className="font-bold text-indigo-950 text-sm truncate">{currentStation.name}</h4>
                       {isPlaying && (
                          <div className="flex gap-0.5 items-end h-2 mb-0.5">
                             <div className="w-0.5 h-full bg-indigo-500 animate-pulse" />
                             <div className="w-0.5 h-[60%] bg-indigo-400 animate-pulse delay-75" />
                             <div className="w-0.5 h-[80%] bg-indigo-500 animate-pulse delay-150" />
                          </div>
                       )}
                    </div>
                    <span className="text-[9px] font-bold text-indigo-400/60 uppercase tracking-widest">{currentStation.location}</span>
                 </div>

                 {/* Controls */}
                 <div className="flex items-center gap-4">
                    <button 
                       onClick={toggleMute} 
                       className="text-indigo-900/40 hover:text-indigo-600 transition-colors tap-active"
                    >
                       {isMuted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
                    </button>
                    
                    <button 
                      onClick={togglePlay}
                      disabled={isLoading}
                      className="w-10 h-10 rounded-full bg-indigo-900 text-white flex items-center justify-center shadow-lg shadow-indigo-900/20 tap-active"
                    >
                       {isLoading ? (
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                       ) : isPlaying ? (
                          <Pause size={18} className="fill-current" />
                       ) : (
                          <Play size={18} className="fill-current ml-0.5" />
                       )}
                    </button>
                 </div>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default RadioDakwahPage;
