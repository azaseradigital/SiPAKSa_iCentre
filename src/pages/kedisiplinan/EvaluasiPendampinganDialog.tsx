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
import type {
  EvaluasiPendampinganStatus,
  PendampinganSantri,
} from '@/types/kedisiplinan';
import {
  EVALUASI_PENDAMPINGAN_LABEL,
  EVALUASI_PENDAMPINGAN_ORDER,
  formatTanggal,
  pesanErrorKedisiplinan,
  todayLocal,
} from './constants';

interface Props {
  row: PendampinganSantri;
  onClose: () => void;
  onSaved: () => void;
}

export function EvaluasiPendampinganDialog({ row, onClose, onSaved }: Props) {
  const { toast } = useToast();
  const [evaluasiStatus, setEvaluasiStatus] = useState<EvaluasiPendampinganStatus>(
    row.evaluasiStatus || 'belum',
  );
  const [evaluasiTanggal, setEvaluasiTanggal] = useState(row.evaluasiTanggal ?? todayLocal());
  const [evaluasiCatatan, setEvaluasiCatatan] = useState(row.evaluasiCatatan ?? '');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (evaluasiStatus !== 'belum' && !evaluasiTanggal) {
      toast({ title: 'Tanggal evaluasi wajib diisi', variant: 'destructive' });
      return;
    }
    if (evaluasiStatus !== 'belum' && evaluasiTanggal < row.tanggal) {
      toast({
        title: 'Tanggal evaluasi tidak boleh sebelum tanggal pendampingan',
        variant: 'destructive',
      });
      return;
    }
    setSubmitting(true);
    try {
      await kedisiplinanApi.pendampingan.update(row.id, {
        evaluasiStatus,
        evaluasiTanggal: evaluasiStatus === 'belum' ? null : evaluasiTanggal,
        evaluasiCatatan: evaluasiCatatan.trim() || null,
      });
      toast({
        title: 'Evaluasi pendampingan disimpan',
        description: `${row.santriNama} — status ${EVALUASI_PENDAMPINGAN_LABEL[evaluasiStatus].toLowerCase()}.`,
        variant: 'success',
      });
      onSaved();
    } catch (err) {
      toast({
        title: 'Gagal menyimpan evaluasi',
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
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Evaluasi Pendampingan</DialogTitle>
          <DialogDescription>
            {row.santriNama} · pendampingan {formatTanggal(row.tanggal)}. Evaluasi biasanya
            dilakukan setelah satu minggu.
          </DialogDescription>
        </DialogHeader>

        <div className="-mr-1 space-y-4 overflow-y-auto pr-1">
          <div className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-slate-600 dark:text-slate-300">
            <p className="font-semibold">Tindak lanjut sebelumnya</p>
            <p className="mt-0.5 whitespace-pre-wrap">{row.tindakLanjut}</p>
          </div>

          <div className="space-y-2">
            <Label>Status Evaluasi</Label>
            <Select
              value={evaluasiStatus}
              onValueChange={value => setEvaluasiStatus(value as EvaluasiPendampinganStatus)}
              disabled={submitting}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EVALUASI_PENDAMPINGAN_ORDER.map(value => (
                  <SelectItem key={value} value={value}>
                    {EVALUASI_PENDAMPINGAN_LABEL[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {evaluasiStatus !== 'belum' && (
            <div className="space-y-2">
              <Label htmlFor="evl-tanggal">Tanggal Evaluasi</Label>
              <Input
                id="evl-tanggal"
                type="date"
                value={evaluasiTanggal}
                min={row.tanggal}
                onChange={e => setEvaluasiTanggal(e.target.value)}
                disabled={submitting}
              />
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="evl-catatan">Catatan Evaluasi</Label>
            <Textarea
              id="evl-catatan"
              value={evaluasiCatatan}
              onChange={e => setEvaluasiCatatan(e.target.value)}
              placeholder="Contoh: Sudah hadir tepat waktu tiga hari berturut-turut; tetap dipantau satu minggu lagi."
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
            ) : (
              'Simpan Evaluasi'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
