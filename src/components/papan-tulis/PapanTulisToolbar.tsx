import type { ReactNode } from 'react';
import {
  Check, Download, Eraser, FileText, Grid3x3, Highlighter, Image, LassoSelect, Loader2, Maximize2, Minimize2,
  Pen, Redo2, Sparkles, Trash, Type, Undo2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import type { AlatPapan, LatarPapan } from '@/utils/papanTulis';

export const WARNA_PAPAN = [
  { nilai: '#0f172a', nama: 'Hitam' },
  { nilai: '#dc2626', nama: 'Merah' },
  { nilai: '#2563eb', nama: 'Biru' },
  { nilai: '#059669', nama: 'Hijau' },
  { nilai: '#d97706', nama: 'Kuning' },
  { nilai: '#7c3aed', nama: 'Ungu' },
];

export const UKURAN_PAPAN = [
  { nilai: 2.5, nama: 'Tipis' },
  { nilai: 4.5, nama: 'Sedang' },
  { nilai: 8, nama: 'Tebal' },
];

export const UKURAN_TEKS_PAPAN = [
  { nilai: 20, nama: 'Kecil' },
  { nilai: 32, nama: 'Sedang' },
  { nilai: 52, nama: 'Besar' },
];

const LABEL_LATAR: Record<LatarPapan, string> = {
  putih: 'putih polos',
  grid: 'grid',
  titik: 'titik',
};

export type StatusSimpan = 'memuat' | 'tersimpan' | 'menyimpan' | 'gagal';

interface Props {
  alat: AlatPapan;
  onAlat: (alat: AlatPapan) => void;
  warna: string;
  onWarna: (warna: string) => void;
  tebal: number;
  onTebal: (tebal: number) => void;
  ukuranTeks: number;
  onUkuranTeks: (ukuran: number) => void;
  latar: LatarPapan;
  onLatar: (latar: LatarPapan) => void;
  bisaUndo: boolean;
  bisaRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onBersihkan: () => void;
  layarPenuh: boolean;
  onLayarPenuh: () => void;
  onEkspor: (format: 'png' | 'pdf') => void;
  memprosesAi: boolean;
  onKeTeksAi: () => void;
  status: StatusSimpan;
}

const TombolAlat = ({
  aktif, label, onClick, children,
}: {
  aktif: boolean;
  label: string;
  onClick: () => void;
  children: ReactNode;
}) => (
  <Button
    type="button"
    variant={aktif ? 'default' : 'ghost'}
    size="icon"
    className="h-9 w-9 shrink-0"
    title={label}
    aria-label={label}
    aria-pressed={aktif}
    onClick={onClick}
  >
    {children}
  </Button>
);

export function PapanTulisToolbar({
  alat, onAlat, warna, onWarna, tebal, onTebal, ukuranTeks, onUkuranTeks, latar, onLatar,
  bisaUndo, bisaRedo, onUndo, onRedo, onBersihkan, layarPenuh, onLayarPenuh,
  onEkspor, memprosesAi, onKeTeksAi, status,
}: Props) {
  const pesanStatus = {
    memuat: 'Memuat papan…',
    menyimpan: 'Menyimpan…',
    tersimpan: 'Tersimpan otomatis',
    gagal: 'Gagal menyimpan',
  }[status];

  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-xl border bg-card px-2 py-1.5 shadow-sm">
      <TombolAlat aktif={alat === 'pen'} label="Pulpen" onClick={() => onAlat('pen')}>
        <Pen className="h-4 w-4" />
      </TombolAlat>
      <TombolAlat aktif={alat === 'stabilo'} label="Stabilo" onClick={() => onAlat('stabilo')}>
        <Highlighter className="h-4 w-4" />
      </TombolAlat>
      <TombolAlat aktif={alat === 'penghapus'} label="Penghapus" onClick={() => onAlat('penghapus')}>
        <Eraser className="h-4 w-4" />
      </TombolAlat>
      <TombolAlat
        aktif={alat === 'seleksi'}
        label="Seleksi laso — lingkari tulisan untuk memindah atau mengubah ukuran"
        onClick={() => onAlat('seleksi')}
      >
        <LassoSelect className="h-4 w-4" />
      </TombolAlat>
      <TombolAlat
        aktif={alat === 'teks'}
        label="Teks — klik di papan untuk mengetik teks"
        onClick={() => onAlat('teks')}
      >
        <Type className="h-4 w-4" />
      </TombolAlat>

      <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />

      <div className="flex items-center gap-1.5">
        {WARNA_PAPAN.map(item => (
          <button
            key={item.nilai}
            type="button"
            className={cn(
              'h-6 w-6 rounded-full border-2 transition-transform hover:scale-110',
              warna === item.nilai ? 'border-slate-900 ring-2 ring-slate-300' : 'border-white shadow',
            )}
            style={{ backgroundColor: item.nilai }}
            title={`Warna ${item.nama}`}
            aria-label={`Warna ${item.nama}`}
            aria-pressed={warna === item.nilai}
            onClick={() => onWarna(item.nilai)}
          />
        ))}
      </div>

      <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />

      <div className="flex items-center gap-1">
        {alat === 'teks'
          ? UKURAN_TEKS_PAPAN.map(item => (
            <Button
              key={item.nilai}
              type="button"
              variant={ukuranTeks === item.nilai ? 'secondary' : 'ghost'}
              size="icon"
              className="h-9 w-9 shrink-0"
              title={`Teks ${item.nama.toLowerCase()}`}
              aria-label={`Teks ${item.nama.toLowerCase()}`}
              aria-pressed={ukuranTeks === item.nilai}
              onClick={() => onUkuranTeks(item.nilai)}
            >
              <Type style={{ width: Math.round(item.nilai / 2.4), height: Math.round(item.nilai / 2.4) }} />
            </Button>
          ))
          : UKURAN_PAPAN.map(item => (
            <Button
              key={item.nilai}
              type="button"
              variant={tebal === item.nilai ? 'secondary' : 'ghost'}
              size="icon"
              className="h-9 w-9 shrink-0"
              title={`Garis ${item.nama.toLowerCase()}`}
              aria-label={`Garis ${item.nama.toLowerCase()}`}
              aria-pressed={tebal === item.nilai}
              onClick={() => onTebal(item.nilai)}
            >
              <span
                className="rounded-full bg-slate-700 dark:bg-slate-200"
                style={{ width: item.nilai + 2, height: item.nilai + 2 }}
              />
            </Button>
          ))}
      </div>

      <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />

      <Button
        type="button" variant="ghost" size="icon" className="h-9 w-9 shrink-0"
        title="Urungkan" aria-label="Urungkan" disabled={!bisaUndo} onClick={onUndo}
      >
        <Undo2 className="h-4 w-4" />
      </Button>
      <Button
        type="button" variant="ghost" size="icon" className="h-9 w-9 shrink-0"
        title="Ulangi" aria-label="Ulangi" disabled={!bisaRedo} onClick={onRedo}
      >
        <Redo2 className="h-4 w-4" />
      </Button>

      <Button
        type="button"
        variant={latar === 'putih' ? 'ghost' : 'secondary'}
        size="icon"
        className="h-9 w-9 shrink-0"
        title={`Latar ${LABEL_LATAR[latar]} — klik untuk ganti`}
        aria-label={`Latar ${LABEL_LATAR[latar]}, klik untuk ganti`}
        onClick={() => onLatar(latar === 'putih' ? 'grid' : latar === 'grid' ? 'titik' : 'putih')}
      >
        <Grid3x3 className="h-4 w-4" />
      </Button>

      <Button
        type="button" variant="ghost" size="icon" className="h-9 w-9 shrink-0"
        title="Bersihkan papan" aria-label="Bersihkan papan" onClick={onBersihkan}
      >
        <Trash className="h-4 w-4 text-rose-600" />
      </Button>

      <Button
        type="button" variant="ghost" size="icon" className="h-9 w-9 shrink-0"
        title={layarPenuh ? 'Keluar layar penuh' : 'Layar penuh'}
        aria-label={layarPenuh ? 'Keluar layar penuh' : 'Layar penuh'}
        onClick={onLayarPenuh}
      >
        {layarPenuh ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
      </Button>

      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-9 shrink-0"
        title="Ubah tulisan tangan menjadi teks dengan AI"
        aria-label="Ubah tulisan tangan menjadi teks dengan AI"
        disabled={memprosesAi}
        onClick={onKeTeksAi}
      >
        {memprosesAi
          ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
          : <Sparkles className="mr-1.5 h-4 w-4" />}
        {memprosesAi ? 'Membaca…' : 'Tulisan ke teks'}
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" size="sm" className="h-9 shrink-0">
            <Download className="mr-1.5 h-4 w-4" />
            Simpan
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => onEkspor('png')}>
            <Image className="mr-2 h-4 w-4" /> Unduh sebagai PNG
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => onEkspor('pdf')}>
            <FileText className="mr-2 h-4 w-4" /> Unduh sebagai PDF
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <span
        className={cn(
          'ml-auto flex items-center gap-1.5 px-1 text-xs',
          status === 'gagal' ? 'text-rose-600 dark:text-rose-400' : 'text-muted-foreground',
        )}
        aria-live="polite"
      >
        {status === 'tersimpan' && <Check className="h-3.5 w-3.5 text-emerald-600" />}
        {pesanStatus}
      </span>
    </div>
  );
}
