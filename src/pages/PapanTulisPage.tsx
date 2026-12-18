import { useCallback, useEffect, useRef, useState } from 'react';
import jsPDF from 'jspdf';
import { ClipboardPaste, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { PapanTulisKanvas, type PapanTulisKanvasHandle } from '@/components/papan-tulis/PapanTulisKanvas';
import { PapanTulisToolbar, type StatusSimpan, WARNA_PAPAN } from '@/components/papan-tulis/PapanTulisToolbar';
import { muatPapanTersimpan, simpanPapanTersimpan } from '@/lib/papanTulisStorage';
import { hasGeminiAccess } from '@/services/geminiClient';
import { konversiTulisanTanganKeTeks } from '@/services/papanTulisAiService';
import {
  parsePapan, VERSI_PAPAN,
  type AlatPapan, type Goresan, type LatarPapan,
} from '@/utils/papanTulis';

const BATAS_RIWAYAT = 50;
const UKURAN_PDF_A4 = { lebar: 297, tinggi: 210, margin: 8 };

const dua = (nilai: number) => String(nilai).padStart(2, '0');

const namaBerkasPapan = (): string => {
  const sekarang = new Date();
  return `papan-rapat-${sekarang.getFullYear()}-${dua(sekarang.getMonth() + 1)}-${dua(sekarang.getDate())}`
    + `-${dua(sekarang.getHours())}${dua(sekarang.getMinutes())}`;
};

const blobKeDataUrl = (blob: Blob): Promise<string> => new Promise((resolve, reject) => {
  const pembaca = new FileReader();
  pembaca.onload = () => resolve(String(pembaca.result || ''));
  pembaca.onerror = () => reject(pembaca.error ?? new Error('Gagal membaca gambar.'));
  pembaca.readAsDataURL(blob);
});

export default function PapanTulisPage() {
  const confirm = useConfirm();
  const { toast } = useToast();
  const kanvasRef = useRef<PapanTulisKanvasHandle>(null);
  const wadahRef = useRef<HTMLDivElement>(null);

  const [goresan, setGoresan] = useState<Goresan[]>([]);
  const [undoStack, setUndoStack] = useState<Goresan[][]>([]);
  const [redoStack, setRedoStack] = useState<Goresan[][]>([]);
  const [alat, setAlat] = useState<AlatPapan>('pen');
  const [warna, setWarna] = useState(WARNA_PAPAN[0].nilai);
  const [tebal, setTebal] = useState(4.5);
  const [ukuranTeks, setUkuranTeks] = useState(32);
  const [latar, setLatar] = useState<LatarPapan>('putih');
  const [status, setStatus] = useState<StatusSimpan>('memuat');
  const [siap, setSiap] = useState(false);
  const [layarPenuh, setLayarPenuh] = useState(false);
  const [memprosesAi, setMemprosesAi] = useState(false);
  const [dialogTeksTerbuka, setDialogTeksTerbuka] = useState(false);
  const [hasilTeks, setHasilTeks] = useState('');

  useEffect(() => {
    let batal = false;
    void muatPapanTersimpan().then(raw => {
      if (batal) return;
      const papan = parsePapan(raw);
      if (papan) {
        setGoresan(papan.goresan);
        setLatar(papan.latar);
      }
      setSiap(true);
      setStatus('tersimpan');
    });
    return () => { batal = true; };
  }, []);

  useEffect(() => {
    if (!siap) return undefined;
    setStatus('menyimpan');
    const timer = window.setTimeout(() => {
      const data = JSON.stringify({
        versi: VERSI_PAPAN,
        latar,
        goresan,
        diperbarui: new Date().toISOString(),
      });
      void simpanPapanTersimpan(data).then(berhasil => {
        setStatus(berhasil ? 'tersimpan' : 'gagal');
      });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [goresan, latar, siap]);

  useEffect(() => {
    const sinkron = () => setLayarPenuh(document.fullscreenElement === wadahRef.current);
    document.addEventListener('fullscreenchange', sinkron);
    return () => document.removeEventListener('fullscreenchange', sinkron);
  }, []);

  const simpanRiwayat = () => {
    setUndoStack(prev => [...prev.slice(-(BATAS_RIWAYAT - 1)), goresan]);
    setRedoStack([]);
  };

  const tanganiSelesai = (baru: Goresan) => {
    simpanRiwayat();
    setGoresan(prev => [...prev, baru]);
  };

  const tanganiHapus = (ids: string[]) => {
    setGoresan(prev => prev.filter(item => !ids.includes(item.id)));
  };

  const tanganiUbahGoresan = (baru: Goresan[]) => {
    simpanRiwayat();
    setGoresan(baru);
  };

  const undo = () => {
    if (undoStack.length === 0) return;
    const sebelumnya = undoStack[undoStack.length - 1];
    setUndoStack(undoStack.slice(0, -1));
    setRedoStack([...redoStack, goresan]);
    setGoresan(sebelumnya);
  };

  const redo = () => {
    if (redoStack.length === 0) return;
    const berikut = redoStack[redoStack.length - 1];
    setRedoStack(redoStack.slice(0, -1));
    setUndoStack([...undoStack, goresan]);
    setGoresan(berikut);
  };

  const bersihkan = async () => {
    if (goresan.length === 0) return;
    const ok = await confirm({
      title: 'Bersihkan seluruh papan?',
      description: 'Semua tulisan di papan akan dihapus. Tindakan ini masih bisa diurungkan.',
      confirmLabel: 'Bersihkan',
      tone: 'danger',
    });
    if (!ok) return;
    simpanRiwayat();
    setGoresan([]);
  };

  const pilihWarna = (nilai: string) => {
    setWarna(nilai);
    if (alat === 'penghapus' || alat === 'seleksi') setAlat('pen');
  };

  const tanganiKeTeksAi = async () => {
    if (memprosesAi) return;
    if (!hasGeminiAccess()) {
      toast({
        title: 'Login diperlukan',
        description: 'Masuk ke akun SiPAKSa terlebih dahulu untuk memakai fitur AI.',
        variant: 'destructive',
      });
      return;
    }
    const gambar = kanvasRef.current?.ambilGambarTulisanTangan();
    if (!gambar) {
      toast({
        title: 'Belum ada tulisan tangan',
        description: 'Tulis sesuatu di papan dengan pulpen atau stabilo terlebih dahulu.',
        variant: 'destructive',
      });
      return;
    }
    setMemprosesAi(true);
    try {
      const teks = await konversiTulisanTanganKeTeks(gambar.base64, gambar.mimeType);
      setHasilTeks(teks);
      setDialogTeksTerbuka(true);
    } catch (err) {
      toast({
        title: 'Gagal mengubah tulisan tangan',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setMemprosesAi(false);
    }
  };

  const salinHasilTeks = async () => {
    if (!hasilTeks.trim()) {
      toast({ title: 'Teks masih kosong', variant: 'destructive' });
      return;
    }
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Papan klip tidak tersedia di browser ini.');
      await navigator.clipboard.writeText(hasilTeks);
      toast({ title: 'Teks disalin' });
    } catch (err) {
      toast({
        title: 'Gagal menyalin teks',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    }
  };

  const tempelHasilTeks = () => {
    const teks = hasilTeks.trim();
    if (!teks) {
      toast({ title: 'Teks masih kosong', variant: 'destructive' });
      return;
    }
    const baru = kanvasRef.current?.tempelTeksDiTengah(teks, warna, ukuranTeks);
    if (!baru) {
      toast({ title: 'Papan belum siap', description: 'Tunggu sebentar lalu coba lagi.', variant: 'destructive' });
      return;
    }
    simpanRiwayat();
    setGoresan(prev => [...prev, baru]);
    setDialogTeksTerbuka(false);
    toast({
      title: 'Teks ditempel ke papan',
      description: 'Pindahkan atau ubah ukurannya dengan Seleksi laso.',
    });
  };

  const ubahLayarPenuh = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await wadahRef.current?.requestFullscreen();
      }
    } catch {
      toast({
        title: 'Layar penuh tidak tersedia',
        description: 'Browser menolak mode layar penuh. Gunakan F11 sebagai gantinya.',
        variant: 'destructive',
      });
    }
  };

  const ekspor = useCallback(async (format: 'png' | 'pdf') => {
    const blob = await kanvasRef.current?.ambilGambarPng();
    if (!blob) {
      toast({ title: 'Papan belum siap diekspor', description: 'Tunggu sebentar lalu coba lagi.', variant: 'destructive' });
      return;
    }
    const nama = namaBerkasPapan();
    try {
      if (format === 'png') {
        const url = URL.createObjectURL(blob);
        const tautan = document.createElement('a');
        tautan.href = url;
        tautan.download = `${nama}.png`;
        tautan.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else {
        const dataUrl = await blobKeDataUrl(blob);
        const gambar = new window.Image();
        gambar.src = dataUrl;
        await gambar.decode();
        const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
        const { lebar, tinggi, margin } = UKURAN_PDF_A4;
        const skala = Math.min((lebar - margin * 2) / gambar.width, (tinggi - margin * 2) / gambar.height);
        const lebarGambar = gambar.width * skala;
        const tinggiGambar = gambar.height * skala;
        pdf.addImage(
          dataUrl, 'PNG',
          (lebar - lebarGambar) / 2,
          (tinggi - tinggiGambar) / 2,
          lebarGambar,
          tinggiGambar,
        );
        pdf.save(`${nama}.pdf`);
      }
      toast({ title: `Papan diunduh sebagai ${format.toUpperCase()}` });
    } catch (err) {
      toast({
        title: 'Gagal mengunduh papan',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    }
  }, [toast]);

  return (
    <div
      ref={wadahRef}
      className={
        layarPenuh
          ? 'flex h-[100dvh] flex-col gap-2 bg-background p-2'
          : 'flex h-[calc(100dvh-5.25rem)] flex-col gap-2 md:h-[calc(100dvh-6rem)]'
      }
    >
      <PapanTulisToolbar
        alat={alat}
        onAlat={setAlat}
        warna={warna}
        onWarna={pilihWarna}
        tebal={tebal}
        onTebal={setTebal}
        ukuranTeks={ukuranTeks}
        onUkuranTeks={setUkuranTeks}
        latar={latar}
        onLatar={setLatar}
        bisaUndo={undoStack.length > 0}
        bisaRedo={redoStack.length > 0}
        onUndo={undo}
        onRedo={redo}
        onBersihkan={() => void bersihkan()}
        layarPenuh={layarPenuh}
        onLayarPenuh={() => void ubahLayarPenuh()}
        onEkspor={format => void ekspor(format)}
        memprosesAi={memprosesAi}
        onKeTeksAi={() => void tanganiKeTeksAi()}
        status={status}
      />
      <div className="min-h-0 flex-1">
        <PapanTulisKanvas
          ref={kanvasRef}
          goresan={goresan}
          alat={alat}
          warna={warna}
          tebal={tebal}
          ukuranTeks={ukuranTeks}
          latar={latar}
          onSelesai={tanganiSelesai}
          onMulaiHapus={simpanRiwayat}
          onHapus={tanganiHapus}
          onUbahGoresan={tanganiUbahGoresan}
        />
      </div>
      <Dialog open={dialogTeksTerbuka} onOpenChange={setDialogTeksTerbuka}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Tulisan tangan menjadi teks</DialogTitle>
            <DialogDescription>
              Periksa dan rapikan hasil konversi sebelum ditempel ke papan.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={hasilTeks}
            onChange={event => setHasilTeks(event.target.value)}
            rows={8}
            placeholder="Hasil konversi akan tampil di sini…"
            aria-label="Hasil konversi tulisan tangan"
            className="min-h-[180px] text-[15px] leading-relaxed"
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => void salinHasilTeks()}>
              <Copy className="mr-1.5 h-4 w-4" /> Salin
            </Button>
            <Button type="button" onClick={tempelHasilTeks}>
              <ClipboardPaste className="mr-1.5 h-4 w-4" /> Tempel ke papan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
