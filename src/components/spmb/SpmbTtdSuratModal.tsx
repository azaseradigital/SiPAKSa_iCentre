/**
 * SpmbTtdSuratModal.tsx
 *
 * Panel unggah gambar tanda tangan + stempel Kepala Sekolah per lembaga.
 *
 * Kenapa ada: Surat Keterangan SPMB ditandatangani Kepala Sekolah, dan arsip
 * yang dikirim ke Yayasan selama ini berlubang kosong di atas nama penanda
 * tangan. Gambar yang diunggah di sini disisipkan generator PDF
 * (lihat bangunSuratKeterangan di SpmbManagementPage) sehingga salinan digital
 * rapi dibaca Yayasan.
 *
 * Batas yang dijaga: gambar tempelan TIDAK menganggap surat "sudah bertanda
 * tangan". Berkas sah tetap hasil tanda tangan basah + stempel yang diunggah
 * panitia lewat tombol "Unggah versi TTD" di halaman Surat untuk Yayasan.
 */

import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import {
  KEPALA_LEMBAGA,
  LEMBAGA_TTD_LIST,
  type LembagaTtd,
} from '@/lib/spmbKepala';
import {
  ambilTtdSurat,
  berkasKeDataUrlTerkecil,
  simpanTtdSurat,
  type TtdSurat,
} from '@/services/suratService';
import { CheckCircle2, ImageOff, Loader2, Save, Trash2, UploadCloud, X } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

type GambarTtd = { tandaTangan: string | null; stempel: string | null };

const kosong = (): Record<LembagaTtd, GambarTtd> =>
  LEMBAGA_TTD_LIST.reduce(
    (acc, { kode }) => ({ ...acc, [kode]: { tandaTangan: null, stempel: null } }),
    {} as Record<LembagaTtd, GambarTtd>
  );

const KotakGambar: React.FC<{
  label: string;
  hint: string;
  dataUrl: string | null;
  disabled: boolean;
  onPilih: (file: File) => void;
  onHapus: () => void;
}> = ({ label, hint, dataUrl, disabled, onPilih, onHapus }) => (
  <div className="flex-1 min-w-0">
    <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">{label}</p>
    <div className="h-24 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900/40 flex items-center justify-center overflow-hidden">
      {dataUrl ? (
        <img src={dataUrl} alt={label} className="max-h-full max-w-full object-contain" />
      ) : (
        <span className="flex flex-col items-center gap-1 text-slate-400">
          <ImageOff className="w-4 h-4" />
          <span className="text-[10px] font-semibold">{hint}</span>
        </span>
      )}
    </div>
    <div className="flex items-center gap-2 mt-1.5">
      <label className={`text-[11px] font-bold text-emerald-700 dark:text-emerald-400 ${disabled ? 'opacity-50 pointer-events-none' : 'cursor-pointer hover:underline'}`}>
        {dataUrl ? 'Ganti gambar' : 'Unggah gambar'}
        <input
          type="file"
          accept="image/png,image/jpeg"
          disabled={disabled}
          className="hidden"
          onChange={e => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) onPilih(file);
          }}
        />
      </label>
      {dataUrl && (
        <button
          type="button"
          onClick={onHapus}
          disabled={disabled}
          className="text-[11px] font-bold text-rose-600 hover:underline disabled:opacity-50"
        >
          Hapus
        </button>
      )}
    </div>
  </div>
);

const SpmbTtdSuratModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const { toast } = useToast();
  const [gambar, setGambar] = useState<Record<LembagaTtd, GambarTtd>>(kosong);
  const [loading, setLoading] = useState(false);
  const [busyLembaga, setBusyLembaga] = useState<LembagaTtd | null>(null);
  const [tersimpan, setTersimpan] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    let batal = false;
    (async () => {
      setLoading(true);
      try {
        const data = await ambilTtdSurat();
        if (batal) return;
        const berikutnya = kosong();
        const cap: Record<string, string> = {};
        LEMBAGA_TTD_LIST.forEach(({ kode }) => {
          const item = (data || {})[kode] as TtdSurat | undefined;
          if (!item) return;
          berikutnya[kode] = { tandaTangan: item.tandaTangan || null, stempel: item.stempel || null };
          if (item.updatedAt) cap[kode] = item.updatedAt;
        });
        setGambar(berikutnya);
        setTersimpan(cap);
      } catch (err: any) {
        toast({
          variant: 'destructive',
          title: 'Gagal memuat tanda tangan',
          description: err?.message || String(err),
        });
      } finally {
        if (!batal) setLoading(false);
      }
    })();
    return () => { batal = true; };
  }, [isOpen]);

  const setBagian = (lembaga: LembagaTtd, bagian: keyof GambarTtd, nilai: string | null) => {
    setGambar(prev => ({ ...prev, [lembaga]: { ...prev[lembaga], [bagian]: nilai } }));
  };

  const pilihBerkas = async (lembaga: LembagaTtd, bagian: keyof GambarTtd, file: File) => {
    setBusyLembaga(lembaga);
    try {
      const dataUrl = await berkasKeDataUrlTerkecil(file);
      setBagian(lembaga, bagian, dataUrl);
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Gambar tidak dapat dipakai', description: err?.message || String(err) });
    } finally {
      setBusyLembaga(null);
    }
  };

  const simpan = async (lembaga: LembagaTtd) => {
    setBusyLembaga(lembaga);
    try {
      const payload = gambar[lembaga];
      await simpanTtdSurat(lembaga, payload);
      setTersimpan(prev => ({ ...prev, [lembaga]: new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) }));
      toast({
        title: 'Tanda tangan tersimpan',
        description: `Surat keterangan ${lembaga} berikutnya langsung memakai gambar ini. Surat lama tidak berubah — unduh ulang bila perlu.`,
      });
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Gagal menyimpan', description: err?.message || String(err) });
    } finally {
      setBusyLembaga(null);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={open => (open ? null : onClose())}>
      <DialogContent className="max-w-3xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <UploadCloud className="w-4 h-4 text-emerald-600" />
            Tanda Tangan Kepala Sekolah
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed">
            Gambar ini disisipkan ke Surat Keterangan SPMB yang dibuat aplikasi, sehingga arsip di menu
            Surat untuk Yayasan tidak berlubang kosong. Tanda tangan basah di atas kertas tetap yang
            sah — unggah hasil pindainya lewat tombol <b>Unggah versi TTD</b> setelah surat ditandatangani.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-slate-400 text-xs font-semibold">
            <Loader2 className="w-4 h-4 animate-spin" /> Memuat gambar tersimpan…
          </div>
        ) : (
          <div className="space-y-3">
            {LEMBAGA_TTD_LIST.map(({ kode, label }) => {
              const item = gambar[kode];
              const ada = Boolean(item.tandaTangan || item.stempel);
              return (
                <div key={kode} className="rounded-2xl border border-slate-200 dark:border-slate-700 p-3">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-700 dark:text-slate-200">{label}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        Penanda tangan: {KEPALA_LEMBAGA[kode].nama}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {ada ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-300 px-2 py-1 rounded-full">
                          <CheckCircle2 className="w-3 h-3" /> Tersimpan
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-slate-400">Belum ada gambar</span>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => simpan(kode)}
                        disabled={busyLembaga !== null}
                        className="h-7 text-[11px] font-bold gap-1.5"
                      >
                        {busyLembaga === kode
                          ? <Loader2 className="w-3 h-3 animate-spin" />
                          : <Save className="w-3 h-3" />}
                        Simpan
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <KotakGambar
                      label="Tanda tangan"
                      hint="Belum diunggah"
                      dataUrl={item.tandaTangan}
                      disabled={busyLembaga !== null}
                      onPilih={file => pilihBerkas(kode, 'tandaTangan', file)}
                      onHapus={() => setBagian(kode, 'tandaTangan', null)}
                    />
                    <KotakGambar
                      label="Stempel (opsional)"
                      hint="Belum diunggah"
                      dataUrl={item.stempel}
                      disabled={busyLembaga !== null}
                      onPilih={file => pilihBerkas(kode, 'stempel', file)}
                      onHapus={() => setBagian(kode, 'stempel', null)}
                    />
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1.5">
                    PNG/JPEG dengan latar bening paling rapi. Gambar diperkecil otomatis, dan
                    {tersimpan[kode] ? ` terakhir disimpan: ${tersimpan[kode]}.` : ' belum pernah disimpan.'}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose} className="gap-1.5 text-xs">
            <X className="w-4 h-4" /> Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default SpmbTtdSuratModal;
