/**
 * Jadwal acara untuk peserta yang sudah terdaftar — halaman publik, tanpa login.
 * Akses diverifikasi dengan kode pendaftaran + nomor WhatsApp yang dipakai saat
 * mendaftar. Rundown diambil dari data panitia tanpa kolom catatan internal.
 */
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarDays,
  DoorOpen,
  KeyRound,
  Loader2,
  MapPin,
  MessageCircle,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { kegiatanPanitiaApi } from '@/services/d1/kegiatanPanitiaApi';
import {
  formatRentangTanggal,
  formatTanggalId,
  kelompokkanRundown,
  normalisasiKontak,
} from '@/utils/kegiatanPanitia';
import { labelRuangPeserta, tautanWhatsApp } from '@/utils/ruangKegiatan';
import type { JadwalPesertaInfo, KegiatanPublikInfo } from '@/types/kegiatanPanitia';

export default function JadwalPesertaPage() {
  const { id = '' } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();

  const [publik, setPublik] = useState<KegiatanPublikInfo | null>(null);
  const [loadingEvent, setLoadingEvent] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [kode, setKode] = useState(() => (searchParams.get('kode') || '').trim().toUpperCase());
  const [kontak, setKontak] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [formError, setFormError] = useState('');
  const [info, setInfo] = useState<JadwalPesertaInfo | null>(null);

  useEffect(() => {
    if (!id) {
      setLoadError('Tautan jadwal tidak lengkap.');
      setLoadingEvent(false);
      return;
    }
    let aktif = true;
    setLoadingEvent(true);
    kegiatanPanitiaApi
      .publicInfo(id)
      .then(data => {
        if (aktif) setPublik(data);
      })
      .catch(err => {
        if (aktif) setLoadError(err instanceof Error ? err.message : 'Acara tidak ditemukan.');
      })
      .finally(() => {
        if (aktif) setLoadingEvent(false);
      });
    return () => {
      aktif = false;
    };
  }, [id]);

  useEffect(() => {
    if (publik) document.title = `Jadwal ${publik.event.nama}`;
  }, [publik]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError('');

    const kodeBersih = kode.trim().toUpperCase();
    if (!kodeBersih) {
      setFormError('Isi kode pendaftaran Anda.');
      return;
    }
    const kontakBersih = normalisasiKontak(kontak);
    if (!kontakBersih) {
      setFormError('Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.');
      return;
    }

    setVerifying(true);
    try {
      const data = await kegiatanPanitiaApi.jadwalPeserta(id, kodeBersih, kontakBersih);
      setInfo(data);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal memuat jadwal. Coba lagi.');
    } finally {
      setVerifying(false);
    }
  };

  const hari = info ? kelompokkanRundown(info.rundown) : [];
  const labelRuang = info ? labelRuangPeserta(info.ruang) : null;
  const koordinator = info?.ruang?.koordinator || [];

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-gradient-to-br from-teal-800 via-teal-900 to-slate-950 px-4 pb-20 pt-10 text-white">
        <div className="mx-auto max-w-xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-teal-200/80">
            Jadwal Peserta
          </p>
          <h1 className="mt-2 text-2xl font-semibold leading-snug">
            {publik?.event.nama || 'Jadwal acara'}
          </h1>
          {publik && (
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-teal-100/90">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4" />
                {formatRentangTanggal(publik.event.tanggal_mulai, publik.event.tanggal_selesai)}
              </span>
              {publik.event.lokasi && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4" />
                  {publik.event.lokasi}
                </span>
              )}
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto -mt-12 max-w-xl px-4 pb-16">
        {loadingEvent ? (
          <Card className="shadow-lg">
            <CardContent className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Memuat jadwal...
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
        ) : !publik ? null : info ? (
          <Card className="shadow-lg">
            <CardContent className="space-y-6 py-6">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                  <UserRound className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-semibold">{info.peserta.nama}</p>
                  <p className="font-mono text-xs text-muted-foreground">{info.peserta.kode}</p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="ml-auto"
                  onClick={() => {
                    setInfo(null);
                    setFormError('');
                  }}
                >
                  Ganti peserta
                </Button>
              </div>

              {labelRuang && (
                <div className="flex items-center gap-2.5 rounded-lg bg-teal-50 px-3 py-2.5 text-sm text-teal-900 dark:bg-teal-950/40 dark:text-teal-100">
                  <DoorOpen className="h-4 w-4 shrink-0" />
                  {labelRuang.label === 'Ruang' ? (
                    <span>
                      Ruang Anda:{' '}
                      <span className="font-semibold tracking-wide">{labelRuang.value}</span>
                    </span>
                  ) : (
                    <span>
                      Lokasi: <span className="font-semibold">{labelRuang.value}</span>
                    </span>
                  )}
                </div>
              )}

              {labelRuang && koordinator.length > 0 && (
                <div className="rounded-lg border px-3 py-2.5 text-sm">
                  <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <UserRound className="h-3.5 w-3.5" />
                    Koordinator ruang
                  </p>
                  <ul className="mt-1.5 space-y-1">
                    {koordinator.map((row, index) => {
                      const wa = tautanWhatsApp(row.kontak);
                      return (
                        <li
                          key={`${row.nama}-${index}`}
                          className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5"
                        >
                          <span className="font-medium">{row.nama}</span>
                          {wa && (
                            <a
                              href={`https://wa.me/${wa}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-teal-700 hover:underline dark:text-teal-300"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              {row.kontak || wa}
                            </a>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {hari.length === 0 ? (
                <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
                  Panitia belum mengumumkan susunan acara. Periksa kembali nanti.
                </p>
              ) : (
                hari.map(({ tanggal, items }) => (
                  <section key={tanggal} className="space-y-2">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {formatTanggalId(tanggal)}
                    </h2>
                    <div className="space-y-2">
                      {items.map((row, index) => (
                        <div
                          key={`${tanggal}-${index}`}
                          className="flex gap-3 rounded-lg border px-3 py-2.5"
                        >
                          <span className="w-20 shrink-0 pt-0.5 text-xs font-medium text-teal-700 dark:text-teal-300">
                            {row.waktu_mulai && row.waktu_selesai
                              ? `${row.waktu_mulai}–${row.waktu_selesai}`
                              : row.waktu_mulai || '—'}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-medium leading-snug">{row.agenda}</p>
                            {row.pic && (
                              <p className="mt-0.5 text-xs text-muted-foreground">{row.pic}</p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                ))
              )}

              <p className="text-xs text-muted-foreground">
                Susunan acara dapat berubah — ikuti pengumuman panitia di lokasi acara.
              </p>
              <div className="border-t pt-4 text-center">
                <Link
                  to={`/daftar/${id}`}
                  className="text-sm text-teal-700 hover:underline dark:text-teal-300"
                >
                  Buka formulir pendaftaran
                </Link>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="shadow-lg">
            <CardContent className="pt-6">
              <div className="mb-5 flex items-start gap-3 rounded-lg bg-teal-50 px-3 py-2.5 text-sm text-teal-900 dark:bg-teal-950/40 dark:text-teal-100">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  Halaman ini khusus peserta terdaftar. Masukkan kode pendaftaran dan
                  nomor WhatsApp yang Anda pakai saat mendaftar untuk melihat jadwal
                  acara dan ruang Anda bila panitia sudah menetapkannya.
                </p>
              </div>

              <form className="space-y-4" onSubmit={event => void submit(event)}>
                <div className="space-y-1.5">
                  <Label htmlFor="jadwal-kode">Kode pendaftaran</Label>
                  <Input
                    id="jadwal-kode"
                    value={kode}
                    onChange={event => setKode(event.target.value.toUpperCase())}
                    placeholder="Contoh: WKP-D001"
                    autoComplete="off"
                    className="h-11 font-mono"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="jadwal-kontak">Nomor WhatsApp</Label>
                  <Input
                    id="jadwal-kontak"
                    value={kontak}
                    onChange={event => setKontak(event.target.value)}
                    placeholder="0812 3456 7890"
                    inputMode="tel"
                    autoComplete="tel"
                    className="h-11"
                    required
                  />
                </div>

                {formError && (
                  <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <Button type="submit" className="h-11 w-full" disabled={verifying}>
                  {verifying ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Memeriksa...
                    </>
                  ) : (
                    <>
                      <KeyRound className="mr-2 h-4 w-4" /> Lihat jadwal
                    </>
                  )}
                </Button>

                <p className="text-center text-xs text-muted-foreground">
                  Lupa kode atau nomor WhatsApp? Hubungi panitia acara.
                </p>
              </form>

              <div className="mt-6 border-t pt-4 text-center">
                <Link
                  to={`/daftar/${id}`}
                  className="text-sm text-teal-700 hover:underline dark:text-teal-300"
                >
                  Belum mendaftar? Buka formulir pendaftaran
                </Link>
              </div>
            </CardContent>
          </Card>
        )}
      </main>

      <footer className="pb-8 text-center text-xs text-muted-foreground">
        SiPAKSA iCentre · Pondok Pesantren At-Tauhid Bangka
      </footer>
    </div>
  );
}
