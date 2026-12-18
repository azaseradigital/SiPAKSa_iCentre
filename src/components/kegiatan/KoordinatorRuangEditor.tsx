import { useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { kontakAwalKoordinator } from '@/utils/ruangKegiatan';
import type { AnggotaRow, PesertaRow, RuangKoordinatorDraft } from '@/types/kegiatanPanitia';

interface Props {
  anggota: AnggotaRow[];
  peserta: PesertaRow[];
  value: RuangKoordinatorDraft[];
  onChange: (value: RuangKoordinatorDraft[]) => void;
}

/** Pilih beberapa anggota acara sebagai koordinator ruang + nomor WhatsApp-nya. */
export function KoordinatorRuangEditor({ anggota, peserta, value, onChange }: Props) {
  const [search, setSearch] = useState('');
  const anggotaById = useMemo(() => new Map(anggota.map(row => [row.id, row])), [anggota]);
  const kataKunci = search.trim().toLowerCase();

  const hasilCari = kataKunci
    ? anggota
      .filter(row => !value.some(selected => selected.anggota_id === row.id))
      .filter(row => [row.nama, row.peran, row.lembaga]
        .some(text => (text || '').toLowerCase().includes(kataKunci)))
      .slice(0, 8)
    : [];

  const tambah = (row: AnggotaRow) => {
    onChange([...value, { anggota_id: row.id, kontak: kontakAwalKoordinator(row, peserta) }]);
    setSearch('');
  };

  const hapus = (anggotaId: string) => {
    onChange(value.filter(row => row.anggota_id !== anggotaId));
  };

  const ubahKontak = (anggotaId: string, kontak: string) => {
    onChange(value.map(row => (row.anggota_id === anggotaId ? { ...row, kontak } : row)));
  };

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">Koordinator ruang</p>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Cari anggota untuk dijadikan koordinator"
          className="pl-9"
        />
      </div>

      {kataKunci && (
        <div className="max-h-44 overflow-y-auto rounded-lg border">
          {hasilCari.length === 0 ? (
            <p className="px-3 py-3 text-sm text-muted-foreground">Tidak ada anggota yang cocok.</p>
          ) : hasilCari.map(row => (
            <button
              key={row.id}
              type="button"
              onClick={() => tambah(row)}
              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-muted"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{row.nama}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {row.peran || 'Anggota'}{row.lembaga ? ` · ${row.lembaga}` : ''}
                </span>
              </span>
              <Plus className="h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
          ))}
        </div>
      )}

      {anggota.length === 0 ? (
        <p className="text-xs text-muted-foreground">Belum ada anggota acara.</p>
      ) : value.length === 0 ? (
        <p className="text-xs text-muted-foreground">Belum ada koordinator. Cari nama anggota di atas.</p>
      ) : (
        <ul className="space-y-2">
          {value.map(row => {
            const info = anggotaById.get(row.anggota_id);
            return (
              <li key={row.anggota_id} className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{info?.nama || 'Anggota'}</p>
                  <p className="truncate text-xs text-muted-foreground">{info?.peran || '—'}</p>
                </div>
                <Input
                  aria-label={`Nomor WhatsApp ${info?.nama || 'koordinator'}`}
                  value={row.kontak}
                  onChange={event => ubahKontak(row.anggota_id, event.target.value)}
                  placeholder="08xx (opsional)"
                  inputMode="tel"
                  className="h-8 w-[150px] text-xs"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  title="Hapus koordinator"
                  onClick={() => hapus(row.anggota_id)}
                >
                  <X className="h-4 w-4 text-rose-600" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
