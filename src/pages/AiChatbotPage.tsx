import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Bot, 
  Send, 
  Trash2, 
  Copy, 
  Check, 
  Sparkles, 
  ShieldCheck, 
  BookOpen, 
  Volume2, 
  VolumeX, 
  Building2,
  GraduationCap,
  Languages,
  ShieldAlert,
  Calendar,
  FileText,
  Clock,
  Award,
  Image as ImageIcon,
  BarChart3,
  Download,
  Printer,
  Maximize2,
  X,
  Key,
  ExternalLink,
  Share2,
  CheckCircle2,
  School,
  Sparkle
} from 'lucide-react';
import domtoimage from 'dom-to-image-more';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { usePrompt } from '@/components/layout';
import { 
  sendAiChatMessage, 
  ChatMessage,
  ChartData,
  PosterData
} from '@/services/aiChatService';

const QUICK_ACTIONS = [
  {
    category: 'visual',
    icon: ImageIcon,
    label: '🎨 Desain Poster SPMB 2026/2027',
    query: 'Buatkan poster SPMB resmi Ponpes Islamic Centre At-Tauhid Babel'
  },
  {
    category: 'visual',
    icon: ImageIcon,
    label: 'Generate Poster Visual AI FLUX',
    query: 'Buatkan poster visual kegiatan Muroqobah & Tahfizh Camp IC At-Tauhid'
  },
  {
    category: 'visual',
    icon: ImageIcon,
    label: 'Generate Ilustrasi Santri AI',
    query: 'Buatkan gambar ilustrasi santri belajar hafalan Al-Qur\'an'
  },
  {
    category: 'visual',
    icon: BarChart3,
    label: 'Grafik Visual Keaktifan',
    query: 'Tampilkan grafik visual rekap keaktifan penguji Ujian Pekanan bulan ini'
  },
  {
    category: 'program',
    icon: FileText,
    label: 'Buatkan RPP / Modul Ajar',
    query: 'Buatkan draf RPP / Modul Ajar Bahasa Arab materi Hiwar perkenalan kelas 7 SMPITA 1 pertemuan lengkap dengan tujuan, kegiatan, dan asesmen.'
  },
  {
    category: 'program',
    icon: Calendar,
    label: 'Susun Silabus & Kalender',
    query: 'Buatkan silabus & kalender akademik kegiatan santri untuk 1 semester di pesantren.'
  },
  {
    category: 'ponpes',
    icon: Building2,
    label: 'Daftar Guru & Pimpinan',
    query: 'Siapa saja nama-nama Kepala Sekolah, Guru Tahfizh, Guru Diniyah, dan Wali Kelas di IC At-Tauhid?'
  },
  {
    category: 'program',
    icon: Clock,

    label: 'Jadwal Pelajaran & Piket',
    query: 'Susunkan draf jadwal harian santri termasuk halaqah pagi, sore, dan muroqobah.'
  },
  {
    category: 'bahasa_arab',
    icon: Languages,
    label: 'Mufrodat Bahasa Arab',
    query: 'Berikan 10 mufrodat Bahasa Arab harian tentang sekolah beserta harakat dan artinya.'
  },
  {
    category: 'tahfizh',
    icon: BookOpen,
    label: 'Tips Hafalan & Tajwid',
    query: 'Berikan panduan tajwid nun sukun dan tips agar hafalan Al-Qur\'an mutqin.'
  }
];


const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'msg-welcome',
    sender: 'bot',
    text: `Assalamu'alaikum warahmatullahi wabarakatuh 🌺

Selamat datang di **AI Chatbot IC At-Tauhid**!

Saya siap membantu Anda menyusun:
- 📝 **RPP, Modul Ajar, Silabus, & Kurikulum** (Tahfizh, Bahasa Arab, Diniyah, SDITA, SMAITA).
- 🗓️ **Jadwal Pelajaran, Halaqah Pagi/Sore, Piket, & Kalender Pendidikan**.
- 🏫 **Informasi Pesantren, Asrama, & Daftar Musyrif/Ustadz**.
- 🇸🇦 **Pembelajaran Bahasa Arab & Tajwid Al-Qur'an**.

Silakan ketik permintaan Anda atau pilih menu cepat di bawah ini!`,
    timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    category: 'general'
  }
];

const AiChatbotPage: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const saved = localStorage.getItem('ic_ai_chat_history');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return INITIAL_MESSAGES;
      }
    }
    return INITIAL_MESSAGES;
  });
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speechEnabled, setSpeechEnabled] = useState(false);
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<'all' | 'ponpes' | 'program' | 'bahasa_arab' | 'tahfizh' | 'visual'>('all');
  const [activeImageModalUrl, setActiveImageModalUrl] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const prompt = usePrompt();

  useEffect(() => {
    localStorage.setItem('ic_ai_chat_history', JSON.stringify(messages));
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSendMessage = async (textToSend?: string) => {
    const query = textToSend || inputValue;
    if (!query.trim() || isTyping) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: query.trim(),
      timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    if (!textToSend) setInputValue('');
    setIsTyping(true);

    try {
      const response = await sendAiChatMessage(query.trim(), messages);

      const botMsg: ChatMessage = {
        id: `bot-${Date.now()}`,
        sender: 'bot',
        text: response.text,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        category: response.category,
        isGuardrailTriggered: response.isGuardrailTriggered,
        isLiveAi: response.isLiveAi,
        aiProvider: response.aiProvider,
        imageUrl: response.imageUrl,
        imagePrompt: response.imagePrompt,
        chartData: response.chartData,
        posterData: response.posterData
      };

      setMessages(prev => [...prev, botMsg]);

      if (speechEnabled && !response.isGuardrailTriggered && 'speechSynthesis' in window) {
        speakText(response.text);
      }
    } catch (error) {
      toast({
        title: 'Gagal memproses jawaban',
        description: 'Terjadi kendala pada sistem AI. Silakan coba kembali.',
        variant: 'destructive'
      });
    } finally {
      setIsTyping(false);
    }
  };

  const [downloadingPosterId, setDownloadingPosterId] = useState<string | null>(null);

  const handleDownloadPoster = async (elementId: string, filename: string = 'poster-spmb-ic-attauhid.png') => {
    const node = document.getElementById(elementId);
    if (!node) {
      toast({ title: 'Gagal Mengunduh', description: 'Elemen poster tidak ditemukan.', variant: 'destructive' });
      return;
    }
    setDownloadingPosterId(elementId);
    try {
      const scale = 2;
      const dataUrl = await domtoimage.toPng(node, {
        width: node.offsetWidth * scale,
        height: node.offsetHeight * scale,
        style: {
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          width: `${node.offsetWidth}px`,
          height: `${node.offsetHeight}px`
        }
      });
      const link = document.createElement('a');
      link.download = filename;
      link.href = dataUrl;
      link.click();
      toast({
        title: 'Poster Berhasil Diunduh! 🎨',
        description: 'File poster HD resmi telah disimpan ke perangkat Anda.'
      });
    } catch (error) {
      console.error('Download error:', error);
      toast({
        title: 'Tips Menyimpan Poster',
        description: 'Anda juga dapat melakukan screenshot layar atau klik kanan gambar dan pilih simpan.',
      });
    } finally {
      setDownloadingPosterId(null);
    }
  };

  const renderPosterFlyer = (poster: PosterData, msgId: string) => {
    const posterDomId = `poster-card-${msgId}`;
    const isDownloading = downloadingPosterId === posterDomId;

    return (
      <div className="mt-4 space-y-3">
        {/* ─── Official Digital Poster Canvas / Flyer ─── */}
        <div
          id={posterDomId}
          className="relative max-w-lg mx-auto rounded-3xl overflow-hidden shadow-2xl border-2 border-amber-500/40 bg-gradient-to-b from-[#021d15] via-[#042d21] to-[#01140e] text-white p-5 sm:p-7 select-none"
        >
          {/* AI FLUX Background Layer */}
          <div
            className="absolute inset-0 bg-cover bg-center opacity-30 mix-blend-luminosity scale-105 pointer-events-none"
            style={{ backgroundImage: `url(${poster.bgImageUrl})` }}
          />

          {/* Decorative Radial Vignette & Gold Frame */}
          <div className="absolute inset-0 bg-radial from-transparent via-[#021f17]/80 to-[#01110b] pointer-events-none" />
          <div className="absolute inset-2 border border-amber-400/30 rounded-2xl pointer-events-none" />

          {/* Header Content */}
          <div className="relative z-10 text-center space-y-1">
            <p className="text-amber-300/90 text-[11px] sm:text-xs tracking-widest font-serif">
              بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
            </p>
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[10px] sm:text-[11px] font-bold tracking-wider uppercase">
              <School className="w-3.5 h-3.5 text-amber-400" />
              Pondok Pesantren Islamic Centre At-Tauhid
            </div>
            <p className="text-[10px] text-emerald-200/70 tracking-wider">
              PANGKALPINANG · KEPULAUAN BANGKA BELITUNG
            </p>
          </div>

          {/* Main Title Badge */}
          <div className="relative z-10 text-center my-4 py-2 border-y border-amber-500/30 bg-gradient-to-r from-transparent via-amber-500/15 to-transparent">
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-amber-100 via-amber-300 to-yellow-400 drop-shadow-sm">
              {poster.title}
            </h2>
            <div className="inline-block mt-1 px-3 py-0.5 rounded-full bg-emerald-700/80 border border-emerald-400/50 text-white text-[11px] sm:text-xs font-extrabold tracking-wide shadow-xs">
              {poster.yearAcademic || 'T.A. 2026 / 2027'}
            </div>
            <p className="text-[11px] sm:text-xs text-emerald-100/90 mt-2 italic px-4 leading-relaxed font-serif">
              "{poster.tagline}"
            </p>
          </div>

          {/* 4 Official Lembaga Grid */}
          <div className="relative z-10 space-y-2">
            <p className="text-[11px] font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-400" />
              4 Jenjang Lembaga Resmi Terbuka:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {poster.institutions?.map((inst, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-xl bg-black/40 border border-emerald-500/30 backdrop-blur-md hover:border-amber-400/50 transition-colors space-y-1"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 font-black text-[11px] tracking-wide">
                      {inst.code}
                    </span>
                    <span className="text-[9px] text-emerald-300 font-semibold truncate max-w-[120px]">
                      {inst.target}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-white leading-tight">
                    {inst.name}
                  </p>
                  <p className="text-[10px] text-slate-300 leading-snug">
                    {inst.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Highlights & Features */}
          <div className="relative z-10 mt-3 pt-2.5 border-t border-emerald-500/20 space-y-1.5">
            <p className="text-[10px] font-bold text-emerald-300 uppercase tracking-wider">
              ⭐ Keunggulan & Fasilitas:
            </p>
            <div className="grid grid-cols-1 gap-1 text-[10.5px] text-slate-200">
              {poster.features.map((feat, fIdx) => (
                <div key={fIdx} className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3 h-3 text-amber-400 flex-shrink-0 mt-0.5" />
                  <span className="leading-tight">{feat}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Footer Official Info */}
          <div className="relative z-10 mt-4 pt-3 border-t border-amber-500/30 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
            <div className="space-y-0.5">
              <p className="text-[10px] text-amber-300/80 uppercase font-semibold">Pendaftaran Online Resmi:</p>
              <p className="text-xs font-black text-amber-300 tracking-wide underline underline-offset-2">
                app.hijrah-attauhid.or.id
              </p>
              <p className="text-[9.5px] text-slate-300">{poster.whatsappContact}</p>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-gradient-to-tr from-amber-500 to-yellow-400 text-slate-950 font-black text-xs shadow-md tracking-wider">
              KUOTA TERBATAS
            </div>
          </div>
        </div>

        {/* ─── Action Buttons Toolbar ─── */}
        <div className="flex flex-wrap items-center gap-2 justify-center pt-1">
          <Button
            size="sm"
            onClick={() => handleDownloadPoster(posterDomId, `poster-spmb-ic-attauhid-${Date.now()}.png`)}
            disabled={isDownloading}
            className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-md flex items-center gap-1.5 h-9 px-3"
          >
            <Download className="w-3.5 h-3.5" />
            {isDownloading ? 'Menyiapkan HD...' : 'Unduh Poster (PNG HD)'}
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              navigator.clipboard.writeText(poster.broadcastTemplate);
              toast({
                title: 'Teks WhatsApp Tersalin! 📋',
                description: 'Format siaran broadcast WhatsApp siap Anda tempel (paste) dan bagikan.'
              });
            }}
            className="border-emerald-600/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 text-xs font-semibold rounded-xl h-9 px-3 flex items-center gap-1.5"
          >
            <Share2 className="w-3.5 h-3.5 text-emerald-500" />
            Salin Pesan WA
          </Button>

          <a
            href={poster.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-300 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Website SPMB
          </a>

          <Button
            size="sm"
            variant="ghost"
            onClick={() => setActiveImageModalUrl(poster.bgImageUrl)}
            className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 text-xs h-9 px-2.5 rounded-xl flex items-center gap-1"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Visual FLUX.1
          </Button>
        </div>
      </div>
    );
  };

  const renderImageOutput = (imageUrl: string, prompt?: string) => {
    return (
      <div className="mt-3 space-y-2">
        <div className="relative group rounded-2xl overflow-hidden border border-emerald-500/40 bg-slate-950 shadow-lg">
          <img
            src={imageUrl}
            alt="AI Generated Artwork"
            className="w-full h-auto max-h-80 object-cover transition-all duration-500 group-hover:scale-102 cursor-pointer"
            onClick={() => setActiveImageModalUrl(imageUrl)}
            loading="lazy"
          />
          <div className="absolute top-2.5 right-2.5 z-10">
            <Badge className="bg-black/60 backdrop-blur-md text-emerald-300 border border-emerald-500/30 text-[9px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shadow-sm">
              <Sparkles className="w-2.5 h-2.5 text-emerald-400" />
              FLUX.1 Ultra-HD
            </Badge>
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end justify-between p-3">
            <Button
              size="sm"
              onClick={() => setActiveImageModalUrl(imageUrl)}
              className="bg-white/20 hover:bg-white/30 text-white backdrop-blur-md h-8 text-xs font-bold rounded-xl flex items-center gap-1.5"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Perbesar
            </Button>
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                onClick={() => handleSendMessage(prompt ? `Buatkan gambar visual baru tentang ${prompt.slice(0, 30)}` : 'Generate gambar visual baru')}
                disabled={isTyping}
                className="bg-slate-800/80 hover:bg-slate-700 text-slate-200 backdrop-blur-md h-8 text-xs font-medium rounded-xl flex items-center gap-1"
                title="Generate Variasi Gambar Baru"
              >
                🔄 Buat Ulang
              </Button>
              <a
                href={imageUrl}
                target="_blank"
                download="icentre-ai-artwork.jpg"
                rel="noopener noreferrer"
                className="bg-emerald-600 hover:bg-emerald-500 text-white h-8 text-xs font-bold px-3 rounded-xl flex items-center gap-1.5 shadow-md"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh HD
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderChartOutput = (chart: ChartData) => {
    const maxVal = Math.max(...chart.items.map(i => i.value), 1);
    return (
      <div className="mt-3 p-3 rounded-xl bg-slate-900/90 border border-emerald-500/30 text-white space-y-2">
        <div className="flex items-center gap-1.5 pb-1 border-b border-white/10 text-xs font-bold text-emerald-300">
          <BarChart3 className="w-3.5 h-3.5 text-emerald-400" />
          <span>{chart.title}</span>
        </div>
        <div className="space-y-1.5">
          {chart.items.map((item, i) => {
            const pct = Math.round((item.value / maxVal) * 100);
            return (
              <div key={i} className="space-y-0.5 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-200">{item.label}</span>
                  <span className="font-bold text-emerald-400">{item.value} Sesi</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${pct}%`, backgroundColor: item.color || '#10B981' }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };


  const speakText = (text: string) => {
    window.speechSynthesis.cancel();
    const cleanText = text.replace(/[*#_`-]/g, '').replace(/https?:\/\/\S+/g, '');
    const utterance = new SpeechSynthesisUtterance(cleanText.slice(0, 300));
    utterance.lang = 'id-ID';
    utterance.rate = 1.0;
    window.speechSynthesis.speak(utterance);
  };

  const handleClearHistory = () => {
    setMessages(INITIAL_MESSAGES);
    localStorage.removeItem('ic_ai_chat_history');
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    toast({
      title: 'Obrolan Dibersihkan',
      description: 'Riwayat percakapan telah dikosongkan.',
    });
  };

  const handleCopyMessage = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast({
      title: 'Teks Disalin',
      description: 'Jawaban AI berhasil disalin ke clipboard.',
    });
    setTimeout(() => setCopiedId(null), 2000);
  };

  const renderFormattedText = (text: string) => {
    const lines = text.split('\n');
    return lines.map((line, idx) => {
      if (line.startsWith('### ')) {
        return (
          <h3 key={idx} className="text-sm sm:text-base font-bold text-emerald-800 dark:text-emerald-300 mt-2 mb-1 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
            {line.replace('### ', '')}
          </h3>
        );
      }
      if (line.startsWith('## ')) {
        return (
          <h2 key={idx} className="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-3 mb-1">
            {line.replace('## ', '')}
          </h2>
        );
      }
      if (line.startsWith('# ')) {
        return (
          <h1 key={idx} className="text-lg sm:text-xl font-black text-emerald-700 dark:text-emerald-300 mt-4 mb-2">
            {line.replace('# ', '')}
          </h1>
        );
      }

      if (line.trim() === '---') {
        return <hr key={idx} className="my-2 border-slate-200 dark:border-white/10" />;
      }

      const isBullet = line.trim().startsWith('- ') || line.trim().startsWith('* ');
      const cleanLine = isBullet ? line.trim().substring(2) : line;

      const parsedElements = parseMarkdownSpans(cleanLine);

      if (isBullet) {
        return (
          <div key={idx} className="flex items-start gap-2 ml-1.5 my-0.5 text-xs sm:text-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 flex-shrink-0" />
            <div className="flex-1">{parsedElements}</div>
          </div>
        );
      }

      return (
        <p key={idx} className={`min-h-[1.2em] text-xs sm:text-sm leading-relaxed my-0.5 ${line.includes('**') ? 'font-medium' : ''}`}>
          {parsedElements}
        </p>
      );
    });
  };

  const parseMarkdownSpans = (str: string): React.ReactNode[] => {
    const regex = /(\*\*.*?\*\*|\[.*?\]\(.*?\)|`.*?`)/g;
    const parts = str.split(regex);

    return parts.map((part, pIdx) => {
      if (!part) return null;

      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={pIdx} className="font-bold text-emerald-950 dark:text-emerald-100">
            {part.slice(2, -2)}
          </strong>
        );
      }

      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code key={pIdx} className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-mono text-[11px]">
            {part.slice(1, -1)}
          </code>
        );
      }

      const linkMatch = part.match(/^\[(.*?)\]\((.*?)\)$/);
      if (linkMatch) {
        return (
          <a
            key={pIdx}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-emerald-600 dark:text-emerald-400 font-semibold underline underline-offset-2 hover:text-emerald-700"
          >
            {linkMatch[1]}
          </a>
        );
      }

      return <span key={pIdx}>{part}</span>;
    });
  };

  const filteredQuestions = activeCategoryFilter === 'all'
    ? QUICK_ACTIONS
    : QUICK_ACTIONS.filter(q => q.category === activeCategoryFilter);

  return (
    <div className="flex flex-col h-[calc(100vh-4.2rem)] max-w-5xl mx-auto p-2 sm:p-4 gap-2.5">
      {/* ─── Minimal Clean Header ─── */}
      <header className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-white/80 dark:bg-[#131620]/80 border border-slate-200/80 dark:border-white/10 shadow-2xs backdrop-blur-md flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-sm flex-shrink-0">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                AI Chatbot IC At-Tauhid
              </h1>
              <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-[9px] font-bold px-1.5 py-0 rounded-full flex items-center gap-0.5">
                <ShieldCheck className="w-2.5 h-2.5 text-emerald-500" />
                Prompt Guard Filter
              </Badge>
            </div>
          </div>
        </div>

        {/* Action icons */}
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={async () => {
              const currentKey = localStorage.getItem('ic_openai_api_key') || '';
              const newKey = await prompt({
                title: 'OpenAI API Key',
                description: 'Dipakai untuk gambar ChatGPT/DALL-E 3 resmi. Kosongkan lalu simpan untuk menghapus kunci.',
                label: 'API Key',
                defaultValue: currentKey,
                inputType: 'password',
              });
              if (newKey !== null) {
                if (newKey.trim()) {
                  localStorage.setItem('ic_openai_api_key', newKey.trim());
                  toast({ title: 'OpenAI API Key Tersimpan', description: 'AI Chatbot & DALL-E 3 ChatGPT Image Generator aktif!' });
                } else {
                  localStorage.removeItem('ic_openai_api_key');
                  toast({ title: 'OpenAI API Key Dihapus', description: 'Menggunakan AI Engine bawaan.' });
                }
              }
            }}
            className="h-8 w-8 rounded-xl text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors"
            title="Pengaturan OpenAI / ChatGPT API Key"
          >
            <Key className="w-4 h-4 text-emerald-500" />
          </Button>

          {'speechSynthesis' in window && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSpeechEnabled(!speechEnabled)}
              className={`h-8 w-8 rounded-xl transition-colors ${
                speechEnabled ? 'bg-emerald-500/10 text-emerald-600' : 'text-slate-400 hover:text-slate-600'
              }`}
              title={speechEnabled ? 'Suara ON' : 'Suara OFF'}
            >
              {speechEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </Button>
          )}

          <Button
            variant="ghost"
            size="icon"
            onClick={handleClearHistory}
            className="h-8 w-8 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
            title="Bersihkan obrolan"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </header>

      {/* ─── Category Filter Pills ─── */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar text-xs flex-shrink-0">
        {[
          { id: 'all', label: 'Semua', icon: Sparkles },
          { id: 'visual', label: 'Visual & Sertifikat 🎨', icon: Award },
          { id: 'program', label: 'RPP & Kurikulum', icon: GraduationCap },
          { id: 'ponpes', label: 'IC At-Tauhid & Guru', icon: Building2 },
          { id: 'bahasa_arab', label: 'Bahasa Arab', icon: Languages },
          { id: 'tahfizh', label: 'Tahfizh & Tajwid', icon: BookOpen },
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeCategoryFilter === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveCategoryFilter(tab.id as any)}
              className={`px-3 py-1 rounded-xl font-medium transition-all duration-200 flex items-center gap-1.5 whitespace-nowrap text-xs border ${
                isActive
                  ? 'bg-emerald-600 text-white border-emerald-500 shadow-2xs'
                  : 'bg-white dark:bg-[#161922] text-slate-600 dark:text-slate-400 border-slate-200/80 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ─── Main Chat Window ─── */}
      <Card className="flex-1 border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0f1117]/90 backdrop-blur-md rounded-2xl overflow-hidden flex flex-col shadow-xs">
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-3.5 no-scrollbar">
          <AnimatePresence initial={false}>
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className={`flex gap-2.5 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.sender === 'bot' && (
                  <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-2xs flex-shrink-0 mt-0.5">
                    <Bot className="w-3.5 h-3.5" />
                  </div>
                )}

                <div className={`group relative max-w-[90%] sm:max-w-[82%] rounded-2xl p-3 sm:p-4 text-xs sm:text-sm ${
                  msg.sender === 'user'
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-xs rounded-tr-none'
                    : msg.isGuardrailTriggered
                    ? 'bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/40 text-slate-800 dark:text-slate-200 rounded-tl-none'
                    : 'bg-slate-50/90 dark:bg-[#1a1e2b] border border-slate-200/60 dark:border-white/10 text-slate-800 dark:text-slate-100 rounded-tl-none shadow-2xs'
                }`}>
                  {/* Category Header */}
                  {msg.sender === 'bot' && msg.category && (
                    <div className="flex items-center justify-between gap-2 mb-2 pb-1 border-b border-slate-200/50 dark:border-white/10 text-[10px]">
                      <div className="flex items-center gap-1.5">
                        <Badge className={`px-1.5 py-0 font-bold uppercase tracking-wider text-[8px] rounded-md ${
                          msg.category === 'ponpes' ? 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300' :
                          msg.category === 'program' ? 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300' :
                          msg.category === 'bahasa_arab' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' :
                          msg.category === 'tahfizh' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' :
                          msg.category === 'rejected' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300' :
                          'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}>
                          {msg.category === 'ponpes' ? 'IC At-Tauhid' :
                           msg.category === 'program' ? 'Kurikulum & RPP' :
                           msg.category === 'bahasa_arab' ? 'Bahasa Arab' :
                           msg.category === 'tahfizh' ? 'Tahfizh & Tajwid' :
                           msg.category === 'rejected' ? 'Filter Guard' : 'Informasi'}
                        </Badge>
                        {msg.isLiveAi && (
                          <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-[8px] font-bold px-1.5 py-0 rounded-md">
                            {msg.aiProvider === 'openai'
                              ? 'Live AI · OpenAI ✨'
                              : msg.aiProvider === 'gemini'
                              ? 'Live AI · Gemini ✨'
                              : 'Live AI ✨'}
                          </Badge>
                        )}
                      </div>
                      <span className="text-slate-400 text-[10px]">{msg.timestamp}</span>
                    </div>
                  )}

                  {/* Guardrail Triggered Banner */}
                  {msg.isGuardrailTriggered && (
                    <div className="flex items-center gap-1.5 mb-2 p-1.5 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 font-medium text-xs">
                      <ShieldAlert className="w-3.5 h-3.5 flex-shrink-0" />
                      <span>Topik di luar ketentuan guardrail system</span>
                    </div>
                  )}

                  {/* Content Body */}
                  <div className="space-y-1">
                    {msg.sender === 'user' ? (
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                    ) : (
                      <>
                        {renderFormattedText(msg.text)}
                        {msg.posterData ? (
                          renderPosterFlyer(msg.posterData, msg.id)
                        ) : (
                          msg.imageUrl && renderImageOutput(msg.imageUrl, msg.imagePrompt)
                        )}
                        {msg.chartData && renderChartOutput(msg.chartData)}
                      </>
                    )}
                  </div>

                  {/* Action Copy for Bot */}
                  {msg.sender === 'bot' && (
                    <div className="mt-2 pt-1 flex items-center justify-end text-[10px] text-slate-400">
                      <button
                        onClick={() => handleCopyMessage(msg.id, msg.text)}
                        className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors p-1 rounded hover:bg-slate-200/40 dark:hover:bg-white/10 flex items-center gap-1"
                        title="Salin jawaban"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-500" />
                            <span className="text-emerald-500 font-medium">Tersalin</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Salin</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {msg.sender === 'user' && (
                    <div className="text-[9px] text-emerald-200 text-right mt-1 opacity-80">
                      {msg.timestamp}
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {/* Clean Quick Actions Grid (Shown when chat is short) */}
          {messages.length <= 1 && (
            <div className="mt-4 pt-3 border-t border-slate-200/50 dark:border-white/5">
              <p className="text-xs font-semibold text-slate-400 mb-2 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                Rekomendasi Perintah Cepat:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {filteredQuestions.map((qa, i) => {
                  const Icon = qa.icon;
                  return (
                    <button
                      key={i}
                      onClick={() => handleSendMessage(qa.query)}
                      disabled={isTyping}
                      className="p-2.5 rounded-xl bg-slate-50 hover:bg-emerald-50/80 dark:bg-[#181c27] dark:hover:bg-emerald-950/30 border border-slate-200/60 dark:border-white/10 text-left transition-all duration-200 flex items-center gap-2.5 group"
                    >
                      <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center flex-shrink-0 group-hover:bg-emerald-500 group-hover:text-white transition-colors">
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <div className="overflow-hidden">
                        <div className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-emerald-700 dark:group-hover:text-emerald-300 truncate">
                          {qa.label}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Typing Indicator */}
          {isTyping && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex gap-2.5 justify-start items-center"
            >
              <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-2xs flex-shrink-0">
                <Bot className="w-3.5 h-3.5 animate-spin" />
              </div>
              <div className="bg-slate-50 dark:bg-[#1a1e2b] border border-slate-200/60 dark:border-white/10 rounded-2xl rounded-tl-none px-3 py-2 flex items-center gap-2">
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  AI sedang memproses...
                </span>
                <div className="flex gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce" style={{ animationDelay: '0ms' }} />
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce" style={{ animationDelay: '150ms' }} />
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            </motion.div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* ─── Ultra Clean Input Bar ─── */}
        <div className="p-2 sm:p-2.5 border-t border-slate-200/80 dark:border-white/10 bg-slate-50/60 dark:bg-[#131620]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Input
                ref={inputRef}
                type="text"
                placeholder="Ketik instruksi, tanyakan informasi pesantren, atau susun RPP & Silabus..."
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                disabled={isTyping}
                className="pr-9 h-10 text-xs sm:text-sm rounded-xl bg-white dark:bg-[#1a1e2b] border-slate-200 dark:border-white/10 focus-visible:ring-emerald-500 focus-visible:border-emerald-500"
              />
              <div className="absolute right-3 top-3 text-slate-400 pointer-events-none">
                <Sparkles className="w-3.5 h-3.5 text-emerald-500/70" />
              </div>
            </div>

            <Button
              type="submit"
              disabled={!inputValue.trim() || isTyping}
              className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-2xs disabled:opacity-50 transition-all duration-200"
            >
              <Send className="w-4 h-4" />
            </Button>
          </form>
        </div>
      </Card>

      {/* ─── Image Zoom Fullscreen Modal ─── */}
      <AnimatePresence>
        {activeImageModalUrl && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setActiveImageModalUrl(null)}
          >
            <div className="relative max-w-4xl w-full max-h-[90vh] flex flex-col items-center" onClick={(e) => e.stopPropagation()}>
              <button
                onClick={() => setActiveImageModalUrl(null)}
                className="absolute -top-10 right-0 text-white hover:text-rose-400 p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
              <img
                src={activeImageModalUrl}
                alt="AI Generated Fullscreen"
                className="max-w-full max-h-[80vh] object-contain rounded-2xl border border-white/20 shadow-2xl"
              />
              <div className="mt-3 flex items-center gap-3">
                <a
                  href={activeImageModalUrl}
                  target="_blank"
                  download="icentre-visual.jpg"
                  rel="noopener noreferrer"
                  className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-2 shadow-lg"
                >
                  <Download className="w-4 h-4" />
                  Unduh Gambar HD
                </a>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AiChatbotPage;

