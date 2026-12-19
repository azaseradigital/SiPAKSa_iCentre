import React, { useState } from 'react';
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
import { kedisiplinanApi } from '@/services/kedisiplinanApi';
import type { Evaluasi90Hari, Evaluasi90HariPayload, FaseEvaluasi } from '@/types/kedisiplinan';
import {
  EVALUASI_FASE_CONTOH_INDIKATOR,
  EVALUASI_FASE_CONTOH_TARGET,
  EVALUASI_FASE_FOKUS,
  EVALUASI_FASE_LABEL,
  EVALUASI_FASE_ORDER,
  pesanErrorKedisiplinan,
  todayLocal,
} from './constants';

interface Props {
  initial: Evaluasi90Hari | null;
  defaultPeriodeMulai?: string;
  defaultPeriodeSelesai?: string | null;
  defaultFase?: FaseEvaluasi;
  onClose: () => void;
  onSaved: () => void;
}

const OPSI_SKOR: { nilai: number; label: string }[] = [
  { nilai: 1, label: 'Jauh dari target' },
  { nilai: 2, label: 'Kurang' },
  { nilai: 3, label: 'Cukup' },
  { nilai: 4, label: 'Baik' },
  { nilai: 5, label: 'Sangat baik' },
];

export function Evaluasi90HariDialog({
  initial,
  defaultPeriodeMulai,
  defaultPeriodeSelesai,
  defaultFase,
  onClose,
  onSaved,
}: Props) {
  const { toast } = useToast();
  const isEdit = Boolean(initial);

  const [fase, setFase] = useState(
    initial ? String(initial.fase) : defaultFase ? String(defaultFase) : '',
  );
  const [periodeMulai, setPeriodeMulai] = useState(
    initial?.periodeMulai ?? defaultPeriodeMulai ?? todayLocal(),
  );
  const [periodeSelesai, setPeriodeSelesai] = useState(
    initial?.periodeSelesai ?? defaultPeriodeSelesai ?? '',
  );
  const [indikator, setIndikator] = useState(initial?.indikator ?? '');
  const [target, setTarget] = useState(initial?.target ?? '');
  const [realisasi, setRealisasi] = useState(initial?.realisasi ?? '');
  const [sudah, setSudah] = useState(initial?.sudah ? 'sudah' : 'belum');
  const [skor, setSkor] = useState(
    initial?.skor !== null && initial?.skor !== undefined ? String(initial.skor) : '',
  );
  const [catatan, setCatatan] = useState(initial?.catatan ?? '');
  const [penanggungJawab, setPenanggungJawab] = useState(initial?.penanggungJawab ?? '');
  const [submitting, setSubmitting] = useState(false);

  const faseNum = fase ? (Number(fase) as FaseEvaluasi) : null;

  const handleSubmit = async () => {
    if (!faseNum || !EVALUASI_FASE_ORDER.includes(faseNum)) {
      toast({ title: 'Fase wajib dipilih', variant: 'destructive' });
      return;
    }
    if (!periodeMulai) {
      toast({ title: 'Periode mulai wajib diisi', variant: 'destructive' });
      return;
    }
    if (periodeSelesai && periodeSelesai < periodeMulai) {
      toast({
        title: 'Periode selesai tidak boleh sebelum periode mulai',
        variant: 'destructive',
      });
      return;
    }
    if (!indikator.trim()) {
      toast({ title: 'Indikator keberhasilan wajib diisi', variant: 'destructive' });
      return;
    }

    const payload: Evaluasi90HariPayload = {
      periodeMulai,
      periodeSelesai: periodeSelesai || null,
      fase: faseNum,
      indikator: indikator.trim(),
      target: target.trim() || null,
      realisasi: realisasi.trim() || null,
      sudah: sudah === 'sudah',
      skor: skor ? Number(skor) : null,
      catatan: catatan.trim() || null,
      penanggungJawab: penanggungJawab.trim() || null,
    };

    setSubmitting(true);
    try {
      if (initial) {
        await kedisiplinanApi.evaluasi.update(initial.id, payload);
        toast({ title: 'Indikator evaluasi diperbarui', variant: 'success' });
      } else {
        await kedisiplinanApi.evaluasi.create(payload);
        toast({ title: 'Indikator evaluasi tersimpan', variant: 'success' });
      }
      onSaved();
    } catch (err) {
      toast({
        title: isEdit
          ? 'Gagal memperbarui indikator evaluasi'
          : 'Gagal menyimpan indikator evaluasi',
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
            {isEdit ? 'Ubah Indikator Evaluasi 90 Hari' : 'Tambah Indikator Evaluasi 90 Hari'}
          </DialogTitle>
          <DialogDescription>
            Lembar evaluasi implementasi rencana per fase (hari ke-30, ke-60, ke-90). Skor 1–5
            bersifat refleksi program, bukan penilaian kinerja guru atau santri.
          </DialogDescription>
        </DialogHeader>

        <div className="-mr-1 max-h-[62vh] space-y-4 overflow-y-auto pr-1">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Fase</Label>
              <Select value={fase} onValueChange={setFase} disabled={submitting}>
                <SelectTrigger>
                  <SelectValue placeholder="Pilih fase" />
                </SelectTrigger>
                <SelectContent>
                  {EVALUASI_FASE_ORDER.map(value => (
                    <SelectItem key={value} value={String(value)}>
                      {EVALUASI_FASE_LABEL[value]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {faseNum && (
                <p className="text-xs text-muted-foreground">{EVALUASI_FASE_FOKUS[faseNum]}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="evl-pj">Penanggung Jawab</Label>
              <Input
                id="evl-pj"
                value={penanggungJawab}
                onChange={e => setPenanggungJawab(e.target.value)}
                placeholder="Contoh: Kabid Kepengasuhan"
                maxLength={150}
                disabled={submitting}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="evl-mulai">Periode Mulai</Label>
              <Input
                id="evl-mulai"
                type="date"
                value={periodeMulai}
                onChange={e => setPeriodeMulai(e.target.value)}
                disabled={submitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="evl-selesai">Periode Selesai</Label>
              <Input
                id="evl-selesai"
                type="date"
                value={periodeSelesai}
                min={periodeMulai || undefined}
                onChange={e => setPeriodeSelesai(e.target.value)}
                disabled={submitting}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="evl-indikator">Indikator Keberhasilan</Label>
            <Textarea
              id="evl-indikator"
              value={indikator}
              onChange={e => setIndikator(e.target.value)}
              placeholder={
                faseNum
                  ? EVALUASI_FASE_CONTOH_INDIKATOR[faseNum]
                  : 'Contoh: 1 Adab Prioritas disosialisasikan dan diingat minimal 80% santri.'
              }
              rows={2}
              maxLength={300}
              disabled={submitting}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="evl-target">Target</Label>
            <Textarea
              id="evl-target"
              value={target}
              onChange={e => setTarget(e.target.value)}
              placeholder={
                faseNum
                  ? EVALUASI_FASE_CONTOH_TARGET[faseNum]
                  : 'Contoh: 80% santri menyebut adab prioritas; 50% guru halaqah mengisi buku pendampingan.'
              }
              rows={2}
              maxLength={2000}
              disabled={submitting}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="evl-realisasi">Realisasi / Bukti Fisik</Label>
            <Textarea
              id="evl-realisasi"
              value={realisasi}
              onChange={e => setRealisasi(e.target.value)}
              placeholder="Tulis realisasi dan bukti fisik yang tercatat, misalnya hasil pemantauan atau dokumentasi kegiatan."
              rows={3}
              maxLength={2000}
              disabled={submitting}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Status Capaian</Label>
              <Select value={sudah} onValueChange={setSudah} disabled={submitting}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="belum">Belum tercapai</SelectItem>
                  <SelectItem value="sudah">Sudah tercapai</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Skor</Label>
              <Select value={skor} onValueChange={setSkor} disabled={submitting}>
                <SelectTrigger>
                  <SelectValue placeholder="Belum dinilai" />
                </SelectTrigger>
                <SelectContent>
                  {OPSI_SKOR.map(opsi => (
                    <SelectItem key={opsi.nilai} value={String(opsi.nilai)}>
                      {opsi.nilai} — {opsi.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="evl-catatan">Catatan / Kendala</Label>
            <Textarea
              id="evl-catatan"
              value={catatan}
              onChange={e => setCatatan(e.target.value)}
              placeholder="Catatan, kendala di lapangan, atau rencana tindak lanjut fase berikutnya."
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
              'Simpan Indikator'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
