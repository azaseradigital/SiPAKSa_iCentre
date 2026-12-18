import React, { useState, useEffect, useMemo } from 'react';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import { useToast } from '@/components/ui/use-toast';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  Eye,
  Mail,
  Pencil,
  RefreshCw,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { useLembaga } from '@/contexts/LembagaContext';
import SyncHijrahModal from '@/components/SyncHijrahModal';
import StaffEmailMappingModal from '@/components/admin/StaffEmailMappingModal';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { sessionFetch } from '@/services/sipaksaApi';
import { EmptyState, PageHeader, PageShell, StatusBadge } from '@/components/layout';
import { hitungHalaman, inisialStaf, lembagaSingkat } from '@/utils/staffList';

interface UserRecord {
  uid: string;
  email: string;
  displayName: string;
  role: string;
}

interface StaffDisplayData {
  id?: string;
  email: string;
  name: string;
  position: string;
  institution: string;
  niy?: string;
  status?: string;
  gender?: string;
  phoneNumber?: string;
}

type SortKey = 'name' | 'institution' | 'position';

const PAGE_SIZE = 25;

const StaffListPage = () => {
  const { authorizedStaffList, loadingAuthorizedStaff, refetchAuthorizedStaff } = useAuthorizedStaff();
  const { activeLembaga } = useLembaga();
  const [registeredUsers, setRegisteredUsers] = useState<UserRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLembaga, setSelectedLembaga] = useState<string>('ALL');
  const [isSyncHijrahOpen, setIsSyncHijrahOpen] = useState(false);
  const [isEmailMappingOpen, setIsEmailMappingOpen] = useState(false);
  const [editingStaffEmail, setEditingStaffEmail] = useState<StaffDisplayData | null>(null);
  const [newEmailInput, setNewEmailInput] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [viewingStaff, setViewingStaff] = useState<StaffDisplayData | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const { toast } = useToast();

  // Sinkronkan default dengan activeLembaga jika ada
  useEffect(() => {
    if (activeLembaga && activeLembaga !== 'ALL') {
      setSelectedLembaga(activeLembaga);
    } else {
      setSelectedLembaga('ALL');
    }
  }, [activeLembaga]);

  useEffect(() => {
    let isMounted = true;
    const fetchRegisteredUsers = async () => {
      try {
        const D1_BASE_URL = (import.meta as any).env?.VITE_SIPAKSA_API_URL || 'https://sipaksa.azaseradigital.workers.dev';
        const res = await fetch(`${D1_BASE_URL}/api/admin-users`);
        if (res.ok) {
          const json = await res.json();
          if (json && Array.isArray(json.data) && isMounted) {
            const usersData: UserRecord[] = json.data.map((u: any) => ({
              uid: u.id,
              email: u.email || '',
              displayName: u.name || u.displayName || '',
              role: u.role || '',
            }));
            setRegisteredUsers(usersData);
            return;
          }
        }
      } catch (error) {
        console.warn("[StaffListPage] Could not fetch admin users from D1, relying on staff data:", error);
      }
    };

    fetchRegisteredUsers();
    return () => { isMounted = false; };
  }, []);

  const combinedStaffData = useMemo(() => {
    const usersMap = new Map<string, UserRecord>();
    registeredUsers.forEach(user => {
      if (user && user.email) {
        usersMap.set(user.email.toLowerCase(), user);
      }
    });

    return authorizedStaffList.map(staff => {
      const staffEmail = staff.email || '';
      const user = staffEmail ? usersMap.get(staffEmail.toLowerCase()) : undefined;
      return {
        id: staff.id,
        email: staffEmail,
        name: staff.name || user?.displayName || '-',
        position: staff.position || '-',
        institution: staff.institution || '-',
        niy: staff.niy || '-',
        status: staff.status || 'aktif',
        gender: staff.gender || '',
        phoneNumber: staff.phoneNumber || '',
      };
    }).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [authorizedStaffList, registeredUsers]);

  const filteredStaffData = useMemo(() => {
    return combinedStaffData.filter(staff => {
      // Lembaga filter: Hanya filter jika BUKAN 'ALL' atau 'SEMUA'
      if (selectedLembaga && selectedLembaga !== 'ALL' && selectedLembaga !== 'SEMUA') {
        const staffInst = (staff.institution || '').toUpperCase();
        if (!staffInst.includes(selectedLembaga.toUpperCase())) {
          return false;
        }
      }
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return (
        (staff.name || '').toLowerCase().includes(q) ||
        (staff.email || '').toLowerCase().includes(q) ||
        (staff.position || '').toLowerCase().includes(q) ||
        (staff.institution || '').toLowerCase().includes(q) ||
        (staff.niy || '').toLowerCase().includes(q)
      );
    });
  }, [combinedStaffData, searchQuery, selectedLembaga]);

  const sortedStaffData = useMemo(() => {
    const factor = sortDir === 'asc' ? 1 : -1;
    return [...filteredStaffData].sort((a, b) => {
      const pick = (staff: StaffDisplayData) =>
        sortKey === 'name' ? staff.name : sortKey === 'institution' ? staff.institution : staff.position;
      const cmp = (pick(a) || '').localeCompare(pick(b) || '', 'id', { sensitivity: 'base' });
      if (cmp !== 0) return cmp * factor;
      return (a.name || '').localeCompare(b.name || '', 'id', { sensitivity: 'base' });
    });
  }, [filteredStaffData, sortKey, sortDir]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, selectedLembaga, sortKey, sortDir]);

  const halaman = hitungHalaman(sortedStaffData.length, page, PAGE_SIZE);
  const barisHalaman = sortedStaffData.slice(
    (halaman.currentPage - 1) * PAGE_SIZE,
    halaman.currentPage * PAGE_SIZE,
  );

  const isLoading = loadingAuthorizedStaff;

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((dir) => (dir === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const openEditEmail = (staff: StaffDisplayData) => {
    setEditingStaffEmail(staff);
    setNewEmailInput(staff.email && staff.email !== '-' ? staff.email : '');
  };

  const handleDownloadExcel = () => {
    const dataToExport = sortedStaffData.map((staff, index) => ({
      No: index + 1,
      Nama: staff.name,
      'NIP / NIY': staff.niy !== '-' ? staff.niy : '',
      Email: staff.email,
      Posisi: staff.position,
      Lembaga: staff.institution,
      Status: staff.status === 'nonaktif' ? 'Nonaktif' : 'Aktif',
    }));

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Daftar Staf");
    
    // Auto-size columns
    const wscols = [
      {wch: 5},  // No
      {wch: 32}, // Nama
      {wch: 16}, // NIP
      {wch: 35}, // Email
      {wch: 25}, // Posisi
      {wch: 20}, // Lembaga
      {wch: 12}, // Status
    ];
    worksheet['!cols'] = wscols;

    XLSX.writeFile(workbook, "Daftar_Staf_iCentre.xlsx");
  };

  const handleSaveSingleEmail = async () => {
    if (!editingStaffEmail || !editingStaffEmail.id) return;
    const cleanEmail = newEmailInput.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      toast({ title: 'Email Tidak Valid', description: 'Format email tidak valid (harus mengandung @).', variant: 'destructive' });
      return;
    }

    setSavingEmail(true);
    try {
      // Update Cloudflare D1 (Single Source of Truth)
      const D1_BASE_URL = (import.meta as any).env?.VITE_SIPAKSA_API_URL || 'https://sipaksa.azaseradigital.workers.dev';
      const res = await sessionFetch(`${D1_BASE_URL}/api/staff/${editingStaffEmail.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail })
      });

      if (!res.ok) {
        throw new Error('Gagal menyimpan ke Cloudflare D1 API');
      }

      toast({
        title: 'Email Berhasil Diperbarui',
        description: `Email untuk ${editingStaffEmail.name} telah diupdate ke ${cleanEmail}.`,
        variant: 'success'
      });

      setEditingStaffEmail(null);
      refetchAuthorizedStaff();
    } catch (err: any) {
      toast({
        title: 'Gagal Memperbarui Email',
        description: err.message,
        variant: 'destructive'
      });
    } finally {
      setSavingEmail(false);
    }
  };

  const renderStatusPill = (status?: string) => (
    <span
      className={`inline-flex min-w-[62px] items-center justify-center rounded-full px-3 py-1 text-[11px] font-bold leading-none text-white ${
        status === 'nonaktif'
          ? 'bg-rose-600 dark:bg-rose-500'
          : 'bg-emerald-700 dark:bg-emerald-600'
      }`}
    >
      {status === 'nonaktif' ? 'Nonaktif' : 'Aktif'}
    </span>
  );

  const renderSortableHeader = (label: string, key: SortKey) => (
    <button
      type="button"
      onClick={() => handleSort(key)}
      className="inline-flex items-center gap-1.5 rounded-md text-[13px] font-medium text-slate-600 transition-colors hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/40 dark:text-slate-300 dark:hover:text-slate-100"
      aria-label={`Urutkan berdasarkan ${label}`}
    >
      <span>{label}</span>
      {sortKey === key ? (
        sortDir === 'asc' ? (
          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
        )
      ) : (
        <ArrowUpDown className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" aria-hidden="true" />
      )}
    </button>
  );

  return (
    <PageShell>
      <PageHeader
        title="Direktori Kontak Staf"
        description="Buku kontak dan direktori seluruh pegawai terdaftar di Pesantren Islamic Centre At-Tauhid. Data bersumber dari D1 dan hanya dapat dibaca."
        icon={Users}
        meta={
          <StatusBadge tone="neutral" dot={false}>
            {filteredStaffData.length} staf
          </StatusBadge>
        }
        actions={
          <>
            <Button
              onClick={() => setIsEmailMappingOpen(true)}
              variant="outline"
              className="gap-2"
            >
              <Mail className="h-4 w-4" />
              Update Email Saja
            </Button>
            <Button
              onClick={() => setIsSyncHijrahOpen(true)}
              className="gap-2"
            >
              <Sparkles className="h-4 w-4" />
              Sinkronkan Hijrah Staf
            </Button>
          </>
        }
      />

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="space-y-3 p-4 md:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-xl">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari pegawai (nama, NIP, email, atau jabatan)..."
                aria-label="Cari staf"
                className="h-11 rounded-xl border-slate-300 bg-background pl-10 pr-4 text-sm focus-visible:border-emerald-600 focus-visible:ring-2 focus-visible:ring-emerald-600/20 dark:border-slate-700"
              />
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                onClick={() => {
                  refetchAuthorizedStaff();
                  toast({ title: 'Memperbarui data staf...', duration: 2000 });
                }}
                variant="outline"
                size="icon"
                className="h-11 w-11 rounded-xl border-slate-300 bg-muted/40 hover:bg-muted dark:border-slate-700"
                aria-label="Segarkan data staf"
                title="Segarkan data staf"
              >
                <RefreshCw size={16} className={isLoading ? 'animate-spin' : ''} />
              </Button>
              <Button
                onClick={handleDownloadExcel}
                variant="outline"
                className="h-11 gap-2 rounded-xl border-slate-300 bg-muted/40 px-5 text-sm font-semibold hover:bg-muted dark:border-slate-700"
                title="Download daftar staf (Excel)"
              >
                <Download className="h-4 w-4" />
                <span>Export</span>
              </Button>
            </div>
          </div>

          <div className="inline-flex shrink-0 flex-wrap rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs shadow-inner dark:border-slate-800 dark:bg-slate-900">
            {[
              { id: 'ALL', label: 'Semua Unit' },
              { id: 'SDITA', label: 'SDITA' },
              { id: 'SMPITA', label: 'SMPITA' },
              { id: 'SMAITA', label: 'SMAITA' },
              { id: 'MTA', label: 'MTA' },
            ].map((lem) => {
              const isActive = selectedLembaga === lem.id;
              return (
                <button
                  key={lem.id}
                  type="button"
                  onClick={() => setSelectedLembaga(lem.id)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs transition-all ${
                    isActive
                      ? 'bg-emerald-600 font-bold text-white shadow-xs ring-1 ring-emerald-700/20'
                      : 'font-medium text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
                  }`}
                >
                  {lem.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-border">
          <Table aria-label="Daftar staf">
            <TableHeader>
              <TableRow className="border-b border-border bg-muted/50 hover:bg-muted/50">
                <TableHead
                  className="h-11 px-4"
                  aria-sort={sortKey === 'name' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                >
                  {renderSortableHeader('Pegawai', 'name')}
                </TableHead>
                <TableHead
                  className="h-11 w-[120px] px-4"
                  aria-sort={sortKey === 'institution' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                >
                  {renderSortableHeader('Lembaga', 'institution')}
                </TableHead>
                <TableHead
                  className="h-11 min-w-[160px] px-4"
                  aria-sort={sortKey === 'position' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                >
                  {renderSortableHeader('Jabatan', 'position')}
                </TableHead>
                <TableHead className="h-11 w-[120px] px-4 text-[13px] font-medium text-slate-600 dark:text-slate-300">
                  Status
                </TableHead>
                <TableHead className="h-11 min-w-[220px] px-4 text-[13px] font-medium text-slate-600 dark:text-slate-300">
                  Email
                </TableHead>
                <TableHead className="h-11 w-[110px] px-4 text-center text-[13px] font-medium text-slate-600 dark:text-slate-300">
                  Aksi
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, rowIndex) => (
                  <TableRow key={`skeleton-${rowIndex}`} className="hover:bg-transparent">
                    {Array.from({ length: 6 }).map((__, cellIndex) => (
                      <TableCell key={cellIndex} className="px-4 py-3.5">
                        <Skeleton className="h-4 w-full max-w-[140px]" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : barisHalaman.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={6} className="p-0">
                    <EmptyState
                      variant="inline"
                      icon={Users}
                      title={searchQuery ? 'Tidak ada staf yang cocok' : 'Belum ada data staf'}
                      description={
                        searchQuery
                          ? 'Coba ubah kata kunci atau pilih unit lain.'
                          : 'Data staf akan muncul setelah tersinkron dari D1.'
                      }
                    />
                  </TableCell>
                </TableRow>
              ) : (
                barisHalaman.map((staff, index) => (
                  <TableRow
                    key={staff.id || `${staff.name}-${index}`}
                    className="border-b border-border/70 hover:bg-muted/30"
                  >
                    <TableCell className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <span
                          aria-hidden="true"
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                        >
                          {inisialStaf(staff.name)}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-[15px] font-semibold leading-tight text-slate-900 dark:text-slate-100">
                            {staff.name}
                          </div>
                          <div className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400">
                            {staff.niy && staff.niy !== '-' ? staff.niy : '-'}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-4 text-sm text-slate-700 dark:text-slate-300">
                      {lembagaSingkat(staff.institution)}
                    </TableCell>
                    <TableCell className="px-4 py-4 text-sm text-slate-700 dark:text-slate-300">
                      {staff.position}
                    </TableCell>
                    <TableCell className="px-4 py-4">{renderStatusPill(staff.status)}</TableCell>
                    <TableCell className="px-4 py-4">
                      <span
                        className="block max-w-[240px] truncate font-mono text-xs text-slate-600 dark:text-slate-300"
                        title={staff.email}
                      >
                        {staff.email || '-'}
                      </span>
                    </TableCell>
                    <TableCell className="px-4 py-4">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewingStaff(staff)}
                          title="Lihat detail staf"
                          aria-label={`Lihat detail ${staff.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-muted hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/40 dark:text-slate-300 dark:hover:text-slate-100"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditEmail(staff)}
                          title="Edit email staf ini saja"
                          aria-label={`Edit email ${staff.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-muted hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/40 dark:text-slate-300 dark:hover:text-blue-400"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {!isLoading && sortedStaffData.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-2 border-t border-border px-4 py-3 text-xs text-slate-500 sm:flex-row dark:text-slate-400">
            <span className="tabular-nums">
              {halaman.mulai}–{halaman.akhir} dari {sortedStaffData.length}
            </span>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-slate-500 dark:text-slate-400"
                onClick={() => setPage(1)}
                disabled={halaman.currentPage <= 1}
                aria-label="Halaman pertama"
                title="Halaman pertama"
              >
                <ChevronsLeft className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-slate-500 dark:text-slate-400"
                onClick={() => setPage(Math.max(1, halaman.currentPage - 1))}
                disabled={halaman.currentPage <= 1}
                aria-label="Halaman sebelumnya"
                title="Halaman sebelumnya"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="px-2 tabular-nums">
                Hal {halaman.currentPage}/{halaman.totalPages}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-slate-500 dark:text-slate-400"
                onClick={() => setPage(Math.min(halaman.totalPages, halaman.currentPage + 1))}
                disabled={halaman.currentPage >= halaman.totalPages}
                aria-label="Halaman berikutnya"
                title="Halaman berikutnya"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-slate-500 dark:text-slate-400"
                onClick={() => setPage(halaman.totalPages)}
                disabled={halaman.currentPage >= halaman.totalPages}
                aria-label="Halaman terakhir"
                title="Halaman terakhir"
              >
                <ChevronsRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Modal Detail Staf */}
      <Dialog open={Boolean(viewingStaff)} onOpenChange={(open) => !open && setViewingStaff(null)}>
        <DialogContent className="max-w-md rounded-2xl p-6">
          <DialogHeader className="space-y-1">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-base font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
              >
                {inisialStaf(viewingStaff?.name)}
              </span>
              <div className="min-w-0">
                <DialogTitle className="truncate text-lg font-bold">
                  {viewingStaff?.name || '-'}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  {viewingStaff?.position || '-'} — {lembagaSingkat(viewingStaff?.institution)}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <dl className="grid grid-cols-[110px_1fr] gap-x-4 gap-y-3 py-2 text-xs">
            <dt className="text-muted-foreground">NIP / NIY</dt>
            <dd className="font-mono font-medium text-foreground">
              {viewingStaff?.niy && viewingStaff.niy !== '-' ? viewingStaff.niy : '-'}
            </dd>
            <dt className="text-muted-foreground">Email</dt>
            <dd className="break-all font-mono font-medium text-foreground">
              {viewingStaff?.email && viewingStaff.email !== '-' ? viewingStaff.email : '-'}
            </dd>
            <dt className="text-muted-foreground">Jabatan</dt>
            <dd className="font-medium text-foreground">{viewingStaff?.position || '-'}</dd>
            <dt className="text-muted-foreground">Lembaga</dt>
            <dd className="font-medium text-foreground">{viewingStaff?.institution || '-'}</dd>
            <dt className="text-muted-foreground">Status</dt>
            <dd>{renderStatusPill(viewingStaff?.status)}</dd>
            {viewingStaff?.gender && viewingStaff.gender !== '-' && (
              <>
                <dt className="text-muted-foreground">Jenis Kelamin</dt>
                <dd className="font-medium text-foreground">{viewingStaff.gender}</dd>
              </>
            )}
            {viewingStaff?.phoneNumber && viewingStaff.phoneNumber !== '-' && (
              <>
                <dt className="text-muted-foreground">No. HP</dt>
                <dd className="font-mono font-medium text-foreground">{viewingStaff.phoneNumber}</dd>
              </>
            )}
          </dl>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setViewingStaff(null)}
              className="text-xs"
            >
              Tutup
            </Button>
            <Button
              type="button"
              onClick={() => {
                const target = viewingStaff;
                setViewingStaff(null);
                if (target) openEditEmail(target);
              }}
              className="gap-1.5 text-xs"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit Email
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Quick Edit Single Email */}
      <Dialog open={Boolean(editingStaffEmail)} onOpenChange={(open) => !open && setEditingStaffEmail(null)}>
        <DialogContent className="max-w-md p-6 rounded-2xl">
          <DialogHeader className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-blue-50 text-blue-600">
                <Mail className="w-5 h-5" />
              </span>
              <div>
                <DialogTitle className="text-lg font-bold">Update Email Staf</DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Hanya mengubah alamat email tanpa mengubah data lain (nama, gelar, dll.)
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <div>
              <Label className="text-xs text-slate-500">Nama Pegawai</Label>
              <div className="font-semibold text-slate-800 text-sm mt-0.5">{editingStaffEmail?.name}</div>
              <div className="text-[11px] text-muted-foreground">{editingStaffEmail?.position} — {editingStaffEmail?.institution}</div>
            </div>

            <div className="space-y-1.5 pt-2">
              <Label htmlFor="single-email-input" className="text-xs font-semibold">Alamat Email Baru (Google / Gmail):</Label>
              <Input
                id="single-email-input"
                type="email"
                placeholder="contoh: ustadzah.desi@gmail.com"
                value={newEmailInput}
                onChange={(e) => setNewEmailInput(e.target.value)}
                className="text-xs font-mono"
                autoFocus
              />
              <p className="text-[11px] text-muted-foreground">
                Email ini digunakan oleh guru untuk login Single Sign-On (Google).
              </p>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingStaffEmail(null)}
              disabled={savingEmail}
              className="text-xs"
            >
              Batal
            </Button>
            <Button
              type="button"
              onClick={handleSaveSingleEmail}
              disabled={savingEmail || !newEmailInput.trim()}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs gap-1.5"
            >
              {savingEmail ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
              <span>{savingEmail ? 'Menyimpan...' : 'Simpan Email Saja'}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Bulk Staff Email Mapping (Excel / Dummy filter) */}
      <StaffEmailMappingModal
        isOpen={isEmailMappingOpen}
        onClose={() => setIsEmailMappingOpen(false)}
        staffList={authorizedStaffList}
        onSuccess={() => {
          refetchAuthorizedStaff();
        }}
      />

      {/* Modal Sinkronisasi Hijrah */}
      <SyncHijrahModal
        isOpen={isSyncHijrahOpen}
        onClose={() => setIsSyncHijrahOpen(false)}
        defaultType="staff"
        onSuccess={() => {
          refetchAuthorizedStaff();
        }}
      />
    </PageShell>
  );
};

export default StaffListPage;
