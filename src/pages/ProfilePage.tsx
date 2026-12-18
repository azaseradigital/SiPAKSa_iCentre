import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { updateProfile, updatePassword, updateEmail, verifyBeforeUpdateEmail, signOut, EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { auth } from '@/firebase-config';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { useNavigate } from 'react-router-dom';
import { getUserProfile, upsertUserProfile } from '@/services/userProfileService';
import { halaqahApi, studentsApi, staffApi } from '@/services/sipaksaApi';
import { getStudents, invalidateStudentCache } from '@/services/globalStudentCache';
import { invalidateStaffCache } from '@/services/globalStaffCache';

// =====================================================
// PROFIL STAF - SIPAKSA
// Data tersimpan di Firebase (Firestore + Realtime DB)
// Mandiri dari SIPELTA
// =====================================================

/** Daftar jabatan berdasarkan role SIPAKSA */
const JABATAN_OPTIONS = [
  'Super Admin',
  'Admin',
  'Kepala Sekolah',
  'Kesiswaan',
  'Kurikulum',
  'Keuangan',
  'Wali Kelas',
  'Guru Tahfizh',
  'Guru',
  'Musyrif',
  'TU',
  'Petugas Monitor',
  'Pengurus Yayasan',
  'Lainnya'
];

/** Daftar lembaga */
const LEMBAGA_OPTIONS = ['MTA', 'SDITA', 'SMPITA', 'SMAITA', 'PUSAT'];

const getFallbackName = (email: string | null | undefined): string => {
  if (!email) return 'Pengguna Baru';
  const part = email.split('@')[0];
  return part
    .split(/[\._\-]/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

const ProfilePage: React.FC = () => {
  const { currentUser, role, position: contextPosition, institution: contextInstitution, displayName: contextDisplayName } = useAuth();
  const { toast } = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();

  const roleLower = (role || '').toLowerCase();
  const posLower = (contextPosition || '').toLowerCase();

  const isAdmin = roleLower === 'admin' || 
                  roleLower === 'super_admin' || 
                  roleLower === 'superadmin' || 
                  posLower.includes('super admin') || 
                  posLower.includes('admin');

  // State form
  const [displayName, setDisplayName]       = useState('');
  const [originalDisplayName, setOriginalDisplayName] = useState(''); // untuk deteksi rename
  const [userEmail, setUserEmail]           = useState('');
  const [userPosition, setUserPosition]     = useState('Guru Tahfidz');
  const [userPhoneNumber, setUserPhoneNumber] = useState('');
  const [niy, setNiy]                       = useState('');
  const [userInstitution, setUserInstitution] = useState('MTA');
  const [newPassword, setNewPassword]       = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [loading, setLoading]               = useState(false);
  const [dataLoading, setDataLoading]       = useState(true);

  // ── Muat data profil dari Firebase ──────────────────
  useEffect(() => {
    const loadProfile = async () => {
      if (!currentUser) return;
      setDataLoading(true);
      try {
        let nama        = currentUser.displayName || '';
        let niyVal      = '';
        let phone       = '';
        let position    = '';
        let institution = '';

        // 1. Firestore: koleksi 'users' (sumber utama profil)
        const firestoreUser = await getUserProfile(currentUser.uid);
        if (firestoreUser) {
          const d = firestoreUser as any;
          if (d.displayName || d.name) nama = d.displayName || d.name;
          if (d.niy) niyVal = d.niy;
          if (d.phoneNumber || d.no_hp) phone = d.phoneNumber || d.no_hp;
          if (d.position || d.jabatan) position = d.position || d.jabatan;
          if (d.institution || d.lembaga) institution = d.institution || d.lembaga;
        }

        // 2. Fallback: Cari jabatan dari staf Cloudflare D1 HANYA jika position/nama belum terisi
        if (!position || !nama || nama === 'Pengguna Baru' || !niyVal || !phone) {
          try {
            const emailLower = (currentUser.email || '').toLowerCase();
            const staffData: any = await staffApi.get(emailLower).catch(() => null);
            if (staffData) {
              const staffPos = staffData.position || '';
              if (!position && staffPos) position = staffPos;
              const staffInst = staffData.institution || '';
              if (!institution && staffInst) institution = staffInst;
              const staffName = staffData.name || '';
              if ((!nama || nama === 'Pengguna Baru') && staffName) nama = staffName;
              if (!niyVal && staffData.niy) niyVal = String(staffData.niy);
              const staffPhone = staffData.phoneNumber || '';
              if (!phone && staffPhone) phone = String(staffPhone);
            }
          } catch (authStaffErr) {
            console.warn('Gagal membaca data staf D1:', authStaffErr);
          }
        }

        const emailFallback = getFallbackName(currentUser.email);
        if (!nama || nama === 'Pengguna Baru' || nama === 'Wali Santri') {
          nama = emailFallback;
        }

        setDisplayName(nama);
        setOriginalDisplayName(nama); // simpan nama asli untuk deteksi perubahan
        setUserEmail(currentUser.email || '');
        setNiy(niyVal);
        setUserPhoneNumber(phone);
        // Jika position dari loadProfile masih 'Admin'/kosong, gunakan contextPosition dari AuthContext
        // yang sudah benar karena AuthContext membaca authorizedStaff dengan hak sistem
        const defaultPositions = ['', 'Admin', 'Pengguna', 'Guru Tahfidz', 'MTA', 'user', 'viewer'];
        const finalPosition = (!position || defaultPositions.includes(position))
          ? (contextPosition || position || 'Guru Tahfidz')
          : position;
        setUserPosition(finalPosition);
        setUserInstitution(institution || contextInstitution || 'MTA');
      } catch (err) {
        console.error('Gagal memuat profil:', err);
        toast({ title: 'Gagal memuat profil', description: 'Silakan coba lagi.', variant: 'destructive' });
      } finally {
        setDataLoading(false);
      }
    };
    loadProfile();
  }, [currentUser]);

  // ── Simpan profil ke Firebase ────────────────────────
  const handleSimpan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    // Validasi wajib
    if (!displayName.trim()) {
      toast({ title: 'Nama wajib diisi!', variant: 'destructive' }); return;
    }
    if (!userPhoneNumber.trim()) {
      toast({ title: 'No. HP wajib diisi!', variant: 'destructive' }); return;
    }
    if (!niy.trim()) {
      toast({ title: 'NIY wajib diisi!', variant: 'destructive' }); return;
    }

    // Validasi email
    const cleanNewEmail = userEmail.trim().toLowerCase();
    const currentEmailLower = (currentUser.email || '').trim().toLowerCase();
    const isEmailChanged = cleanNewEmail !== '' && cleanNewEmail !== currentEmailLower;

    if (!cleanNewEmail) {
      toast({ title: 'Email wajib diisi!', variant: 'destructive' }); return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanNewEmail)) {
      toast({ title: 'Format email tidak valid!', description: 'Pastikan email ditulis dengan benar (contoh: user@gmail.com).', variant: 'destructive' }); return;
    }

    // Validasi password saat ini jika email berubah
    if (isEmailChanged && !currentPassword) {
      toast({ title: 'Password saat ini wajib diisi!', description: 'Diperlukan untuk memverifikasi perubahan email demi keamanan akun Anda.', variant: 'destructive' }); return;
    }

    // Validasi password jika diisi
    if (newPassword || confirmPassword) {
      if (!currentPassword) {
        toast({ title: 'Password saat ini wajib diisi untuk mengubah password!', variant: 'destructive' }); return;
      }
      if (newPassword !== confirmPassword) {
        toast({ title: 'Password tidak cocok!', variant: 'destructive' }); return;
      }
      if (newPassword.length < 6) {
        toast({ title: 'Password minimal 6 karakter!', variant: 'destructive' }); return;
      }
    }

    setLoading(true);
    try {
      // 1. Re-authenticate dan update password / email di Firebase Auth (jika diisi / email berubah)
      if (newPassword || isEmailChanged) {
        const credential = EmailAuthProvider.credential(currentUser.email!, currentPassword);
        await reauthenticateWithCredential(currentUser, credential);

        if (newPassword) {
          await updatePassword(currentUser, newPassword);
          toast({ title: 'Password berhasil diperbarui!', variant: 'default' });
        }

        if (isEmailChanged) {
          try {
            await updateEmail(currentUser, cleanNewEmail);
            toast({ title: 'Email akun berhasil diperbarui!', variant: 'default' });
          } catch (authEmailErr: any) {
            if (
              authEmailErr.code === 'auth/operation-not-allowed' ||
              authEmailErr.code === 'auth/requires-recent-login' ||
              authEmailErr.message?.includes('verify')
            ) {
              await verifyBeforeUpdateEmail(currentUser, cleanNewEmail);
              toast({
                title: 'Tautan Verifikasi Dikirim',
                description: `Tautan konfirmasi telah dikirim ke ${cleanNewEmail}. Silakan klik tautan untuk mengaktifkan email baru.`,
                duration: 7000,
              });
            } else {
              throw authEmailErr;
            }
          }
        }
      }

      // 2. Update displayName di Firebase Auth
      await updateProfile(currentUser, { displayName });

      // 3. Data yang akan disimpan
      const profileData: any = {
        email: cleanNewEmail,
        displayName: displayName.trim(),
        name: displayName.trim(),
        phoneNumber: userPhoneNumber.trim(),
        no_hp: userPhoneNumber.trim(),
        niy: niy.trim(),
        position: userPosition,
        jabatan: userPosition,
        institution: userInstitution,
        lembaga: userInstitution,
        updatedAt: new Date().toISOString(),
      };

      // 4. Simpan ke Firestore
      await upsertUserProfile(currentUser.uid, profileData);

      // 5. Sinkron ke data staf Cloudflare D1 (satu-satunya datastore staf)
      try {
        const allStaff = await staffApi.list();
        const syncPayload = {
          email: cleanNewEmail,
          name: displayName.trim(),
          phoneNumber: userPhoneNumber.trim(),
          niy: niy.trim(),
          position: userPosition,
          institution: userInstitution
        };
        const targets = allStaff.filter((s: any) =>
          (s.email || '').toLowerCase().trim() === currentEmailLower || s.authUid === currentUser.uid
        );
        for (const target of targets) {
          await staffApi.update(target.id, syncPayload);
        }
        if (targets.length > 0) invalidateStaffCache();
      } catch (staffSyncErr: any) {
        console.warn('Gagal sinkronisasi profil ke data staf D1:', staffSyncErr.message);
      }

      toast({ title: 'Profil berhasil disimpan!', description: 'Perubahan telah tersimpan.', variant: 'success' });
      setOriginalDisplayName(displayName.trim());
      setNewPassword('');
      setConfirmPassword('');
      setCurrentPassword('');

      // 6. Cascade rename: jika nama berubah, update guruHalaqah di semua data santri
      const oldName = originalDisplayName.trim();
      const newName = displayName.trim();
      if (oldName && newName && oldName !== newName) {
        // Cari semua kemungkinan format nama lama yang dipakai (dengan/tanpa prefix Ustadz/ah)
        const possibleOldNames = [
          oldName,
          `Ustadz ${oldName}`,
          `Ustadzah ${oldName}`,
        ];
        // Format nama baru (gunakan nama baru saja, tanpa prefix)
        // Ambil prefix dari salah satu nama lama yang cocok, lalu terapkan ke nama baru
        try {
          // 6a. Cascade update pembimbing pada registry halaqah (Cloudflare D1)
          const groupsList = await halaqahApi.list();
          const prefixUntuk = (currentTeacher: string, basis: string) => {
            if (basis.toLowerCase().startsWith('ustadzah ')) return `Ustadzah ${currentTeacher}`;
            if (basis.toLowerCase().startsWith('ustadz ')) return `Ustadz ${currentTeacher}`;
            return currentTeacher;
          };

          let renamedGroups = 0;
          for (const g of groupsList) {
            const currentTeacher = String(g.teacher || '').trim();
            if (!currentTeacher) continue;
            const cocok = possibleOldNames.some(pn => currentTeacher.toLowerCase() === pn.toLowerCase());
            if (!cocok) continue;
            await halaqahApi.ubah(g.id, { teacher: prefixUntuk(newName, currentTeacher) });
            renamedGroups++;
          }
          if (renamedGroups > 0) {
            console.log(`[Cascade Rename] Updated ${renamedGroups} halaqah groups.`);
          }

          // 6b. Cascade update students (Cloudflare D1)
          const studentsList = (await getStudents({ includeInactive: true })) as any[];
          const guruHalaqahGroups = new Map<string, string[]>();
          const affectedStudentIds: string[] = [];

          studentsList.forEach((sval: any) => {
            const sid = sval?.id;
            if (!sid || !sval?.guruHalaqah) return;
            const currentGH = String(sval.guruHalaqah).trim();
            // Periksa apakah nama lama cocok (dengan atau tanpa prefix)
            const matchedOldName = possibleOldNames.find(pn =>
              currentGH.toLowerCase() === pn.toLowerCase()
            );
            if (!matchedOldName) return;
            // Tentukan nama baru dengan mempertahankan prefix jika ada
            let updatedGH = newName;
            if (currentGH.toLowerCase().startsWith('ustadzah ')) {
              updatedGH = `Ustadzah ${newName}`;
            } else if (currentGH.toLowerCase().startsWith('ustadz ')) {
              updatedGH = `Ustadz ${newName}`;
            }
            affectedStudentIds.push(sid);
            const group = guruHalaqahGroups.get(updatedGH);
            if (group) group.push(sid);
            else guruHalaqahGroups.set(updatedGH, [sid]);
          });

          if (affectedStudentIds.length > 0) {
            for (const [updatedGH, ids] of guruHalaqahGroups) {
              await studentsApi.bulkPatch(ids, { guruHalaqah: updatedGH });
            }
            invalidateStudentCache();

            console.log(`[Cascade Rename] ${oldName} → ${newName}: ${affectedStudentIds.length} santri diperbarui.`);
            toast({
              title: '✅ Nama guru diperbarui',
              description: `${affectedStudentIds.length} data santri otomatis diperbarui ke nama baru.`,
              variant: 'default'
            });
          }
        } catch (cascadeErr: any) {
          console.warn('Cascade rename gagal (izin terbatas):', cascadeErr.message);
        }

        // Update nama asli untuk session ini
        setOriginalDisplayName(newName);
      }

      navigate('/home');
    } catch (err: any) {
      console.error('Gagal menyimpan profil:', err);
      let errMsg = err.message || 'Terjadi kesalahan.';
      if (err.code === 'auth/wrong-password') {
        errMsg = 'Password saat ini salah!';
      } else if (err.code === 'auth/invalid-credential') {
        errMsg = 'Password saat ini salah atau tidak valid.';
      }
      toast({ title: 'Gagal menyimpan', description: errMsg, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleKeluar = async () => {
    const lanjut = await confirm({
      title: 'Keluar dari sistem?',
      confirmLabel: 'Keluar',
      tone: 'danger',
    });
    if (lanjut) {
      await signOut(auth);
      navigate('/');
    }
  };

  // Inisial avatar
  const getInitials = () => {
    if (displayName) return displayName.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();
    return currentUser?.email ? currentUser.email.substring(0, 2).toUpperCase() : 'ST';
  };

  // ── Loading state ────────────────────────────────────
  if (!currentUser || dataLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center"
        style={{ background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)' }}>
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-full border-4 border-white border-t-transparent animate-spin" />
          <p className="text-white font-semibold text-sm">Memuat profil...</p>
        </div>
      </div>
    );
  }

  // ── Render ───────────────────────────────────────────
  return (
    <div
      className="min-h-screen w-full flex items-start justify-center p-4 md:p-8"
      style={{
        background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)',
        fontFamily: "'Outfit', 'Inter', sans-serif",
      }}
    >
      <div
        className="w-full max-w-[800px] my-6 rounded-[24px] p-6 md:p-10 shadow-2xl animate-in slide-in-from-bottom-5 duration-300"
        style={{
          background: 'rgba(255,255,255,0.97)',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(255,255,255,0.2)',
        }}
      >
        {/* ── Header Profil ── */}
        <div
          className="flex flex-col md:flex-row items-center gap-5 pb-6 mb-8"
          style={{ borderBottom: '2px solid #f1f5f9' }}
        >
          {/* Avatar */}
          <div
            className="w-20 h-20 rounded-[20px] text-white flex items-center justify-center text-3xl font-bold flex-shrink-0 select-none"
            style={{
              background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
              boxShadow: '0 10px 20px rgba(79,70,229,0.3)',
            }}
          >
            {getInitials()}
          </div>

          {/* Info */}
          <div className="text-center md:text-left flex-1">
            <h2 className="text-2xl font-bold m-0" style={{ color: '#1e1b4b' }}>
              {displayName || 'Memuat...'}
            </h2>
            <p className="text-sm mt-1 m-0" style={{ color: '#64748b' }}>
              {userInstitution} • {userPosition} • {currentUser.email}
            </p>
            {/* Badge tipe pengguna */}
            <span
              className="inline-flex items-center gap-1.5 mt-2 px-3 py-1 rounded-full text-xs font-semibold"
              style={{ background: '#ede9fe', color: '#6d28d9' }}
            >
              <i className="fas fa-user-tie text-xs" /> Staf / Guru
            </span>
          </div>
        </div>

        <form onSubmit={handleSimpan} className="space-y-8">
          {/* ── Seksi: Informasi Pribadi ── */}
          <div>
            <div
              className="text-base font-semibold pb-2 mb-5 flex items-center gap-2"
              style={{ color: '#4f46e5', borderBottom: '1px dashed #e2e8f0' }}
            >
              <i className="fas fa-user-tie" /> Informasi Pribadi Staf
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Nama Lengkap */}
              <div className="flex flex-col gap-2 md:col-span-2">
                <label className="text-sm font-semibold" style={{ color: '#334155' }}>
                  Nama Lengkap <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={e => setDisplayName(e.target.value)}
                  placeholder="Masukkan nama lengkap"
                  required
                  className="w-full border-2 rounded-[12px] p-3 text-[15px] bg-[#f8fafc] text-[#0f172a] focus:border-[#4f46e5] focus:bg-white focus:outline-none transition-all"
                  style={{ borderColor: '#e2e8f0' }}
                />
              </div>

              {/* No. HP */}
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold" style={{ color: '#334155' }}>
                  No. HP / WhatsApp <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  value={userPhoneNumber}
                  onChange={e => setUserPhoneNumber(e.target.value)}
                  placeholder="Contoh: 0812XXXXXXXX"
                  required
                  className="w-full border-2 rounded-[12px] p-3 text-[15px] bg-[#f8fafc] text-[#0f172a] focus:border-[#4f46e5] focus:bg-white focus:outline-none transition-all"
                  style={{ borderColor: '#e2e8f0' }}
                />
              </div>

              {/* NIY */}
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold" style={{ color: '#334155' }}>
                  NIY (Nomor Induk Yayasan) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={niy}
                  onChange={e => setNiy(e.target.value)}
                  placeholder="Masukkan NIY Anda"
                  required
                  className="w-full border-2 rounded-[12px] p-3 text-[15px] bg-[#f8fafc] text-[#0f172a] focus:border-[#4f46e5] focus:bg-white focus:outline-none transition-all"
                  style={{ borderColor: '#e2e8f0' }}
                />
              </div>

              {/* Jabatan */}
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold" style={{ color: '#334155' }}>Jabatan</label>
                <select
                  value={userPosition}
                  onChange={e => setUserPosition(e.target.value)}
                  disabled={true}
                  className="w-full border-2 rounded-[12px] p-3 text-[15px] cursor-not-allowed transition-all disabled:opacity-75"
                  style={{ background: '#e2e8f0', color: '#64748b', borderColor: '#e2e8f0' }}
                >
                  {(JABATAN_OPTIONS.includes(userPosition) ? JABATAN_OPTIONS : [...JABATAN_OPTIONS, userPosition].filter(Boolean)).map(j => (
                    <option key={j} value={j}>{j}</option>
                  ))}
                </select>
                <span className="text-[10px]" style={{ color: '#94a3b8' }}>
                  * Hubungi Admin untuk mengubah Jabatan Anda
                </span>
              </div>

              {/* Lembaga */}
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold" style={{ color: '#334155' }}>Lembaga</label>
                <select
                  value={userInstitution}
                  onChange={e => setUserInstitution(e.target.value)}
                  disabled={true}
                  className="w-full border-2 rounded-[12px] p-3 text-[15px] cursor-not-allowed transition-all disabled:opacity-75"
                  style={{ background: '#e2e8f0', color: '#64748b', borderColor: '#e2e8f0' }}
                >
                  {LEMBAGA_OPTIONS.map(l => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
                <span className="text-[10px]" style={{ color: '#94a3b8' }}>
                  * Hubungi Admin untuk mengubah Lembaga Anda
                </span>
              </div>

              {/* Email / Username */}
              <div className="flex flex-col gap-2 md:col-span-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-semibold" style={{ color: '#334155' }}>
                    Email / Akun Login <span className="text-red-500">*</span>
                  </label>
                  {userEmail.trim().toLowerCase() !== (currentUser.email || '').trim().toLowerCase() && (
                    <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                      Email diubah (wajib isi Password Saat Ini)
                    </span>
                  )}
                </div>
                <input
                  type="email"
                  value={userEmail}
                  onChange={e => setUserEmail(e.target.value)}
                  placeholder="Masukkan alamat email aktif"
                  required
                  className="w-full border-2 rounded-[12px] p-3 text-[15px] bg-[#f8fafc] text-[#0f172a] focus:border-[#4f46e5] focus:bg-white focus:outline-none transition-all"
                  style={{ borderColor: '#e2e8f0' }}
                />
                <span className="text-xs flex items-center gap-1.5" style={{ color: '#64748b' }}>
                  <i className="fas fa-shield-alt text-indigo-500" />
                  Alamat email login akun. Jika Anda mengubah email, wajib masukkan <strong>Password Saat Ini</strong> di bawah untuk verifikasi keamanan.
                </span>
              </div>
            </div>
          </div>

          {/* ── Seksi: Ganti Password ── */}
          <div>
            <div
              className="text-base font-semibold pb-2 mb-5 flex items-center gap-2"
              style={{ color: '#4f46e5', borderBottom: '1px dashed #e2e8f0' }}
            >
              <i className="fas fa-key" /> Ganti Password (Opsional)
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Password Saat Ini */}
              <div className="flex flex-col gap-2 md:col-span-2">
                <label className="text-sm font-semibold" style={{ color: '#334155' }}>Password Saat Ini</label>
                <div className="relative flex items-center">
                  <input
                    type={showCurrentPassword ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={e => setCurrentPassword(e.target.value)}
                    placeholder="Masukkan password saat ini untuk keamanan"
                    autoComplete="current-password"
                    className="w-full border-2 rounded-[12px] p-3 pr-12 text-[15px] bg-[#f8fafc] text-[#0f172a] focus:border-[#4f46e5] focus:bg-white focus:outline-none transition-all"
                    style={{ borderColor: '#e2e8f0' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword(v => !v)}
                    className="absolute right-4 text-[#64748b] hover:text-[#4f46e5] transition-colors"
                  >
                    <i className={showCurrentPassword ? 'far fa-eye-slash' : 'far fa-eye'} />
                  </button>
                </div>
              </div>

              {/* Password Baru */}
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold" style={{ color: '#334155' }}>Password Baru</label>
                <div className="relative flex items-center">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    autoComplete="new-password"
                    className="w-full border-2 rounded-[12px] p-3 pr-12 text-[15px] bg-[#f8fafc] text-[#0f172a] focus:border-[#4f46e5] focus:bg-white focus:outline-none transition-all"
                    style={{ borderColor: '#e2e8f0' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(v => !v)}
                    className="absolute right-4 text-[#64748b] hover:text-[#4f46e5] transition-colors"
                  >
                    <i className={showNewPassword ? 'far fa-eye-slash' : 'far fa-eye'} />
                  </button>
                </div>
              </div>

              {/* Konfirmasi Password */}
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold" style={{ color: '#334155' }}>Konfirmasi Password Baru</label>
                <div className="relative flex items-center">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    placeholder="Ketik ulang password baru"
                    autoComplete="new-password"
                    className="w-full border-2 rounded-[12px] p-3 pr-12 text-[15px] bg-[#f8fafc] text-[#0f172a] focus:border-[#4f46e5] focus:bg-white focus:outline-none transition-all"
                    style={{ borderColor: '#e2e8f0' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(v => !v)}
                    className="absolute right-4 text-[#64748b] hover:text-[#4f46e5] transition-colors"
                  >
                    <i className={showConfirmPassword ? 'far fa-eye-slash' : 'far fa-eye'} />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* ── Tombol Aksi ── */}
          <div
            className="flex flex-col sm:flex-row justify-end items-center gap-3 pt-6"
            style={{ borderTop: '2px solid #f1f5f9' }}
          >
            {/* Kembali */}
            <button
              type="button"
              onClick={() => navigate('/home')}
              className="w-full sm:w-auto px-7 py-3 rounded-[12px] text-sm font-semibold flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
              style={{ background: '#f1f5f9', color: '#475569' }}
            >
              <i className="fas fa-arrow-left" /> Kembali
            </button>

            {/* Keluar */}
            <button
              type="button"
              onClick={handleKeluar}
              className="w-full sm:w-auto px-7 py-3 rounded-[12px] text-sm font-semibold text-white flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
              style={{ background: '#ef4444', boxShadow: '0 8px 20px rgba(239,68,68,0.25)' }}
            >
              <i className="fas fa-sign-out-alt" /> Keluar
            </button>

            {/* Simpan */}
            <button
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto px-7 py-3 rounded-[12px] text-sm font-semibold text-white flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
              style={{
                background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
                boxShadow: '0 8px 20px rgba(79,70,229,0.25)',
              }}
            >
              {loading ? (
                <>
                  <span className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Menyimpan...
                </>
              ) : (
                <>
                  <i className="fas fa-save" /> Simpan Profil
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ProfilePage;
