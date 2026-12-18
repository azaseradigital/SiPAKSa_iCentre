import { useEffect, useRef, useState } from 'react';
import { ImageOff, PenLine } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { berkasKeDataUrlTerkecil } from '@/services/suratService';
import {
  MAKS_GAMBAR_TTD_SERTIFIKAT,
  PERAN_FONT_SERTIFIKAT,
  REDAKSI_BAWAAN,
  normalisasiGambarTtd,
  type GambarTtdSertifikat,
  type KepekatanOrnamen,
  type KetebalanBingkai,
  type PenandaTangan,
  type PeranFontSertifikat,
  type RedaksiSertifikat,
  type TampilanSertifikat,
  type UkuranFontEfektif,
  type UkuranFontSertifikat,
} from '@/utils/sertifikatTemplate';

export interface NilaiPengaturanSertifikat {
  penandaTangan: PenandaTangan[];
  redaksi: RedaksiSertifikat;
  warnaHeader: string;
  tampilan: TampilanSertifikat;
  ukuranFont: UkuranFontSertifikat;
  gambarTtd: GambarTtdSertifikat;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  nilai: NilaiPengaturanSertifikat;
  warnaHeaderBawaan?: string;
  warnaBingkaiBawaan?: string;
  warnaOrnamenBawaan?: string;
  ukuranFontBawaan: UkuranFontEfektif;
  onSimpan: (nilai: NilaiPengaturanSertifikat) => void | Promise<void>;
}

function KotakGambar({
  label,
  hint,
  dataUrl,
  disabled,
  memuat,
  onPilih,
  onHapus,
}: {
  label: string;
  hint: string;
  dataUrl: string | null;
  disabled: boolean;
  memuat: boolean;
  onPilih: (file: File) => void;
  onHapus: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <div className="flex h-20 items-center justify-center overflow-hidden rounded-md border bg-muted/40">
        {dataUrl ? (
          <img src={dataUrl} alt={label} className="max-h-full max-w-full object-contain" />
        ) : (
          <span className="flex flex-col items-center gap-1 text-muted-foreground">
            <ImageOff className="h-4 w-4" />
            <span className="text-[11px]">{hint}</span>
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg"
          className="hidden"
          disabled={disabled}
          onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) onPilih(file);
          }}
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
        >
          {memuat ? 'Memuat...' : dataUrl ? 'Ganti gambar' : 'Pilih gambar'}
        </Button>
        {dataUrl && (
          <Button type="button" size="sm" variant="ghost" disabled={disabled} onClick={onHapus}>
            Hapus
          </Button>
        )}
      </div>
    </div>
  );
}

export function SertifikatPengaturanDialog({
  open,
  onOpenChange,
  nilai,
  warnaHeaderBawaan = '',
  warnaBingkaiBawaan = '',
  warnaOrnamenBawaan = '',
  ukuranFontBawaan,
  onSimpan,
}: Props) {
  const { toast } = useToast();
  const [jumlah, setJumlah] = useState<'1' | '2'>('1');
  const [jabatan1, setJabatan1] = useState('');
  const [nama1, setNama1] = useState('');
  const [jabatan2, setJabatan2] = useState('');
  const [nama2, setNama2] = useState('');
  const [pembuka, setPembuka] = useState('');
  const [kegiatan, setKegiatan] = useState('');
  const [penutup, setPenutup] = useState('');
  const [warnaHeader, setWarnaHeader] = useState('');
  const [tempatTandaTangan, setTempatTandaTangan] = useState('');
  const [tanggalTandaTangan, setTanggalTandaTangan] = useState('');
  const [bingkaiTampil, setBingkaiTampil] = useState(true);
  const [warnaBingkai, setWarnaBingkai] = useState('');
  const [tebalBingkai, setTebalBingkai] = useState<KetebalanBingkai>('sedang');
  const [bingkaiMembulat, setBingkaiMembulat] = useState(true);
  const [ornamenTampil, setOrnamenTampil] = useState(true);
  const [warnaOrnamen, setWarnaOrnamen] = useState('');
  const [kepekatanOrnamen, setKepekatanOrnamen] = useState<KepekatanOrnamen>('sedang');
  const [ukuranFont, setUkuranFont] = useState<Record<PeranFontSertifikat, string>>({
    nama: '',
    keterangan: '',
    jenis: '',
  });
  const [ttd1, setTtd1] = useState<string | null>(null);
  const [ttd2, setTtd2] = useState<string | null>(null);
  const [stempel, setStempel] = useState<string | null>(null);
  const [memuatGambar, setMemuatGambar] = useState('');
  const [menyimpan, setMenyimpan] = useState(false);

  useEffect(() => {
    if (!open) return;
    const [pertama, kedua] = nilai.penandaTangan;
    setJumlah(kedua ? '2' : '1');
    setJabatan1(pertama?.jabatan || 'Ketua Pelaksana');
    setNama1(pertama?.nama || '');
    setJabatan2(kedua?.jabatan || '');
    setNama2(kedua?.nama || '');
    setPembuka(nilai.redaksi.pembuka);
    setKegiatan(nilai.redaksi.kegiatan);
    setPenutup(nilai.redaksi.penutup);
    setWarnaHeader(nilai.warnaHeader);
    setTempatTandaTangan(nilai.tampilan.tempatTanggal.tempat);
    setTanggalTandaTangan(nilai.tampilan.tempatTanggal.tanggal);
    setBingkaiTampil(nilai.tampilan.bingkai.tampil);
    setWarnaBingkai(nilai.tampilan.bingkai.warna);
    setTebalBingkai(nilai.tampilan.bingkai.tebal);
    setBingkaiMembulat(nilai.tampilan.bingkai.membulat);
    setOrnamenTampil(nilai.tampilan.ornamen.tampil);
    setWarnaOrnamen(nilai.tampilan.ornamen.warna);
    setKepekatanOrnamen(nilai.tampilan.ornamen.kepekatan);
    const gambarAwal = normalisasiGambarTtd(nilai.gambarTtd);
    setTtd1(gambarAwal.tandaTangan[0] ?? null);
    setTtd2(gambarAwal.tandaTangan[1] ?? null);
    setStempel(gambarAwal.stempel);
    setMenyimpan(false);
    setMemuatGambar('');
    setUkuranFont(Object.fromEntries(
      PERAN_FONT_SERTIFIKAT.map(peran => [
        peran.id,
        String(nilai.ukuranFont[peran.id] ?? ukuranFontBawaan[peran.id]),
      ]),
    ) as Record<PeranFontSertifikat, string>);
    // Nilai awal hanya dimuat saat dialog dibuka agar ketikan tidak tertimpa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const kembalikanUkuran = () => {
    setUkuranFont(Object.fromEntries(
      PERAN_FONT_SERTIFIKAT.map(peran => [peran.id, String(ukuranFontBawaan[peran.id])]),
    ) as Record<PeranFontSertifikat, string>);
  };

  const pilihBerkas = async (slot: 'ttd1' | 'ttd2' | 'stempel', file: File) => {
    setMemuatGambar(slot);
    try {
      const dataUrl = await berkasKeDataUrlTerkecil(file, 420);
      if (dataUrl.length > MAKS_GAMBAR_TTD_SERTIFIKAT) {
        toast({
          title: 'Gambar terlalu besar',
          description: 'Gunakan berkas PNG/JPEG yang lebih kecil atau hasil pindai yang sudah dipotong.',
          variant: 'destructive',
        });
        return;
      }
      if (slot === 'ttd1') setTtd1(dataUrl);
      else if (slot === 'ttd2') setTtd2(dataUrl);
      else setStempel(dataUrl);
    } catch (err) {
      toast({
        title: 'Gambar tidak dapat dipakai',
        description: err instanceof Error ? err.message : 'Coba berkas lain.',
        variant: 'destructive',
      });
    } finally {
      setMemuatGambar('');
    }
  };

  const simpan = async () => {
    const daftar: PenandaTangan[] = [{
      jabatan: jabatan1.trim() || 'Ketua Pelaksana',
      nama: nama1.trim(),
    }];
    if (jumlah === '2' && nama2.trim()) {
      daftar.push({
        jabatan: jabatan2.trim() || 'Penanda Tangan',
        nama: nama2.trim(),
      });
    }
    setMenyimpan(true);
    try {
      await onSimpan({
        penandaTangan: daftar,
        redaksi: {
          pembuka: pembuka.trim() || REDAKSI_BAWAAN.pembuka,
          kegiatan: kegiatan.trim() || REDAKSI_BAWAAN.kegiatan,
          penutup: penutup.trim() || REDAKSI_BAWAAN.penutup,
        },
        warnaHeader,
        tampilan: {
          bingkai: {
            tampil: bingkaiTampil,
            warna: warnaBingkai,
            tebal: tebalBingkai,
            membulat: bingkaiMembulat,
          },
          ornamen: {
            tampil: ornamenTampil,
            warna: warnaOrnamen,
            kepekatan: kepekatanOrnamen,
          },
          tempatTanggal: {
            tempat: tempatTandaTangan.trim(),
            tanggal: tanggalTandaTangan,
          },
        },
        ukuranFont: Object.fromEntries(
          PERAN_FONT_SERTIFIKAT.map(peran => {
            const teks = ukuranFont[peran.id].trim();
            const angka = teks === '' ? NaN : Number(teks);
            return [peran.id, Number.isFinite(angka) ? angka : ukuranFontBawaan[peran.id]];
          }),
        ) as UkuranFontSertifikat,
        gambarTtd: {
          tandaTangan: [ttd1, jumlah === '2' ? ttd2 : null],
          stempel,
        },
      });
    } catch (err) {
      toast({
        title: 'Gagal menyimpan pengaturan',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setMenyimpan(false);
    }
  };

  const sibukGambar = menyimpan || memuatGambar !== '';

  const warnaTampil = warnaHeader || warnaHeaderBawaan || '#64748b';
  const warnaBingkaiTampil = warnaBingkai || warnaBingkaiBawaan || '#64748b';
  const warnaOrnamenTampil = warnaOrnamen || warnaOrnamenBawaan || '#64748b';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-lg">
        <DialogHeader>
          <DialogTitle>Pengaturan sertifikat</DialogTitle>
          <DialogDescription>
            Atur tempat dan tanggal, tampilan, bingkai, ornamen, ukuran font, penanda tangan, gambar tanda tangan & stempel, dan redaksi. Berlaku untuk semua sertifikat kegiatan ini.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[65vh] space-y-5 overflow-y-auto pr-1">
          <div className="space-y-1.5">
            <Label htmlFor="warna-header">Warna blok header</Label>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                id="warna-header"
                type="color"
                value={warnaTampil}
                onChange={event => setWarnaHeader(event.target.value)}
                className="h-9 w-16 cursor-pointer p-1"
              />
              <span className="font-mono text-xs text-muted-foreground">
                {warnaHeader || 'Bawaan template'}
              </span>
              {warnaHeader && (
                <Button type="button" variant="ghost" size="sm" onClick={() => setWarnaHeader('')}>
                  Kembalikan bawaan
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Berlaku pada template yang punya blok header (Zamrud Emas, Maroon Ornamen). Bila warnanya terang, teks header otomatis menjadi gelap.
            </p>
          </div>

          <div className="space-y-3 border-t pt-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <Label htmlFor="bingkai-tampil">Bingkai</Label>
                <p className="text-xs text-muted-foreground">Garis tepi luar dan dalam halaman sertifikat.</p>
              </div>
              <Checkbox
                id="bingkai-tampil"
                checked={bingkaiTampil}
                onCheckedChange={value => setBingkaiTampil(value === true)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bingkai-warna">Warna bingkai</Label>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  id="bingkai-warna"
                  type="color"
                  value={warnaBingkaiTampil}
                  onChange={event => setWarnaBingkai(event.target.value)}
                  disabled={!bingkaiTampil}
                  className="h-9 w-16 cursor-pointer p-1"
                />
                <span className="font-mono text-xs text-muted-foreground">
                  {warnaBingkai || 'Bawaan template'}
                </span>
                {warnaBingkai && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setWarnaBingkai('')}
                    disabled={!bingkaiTampil}
                  >
                    Kembalikan bawaan
                  </Button>
                )}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="bingkai-tebal">Ketebalan</Label>
                <Select
                  value={tebalBingkai}
                  onValueChange={value => setTebalBingkai(value as KetebalanBingkai)}
                  disabled={!bingkaiTampil}
                >
                  <SelectTrigger id="bingkai-tebal">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tipis">Tipis</SelectItem>
                    <SelectItem value="sedang">Sedang</SelectItem>
                    <SelectItem value="tebal">Tebal</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bingkai-sudut">Sudut</Label>
                <Select
                  value={bingkaiMembulat ? 'membulat' : 'tegak'}
                  onValueChange={value => setBingkaiMembulat(value === 'membulat')}
                  disabled={!bingkaiTampil}
                >
                  <SelectTrigger id="bingkai-sudut">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="membulat">Membulat (bawaan)</SelectItem>
                    <SelectItem value="tegak">Tegak</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <div className="space-y-3 border-t pt-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <Label htmlFor="ornamen-tampil">Ornamen</Label>
                <p className="text-xs text-muted-foreground">
                  Watermark, arabesque, lengkung, dan kerawang. Stempel segel tidak terpengaruh.
                </p>
              </div>
              <Checkbox
                id="ornamen-tampil"
                checked={ornamenTampil}
                onCheckedChange={value => setOrnamenTampil(value === true)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ornamen-warna">Warna ornamen</Label>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  id="ornamen-warna"
                  type="color"
                  value={warnaOrnamenTampil}
                  onChange={event => setWarnaOrnamen(event.target.value)}
                  disabled={!ornamenTampil}
                  className="h-9 w-16 cursor-pointer p-1"
                />
                <span className="font-mono text-xs text-muted-foreground">
                  {warnaOrnamen || 'Bawaan template'}
                </span>
                {warnaOrnamen && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setWarnaOrnamen('')}
                    disabled={!ornamenTampil}
                  >
                    Kembalikan bawaan
                  </Button>
                )}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ornamen-kepekatan">Kepekatan</Label>
              <Select
                value={kepekatanOrnamen}
                onValueChange={value => setKepekatanOrnamen(value as KepekatanOrnamen)}
                disabled={!ornamenTampil}
              >
                <SelectTrigger id="ornamen-kepekatan">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="halus">Halus</SelectItem>
                  <SelectItem value="sedang">Sedang</SelectItem>
                  <SelectItem value="tegas">Tegas</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-3 border-t pt-4">
            <div className="space-y-0.5">
              <Label>Tempat & tanggal pelaksanaan</Label>
              <p className="text-xs text-muted-foreground">
                Baris di atas tanda tangan. Tempat kosong berarti "At-Tauhid"; tanggal kosong memakai tanggal terbit sertifikat.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ttd-tempat">Tempat</Label>
                <Input
                  id="ttd-tempat"
                  value={tempatTandaTangan}
                  onChange={event => setTempatTandaTangan(event.target.value)}
                  placeholder="At-Tauhid"
                  maxLength={40}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ttd-tanggal">Tanggal</Label>
                <Input
                  id="ttd-tanggal"
                  type="date"
                  value={tanggalTandaTangan}
                  onChange={event => setTanggalTandaTangan(event.target.value)}
                />
                {tanggalTandaTangan && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => setTanggalTandaTangan('')}
                  >
                    Kosongkan
                  </Button>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-3 border-t pt-4">
            <div className="space-y-1.5">
              <Label htmlFor="ttd-jumlah">Penanda tangan</Label>
              <Select value={jumlah} onValueChange={value => setJumlah(value as '1' | '2')}>
                <SelectTrigger id="ttd-jumlah">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 orang</SelectItem>
                  <SelectItem value="2">2 orang</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ttd-jabatan-1">Jabatan 1 · {jumlah === '2' ? 'kiri' : 'kanan'}</Label>
                <Input
                  id="ttd-jabatan-1"
                  value={jabatan1}
                  onChange={event => setJabatan1(event.target.value)}
                  placeholder="Ketua Pelaksana"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ttd-nama-1">Nama 1 · {jumlah === '2' ? 'kiri' : 'kanan'}</Label>
                <Input
                  id="ttd-nama-1"
                  value={nama1}
                  onChange={event => setNama1(event.target.value)}
                  placeholder="Nama penanda tangan"
                />
              </div>
            </div>
            {jumlah === '2' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="ttd-jabatan-2">Jabatan 2 · kanan</Label>
                  <Input
                    id="ttd-jabatan-2"
                    value={jabatan2}
                    onChange={event => setJabatan2(event.target.value)}
                    placeholder="Sekretaris"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ttd-nama-2">Nama 2 · kanan</Label>
                  <Input
                    id="ttd-nama-2"
                    value={nama2}
                    onChange={event => setNama2(event.target.value)}
                    placeholder="Nama penanda tangan kedua"
                  />
                </div>
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              Jabatan 1 tampil di sisi kiri bila 2 orang (sisi kanan bila 1 orang). Tukar isian antar slot untuk menukar posisi.
            </p>
          </div>

          <div className="space-y-3 border-t pt-4">
            <div className="space-y-0.5">
              <Label>Gambar tanda tangan & stempel</Label>
              <p className="text-xs text-muted-foreground">
                Disimpan di server untuk acara ini sehingga pratinjau, cetak, dan unduh PDF di perangkat lain ikut memakainya.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <KotakGambar
                label={`Tanda tangan 1 · ${jumlah === '2' ? 'kiri' : 'kanan'}`}
                hint="Belum diunggah"
                dataUrl={ttd1}
                disabled={sibukGambar}
                memuat={memuatGambar === 'ttd1'}
                onPilih={file => void pilihBerkas('ttd1', file)}
                onHapus={() => setTtd1(null)}
              />
              {jumlah === '2' && (
                <KotakGambar
                  label="Tanda tangan 2 · kanan"
                  hint="Belum diunggah"
                  dataUrl={ttd2}
                  disabled={sibukGambar}
                  memuat={memuatGambar === 'ttd2'}
                  onPilih={file => void pilihBerkas('ttd2', file)}
                  onHapus={() => setTtd2(null)}
                />
              )}
              <KotakGambar
                label="Stempel"
                hint="Belum diunggah"
                dataUrl={stempel}
                disabled={sibukGambar}
                memuat={memuatGambar === 'stempel'}
                onPilih={file => void pilihBerkas('stempel', file)}
                onHapus={() => setStempel(null)}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              PNG berlatar transparan paling rapi (JPEG juga bisa); gambar diperkecil otomatis. Stempel berukuran 30 mm ditempel di atas tanda tangan penanda pertama, tepi bawah sejajar garis nama, dan menggantikan segel bawaan template.
            </p>
          </div>

          <div className="space-y-3 border-t pt-4">
            <div className="space-y-1.5">
              <Label htmlFor="redaksi-pembuka">Redaksi pembuka</Label>
              <Input
                id="redaksi-pembuka"
                value={pembuka}
                onChange={event => setPembuka(event.target.value)}
                placeholder={REDAKSI_BAWAAN.pembuka}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="redaksi-kegiatan">Kalimat kegiatan</Label>
              <Textarea
                id="redaksi-kegiatan"
                value={kegiatan}
                onChange={event => setKegiatan(event.target.value)}
                placeholder={REDAKSI_BAWAAN.kegiatan}
                maxLength={240}
                rows={3}
              />
              <p className="text-xs text-muted-foreground">
                Paragraf setelah jenis sertifikat. Nama acara, tanggal pelaksanaan, dan lokasi terisi otomatis;
                boleh memakai {'{{acara}}'}, {'{{tanggal_acara}}'}, dan {'{{lokasi}}'}. Tekan Enter untuk memisah baris; maksimal tiga baris.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="redaksi-penutup">Kalimat penutup</Label>
              <Textarea
                id="redaksi-penutup"
                value={penutup}
                onChange={event => setPenutup(event.target.value)}
                placeholder={REDAKSI_BAWAAN.penutup}
                maxLength={240}
                rows={3}
              />
              <p className="text-xs text-muted-foreground">
                Paragraf penutup berisi harapan dan manfaat, tampil di bawah kalimat kegiatan. Maksimal dua baris.
              </p>
            </div>
          </div>

          <div className="space-y-3 border-t pt-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <Label>Ukuran font</Label>
                <p className="text-xs text-muted-foreground">
                  Satuan poin (pt). Tata letak menyesuaikan otomatis agar teks tetap muat.
                </p>
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={kembalikanUkuran}>
                Kembalikan bawaan
              </Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {PERAN_FONT_SERTIFIKAT.map(peran => (
                <div key={peran.id} className="space-y-1.5">
                  <Label htmlFor={`font-${peran.id}`}>{peran.label}</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id={`font-${peran.id}`}
                      type="number"
                      inputMode="decimal"
                      step={0.5}
                      min={peran.min}
                      max={peran.max}
                      value={ukuranFont[peran.id]}
                      onChange={event => setUkuranFont(sebelum => ({
                        ...sebelum,
                        [peran.id]: event.target.value,
                      }))}
                      className="w-24"
                    />
                    <span className="text-xs text-muted-foreground">pt</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Bawaan {ukuranFontBawaan[peran.id]} pt · {peran.min}–{peran.max} pt
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={menyimpan}>Batal</Button>
          <Button onClick={() => void simpan()} disabled={!nama1.trim() || menyimpan}>
            <PenLine className="mr-1.5 h-4 w-4" /> {menyimpan ? 'Menyimpan...' : 'Simpan pengaturan'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
