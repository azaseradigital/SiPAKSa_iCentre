import React, { useState, useRef } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { UserPlus, Users, AlertTriangle, CheckCircle, XCircle, Trash2, RefreshCw } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { formatInstitution } from '@/lib/utils';
import { listUserProfiles, upsertUserProfile } from '@/services/userProfileService';

const OrtuAccountManagerPage: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0, success: 0, fail: 0 });
  const [lastError, setLastError] = useState<string | null>(null);
  const [onlyNewAccounts, setOnlyNewAccounts] = useState(true); // Default: hanya akun baru
  const { toast } = useToast();
  const confirm = useConfirm();
  const cancelRef = useRef(false);

  const handleGenerateAccounts = async () => {
    cancelRef.current = false;
    setLoading(true);
    setLastError(null);
    setProgress({ current: 0, total: 0, success: 0, fail: 0 });
    
    try {
      const { getStudents } = await import('@/services/globalStudentCache');
      const { AccountService, canonicalWaliEmail, legacyWaliEmails } = await import('@/services/accountService');

      const students = (await getStudents({ includeInactive: true })) as any[];

      if (!students || students.length === 0) {
        toast({ title: 'Gagal', description: 'Data students kosong', variant: 'destructive' });
        setLoading(false);
        return;
      }

      const existingUsers = await listUserProfiles();
      const emailToUid: Record<string, string> = {};
      existingUsers.forEach((u: any) => {
        if (u.email && u.uid) {
          emailToUid[u.email.toLowerCase()] = u.uid;
        }
      });

      // Cari uid akun wali untuk seorang santri: email kanonik (ID Santri) dulu,
      // lalu email warisan (NIK / no. HP) agar akun lama tidak diduplikasi.
      const waliUidFor = (s: any): string | undefined => {
        const candidates = [canonicalWaliEmail(s), ...legacyWaliEmails(s)];
        for (const e of candidates) {
          const uid = emailToUid[String(e).toLowerCase()];
          if (uid) return uid;
        }
        return undefined;
      };

      const cleanPhoneNumber = (phone: any): string => {
        if (!phone) return '';
        let str = String(phone).trim();
        str = str.replace(/[\s\-\(\)\+]/g, '');
        if (str.startsWith('62')) {
          str = '0' + str.slice(2);
        }
        return str;
      };

      // === FASE 1: Grouping berdasarkan nomor HP ===
      // Semua HP yang valid dikelompokkan — jika 1 HP dimiliki banyak santri, mereka tergabung dalam 1 akun HP
      const phoneGroups: Record<string, any[]> = {};
      students.forEach(s => {
        if (s.hpOrtu) {
          const numbers = String(s.hpOrtu)
            .split(/[\/,\;]/)
            .map(num => cleanPhoneNumber(num))
            .filter(num => num && num.startsWith('08') && num.length >= 10);
          numbers.forEach(phone => {
            if (!phoneGroups[phone]) phoneGroups[phone] = [];
            if (!phoneGroups[phone].some(existing => existing.id === s.id)) {
              phoneGroups[phone].push(s);
            }
          });
        }
      });

      // === FASE 2: Semua santri yang punya ID Santri/NIS + tanggalLahir masuk daftar akun tunggal ===
      const nikList = students.filter(s => s.tanggalLahir && (s.id_santri || s.nis || s.nisn || s.id));

      // === FILTER: Jika mode "Hanya Baru", skip yang akunnya sudah ada di database ===
      // Deteksi akun existing mencakup email kanonik baru ({id_santri}@ortu) DAN email
      // warisan (NIK / no. HP)@ortu supaya akun lama tidak dibuat ulang.
      const filteredPhoneGroups = onlyNewAccounts
        ? Object.fromEntries(
            Object.entries(phoneGroups).filter(([, groupStudents]) =>
              !(groupStudents as any[]).some(s => Boolean(waliUidFor(s)))
            )
          )
        : phoneGroups;

      const filteredNikList = onlyNewAccounts
        ? nikList.filter(s => !waliUidFor(s))
        : nikList;

      const skippedCount = Object.keys(phoneGroups).length + nikList.length
        - Object.keys(filteredPhoneGroups).length - filteredNikList.length;

      if (onlyNewAccounts && skippedCount > 0) {
        setLastError(`ℹ️ ${skippedCount} akun sudah ada — dilewati. Hanya memproses yang baru.`);
      }

      // Total = akun HP baru + akun NIK baru
      const totalAccounts = Object.keys(filteredPhoneGroups).length + filteredNikList.length;
      if (totalAccounts === 0) {
        toast({ title: 'Tidak ada akun baru', description: 'Semua santri sudah memiliki akun. Tidak ada yang perlu diproses.', variant: 'default' });
        setLoading(false);
        return;
      }
      setProgress(prev => ({ ...prev, total: totalAccounts }));
      
      let processedCount = 0;
      let successCount = 0;
      let failCount = 0;

      // === SINKRONISASI 1: Grup wali (beberapa santri satu no. HP) ===
      // Email akun: ID Santri santri pertama (kanonik). No. HP hanya dasar grouping.
      for (const [phone, groupStudents] of Object.entries(filteredPhoneGroups)) {
        if (cancelRef.current) {
          toast({ title: 'Dibatalkan', description: 'Proses sinkronisasi dihentikan oleh pengguna.', variant: 'destructive' });
          break;
        }
        
        const email = canonicalWaliEmail((groupStudents as any[])[0]);
        let retries = 2;
        let success = false;
        while (retries > 0 && !success && !cancelRef.current) {
          try {
            const existingUid = (groupStudents as any[]).map(waliUidFor).find(Boolean);
            await AccountService.syncGuardianAccountGroup(phone, groupStudents, existingUid);
            successCount++;
            success = true;
          } catch (e: any) {
            const errMsg = e.message || String(e);
            if (errMsg.includes('TOO_MANY_ATTEMPTS') || errMsg.includes('TOO_MANY_ATTEMPTS_TRY_LATER')) {
              setLastError(`Rate limit pada ${email}. Menunggu 10 detik...`);
              await new Promise(resolve => setTimeout(resolve, 10000));
              retries--;
            } else {
              console.error(`Gagal sinkronisasi grup phone ${email}:`, e);
              setLastError(`Error pada ${email}: ${errMsg}`);
              failCount++;
              break;
            }
          }
        }
        if (!success && retries === 0) failCount++;
        processedCount++;
        setProgress(prev => ({ ...prev, current: processedCount, success: successCount, fail: failCount }));
        await new Promise(resolve => setTimeout(resolve, 1500));
      }

      // === SINKRONISASI 2: Akun wali tunggal (santri tanpa grup HP) ===
      // Email akun: ID Santri kanonik / Password: tanggal lahir numerik (DDMMYYYY)
      for (const s of filteredNikList) {
        if (cancelRef.current) {
          toast({ title: 'Dibatalkan', description: 'Proses sinkronisasi dihentikan oleh pengguna.', variant: 'destructive' });
          break;
        }
        
        const email = canonicalWaliEmail(s);
        let retries = 2;
        let success = false;
        while (retries > 0 && !success && !cancelRef.current) {
          try {
            const existingUid = waliUidFor(s);
            await AccountService.syncGuardianAccount(s, existingUid);
            successCount++;
            success = true;
          } catch (e: any) {
            const errMsg = e.message || String(e);
            if (errMsg.includes('TOO_MANY_ATTEMPTS') || errMsg.includes('TOO_MANY_ATTEMPTS_TRY_LATER')) {
              setLastError(`Rate limit pada ${email}. Menunggu 10 detik...`);
              await new Promise(resolve => setTimeout(resolve, 10000));
              retries--;
            } else {
              console.error(`Gagal sinkronisasi NIK ${email}:`, e);
              setLastError(`Error pada ${email}: ${errMsg}`);
              failCount++;
              break;
            }
          }
        }
        if (!success && retries === 0) failCount++;
        processedCount++;
        setProgress(prev => ({ ...prev, current: processedCount, success: successCount, fail: failCount }));
        await new Promise(resolve => setTimeout(resolve, 1500));
      }

      if (!cancelRef.current) {
        toast({ 
          title: 'Proses Selesai', 
          description: `Berhasil: ${successCount}, Gagal/Skip: ${failCount}`,
          variant: 'success'
        });
      }
    } catch (e) {
      console.error(e);
      toast({ title: 'Gagal', description: 'Terjadi kesalahan sistem', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleClearData = async () => {
    const lanjut = await confirm({
      title: 'Hapus SEMUA data wali santri?',
      description: 'Data wali santri di Firestore akan dihapus. Akun di Firebase Auth harus dihapus manual.',
      confirmLabel: 'Hapus Semua',
      tone: 'danger',
    });
    if (!lanjut) return;
    
    setLoading(true);
    try {
      const { AccountService } = await import('@/services/accountService');
      const count = await AccountService.clearAllGuardianData();
      toast({ 
        title: 'Data Berhasil Dikosongkan', 
        description: `${count} record data wali santri telah dihapus.`, 
        variant: 'success' 
      });
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal Mengosongkan Data', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const [syncingIds, setSyncingIds] = useState(false);
  const [syncResult, setSyncResult] = useState<{ updated: number; total: number } | null>(null);

  // Sinkronisasi ulang santriIds untuk semua akun wali yang sudah ada
  const handleResyncSantriIds = async () => {
    setSyncingIds(true);
    setSyncResult(null);
    try {
      const { getStudents } = await import('@/services/globalStudentCache');

      const cleanPhone = (phone: any): string => {
        if (!phone) return '';
        let str = String(phone).trim().replace(/[\s\-\(\)\+]/g, '');
        if (str.startsWith('62')) str = '0' + str.slice(2);
        return str;
      };

      // 1. Baca semua students dari Cloudflare D1
      const students = (await getStudents({ includeInactive: true })) as any[];
      if (!students || students.length === 0) throw new Error('Data students kosong');

      // 2. Group students by normalized hpOrtu
      const hpToStudents: Record<string, { id: string; nama: string }[]> = {};
      students.forEach((s: any) => {
        if (s.hpOrtu) {
          const numbers = String(s.hpOrtu)
            .split(/[\/,\;]/)
            .map(num => cleanPhone(num))
            .filter(num => num && num.startsWith('08') && num.length >= 10);
            
          numbers.forEach(hp => {
            if (!hpToStudents[hp]) hpToStudents[hp] = [];
            if (!hpToStudents[hp].some(existing => existing.id === s.id)) {
              hpToStudents[hp].push({ id: s.id, nama: s.nama });
            }
          });
        }
      });

      // 2b. Map NIK → student id (akun warisan) + Map ID Santri/NIS/NISN → student ids (akun kanonik)
      const nikToStudent: Record<string, { id: string; nama: string }> = {};
      const idKeyToStudents: Record<string, { id: string; nama: string }[]> = {};
      const cleanKey = (v: any): string => String(v ?? '').trim().replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
      Object.entries(students).forEach(([id, s]: [string, any]) => {
        if (s.nik) {
          nikToStudent[String(s.nik).trim()] = { id, nama: s.nama };
        }
        [s.id_santri, s.nis, s.nisn].forEach((k: any) => {
          const key = cleanKey(k);
          if (!key) return;
          if (!idKeyToStudents[key]) idKeyToStudents[key] = [];
          if (!idKeyToStudents[key].some(x => x.id === id)) idKeyToStudents[key].push({ id, nama: s.nama });
        });
      });

      // 3. Baca semua users
      const users = await listUserProfiles();
      if (users.length === 0) throw new Error('Data users kosong');

      let updatedCount = 0;
      let totalOrtu = 0;

      const syncPromises = users.map(async (userData: any) => {
        if (userData.role !== 'ortu' || !userData.email) return;
        totalOrtu++;

        const prefix = userData.email.split('@')[0];
        const cleanPrefix = cleanPhone(prefix);

        let expectedIds: string[] = [];

        if (idKeyToStudents[cleanPrefix]?.length) {
          // Akun kanonik baru: email berbasis ID Santri/NIS
          expectedIds = idKeyToStudents[cleanPrefix].map(s => s.id);
        } else if (cleanPrefix.startsWith('08') && cleanPrefix.length >= 10) {
          // Akun warisan berbasis HP
          const matched = hpToStudents[cleanPrefix] || [];
          expectedIds = matched.map(s => s.id);
        } else {
          // Akun warisan berbasis NIK
          const matched = nikToStudent[prefix];
          if (matched) expectedIds = [matched.id];
        }

        if (expectedIds.length === 0) return;

        const currentIds: string[] = userData.santriIds || [];
        const allPresent = expectedIds.every(id => currentIds.includes(id));
        const sameLength = currentIds.length === expectedIds.length;

        if (!allPresent || !sameLength) {
          await upsertUserProfile(userData.uid, {
            santriIds: expectedIds,
            santriId: expectedIds[0],
          });
          updatedCount++;
          console.log(`[SYNC] ${userData.email}: ${JSON.stringify(currentIds)} → ${JSON.stringify(expectedIds)}`);
        }
      });
      await Promise.all(syncPromises);

      setSyncResult({ updated: updatedCount, total: totalOrtu });
      toast({
        title: 'Sinkronisasi Selesai',
        description: `${updatedCount} dari ${totalOrtu} akun wali diperbarui santriIds-nya.`,
        variant: 'success'
      });
    } catch (err: any) {
      console.error(err);
      toast({ title: 'Gagal sinkronisasi', description: err.message, variant: 'destructive' });
    } finally {
      setSyncingIds(false);
    }
  };

  const progressPercent = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;


  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center gap-3 mb-6">
        <Users className="h-8 w-8 text-indigo-600" />
        <div>
          <h1 className="text-3xl font-bold">Pengaturan Akun Wali Santri</h1>
          <p className="text-muted-foreground">
            Kelola akses dan sinkronisasi akun login orang tua
          </p>
        </div>
      </div>

      <Card className="border-indigo-100 bg-white shadow-sm overflow-hidden rounded-2xl">
        <div className="bg-indigo-50 border-b border-indigo-100 p-6 flex flex-col sm:flex-row gap-4 items-start sm:items-center">
            <div className="p-3 bg-indigo-500 text-white rounded-2xl">
                <UserPlus size={28} />
            </div>
            <div>
                <h3 className="text-xl font-bold text-gray-900">Generate Akun Massal</h3>
                <p className="text-sm text-gray-600 mt-1 max-w-2xl">
                    Fitur ini akan mensinkronisasi data santri dan membuatkan akun login secara otomatis menggunakan NIK dan Tanggal Lahir tanpa melakukan proses logout pada akun Anda.
                </p>
            </div>
        </div>
        
        <CardContent className="p-6">
            <div className="space-y-6">
                {!loading && progress.current === 0 && (
                  <>
                    {/* Toggle mode: hanya baru atau semua */}
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-bold text-slate-700">Mode Sinkronisasi</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {onlyNewAccounts
                            ? '✅ Hanya memproses santri yang belum punya akun (lebih cepat)'
                            : '⚠️ Memproses semua santri termasuk yang sudah punya akun'}
                        </p>
                      </div>
                      <label className="flex items-center gap-2 cursor-pointer shrink-0">
                        <div
                          onClick={() => setOnlyNewAccounts(v => !v)}
                          className={`relative w-12 h-6 rounded-full transition-colors duration-200 cursor-pointer ${onlyNewAccounts ? 'bg-indigo-600' : 'bg-slate-300'}`}
                        >
                          <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform duration-200 ${onlyNewAccounts ? 'translate-x-6' : 'translate-x-0.5'}`} />
                        </div>
                        <span className="text-xs font-bold text-slate-700">
                          {onlyNewAccounts ? 'Hanya Baru' : 'Semua'}
                        </span>
                      </label>
                    </div>

                    <div className="p-4 bg-yellow-50 text-yellow-800 rounded-xl border border-yellow-200 flex items-start gap-3">
                        <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
                        <div className="text-sm">
                          {onlyNewAccounts
                            ? <><strong>Mode Santri Baru:</strong> Sistem hanya akan membuat akun untuk santri yang belum terdaftar. Akun yang sudah ada akan dilewati otomatis.</>
                            : <><strong>Mode Semua:</strong> Proses ini akan memakan waktu lebih lama karena memperbarui semua akun. Mohon jangan menutup halaman ini selama proses berlangsung.</>
                          }
                        </div>
                    </div>
                  </>
                )}

                {(loading || progress.current > 0) && (
                    <div className="space-y-3 bg-slate-50 p-5 rounded-xl border border-slate-100">
                        <div className="flex justify-between items-end mb-1">
                            <span className="text-sm font-semibold text-slate-700">Progress Sinkronisasi</span>
                            <span className="text-sm font-bold text-indigo-600">{progressPercent}%</span>
                        </div>
                        <Progress value={progressPercent} className="h-3" />
                        
                        <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t border-slate-200/60">
                            <div className="text-center">
                                <p className="text-xs text-slate-500 mb-1 font-medium">Diproses</p>
                                <p className="text-lg font-bold text-slate-800">{progress.current} <span className="text-xs text-slate-400 font-normal">/ {progress.total}</span></p>
                            </div>
                            <div className="text-center">
                                <p className="text-xs text-slate-500 mb-1 font-medium flex items-center justify-center gap-1"><CheckCircle className="w-3 h-3 text-emerald-500" /> Berhasil</p>
                                <p className="text-lg font-bold text-emerald-600">{progress.success}</p>
                            </div>
                            <div className="text-center">
                                <p className="text-xs text-slate-500 mb-1 font-medium flex items-center justify-center gap-1"><XCircle className="w-3 h-3 text-red-500" /> Gagal/Skip</p>
                                <p className="text-lg font-bold text-red-600">{progress.fail}</p>
                            </div>
                        </div>
                        {lastError && (
                            <div className="mt-2 p-3 bg-red-50 text-red-700 text-xs rounded-lg border border-red-100 font-mono break-all">
                                <strong>Log Error Terakhir:</strong><br/>
                                {lastError}
                            </div>
                        )}
                    </div>
                )}

                <div className="flex flex-col sm:flex-row justify-end gap-3 pt-2">
                    {!loading && progress.current === 0 && (
                        <Button 
                            onClick={handleClearData}
                            variant="outline"
                            className="text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700 h-12 rounded-xl px-6 order-2 sm:order-1"
                        >
                            <Trash2 className="w-4 h-4 mr-2" />
                            Kosongkan Data Wali
                        </Button>
                    )}
                    {loading && (
                        <Button 
                            onClick={() => { cancelRef.current = true; }}
                            variant="outline"
                            className="text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700 h-12 rounded-xl px-6 order-2 sm:order-1"
                        >
                            Batalkan
                        </Button>
                    )}
                    <Button 
                        onClick={handleGenerateAccounts}
                        disabled={loading}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-8 h-12 rounded-xl w-full sm:w-auto shadow-md order-1 sm:order-2"
                    >
                        {loading ? 'Sedang Mensinkronisasi...' : onlyNewAccounts ? 'Generate Akun Santri Baru' : 'Sinkronisasi Semua Akun'}
                    </Button>
                </div>
            </div>
        </CardContent>
      </Card>
      {/* Card: Sync ulang santriIds */}
      <Card className="border-emerald-100 bg-white shadow-sm overflow-hidden rounded-2xl">
        <div className="bg-emerald-50 border-b border-emerald-100 p-6 flex flex-col sm:flex-row gap-4 items-start sm:items-center">
          <div className="p-3 bg-emerald-500 text-white rounded-2xl">
            <RefreshCw size={28} />
          </div>
          <div>
            <h3 className="text-xl font-bold text-gray-900">Sinkronisasi Ulang Data Anak</h3>
            <p className="text-sm text-gray-600 mt-1 max-w-2xl">
              Perbarui daftar santri (<code>santriIds</code>) di semua akun wali yang sudah ada,
              berdasarkan kecocokan nomor HP Ortu. Gunakan ini jika wali santri punya anak baru atau anak belum tampil.
            </p>
          </div>
        </div>
        <CardContent className="p-6">
          <div className="space-y-4">
            <div className="p-4 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-200 flex items-start gap-3">
              <CheckCircle className="h-5 w-5 shrink-0 mt-0.5 text-emerald-600" />
              <div className="text-sm">
                <strong>Aman dijalankan:</strong> Proses ini hanya memperbarui field <code>santriIds</code> di database,
                tidak membuat atau menghapus akun apapun. Wali santri tidak perlu logout.
              </div>
            </div>

            {syncResult && (
              <div className="flex gap-6 p-4 bg-slate-50 rounded-xl border border-slate-100">
                <div className="text-center">
                  <p className="text-2xl font-black text-emerald-600">{syncResult.updated}</p>
                  <p className="text-xs text-slate-500 font-medium">Akun diperbarui</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-black text-slate-700">{syncResult.total}</p>
                  <p className="text-xs text-slate-500 font-medium">Total akun wali</p>
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <Button
                onClick={handleResyncSantriIds}
                disabled={syncingIds || loading}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-8 h-12 rounded-xl shadow-md"
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${syncingIds ? 'animate-spin' : ''}`} />
                {syncingIds ? 'Sedang Sinkronisasi...' : 'Sinkronisasi Ulang santriIds'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default OrtuAccountManagerPage;
