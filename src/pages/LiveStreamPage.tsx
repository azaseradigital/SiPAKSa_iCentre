import React, { useState, useEffect, useRef } from 'react';
import { 
  ChevronLeft, 
  Video, 
  Share2, 
  Info,
  ExternalLink,
  Radio,
  Facebook,
  Play,
  Loader2,
  AlertCircle,
  Pause,
  Volume2,
  VolumeX,
  Tv,
  Music
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

import { ref, onValue } from '@/services/d1/rtdbShim';

interface KajianItem {
  title: string;
  time: string;
  speaker: string;
  channel: string;
  url: string;
}

const KAJIAN_LIST: KajianItem[] = [
  { 
    title: 'Shahih Fiqh as Sunnah', 
    time: 'Setiap Hari, 05:30 – 07:00 WIB', 
    speaker: 'Ustadz Dr. Musyaffa Ad-Dariny, Lc., M.A.',
    channel: 'Radio Rodja',
    url: 'https://www.youtube.com/embed/kY6q6Gk4v7I' // Playable representative video ID
  },
  { 
    title: 'Al Adabul Mufrod', 
    time: 'Setiap Hari, 20:00 – 21:30 WIB', 
    speaker: 'Ustadz Dr. Syafiq Riza Basalamah, Lc., M.A.',
    channel: 'Radio Rodja',
    url: 'https://www.youtube.com/embed/s889f8P7hX8' // Playable representative video ID
  },
  { 
    title: "Syarah Aqidah Ahlussunnah Wal Jama'ah", 
    time: 'Setiap Hari, 22:00 – 23:30 WIB', 
    speaker: 'Ustadz Yazid Abdul Qadir Jawas',
    channel: 'Radio Rodja',
    url: 'https://www.youtube.com/embed/4Wl9D9d2R8c' // Playable representative video ID
  },
];

// ─── Rodja TV audio stream URLs (from radioislamindonesia.com aggregator)
const RODJA_AUDIO_URLS = [
  'https://radioislamindonesia.com/rodja.mp3',
  'https://live2.radiorodja.com/rodja-low.mp3',
];

// ─── Rodja TV live stream video source URLs
const RODJA_TV_URLS = [
  'https://rodjatv.com/rodjatv/live.m3u8',
  'https://tv.rodja.live/live/ngrp:rodja_all/playlist.m3u8'
];

const LiveStreamPage = () => {
  const navigate = useNavigate();
  const { role } = useAuth();
  const isParent = role === 'ortu';
  const [liveSettings, setLiveSettings] = useState<any>(null);
  const [fbIframeLoading, setFbIframeLoading] = useState(true);
  const [fbIframeError, setFbIframeError] = useState(false);
  const [audioSrcIndex, setAudioSrcIndex] = useState(0);
  const [shareSuccess, setShareSuccess] = useState(false);
  
  // ─── Stream Tab Switcher State
  const [activeTab, setActiveTab] = useState<'fb' | 'rodja-tv' | 'audio' | 'youtube'>('fb');

  // ─── Custom Audio Player State
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);

  // ─── HLS Live Video Player (Rodja TV inline) State
  const rodjaVideoRef = useRef<HTMLVideoElement | null>(null);
  const hlsInstanceRef = useRef<any>(null);
  const [hlsLoaded, setHlsLoaded] = useState(false);
  const [rodjaTvSrcIndex, setRodjaTvSrcIndex] = useState(0);
  const [rodjaVideoLoading, setRodjaVideoLoading] = useState(true);
  const [rodjaVideoError, setRodjaVideoError] = useState(false);

  // ─── Active YouTube Video State (for inline playing from Kajian Selanjutnya)
  const [activeYoutubeUrl, setActiveYoutubeUrl] = useState<string | null>(null);
  const [activeYoutubeTitle, setActiveYoutubeTitle] = useState<string | null>(null);

  // ─── Fetch live settings dari D1 (koleksi `live_settings`) via rtdbShim
  useEffect(() => {
    const liveRef = ref('live_settings');
    const unsubscribe = onValue(liveRef, (snapshot) => {
      if (snapshot.exists()) {
        const val = snapshot.val();
        setLiveSettings(val);
        if (val?.is_active) {
          setActiveTab('fb');
        }
      }
    });
    return () => unsubscribe();
  }, []);

  // ─── Reset FB iframe state when liveSettings changes
  useEffect(() => {
    setFbIframeLoading(true);
    setFbIframeError(false);
  }, [liveSettings?.live_id, liveSettings?.is_active]);

  // ─── Load HLS.js from CDN dynamically for inline video streaming
  useEffect(() => {
    if ((window as any).Hls) {
      setHlsLoaded(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/hls.js@latest';
    script.async = true;
    script.onload = () => setHlsLoaded(true);
    script.onerror = () => {
      console.error("Failed to load Hls.js from CDN.");
      setRodjaVideoError(true);
    };
    document.body.appendChild(script);
    return () => {
      if (document.body.contains(script)) {
        document.body.removeChild(script);
      }
    };
  }, []);

  // ─── Initialize and manage Rodja TV HLS Player
  useEffect(() => {
    if (activeTab !== 'rodja-tv' || !rodjaVideoRef.current) {
      if (hlsInstanceRef.current) {
        hlsInstanceRef.current.destroy();
        hlsInstanceRef.current = null;
      }
      return;
    }

    setRodjaVideoLoading(true);
    setRodjaVideoError(false);

    const videoElement = rodjaVideoRef.current;
    const videoSrc = RODJA_TV_URLS[rodjaTvSrcIndex];
    const HlsClass = (window as any).Hls;

    if (HlsClass && HlsClass.isSupported()) {
      const hls = new HlsClass();
      hlsInstanceRef.current = hls;
      hls.loadSource(videoSrc);
      hls.attachMedia(videoElement);
      
      hls.on(HlsClass.Events.MANIFEST_PARSED, () => {
        videoElement.play()
          .then(() => setRodjaVideoLoading(false))
          .catch((err) => {
            console.log("Auto-play blocked, waiting for interaction:", err);
            setRodjaVideoLoading(false);
          });
      });

      hls.on(HlsClass.Events.ERROR, (event: any, data: any) => {
        if (data.fatal) {
          switch (data.type) {
            case HlsClass.ErrorTypes.NETWORK_ERROR:
              console.log("Fatal HLS network error, attempting recovery...");
              hls.startLoad();
              break;
            case HlsClass.ErrorTypes.MEDIA_ERROR:
              console.log("Fatal HLS media error, attempting recovery...");
              hls.recoverMediaError();
              break;
            default:
              console.log("Fatal HLS error, attempting stream switch...");
              hls.destroy();
              hlsInstanceRef.current = null;
              
              if (rodjaTvSrcIndex < RODJA_TV_URLS.length - 1) {
                setRodjaTvSrcIndex(prev => prev + 1);
              } else {
                setRodjaVideoError(true);
                setRodjaVideoLoading(false);
              }
              break;
          }
        }
      });
    } else if (videoElement.canPlayType('application/vnd.apple.mpegurl')) {
      // Native HLS support (Safari / iOS)
      videoElement.src = videoSrc;
      videoElement.addEventListener('loadedmetadata', () => {
        videoElement.play()
          .then(() => setRodjaVideoLoading(false))
          .catch(err => {
            console.log("Native auto-play blocked:", err);
            setRodjaVideoLoading(false);
          });
      });
      videoElement.addEventListener('error', () => {
        if (rodjaTvSrcIndex < RODJA_TV_URLS.length - 1) {
          setRodjaTvSrcIndex(prev => prev + 1);
        } else {
          setRodjaVideoError(true);
          setRodjaVideoLoading(false);
        }
      });
    } else {
      // HLS not supported in this browser
      setRodjaVideoError(true);
      setRodjaVideoLoading(false);
    }

    return () => {
      if (hlsInstanceRef.current) {
        hlsInstanceRef.current.destroy();
        hlsInstanceRef.current = null;
      }
    };
  }, [activeTab, hlsLoaded, rodjaTvSrcIndex]);

  // ─── Custom Audio Controls Handlers
  const togglePlay = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        audioRef.current.play()
          .then(() => setIsPlaying(true))
          .catch((err) => {
            console.error("Audio playback error:", err);
            setIsPlaying(false);
          });
      }
    }
  };

  const toggleMute = () => {
    if (audioRef.current) {
      const newMuted = !isMuted;
      audioRef.current.muted = newMuted;
      setIsMuted(newMuted);
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = parseFloat(e.target.value);
    setVolume(v);
    if (audioRef.current) {
      audioRef.current.volume = v;
      if (v > 0) {
        audioRef.current.muted = false;
        setIsMuted(false);
      }
    }
  };

  // Sync volume with element when it updates
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

  // Reload audio stream when source changes, and resume play if active
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.load();
      if (isPlaying) {
        audioRef.current.play()
          .then(() => setIsPlaying(true))
          .catch(() => setIsPlaying(false));
      }
    }
  }, [audioSrcIndex]);

  // Pause audio when switching tabs away from audio
  useEffect(() => {
    if (activeTab !== 'audio' && isPlaying && audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
    }
  }, [activeTab]);

  // ─── Kajian Selanjutnya Click Handler (Play directly inline)
  const handleKajianClick = (item: KajianItem) => {
    let embedUrl = item.url;
    if (!item.url.includes('/embed/')) {
      if (item.url.includes('watch?v=')) {
        embedUrl = item.url.replace('watch?v=', 'embed/');
      } else if (item.url.includes('youtu.be/')) {
        embedUrl = item.url.replace('youtu.be/', 'www.youtube.com/embed/');
      }
    }
    // Add autoplay parameter to directly play on selection
    const finalUrl = embedUrl + (embedUrl.includes('?') ? '&' : '?') + 'autoplay=1&rel=0';

    setActiveYoutubeUrl(finalUrl);
    setActiveYoutubeTitle(item.title);
    setActiveTab('youtube');
  };

  // ─── Share handler using Web Share API with clipboard fallback
  const handleShare = async () => {
    const shareData = {
      title: liveSettings?.title || 'Live Streaming – At-Tauhid Al-Islamy',
      text: 'Yuk saksikan kajian live bersama kami!',
      url: window.location.href,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(window.location.href);
        setShareSuccess(true);
        setTimeout(() => setShareSuccess(false), 2500);
      }
    } catch {
      // User cancelled share – silently ignore
    }
  };

  const todayLabel = new Date().toLocaleDateString('id-ID', {
    day: 'numeric', month: 'long', year: 'numeric'
  });

  return (
    <div className="min-h-screen bg-[#07090E] text-slate-100 font-sans pb-32 selection:bg-rose-500 selection:text-white">
      {/* ── Visualizer Micro-Animation styles ── */}
      <style>{`
        @keyframes soundWave {
          0%, 100% { height: 8px; }
          50% { height: 32px; }
        }
        .bar-anim {
          animation: soundWave 1.1s ease-in-out infinite;
        }
        .bar-anim:nth-child(1) { animation-delay: 0.1s; }
        .bar-anim:nth-child(2) { animation-delay: 0.25s; }
        .bar-anim:nth-child(3) { animation-delay: 0.15s; }
        .bar-anim:nth-child(4) { animation-delay: 0.4s; }
        .bar-anim:nth-child(5) { animation-delay: 0.05s; }
        .bar-anim:nth-child(6) { animation-delay: 0.3s; }
        .bar-anim:nth-child(7) { animation-delay: 0.2s; }
        .bar-anim:nth-child(8) { animation-delay: 0.1s; }
        .bar-anim:nth-child(9) { animation-delay: 0.35s; }
      `}</style>

      {/* ── Hidden HTML5 Audio Element ── */}
      <audio
        ref={audioRef}
        preload="none"
        className="hidden"
        onError={() => {
          if (audioSrcIndex < RODJA_AUDIO_URLS.length - 1) {
            setAudioSrcIndex(i => i + 1);
          }
        }}
      >
        {RODJA_AUDIO_URLS.slice(audioSrcIndex).map((url) => (
          <source key={url} src={url} type="audio/mpeg" />
        ))}
      </audio>

      {/* ── Top Navigation (Glassmorphism Dark) ── */}
      {!isParent && (
        <div className="bg-[#0B0F19]/80 backdrop-blur-md sticky top-0 z-50 border-b border-white/5 flex items-center h-16 px-4">
          <button 
            onClick={() => navigate(-1)}
            className="absolute left-4 w-10 h-10 flex items-center justify-center rounded-xl hover:bg-white/5 transition-colors z-50"
            aria-label="Kembali"
          >
            <ChevronLeft size={24} className="text-white" />
          </button>
          <div className="flex-1 flex items-center justify-center">
            <h1 className="text-sm font-black text-white uppercase tracking-widest">
              Kajian Live Streaming
            </h1>
          </div>
        </div>
      )}

      <div className={`w-full mx-auto ${isParent ? 'px-1 pt-2 pb-12' : 'max-w-6xl px-4 pt-6'}`}>
        {isParent && (
          <button 
            onClick={() => navigate(-1)} 
            className="flex items-center gap-1.5 text-xs font-black text-slate-450 hover:text-white mb-4 active:scale-95 transition-all bg-white/5 border border-white/5 hover:bg-white/10 px-3.5 py-2 rounded-xl"
          >
            <ChevronLeft size={14} className="stroke-[3]" />
            <span>Kembali ke Beranda</span>
          </button>
        )}

        {/* ── Main Layout Grid ── */}
        <div className={isParent ? "grid grid-cols-1 gap-5" : "grid grid-cols-1 lg:grid-cols-3 gap-8"}>
          
          {/* ── Left Side: Primary Player & Info (2/3 width) ── */}
          <div className={isParent ? "space-y-5" : "lg:col-span-2 space-y-6"}>
            
            {/* ── Master Cinematic Player Panel ── */}
            <div className="bg-[#0F1423] border border-white/5 rounded-[2.5rem] p-5 shadow-2xl shadow-black/60 relative overflow-hidden">
              
              {/* Tab Selector / Stream Switcher */}
              <div className="flex bg-slate-950/70 p-1.5 rounded-full border border-white/5 max-w-md mx-auto mb-6 shrink-0 overflow-x-auto scrollbar-none relative z-10">
                <button
                  onClick={() => setActiveTab('fb')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-full text-[11px] font-black uppercase tracking-wider transition-all duration-300 whitespace-nowrap ${activeTab === 'fb' ? 'bg-blue-600 text-white shadow-md shadow-blue-900/50' : 'text-slate-400 hover:text-white'}`}
                >
                  <Facebook size={13} />
                  {liveSettings?.is_active && (
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
                  )}
                  Live FB
                </button>
                <button
                  onClick={() => setActiveTab('rodja-tv')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-full text-[11px] font-black uppercase tracking-wider transition-all duration-300 whitespace-nowrap ${activeTab === 'rodja-tv' ? 'bg-rose-600 text-white shadow-md shadow-rose-900/50' : 'text-slate-400 hover:text-white'}`}
                >
                  <Tv size={13} />
                  Rodja TV
                </button>
                <button
                  onClick={() => setActiveTab('audio')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-full text-[11px] font-black uppercase tracking-wider transition-all duration-300 whitespace-nowrap ${activeTab === 'audio' ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/50' : 'text-slate-400 hover:text-white'}`}
                >
                  <Radio size={13} />
                  Radio Audio
                </button>

                {/* Dynamic YouTube Tab */}
                {activeYoutubeUrl && (
                  <button
                    onClick={() => setActiveTab('youtube')}
                    className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-full text-[11px] font-black uppercase tracking-wider transition-all duration-300 whitespace-nowrap ${activeTab === 'youtube' ? 'bg-rose-600 text-white shadow-md shadow-rose-900/50' : 'text-slate-400 hover:text-white'}`}
                  >
                    <Video size={13} />
                    Kajian YT
                  </button>
                )}
              </div>

              {/* Player View Container */}
              <div className="relative aspect-video w-full rounded-[2rem] overflow-hidden bg-slate-950 border border-white/5 animate-all duration-500">
                
                {/* 1. Facebook Stream View */}
                {activeTab === 'fb' && (
                  liveSettings?.is_active && liveSettings?.live_id ? (
                    /* Embedded Active Facebook Stream */
                    <div className="relative w-full h-full">
                      {fbIframeLoading && !fbIframeError && (
                        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black">
                          <Loader2 size={32} className="text-blue-500 animate-spin" />
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Memuat siaran langsung...</p>
                        </div>
                      )}
                      {fbIframeError && (
                        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-slate-950 px-8 text-center">
                          <div className="w-14 h-14 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
                            <Facebook size={24} className="text-blue-400" />
                          </div>
                          <div>
                            <p className="text-sm font-black text-white">Embed Tidak Tersedia</p>
                            <p className="text-[11px] text-slate-500 leading-relaxed max-w-xs mx-auto">Facebook memblokir frame. Silakan saksikan langsung di aplikasi/web Facebook.</p>
                          </div>
                          <Button
                            className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white h-9 px-4 font-bold text-xs gap-1.5"
                            onClick={() => window.open('https://www.facebook.com/AtTauhidAlIslamyBangkaBelitungYYS/live', '_blank')}
                          >
                            <ExternalLink size={12} />
                            Tonton di Facebook
                          </Button>
                        </div>
                      )}
                      <iframe
                        key={`${liveSettings.live_id}`}
                        src={`https://www.facebook.com/plugins/video.php?href=https%3A%2F%2Fwww.facebook.com%2Ffacebook%2Fvideos%2F${liveSettings.live_id}%2F&show_text=false&t=0`}
                        className="w-full h-full border-none"
                        style={{ overflow: 'hidden' }}
                        scrolling="no"
                        frameBorder="0"
                        allowFullScreen={true}
                        allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                        onLoad={() => setFbIframeLoading(false)}
                        onError={() => { setFbIframeLoading(false); setFbIframeError(true); }}
                      />
                    </div>
                  ) : (
                    /* Offline Placeholder */
                    <div
                      onClick={() => window.open('https://www.facebook.com/AtTauhidAlIslamyBangkaBelitungYYS', '_blank')}
                      className="relative w-full h-full flex flex-col items-center justify-center gap-4 px-8 text-center cursor-pointer group select-none bg-gradient-to-br from-[#0B0F19] to-slate-950"
                    >
                      <div className="absolute inset-0 opacity-10">
                        <div className="absolute top-10 left-10 w-44 h-44 bg-blue-500 rounded-full blur-[80px]" />
                        <div className="absolute bottom-10 right-10 w-44 h-44 bg-indigo-500 rounded-full blur-[80px]" />
                      </div>
                      <div className="relative z-10 space-y-4">
                        <div className="relative inline-block">
                          <div className="w-16 h-16 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center backdrop-blur-sm group-hover:scale-105 transition-transform duration-300">
                            <Facebook size={28} className="text-blue-400" />
                          </div>
                          <div className="absolute inset-0 rounded-full border border-blue-500/20 animate-ping" />
                        </div>
                        <div className="space-y-1">
                          <h3 className="text-base font-black text-white tracking-tight uppercase">Belum Ada Live Siaran</h3>
                          <p className="text-[11px] text-slate-400 max-w-sm mx-auto leading-relaxed">
                            Kajian saat ini sedang offline. Ikuti halaman Facebook resmi kami untuk notifikasi siaran langsung berikutnya.
                          </p>
                        </div>
                        <Button
                          className="rounded-2xl bg-blue-600 hover:bg-blue-500 text-white h-11 px-6 font-black text-xs gap-2 shadow-lg shadow-blue-950/40 group-hover:scale-105 transition-transform"
                          onClick={(e) => { e.stopPropagation(); window.open('https://www.facebook.com/AtTauhidAlIslamyBangkaBelitungYYS', '_blank'); }}
                        >
                          <Facebook size={14} />
                          Kunjungi Facebook At-Tauhid
                        </Button>
                      </div>
                    </div>
                  )
                )}

                {/* 2. Rodja TV Inline Video Player */}
                {activeTab === 'rodja-tv' && (
                  <div className="relative w-full h-full bg-black flex items-center justify-center">
                    {rodjaVideoLoading && !rodjaVideoError && (
                      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black/80">
                        <Loader2 size={32} className="text-rose-500 animate-spin" />
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Menghubungkan ke siaran Rodja...</p>
                      </div>
                    )}
                    {rodjaVideoError && (
                      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-slate-950 px-8 text-center">
                        <div className="w-14 h-14 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center">
                          <Tv size={24} className="text-rose-400" />
                        </div>
                        <div>
                          <p className="text-sm font-black text-white">Streaming Gagal Dimuat</p>
                          <p className="text-[11px] text-slate-500 leading-relaxed max-w-xs mx-auto">
                            Tautan siaran langsung saat ini tidak merespons. Silakan buka halaman web resmi Rodja TV.
                          </p>
                        </div>
                        <Button
                          className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white h-9 px-4 font-bold text-xs gap-1.5"
                          onClick={() => window.open('https://rodja.tv/live/', '_blank')}
                        >
                          <ExternalLink size={12} />
                          Buka Website Rodja TV
                        </Button>
                      </div>
                    )}
                    <video
                      ref={rodjaVideoRef}
                      controls
                      playsInline
                      className="w-full h-full object-contain"
                      onPlay={() => setRodjaVideoLoading(false)}
                      onPlaying={() => setRodjaVideoLoading(false)}
                    />
                  </div>
                )}

                {/* 3. Custom Audio Streaming View */}
                {activeTab === 'audio' && (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-br from-[#071311] via-[#0b121c] to-slate-950">
                    <div className="flex flex-col items-center space-y-4 w-full max-w-md">
                      
                      {/* Artwork Indicator */}
                      <div className="relative select-none">
                        <div className={`w-20 h-20 rounded-full bg-gradient-to-br from-emerald-500/20 to-teal-600/30 border border-emerald-500/30 flex items-center justify-center shadow-lg relative z-10 ${isPlaying ? 'animate-[spin_12s_linear_infinite]' : ''}`}>
                          <Music size={26} className="text-emerald-400" />
                        </div>
                        {isPlaying && (
                          <div className="absolute inset-0 rounded-full border border-emerald-500/20 animate-ping" />
                        )}
                      </div>

                      {/* Info & Sound Wave Visualizer */}
                      <div className="text-center space-y-1">
                        <h4 className="text-sm font-black text-white uppercase tracking-wider">Radio Rodja 756 AM</h4>
                        <p className="text-[10px] text-emerald-400 font-bold uppercase tracking-widest">Menebar Cahaya Sunnah</p>
                      </div>

                      {/* Visualizer and play button */}
                      <div className="w-full flex flex-col items-center space-y-4">
                        {/* CSS animated audio bars */}
                        <div className="flex items-end justify-center gap-1 h-9 w-full">
                          <div className={`w-0.5 bg-emerald-500 rounded-full transition-all duration-300 ${isPlaying ? 'bar-anim' : 'h-1.5'}`} />
                          <div className={`w-0.5 bg-emerald-500 rounded-full transition-all duration-300 ${isPlaying ? 'bar-anim' : 'h-3'}`} />
                          <div className={`w-0.5 bg-emerald-500 rounded-full transition-all duration-300 ${isPlaying ? 'bar-anim' : 'h-1'}`} />
                          <div className={`w-0.5 bg-emerald-500 rounded-full transition-all duration-300 ${isPlaying ? 'bar-anim' : 'h-4'}`} />
                          <div className={`w-0.5 bg-emerald-500 rounded-full transition-all duration-300 ${isPlaying ? 'bar-anim' : 'h-2'}`} />
                          <div className={`w-0.5 bg-emerald-500 rounded-full transition-all duration-300 ${isPlaying ? 'bar-anim' : 'h-3.5'}`} />
                          <div className={`w-0.5 bg-emerald-500 rounded-full transition-all duration-300 ${isPlaying ? 'bar-anim' : 'h-1.5'}`} />
                        </div>

                        {/* Controls Bar */}
                        <div className="flex items-center justify-center gap-4 w-full">
                          {/* Play/Pause Circle Button */}
                          <button
                            onClick={togglePlay}
                            className="w-14 h-14 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white flex items-center justify-center shadow-lg shadow-emerald-950/80 hover:scale-105 active:scale-95 transition-all"
                            aria-label={isPlaying ? 'Pause' : 'Play'}
                          >
                            {isPlaying ? <Pause size={22} className="fill-current" /> : <Play size={22} className="translate-x-0.5 fill-current" />}
                          </button>
                        </div>

                        {/* Volume & Server Controls */}
                        <div className="w-full max-w-xs space-y-3 pt-2">
                          <div className="flex items-center gap-2">
                            <button onClick={toggleMute} className="text-slate-400 hover:text-white transition-colors">
                              {isMuted || volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
                            </button>
                            <input
                              type="range"
                              min="0"
                              max="1"
                              step="0.01"
                              value={isMuted ? 0 : volume}
                              onChange={handleVolumeChange}
                              className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                            />
                          </div>
                          
                          {/* Server Buttons */}
                          <div className="flex justify-center gap-1.5">
                            <button
                              onClick={() => setAudioSrcIndex(0)}
                              className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all ${audioSrcIndex === 0 ? 'bg-emerald-600 text-white shadow-md' : 'bg-slate-900 text-slate-400 hover:text-white'}`}
                            >
                              Server 1
                            </button>
                            <button
                              onClick={() => setAudioSrcIndex(1)}
                              className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all ${audioSrcIndex === 1 ? 'bg-emerald-600 text-white shadow-md' : 'bg-slate-900 text-slate-400 hover:text-white'}`}
                            >
                              Server 2
                            </button>
                          </div>
                          
                          {audioSrcIndex > 0 && (
                            <div className="flex items-center justify-center gap-1 text-[9px] text-amber-500 font-bold uppercase tracking-wider">
                              <AlertCircle size={10} />
                              <span>Server Cadangan Aktif</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 4. YouTube Video Player */}
                {activeTab === 'youtube' && activeYoutubeUrl && (
                  <div className="relative w-full h-full bg-black">
                    <iframe
                      className="w-full h-full border-none animate-fade-in"
                      src={activeYoutubeUrl}
                      title={activeYoutubeTitle || "YouTube Video Player"}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                  </div>
                )}

              </div>
              
              {/* Bottom status bar in player container */}
              <div className="mt-4 px-4 py-2.5 bg-slate-950/50 rounded-2xl border border-white/5 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${liveSettings?.is_active && activeTab === 'fb' ? 'bg-rose-500 animate-pulse' : 'bg-slate-600'}`} />
                  <span className="font-bold text-slate-300 uppercase tracking-widest text-[10px]">
                    {activeTab === 'fb' ? (liveSettings?.is_active ? 'Status: Live Sekarang' : 'Status: Offline') : activeTab === 'rodja-tv' ? 'Status: 24 Jam Online' : activeTab === 'audio' ? 'Status: Audio Streaming' : `Kajian: ${activeYoutubeTitle}`}
                  </span>
                </div>
                {activeTab === 'fb' && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2 text-[10px] text-blue-400 hover:bg-blue-500/10 font-bold gap-1 rounded-lg uppercase tracking-wider"
                    onClick={() => window.open('https://www.facebook.com/AtTauhidAlIslamyBangkaBelitungYYS/live', '_blank')}
                  >
                    <ExternalLink size={10} />
                    FB Live
                  </Button>
                )}
                {activeTab === 'rodja-tv' && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2 text-[10px] text-rose-400 hover:bg-rose-500/10 font-bold gap-1 rounded-lg uppercase tracking-wider"
                    onClick={() => window.open('https://rodja.tv/live/', '_blank')}
                  >
                    <ExternalLink size={10} />
                    Rodja.tv
                  </Button>
                )}
              </div>
            </div>

            {/* ── Dynamic Stream Info Detail Card ── */}
            <div className="bg-[#0F1423] border border-white/5 rounded-[2.5rem] p-6 space-y-4 shadow-xl">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-2">
                  <h2 className="text-xl font-black text-white tracking-tight leading-snug">
                    {activeTab === 'youtube' && activeYoutubeTitle ? activeYoutubeTitle : (liveSettings?.title || 'Kajian Rutin At-Tauhid')}
                  </h2>
                  <div className="flex flex-wrap items-center gap-3">
                    <Badge className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold text-[9px] px-2 py-0.5 uppercase tracking-widest">
                      {activeTab === 'youtube' ? 'YouTube Archive' : (liveSettings?.location || 'Masjid At-Tauhid')}
                    </Badge>
                    <div className="w-1 h-1 rounded-full bg-white/10" />
                    <span className="text-slate-400 font-black text-[9px] uppercase tracking-widest">
                      {activeTab === 'youtube' ? 'Rekaman Kajian' : (liveSettings?.date || todayLabel)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {/* Share button */}
                  <Button
                    size="sm"
                    className="rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 text-white h-9 px-3.5 font-bold text-[11px] uppercase tracking-wider gap-1.5"
                    onClick={handleShare}
                  >
                    {shareSuccess ? (
                      <>✓ Tersalin</>
                    ) : (
                      <><Share2 size={13} /> Bagikan</>
                    )}
                  </Button>
                  {(activeTab === 'youtube' && activeYoutubeUrl) ? (
                    <Button
                      size="sm"
                      className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white h-9 px-3.5 font-bold text-[11px] uppercase tracking-wider gap-1.5"
                      onClick={() => window.open(activeYoutubeUrl.replace('embed/', 'watch?v=').split('?')[0], '_blank')}
                    >
                      <ExternalLink size={13} />
                      Buka YT
                    </Button>
                  ) : (
                    liveSettings?.youtube_url && (
                      <Button
                        size="sm"
                        className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white h-9 px-3.5 font-bold text-[11px] uppercase tracking-wider gap-1.5"
                        onClick={() => window.open(liveSettings.youtube_url, '_blank')}
                      >
                        <ExternalLink size={13} />
                        YouTube
                      </Button>
                    )
                  )}
                </div>
              </div>

              {/* About Section */}
              <div className="pt-4 border-t border-white/5 flex gap-4">
                <div className="w-10 h-10 bg-rose-500/10 border border-rose-500/20 rounded-xl flex items-center justify-center text-rose-400 shrink-0">
                  <Info size={20} />
                </div>
                <div className="space-y-1 flex-1">
                  <h3 className="text-xs font-black text-white uppercase tracking-wider">
                    {activeTab === 'youtube' ? 'Deskripsi Kajian' : 'Tentang Kajian'}
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {activeTab === 'youtube' ? `Anda sedang memutar arsip rekaman kajian "${activeYoutubeTitle}". Anda dapat membagikan video ini atau membukanya langsung di YouTube.` : (liveSettings?.description || "Saksikan kajian rutin Islam ilmiah bersama para asatidzah membahas aqidah, fikih, adab, akhlak, dan ilmu syar'i lainnya sesuai Al-Qur'an dan As-Sunnah.")}
                  </p>
                </div>
              </div>
            </div>

            {/* ── Optional Admin-configured YouTube Archive player ── */}
            {liveSettings?.youtube_enabled && liveSettings?.youtube_url && activeTab !== 'youtube' && (
              <div className="bg-[#0F1423] border border-white/5 rounded-[2.5rem] p-5 shadow-xl space-y-4">
                <div className="flex items-center justify-between px-2">
                  <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-500 animate-pulse" />
                    Arsip Rekaman Kajian (YouTube)
                  </h3>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2 text-[10px] text-emerald-400 hover:bg-emerald-500/10 font-bold gap-1 rounded-lg uppercase tracking-wider"
                    onClick={() => window.open(liveSettings.youtube_url, '_blank')}
                  >
                    <ExternalLink size={10} />
                    Buka YouTube
                  </Button>
                </div>
                <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-black border border-white/5">
                  <iframe
                    className="w-full h-full border-none"
                    src={liveSettings.youtube_url
                      .replace('watch?v=', 'embed/')
                      .replace('youtu.be/', 'www.youtube.com/embed/')
                      + (liveSettings.youtube_url.includes('embed') ? '' : '?autoplay=0&rel=0')}
                    title="YouTube Archive Player"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                </div>
              </div>
            )}

          </div>

          {/* ── Right Side: Kajian Selanjutnya (1/3 width) ── */}
          <div className={isParent ? "space-y-5" : "space-y-6"}>
            
            <div className="bg-[#0F1423] border border-white/5 rounded-[2.5rem] p-6 space-y-5 shadow-xl">
              <h3 className="text-xs font-black text-white uppercase tracking-[0.2em] px-1 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                Kajian Selanjutnya
              </h3>

              <div className="space-y-3">
                {KAJIAN_LIST.map((item, i) => (
                  <div
                    key={i}
                    onClick={() => handleKajianClick(item)}
                    className={`flex items-center gap-3.5 p-3.5 rounded-2xl border transition-all duration-300 group cursor-pointer ${activeTab === 'youtube' && activeYoutubeTitle === item.title ? 'bg-rose-500/10 border-rose-500/40' : 'bg-slate-950/60 border-white/5 hover:bg-white/[0.02] hover:border-rose-500/20'}`}
                  >
                    <div className={`w-10 h-10 border rounded-xl flex items-center justify-center transition-all ${activeTab === 'youtube' && activeYoutubeTitle === item.title ? 'bg-rose-500 text-white border-rose-400' : 'bg-gradient-to-br from-rose-500/10 to-rose-600/10 border-rose-500/20 text-rose-400 group-hover:scale-105'}`}>
                      <Video size={16} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className={`font-bold text-xs truncate transition-colors ${activeTab === 'youtube' && activeYoutubeTitle === item.title ? 'text-rose-400' : 'text-white group-hover:text-rose-400'}`}>{item.title}</h4>
                      <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">{item.time}</p>
                      <p className="text-[8px] font-bold text-rose-400 uppercase tracking-wider mt-0.5">{item.speaker}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <ChevronLeft className={`rotate-180 transition-all transform ${activeTab === 'youtube' && activeYoutubeTitle === item.title ? 'text-rose-400 translate-x-0.5' : 'text-slate-500 group-hover:text-rose-400 group-hover:translate-x-0.5'}`} size={16} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2">
                <Button
                  className="w-full rounded-2xl bg-white/5 border border-white/5 hover:bg-white/10 text-white h-11 font-bold text-xs gap-1.5 uppercase tracking-wider"
                  onClick={() => window.open('https://www.youtube.com/results?search_query=radio+rodja+kajian', '_blank')}
                >
                  <Video size={14} />
                  Semua Kajian Rodja
                  <ExternalLink size={12} />
                </Button>
              </div>
            </div>

            {/* Quick Informative Footer Box */}
            <div className="bg-[#0F1423]/40 border border-white/5 rounded-3xl p-5 text-center text-[10px] text-slate-500 leading-relaxed uppercase tracking-wider">
              Radio Rodja - Dakwah Islam Ahlussunnah wal Jama'ah
              <br />
              756 AM &amp; 100.1 FM
            </div>

          </div>

        </div>
      </div>
    </div>
  );
};

export default LiveStreamPage;
