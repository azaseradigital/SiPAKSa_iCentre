import { useState } from 'react';
import { createPortal } from 'react-dom';
import { FileDown, Printer, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { SertifikatLembar } from '@/components/kegiatan/sertifikat/SertifikatLembar';
import { buatDataSertifikat, type GambarTtdSertifikat, type PenandaTangan, type PengaturanTempatTanggal, type RedaksiSertifikat, type SertifikatTemplate } from '@/utils/sertifikatTemplate';
import type { KegiatanRow, SertifikatRow } from '@/types/kegiatanPanitia';

interface Props {
  event: KegiatanRow;
  template: SertifikatTemplate;
  penandaTangan: PenandaTangan[];
  redaksi: RedaksiSertifikat;
  tempatTanggal?: PengaturanTempatTanggal;
  gambarTtd?: GambarTtdSertifikat;
  items: SertifikatRow[];
  onClose: () => void;
}

export function SertifikatPrintView({ event, template, penandaTangan, redaksi, tempatTanggal, gambarTtd, items, onClose }: Props) {
  const { toast } = useToast();
  const [progres, setProgres] = useState<{ selesai: number; total: number } | null>(null);
  const sibuk = progres !== null;

  const handleUnduh = async () => {
    setProgres({ selesai: 0, total: items.length });
    try {
      const { buatPdfSertifikat, muatLogoSertifikat } = await import('@/utils/sertifikatPdf');
      const logoDataUrl = await muatLogoSertifikat();
      const hasil = await buatPdfSertifikat({
        template,
        event,
        items,
        penandaTangan,
        redaksi,
        tempatTanggal,
        gambarTtd,
        logoDataUrl,
        onProgres: (selesai, total) => setProgres({ selesai, total }),
      });
      const namaBerkas = `Sertifikat_${event.id.replace(/[^a-zA-Z0-9_-]+/g, '_')}_${Date.now()}.pdf`;
      hasil.pdf.save(namaBerkas);
      toast({
        title: 'PDF sertifikat diunduh',
        description: `${items.length} sertifikat · A4 landscape`,
      });
    } catch (err) {
      toast({
        title: 'Gagal membuat PDF',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setProgres(null);
    }
  };

  // Portal ke body supaya CSS cetak bisa menyembunyikan #root tanpa ikut menyembunyikan lembar ini.
  return createPortal(
    <div className="sertifikat-print-root fixed inset-0 z-[100] overflow-auto bg-slate-900/70 p-4">
      <div className="sertifikat-print-controls sticky top-0 z-10 mx-auto mb-4 flex max-w-[277mm] flex-wrap items-center justify-between gap-3 rounded-lg bg-white px-4 py-2 shadow-lg">
        <span className="text-sm text-slate-600">
          {sibuk
            ? `Menyiapkan PDF ${progres.selesai}/${progres.total}…`
            : `${items.length} sertifikat siap dicetak`}
        </span>
        <div className="flex gap-2">
          <Button size="sm" onClick={() => void handleUnduh()} disabled={sibuk}>
            <FileDown className="mr-1.5 h-4 w-4" /> Unduh PDF
          </Button>
          <Button size="sm" variant="outline" onClick={() => window.print()} disabled={sibuk}>
            <Printer className="mr-1.5 h-4 w-4" /> Cetak
          </Button>
          <Button size="sm" variant="outline" onClick={onClose} disabled={sibuk}>
            <X className="mr-1.5 h-4 w-4" /> Tutup
          </Button>
        </div>
      </div>

      <div className="sertifikat-print-stack mx-auto flex w-[277mm] max-w-full flex-col gap-4">
        {items.map(item => (
          <SertifikatLembar
            key={item.id}
            template={template}
            data={buatDataSertifikat(event, item, penandaTangan, redaksi)}
            tempatTanggal={tempatTanggal}
            gambarTtd={gambarTtd}
            kelas="shadow-2xl"
          />
        ))}
      </div>
    </div>,
    document.body,
  );
}
