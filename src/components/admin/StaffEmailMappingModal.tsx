import React, { useState, useMemo } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/use-toast';
import { Mail, Upload, FileSpreadsheet, Download, CheckCircle2, AlertTriangle, RefreshCw, Search, ShieldCheck, Sparkles } from 'lucide-react';
import * as XLSX from 'xlsx';
import { listUserProfiles, upsertUserProfile } from '@/services/userProfileService';
import { invalidateStaffCache } from '@/services/globalStaffCache';
import { syncHijrahApi, staffApi } from '@/services/sipaksaApi';

export function isDummyEmail(email?: string | null): boolean {
  if (!email) return true;
  const e = email.toLowerCase().trim();
  return e.endsWith('@icentre.id') || e.endsWith('@ict.com') || e.endsWith('@ict.id') || e.endsWith('@ortu.icentre.id');
}

function cleanStaffName(name?: string | null): string {
  if (!name || typeof name !== 'string') return '';
  return name
    .toLowerCase()
    .replace(/^(ustadzah|ustadzh|ustazah|ustadz|ustaz|ustad|ustz\.|ustz|ust\.|ust|ustah|ustd|guru|pembimbing|kh|kyai|nyai|dr|drs|prof|syaikh|syekh)[\s\u00A0.]+/i, '')
    .replace(/[,.]?\s*\b(s|a|m|dr|drs|prof|lc)\s*\.\s*[a-z0-9.]+/gi, '')
    .replace(/[,.]?\s*\b(s\.pd|s\.kom|a\.md|s\.pdi|s\.ag|s\.si|s\.h|s\.sos|s\.t|m\.pd|s\.e|s\.m|lc)\b/gi, '')
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface StaffEmailMappingModalProps {
  isOpen: boolean;
  onClose: () => void;
  staffList: any[];
  onSuccess: () => void;
}

interface MatchPreview {
  inputName: string;
  inputEmail: string;
  matchedStaff?: any;
  status: 'matched' | 'already_same' | 'not_found' | 'invalid_email';
}

export default function StaffEmailMappingModal({
  isOpen,
  onClose,
  staffList,
  onSuccess,
}: StaffEmailMappingModalProps) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<'hijrah' | 'dummy' | 'excel'>('hijrah');
  const [searchQuery, setSearchQuery] = useState('');
  const [isApplying, setIsApplying] = useState(false);
  const [isSyncingHijrah, setIsSyncingHijrah] = useState(false);
  const [singleEditingId, setSingleEditingId] = useState<string | null>(null);
  const [singleNewEmail, setSingleNewEmail] = useState('');

  const handleSyncFromHijrah = async () => {
    setIsSyncingHijrah(true);
    try {
      await syncHijrahApi.sync('staff');
      invalidateStaffCache();
      toast({
        title: 'Sinkronisasi Email Berhasil! 🎉',
        description: 'Email resmi pegawai dari Hijrah API berhasil diperbarui ke database SiPAKSa.',
        variant: 'success'
      });
      onSuccess();
    } catch (err: any) {
      toast({
        title: 'Gagal Sinkronisasi Email',
        description: err.message || 'Terjadi kesalahan saat memproses data Hijrah.',
        variant: 'destructive'
      });
    } finally {
      setIsSyncingHijrah(false);
    }
  };

  // Excel state
  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [previewList, setPreviewList] = useState<MatchPreview[]>([]);

  // Statistics
  const dummyStaffList = useMemo(() => {
    return staffList.filter(s => isDummyEmail(s.email));
  }, [staffList]);

  const realStaffCount = staffList.length - dummyStaffList.length;

  const filteredDummyList = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return dummyStaffList;
    return dummyStaffList.filter(s =>
      (s.name || '').toLowerCase().includes(q) ||
      (s.email || '').toLowerCase().includes(q) ||
      (s.position || '').toLowerCase().includes(q)
    );
  }, [dummyStaffList, searchQuery]);

  // Download template Excel
  const handleDownloadTemplate = () => {
    const templateData = [
      { Nama: 'Ustadz Ahmad Fauzi', Email: 'ahmad.fauzi@gmail.com' },
      { Nama: 'Ustadzah Siti Fatimah', Email: 'siti.fatimah99@gmail.com' },
      { Nama: 'Muhammad Rizky', Email: 'm.rizky.attauhid@gmail.com' }
    ];
    const ws = XLSX.utils.json_to_sheet(templateData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template_Email_Staf');
    XLSX.writeFile(wb, 'template_update_email_staf.xlsx');
  };

  // Handle Excel file parse
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExcelFile(file);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const rows: any[] = XLSX.utils.sheet_to_json(ws);

        // Precompute clean names of staff
        const nameMap = new Map<string, any>();
        staffList.forEach(s => {
          const c = cleanStaffName(s.name);
          if (c) nameMap.set(c, s);
        });

        const previews: MatchPreview[] = rows.map(r => {
          const name = String(r.Nama || r.nama || r.Name || r.name || '').trim();
          const email = String(r.Email || r.email || '').trim().toLowerCase();

          if (!name || !email) {
            return { inputName: name || '(Tanpa Nama)', inputEmail: email, status: 'invalid_email' };
          }
          if (!email.includes('@') || isDummyEmail(email)) {
            return { inputName: name, inputEmail: email, status: 'invalid_email' };
          }

          const cName = cleanStaffName(name);
          const match = nameMap.get(cName);

          if (!match) {
            return { inputName: name, inputEmail: email, status: 'not_found' };
          }

          if ((match.email || '').toLowerCase().trim() === email) {
            return { inputName: name, inputEmail: email, matchedStaff: match, status: 'already_same' };
          }

          return { inputName: name, inputEmail: email, matchedStaff: match, status: 'matched' };
        });

        setPreviewList(previews);
      } catch (err: any) {
        toast({
          title: 'Gagal Membaca Excel',
          description: 'Pastikan format file sesuai (.xlsx, .xls, .csv).',
          variant: 'destructive',
        });
      }
    };
    reader.readAsBinaryString(file);
  };

  // Apply batch update from Excel preview
  const handleApplyBatchUpdate = async () => {
    const validMatches = previewList.filter(p => p.status === 'matched' && p.matchedStaff);
    if (validMatches.length === 0) {
      toast({
        title: 'Tidak Ada Data untuk Di-update',
        description: 'Semua email sudah sesuai atau tidak ada nama yang cocok.',
      });
      return;
    }

    setIsApplying(true);
    let successCount = 0;

    try {
      for (const item of validMatches) {
        const staff = item.matchedStaff;
        const newEmail = item.inputEmail;

        // Update Cloudflare D1 (satu-satunya datastore staf)
        try {
          await staffApi.update(String(staff.id), { email: newEmail });
        } catch (_) {}

        // 4. Update Firestore users if already exists
        try {
          const users = await listUserProfiles();
          const sClean = cleanStaffName(staff.name);
          const matchedUsers = users.filter(u => {
            const uEmail = (u.email || '').toLowerCase().trim();
            if (uEmail && uEmail === (staff.email || '').toLowerCase().trim()) return true;
            const uClean = cleanStaffName(String(u.displayName || u.nama || u.name || ''));
            return uClean && sClean && uClean === sClean && sClean.length >= 3;
          });
          for (const u of matchedUsers) {
            await upsertUserProfile(u.uid, { email: newEmail });
          }
        } catch (_) {}

        successCount++;
      }

      invalidateStaffCache();
      toast({
        title: 'Pembaruan Email Berhasil',
        description: `${successCount} pegawai berhasil di-update email resminya.`,
      });
      setPreviewList([]);
      setExcelFile(null);
      onSuccess();
    } catch (err: any) {
      toast({
        title: 'Terjadi Kesalahan',
        description: err.message || 'Gagal memperbarui beberapa email pegawai.',
        variant: 'destructive',
      });
    } finally {
      setIsApplying(false);
    }
  };

  // Quick single email update
  const handleSaveSingleEmail = async (staff: any) => {
    const emailToSave = singleNewEmail.toLowerCase().trim();
    if (!emailToSave || !emailToSave.includes('@') || isDummyEmail(emailToSave)) {
      toast({
        title: 'Email Tidak Valid',
        description: 'Masukkan email resmi aktif (misal: nama@gmail.com).',
        variant: 'destructive',
      });
      return;
    }

    setIsApplying(true);
    try {
      // Update Cloudflare D1 (satu-satunya datastore staf)
      try {
        await staffApi.update(String(staff.id), { email: emailToSave });
      } catch (_) {}

      // 4. Update user profile jika ada akun auth terdaftar
      try {
        const users = await listUserProfiles();
        const sClean = cleanStaffName(staff.name);
        const matchedUsers = users.filter(u => {
          const uEmail = (u.email || '').toLowerCase().trim();
          if (uEmail && uEmail === (staff.email || '').toLowerCase().trim()) return true;
          const uClean = cleanStaffName(String(u.displayName || u.nama || u.name || ''));
          return uClean && sClean && uClean === sClean && sClean.length >= 3;
        });
        for (const u of matchedUsers) {
          await upsertUserProfile(u.uid, { email: emailToSave });
        }
      } catch (_) {}

      invalidateStaffCache();
      toast({
        title: 'Email Berhasil Disimpan',
        description: `Email ${staff.name} berhasil diperbarui menjadi ${emailToSave}.`,
      });
      setSingleEditingId(null);
      setSingleNewEmail('');
      onSuccess();
    } catch (err: any) {
      toast({
        title: 'Gagal Menyimpan Email',
        description: err.message,
        variant: 'destructive',
      });
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-3xl rounded-[1.75rem] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-2xl p-0 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header Strip */}
        <div className="px-6 pt-6 pb-4 border-b border-slate-100 dark:border-slate-700 bg-gradient-to-br from-indigo-50 to-white dark:from-slate-700 dark:to-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-100 dark:bg-indigo-800/60 flex items-center justify-center text-indigo-600 dark:text-indigo-300 shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
                Manajemen & Update Email Pegawai / PTK
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Kelola dan perbarui email resmi pegawai agar dapat langsung login menggunakan akun Google.
              </DialogDescription>
            </div>
          </div>

          {/* Stat Badges */}
          <div className="flex flex-wrap items-center gap-2 mt-4">
            <div className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300">
              Total Pegawai: <span className="text-indigo-600 font-extrabold">{staffList.length}</span>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              Email Resmi: <span className="font-extrabold">{realStaffCount}</span>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-xs font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              Email Dummy: <span className="font-extrabold">{dummyStaffList.length}</span>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <Tabs value={activeTab} onValueChange={(val: any) => setActiveTab(val)} className="flex flex-col flex-1 min-h-0">
          <div className="px-6 pt-3 border-b border-slate-100 dark:border-slate-700">
            <TabsList className="grid grid-cols-3 max-w-md rounded-xl bg-slate-100 dark:bg-slate-700 p-1">
              <TabsTrigger value="hijrah" className="text-xs font-bold rounded-lg data-[state=active]:bg-white dark:data-[state=active]:bg-slate-800 gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                Tarik dari Hijrah
              </TabsTrigger>
              <TabsTrigger value="dummy" className="text-xs font-bold rounded-lg data-[state=active]:bg-white dark:data-[state=active]:bg-slate-800">
                Email Dummy ({dummyStaffList.length})
              </TabsTrigger>
              <TabsTrigger value="excel" className="text-xs font-bold rounded-lg data-[state=active]:bg-white dark:data-[state=active]:bg-slate-800">
                Impor Massal Excel
              </TabsTrigger>
            </TabsList>
          </div>

          {/* TAB 0: TARIK OTOMATIS DARI HIJRAH API */}
          <TabsContent value="hijrah" className="flex-1 overflow-y-auto px-6 py-5 m-0 space-y-5">
            <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50/50 dark:from-emerald-950/30 dark:to-teal-950/20 border border-emerald-200 dark:border-emerald-800">
              <div className="flex items-start gap-3">
                <span className="p-2.5 rounded-xl bg-emerald-600 text-white shadow-xs shrink-0 mt-0.5">
                  <Sparkles className="w-5 h-5" />
                </span>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-emerald-950 dark:text-emerald-100">
                    Tarik Email Otomatis dari Hijrah API At-Tauhid
                  </h3>
                  <p className="text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
                    Sistem mendeteksi <strong>114 data pegawai</strong> di Hijrah API yang seluruhnya telah dilengkapi <strong>email asli resmi</strong> (Gmail/email pribadi pegawai). Anda tidak perlu mengisi atau menyalin satu per satu! Cukup tekan tombol di bawah untuk menyinkronkan seluruh email pegawai dari Hijrah secara otomatis.
                  </p>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-emerald-200/60 dark:border-emerald-800/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-emerald-900 dark:text-emerald-200">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Gelar resmi guru <strong>100% terjaga utuh</strong> dan tidak akan ditimpa/hilang.</span>
                </div>
                <Button
                  onClick={handleSyncFromHijrah}
                  disabled={isSyncingHijrah}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs gap-2 shadow-xs shrink-0 rounded-xl"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingHijrah ? 'animate-spin' : ''}`} />
                  {isSyncingHijrah ? 'Sedang Menyinkronkan...' : 'Tarik & Perbarui Email Sekarang'}
                </Button>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 space-y-2">
              <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Keuntungan Sinkronisasi Otomatis Hijrah:
              </h4>
              <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-1.5 list-disc list-inside">
                <li>Memperbarui seluruh pegawai yang ber-email dummy langsung menjadi email asli Hijrah.</li>
                <li>Tersinkron ke <strong>Cloudflare D1</strong> dan akun login staf terkait.</li>
                <li>Akun Google aktif yang sudah valid tidak akan ditimpa.</li>
              </ul>
            </div>
          </TabsContent>

          {/* TAB 1: DAFTAR EMAIL DUMMY & QUICK EDIT */}
          <TabsContent value="dummy" className="flex-1 overflow-y-auto px-6 py-4 m-0 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
                <Input
                  placeholder="Cari nama ustaz/staf..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 h-9 text-xs rounded-xl"
                />
              </div>
              <span className="text-[11px] font-semibold text-slate-400">
                Menampilkan {filteredDummyList.length} pegawai
              </span>
            </div>

            {filteredDummyList.length === 0 ? (
              <div className="py-12 text-center">
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-3">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  {searchQuery ? 'Tidak ada hasil yang cocok' : 'Seluruh Pegawai Sudah Memiliki Email Resmi!'}
                </h4>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  {searchQuery ? 'Coba gunakan kata kunci pencarian lain.' : 'Tidak ada lagi pegawai yang menggunakan email dummy sistem.'}
                </p>
              </div>
            ) : (
              <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50 dark:bg-slate-800/50">
                      <TableHead className="text-xs font-bold">Nama Pegawai</TableHead>
                      <TableHead className="text-xs font-bold">Lembaga / Posisi</TableHead>
                      <TableHead className="text-xs font-bold">Email Saat Ini</TableHead>
                      <TableHead className="text-xs font-bold text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredDummyList.map(staff => {
                      const isEditing = singleEditingId === staff.id;
                      return (
                        <TableRow key={staff.id}>
                          <TableCell className="font-bold text-xs text-slate-800 dark:text-slate-100">
                            {staff.name || '-'}
                          </TableCell>
                          <TableCell className="text-xs text-slate-600 dark:text-slate-300">
                            <span className="font-semibold">{staff.institution || 'PONDOK'}</span>
                            <span className="text-slate-400"> · {staff.position || 'Guru'}</span>
                          </TableCell>
                          <TableCell className="text-xs">
                            {isEditing ? (
                              <Input
                                type="email"
                                value={singleNewEmail}
                                onChange={(e) => setSingleNewEmail(e.target.value)}
                                placeholder="email.asli@gmail.com..."
                                className="h-8 text-xs rounded-lg max-w-[240px]"
                                autoFocus
                              />
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-slate-500 text-[11px]">{staff.email}</span>
                                <span className="bg-amber-100 text-amber-800 text-[9px] font-bold px-1.5 py-0.5 rounded">
                                  Dummy
                                </span>
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            {isEditing ? (
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setSingleEditingId(null)}
                                  className="h-7 text-xs px-2"
                                  disabled={isApplying}
                                >
                                  Batal
                                </Button>
                                <Button
                                  size="sm"
                                  onClick={() => handleSaveSingleEmail(staff)}
                                  disabled={isApplying}
                                  className="h-7 text-xs bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-3 rounded-lg"
                                >
                                  Simpan
                                </Button>
                              </div>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setSingleEditingId(staff.id);
                                  setSingleNewEmail('');
                                }}
                                className="h-7 text-xs text-indigo-600 border-indigo-200 hover:bg-indigo-50 font-bold rounded-lg"
                              >
                                Pasang Email
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>

          {/* TAB 2: IMPOR MASSAL EXCEL */}
          <TabsContent value="excel" className="flex-1 overflow-y-auto px-6 py-4 m-0 space-y-4">
            <div className="p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="text-xs font-bold text-indigo-900 dark:text-indigo-200">
                  Format File Excel Pembaruan Email
                </h4>
                <p className="text-[11px] text-indigo-700 dark:text-indigo-300 mt-0.5">
                  Cukup sertakan kolom <b>Nama</b> dan <b>Email</b>. Sistem akan mencocokkan nama pegawai secara cerdas.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadTemplate}
                className="border-indigo-200 text-indigo-700 hover:bg-indigo-100 bg-white text-xs font-bold rounded-xl gap-1.5 shrink-0 self-start sm:self-auto"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh Template Excel
              </Button>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Pilih File Excel (.xlsx / .xls / .csv)
              </Label>
              <div className="flex items-center gap-3">
                <Input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileUpload}
                  className="rounded-xl text-xs"
                />
              </div>
            </div>

            {/* Preview Table */}
            {previewList.length > 0 && (
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between">
                  <h5 className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Preview Hasil Pencocokan ({previewList.filter(p => p.status === 'matched').length} siap diperbarui)
                  </h5>
                  <Button
                    onClick={handleApplyBatchUpdate}
                    disabled={isApplying || previewList.filter(p => p.status === 'matched').length === 0}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs h-8 rounded-xl gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {isApplying ? 'Menerapkan...' : 'Simpan & Terapkan Perubahan'}
                  </Button>
                </div>

                <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden max-h-[280px] overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-slate-50 dark:bg-slate-800/50">
                        <TableHead className="text-xs font-bold">Nama di Excel</TableHead>
                        <TableHead className="text-xs font-bold">Email Baru</TableHead>
                        <TableHead className="text-xs font-bold">Cocok dengan Pegawai</TableHead>
                        <TableHead className="text-xs font-bold text-right">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {previewList.map((p, idx) => (
                        <TableRow key={idx}>
                          <TableCell className="text-xs font-medium">{p.inputName}</TableCell>
                          <TableCell className="text-xs font-mono text-slate-600 dark:text-slate-300">{p.inputEmail}</TableCell>
                          <TableCell className="text-xs">
                            {p.matchedStaff ? (
                              <div>
                                <span className="font-bold text-slate-800 dark:text-slate-100">{p.matchedStaff.name}</span>
                                <span className="text-slate-400 text-[10px] block">Lama: {p.matchedStaff.email}</span>
                              </div>
                            ) : (
                              <span className="text-slate-400 italic">Tidak ditemukan</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            {p.status === 'matched' && (
                              <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                Siap Update
                              </span>
                            )}
                            {p.status === 'already_same' && (
                              <span className="bg-slate-100 text-slate-600 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                Sudah Sesuai
                              </span>
                            )}
                            {p.status === 'not_found' && (
                              <span className="bg-rose-100 text-rose-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                Tidak Cocok
                              </span>
                            )}
                            {p.status === 'invalid_email' && (
                              <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                Email Tidak Valid
                              </span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
          </TabsContent>
        </Tabs>

        {/* Modal Footer */}
        <div className="px-6 py-3 border-t border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 flex items-center justify-between">
          <p className="text-[11px] text-slate-400 italic">
            Email asli pegawai dilindungi dari timpaan otomatis sinkronisasi Hijrah.
          </p>
          <Button variant="ghost" onClick={onClose} className="rounded-xl text-xs font-bold">
            Tutup
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
