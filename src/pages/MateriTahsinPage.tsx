import React, { useRef, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  BookOpen, 
  Download, 
  Maximize2,
  Layers,
  Sparkles
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/use-toast';

const LEVELS = [
  { id: 'l1', num: '1', title: 'Dasar', desc: 'Makhraj 29 Huruf' },
  { id: 'l2', num: '2', title: 'Menengah', desc: 'Sifat & Mad Asli' },
  { id: 'l3', num: '3', title: 'Lanjutan', desc: 'Nun, Mim, Lam & Mad' },
  { id: 'l4', num: '4', title: 'Mahir', desc: 'Waqaf, Ibtida\' & Tartil' },
  { id: 'l5', num: '5', title: 'Master', desc: 'Qira\'at & Muraja\'ah' },
];

export const MateriTahsinPage: React.FC = () => {
  const navigate = useNavigate();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();
  const { currentUser, role, roles, position, positions } = useAuth();

  // Akses eksklusif Super Admin untuk download PDF
  const isSuperAdmin = useMemo(() => {
    if (!currentUser) return false;
    const allRoles = [role || '', ...(roles || [])].map(r => r.toLowerCase().trim());
    const allPositions = [position || '', ...(positions || [])].map(p => p.toLowerCase().trim());
    const matchesAny = (list: string[], keyword: string) => list.some(item => item.includes(keyword));
    return (
      matchesAny(allRoles, 'super_admin') || 
      matchesAny(allRoles, 'superadmin') || 
      matchesAny(allPositions, 'super admin') || 
      matchesAny(allPositions, 'super_admin')
    );
  }, [currentUser, role, roles, position, positions]);

  const handleDownloadPdf = () => {
    if (!isSuperAdmin) {
      toast({
        title: 'Akses Terbatas',
        description: 'Fitur download PDF modul hanya dapat diakses oleh Super Admin.',
        variant: 'destructive',
      });
      return;
    }

    if (iframeRef.current && iframeRef.current.contentWindow) {
      toast({
        title: 'Menyiapkan Download PDF...',
        description: 'Pilih "Save as PDF" (Simpan sebagai PDF) pada dialog yang muncul.',
      });
      iframeRef.current.contentWindow.focus();
      iframeRef.current.contentWindow.print();
    }
  };

  const handleOpenExternal = () => {
    window.open('/modul-tahsin/index.html', '_blank');
  };

  const scrollToLevel = (levelId: string) => {
    if (iframeRef.current && iframeRef.current.contentWindow) {
      const iframeDoc = iframeRef.current.contentDocument || iframeRef.current.contentWindow.document;
      const targetElement = iframeDoc?.getElementById(levelId);
      if (targetElement) {
        targetElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        iframeRef.current.src = `/modul-tahsin/index.html#${levelId}`;
      }
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Top Bar / Header */}
      <div className="sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 shadow-sm px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Left: Back button & Title */}
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate(-1)}
              className="h-9 w-9 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Kembali"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="flex items-center gap-2">
              <div className="h-9 w-9 rounded-lg bg-emerald-600 flex items-center justify-center text-white shadow-sm">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-bold text-base md:text-lg text-slate-900 dark:text-slate-100 leading-tight">
                    Zadut Tilawah (زَادُ التِّلَاوَة)
                  </h1>
                  <Badge variant="secondary" className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-xs font-semibold hidden sm:inline-flex">
                    5 Jenjang
                  </Badge>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  ZĀDUT TILĀWAH — Bekal dari Tilawah menuju Takwa (Ponpes IC At-Tauhid)
                </p>
              </div>
            </div>
          </div>

          {/* Right: Quick Action Buttons */}
          <div className="flex items-center gap-2">
            {isSuperAdmin && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadPdf}
                className="gap-1.5 text-xs font-semibold border-emerald-600/70 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 shadow-sm transition-colors"
                title="Download Dokumen PDF (Khusus Super Admin)"
              >
                <Download className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>Download PDF</span>
              </Button>
            )}
            <Button
              variant="default"
              size="sm"
              onClick={handleOpenExternal}
              className="gap-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
            >
              <Maximize2 className="h-4 w-4" />
              <span className="hidden sm:inline">Layar Penuh</span>
            </Button>
          </div>
        </div>

        {/* Level Fast Jump Navigator */}
        <div className="max-w-7xl mx-auto mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          <span className="text-xs font-medium text-slate-400 dark:text-slate-500 shrink-0 flex items-center gap-1">
            <Layers className="h-3.5 w-3.5" /> Langsung ke:
          </span>
          {LEVELS.map((lvl) => (
            <button
              key={lvl.id}
              onClick={() => scrollToLevel(lvl.id)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-950/60 dark:hover:text-emerald-300 transition-colors shrink-0 border border-slate-200 dark:border-slate-700/60"
            >
              <span className="h-4 w-4 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center">
                {lvl.num}
              </span>
              <span>{lvl.title}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Area: Responsive Iframe */}
      <div className="flex-1 relative w-full bg-slate-100 dark:bg-slate-900">
        {isLoading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white dark:bg-slate-950 z-10">
            <div className="h-10 w-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mb-3"></div>
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Memuat Modul Zadut Tilawah...</p>
          </div>
        )}
        <iframe
          ref={iframeRef}
          src="/modul-tahsin/index.html"
          title="Zadut Tilawah — Modul Tahsin Al-Qur'an"
          onLoad={() => setIsLoading(false)}
          className="w-full h-[calc(100dvh-125px)] min-h-[500px] border-0"
        />
      </div>
    </div>
  );
};

export default MateriTahsinPage;
