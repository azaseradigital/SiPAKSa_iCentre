import { useMemo, useState } from 'react';
import { ArrowDownAZ, ArrowUpAZ, Search, Users } from 'lucide-react';
import { SectionCard, StatusBadge } from '@/components/layout';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { pisahkanPesertaPanitia } from '@/utils/kartuPesertaAnggota';
import {
  KONFIRMASI_LABEL,
  gabungAnggotaKegiatan,
  rekapAnggota,
  saringAnggota,
  urutkanPesertaPerNama,
} from '@/utils/kegiatanPanitia';
import type { ArahUrutNama, FilterAnggota } from '@/utils/kegiatanPanitia';
import type { AnggotaRow, PesertaRow } from '@/types/kegiatanPanitia';

interface Props {
  peserta: PesertaRow[];
  anggota: AnggotaRow[];
}

export function AnggotaTab({ peserta, anggota }: Props) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterAnggota>('semua');
  const [arahNama, setArahNama] = useState<ArahUrutNama>('asc');

  const { pesertaUnik, ganda } = useMemo(
    () => pisahkanPesertaPanitia(peserta, anggota),
    [peserta, anggota],
  );
  const rows = useMemo(
    () => gabungAnggotaKegiatan(anggota, pesertaUnik),
    [anggota, pesertaUnik],
  );
  const rekap = rekapAnggota(rows);
  const filtered = useMemo(() => saringAnggota(rows, filter, search), [rows, filter, search]);
  const terurut = useMemo(() => urutkanPesertaPerNama(filtered, arahNama), [filtered, arahNama]);
  const pesertaById = useMemo(() => new Map(peserta.map(row => [row.id, row.nama])), [peserta]);

  return (
    <SectionCard
      title="Daftar anggota"
      icon={Users}
      description={`${rekap.total} anggota · ${rekap.panitia} panitia · ${rekap.peserta} peserta`}
      actions={(
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Cari nama, peran, atau kontak"
            className="pl-9"
          />
        </div>
      )}
    >
      <div className="mb-4 space-y-2">
        <ToggleGroup
          type="single"
          value={filter}
          onValueChange={value => { if (value) setFilter(value as FilterAnggota); }}
          variant="outline"
          size="sm"
          className="justify-start"
        >
          <ToggleGroupItem value="semua" aria-label="Tampilkan semua anggota">
            Semua ({rekap.total})
          </ToggleGroupItem>
          <ToggleGroupItem value="panitia" aria-label="Tampilkan panitia">
            Panitia ({rekap.panitia})
          </ToggleGroupItem>
          <ToggleGroupItem value="peserta" aria-label="Tampilkan peserta">
            Peserta ({rekap.peserta})
          </ToggleGroupItem>
        </ToggleGroup>
        {ganda.length > 0 && (
          <p className="text-xs text-muted-foreground">
            {ganda.length} peserta juga tercatat sebagai panitia — tanda pengenal mereka diterbitkan
            sebagai kartu panitia dan tidak lagi muncul di kelompok peserta. Peserta tanpa panitia: {pesertaUnik.length}.
          </p>
        )}
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Belum ada anggota.</p>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground">Tidak ada anggota yang cocok dengan pencarian.</p>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[200px]">
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 font-medium"
                    onClick={() => setArahNama(prev => (prev === 'asc' ? 'desc' : 'asc'))}
                    title={arahNama === 'asc' ? 'Nama urut A–Z. Klik untuk Z–A.' : 'Nama urut Z–A. Klik untuk A–Z.'}
                  >
                    Nama
                    {arahNama === 'asc'
                      ? <ArrowDownAZ className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                      : <ArrowUpAZ className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />}
                  </button>
                </TableHead>
                <TableHead className="w-[100px]">Jenis</TableHead>
                <TableHead>Peran / Keterangan</TableHead>
                <TableHead>Lembaga / Unit</TableHead>
                <TableHead>Kontak</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {terurut.map(row => {
                const tautan = row.jenis === 'panitia' && row.peserta_id
                  ? pesertaById.get(row.peserta_id)
                  : undefined;
                return (
                  <TableRow key={row.key}>
                    <TableCell className="font-medium text-slate-900 dark:text-slate-100">
                      <div>{row.nama}</div>
                      {tautan && (
                        <div className="mt-0.5 text-xs font-normal text-muted-foreground">
                          Juga peserta: {tautan}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge tone={row.jenis === 'panitia' ? 'info' : 'neutral'}>
                        {row.jenis === 'panitia' ? 'Panitia' : 'Peserta'}
                      </StatusBadge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {row.jenis === 'panitia'
                        ? (row.peran || '—')
                        : (row.status_konfirmasi ? KONFIRMASI_LABEL[row.status_konfirmasi] : '—')}
                    </TableCell>
                    <TableCell className="text-sm">
                      <div>{row.lembaga || '—'}</div>
                      {row.unit && <div className="text-xs text-muted-foreground">{row.unit}</div>}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{row.kontak || '—'}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </SectionCard>
  );
}
