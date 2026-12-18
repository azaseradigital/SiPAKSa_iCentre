/**
 * Formulir pendaftaran peserta acara — halaman publik, tanpa login.
 * Data pendaftar masuk ke tabel `kegiatan_panitia_pendaftaran` dan terpisah
 * dari data santri, staf, maupun lembaga pondok.
 */
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ClipboardCopy,
  Loader2,
  MapPin,
  Send,
  ShieldCheck,
  UserRound,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { kegiatanPanitiaApi } from '@/services/d1/kegiatanPanitiaApi';
import { formatRentangTanggal, JENIS_KELAMIN_LABEL, normalisasiKontak } from '@/utils/kegiatanPanitia';
import type { JenisKelamin, KegiatanPublikInfo } from '@/types/kegiatanPanitia';

interface FormState {
  nama: string;
  jenis_kelamin: JenisKelamin | '';
  asal_instansi: string;
  jabatan: string;
  kontak: string;
  email: string;
  perlu_penginapan: boolean;
  catatan: string;
  // Honeypot: hanya terisi bot.
  website: string;
}

const EMPTY_FORM: FormState = {
  nama: '',
  jenis_kelamin: '',
  asal_instansi: '',
  jabatan: '',
  kontak: '',
  email: '',
  perlu_penginapan: false,
  catatan: '',
  website: '',
};

const SEKOLAH_ASAL = ['TKTA', 'SDITA', 'SMPITA', 'SMAITA', 'MTA', 'Lainnya'] as const;

const validasi = (form: FormState, instansiLain: string): string => {
  if (form.nama.trim().length < 3) return 'Nama lengkap wajib diisi minimal 3 huruf.';
  if (!form.jenis_kelamin) return 'Pilih jenis kelamin: Ikhwan atau Akhwat.';
  if (!form.asal_instansi) return 'Pilih asal sekolah/ponpes.';
  if (form.asal_instansi === 'Lainnya' && instansiLain.trim().length < 2) {
    return 'Tulis nama sekolah/ponpes Anda.';
  }
  if (!normalisasiKontak(form.kontak)) {
    return 'Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.';
  }
  const email = form.email.trim();
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return 'Format email tidak valid.';
  return '';
};

export default function PendaftaranKegiatanPage() {
  const { id = '' } = useParams<{ id: string }>();

  const [info, setInfo] = useState<KegiatanPublikInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [instansiLain, setInstansiLain] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [hasil, setHasil] = useState<{ kode: string; nama: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    if (!id) {
      setLoadError('Tautan pendaftaran tidak lengkap.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError('');
    try {
      setInfo(await kegiatanPanitiaApi.publicInfo(id));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Gagal memuat acara.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (info) document.title = `Pendaftaran ${info.event.nama}`;
  }, [info]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError('');
    const pesan = validasi(form, instansiLain);
    if (pesan) {
      setFormError(pesan);
      return;
    }
    const asalInstansi = form.asal_instansi === 'Lainnya' ? instansiLain.trim() : form.asal_instansi;

    setSubmitting(true);
    try {
      const hasilDaftar = await kegiatanPanitiaApi.daftarPublik(id, {
        nama: form.nama.trim(),
        jenis_kelamin: form.jenis_kelamin,
        asal_instansi: asalInstansi,
        jabatan: form.jabatan.trim(),
        kontak: form.kontak,
        email: form.email.trim(),
        perlu_penginapan: form.perlu_penginapan,
        catatan: form.catatan.trim(),
        website: form.website,
      });
      setHasil({ kode: hasilDaftar.kode, nama: hasilDaftar.nama });
      setInfo(prev => (prev ? { ...prev, jumlah_pendaftar: prev.jumlah_pendaftar + 1 } : prev));
      setForm(EMPTY_FORM);
      setInstansiLain('');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Pendaftaran gagal dikirim. Coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const salinKode = async () => {
    if (!hasil) return;
    try {
      await navigator.clipboard.writeText(hasil.kode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setFormError(`Salin manual kode Anda: ${hasil.kode}`);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-gradient-to-br from-teal-800 via-teal-900 to-slate-950 px-4 pb-20 pt-10 text-white">
        <div className="mx-auto max-w-xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-teal-200/80">
            Pendaftaran Peserta
          </p>
          <h1 className="mt-2 text-2xl font-semibold leading-snug">
            {info?.event.nama || 'Memuat acara...'}
          </h1>
          {info && (
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-teal-100/90">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4" />
                {formatRentangTanggal(info.event.tanggal_mulai, info.event.tanggal_selesai)}
              </span>
              {info.event.lokasi && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4" />
                  {info.event.lokasi}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4" />
                {info.jumlah_pendaftar} peserta mendaftar
              </span>
            </div>
          )}
          {info && (
            <Link
              to={`/jadwal/${id}`}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-sm text-teal-50 transition-colors hover:bg-white/15"
            >
              <CalendarCheck className="h-4 w-4" />
              Sudah mendaftar? Lihat jadwal & ruang
            </Link>
          )}
        </div>
      </header>

      <main className="mx-auto -mt-12 max-w-xl px-4 pb-16">
        {loading ? (
          <Card className="shadow-lg">
            <CardContent className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Memuat formulir...
            </CardContent>
          </Card>
        ) : loadError ? (
          <Card className="shadow-lg">
            <CardContent className="space-y-3 py-10 text-center">
              <AlertTriangle className="mx-auto h-8 w-8 text-amber-500" />
              <p className="font-medium">Tautan tidak dapat dibuka</p>
              <p className="text-sm text-muted-foreground">{loadError}</p>
            </CardContent>
          </Card>
        ) : !info ? null : hasil ? (
          <Card className="shadow-lg">
            <CardContent className="space-y-5 py-8 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-teal-600" />
              <div className="space-y-1">
                <h2 className="text-lg font-semibold">Pendaftaran diterima</h2>
                <p className="text-sm text-muted-foreground">
                  Terima kasih, {hasil.nama}. Simpan kode pendaftaran berikut — panitia
                  akan memakai kode ini saat verifikasi kehadiran.
                </p>
              </div>
              <div className="mx-auto flex max-w-xs items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 dark:border-teal-800 dark:bg-teal-950/40">
                <span className="font-mono text-xl font-bold tracking-wide text-teal-900 dark:text-teal-100">
                  {hasil.kode}
                </span>
                <Button type="button" variant="outline" size="sm" onClick={() => void salinKode()}>
                  <ClipboardCopy className="mr-1.5 h-4 w-4" />
                  {copied ? 'Tersalin' : 'Salin'}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Panitia akan menghubungi nomor WhatsApp Anda jika ada informasi lanjutan.
                Ruang Anda tampil di halaman jadwal setelah ditetapkan panitia.
              </p>
              <div className="space-y-2">
                <Button asChild className="w-full">
                  <Link to={`/jadwal/${id}?kode=${encodeURIComponent(hasil.kode)}`}>
                    <CalendarCheck className="mr-2 h-4 w-4" />
                    Lihat jadwal & ruang acara
                  </Link>
                </Button>
                <Button variant="outline" className="w-full" onClick={() => setHasil(null)}>
                  Daftarkan peserta lain
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : !info.terbuka ? (
          <Card className="shadow-lg">
            <CardContent className="space-y-3 py-10 text-center">
              <AlertTriangle className="mx-auto h-8 w-8 text-amber-500" />
              <p className="font-medium">Pendaftaran tidak dibuka</p>
              <p className="text-sm text-muted-foreground">{info.alasan}</p>
              <p className="text-xs text-muted-foreground">
                Hubungi panitia acara jika Anda tetap perlu didaftarkan.
              </p>
            </CardContent>
          </Card>
        ) : (
          <Card className="shadow-lg">
            <CardContent className="pt-6">
              <form className="space-y-5" onSubmit={(event) => void handleSubmit(event)}>
                <div className="space-y-1.5">
                  <Label htmlFor="daftar-nama">Nama lengkap</Label>
                  <Input
                    id="daftar-nama"
                    value={form.nama}
                    onChange={event => set('nama', event.target.value)}
                    placeholder="Nama sesuai identitas"
                    autoComplete="name"
                    className="h-11"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Jenis kelamin</Label>
                  <RadioGroup
                    value={form.jenis_kelamin}
                    onValueChange={value => set('jenis_kelamin', value as JenisKelamin)}
                    className="grid grid-cols-2 gap-2"
                  >
                    {(['ikhwan', 'akhwat'] as const).map(value => (
                      <Label
                        key={value}
                        htmlFor={`daftar-jk-${value}`}
                        className={`flex h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors ${
                          form.jenis_kelamin === value
                            ? 'border-teal-600 bg-teal-50 text-teal-900 dark:border-teal-500 dark:bg-teal-950/40 dark:text-teal-100'
                            : 'border-border hover:bg-muted/60'
                        }`}
                      >
                        <RadioGroupItem value={value} id={`daftar-jk-${value}`} />
                        {JENIS_KELAMIN_LABEL[value]}
                      </Label>
                    ))}
                  </RadioGroup>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="daftar-sekolah">Sekolah/Ponpes</Label>
                  <Select
                    value={form.asal_instansi}
                    onValueChange={value => set('asal_instansi', value)}
                  >
                    <SelectTrigger id="daftar-sekolah" className="h-11 w-full">
                      <SelectValue placeholder="Pilih sekolah/ponpes" />
                    </SelectTrigger>
                    <SelectContent>
                      {SEKOLAH_ASAL.map(value => (
                        <SelectItem key={value} value={value}>{value}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {form.asal_instansi === 'Lainnya' ? (
                    <Input
                      id="daftar-sekolah-lain"
                      value={instansiLain}
                      onChange={event => setInstansiLain(event.target.value)}
                      placeholder="Tulis nama sekolah/ponpes"
                      className="h-11"
                    />
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Dari luar At-Tauhid? Pilih Lainnya lalu tulis namanya.
                    </p>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="daftar-jabatan">Jabatan (opsional)</Label>
                    <Input
                      id="daftar-jabatan"
                      value={form.jabatan}
                      onChange={event => set('jabatan', event.target.value)}
                      placeholder="Guru, Ustadz, Pengasuh, ..."
                      className="h-11"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="daftar-kontak">Nomor WhatsApp</Label>
                    <Input
                      id="daftar-kontak"
                      type="tel"
                      inputMode="tel"
                      value={form.kontak}
                      onChange={event => set('kontak', event.target.value)}
                      placeholder="0812 3456 7890"
                      autoComplete="tel"
                      className="h-11"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="daftar-email">Email (opsional)</Label>
                  <Input
                    id="daftar-email"
                    type="email"
                    value={form.email}
                    onChange={event => set('email', event.target.value)}
                    placeholder="nama@email.com"
                    autoComplete="email"
                    className="h-11"
                  />
                </div>

                <Label
                  htmlFor="daftar-penginapan"
                  className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 hover:bg-muted/60"
                >
                  <Checkbox
                    id="daftar-penginapan"
                    checked={form.perlu_penginapan}
                    onCheckedChange={value => set('perlu_penginapan', value === true)}
                    className="mt-0.5"
                  />
                  <span className="space-y-0.5">
                    <span className="block text-sm font-medium">Perlu penginapan</span>
                    <span className="block text-xs text-muted-foreground">
                      Centang jika datang dari luar kota dan butuh kamar asrama selama acara.
                    </span>
                  </span>
                </Label>

                <div className="space-y-1.5">
                  <Label htmlFor="daftar-catatan">Catatan (opsional)</Label>
                  <Textarea
                    id="daftar-catatan"
                    value={form.catatan}
                    onChange={event => set('catatan', event.target.value)}
                    rows={2}
                    placeholder="Kebutuhan khusus, jumlah rombongan, atau pertanyaan."
                  />
                </div>

                {/* Honeypot — disembunyikan dari pengguna, diisi bot. */}
                <div className="sr-only" aria-hidden="true">
                  <label htmlFor="daftar-website">Website</label>
                  <input
                    id="daftar-website"
                    name="website"
                    tabIndex={-1}
                    autoComplete="off"
                    value={form.website}
                    onChange={event => set('website', event.target.value)}
                  />
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
                  >
                    {formError}
                  </div>
                )}

                <Button type="submit" disabled={submitting} className="h-11 w-full bg-teal-700 hover:bg-teal-800">
                  {submitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Mengirim...
                    </>
                  ) : (
                    <>
                      <Send className="mr-2 h-4 w-4" /> Kirim Pendaftaran
                    </>
                  )}
                </Button>

                <p className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  Data yang Anda isi hanya dipakai panitia acara ini. Pendaftar tidak
                  tercatat sebagai santri atau staf pondok.
                </p>
              </form>
            </CardContent>
          </Card>
        )}

        <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
          <UserRound className="h-3.5 w-3.5" />
          SiPAKSA iCentre · Pondok Pesantren At-Tauhid Bangka
        </p>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          <Link to="/" className="underline-offset-2 hover:underline">Beranda</Link>
        </p>
      </main>
    </div>
  );
}
