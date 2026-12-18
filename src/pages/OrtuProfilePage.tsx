import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { updateProfile, updatePassword, updateEmail, verifyBeforeUpdateEmail, signOut, EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { updateStudentD1 } from '@/services/studentSyncService';
import { pelanggaranApi, attendanceApi } from '@/services/sipaksaApi';
import { getStudents } from '@/services/globalStudentCache';
import { auth } from '@/firebase-config';
import { formatInstitution } from '@/lib/utils';
import { resolveEffectiveRole } from '@/lib/authRole';
import { emailAkunUntukWali } from '@/lib/waliEmailTampilan';
import { siswaTertaut, susunKunciTertaut } from '@/utils/santriLink';
import { formatTanggalLahirTampilan, maskTanggalLahir, tanggalLahirKeIso, tanggalLahirLengkap } from '@/utils/tanggalLahirInput';
import {
  User, Phone, Mail, GraduationCap, Home,
  Edit2, LogOut, Shield, Pencil, Save, ArrowLeft, Eye, EyeOff, Key,
  Lock, UserPlus, MapPin, Calendar, CheckCircle2, AlertCircle, X
} from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { GoogleAuthService } from '@/services/googleAuthService';
import { getUserProfile, upsertUserProfile } from '@/services/userProfileService';

// =====================================================
// PROFIL WALI SANTRI - SIPAKSA
// Data tersimpan di Firebase (Firestore + Realtime DB)
// =====================================================

interface ChildData {
  id: string;
  nama: string;
  id_santri?: string;
  gender?: string;
  jenisKelamin?: string;
  tingkat?: string;
  kelas?: string;
  dormitory?: string;
  points?: number;
  guruHalaqah?: string;
  nis?: string;
  noTes?: string;
  nisn?: string;
  tempatLahir?: string;
  tanggalLahir?: string;
  nik?: string;
  alamat?: string;
  namaAyah?: string;
  namaIbu?: string;
  hpOrtu?: string;
  emailOrtu?: string;
  angkatan?: string;
  status?: string;
  sekolahAsal?: string;
}

const emailBerubahDariAkun = (editEmail: string, emailTampilan: string, emailAkun?: string | null): boolean => {
  const baru = editEmail.trim().toLowerCase();
  if (!baru) return false;
  return baru !== emailTampilan.trim().toLowerCase()
    && baru !== (emailAkun || '').trim().toLowerCase();
};

const cleanPhoneNumber = (phone: any): string => {
  if (!phone) return '';
  let str = String(phone).trim().replace(/[\s\-\(\)\+]/g, '');
  if (str.startsWith('62')) {
    str = '0' + str.slice(2);
  }
  return str;
};

const cleanKelas = (kelasStr?: string): string => {
  if (!kelasStr) return '-';
  return `Kelas ${kelasStr.replace(/^(kelas\s*)+/i, '').trim()}`;
};

const formatGender = (gender?: string): string => {
  if (!gender) return '—';
  const g = gender.toUpperCase().trim();
  if (g === 'L' || g.includes('LAKI')) return 'Laki-laki';
  if (g === 'P' || g.includes('PEREMPUAN')) return 'Perempuan';
  return gender;
};

const formatTTL = (tempat?: string, tanggal?: string): string => {
  if (!tempat && !tanggal) return '—';
  let tglFormatted = '';
  if (tanggal) {
    try {
      const d = new Date(tanggal);
      if (!isNaN(d.getTime())) {
        tglFormatted = d.toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        });
      } else {
        tglFormatted = tanggal;
      }
    } catch {
      tglFormatted = tanggal;
    }
  }

  if (tempat && tglFormatted) return `${tempat}, ${tglFormatted}`;
  return tempat || tglFormatted || '—';
};

const getBadgeColor = (tingkat?: string) => {
  const inst = formatInstitution(tingkat);
  if (inst === 'SDITA')  return { bg: '#e74c3c', text: '#fff' };
  if (inst === 'SMPITA') return { bg: '#27ae60', text: '#fff' };
  if (inst === 'SMAITA') return { bg: '#2980b9', text: '#fff' };
  if (inst === 'MTA')    return { bg: '#8e44ad', text: '#fff' };
  return { bg: '#7f8c8d', text: '#fff' };
};

type ViewMode = 'profil' | 'edit';

const OrtuProfilePage: React.FC = () => {
  const { currentUser, role, linkedSantriId, linkedSantriIds, loading: authLoading } = useAuth();
  const navigate        = useNavigate();
  const { toast }       = useToast();
  const confirm         = useConfirm();

  useEffect(() => {
    if (authLoading) return;
    const isStaffRole = !!role && role !== 'ortu' && role !== 'user' && role !== 'guest';
    const hasLinkedSantri = Boolean(linkedSantriId) || (Array.isArray(linkedSantriIds) && linkedSantriIds.length > 0);
    if (isStaffRole && !hasLinkedSantri) {
      navigate('/profile', { replace: true });
    }
  }, [authLoading, role, linkedSantriId, linkedSantriIds, navigate]);

  // ── State ──
  const [viewMode, setViewMode]           = useState<ViewMode>('profil');
  const [userData, setUserData]           = useState<any>(null);
  const [childrenList, setChildrenList]   = useState<ChildData[]>([]);
  const [loadingData, setLoadingData]     = useState(true);

  // Form edit akun
  const [editNama, setEditNama]           = useState('');
  const [editPhone, setEditPhone]         = useState('');
  const [editEmail, setEditEmail]         = useState('');

  const [newPassword, setNewPassword]     = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [showNewPwd, setShowNewPwd]       = useState(false);
  const [showConfPwd, setShowConfPwd]     = useState(false);
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [saving, setSaving]               = useState(false);

  // ── State Edit Data Anak ──
  const [isChildModalOpen, setIsChildModalOpen] = useState(false);
  const [selectedChild, setSelectedChild]       = useState<ChildData | null>(null);
  const [childNama, setChildNama]               = useState('');
  const [childJenisKelamin, setChildJenisKelamin] = useState('L');
  const [childNis, setChildNis]                 = useState('');
  const [childNisn, setChildNisn]               = useState('');
  const [childTingkat, setChildTingkat]         = useState('');
  const [childKelas, setChildKelas]             = useState('');
  const [childDormitory, setChildDormitory]     = useState('');
  const [childGuruHalaqah, setChildGuruHalaqah] = useState('');
  const [childTempatLahir, setChildTempatLahir]   = useState('');
  const [childTanggalLahir, setChildTanggalLahir] = useState('');
  const [childNik, setChildNik]                 = useState('');
  const [childAlamat, setChildAlamat]           = useState('');
  const [childNamaAyah, setChildNamaAyah]       = useState('');
  const [childNamaIbu, setChildNamaIbu]         = useState('');
  const [childHpOrtu, setChildHpOrtu]           = useState('');
  const [childAngkatan, setChildAngkatan]       = useState('');
  const [childStatus, setChildStatus]           = useState('Aktif');
  const [savingChild, setSavingChild]           = useState(false);

  // ── State Tambah / Tautkan Anak Baru ──
  const [showAddChildModal, setShowAddChildModal] = useState(false);
  const [addLembaga, setAddLembaga]             = useState<'MTA' | 'SDITA' | 'SMPITA' | 'SMAITA'>('SMPITA');
  const [addNis, setAddNis]                     = useState('');
  const [addDob, setAddDob]                     = useState('');
  const [addingChildLoading, setAddingChildLoading] = useState(false);
  const [addChildError, setAddChildError]       = useState('');

  const handleOpenChildModal = (child: ChildData) => {
    setSelectedChild(child);
    setChildNama(child.nama || '');
    setChildJenisKelamin(child.jenisKelamin || child.gender || 'L');
    setChildNis(child.nis || '');
    setChildNisn(child.nisn || '');
    setChildTingkat(child.tingkat || '');
    setChildKelas(child.kelas || '');
    setChildDormitory(child.dormitory || '');
    setChildGuruHalaqah(child.guruHalaqah || '');
    setChildTempatLahir(child.tempatLahir || '');
    setChildTanggalLahir(formatTanggalLahirTampilan(child.tanggalLahir || ''));
    setChildNik(child.nik || '');
    setChildAlamat(child.alamat || '');
    setChildNamaAyah(child.namaAyah || '');
    setChildNamaIbu(child.namaIbu || '');
    setChildHpOrtu(child.hpOrtu || '');
    setChildAngkatan(child.angkatan || '');
    setChildStatus(child.status || 'Aktif');
    setIsChildModalOpen(true);
  };

  const handleSimpanChild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChild) return;

    if (!childNama.trim()) {
      toast({ title: 'Nama santri wajib diisi!', variant: 'destructive' });
      return;
    }

    const tanggalAsli = (selectedChild.tanggalLahir || '').trim();
    const teksTanggal = childTanggalLahir.trim();
    let tanggalLahirIso = tanggalAsli;
    if (!teksTanggal) {
      tanggalLahirIso = '';
    } else if (tanggalLahirLengkap(teksTanggal)) {
      tanggalLahirIso = tanggalLahirKeIso(teksTanggal);
    } else if (teksTanggal !== formatTanggalLahirTampilan(tanggalAsli)) {
      toast({
        title: 'Format tanggal lahir belum sesuai',
        description: 'Gunakan urutan hari/bulan/tahun, mis. 13/10/2000.',
        variant: 'destructive',
      });
      return;
    }

    setSavingChild(true);
    try {
      const childId = selectedChild.id;
      const originalName = selectedChild.nama;
      const newName = childNama.trim();

      // Payload pembaruan data biodata santri. Field `nik` hanya dikirim bila
      // diisi/diubah: Worker meredaksi NIK dari jalur baca wali, jadi mengirim
      // `nik: null` setiap kali simpan akan menghapus NIK asli di D1.
      const nikAsli = (selectedChild.nik || '').trim();
      const payload: any = {
        nama:         newName,
        jenisKelamin: childJenisKelamin || 'L',
        tempatLahir:  childTempatLahir.trim() || null,
        tanggalLahir: tanggalLahirIso || null,
        alamat:       childAlamat.trim() || null,
        namaAyah:     childNamaAyah.trim() || null,
        namaIbu:      childNamaIbu.trim() || null,
        hpOrtu:       childHpOrtu.trim() || null,
      };
      if (childNik.trim()) payload.nik = childNik.trim();
      else if (nikAsli) payload.nik = null;

      // Simpan ke Cloudflare D1 (satu-satunya datastore santri)
      const tersimpan = await updateStudentD1(childId, payload);
      if (!tersimpan) {
        toast({
          title: 'Gagal menyimpan perubahan',
          description: 'Perubahan biodata santri tidak tersimpan. Periksa koneksi lalu coba lagi.',
          variant: 'destructive',
        });
        return;
      }

      // Riwayat pelanggaran menyimpan nama santri di kolomnya sendiri, jadi baris
      // milik anak ini diganti namanya agar laporan harian/mingguan cocok lagi.
      if (originalName !== newName) {
        try {
          const rows = await pelanggaranApi.listAll({ student_id: childId });
          for (const row of rows) {
            if (row.namaSantri && row.namaSantri !== newName) {
              await pelanggaranApi.update(row.id, { namaSantri: newName });
            }
          }
        } catch (renameErr) {
          console.warn('Gagal memperbarui nama pada riwayat pelanggaran:', renameErr);
        }
      }

      // Riwayat absensi (D1) juga menyimpan nama santri di kolom sendiri — baris
      // milik anak ini diganti namanya agar laporan kehadiran tetap cocok. Dua sumber
      // ditelusuri (student_id dan nama lama) karena sebagian baris warisan memakai
      // student_id kosong atau bentuk id yang berbeda.
      if (originalName !== newName) {
        try {
          const [byId, byName] = await Promise.all([
            attendanceApi.list({ student_id: childId, limit: 500 }).catch(() => [] as any[]),
            attendanceApi.list({ nama: originalName, limit: 500 }).catch(() => [] as any[]),
          ]);
          const seen = new Set<string>();
          for (const row of [...byId, ...byName] as any[]) {
            if (!row?.id || seen.has(row.id)) continue;
            seen.add(row.id);
            if (row.namaSantri === originalName) {
              await attendanceApi.update(row.id, { namaSantri: newName } as any);
            }
          }
        } catch (renameErr) {
          console.warn('Gagal memperbarui nama pada riwayat absensi:', renameErr);
        }
      }

      toast({ title: 'Biodata santri berhasil diperbarui!', variant: 'success' });
      setIsChildModalOpen(false);

      // Update local children list state
      setChildrenList(prev => prev.map(c => c.id === childId ? {
        ...c,
        nama:         newName,
        jenisKelamin: childJenisKelamin,
        gender:       childJenisKelamin,
        tempatLahir:  childTempatLahir.trim(),
        tanggalLahir: tanggalLahirIso,
        nik:          childNik.trim(),
        alamat:       childAlamat.trim(),
        namaAyah:     childNamaAyah.trim(),
        namaIbu:      childNamaIbu.trim(),
        hpOrtu:       childHpOrtu.trim(),
      } : c));

    } catch (err: any) {
      console.error('Gagal memperbarui profil anak:', err);
      toast({ title: 'Gagal menyimpan perubahan', description: err.message || 'Terjadi kesalahan.', variant: 'destructive' });
    } finally {
      setSavingChild(false);
    }
  };

  const handleAddChild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setAddingChildLoading(true);
    setAddChildError('');

    try {
      const result = await GoogleAuthService.verifyAndLinkStudent(currentUser, {
        lembaga: addLembaga,
        nis: addNis,
        tanggalLahir: addDob,
      });

      if (result.success) {
        toast({
          title: "Berhasil Menautkan Santri!",
          description: result.message,
          variant: "success",
        });
        setShowAddChildModal(false);
        setAddNis('');
        setAddDob('');
      } else {
        setAddChildError(result.message);
      }
    } catch (err: any) {
      setAddChildError(err.message || 'Gagal menautkan data santri.');
    } finally {
      setAddingChildLoading(false);
    }
  };

  // ── Muat data dari Firebase (one-time fetch) ──────────────────────────
  useEffect(() => {
    if (!currentUser) return;
    setLoadingData(true);

    let isMounted = true;

    const loadParentProfile = async () => {
      try {
        const uData: any = await getUserProfile(currentUser.uid) || {};

        // Sumber profil tunggal: Cloudflare D1 lewat userProfileService
        // ( Firestore `users` dihentikan 2026-10-11 — datanya sudah dimigrasi lossless).
        const fsData: any = uData;

        // Helper function ekstraksi array IDs
        const extractIds = (data: any): string[] => {
          if (!data) return [];
          let raw: any[] = [];
          if (Array.isArray(data.santriIds)) raw = data.santriIds;
          else if (data.santriIds && typeof data.santriIds === 'object') raw = Object.values(data.santriIds);
          else if (data.santriId) raw = [data.santriId];
          return raw.map(id => String(id).trim()).filter(id => id.length > 0);
        };

        // Gabungkan ID santri dari RTDB dan Firestore (jangan biarkan salah satu menimpa hingga hilang)
        const rtdbIds = extractIds(uData);
        const fsIds = extractIds(fsData);
        let ids = Array.from(new Set([...rtdbIds, ...fsIds]));

        // Merge data profil
        const mergedUser = { ...uData, ...fsData, santriIds: ids };
        if (isMounted) {
          setUserData(mergedUser);
          setEditNama(mergedUser.displayName || currentUser.displayName || '');
          setEditPhone(mergedUser.phoneNumber || mergedUser.phone || mergedUser.no_hp || '');
          setEditEmail(currentUser.email || mergedUser.email || '');
        }

        // Cari nomor HP orang tua untuk auto-discovery santri bersaudara
        const parentPhone = cleanPhoneNumber(
          mergedUser.phoneNumber || mergedUser.phone || mergedUser.no_hp ||
          (currentUser.email?.endsWith('@ortu.icentre.id') ? currentUser.email.split('@')[0] : '')
        );

        const allStudentsList = await getStudents(true);
        if (allStudentsList && allStudentsList.length > 0) {
          const allStudents: Record<string, any> = {};
          allStudentsList.forEach(s => { allStudents[s.id] = s; });

          // Jika nomor HP orang tua terdeteksi, periksa semua santri yang memiliki no HP sama
          if (parentPhone && parentPhone.startsWith('08') && parentPhone.length >= 10) {
            for (const [sid, s] of Object.entries(allStudents) as [string, any][]) {
              if (s && s.hpOrtu) {
                const sNumbers = String(s.hpOrtu).split(/[\/ ,;]/).map(cleanPhoneNumber).filter(n => n.startsWith('08'));
                if (sNumbers.includes(parentPhone) && !ids.includes(sid)) {
                  ids.push(sid);
                }
              }
            }
          }

          // Fallback: jika ids masih kosong dan login via NIK (@ortu.icentre.id),
          // cari santri berdasarkan field `nik` di data students
          if (ids.length === 0 && currentUser.email?.endsWith('@ortu.icentre.id')) {
            const emailPrefix = currentUser.email.split('@')[0];
            const isNikBased = emailPrefix && !emailPrefix.startsWith('08') && /^\d{10,20}$/.test(emailPrefix);
            if (isNikBased) {
              for (const [sid, s] of Object.entries(allStudents) as [string, any][]) {
                if (s.nik && String(s.nik).trim() === emailPrefix && !ids.includes(sid)) {
                  ids.push(sid);
                }
              }
            }
          }

          // Kunci profil bisa berupa students.id kanonik, `nis_*`, NIK, NIS, atau
          // id_santri bertitik. Resolusi kedua sisi dengan aturan yang sama seperti
          // gerbang baca Worker; kunci yang tidak punya baris santri tidak pernah
          // dirender sebagai kartu kosong "Santri", dan dua kunci untuk anak yang
          // sama tidak tampil dobel.
          let tautan = siswaTertaut(ids, allStudentsList);

          // Akun wali: GET /api/students sudah dibatasi Worker ke anak tertaut,
          // jadi daftar itu dipakai apa adanya — kunci warisan atau NIK yang
          // diredaksi dari bacaan wali tetap menemukan anaknya, sedangkan kunci
          // yang tidak punya baris santri tetap tidak ikut.
          const akunWali = role === 'ortu' || role === 'user';
          if (akunWali) {
            const sudah = new Set(tautan.map(s => String(s.id)));
            tautan = [...tautan, ...allStudentsList.filter(s => !sudah.has(String(s.id)))];
          }

          // Simpan kembali dalam bentuk kanonik agar kunci mentah tidak terus
          // menghasilkan kartu hantu pada kunjungan berikutnya.
          if (tautan.length > 0) {
            const kanonik = susunKunciTertaut(ids, tautan);
            const berubah = kanonik.length !== ids.length
              || kanonik.some((id, idx) => id !== ids[idx]);
            if (berubah) {
              try {
                await upsertUserProfile(currentUser.uid, { santriIds: kanonik, santriId: kanonik[0] || null });
              } catch (syncErr) {
                console.warn('Gagal sinkronisasi santriIds baru:', syncErr);
              }
            }
          }

          // Bentuk daftar santri lengkap sesuai atribut Database Santri
          const fetched: ChildData[] = tautan.map(s => ({
            id:           String(s.id),
            nama:         s.nama || 'Santri',
            id_santri:    s.id_santri || '',
            gender:       s.jenisKelamin || '',
            jenisKelamin: s.jenisKelamin || '',
            tingkat:      s.tingkat || s.lembaga || '',
            kelas:        s.kelas || '',
            dormitory:    s.dormitory || '',
            points:       s.points || 0,
            guruHalaqah:  s.guruHalaqah || '',
            nis:          s.nis || '',
            noTes:        s.noTes || '',
            nisn:         s.nisn || '',
            tempatLahir:  s.tempatLahir || '',
            tanggalLahir: s.tanggalLahir || '',
            nik:          s.nik ? String(s.nik) : '',
            alamat:       s.alamat || '',
            namaAyah:     s.namaAyah || '',
            namaIbu:      s.namaIbu || '',
            hpOrtu:       s.hpOrtu || '',
            emailOrtu:    s.emailOrtu || '',
            angkatan:     s.angkatan || '',
            status:       s.status || 'Aktif',
            sekolahAsal:  '',
          }));

          if (isMounted) setChildrenList(fetched);
        } else if (isMounted) {
          setChildrenList([]);
        }
      } catch (err) {
        console.warn('Gagal mengambil data santri:', err);
      } finally {
        if (isMounted) setLoadingData(false);
      }
    };

    loadParentProfile();
    return () => {
      isMounted = false;
    };
  }, [currentUser, role]);

  // ── Simpan perubahan profil akun ──────────────────────────
  const handleSimpan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    if (!editNama.trim()) {
      toast({ title: 'Nama wajib diisi!', variant: 'destructive' }); return;
    }
    if (!editPhone.trim()) {
      toast({ title: 'No. HP wajib diisi!', variant: 'destructive' }); return;
    }

    // Validasi email
    const cleanNewEmail = editEmail.trim().toLowerCase();
    const currentEmailLower = (currentUser.email || '').trim().toLowerCase();
    const emailTampilanLower = emailTampilan.trim().toLowerCase();
    const isEmailChanged = cleanNewEmail !== ''
      && cleanNewEmail !== currentEmailLower
      && cleanNewEmail !== emailTampilanLower;
    const emailProfil = isEmailChanged ? cleanNewEmail : (currentUser.email || cleanNewEmail);

    if (!cleanNewEmail && emailTampilanLower) {
      toast({ title: 'Email wajib diisi!', variant: 'destructive' }); return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (cleanNewEmail && !emailRegex.test(cleanNewEmail)) {
      toast({ title: 'Format email tidak valid!', description: 'Pastikan email ditulis dengan benar (contoh: nama@gmail.com).', variant: 'destructive' }); return;
    }

    if (isEmailChanged && !currentPassword) {
      toast({ title: 'Password saat ini wajib diisi!', description: 'Diperlukan untuk memverifikasi perubahan email demi keamanan akun Anda.', variant: 'destructive' }); return;
    }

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

    setSaving(true);
    try {
      // 1. Re-authenticate dan update password / email jika diisi / diubah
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
                description: `Tautan konfirmasi telah dikirim ke ${cleanNewEmail}. Silakan klik tautan untuk mengaktifkan email baru Anda.`,
                duration: 7000,
              });
            } else {
              throw authEmailErr;
            }
          }
        }
      }

      // 2. Update displayName di Firebase Auth
      await updateProfile(currentUser, { displayName: editNama });

      // 3. Data yang disimpan. Peran dihitung dari profil tersimpan: akun ganda
      // (staf sekaligus wali) tidak boleh diturunkan menjadi wali-saja hanya karena
      // halaman ini disimpan.
      const peran = resolveEffectiveRole({
        email:       emailProfil,
        role:        userData?.role,
        roles:       userData?.roles,
        position:    userData?.position,
        positions:   userData?.positions,
        santriId:    userData?.santriId,
        santriIds:   userData?.santriIds,
      });

      const profileData: any = {
        email:       emailProfil,
        displayName: editNama,
        phoneNumber: editPhone,
        role:        peran.role,
        roles:       peran.roles,
        position:    peran.position || 'Wali Santri',
        updatedAt:   new Date().toISOString(),
      };

      // 4. Simpan ke Firestore
      await upsertUserProfile(currentUser.uid, profileData);

      toast({ title: 'Profil berhasil disimpan!', description: 'Perubahan akun telah tersimpan.', variant: 'success' });
      setNewPassword('');
      setConfirmPassword('');
      setCurrentPassword('');
      setViewMode('profil');
    } catch (err: any) {
      console.error('Gagal menyimpan:', err);
      let errMsg = err.message || 'Terjadi kesalahan.';
      if (err.code === 'auth/wrong-password') {
        errMsg = 'Password saat ini salah!';
      } else if (err.code === 'auth/invalid-credential') {
        errMsg = 'Password saat ini salah atau tidak valid.';
      }
      toast({ title: 'Gagal menyimpan', description: errMsg, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleKeluar = async () => {
    const ok = await confirm({
      title: 'Keluar dari aplikasi?',
      description: 'Anda akan keluar dari akun ini dan kembali ke halaman masuk.',
      confirmLabel: 'Keluar',
      tone: 'danger',
    });
    if (!ok) return;
    await signOut(auth);
    navigate('/');
  };

  const displayName = editNama || currentUser?.displayName || userData?.displayName || 'Wali Santri';
  const emailTampilan = emailAkunUntukWali({
    emailAkun: currentUser?.email || '',
    emailOrtu: childrenList.map(c => c.emailOrtu),
  });
  const emailDiubah = emailBerubahDariAkun(editEmail, emailTampilan, currentUser?.email);
  const phone       = editPhone || userData?.phoneNumber || userData?.phone || '';

  // ── Loading ──
  if (!currentUser || loadingData) {
    return (
      <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #1a6b3a 0%, #27ae60 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center', color: '#fff' }}>
          <div style={{ width: 40, height: 40, border: '4px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 12px' }} />
          <div style={{ fontWeight: 600 }}>Memuat profil...</div>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  // ══════════════════════════════════════════════════════
  // ── RENDER: MODE EDIT AKUN ──
  // ══════════════════════════════════════════════════════
  if (viewMode === 'edit') {
    return (
      <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #1a6b3a 0%, #27ae60 100%)', padding: '16px', display: 'flex', alignItems: 'flex-start', justifyContent: 'center' }}>
        <div style={{ width: '100%', maxWidth: 500, marginTop: 16, marginBottom: 32, background: 'hsl(var(--card))', borderRadius: 20, padding: 28, border: '1px solid hsl(var(--border))', boxShadow: '0 20px 40px rgba(0,0,0,0.2)' }}>
          {/* Header Edit */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24, paddingBottom: 16, borderBottom: '2px solid hsl(var(--border))' }}>
            <div style={{ width: 52, height: 52, borderRadius: 14, background: 'linear-gradient(135deg, #27ae60, #1a6b3a)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <User size={26} color="#fff" />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 18, color: 'hsl(var(--foreground))' }}>Edit Profil Akun</div>
              <div style={{ fontSize: 13, color: 'hsl(var(--primary))', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 5, marginTop: 2 }}>
                <Shield size={13} /> Wali Santri
              </div>
            </div>
          </div>

          <form onSubmit={handleSimpan} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Nama */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 13, fontWeight: 700, color: 'hsl(var(--foreground))' }}>
                Nama Lengkap Wali Santri <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <input
                type="text"
                value={editNama}
                onChange={e => setEditNama(e.target.value)}
                placeholder="Masukkan nama lengkap"
                required
                style={{ border: '2px solid hsl(var(--border))', borderRadius: 12, padding: '11px 14px', fontSize: 15, background: 'hsl(var(--muted) / 0.5)', color: 'hsl(var(--foreground))', outline: 'none' }}
              />
            </div>

            {/* No. HP */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 13, fontWeight: 700, color: 'hsl(var(--foreground))' }}>
                No. HP / WhatsApp <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <input
                type="tel"
                value={editPhone}
                onChange={e => setEditPhone(e.target.value)}
                placeholder="Contoh: 0812XXXXXXXX"
                required
                style={{ border: '2px solid hsl(var(--border))', borderRadius: 12, padding: '11px 14px', fontSize: 15, background: 'hsl(var(--muted) / 0.5)', color: 'hsl(var(--foreground))', outline: 'none' }}
              />
            </div>

            {/* Email */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label style={{ fontSize: 13, fontWeight: 700, color: 'hsl(var(--foreground))' }}>
                  Email / Akun Login {emailTampilan && <span style={{ color: '#ef4444' }}>*</span>}
                </label>
                {emailDiubah && (
                  <span
                    className="bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30"
                    style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 10 }}
                  >
                    Email diubah (wajib isi Password Saat Ini)
                  </span>
                )}
              </div>
              <input
                type="email"
                value={editEmail}
                onChange={e => setEditEmail(e.target.value)}
                placeholder="Masukkan email aktif"
                required={Boolean(emailTampilan)}
                style={{ border: '2px solid hsl(var(--border))', borderRadius: 12, padding: '11px 14px', fontSize: 15, background: 'hsl(var(--muted) / 0.5)', color: 'hsl(var(--foreground))', outline: 'none' }}
              />
              <span style={{ fontSize: 11, color: 'hsl(var(--muted-foreground))', display: 'flex', alignItems: 'center', gap: 4 }}>
                <Shield size={12} className="text-emerald-600 dark:text-emerald-400" />{' '}
                {emailTampilan
                  ? 'Masukkan password saat ini di bawah jika Anda mengubah alamat email.'
                  : 'Isi email aktif Anda bila ingin mengganti alamat login akun ini.'}
              </span>
            </div>

            {/* Ganti Password */}
            <div style={{ borderTop: '1px dashed hsl(var(--primary) / 0.4)', paddingTop: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="text-emerald-700 dark:text-emerald-400" style={{ fontSize: 14, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Key size={15} /> Ganti Password (Opsional)
              </div>

              {/* Password Saat Ini */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{ fontSize: 13, fontWeight: 700, color: 'hsl(var(--foreground))' }}>Password Saat Ini</label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input
                    type={showCurrentPwd ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={e => setCurrentPassword(e.target.value)}
                    placeholder="Masukkan password saat ini"
                    autoComplete="current-password"
                    style={{ width: '100%', border: '2px solid hsl(var(--border))', borderRadius: 12, padding: '11px 44px 11px 14px', fontSize: 15, background: 'hsl(var(--muted) / 0.5)', color: 'hsl(var(--foreground))', outline: 'none', boxSizing: 'border-box' }}
                  />
                  <button type="button" onClick={() => setShowCurrentPwd(v => !v)}
                    style={{ position: 'absolute', right: 14, background: 'none', border: 'none', cursor: 'pointer', color: 'hsl(var(--muted-foreground))', display: 'flex' }}>
                    {showCurrentPwd ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {/* Password Baru */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{ fontSize: 13, fontWeight: 700, color: 'hsl(var(--foreground))' }}>Password Baru</label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input
                    type={showNewPwd ? 'text' : 'password'}
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    autoComplete="new-password"
                    style={{ width: '100%', border: '2px solid hsl(var(--border))', borderRadius: 12, padding: '11px 44px 11px 14px', fontSize: 15, background: 'hsl(var(--muted) / 0.5)', color: 'hsl(var(--foreground))', outline: 'none', boxSizing: 'border-box' }}
                  />
                  <button type="button" onClick={() => setShowNewPwd(v => !v)}
                    style={{ position: 'absolute', right: 14, background: 'none', border: 'none', cursor: 'pointer', color: 'hsl(var(--muted-foreground))', display: 'flex' }}>
                    {showNewPwd ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {/* Konfirmasi Password */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{ fontSize: 13, fontWeight: 700, color: 'hsl(var(--foreground))' }}>Konfirmasi Password Baru</label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input
                    type={showConfPwd ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    placeholder="Ketik ulang password baru"
                    autoComplete="new-password"
                    style={{ width: '100%', border: '2px solid hsl(var(--border))', borderRadius: 12, padding: '11px 44px 11px 14px', fontSize: 15, background: 'hsl(var(--muted) / 0.5)', color: 'hsl(var(--foreground))', outline: 'none', boxSizing: 'border-box' }}
                  />
                  <button type="button" onClick={() => setShowConfPwd(v => !v)}
                    style={{ position: 'absolute', right: 14, background: 'none', border: 'none', cursor: 'pointer', color: 'hsl(var(--muted-foreground))', display: 'flex' }}>
                    {showConfPwd ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
            </div>

            {/* Tombol */}
            <div style={{ display: 'flex', gap: 10, paddingTop: 8 }}>
              <button
                type="button"
                onClick={() => setViewMode('profil')}
                style={{ flex: 1, padding: '12px', borderRadius: 12, border: 'none', background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))', fontWeight: 700, fontSize: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
              >
                <ArrowLeft size={16} /> Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                style={{ flex: 2, padding: '12px', borderRadius: 12, border: 'none', background: 'linear-gradient(135deg, #27ae60, #1a6b3a)', color: '#fff', fontWeight: 700, fontSize: 14, cursor: saving ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, opacity: saving ? 0.7 : 1 }}
              >
                {saving ? (
                  <><span style={{ width: 16, height: 16, border: '2px solid rgba(255,255,255,0.4)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 0.8s linear infinite', display: 'inline-block' }} /> Menyimpan...</>
                ) : (
                  <><Save size={16} /> Simpan Perubahan</>
                )}
              </button>
            </div>
          </form>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  // ══════════════════════════════════════════════════════
  // ── RENDER: MODE PROFIL (default) ──
  // ══════════════════════════════════════════════════════
  return (
    <div style={{ minHeight: '100vh', background: 'hsl(var(--background))', paddingBottom: 80 }}>
      {/* Header hijau */}
      <div style={{ background: 'linear-gradient(135deg, #1a6b3a 0%, #27ae60 100%)', padding: '20px 16px 60px', position: 'relative' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img
              src="/logo_ict.png"
              alt="iCentre"
              style={{ width: 36, height: 36, borderRadius: 8, objectFit: 'cover' }}
              onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
            />
            <div>
              <div style={{ color: '#fff', fontWeight: 700, fontSize: 16 }}>SIPAKSA</div>
              <div style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12 }}>Profil Wali Santri</div>
            </div>
          </div>
          <button
            onClick={handleKeluar}
            style={{ background: '#e74c3c', border: 'none', borderRadius: 20, padding: '7px 16px', color: '#fff', fontWeight: 700, fontSize: 13, display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}
          >
            <LogOut size={14} /> KELUAR
          </button>
        </div>
      </div>

      {/* Avatar Card */}
      <div style={{ margin: '-40px 16px 0', position: 'relative', zIndex: 10 }}>
        <div style={{ background: 'hsl(var(--card))', borderRadius: 16, padding: 20, border: '1px solid hsl(var(--border))', boxShadow: '0 4px 20px rgba(0,0,0,0.1)', display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'linear-gradient(135deg, #27ae60, #1a6b3a)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: 24, fontWeight: 700, color: '#fff' }}>
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 17, color: 'hsl(var(--foreground))', lineHeight: 1.3, wordBreak: 'break-word' }}>{displayName}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
              <Shield size={13} className="text-emerald-600 dark:text-emerald-400" />
              <span style={{ fontSize: 13, color: 'hsl(var(--primary))', fontWeight: 600 }}>
                Wali Santri
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Info Akun */}
      <div style={{ margin: '16px 16px 0' }}>
        <div style={{ background: 'hsl(var(--card))', borderRadius: 16, overflow: 'hidden', border: '1px solid hsl(var(--border))', boxShadow: '0 2px 10px rgba(0,0,0,0.06)' }}>
          {/* Email */}
          <div style={{ padding: '14px 16px', borderBottom: '1px solid hsl(var(--border))', display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="bg-emerald-50 dark:bg-emerald-500/10" style={{ width: 36, height: 36, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Mail size={16} className="text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'hsl(var(--muted-foreground))', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>Email Akun</div>
              <div style={{ fontSize: 14, color: 'hsl(var(--foreground))', marginTop: 2, wordBreak: 'break-all' }}>{emailTampilan || '—'}</div>
            </div>
          </div>

          {/* No. HP */}
          <div style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="bg-emerald-50 dark:bg-emerald-500/10" style={{ width: 36, height: 36, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Phone size={16} className="text-emerald-600 dark:text-emerald-400" />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 11, color: 'hsl(var(--muted-foreground))', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>No. HP / WhatsApp</div>
              <div style={{ fontSize: 14, color: 'hsl(var(--foreground))', marginTop: 2 }}>
                {phone
                  ? phone.replace(/(\d{4})(\d+)(\d{4})/, (_, a, b, c) => `${a}${'x'.repeat(b.length)}${c}`)
                  : '—'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Santri yang Terhubung */}
      <div style={{ margin: '16px 16px 0' }}>
        <div style={{ background: 'hsl(var(--card))', borderRadius: 16, overflow: 'hidden', border: '1px solid hsl(var(--border))', boxShadow: '0 2px 10px rgba(0,0,0,0.06)' }}>
          {/* Judul seksi + Tombol Tautkan Anak Lain */}
          <div style={{ padding: '14px 16px', borderBottom: '1px solid hsl(var(--border))', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <GraduationCap size={20} className="text-emerald-600 dark:text-emerald-400" />
              <span className="text-emerald-700 dark:text-emerald-400" style={{ fontWeight: 800, fontSize: 14, letterSpacing: 0.3 }}>
                SANTRI YANG TERHUBUNG {childrenList.length > 0 && `(${childrenList.length})`}
              </span>
            </div>

            <button
              onClick={() => {
                setAddChildError('');
                setShowAddChildModal(true);
              }}
              className="bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 transition-colors"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 12px',
                borderRadius: 10,
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <UserPlus size={14} /> + Tautkan Anak Lain
            </button>
          </div>

          {loadingData ? (
            <div style={{ padding: '24px 16px', textAlign: 'center', color: 'hsl(var(--muted-foreground))' }}>
              <div style={{ width: 32, height: 32, border: '3px solid hsl(var(--border))', borderTopColor: 'hsl(var(--primary))', borderRadius: '50%', margin: '0 auto 8px', animation: 'spin 0.8s linear infinite' }} />
              Memuat data santri...
            </div>
          ) : childrenList.length === 0 ? (
            <div style={{ padding: '32px 16px', textAlign: 'center', color: 'hsl(var(--muted-foreground))' }}>
              <GraduationCap size={40} className="text-muted-foreground/40" style={{ margin: '0 auto 12px', display: 'block' }} />
              <div style={{ fontWeight: 600, marginBottom: 4 }}>Belum ada santri terhubung</div>
              <div style={{ fontSize: 13, marginBottom: 12 }}>Gunakan tombol di atas untuk menautkan data ananda santri</div>
            </div>
          ) : (
            childrenList.map((child, idx) => {
              const badge = getBadgeColor(child.tingkat);
              const inst  = formatInstitution(child.tingkat);
              return (
                <div key={child.id} style={{ borderBottom: idx < childrenList.length - 1 ? '8px solid hsl(var(--muted) / 0.5)' : 'none', padding: 16 }}>
                  {/* Header Card Santri */}
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                    <div style={{ flex: 1, minWidth: 200 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontWeight: 800, fontSize: 17, color: 'hsl(var(--foreground))' }}>{child.nama}</span>
                        <button
                          onClick={() => handleOpenChildModal(child)}
                          className="bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 transition-colors"
                          style={{ padding: '3px 8px', borderRadius: 8, fontSize: 11, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                          title="Edit Biodata Santri"
                        >
                          <Pencil size={11} /> Edit Data
                        </button>
                      </div>
                      <div style={{ fontSize: 12, color: 'hsl(var(--muted-foreground))', marginTop: 3 }}>
                        <span>{cleanKelas(child.kelas)}</span>
                        <span style={{ margin: '0 5px' }}>•</span>
                        <span>{child.dormitory && child.dormitory !== '-' ? child.dormitory : 'Non Asrama'}</span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {inst && (
                        <div style={{ background: badge.bg, color: badge.text, padding: '4px 12px', borderRadius: 20, fontSize: 11, fontWeight: 800, letterSpacing: 0.5, flexShrink: 0 }}>
                          {inst}
                        </div>
                      )}
                      <div style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))', padding: '4px 10px', borderRadius: 20, fontSize: 11, fontWeight: 700 }}>
                        {child.status || 'Aktif'}
                      </div>
                    </div>
                  </div>

                  {/* TABEL BIODATA SANTRI - Menyamakan format resmi Database Santri */}
                  <div style={{ overflowX: 'auto', borderRadius: 12, border: '1px solid hsl(var(--border))', background: 'hsl(var(--card))' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                      <thead>
                        <tr style={{ background: 'hsl(var(--muted) / 0.5)', borderBottom: '1px solid hsl(var(--border))', color: 'hsl(var(--muted-foreground))', fontWeight: 700, textAlign: 'left' }}>
                          <th style={{ padding: '8px 10px', width: 34, textAlign: 'center', borderRight: '1px solid hsl(var(--border))' }}>No</th>
                          <th style={{ padding: '8px 12px', width: '38%', borderRight: '1px solid hsl(var(--border))' }}>Data Identitas</th>
                          <th style={{ padding: '8px 12px' }}>Keterangan / Isian</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr style={{ borderBottom: '1px solid hsl(var(--border))' }}>
                          <td style={{ padding: '7px 10px', textAlign: 'center', color: 'hsl(var(--muted-foreground))', fontWeight: 600, borderRight: '1px solid hsl(var(--border))' }}>1.</td>
                          <td style={{ padding: '7px 12px', fontWeight: 700, color: 'hsl(var(--foreground))', borderRight: '1px solid hsl(var(--border))' }}>Nama Lengkap Santri</td>
                          <td style={{ padding: '7px 12px', fontWeight: 800, color: 'hsl(var(--foreground))' }}>{child.nama}</td>
                        </tr>
                        <tr style={{ borderBottom: '1px solid hsl(var(--border))' }}>
                          <td style={{ padding: '7px 10px', textAlign: 'center', color: 'hsl(var(--muted-foreground))', fontWeight: 600, borderRight: '1px solid hsl(var(--border))' }}>2.</td>
                          <td style={{ padding: '7px 12px', fontWeight: 600, color: 'hsl(var(--foreground))', borderRight: '1px solid hsl(var(--border))' }}>Nomor Induk Siswa Nasional (NISN)</td>
                          <td style={{ padding: '7px 12px', fontFamily: 'monospace', fontWeight: 700, color: 'hsl(var(--foreground))' }}>{child.nisn || '—'}</td>
                        </tr>
                        <tr style={{ borderBottom: '1px solid hsl(var(--border))' }}>
                          <td style={{ padding: '7px 10px', textAlign: 'center', color: 'hsl(var(--muted-foreground))', fontWeight: 600, borderRight: '1px solid hsl(var(--border))' }}>3.</td>
                          <td style={{ padding: '7px 12px', fontWeight: 600, color: 'hsl(var(--foreground))', borderRight: '1px solid hsl(var(--border))' }}>Nomor Induk Santri (NIS)</td>
                          <td style={{ padding: '7px 12px', fontFamily: 'monospace', fontWeight: 700, color: 'hsl(var(--foreground))' }}>{child.nis || '—'}</td>
                        </tr>
                        <tr style={{ borderBottom: '1px solid hsl(var(--border))' }}>
                          <td style={{ padding: '7px 10px', textAlign: 'center', color: 'hsl(var(--muted-foreground))', fontWeight: 600, borderRight: '1px solid hsl(var(--border))' }}>4.</td>
                          <td style={{ padding: '7px 12px', fontWeight: 600, color: 'hsl(var(--foreground))', borderRight: '1px solid hsl(var(--border))' }}>Nomor Induk Kependudukan (NIK)</td>
                          <td style={{ padding: '7px 12px', fontFamily: 'monospace', fontWeight: 700, color: 'hsl(var(--foreground))' }}>{child.nik || '—'}</td>
                        </tr>
                        <tr style={{ borderBottom: '1px solid hsl(var(--border))' }}>
                          <td style={{ padding: '7px 10px', textAlign: 'center', color: 'hsl(var(--muted-foreground))', fontWeight: 600, borderRight: '1px solid hsl(var(--border))' }}>5.</td>
                          <td style={{ padding: '7px 12px', fontWeight: 600, color: 'hsl(var(--foreground))', borderRight: '1px solid hsl(var(--border))' }}>Jenis Kelamin</td>
                          <td style={{ padding: '7px 12px', color: 'hsl(var(--foreground))', fontWeight: 600 }}>
                            {formatGender(child.jenisKelamin || child.gender)}
                          </td>
                        </tr>
                        <tr style={{ borderBottom: '1px solid hsl(var(--border))' }}>
                          <td style={{ padding: '7px 10px', textAlign: 'center', color: 'hsl(var(--muted-foreground))', fontWeight: 600, borderRight: '1px solid hsl(var(--border))' }}>6.</td>
                          <td style={{ padding: '7px 12px', fontWeight: 600, color: 'hsl(var(--foreground))', borderRight: '1px solid hsl(var(--border))' }}>Tempat, Tanggal Lahir</td>
                          <td style={{ padding: '7px 12px', color: 'hsl(var(--foreground))', fontWeight: 600 }}>{formatTTL(child.tempatLahir, child.tanggalLahir)}</td>
                        </tr>
                        <tr style={{ borderBottom: '1px solid hsl(var(--border))' }}>
                          <td style={{ padding: '7px 10px', textAlign: 'center', color: 'hsl(var(--muted-foreground))', fontWeight: 600, borderRight: '1px solid hsl(var(--border))' }}>7.</td>
                          <td style={{ padding: '7px 12px', fontWeight: 600, color: 'hsl(var(--foreground))', borderRight: '1px solid hsl(var(--border))' }}>Nama Orang Tua</td>
                          <td style={{ padding: '7px 12px', color: 'hsl(var(--foreground))', fontWeight: 600 }}>
                            {child.namaAyah ? <span>Ayah: <b>{child.namaAyah}</b></span> : null}
                            {child.namaAyah && child.namaIbu ? <span style={{ margin: '0 6px', color: 'hsl(var(--muted-foreground))' }}>|</span> : null}
                            {child.namaIbu ? <span>Ibu: <b>{child.namaIbu}</b></span> : null}
                            {!child.namaAyah && !child.namaIbu ? '—' : null}
                          </td>
                        </tr>
                        <tr style={{ borderBottom: '1px solid hsl(var(--border))' }}>
                          <td style={{ padding: '7px 10px', textAlign: 'center', color: 'hsl(var(--muted-foreground))', fontWeight: 600, borderRight: '1px solid hsl(var(--border))' }}>8.</td>
                          <td style={{ padding: '7px 12px', fontWeight: 600, color: 'hsl(var(--foreground))', borderRight: '1px solid hsl(var(--border))' }}>No. HP Orang Tua / WA</td>
                          <td style={{ padding: '7px 12px', color: 'hsl(var(--foreground))', fontWeight: 600 }}>{child.hpOrtu || '—'}</td>
                        </tr>
                        <tr style={{ borderBottom: '1px solid hsl(var(--border))' }}>
                          <td style={{ padding: '7px 10px', textAlign: 'center', color: 'hsl(var(--muted-foreground))', fontWeight: 600, borderRight: '1px solid hsl(var(--border))' }}>9.</td>
                          <td style={{ padding: '7px 12px', fontWeight: 600, color: 'hsl(var(--foreground))', borderRight: '1px solid hsl(var(--border))' }}>Guru Halaqah & Asrama</td>
                          <td style={{ padding: '7px 12px', color: 'hsl(var(--foreground))', fontWeight: 600 }}>
                            {child.guruHalaqah ? `Halaqah: ${child.guruHalaqah}` : '—'} • {child.dormitory && child.dormitory !== '-' ? child.dormitory : 'Non Asrama'}
                          </td>
                        </tr>
                        {child.angkatan && (
                          <tr style={{ borderBottom: '1px solid hsl(var(--border))' }}>
                            <td style={{ padding: '7px 10px', textAlign: 'center', color: 'hsl(var(--muted-foreground))', fontWeight: 600, borderRight: '1px solid hsl(var(--border))' }}>10.</td>
                            <td style={{ padding: '7px 12px', fontWeight: 600, color: 'hsl(var(--foreground))', borderRight: '1px solid hsl(var(--border))' }}>Angkatan</td>
                            <td style={{ padding: '7px 12px', color: 'hsl(var(--foreground))', fontWeight: 600 }}>{child.angkatan}</td>
                          </tr>
                        )}
                        <tr>
                          <td style={{ padding: '7px 10px', textAlign: 'center', color: 'hsl(var(--muted-foreground))', fontWeight: 600, borderRight: '1px solid hsl(var(--border))' }}>{child.angkatan ? '11.' : '10.'}</td>
                          <td style={{ padding: '7px 12px', fontWeight: 600, color: 'hsl(var(--foreground))', borderRight: '1px solid hsl(var(--border))' }}>Alamat Lengkap Rumah</td>
                          <td style={{ padding: '7px 12px', color: 'hsl(var(--foreground))', fontWeight: 500, lineHeight: 1.4 }}>{child.alamat || '—'}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Tombol Edit Profil Akun */}
      <div style={{ margin: '16px 16px 0' }}>
        <button
          onClick={() => {
            setEditNama(userData?.displayName || currentUser?.displayName || '');
            setEditPhone(userData?.phoneNumber || userData?.phone || userData?.no_hp || '');
            setEditEmail(emailTampilan);
            setNewPassword('');
            setConfirmPassword('');
            setCurrentPassword('');
            setViewMode('edit');
          }}
          className="bg-card border-2 border-emerald-600 dark:border-emerald-400 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 transition-colors"
          style={{ width: '100%', borderRadius: 12, padding: '14px 20px', fontWeight: 700, fontSize: 15, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'pointer' }}
        >
          <Edit2 size={16} /> Edit Profil Akun Wali Santri
        </button>
      </div>

      {/* Kembali ke Beranda */}
      <div style={{ margin: '10px 16px 0' }}>
        <button
          onClick={() => navigate('/ortu-dashboard')}
          style={{ width: '100%', background: 'transparent', border: 'none', padding: 10, color: 'hsl(var(--muted-foreground))', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
        >
          ← Kembali ke Beranda
        </button>
      </div>

      {/* ══════════════════════════════════════════════════════ */}
      {/* ── MODAL EDIT BIODATA SANTRI (PERSIS DATABASE SANTRI) ── */}
      {/* ══════════════════════════════════════════════════════ */}
      {isChildModalOpen && selectedChild && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '16px',
            backdropFilter: 'blur(4px)',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '560px',
              backgroundColor: 'hsl(var(--card))',
              borderRadius: '20px',
              padding: '24px',
              border: '1px solid hsl(var(--border))',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxSizing: 'border-box',
            }}
          >
            {/* Header Modal */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', borderBottom: '2px solid hsl(var(--border))', paddingBottom: '12px' }}>
              <div>
                <h3 style={{ fontSize: '18px', fontWeight: 800, color: 'hsl(var(--foreground))', margin: 0 }}>
                  Edit Data Santri
                </h3>
                <p style={{ fontSize: '12px', color: 'hsl(var(--muted-foreground))', margin: '3px 0 0' }}>
                  Formulir Pembaruan Data Identitas & Biodata Santri
                </p>
              </div>
              <button
                onClick={() => setIsChildModalOpen(false)}
                style={{ background: 'hsl(var(--muted))', border: 'none', width: 32, height: 32, borderRadius: '50%', fontSize: '16px', color: 'hsl(var(--muted-foreground))', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSimpanChild} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* ── BAGIAN 1: IDENTITAS UTAMA SANTRI ── */}
              <div style={{ background: 'hsl(var(--muted) / 0.5)', padding: '14px', borderRadius: '14px', border: '1px solid hsl(var(--border))' }}>
                <div className="text-emerald-700 dark:text-emerald-400" style={{ fontSize: '12px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: '12px', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>📌</span> Data Identitas Santri
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {/* Nama Lengkap */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <label style={{ fontSize: '12px', fontWeight: 700, color: 'hsl(var(--foreground))' }}>
                      Nama Lengkap Santri <span style={{ color: '#ef4444' }}>*</span>
                    </label>
                    <input
                      type="text"
                      value={childNama}
                      onChange={e => setChildNama(e.target.value)}
                      required
                      style={{ border: '2px solid hsl(var(--border))', borderRadius: '10px', padding: '9px 12px', fontSize: '14px', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))', outline: 'none' }}
                    />
                  </div>

                  {/* Jenis Kelamin & NIK */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: '10px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label style={{ fontSize: '12px', fontWeight: 700, color: 'hsl(var(--foreground))' }}>Jenis Kelamin</label>
                      <select
                        value={childJenisKelamin}
                        onChange={e => setChildJenisKelamin(e.target.value)}
                        style={{ border: '2px solid hsl(var(--border))', borderRadius: '10px', padding: '9px 12px', fontSize: '14px', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))', outline: 'none' }}
                      >
                        <option value="L">L (Laki-laki)</option>
                        <option value="P">P (Perempuan)</option>
                      </select>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label style={{ fontSize: '12px', fontWeight: 700, color: 'hsl(var(--foreground))' }}>NIK (16 Digit)</label>
                      <input
                        type="text"
                        value={childNik}
                        onChange={e => setChildNik(e.target.value)}
                        placeholder="Nomor Induk Kependudukan"
                        maxLength={16}
                        style={{ border: '2px solid hsl(var(--border))', borderRadius: '10px', padding: '9px 12px', fontSize: '14px', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))', outline: 'none' }}
                      />
                    </div>
                  </div>

                  {/* Tempat & Tanggal Lahir */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label style={{ fontSize: '12px', fontWeight: 700, color: 'hsl(var(--foreground))' }}>Tempat Lahir</label>
                      <input
                        type="text"
                        value={childTempatLahir}
                        onChange={e => setChildTempatLahir(e.target.value)}
                        placeholder="Kota / Kab. Lahir"
                        style={{ border: '2px solid hsl(var(--border))', borderRadius: '10px', padding: '9px 12px', fontSize: '14px', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))', outline: 'none' }}
                      />
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label style={{ fontSize: '12px', fontWeight: 700, color: 'hsl(var(--foreground))' }}>Tanggal Lahir</label>
                      <input
                        type="text"
                        value={childTanggalLahir}
                        onChange={e => setChildTanggalLahir(maskTanggalLahir(e.target.value))}
                        placeholder="hh/bb/tttt, contoh 13/10/2000"
                        style={{ border: '2px solid hsl(var(--border))', borderRadius: '10px', padding: '9px 12px', fontSize: '14px', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))', outline: 'none' }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* ── BAGIAN 2: DATA AKADEMIK & PONDOK (TERKUNCI TATA USAHA) ── */}
              <div style={{ background: 'hsl(var(--muted) / 0.5)', padding: '14px', borderRadius: '14px', border: '1px solid hsl(var(--border))' }}>
                <div style={{ fontSize: '12px', fontWeight: 800, color: 'hsl(var(--foreground))', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: '10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Lock size={13} className="text-muted-foreground" /> Data Akademik & Pondok
                  </span>
                  <span style={{ fontSize: '10px', color: 'hsl(var(--muted-foreground))', fontWeight: 600, textTransform: 'none' }}>
                    Dikelola Tata Usaha
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {/* NIS & NISN */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label style={{ fontSize: '11px', fontWeight: 700, color: 'hsl(var(--muted-foreground))' }}>NIS Santri</label>
                      <input
                        type="text"
                        value={childNis || '-'}
                        disabled
                        style={{ border: '1px solid hsl(var(--border))', borderRadius: '10px', padding: '8px 12px', fontSize: '13px', background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))', cursor: 'not-allowed', outline: 'none' }}
                      />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label style={{ fontSize: '11px', fontWeight: 700, color: 'hsl(var(--muted-foreground))' }}>NISN (Nasional)</label>
                      <input
                        type="text"
                        value={childNisn || '-'}
                        disabled
                        style={{ border: '1px solid hsl(var(--border))', borderRadius: '10px', padding: '8px 12px', fontSize: '13px', background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))', cursor: 'not-allowed', outline: 'none' }}
                      />
                    </div>
                  </div>

                  {/* Lembaga & Kelas */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label style={{ fontSize: '11px', fontWeight: 700, color: 'hsl(var(--muted-foreground))' }}>Lembaga</label>
                      <input
                        type="text"
                        value={formatInstitution(childTingkat) || '-'}
                        disabled
                        style={{ border: '1px solid hsl(var(--border))', borderRadius: '10px', padding: '8px 12px', fontSize: '13px', background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))', cursor: 'not-allowed', outline: 'none' }}
                      />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label style={{ fontSize: '11px', fontWeight: 700, color: 'hsl(var(--muted-foreground))' }}>Kelas</label>
                      <input
                        type="text"
                        value={cleanKelas(childKelas)}
                        disabled
                        style={{ border: '1px solid hsl(var(--border))', borderRadius: '10px', padding: '8px 12px', fontSize: '13px', background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))', cursor: 'not-allowed', outline: 'none' }}
                      />
                    </div>
                  </div>

                  {/* Asrama & Guru Halaqah */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label style={{ fontSize: '11px', fontWeight: 700, color: 'hsl(var(--muted-foreground))' }}>Status Asrama</label>
                      <input
                        type="text"
                        value={childDormitory || 'Non Asrama'}
                        disabled
                        style={{ border: '1px solid hsl(var(--border))', borderRadius: '10px', padding: '8px 12px', fontSize: '13px', background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))', cursor: 'not-allowed', outline: 'none' }}
                      />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label style={{ fontSize: '11px', fontWeight: 700, color: 'hsl(var(--muted-foreground))' }}>Guru Halaqah</label>
                      <input
                        type="text"
                        value={childGuruHalaqah || '-'}
                        disabled
                        style={{ border: '1px solid hsl(var(--border))', borderRadius: '10px', padding: '8px 12px', fontSize: '13px', background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))', cursor: 'not-allowed', outline: 'none' }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* ── BAGIAN 3: DATA ORANG TUA & KONTAK ── */}
              <div style={{ background: 'hsl(var(--muted) / 0.5)', padding: '14px', borderRadius: '14px', border: '1px solid hsl(var(--border))' }}>
                <div className="text-emerald-700 dark:text-emerald-400" style={{ fontSize: '12px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: '12px', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>👨‍👩‍👧</span> Data Orang Tua & Kontak
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {/* Nama Ayah & Ibu */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label style={{ fontSize: '12px', fontWeight: 700, color: 'hsl(var(--foreground))' }}>Nama Ayah</label>
                      <input
                        type="text"
                        value={childNamaAyah}
                        onChange={e => setChildNamaAyah(e.target.value)}
                        placeholder="Nama lengkap ayah"
                        style={{ border: '2px solid hsl(var(--border))', borderRadius: '10px', padding: '9px 12px', fontSize: '14px', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))', outline: 'none' }}
                      />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label style={{ fontSize: '12px', fontWeight: 700, color: 'hsl(var(--foreground))' }}>Nama Ibu</label>
                      <input
                        type="text"
                        value={childNamaIbu}
                        onChange={e => setChildNamaIbu(e.target.value)}
                        placeholder="Nama lengkap ibu"
                        style={{ border: '2px solid hsl(var(--border))', borderRadius: '10px', padding: '9px 12px', fontSize: '14px', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))', outline: 'none' }}
                      />
                    </div>
                  </div>

                  {/* No HP Orang Tua */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <label style={{ fontSize: '12px', fontWeight: 700, color: 'hsl(var(--foreground))' }}>No. HP Orang Tua / WhatsApp</label>
                    <input
                      type="tel"
                      value={childHpOrtu}
                      onChange={e => setChildHpOrtu(e.target.value)}
                      placeholder="Contoh: 0812xxxxxxxx"
                      style={{ border: '2px solid hsl(var(--border))', borderRadius: '10px', padding: '9px 12px', fontSize: '14px', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))', outline: 'none' }}
                    />
                  </div>

                  {/* Alamat Rumah */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <label style={{ fontSize: '12px', fontWeight: 700, color: 'hsl(var(--foreground))' }}>Alamat Lengkap Rumah</label>
                    <textarea
                      value={childAlamat}
                      onChange={e => setChildAlamat(e.target.value)}
                      placeholder="Masukkan alamat rumah lengkap tempat tinggal santri..."
                      rows={3}
                      style={{ border: '2px solid hsl(var(--border))', borderRadius: '10px', padding: '9px 12px', fontSize: '13px', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))', outline: 'none', resize: 'vertical', fontFamily: 'inherit' }}
                    />
                  </div>
                </div>
              </div>

              {/* Buttons */}
              <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
                <button
                  type="button"
                  onClick={() => setIsChildModalOpen(false)}
                  style={{ flex: 1, padding: '11px', borderRadius: '12px', border: 'none', background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))', fontWeight: 700, fontSize: '14px', cursor: 'pointer' }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingChild}
                  style={{ flex: 2, padding: '11px', borderRadius: '12px', border: 'none', background: 'linear-gradient(135deg, #27ae60, #1a6b3a)', color: '#fff', fontWeight: 700, fontSize: '14px', cursor: savingChild ? 'not-allowed' : 'pointer', opacity: savingChild ? 0.7 : 1 }}
                >
                  {savingChild ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════ */}
      {/* ── MODAL TAUTKAN ANAK LAIN ── */}
      {/* ══════════════════════════════════════════════════════ */}
      {showAddChildModal && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '16px',
            backdropFilter: 'blur(4px)',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '440px',
              backgroundColor: 'hsl(var(--card))',
              borderRadius: '20px',
              padding: '24px',
              border: '1px solid hsl(var(--border))',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)',
              boxSizing: 'border-box',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <h3 style={{ fontSize: '17px', fontWeight: 800, color: 'hsl(var(--foreground))', margin: 0 }}>
                  Tautkan Data Santri Lain
                </h3>
                <p style={{ fontSize: '12px', color: 'hsl(var(--muted-foreground))', margin: '3px 0 0' }}>
                  Hubungkan akun Anda dengan ananda santri lainnya
                </p>
              </div>
              <button
                onClick={() => setShowAddChildModal(false)}
                style={{ background: 'hsl(var(--muted))', border: 'none', width: 32, height: 32, borderRadius: '50%', fontSize: '16px', color: 'hsl(var(--muted-foreground))', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}
              >
                ✕
              </button>
            </div>

            {addChildError && (
              <div
                className="bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300"
                style={{ padding: '10px 12px', borderRadius: '10px', fontSize: '12px', fontWeight: 600, marginBottom: '14px', display: 'flex', alignItems: 'center', gap: 8 }}
              >
                <AlertCircle size={16} />
                <span>{addChildError}</span>
              </div>
            )}

            <form onSubmit={handleAddChild} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '12px', fontWeight: 700, color: 'hsl(var(--foreground))' }}>Lembaga Resmi</label>
                <select
                  value={addLembaga}
                  onChange={e => setAddLembaga(e.target.value as any)}
                  style={{ border: '2px solid hsl(var(--border))', borderRadius: '10px', padding: '9px 12px', fontSize: '14px', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))', outline: 'none' }}
                >
                  <option value="SDITA">SDITA (SD Islam Tahfizh Al-Qur'an At-Tauhid)</option>
                  <option value="SMPITA">SMPITA (SMP Islam Tahfizh Al-Qur'an At-Tauhid)</option>
                  <option value="SMAITA">SMAITA (SMA Islam Tahfizh Al-Qur'an At-Tauhid)</option>
                  <option value="MTA">MTA (Manzhumah Takhoshush Al-Qur'an At-Tauhid)</option>
                </select>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '12px', fontWeight: 700, color: 'hsl(var(--foreground))' }}>NIS Santri</label>
                <input
                  type="text"
                  value={addNis}
                  onChange={e => setAddNis(e.target.value)}
                  placeholder="Masukkan Nomor Induk Santri (NIS)"
                  required
                  style={{ border: '2px solid hsl(var(--border))', borderRadius: '10px', padding: '9px 12px', fontSize: '14px', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))', outline: 'none' }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '12px', fontWeight: 700, color: 'hsl(var(--foreground))' }}>Tanggal Lahir Santri</label>
                <input
                  type="text"
                  value={addDob}
                  onChange={e => setAddDob(e.target.value)}
                  placeholder="Contoh: 15-08-2012 atau 15 Agustus 2012"
                  required
                  style={{ border: '2px solid hsl(var(--border))', borderRadius: '10px', padding: '9px 12px', fontSize: '14px', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))', outline: 'none' }}
                />
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => setShowAddChildModal(false)}
                  style={{ flex: 1, padding: '10px', borderRadius: '10px', border: 'none', background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={addingChildLoading}
                  style={{ flex: 2, padding: '10px', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #27ae60, #1a6b3a)', color: '#fff', fontWeight: 700, fontSize: '13px', cursor: addingChildLoading ? 'not-allowed' : 'pointer' }}
                >
                  {addingChildLoading ? 'Memverifikasi...' : 'Verifikasi & Tautkan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
};

export default OrtuProfilePage;
