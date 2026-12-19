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
import { IndikatorPicker } from './IndikatorPicker';
import {
  LEMBAGA_SEMUA,
  LEMBAGA_SEMUA_LABEL,
  type IndikatorRingkas,
  pesanErrorKedisiplinan,
} from './constants';

interface Props {
  indikator: IndikatorRingkas[];
  institutions: string[];
  defaultPeriode: string;
  defaultLembaga?: string;
  onClose: () => void;
  onSaved: () => void;
}

export function PrioritasAdabDialog({
  indikator,
  institutions,
  defaultPeriode,
  defaultLembaga,
  onClose,
  onSaved,
}: Props) {
  const { toast } = useToast();
  const [indikatorKode, setIndikatorKode] = useState('');
  const [periode, setPeriode] = useState(defaultPeriode);
  const [lembaga, setLembaga] = useState(defaultLembaga || LEMBAGA_SEMUA);
  const [pic, setPic] = useState('');
  const [kesempatan, setKesempatan] = useState('');
  const [catatan, setCatatan] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const pilihanLembaga = Array.from(new Set([...institutions, defaultLembaga].filter(Boolean) as string[]));

  const handleSubmit = async () => {
    if (!indikatorKode) {
      toast({ title: 'Indikator adab wajib dipilih', variant: 'destructive' });
      return;
    }
    if (!periode) {
      toast({ title: 'Periode wajib diisi', variant: 'destructive' });
      return;
    }
    setSubmitting(true);
    try {
      await kedisiplinanApi.prioritas.create({
        indikatorKode,
        periode,
        lembaga,
        pic: pic.trim(),
        kesempatan: kesempatan.trim(),
        catatan: catatan.trim() || null,
        isActive: true,
      });
      toast({ title: 'Adab prioritas ditambahkan', variant: 'success' });
      onSaved();
    } catch (err) {
      toast({
        title: 'Gagal menambah adab prioritas',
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
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Tambah Adab Prioritas</DialogTitle>
          <DialogDescription>
            Mulai dari satu adab prioritas per periode. Pilih indikator yang menjadi fokus
            pembinaan bersama.
          </DialogDescription>
        </DialogHeader>

        <div className="-mr-1 max-h-[62vh] space-y-4 overflow-y-auto pr-1">
          <div className="space-y-2">
            <Label>Indikator Adab</Label>
            <IndikatorPicker
              indikator={indikator}
              value={indikatorKode}
              onChange={setIndikatorKode}
              disabled={submitting}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="pri-periode">Periode</Label>
              <Input
                id="pri-periode"
                type="month"
                value={periode}
                onChange={e => setPeriode(e.target.value)}
                disabled={submitting}
              />
            </div>
            <div className="space-y-2">
              <Label>Lembaga</Label>
              <Select value={lembaga} onValueChange={setLembaga} disabled={submitting}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={LEMBAGA_SEMUA}>{LEMBAGA_SEMUA_LABEL}</SelectItem>
                  {pilihanLembaga.map(item => (
                    <SelectItem key={item} value={item}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="pri-pic">PIC Pembinaan</Label>
              <Input
                id="pri-pic"
                value={pic}
                onChange={e => setPic(e.target.value)}
                placeholder="Contoh: Koordinator Kepengasuhan"
                maxLength={150}
                disabled={submitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pri-kesempatan">Kesempatan Pengamatan</Label>
              <Input
                id="pri-kesempatan"
                value={kesempatan}
                onChange={e => setKesempatan(e.target.value)}
                placeholder="Contoh: Masuk kelas pagi, makan bersama"
                maxLength={300}
                disabled={submitting}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="pri-catatan">Catatan Fokus</Label>
            <Textarea
              id="pri-catatan"
              value={catatan}
              onChange={e => setCatatan(e.target.value)}
              placeholder="Contoh: Fokus pada kesempatan antre di kantin selama bulan ini."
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
            ) : (
              'Simpan Prioritas'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
