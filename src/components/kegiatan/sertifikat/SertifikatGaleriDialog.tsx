import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, LayoutTemplate } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { PX_PER_MM, SertifikatLembar } from '@/components/kegiatan/sertifikat/SertifikatLembar';
import {
  BIDANG_LEBAR_MM,
  TAMPILAN_BAWAAN,
  terapkanTampilanSertifikat,
  terapkanUkuranFont,
  terapkanWarnaBlokHeader,
  type SertifikatData,
  type SertifikatTemplate,
  type TampilanSertifikat,
  type UkuranFontSertifikat,
} from '@/utils/sertifikatTemplate';
import { SERTIFIKAT_TEMPLATES, cariTemplateSertifikat } from '@/utils/sertifikatTemplates';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  templateAktif: string;
  data: SertifikatData;
  warnaHeader?: string;
  tampilan?: TampilanSertifikat;
  ukuranFont?: UkuranFontSertifikat;
  onPilih: (templateId: string) => void;
}

export function SertifikatGaleriDialog({
  open,
  onOpenChange,
  templateAktif,
  data,
  warnaHeader,
  tampilan = TAMPILAN_BAWAAN,
  ukuranFont,
  onPilih,
}: Props) {
  const [dipilih, setDipilih] = useState(templateAktif);
  const pengamatRef = useRef<ResizeObserver | null>(null);
  const [skala, setSkala] = useState(0.55);

  useEffect(() => {
    if (open) setDipilih(templateAktif);
  }, [open, templateAktif]);

  const pasangWadah = useCallback((wadah: HTMLDivElement | null) => {
    pengamatRef.current?.disconnect();
    pengamatRef.current = null;
    if (!wadah) return;
    const pengamat = new ResizeObserver(([entri]) => {
      const lebar = entri.contentRect.width;
      if (lebar > 0) setSkala(lebar / (BIDANG_LEBAR_MM * PX_PER_MM));
    });
    pengamat.observe(wadah);
    pengamatRef.current = pengamat;
  }, []);

  const susunTemplate = (template: SertifikatTemplate) => terapkanUkuranFont(
    terapkanTampilanSertifikat(
      terapkanWarnaBlokHeader(template, warnaHeader),
      tampilan,
    ),
    ukuranFont,
  );

  const templatePratinjau = susunTemplate(cariTemplateSertifikat(dipilih));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-5xl">
        <DialogHeader>
          <DialogTitle>Galeri template sertifikat</DialogTitle>
          <DialogDescription>
            Klik sebuah template untuk melihat pratinjau. Template berlaku untuk semua sertifikat kegiatan ini.
          </DialogDescription>
        </DialogHeader>

        <div className="grid max-h-[70vh] gap-5 overflow-y-auto overflow-x-hidden lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="space-y-2">
            <div ref={pasangWadah} className="flex justify-center rounded-lg border bg-muted/40 p-2">
              <SertifikatLembar template={templatePratinjau} data={data} tempatTanggal={tampilan.tempatTanggal} skala={skala} />
            </div>
            <p className="text-center text-xs text-muted-foreground">
              A4 landscape · {BIDANG_LEBAR_MM} × 190 mm area cetak
            </p>
          </div>

          <div className="space-y-2">
            {SERTIFIKAT_TEMPLATES.map(template => {
              const aktif = template.id === dipilih;
              return (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => setDipilih(template.id)}
                  className={`flex w-full items-center gap-3 rounded-lg border p-2 text-left transition-colors ${
                    aktif ? 'border-primary ring-2 ring-primary/30' : 'hover:bg-muted/60'
                  }`}
                  aria-pressed={aktif}
                >
                  <span className="shrink-0 overflow-hidden rounded border shadow-sm">
                    <SertifikatLembar template={susunTemplate(template)} data={data} tempatTanggal={tampilan.tempatTanggal} skala={0.15} />
                  </span>
                  <span className="min-w-0 space-y-0.5">
                    <span className="flex items-center gap-1.5 text-sm font-medium">
                      {template.nama}
                      {aktif && <Check className="h-4 w-4 text-primary" />}
                    </span>
                    <span className="block text-xs text-muted-foreground">{template.deskripsi}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Batal</Button>
          <Button onClick={() => onPilih(dipilih)}>
            <LayoutTemplate className="mr-1.5 h-4 w-4" /> Gunakan template
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
