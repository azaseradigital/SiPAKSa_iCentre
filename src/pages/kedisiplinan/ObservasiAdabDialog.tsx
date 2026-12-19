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
  AdabObservasi,
  AdabObservasiPayload,
  JenisBukti,
  ObservasiBantuan,
  ObservasiStatus,
} from '@/types/kedisiplinan';
import { IndikatorPicker } from './IndikatorPicker';
import {
  BANTUAN_DESKRIPSI,
  BANTUAN_LABEL,
  JENIS_BUKTI_DESKRIPSI,
  JENIS_BUKTI_LABEL,
  OBS_STATUS_BADGE,
  OBS_STATUS_DESKRIPSI,
  OBS_STATUS_ORDER,
  labelOpsiStatusRubrik,
  type IndikatorRingkas,
  pesanErrorKedisiplinan,
  todayLocal,
} from './constants';
import { cn } from '@/lib/utils';

interface Props {
  students: CachedStudent[];
  indikator: IndikatorRingkas[];
  initial: AdabObservasi | null;
  defaultIndikatorKode?: string;
  defaultKesempatan?: string;
  onClose: () => void;
  onSaved: () => void;
}

const BANTUAN_ORDER: ObservasiBantuan[] = ['mandiri', 'pengingat', 'bimbingan'];
const JENIS_BUKTI_ORDER: JenisBukti[] = ['kebiasaan', 'latihan'];

export function ObservasiAdabDialog({
  students,
  indikator,
  initial,
  defaultIndikatorKode,
  defaultKesempatan,
  onClose,
  onSaved,
}: Props) {
  const { toast } = useToast();
  const isEdit = Boolean(initial);

  const [santriNama, setSantriNama] = useState(initial?.santriNama ?? '');
  const [santriId, setSantriId] = useState<string | null>(initial?.santriId ?? null);
  const [kelas, setKelas] = useState(initial?.kelas ?? '');
  const [lembaga, setLembaga] = useState(initial?.lembaga ?? '');
  const [indikatorKode, setIndikatorKode] = useState(initial?.indikatorKode ?? defaultIndikatorKode ?? '');
  const [tanggal, setTanggal] = useState(initial?.tanggal ?? todayLocal());
  const [kesempatan, setKesempatan] = useState(initial?.kesempatan ?? defaultKesempatan ?? '');
  const [perilaku, setPerilaku] = useState(initial?.perilaku ?? '');
  const [bantuan, setBantuan] = useState<ObservasiBantuan>(initial?.bantuan ?? 'mandiri');
  const [status, setStatus] = useState<ObservasiStatus>(initial?.status ?? 'B1');
  const [alasan, setAlasan] = useState(initial?.alasan ?? '');
  const [jenisBukti, setJenisBukti] = useState<JenisBukti>(initial?.jenisBukti ?? 'kebiasaan');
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
    if (!indikatorKode) {
      toast({ title: 'Indikator adab wajib dipilih', variant: 'destructive' });
      return;
    }
    if (!tanggal) {
      toast({ title: 'Tanggal wajib diisi', variant: 'destructive' });
      return;
    }
    if (!perilaku.trim()) {
      toast({ title: 'Perilaku yang diamati wajib diisi', variant: 'destructive' });
      return;
    }
    if (status === 'BT' && !alasan.trim()) {
      toast({ title: 'Alasan wajib diisi untuk status BT', variant: 'destructive' });
      return;
    }

    const payload: AdabObservasiPayload = {
      santriId: santriId || null,
      santriNama: santriNama.trim(),
      kelas: kelas.trim() || null,
      lembaga: lembaga.trim() || null,
      indikatorKode,
      tanggal,
      kesempatan: kesempatan.trim(),
      perilaku: perilaku.trim(),
      bantuan,
      status,
      alasan: alasan.trim() || null,
      jenisBukti,
      tindakLanjut: tindakLanjut.trim() || null,
    };

    setSubmitting(true);
    try {
      if (initial) {
        await kedisiplinanApi.observasi.update(initial.id, payload);
        toast({ title: 'Observasi diperbarui', variant: 'success' });
      } else {
        await kedisiplinanApi.observasi.create(payload);
        toast({
          title: 'Observasi tercatat',
          description: 'Catatan masuk ke lembar pantau indikator dan rekap santri.',
          variant: 'success',
        });
      }
      onSaved();
    } catch (err) {
      toast({
        title: isEdit ? 'Gagal memperbarui observasi' : 'Gagal menyimpan observasi',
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
          <DialogTitle>{isEdit ? 'Ubah Observasi Adab' : 'Catat Observasi Adab'}</DialogTitle>
          <DialogDescription>
            Catat perilaku yang benar-benar teramati saat kesempatan relevan tersedia. Rubrik
            dipakai untuk membina, bukan memeringkat.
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
              <Label htmlFor="obs-tanggal">Tanggal</Label>
              <Input
                id="obs-tanggal"
                type="date"
                value={tanggal}
                onChange={e => setTanggal(e.target.value)}
                disabled={submitting}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Indikator Adab</Label>
            <IndikatorPicker
              indikator={indikator}
              value={indikatorKode}
              onChange={setIndikatorKode}
              disabled={submitting}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="obs-kesempatan">Kesempatan Pengamatan</Label>
            <Input
              id="obs-kesempatan"
              value={kesempatan}
              onChange={e => setKesempatan(e.target.value)}
              placeholder="Contoh: Saat masuk kelas pagi / makan bersama di asrama"
              maxLength={300}
              disabled={submitting}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="obs-perilaku">Perilaku yang Diamati</Label>
            <Textarea
              id="obs-perilaku"
              value={perilaku}
              onChange={e => setPerilaku(e.target.value)}
              placeholder="Tulis fakta yang terlihat, tanpa label atau kesimpulan pribadi."
              rows={3}
              maxLength={2000}
              disabled={submitting}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Bantuan yang Diberikan</Label>
              <Select
                value={bantuan}
                onValueChange={value => setBantuan(value as ObservasiBantuan)}
                disabled={submitting}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BANTUAN_ORDER.map(value => (
                    <SelectItem key={value} value={value}>
                      {BANTUAN_LABEL[value]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">{BANTUAN_DESKRIPSI[bantuan]}</p>
            </div>

            <div className="space-y-2">
              <Label>Jenis Bukti</Label>
              <Select
                value={jenisBukti}
                onValueChange={value => setJenisBukti(value as JenisBukti)}
                disabled={submitting}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {JENIS_BUKTI_ORDER.map(value => (
                    <SelectItem key={value} value={value}>
                      {JENIS_BUKTI_LABEL[value]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">{JENIS_BUKTI_DESKRIPSI[jenisBukti]}</p>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Status Rubrik</Label>
            <Select
              value={status}
              onValueChange={value => setStatus(value as ObservasiStatus)}
              disabled={submitting}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {OBS_STATUS_ORDER.map(value => (
                  <SelectItem key={value} value={value}>
                    <span className="mr-2 inline-flex items-center">
                      <span
                        className={cn(
                          'inline-flex rounded-full border px-1.5 py-0.5 text-[10px] font-semibold',
                          OBS_STATUS_BADGE[value],
                        )}
                      >
                        {value}
                      </span>
                    </span>
                    {labelOpsiStatusRubrik(value)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">{OBS_STATUS_DESKRIPSI[status]}</p>
          </div>

          {status === 'BT' && (
            <div className="space-y-2">
              <Label htmlFor="obs-alasan">Alasan Bukti Belum Memadai</Label>
              <Textarea
                id="obs-alasan"
                value={alasan}
                onChange={e => setAlasan(e.target.value)}
                placeholder="Contoh: Kesempatan pengamatan hanya sekali dan santri sedang sakit."
                rows={2}
                maxLength={2000}
                disabled={submitting}
              />
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="obs-tindak-lanjut">Tindak Lanjut</Label>
            <Textarea
              id="obs-tindak-lanjut"
              value={tindakLanjut}
              onChange={e => setTindakLanjut(e.target.value)}
              placeholder="Contoh: Diberi contoh langsung besok saat masuk kelas, lalu diamati ulang."
              rows={2}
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
              'Simpan Observasi'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
