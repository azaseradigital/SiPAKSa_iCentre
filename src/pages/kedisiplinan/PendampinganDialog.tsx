import React, { useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { StudentSearchCombobox } from '@/components/StudentSearchCombobox';
import { formatInstitution } from '@/lib/utils';
import { kedisiplinanApi } from '@/services/kedisiplinanApi';
import type { CachedStudent } from '@/services/globalStudentCache';
import type {
  KategoriAkar,
  PendampinganPayload,
  PendampinganSantri,
} from '@/types/kedisiplinan';
import {
  KATEGORI_AKAR_LABEL,
  KATEGORI_AKAR_ORDER,
  pesanErrorKedisiplinan,
  todayLocal,
} from './constants';

interface Props {
  students: CachedStudent[];
  initial: PendampinganSantri | null;
  onClose: () => void;
  onSaved: () => void;
}

export function PendampinganDialog({ students, initial, onClose, onSaved }: Props) {
  const { toast } = useToast();
  const isEdit = Boolean(initial);

  const [santriNama, setSantriNama] = useState(initial?.santriNama ?? '');
  const [santriId, setSantriId] = useState<string | null>(initial?.santriId ?? null);
  const [kelas, setKelas] = useState(initial?.kelas ?? '');
  const [lembaga, setLembaga] = useState(initial?.lembaga ?? '');
  const [tanggal, setTanggal] = useState(initial?.tanggal ?? todayLocal());
  const [gejala, setGejala] = useState(initial?.gejala ?? '');
  const [kategoriAkar, setKategoriAkar] = useState<KategoriAkar>(initial?.kategoriAkar ?? 'lainnya');
  const [akarMasalah, setAkarMasalah] = useState(initial?.akarMasalah ?? '');
  const [tindakLanjut, setTindakLanjut] = useState(initial?.tindakLanjut ?? '');
  const [submitting, setSubmitting] = useState(false);

  const opsiSantri = useMemo(() => {
    const base = students.map(s => ({ id: s.id, nama: s.nama, kelas: s.kelas, tingkat: s.tingkat }));
    if (santriNama && !base.some(o => o.nama === santriNama)) {
      base.unshift({ id: '__tersimpan', nama: santriNama, kelas, tingkat: lembaga });
    }
    return base;
  }, [students, santriNama, kelas, lembaga]);

  const pilihSantri = (nama: string) => {
    setSantriNama(nama);
    const found = students.find(s => s.nama === nama);
    if (found) {
      setSantriId(found.id);
      setKelas(found.kelas || '');
      setLembaga(formatInstitution(found.tingkat || found.lembaga || found.institution || ''));
    } else if (nama !== initial?.santriNama) {
      setSantriId(null);
      setKelas('');
      setLembaga('');
    }
  };

  const handleSubmit = async () => {
    if (!santriNama.trim()) {
      toast({ title: 'Santri wajib dipilih', variant: 'destructive' });
      return;
    }
    if (!tanggal) {
      toast({ title: 'Tanggal wajib diisi', variant: 'destructive' });
      return;
    }
    if (!gejala.trim()) {
      toast({ title: 'Gejala yang teramati wajib diisi', variant: 'destructive' });
      return;
    }
    if (!tindakLanjut.trim()) {
      toast({ title: 'Tindak lanjut wajib diisi', variant: 'destructive' });
      return;
    }

    const payload: PendampinganPayload = {
      santriId: santriId || null,
      santriNama: santriNama.trim(),
      kelas: kelas.trim() || null,
      lembaga: lembaga.trim() || null,
      tanggal,
      gejala: gejala.trim(),
      kategoriAkar,
      akarMasalah: akarMasalah.trim(),
      tindakLanjut: tindakLanjut.trim(),
    };

    setSubmitting(true);
    try {
      if (initial) {
        await kedisiplinanApi.pendampingan.update(initial.id, payload);
        toast({ title: 'Catatan pendampingan diperbarui', variant: 'success' });
      } else {
        await kedisiplinanApi.pendampingan.create(payload);
        toast({
          title: 'Catatan pendampingan tersimpan',
          description: 'Jadwalkan evaluasi setelah satu minggu.',
          variant: 'success',
        });
      }
      onSaved();
    } catch (err) {
      toast({
        title: isEdit ? 'Gagal memperbarui catatan' : 'Gagal menyimpan catatan',
        description: pesanErrorKedisiplinan(err),
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={open => {
        if (!open && !submitting) onClose();
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? 'Ubah Catatan Pendampingan' : 'Tambah Catatan Pendampingan'}
          </DialogTitle>
          <DialogDescription>
            Pisahkan gejala yang terlihat dari akar masalah hasil dialog. Tindak lanjut harus
            konkret dan dapat dievaluasi.
          </DialogDescription>
        </DialogHeader>

        <div className="-mr-1 max-h-[62vh] space-y-4 overflow-y-auto pr-1">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Santri</Label>
              <StudentSearchCombobox
                students={opsiSantri}
                value={santriNama}
                onChange={pilihSantri}
                placeholder="Cari dan pilih santri"
              />
              {(kelas || lembaga) && (
                <p className="text-xs text-muted-foreground">
                  {[kelas, lembaga].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="pdp-tanggal">Tanggal Pendampingan</Label>
              <Input
                id="pdp-tanggal"
                type="date"
                value={tanggal}
                onChange={e => setTanggal(e.target.value)}
                disabled={submitting}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="pdp-gejala">Gejala / Perilaku (Fakta)</Label>
            <Textarea
              id="pdp-gejala"
              value={gejala}
              onChange={e => setGejala(e.target.value)}
              placeholder="Contoh: Sering terlambat ke halaqah pagi selama tiga hari dan tampak murung."
              rows={3}
              maxLength={2000}
              disabled={submitting}
            />
          </div>

          <div className="space-y-2">
            <Label>Kategori Akar Masalah</Label>
            <Select
              value={kategoriAkar}
              onValueChange={value => setKategoriAkar(value as KategoriAkar)}
              disabled={submitting}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {KATEGORI_AKAR_ORDER.map(value => (
                  <SelectItem key={value} value={value}>
                    {KATEGORI_AKAR_LABEL[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="pdp-akar">Akar Masalah (Hasil Dialog)</Label>
            <Textarea
              id="pdp-akar"
              value={akarMasalah}
              onChange={e => setAkarMasalah(e.target.value)}
              placeholder="Ungkapkan akar masalah melalui dialog empat mata, bukan dugaan."
              rows={3}
              maxLength={2000}
              disabled={submitting}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="pdp-tindak-lanjut">Tindak Lanjut</Label>
            <Textarea
              id="pdp-tindak-lanjut"
              value={tindakLanjut}
              onChange={e => setTindakLanjut(e.target.value)}
              placeholder="Contoh: Dihubungi wali/asrama, pengingat bangun pagi selama seminggu, evaluasi 7 hari."
              rows={3}
              maxLength={2000}
              disabled={submitting}
            />
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
            Batal
          </Button>
          <Button type="button" onClick={handleSubmit} disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Menyimpan…
              </>
            ) : isEdit ? (
              'Simpan Perubahan'
            ) : (
              'Simpan Catatan'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
