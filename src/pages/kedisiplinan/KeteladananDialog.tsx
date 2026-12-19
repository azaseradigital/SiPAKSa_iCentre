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
import { useAuth } from '@/contexts/AuthContext';
import { useCanSeeTkta } from '@/lib/lembagaVisibility';
import { cn, formatInstitution } from '@/lib/utils';
import { kedisiplinanApi } from '@/services/kedisiplinanApi';
import type { CachedStaffMember } from '@/services/globalStaffCache';
import type {
  KeteladananGuru,
  KeteladananIndikatorKey,
  KeteladananNilai,
  KeteladananPayload,
  KeteladananSumber,
} from '@/types/kedisiplinan';
import {
  KETELADANAN_INDIKATOR_CONTOH,
  KETELADANAN_INDIKATOR_LABEL,
  KETELADANAN_INDIKATOR_ORDER,
  KETELADANAN_NILAI_BADGE,
  KETELADANAN_NILAI_LABEL,
  KETELADANAN_NILAI_ORDER,
  KETELADANAN_SUMBER_DESKRIPSI,
  KETELADANAN_SUMBER_LABEL,
  KETELADANAN_SUMBER_ORDER,
  formatPeriodeLabel,
  pesanErrorKedisiplinan,
  todayLocal,
} from './constants';

interface Props {
  staff: CachedStaffMember[];
  initial: KeteladananGuru | null;
  onClose: () => void;
  onSaved: () => void;
}

interface StaffOption {
  key: string;
  name: string;
  jabatan: string;
  lembaga: string;
}

export function KeteladananDialog({ staff, initial, onClose, onSaved }: Props) {
  const { toast } = useToast();
  const { currentUser, displayName, position, institution } = useAuth();
  const canSeeTkta = useCanSeeTkta();
  const isEdit = Boolean(initial);

  const [sumber, setSumber] = useState<KeteladananSumber>(initial?.sumber ?? 'pimpinan');
  const [guruKey, setGuruKey] = useState(
    initial && initial.sumber !== 'diri_sendiri' ? initial.uid : '',
  );
  const [tanggal, setTanggal] = useState(initial?.tanggal ?? todayLocal());
  const [indikatorKey, setIndikatorKey] = useState<KeteladananIndikatorKey | ''>(
    initial?.indikatorKey ?? '',
  );
  const [nilai, setNilai] = useState<KeteladananNilai | ''>(initial?.nilai ?? '');
  const [catatan, setCatatan] = useState(initial?.catatan ?? '');
  const [tindakLanjut, setTindakLanjut] = useState(initial?.tindakLanjut ?? '');
  const [submitting, setSubmitting] = useState(false);

  const isSelf = sumber === 'diri_sendiri';

  const selfUid = currentUser?.uid ?? '';
  const selfNama = displayName || currentUser?.email || '';
  const selfJabatan = position || '';
  const selfLembaga = formatInstitution(institution || '');

  const opsiGuru = useMemo<StaffOption[]>(() => {
    const base: StaffOption[] = [];
    for (const s of staff) {
      const lembaga = formatInstitution(s.institution || s.assignedLembaga || s.dutyLocation || '');
      if (!canSeeTkta && lembaga === 'TKTA') continue;
      const key = s.authUid || s.id;
      if (!key || base.some(o => o.key === key)) continue;
      base.push({
        key,
        name: s.name,
        jabatan: s.position || s.role || '',
        lembaga,
      });
    }
    base.sort((a, b) => a.name.localeCompare(b.name));
    if (
      initial &&
      initial.sumber !== 'diri_sendiri' &&
      !base.some(o => o.key === initial.uid)
    ) {
      base.unshift({
        key: initial.uid,
        name: initial.namaGuru,
        jabatan: initial.jabatan || '',
        lembaga: initial.lembaga || '',
      });
    }
    return base;
  }, [staff, canSeeTkta, initial]);

  const pilihGuru = (key: string) => {
    setGuruKey(key);
  };

  const targetGuru = useMemo(() => {
    if (isSelf) {
      if (initial && initial.sumber === 'diri_sendiri') {
        return {
          uid: initial.uid,
          namaGuru: initial.namaGuru,
          jabatan: initial.jabatan || '',
          lembaga: initial.lembaga || '',
        };
      }
      return {
        uid: selfUid,
        namaGuru: selfNama,
        jabatan: selfJabatan,
        lembaga: selfLembaga,
      };
    }
    const found = opsiGuru.find(o => o.key === guruKey);
    return {
      uid: guruKey,
      namaGuru: found?.name || '',
      jabatan: found?.jabatan || '',
      lembaga: found?.lembaga || '',
    };
  }, [isSelf, initial, selfUid, selfNama, selfJabatan, selfLembaga, opsiGuru, guruKey]);

  const handleSubmit = async () => {
    if (isSelf ? !targetGuru.uid : !guruKey) {
      toast({ title: 'Guru wajib dipilih', variant: 'destructive' });
      return;
    }
    if (!targetGuru.namaGuru.trim()) {
      toast({ title: 'Nama guru tidak ditemukan', variant: 'destructive' });
      return;
    }
    if (!tanggal) {
      toast({ title: 'Tanggal wajib diisi', variant: 'destructive' });
      return;
    }
    if (!indikatorKey) {
      toast({ title: 'Indikator keteladanan wajib dipilih', variant: 'destructive' });
      return;
    }
    if (!nilai) {
      toast({ title: 'Nilai keteladanan wajib dipilih', variant: 'destructive' });
      return;
    }

    const payload: KeteladananPayload = {
      uid: targetGuru.uid,
      namaGuru: targetGuru.namaGuru.trim(),
      jabatan: targetGuru.jabatan.trim() || null,
      lembaga: targetGuru.lembaga.trim() || null,
      periode: tanggal.slice(0, 7),
      tanggal,
      indikatorKey,
      nilai,
      sumber,
      catatan: catatan.trim() || null,
      tindakLanjut: tindakLanjut.trim() || null,
    };

    setSubmitting(true);
    try {
      if (initial) {
        await kedisiplinanApi.keteladanan.update(initial.id, payload);
        toast({ title: 'Catatan keteladanan diperbarui', variant: 'success' });
      } else {
        await kedisiplinanApi.keteladanan.create(payload);
        toast({ title: 'Catatan keteladanan tersimpan', variant: 'success' });
      }
      onSaved();
    } catch (err) {
      toast({
        title: isEdit ? 'Gagal memperbarui catatan keteladanan' : 'Gagal menyimpan catatan keteladanan',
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
            {isEdit ? 'Ubah Catatan Keteladanan Guru' : 'Tambah Catatan Keteladanan Guru'}
          </DialogTitle>
          <DialogDescription>
            Catat keteladanan yang teramati sebagai bahan pembinaan, bukan penilaian kinerja
            bernomor.
          </DialogDescription>
        </DialogHeader>

        <div className="-mr-1 max-h-[62vh] space-y-4 overflow-y-auto pr-1">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Sumber Pengamatan</Label>
              <Select
                value={sumber}
                onValueChange={value => setSumber(value as KeteladananSumber)}
                disabled={submitting}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {KETELADANAN_SUMBER_ORDER.map(value => (
                    <SelectItem key={value} value={value}>
                      {KETELADANAN_SUMBER_LABEL[value]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {KETELADANAN_SUMBER_DESKRIPSI[sumber]}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="ktl-tanggal">Tanggal</Label>
              <Input
                id="ktl-tanggal"
                type="date"
                value={tanggal}
                onChange={e => setTanggal(e.target.value)}
                disabled={submitting}
              />
              <p className="text-xs text-muted-foreground">
                Periode {formatPeriodeLabel(tanggal.slice(0, 7))}
              </p>
            </div>
          </div>

          {isSelf ? (
            <div className="space-y-2">
              <Label>Guru</Label>
              <div className="rounded-lg border bg-muted/40 px-3 py-2">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                  {targetGuru.namaGuru || '—'}
                </p>
                {(targetGuru.jabatan || targetGuru.lembaga) && (
                  <p className="text-xs text-muted-foreground">
                    {[targetGuru.jabatan, targetGuru.lembaga].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <Label>Guru</Label>
              <Select
                value={guruKey}
                onValueChange={pilihGuru}
                disabled={submitting}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pilih guru" />
                </SelectTrigger>
                <SelectContent>
                  {opsiGuru.length === 0 ? (
                    <div className="px-2 py-1.5 text-sm text-muted-foreground">
                      Belum ada data staf.
                    </div>
                  ) : (
                    opsiGuru.map(option => (
                      <SelectItem key={option.key} value={option.key}>
                        {option.name}
                        {option.jabatan ? ` — ${option.jabatan}` : ''}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
              {(targetGuru.jabatan || targetGuru.lembaga) && (
                <p className="text-xs text-muted-foreground">
                  {[targetGuru.jabatan, targetGuru.lembaga].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label>Indikator Keteladanan</Label>
            <Select
              value={indikatorKey}
              onValueChange={value => setIndikatorKey(value as KeteladananIndikatorKey)}
              disabled={submitting}
            >
              <SelectTrigger>
                <SelectValue placeholder="Pilih indikator" />
              </SelectTrigger>
              <SelectContent>
                {KETELADANAN_INDIKATOR_ORDER.map(key => (
                  <SelectItem key={key} value={key}>
                    {KETELADANAN_INDIKATOR_LABEL[key]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {indikatorKey && (
              <p className="text-xs text-muted-foreground">
                {KETELADANAN_INDIKATOR_CONTOH[indikatorKey]}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Nilai</Label>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={nilai}
                onValueChange={value => setNilai(value as KeteladananNilai)}
                disabled={submitting}
              >
                <SelectTrigger className="w-[200px]">
                  <SelectValue placeholder="Pilih nilai" />
                </SelectTrigger>
                <SelectContent>
                  {KETELADANAN_NILAI_ORDER.map(value => (
                    <SelectItem key={value} value={value}>
                      {KETELADANAN_NILAI_LABEL[value]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {nilai && (
                <span
                  className={cn(
                    'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold',
                    KETELADANAN_NILAI_BADGE[nilai],
                  )}
                >
                  {KETELADANAN_NILAI_LABEL[nilai]}
                </span>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="ktl-catatan">Catatan Pengamatan</Label>
            <Textarea
              id="ktl-catatan"
              value={catatan}
              onChange={e => setCatatan(e.target.value)}
              placeholder="Contoh: Datang 10 menit sebelum halaqah dan menyapa santri satu per satu."
              rows={3}
              maxLength={2000}
              disabled={submitting}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="ktl-tindak-lanjut">Tindak Lanjut</Label>
            <Textarea
              id="ktl-tindak-lanjut"
              value={tindakLanjut}
              onChange={e => setTindakLanjut(e.target.value)}
              placeholder="Contoh: Diapresiasi di rapat guru; dilanjutkan pemantauan dua minggu."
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
              'Simpan Catatan'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
