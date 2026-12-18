import { useEffect, useState } from 'react';
import { CalendarDays } from 'lucide-react';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { kegiatanPanitiaApi } from '@/services/d1/kegiatanPanitiaApi';
import type { KegiatanRow, KegiatanStatus } from '@/types/kegiatanPanitia';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial?: KegiatanRow | null;
  onSaved: (id: string) => void;
}

interface FormState {
  nama: string;
  kategori: string;
  lokasi: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  ketua_nama: string;
  kode_sertifikat: string;
  status: KegiatanStatus;
  catatan: string;
}

const EMPTY: FormState = {
  nama: '',
  kategori: 'Workshop',
  lokasi: '',
  tanggal_mulai: '',
  tanggal_selesai: '',
  ketua_nama: '',
  kode_sertifikat: 'SERT',
  status: 'persiapan',
  catatan: '',
};

export function KegiatanFormDialog({ open, onOpenChange, initial, onSaved }: Props) {
  const { toast } = useToast();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(initial ? {
      nama: initial.nama,
      kategori: initial.kategori || 'Kegiatan',
      lokasi: initial.lokasi || '',
      tanggal_mulai: initial.tanggal_mulai,
      tanggal_selesai: initial.tanggal_selesai,
      ketua_nama: initial.ketua_nama || '',
      kode_sertifikat: initial.kode_sertifikat || 'SERT',
      status: initial.status,
      catatan: initial.catatan || '',
    } : EMPTY);
  }, [open, initial]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const submit = async () => {
    if (!form.nama.trim()) {
      toast({ title: 'Nama kegiatan wajib diisi', variant: 'destructive' });
      return;
    }
    if (!form.tanggal_mulai || !form.tanggal_selesai) {
      toast({ title: 'Tanggal mulai dan selesai wajib diisi', variant: 'destructive' });
      return;
    }
    if (form.tanggal_selesai < form.tanggal_mulai) {
      toast({ title: 'Tanggal selesai tidak boleh sebelum tanggal mulai', variant: 'destructive' });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        nama: form.nama.trim(),
        kode_sertifikat: form.kode_sertifikat.trim().toUpperCase() || 'SERT',
      };
      const result = initial
        ? await kegiatanPanitiaApi.updateEvent(initial.id, payload)
        : await kegiatanPanitiaApi.createEvent(payload);
      toast({ title: initial ? 'Kegiatan diperbarui' : 'Kegiatan dibuat' });
      onOpenChange(false);
      onSaved(result.id);
    } catch (err) {
      toast({
        title: 'Gagal menyimpan kegiatan',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-primary" />
            {initial ? 'Ubah Kegiatan' : 'Kegiatan Baru'}
          </DialogTitle>
          <DialogDescription>
            Data acara, jadwal, dan kode penomoran sertifikat.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="keg-nama">Nama kegiatan</Label>
            <Input
              id="keg-nama"
              value={form.nama}
              onChange={event => set('nama', event.target.value)}
              placeholder="Workshop Kepengasuhan Pesantren"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="keg-kategori">Kategori</Label>
            <Input
              id="keg-kategori"
              value={form.kategori}
              onChange={event => set('kategori', event.target.value)}
              placeholder="Workshop"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="keg-status">Status</Label>
            <Select value={form.status} onValueChange={value => set('status', value as KegiatanStatus)}>
              <SelectTrigger id="keg-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="persiapan">Persiapan</SelectItem>
                <SelectItem value="berjalan">Berjalan</SelectItem>
                <SelectItem value="selesai">Selesai</SelectItem>
                <SelectItem value="batal">Batal</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="keg-lokasi">Lokasi</Label>
            <Input
              id="keg-lokasi"
              value={form.lokasi}
              onChange={event => set('lokasi', event.target.value)}
              placeholder="Ma'had At-Tauhid – Bangka Belitung"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="keg-mulai">Tanggal mulai</Label>
            <Input
              id="keg-mulai"
              type="date"
              value={form.tanggal_mulai}
              onChange={event => set('tanggal_mulai', event.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="keg-selesai">Tanggal selesai</Label>
            <Input
              id="keg-selesai"
              type="date"
              value={form.tanggal_selesai}
              onChange={event => set('tanggal_selesai', event.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="keg-ketua">Ketua pelaksana</Label>
            <Input
              id="keg-ketua"
              value={form.ketua_nama}
              onChange={event => set('ketua_nama', event.target.value)}
              placeholder="Nama ketua pelaksana"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="keg-kode">Kode sertifikat</Label>
            <Input
              id="keg-kode"
              value={form.kode_sertifikat}
              onChange={event => set('kode_sertifikat', event.target.value.toUpperCase())}
              placeholder="WKP"
              maxLength={12}
            />
          </div>

          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="keg-catatan">Catatan</Label>
            <Textarea
              id="keg-catatan"
              value={form.catatan}
              onChange={event => set('catatan', event.target.value)}
              rows={3}
              placeholder="Catatan pelaksanaan, kedatangan, atau hal penting lain."
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Batal
          </Button>
          <Button onClick={submit} disabled={saving}>
            {saving ? 'Menyimpan...' : 'Simpan'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
