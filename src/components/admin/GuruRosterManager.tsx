import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Search } from 'lucide-react';
import { AdminDataService } from '@/services/adminDataService';
import { useToast } from '@/components/ui/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { tukarUrutanIds, type RosterGuru } from '@/utils/rosterStaf';

const GuruRosterManager = () => {
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [roster, setRoster] = useState<RosterGuru[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLoading(true);
    const unsubscribe = AdminDataService.subscribeToRoster((list) => {
      setRoster(list as RosterGuru[]);
      setLoading(false);
    });
    const timer = setTimeout(() => setLoading(false), 3000);
    return () => {
      unsubscribe();
      clearTimeout(timer);
    };
  }, []);

  const filteredRoster = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return roster;
    return roster.filter(
      (item) =>
        (item.nama || item.name || '').toLowerCase().includes(q) ||
        (item.jabatan || '').toLowerCase().includes(q)
    );
  }, [roster, searchQuery]);

  const handleMoveGuru = async (item: RosterGuru, direction: -1 | 1) => {
    if (saving) return;
    const index = roster.findIndex((g) => g.id === item.id);
    if (index === -1) return;

    const idsLama = roster.map((g) => g.id);
    const idsBaru = tukarUrutanIds(idsLama, index, direction);
    if (idsBaru.every((id, i) => id === idsLama[i])) return;

    const rosterSebelum = roster;
    const byId = new Map(roster.map((g) => [g.id, g]));
    const rosterSesudah = idsBaru
      .map((id, i) => {
        const g = byId.get(id);
        return g ? { ...g, order: i + 1 } : null;
      })
      .filter((g): g is RosterGuru => g !== null);

    setRoster(rosterSesudah);
    setSaving(true);
    try {
      await AdminDataService.simpanRosterUrutan(idsBaru);
    } catch (error) {
      console.error('Gagal mengubah urutan roster guru:', error);
      setRoster(rosterSebelum);
      toast({ title: 'Gagal mengubah urutan roster', description: 'Perubahan urutan dibatalkan.', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const getMoveState = (item: RosterGuru) => {
    const index = roster.findIndex((g) => g.id === item.id);
    return {
      canMoveUp: index > 0,
      canMoveDown: index !== -1 && index < roster.length - 1,
    };
  };

  return (
    <Card>
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <CardTitle>Roster Guru</CardTitle>
          <CardDescription>
            Urutan guru untuk jadwal piket dan jadwal pelajaran. Daftar diambil dari data staf yang disinkronkan dari API Hijrah; kelola data guru di kartu Daftar Staf.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <div className="mb-4 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
          <div className="relative max-w-sm flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
            <Input
              placeholder="Cari nama atau jabatan guru..."
              aria-label="Cari guru di roster"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-10 rounded-xl"
            />
          </div>
          {saving && <span className="text-xs text-muted-foreground">Menyimpan urutan...</span>}
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-20">Urutan</TableHead>
                <TableHead>Nama</TableHead>
                <TableHead>Jabatan</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={4}>
                      <Skeleton className="h-8 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : filteredRoster.length > 0 ? (
                filteredRoster.map((item) => {
                  const { canMoveUp, canMoveDown } = getMoveState(item);
                  const displayName = item.nama || item.name || '-';
                  return (
                    <TableRow key={item.id}>
                      <TableCell>
                        <span className="inline-flex items-center justify-center min-w-[2.25rem] px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-black">
                          #{item.order}
                        </span>
                      </TableCell>
                      <TableCell className="font-medium text-slate-800 dark:text-slate-200">{displayName}</TableCell>
                      <TableCell>{item.jabatan || 'Staf'}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => handleMoveGuru(item, -1)}
                            disabled={!canMoveUp || saving}
                            aria-label={`Naikkan urutan ${displayName}`}
                            title="Naikkan urutan"
                            className="h-8 w-8"
                          >
                            <ArrowUp className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => handleMoveGuru(item, 1)}
                            disabled={!canMoveDown || saving}
                            aria-label={`Turunkan urutan ${displayName}`}
                            title="Turunkan urutan"
                            className="h-8 w-8"
                          >
                            <ArrowDown className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground py-4 font-semibold text-xs">
                    {searchQuery ? 'Tidak ada guru yang cocok dengan pencarian.' : 'Belum ada data staf.'}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
};

export default GuruRosterManager;
