/**
 * Dialog cetak tanda pengenal peserta & panitia, portrait 70×100 mm.
 * QR pada badge peserta berisi id peserta (`psrt_...`) yang dibaca tab Absensi;
 * kode pendaftaran (WKP-DNNN) ikut dicetak sebagai teks untuk pencocokan manual.
 * QR badge panitia berisi id anggota kepanitiaan (`wkp26-aNN`).
 * Peserta yang juga panitia hanya menerima kartu panitia (tanpa kartu ganda).
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import { Download, Printer, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { formatRentangTanggal } from '@/utils/kegiatanPanitia';
import {
  kodePanitiaBadge,
  kodePesertaAcara,
  petaKodePendaftaran,
  pisahkanPesertaPanitia,
  saranTautanPanitia,
} from '@/utils/kartuPesertaAnggota';
import { PALET_BADGE, type BadgeTone } from '@/utils/kartuPesertaPdf';
import {
  aturPilihanKelompok,
  saringKartu,
  saringTerpilih,
  semuaTerpilih,
  togglePilihan,
} from '@/utils/kartuPesertaPilihan';
import { penempatanDenganRuang } from '@/utils/ruangKegiatan';
import type { AnggotaRow, KegiatanRow, PendaftaranRow, PesertaRow, RuangRow } from '@/types/kegiatanPanitia';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event: KegiatanRow;
  peserta: PesertaRow[];
  pendaftaran: PendaftaranRow[];
  ruang?: RuangRow[];
  anggota?: AnggotaRow[];
}

// Hari workshop (sesi) 14–16 Des; 13 Des hanya kedatangan sehingga tidak dicetak di badge.
const RENTANG_BADGE: Record<string, string> = {
  'workshop-kepengasuhan-2026': '14 – 16 Desember 2026',
};

const TONE = PALET_BADGE;

const muatLogoDataUrl = async (): Promise<string> => {
  try {
    const respons = await fetch('/logo-ict.png');
    if (!respons.ok) return '';
    const blob = await respons.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  } catch {
    return '';
  }
};

interface BadgeKartuProps {
  tone: BadgeTone;
  label: string;
  nama: string;
  fields: { label: string; value: string }[];
  nomorRuang?: string;
  qr: string;
  kode: string;
  kodeLabel: string;
  event: KegiatanRow;
  rentang: string;
}

// Gaya mengikuti kartu pelajar/ujian: logo + wave di header, motif arabesque,
// watermark logo, baris data bergaris putus-putus, kotak kode, footer berwarna.
function BadgeKartu({ tone, label, nama, fields, nomorRuang, qr, kode, kodeLabel, event, rentang }: BadgeKartuProps) {
  const t = TONE[tone];

  return (
    <article className="kartu-cetak-item relative flex h-[100mm] w-[70mm] flex-col overflow-hidden rounded-xl border border-slate-300 bg-white text-slate-900 shadow-sm">
      <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full">
        <defs>
          <pattern id={`kartu-motif-${tone}`} width="36" height="36" patternUnits="userSpaceOnUse">
            <path d="M18 0L22 14L36 18L22 22L18 36L14 22L0 18L14 14Z" fill={t.header} fillOpacity="0.05" />
            <circle cx="18" cy="18" r="4" stroke={t.header} strokeOpacity="0.08" strokeWidth="0.8" fill="none" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#kartu-motif-${tone})`} />
      </svg>

      <header className="relative shrink-0 overflow-hidden px-3 py-3" style={{ backgroundColor: t.header }}>
        <svg aria-hidden viewBox="0 0 265 56" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          <path d="M150 0C190 18 225 6 265 20V0Z" fill="#fff" fillOpacity="0.1" />
          <path d="M175 0C210 22 240 8 265 16V0Z" fill="#fff" fillOpacity="0.14" />
          <path d="M0 56H265V44C198 54 120 44 0 52Z" fill="#000" fillOpacity="0.12" />
        </svg>
        <div className="relative flex items-center gap-2">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-white p-1 shadow-sm">
            <img src="/logo-ict.png" alt="" className="h-full w-full object-contain" />
          </span>
          <div className="min-w-0">
            <p className="text-[9.3px] font-semibold uppercase leading-tight tracking-[0.02em] text-white">
              Ponpes Islamic Centre At-Tauhid
            </p>
            <p className="mt-0.5 line-clamp-2 text-[10px] font-bold leading-tight text-white">{event.nama}</p>
          </div>
        </div>
      </header>
      <div className="h-[1.5px] w-full" style={{ backgroundColor: t.accent }} />

      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden px-3 pb-1 pt-2">
        <img
          src="/logo-ict.png"
          alt=""
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-1/2 h-[33mm] w-[33mm] -translate-x-1/2 -translate-y-1/2 opacity-[0.04]"
        />
        <span
          className="relative self-start rounded px-1.5 py-0.5 text-[6.5px] font-extrabold tracking-[0.2em]"
          style={{ backgroundColor: t.chipBg, color: t.chipText }}
        >
          {label}
        </span>
        <p className="relative mt-1 break-words text-[17px] font-bold leading-[1.15]">{nama}</p>
        {nomorRuang && (
          <div
            className="relative mt-1.5 self-start rounded-md border px-2 pb-0.5 pt-0.5 text-center"
            style={{ borderColor: t.light, backgroundColor: t.chipBg }}
          >
            <p className="text-[5.5px] font-bold uppercase tracking-[0.16em] text-slate-400">Ruang</p>
            <p className="text-[16px] font-extrabold leading-none" style={{ color: t.chipText }}>
              {nomorRuang}
            </p>
          </div>
        )}
        <div className="relative mt-1.5 space-y-1">
          {fields.map(field => (
            <div key={field.label} className="border-b border-dotted border-slate-300 pb-0.5">
              <p className="text-[5.8px] font-bold uppercase tracking-[0.14em] text-slate-400">{field.label}</p>
              <p className="truncate text-[9px] font-semibold leading-tight text-slate-700">{field.value || '—'}</p>
            </div>
          ))}
        </div>
        <div className="relative mt-1 flex min-h-0 flex-1 flex-col items-center justify-center gap-1 pt-0.5">
          <div className="flex min-h-0 w-full flex-1 items-center justify-center">
            <div
              className="flex aspect-square h-full max-h-[34mm] items-center justify-center rounded-lg border bg-white p-1 shadow-sm"
              style={{ borderColor: t.light }}
            >
              {qr ? (
                <img src={qr} alt={`QR ${nama}`} className="max-h-full" />
              ) : (
                <div className="flex aspect-square h-full items-center justify-center rounded border border-dashed text-[8px] text-slate-400">
                  QR
                </div>
              )}
            </div>
          </div>
          <div className="shrink-0 rounded-md border px-3 py-0.5 text-center" style={{ borderColor: t.light, backgroundColor: t.chipBg }}>
            <p className="text-[5px] font-bold uppercase tracking-[0.18em]" style={{ color: t.chipText }}>
              {kodeLabel}
            </p>
            <p className="font-mono text-[9.5px] font-extrabold leading-tight" style={{ color: t.chipText }}>
              {kode}
            </p>
          </div>
        </div>
      </div>

      <footer className="relative shrink-0 px-3 py-1.5 text-white" style={{ backgroundColor: t.deep }}>
        <p className="truncate text-[9.3px] leading-tight text-white/95">{event.lokasi || ' '}</p>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1 text-[6.6px] font-extrabold uppercase tracking-[0.06em]">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              className="h-2.5 w-2.5"
              style={{ color: t.accent }}
              aria-hidden
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
            Kartu {label.toLowerCase()} workshop
          </span>
          <span className="shrink-0 text-[7.2px] font-bold" style={{ color: t.accent }}>
            {rentang}
          </span>
        </div>
      </footer>
    </article>
  );
}

export function KartuPesertaDialog({
  open, onOpenChange, event, peserta, pendaftaran, ruang = [], anggota = [],
}: Props) {
  const { toast } = useToast();
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [siapCetak, setSiapCetak] = useState(false);
  const [unduhSiap, setUnduhSiap] = useState(false);
  const [progresUnduh, setProgresUnduh] = useState({ selesai: 0, total: 0 });
  const [terpilih, setTerpilih] = useState<Set<string>>(new Set());
  const [cari, setCari] = useState('');

  const pendaftaranByPeserta = useMemo(() => {
    const map = new Map<string, PendaftaranRow>();
    for (const row of pendaftaran) {
      if (row.peserta_id) map.set(row.peserta_id, row);
    }
    return map;
  }, [pendaftaran]);

  const kodeByPeserta = useMemo(() => petaKodePendaftaran(pendaftaran), [pendaftaran]);

  // Ruang mengikuti penempatan tersimpan (tab Ruang). Acara yang belum punya
  // data ruang tetap memakai aturan badge lama.
  const penempatan = useMemo(
    () => penempatanDenganRuang(event.id, peserta, ruang, pendaftaran),
    [event.id, peserta, ruang, pendaftaran],
  );

  const { pesertaUnik, ganda } = useMemo(
    () => pisahkanPesertaPanitia(peserta, anggota),
    [peserta, anggota],
  );

  const saranMirip = useMemo(
    () => saranTautanPanitia(peserta, anggota),
    [peserta, anggota],
  );

  const kodePeserta = (row: PesertaRow) => kodePesertaAcara(row.id, kodeByPeserta);

  // Pencarian menyaring tampilan kartu saja; centang "Pilih" tetap berlaku
  // untuk seluruh koleksi, jadi unduhan/cetakan tidak terpengaruh kueri.
  const pesertaTampil = useMemo(
    () => saringKartu(pesertaUnik, cari, row => {
      const penempatanRow = penempatan.get(row.id);
      const pendaftaranRow = pendaftaranByPeserta.get(row.id);
      return [
        row.nama,
        kodePesertaAcara(row.id, kodeByPeserta),
        pendaftaranRow?.asal_instansi || row.lembaga,
        pendaftaranRow?.jabatan || row.unit,
        penempatanRow?.jenis === 'ruang' ? penempatanRow.nomor : penempatanRow?.value,
      ];
    }),
    [pesertaUnik, cari, penempatan, pendaftaranByPeserta, kodeByPeserta],
  );

  const panitiaTampil = useMemo(
    () => saringKartu(anggota, cari, row => [
      row.nama,
      row.peran,
      row.lembaga,
      kodePanitiaBadge(row.id),
    ]),
    [anggota, cari],
  );

  const jumlahTampil = pesertaTampil.length + panitiaTampil.length;

  // Nomor ruang tampil sebagai chip besar; acara tanpa aturan ruang tetap
  // memakai Instansi + Jabatan seperti sebelumnya.
  const fieldPeserta = (row: PesertaRow) => {
    const penempatanRow = penempatan.get(row.id);
    const pendaftaranRow = pendaftaranByPeserta.get(row.id);
    return [
      ...(penempatanRow?.jenis === 'lokasi'
        ? [{ label: 'Lokasi', value: penempatanRow.value }]
        : []),
      { label: 'Instansi', value: pendaftaranRow?.asal_instansi || row.lembaga || '' },
      { label: 'Jabatan', value: pendaftaranRow?.jabatan || row.unit || '' },
    ];
  };

  const nomorRuangPeserta = (row: PesertaRow) => {
    const penempatanRow = penempatan.get(row.id);
    return penempatanRow?.jenis === 'ruang' ? penempatanRow.nomor : '';
  };

  const idSemua = useMemo(
    () => [...pesertaUnik.map(row => row.id), ...anggota.map(row => row.id)],
    [pesertaUnik, anggota],
  );
  const idKey = useMemo(() => idSemua.join('|'), [idSemua]);

  // Setiap dialog dibuka, semua kartu tercentang; pengguna tinggal melepas
  // yang tidak perlu dicetak.
  useEffect(() => {
    if (!open) return;
    setTerpilih(new Set(idSemua));
  }, [open, idSemua]);

  useEffect(() => {
    if (open) setCari('');
  }, [open]);

  const pesertaDipilih = useMemo(
    () => saringTerpilih(pesertaUnik, terpilih),
    [pesertaUnik, terpilih],
  );
  const panitiaDipilih = useMemo(
    () => saringTerpilih(anggota, terpilih),
    [anggota, terpilih],
  );
  const jumlahDipilih = pesertaDipilih.length + panitiaDipilih.length;

  useEffect(() => {
    if (!open || (pesertaUnik.length === 0 && anggota.length === 0)) return;
    let aktif = true;
    (async () => {
      const next: Record<string, string> = {};
      for (const row of [...pesertaUnik, ...anggota]) {
        try {
          next[row.id] = await QRCode.toDataURL(row.id, {
            // 320 px ≈ 240–310 dpi pada QR 26–34 mm — tajam saat dicetak dan
            // tetap cepat saat jsPDF menanam 150+ gambar QR ke berkas PDF.
            width: 320,
            margin: 4,
            errorCorrectionLevel: 'M',
          });
        } catch {
          // Badge tetap dicetak tanpa QR; id peserta masih terbaca sebagai teks.
        }
      }
      if (aktif) setQrMap(next);
    })();
    return () => {
      aktif = false;
    };
    // idKey mewakili isi badge; array baru dengan id sama tidak perlu generate ulang.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, idKey]);

  // Unduhan PDF: badge digambar langsung sebagai vektor jsPDF (teks, bentuk,
  // QR, logo) pada 70 × 100 mm, 4 kartu per A4. Tidak ada html2canvas dan
  // tidak ada tangkapan layar, sehingga 155 kartu selesai dengan cepat tanpa
  // membengkakkan memori renderer.
  useEffect(() => {
    if (!unduhSiap) return;
    let batal = false;

    (async () => {
      try {
        const { buatPdfKartuPeserta } = await import('@/utils/kartuPesertaBadgePdf');
        const logoDataUrl = await muatLogoDataUrl();
        const kartuUnduh = [
          ...pesertaDipilih.map(row => ({
            tone: 'peserta' as const,
            label: 'PESERTA',
            nama: row.nama,
            fields: fieldPeserta(row),
            nomorRuang: nomorRuangPeserta(row),
            qr: qrMap[row.id] || '',
            kode: kodePeserta(row),
            kodeLabel: 'No. Peserta',
          })),
          ...panitiaDipilih.map(row => ({
            tone: 'panitia' as const,
            label: 'PANITIA',
            nama: row.nama,
            fields: [
              { label: 'Peran', value: row.peran || 'Anggota panitia' },
              { label: 'Lembaga', value: row.lembaga || '' },
            ],
            qr: qrMap[row.id] || '',
            kode: kodePanitiaBadge(row.id),
            kodeLabel: 'ID Panitia',
          })),
        ];
        if (kartuUnduh.length === 0) {
          throw new Error('Tidak ada kartu untuk diunduh.');
        }

        setProgresUnduh({ selesai: 0, total: kartuUnduh.length });
        const hasil = await buatPdfKartuPeserta({
          kartu: kartuUnduh,
          acara: { nama: event.nama, lokasi: event.lokasi, rentang: rentangBadge },
          logoDataUrl,
          onProgres: (selesai, total) => setProgresUnduh({ selesai, total }),
          dibatalkan: () => batal,
        });
        if (batal) return;

        const namaAcara = event.id.replace(/[^a-zA-Z0-9]/g, '_');
        hasil.pdf.save(`Tanda_Pengenal_${namaAcara}_70x100_${Date.now()}.pdf`);
        toast({
          title: 'PDF tanda pengenal diunduh',
          description: `${hasil.jumlahKartu} kartu ukuran 70×100 mm dalam ${hasil.jumlahHalaman} halaman A4.`,
        });
      } catch (err) {
        if (!batal) {
          toast({
            title: 'Gagal membuat PDF tanda pengenal',
            description: err instanceof Error ? err.message : 'Coba lagi.',
            variant: 'destructive',
          });
        }
      } finally {
        if (!batal) {
          setUnduhSiap(false);
          setProgresUnduh({ selesai: 0, total: 0 });
        }
      }
    })();

    return () => {
      batal = true;
    };
    // Data kartu diambil sekali saat tombol diklik; perubahan props di tengah
    // ekspor tidak boleh membatalkan unduhan yang sedang berjalan.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unduhSiap]);

  const isiKosong = pesertaUnik.length === 0 && anggota.length === 0;
  const rentangBadge = RENTANG_BADGE[event.id]
    || formatRentangTanggal(event.tanggal_mulai, event.tanggal_selesai);

  const renderBadgePeserta = (row: PesertaRow) => {
    return (
      <BadgeKartu
        key={row.id}
        tone="peserta"
        label="PESERTA"
        nama={row.nama}
        fields={fieldPeserta(row)}
        nomorRuang={nomorRuangPeserta(row)}
        qr={qrMap[row.id] || ''}
        kode={kodePeserta(row)}
        kodeLabel="No. Peserta"
        event={event}
        rentang={rentangBadge}
      />
    );
  };

  const renderBadgePanitia = (row: AnggotaRow) => (
    <BadgeKartu
      key={row.id}
      tone="panitia"
      label="PANITIA"
      nama={row.nama}
      fields={[
        { label: 'Peran', value: row.peran || 'Anggota panitia' },
        { label: 'Lembaga', value: row.lembaga },
      ]}
      qr={qrMap[row.id] || ''}
      kode={kodePanitiaBadge(row.id)}
      kodeLabel="ID Panitia"
      event={event}
      rentang={rentangBadge}
    />
  );

  const renderKartuPilihan = (row: PesertaRow | AnggotaRow, jenis: 'peserta' | 'panitia') => (
    <div key={`${jenis}:${row.id}`} className="relative">
      <div className="absolute right-2 top-2 z-10 flex items-center gap-1.5 rounded-md bg-white/95 px-2 py-1 text-[11px] font-medium text-slate-700 shadow ring-1 ring-slate-200">
        <Checkbox
          checked={terpilih.has(row.id)}
          onCheckedChange={() => setTerpilih(prev => togglePilihan(prev, row.id))}
          aria-label={`Pilih kartu ${row.nama}`}
        />
        Pilih
      </div>
      {jenis === 'peserta'
        ? renderBadgePeserta(row as PesertaRow)
        : renderBadgePanitia(row as AnggotaRow)}
    </div>
  );

  const judulKelompok = (
    judul: string,
    rows: readonly { id: string }[],
    tampil: readonly { id: string }[],
    dipilih: number,
  ) => {
    const ids = rows.map(row => row.id);
    const sedangDisaring = tampil.length !== rows.length;
    return (
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          {judul} ({dipilih}/{rows.length} dipilih)
          {sedangDisaring && (
            <span className="ml-1 font-normal text-muted-foreground">· {tampil.length} tampil</span>
          )}
        </h3>
        <div className="flex gap-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setTerpilih(prev => aturPilihanKelompok(prev, ids, true))}
            disabled={semuaTerpilih(terpilih, ids)}
          >
            Pilih semua
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setTerpilih(prev => aturPilihanKelompok(prev, ids, false))}
            disabled={dipilih === 0}
          >
            Kosongkan
          </Button>
        </div>
      </div>
    );
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="w-[95vw] max-w-5xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Tanda pengenal</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Badge portrait 70×100 mm. Centang kartu yang ingin dicetak — terpilih{' '}
            <span className="font-medium text-foreground">{jumlahDipilih} dari {pesertaUnik.length + anggota.length} kartu</span>
            {' '}({pesertaDipilih.length} peserta tanpa panitia + {panitiaDipilih.length} panitia).
            {ganda.length > 0 && ` ${ganda.length} peserta juga tercatat panitia — hanya kartu panitia yang dicetak.`}
            {saranMirip.length > 0 && ` ${saranMirip.length} panitia namanya mirip peserta tetapi belum tertaut — kartunya masih bisa ganda; tautkan lewat tombol di tab Peserta.`}
            {' '}QR peserta dipakai petugas di pintu masuk pada tab Absensi; QR panitia berisi ID
            kepanitiaan. Cetak A4 — 4 badge per lembar, atau unduh PDF dengan ukuran yang sama.
          </p>
          {isiKosong ? (
            <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              Belum ada peserta atau panitia untuk dicetak.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative w-full max-w-sm">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={cari}
                    onChange={event => setCari(event.target.value)}
                    placeholder="Cari nama, kode, atau instansi"
                    className="pl-9"
                    aria-label="Cari kartu tanda pengenal"
                  />
                </div>
                {cari.trim() && (
                  <p className="text-sm text-muted-foreground" role="status">
                    Menampilkan {jumlahTampil} dari {pesertaUnik.length + anggota.length} kartu
                  </p>
                )}
              </div>
              {jumlahTampil === 0 ? (
                <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
                  Tidak ada kartu yang cocok dengan pencarian.
                </p>
              ) : (
                <div className="space-y-5">
                  {pesertaTampil.length > 0 && (
                    <section>
                      {judulKelompok('Peserta tanpa panitia', pesertaUnik, pesertaTampil, pesertaDipilih.length)}
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                        {pesertaTampil.map(row => renderKartuPilihan(row, 'peserta'))}
                      </div>
                    </section>
                  )}
                  {panitiaTampil.length > 0 && (
                    <section>
                      {judulKelompok('Panitia', anggota, panitiaTampil, panitiaDipilih.length)}
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                        {panitiaTampil.map(row => renderKartuPilihan(row, 'panitia'))}
                      </div>
                    </section>
                  )}
                </div>
              )}
              <div className="mt-2 flex justify-end gap-2">
                <Button variant="outline" onClick={() => onOpenChange(false)}>Tutup</Button>
                <Button
                  variant="outline"
                  disabled={jumlahDipilih === 0}
                  onClick={() => {
                    setSiapCetak(true);
                    setUnduhSiap(true);
                    onOpenChange(false);
                  }}
                >
                  <Download className="mr-1.5 h-4 w-4" /> Unduh PDF ({jumlahDipilih})
                </Button>
                <Button
                  disabled={jumlahDipilih === 0}
                  onClick={() => {
                    // Dialog ditutup agar konten dialog (portal ke body) tidak ikut tercetak.
                    setSiapCetak(true);
                    onOpenChange(false);
                  }}
                >
                  <Printer className="mr-1.5 h-4 w-4" /> Siapkan cetak ({jumlahDipilih})
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {siapCetak && createPortal(
        <div className="kartu-cetak-root fixed inset-0 z-[100] overflow-auto bg-slate-900/70 p-4">
          <div className="kartu-cetak-controls sticky top-0 z-10 mx-auto mb-4 flex max-w-[190mm] items-center justify-between gap-3 rounded-lg bg-white px-4 py-2 shadow-lg">
            <span className="text-sm text-slate-600">
              {unduhSiap
                ? `Menyiapkan PDF ${progresUnduh.selesai}/${progresUnduh.total}…`
                : `${jumlahDipilih} badge siap dicetak`}
            </span>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => window.print()} disabled={unduhSiap}>
                <Printer className="mr-1.5 h-4 w-4" /> Cetak
              </Button>
              <Button size="sm" variant="outline" onClick={() => setSiapCetak(false)} disabled={unduhSiap}>
                <X className="mr-1.5 h-4 w-4" /> Tutup
              </Button>
            </div>
          </div>
          <div className="kartu-cetak-grid mx-auto grid w-[190mm] max-w-full grid-cols-2 gap-[4mm]">
            {pesertaDipilih.map(renderBadgePeserta)}
            {panitiaDipilih.map(renderBadgePanitia)}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
