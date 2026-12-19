import React, { useState, useMemo, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertCircle, Upload, PlusCircle, Trash2, Search, Pencil, RefreshCw, Mail } from 'lucide-react';
import SyncHijrahModal from '@/components/SyncHijrahModal';
import GuruRosterManager from '@/components/admin/GuruRosterManager';
import StaffEmailMappingModal, { isDummyEmail } from '@/components/admin/StaffEmailMappingModal';
import { useToast } from '@/components/ui/use-toast';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import { isSameTeacher, stripTeacherPrefix } from '@/hooks/useStudentData';
import { punyaPenugasanHalaqah } from '@/utils/guruHalaqahOptions';
import { listUserProfiles, upsertUserProfile } from '@/services/userProfileService';
import { invalidateStaffCache, cleanTeacherPrefix } from '@/services/globalStaffCache';
import { getStudents, invalidateStudentCache } from '@/services/globalStudentCache';
import { halaqahApi, studentsApi, dormitoriesApi, staffApi } from '@/services/sipaksaApi';
import { ppakApi } from '@/services/d1/ppakApi';
import { updateStudentD1 } from '@/services/studentSyncService';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export const DEFAULT_DORMITORIES = [
  'Asrama Abu Bakar',
  'Asrama Umar',
  'Asrama Utsman',
  'Asrama Ali',
  'Asrama Said',
  'Asrama Sa\'ad',
  'Asrama Zaid',
  'Asrama Khadijah',
  'Asrama Aisyah',
  'Asrama Hafshah',
  'Non Asrama'
];
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { getRoleFromPosition } from '@/config/rolesConfig';

function withTimeout<T>(promise: Promise<T>, ms: number = 3000, fallback?: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback as T), ms)),
  ]);
}

interface HalaqahGroup {
  id: string;
  name: string;
  display: string;
  lembaga?: string;
  teacher?: string;
  /** ID baris registry D1 (`halaqah_groups`); tidak ada bila grup berasal dari sumber lain. */
  registryId?: string;
}

const detectGenderFromName = (name: string): 'Ikhwan' | 'Akhwat' => {
  if (!name) return 'Ikhwan';
  const n = name.toLowerCase();
  const akhwatKeywords = [
    'ustadzah', 'ustazah', 'ibu', 'nyonya', 'saudari', 'putri', 'fitri', 
    'siti', 'annisa', 'anisa', 'novia', 'lia', 'nur', 'indri', 'sari', 
    'lia', 'devi', 'dewi', 'ayu', 'retno', 'tri', 'wulandari', 'rahma', 
    'yulia', 'diana', 'indah', 'mega', 'rara', 'naysya', 'sheira', 'shelamita',
    'shofiyyah', 'suciana', 'tatik', 'tsaqifah', 'viliva', 'windi', 'yusiana',
    'zaskia', 'hasibuan', 'oktaviani', 'okvita', 'praninda', 'raisa', 'sapitri',
    'septianeri', 'hafizoh', 'lia', 'miranda', 'nafesa', 'nurhayati', 'ine'
  ];
  const isAkhwat = akhwatKeywords.some(keyword => n.includes(keyword));
  return isAkhwat ? 'Akhwat' : 'Ikhwan';
};

const StaffManagementPage = () => {
  const { toast } = useToast();
  const { authorizedStaffList, loadingAuthorizedStaff, refetchAuthorizedStaff } = useAuthorizedStaff();

  const [importMode, setImportMode] = useState<'manual' | 'bulk'>('manual');
  const [singleStaffEmail, setSingleStaffEmail] = useState('');
  const [singleStaffName, setSingleStaffName] = useState(''); // New state for name
  const [singleStaffPosition, setSingleStaffPosition] = useState('');
  const [singleStaffGender, setSingleStaffGender] = useState('Ikhwan'); // New state for gender
  const [singleStaffWhatsApp, setSingleStaffWhatsApp] = useState(''); // New state for WhatsApp
  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [staffSearchQuery, setStaffSearchQuery] = useState('');
  const [staffFilterType, setStaffFilterType] = useState<'all' | 'dummy' | 'valid'>('all');
  const [isSyncHijrahOpen, setIsSyncHijrahOpen] = useState(false);
  const [isEmailMappingOpen, setIsEmailMappingOpen] = useState(false);

  // Editing states
  const [editingStaff, setEditingStaff] = useState<any>(null);
  const [editEmail, setEditEmail] = useState('');
  const [editName, setEditName] = useState('');
  const [editPosition, setEditPosition] = useState('');
  const [editGender, setEditGender] = useState('Ikhwan');
  const [editWhatsApp, setEditWhatsApp] = useState('');
  const [editInstitution, setEditInstitution] = useState('PONDOK');
  const [isEditOpen, setIsEditOpen] = useState(false);

  const [singleStaffInstitution, setSingleStaffInstitution] = useState('PONDOK');

  // Option lists loaded from RTDB
  const [availableClasses, setAvailableClasses] = useState<string[]>([]);
  const [classLembagaMap, setClassLembagaMap] = useState<Record<string, string>>({});
  const [availableHalaqahGroups, setAvailableHalaqahGroups] = useState<HalaqahGroup[]>([]);
  const [availableDormitories, setAvailableDormitories] = useState<string[]>([]);
  const [availableInstitutions, setAvailableInstitutions] = useState<string[]>([]);

  // State penugasan form tambah manual
  const [singleStaffAssignedClass, setSingleStaffAssignedClass] = useState('');
  const [singleStaffAssignedLembaga, setSingleStaffAssignedLembaga] = useState('');
  const [singleStaffAssignedHalaqahIds, setSingleStaffAssignedHalaqahIds] = useState<string[]>([]);
  const [singleStaffAssignedDormitory, setSingleStaffAssignedDormitory] = useState('');

  // State penugasan form edit
  const [editAssignedClass, setEditAssignedClass] = useState('');
  const [editAssignedLembaga, setEditAssignedLembaga] = useState('');
  const [editAssignedHalaqahIds, setEditAssignedHalaqahIds] = useState<string[]>([]);
  const [editAssignedDormitory, setEditAssignedDormitory] = useState('');
  const [asramaAdminList, setAsramaAdminList] = useState<Array<{ id: string; name: string; musyrif?: string; code?: string }>>([]);

  // Daftar kelas statis per lembaga sebagai fallback (selalu tersedia meski belum ada siswa)
  const STATIC_CLASSES_BY_LEMBAGA: Record<string, string[]> = {
    'SMAITA': ['10A', '10B', '11A', '11B', '12A', '12B'],
    'SMPITA': ['7A', '7B', '7C', '8A', '8B', '8C', '9A', '9B', '9C'],
    'SDITA':  ['1A', '1B', '2A', '2B', '3A', '3B', '4A', '4B', '5A', '5B', '6A', '6B'],
    'MTA':    ['1', '2', '3', '4', '5', '6'],
  };

  // OPTIMIZED: Load option lists (sumber: Cloudflare D1 + cache santri)
  useEffect(() => {
    Promise.all([
      halaqahApi.list().catch(() => []),
      getStudents({ includeInactive: true }).catch(() => []),
      dormitoriesApi.list({ includeInactive: true }).catch(() => [])
    ]).then(([d1HalaqahList, cachedStudents, adminAsramaList]) => {
      // Process students for class/dorm options
      const classesSet = new Set<string>();
      const dormsSet = new Set<string>(DEFAULT_DORMITORIES);
      const mapping: Record<string, string> = {};
      const instSet = new Set<string>(['MTA', 'SDITA', 'SMPITA', 'SMAITA']);
      const staticKeys = new Set<string>();
      const adminAsramaItems: Array<{ id: string; name: string; musyrif?: string; code?: string }> = [];

      (adminAsramaList as any[]).forEach(item => {
        if (item && item.name) {
          const dormName = String(item.name).trim();
          if (dormName) {
            dormsSet.add(dormName);
            adminAsramaItems.push({
              id: item.id,
              name: dormName,
              musyrif: (item.musyrif || '').trim(),
              code: (item.code || '').trim()
            });
          }
        }
      });
      setAsramaAdminList(adminAsramaItems);

      Object.entries(STATIC_CLASSES_BY_LEMBAGA).forEach(([lembaga, kelasList]) => {
        (kelasList as string[]).forEach(k => {
          classesSet.add(k);
          mapping[k] = lembaga;
          staticKeys.add(k);
        });
      });

      const processStudentItem = (s: any) => {
        if (s.kelas) {
          const cleaned = s.kelas.trim();
          if (cleaned) {
            classesSet.add(cleaned);
            if (!staticKeys.has(cleaned)) {
              const rawLembaga = s.tingkat || s.Lembaga || s.Tingkat || s.institution || s.lembaga || '';
              const cleanedLembaga = rawLembaga.trim().toUpperCase();
              if (cleanedLembaga) {
                let normalizedLembaga = cleanedLembaga;
                if (cleanedLembaga === 'SMP' || cleanedLembaga === 'SMPITA') normalizedLembaga = 'SMPITA';
                else if (cleanedLembaga === 'SMA' || cleanedLembaga === 'SMAITA') normalizedLembaga = 'SMAITA';
                else if (cleanedLembaga === 'SD' || cleanedLembaga === 'SDIT' || cleanedLembaga === 'SDITA') normalizedLembaga = 'SDITA';
                mapping[cleaned] = normalizedLembaga;
              }
            }
          }
        }
        if (s.dormitory) {
          const cleaned = s.dormitory.trim();
          if (cleaned) dormsSet.add(cleaned);
        }
        const rawTingkat = s.tingkat || s.Lembaga || s.Tingkat || s.institution || s.lembaga || '';
        const cleanedTingkat = rawTingkat.trim().toUpperCase();
        if (cleanedTingkat) {
          let normalizedInst = cleanedTingkat;
          if (cleanedTingkat === 'SMP' || cleanedTingkat === 'SMPITA') normalizedInst = 'SMPITA';
          else if (cleanedTingkat === 'SMA' || cleanedTingkat === 'SMAITA') normalizedInst = 'SMAITA';
          else if (cleanedTingkat === 'SD' || cleanedTingkat === 'SDIT' || cleanedTingkat === 'SDITA') normalizedInst = 'SDITA';
          instSet.add(normalizedInst);
        }
      };

      if (Array.isArray(cachedStudents)) {
        cachedStudents.forEach(processStudentItem);
      }

      const customInstOrder = ['MTA', 'SDITA', 'SMPITA', 'SMAITA'];
      const sortedInst = Array.from(instSet).sort((a, b) => {
        const ia = customInstOrder.indexOf(a);
        const ib = customInstOrder.indexOf(b);
        if (ia === -1 && ib === -1) return a.localeCompare(b);
        if (ia === -1) return 1;
        if (ib === -1) return -1;
        return ia - ib;
      });

      setClassLembagaMap(mapping);
      setAvailableClasses(Array.from(classesSet).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })));
      setAvailableDormitories(Array.from(dormsSet).sort());
      setAvailableInstitutions(sortedInst);

      // Process halaqah groups
      const halaqahMap = new Map<string, HalaqahGroup>();

      // 1. From Cloudflare D1 registry (halaqah_groups)
      (d1HalaqahList || []).forEach((g: any) => {
        const name = (g.name || g.code || '').trim();
        const teacher = (g.teacher || g.guruHalaqah || '').trim();
        const lembaga = (g.lembaga || '').trim();
        if (name && name !== 'Belum Terplot' && name !== '-') {
          const display = teacher ? `${name} · ${teacher}` : name;
          halaqahMap.set(name, { id: name, name: teacher || name, display, lembaga, teacher, registryId: g.id });
        }
      });

      // 2. Fallback from student cache (namaHalaqah & guruHalaqah)
      if (Array.isArray(cachedStudents)) {
        cachedStudents.forEach(s => {
          if (s.namaHalaqah && s.namaHalaqah !== 'Belum Terplot' && s.namaHalaqah !== '-') {
            const name = s.namaHalaqah.trim();
            if (!halaqahMap.has(name)) {
              const teacher = (s.guruHalaqah || '').trim();
              const display = teacher ? `${name} · ${teacher}` : name;
              halaqahMap.set(name, { id: name, name: teacher || name, display, lembaga: s.lembaga });
            }
          }
        });
      }

      setAvailableHalaqahGroups(
        Array.from(halaqahMap.values()).sort((a, b) => a.display.localeCompare(b.display))
      );
    }).catch(err => {
      console.error('Error loading staff form option lists:', err);
      setAvailableDormitories(DEFAULT_DORMITORIES.slice().sort());
    });
  }, []);

  // Search state untuk dropdown halaqah
  const [singleHalaqahSearch, setSingleHalaqahSearch] = useState('');
  const [editHalaqahSearch, setEditHalaqahSearch] = useState('');

  // Filter halaqah dynamically based on search text only
  const filteredHalaqahForSingleStaff = useMemo(() => {
    const q = singleHalaqahSearch.toLowerCase().trim();
    if (!q) return availableHalaqahGroups;
    return availableHalaqahGroups.filter(h =>
      h.id.toLowerCase().includes(q) || h.name.toLowerCase().includes(q) || h.display.toLowerCase().includes(q)
    );
  }, [availableHalaqahGroups, singleHalaqahSearch]);

  const filteredHalaqahForEdit = useMemo(() => {
    const q = editHalaqahSearch.toLowerCase().trim();
    if (!q) return availableHalaqahGroups;
    return availableHalaqahGroups.filter(h =>
      h.id.toLowerCase().includes(q) || h.name.toLowerCase().includes(q) || h.display.toLowerCase().includes(q)
    );
  }, [availableHalaqahGroups, editHalaqahSearch]);

  const filteredStaffList = useMemo(() => {
    return authorizedStaffList.filter(staff => {
      if (staffFilterType === 'dummy' && !isDummyEmail(staff.email)) return false;
      if (staffFilterType === 'valid' && isDummyEmail(staff.email)) return false;
      const q = staffSearchQuery.toLowerCase().trim();
      if (!q) return true;
      return (staff.name || '').toLowerCase().includes(q) ||
             (staff.email || '').toLowerCase().includes(q) ||
             (staff.position || '').toLowerCase().includes(q);
    });
  }, [authorizedStaffList, staffSearchQuery, staffFilterType]);

  const positions = [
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

  const handleSingleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleStaffEmail || !singleStaffName || !singleStaffPosition || !singleStaffGender) {
      toast({ title: 'Data tidak lengkap', description: 'Email, nama, posisi, dan jenis kelamin wajib diisi.', variant: 'destructive' });
      return;
    }
    setLoading(true);
    try {
      const emailLower = singleStaffEmail.toLowerCase().trim();

      // Cek duplikat dari authorizedStaffList (sumber: Cloudflare D1)
      const alreadyExists = authorizedStaffList.some(s => s.email === emailLower);
      if (alreadyExists) {
        toast({ title: 'Email sudah terdaftar', description: 'Email ini sudah ada dalam daftar staf yang diotorisasi.', variant: 'destructive' });
        return;
      }

      // Generate dynamic assignments update payload based on role
      const role = getRoleFromPosition(singleStaffPosition);
      const updates: any = {
        role
      };
      if (role === 'wali_kelas') {
        updates.assignedClass = singleStaffAssignedClass || null;
        updates.assignedLembaga = singleStaffAssignedLembaga || null;
        updates.assignedHalaqahId = null;
        updates.assignedHalaqahName = null;
        updates.assignedHalaqahIds = null;
        updates.assignedDormitory = null;
        updates.institution = singleStaffAssignedLembaga || null;
      } else if (role === 'guru_tahfidz') {
        updates.assignedClass = null;
        updates.assignedLembaga = null;
        // Multi-halaqah: simpan array + single (compat)
        updates.assignedHalaqahIds = singleStaffAssignedHalaqahIds.length > 0 ? singleStaffAssignedHalaqahIds : null;
        updates.assignedHalaqahId = singleStaffAssignedHalaqahIds[0] || null;
        updates.assignedHalaqahName = singleStaffAssignedHalaqahIds[0] || null;
        updates.assignedDormitory = null;
        updates.institution = singleStaffInstitution || null;
      } else if (role === 'musyrif') {
        updates.assignedClass = null;
        updates.assignedLembaga = null;
        updates.assignedHalaqahId = null;
        updates.assignedHalaqahName = null;
        updates.assignedHalaqahIds = null;
        updates.assignedDormitory = singleStaffAssignedDormitory || null;
        updates.institution = singleStaffInstitution || null;
      } else {
        updates.assignedClass = null;
        updates.assignedLembaga = null;
        updates.assignedHalaqahId = null;
        updates.assignedHalaqahName = null;
        updates.assignedHalaqahIds = null;
        updates.assignedDormitory = null;
        updates.institution = singleStaffInstitution || null;
      }

      // Tulis ke Cloudflare D1 (satu-satunya datastore staf)
      await staffApi.create({
        email: emailLower,
        name: singleStaffName,
        position: singleStaffPosition,
        gender: singleStaffGender,
        institution: updates.institution || 'PONDOK',
        phoneNumber: singleStaffWhatsApp || '',
        ...updates
      } as any);
 
      toast({ title: 'Staf berhasil ditambahkan', description: `${singleStaffName} (${singleStaffEmail}) telah ditambahkan.`, duration: 2000, variant: 'success' });
      setSingleStaffEmail('');
      setSingleStaffName('');
      setSingleStaffPosition('');
      setSingleStaffGender('Ikhwan');
      setSingleStaffWhatsApp('');
      setSingleStaffInstitution('PONDOK');
      setSingleStaffAssignedClass('');
      setSingleStaffAssignedLembaga('');
      setSingleStaffAssignedHalaqahIds([]);
      setSingleStaffAssignedDormitory('');
      refetchAuthorizedStaff();
    } catch (error) {
      console.error("Error adding single staff:", error);
      toast({ title: 'Gagal menambahkan staf', description: 'Terjadi kesalahan saat menyimpan data.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    } else {
      setFile(null);
    }
  };

  const handleBulkImport = async () => {
    if (!file) {
      toast({ title: 'Pilih file terlebih dahulu', variant: 'destructive' });
      return;
    }

    setLoading(true);
    const reader = new FileReader();
    reader.onload = async (e) => {
      const text = e.target?.result as string;
      const lines = text.split('\n').filter(line => line.trim() !== '');
      let successCount = 0;
      let errorCount = 0;

      try {
        const existingEmails = new Set(authorizedStaffList.map(staff => (staff.email || '').toLowerCase()).filter(Boolean));
        const staffPromises: Promise<any>[] = [];

        for (const line of lines) {
          // Split by '|', trim each part, and then filter out any empty strings
          const parts = line.split('|').map(part => part.trim()).filter(p => p !== ''); 
          
          if (parts.length >= 3) { // Expecting at least 3 parts: Email, Nama Guru, Posisi, [WhatsApp]
            const [email, name, position, whatsapp] = parts;
            const lowercasedEmail = email.toLowerCase();

            if (!lowercasedEmail || !name || !position) { // Validate all three required parts
              errorCount++;
              continue;
            }

            if (!existingEmails.has(lowercasedEmail)) {
              const gender = detectGenderFromName(name);

              // Simpan ke Cloudflare D1 (satu-satunya datastore staf)
              staffPromises.push(
                staffApi.create({
                  email: lowercasedEmail,
                  name,
                  position,
                  gender,
                  phoneNumber: whatsapp || '',
                }).then(() => {}).catch(err => console.warn('D1 bulk staff insert error:', err))
              );

              successCount++;
            } else {
              console.log(`Email ${lowercasedEmail} already exists, skipping.`);
              errorCount++; // Count as skipped/duplikat
            }
          } else {
            errorCount++;
          }
        }
        if (staffPromises.length > 0) {
          await Promise.all(staffPromises);
        }
        toast({
          title: 'Impor Selesai',
          description: `${successCount} staf berhasil ditambahkan, ${errorCount} gagal/duplikat.`,
          duration: 5000,
          variant: 'success'
        });
        setFile(null);
        refetchAuthorizedStaff(); // Refresh the list
      } catch (error) {
        console.error("Error during bulk import:", error);
        toast({ title: 'Impor Gagal', description: 'Terjadi kesalahan saat memproses file.', variant: 'destructive' });
      } finally {
        setLoading(false);
      }
    };
    reader.readAsText(file);
  };

  const handleOpenEdit = (staff: any) => {
    setEditingStaff(staff);
    setEditEmail(staff.email);
    setEditName(staff.name || '');
    setEditPosition(staff.position || '');
    const gender = staff.gender || detectGenderFromName(staff.name || '');
    setEditGender(gender);
    setEditWhatsApp(staff.phoneNumber || staff.whatsapp || '');
    setEditInstitution(staff.institution || 'PONDOK');
    setEditAssignedClass(staff.assignedClass || '');
    setEditAssignedLembaga(staff.assignedLembaga || '');

    // Helper to normalize and clean teacher/staff names for matching
    const cleanStr = (name: string) => {
      if (!name) return '';
      return name.toLowerCase()
        .replace(/^(ustadzah|ustadzh|ustazah|ustadz|ustaz|ustad|ustz\.|ustz|ust\.|ust|ustah|ustd|kh|kyai|nyai|dr|drs|prof|syaikh|syekh|akh|ukht)\.?[\s\u00A0]+/i, '')
        .trim()
        .replace(/\s+/g, ' ');
    };

    // Load multi-halaqah: coba assignedHalaqahIds (array) dulu, fallback ke assignedHalaqahId (lama)
    const existingIds: string[] = (staff as any).assignedHalaqahIds
      ? (Array.isArray((staff as any).assignedHalaqahIds)
          ? (staff as any).assignedHalaqahIds
          : Object.values((staff as any).assignedHalaqahIds as Record<string, string>))
      : (staff.assignedHalaqahId ? [staff.assignedHalaqahId] : []);
    
    // DYNAMIC SYNC: Scan halaqahGroups where teacher matches staff.name
    const matchedGroupIdsFromGroups = availableHalaqahGroups
      .filter(g => g.teacher && staff.name && cleanStr(g.teacher) === cleanStr(staff.name))
      .map(g => g.id);

    const combinedIds = Array.from(new Set([...existingIds, ...matchedGroupIdsFromGroups]));

    setEditAssignedHalaqahIds(combinedIds.filter(Boolean));

    // AUTO REFERENCE ASRAMA: Referensi otomatis dari Manajemen Asrama (admin_asrama)
    let targetDorm = staff.assignedDormitory || '';
    const cleanStaffName = cleanStr(staff.name || '');

    if (asramaAdminList.length > 0) {
      // 1. Cek jika nama staf terdaftar sebagai Musyrif di Manajemen Asrama
      const matchedByMusyrif = asramaAdminList.find(a => cleanStr(a.musyrif || '') === cleanStaffName);
      if (matchedByMusyrif) {
        targetDorm = matchedByMusyrif.name;
      } else if (targetDorm) {
        // 2. Cocokkan assignedDormitory dengan nama resmi dari Manajemen Asrama
        const cleanTarget = targetDorm.toLowerCase().trim();
        const canonical = asramaAdminList.find(a =>
          a.name.toLowerCase().trim() === cleanTarget ||
          (a.code && a.code.toLowerCase().trim() === cleanTarget)
        );
        if (canonical) {
          targetDorm = canonical.name;
        }
      }
    }

    setEditAssignedDormitory(targetDorm);
    setIsEditOpen(true);
  };
 
  const handleEditStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editEmail || !editName || !editPosition || !editGender) {
      toast({ title: 'Data tidak lengkap', description: 'Email, nama, posisi, dan jenis kelamin wajib diisi.', variant: 'destructive' });
      return;
    }
    const oldEmailLower = (editingStaff?.email || '').toLowerCase().trim();
    const newEmailLower = editEmail.toLowerCase().trim();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newEmailLower)) {
      toast({ title: 'Format email tidak valid', description: 'Pastikan alamat email diisi dengan format yang benar.', variant: 'destructive' });
      return;
    }

    setLoading(true);
    try {
      const emailLower = newEmailLower;
      const role = getRoleFromPosition(editPosition);

      const updates: any = {
        email: newEmailLower,
        role
      };
      // Staf rangkap (mis. Wali Kelas yang juga memegang halaqah) tidak melihat
      // pemilih halaqah di form jabatan non-Guru Tahfizh; jangan hapus penugasan
      // yang sudah tersimpan. Untuk melepasnya, ubah jabatan ke Guru Tahfizh lalu
      // kosongkan pilihan halaqah.
      const pertahankanHalaqah = punyaPenugasanHalaqah(editingStaff);
      if (role === 'wali_kelas') {
        updates.assignedClass = editAssignedClass || null;
        updates.assignedLembaga = editAssignedLembaga || null;
        if (!pertahankanHalaqah) {
          updates.assignedHalaqahId = null;
          updates.assignedHalaqahName = null;
          updates.assignedHalaqahIds = null;
        }
        updates.assignedDormitory = null;
        updates.institution = editAssignedLembaga || null;
      } else if (role === 'guru_tahfidz') {
        updates.assignedClass = null;
        updates.assignedLembaga = null;
        // Multi-halaqah
        updates.assignedHalaqahIds = editAssignedHalaqahIds.length > 0 ? editAssignedHalaqahIds : null;
        updates.assignedHalaqahId = editAssignedHalaqahIds[0] || null;
        updates.assignedHalaqahName = editAssignedHalaqahIds[0] || null;
        updates.assignedDormitory = null;
        updates.institution = editInstitution || null;
      } else if (role === 'musyrif') {
        updates.assignedClass = null;
        updates.assignedLembaga = null;
        if (!pertahankanHalaqah) {
          updates.assignedHalaqahId = null;
          updates.assignedHalaqahName = null;
          updates.assignedHalaqahIds = null;
        }
        updates.assignedDormitory = editAssignedDormitory || null;
        updates.institution = editInstitution || null;
      } else {
        updates.assignedClass = null;
        updates.assignedLembaga = null;
        if (!pertahankanHalaqah) {
          updates.assignedHalaqahId = null;
          updates.assignedHalaqahName = null;
          updates.assignedHalaqahIds = null;
        }
        updates.assignedDormitory = null;
        updates.institution = editInstitution || null;
      }
 
      // 1. Perbarui Cloudflare D1 (satu-satunya datastore staf)
      const targetId = editingStaff?.id;
      if (targetId) {
        await staffApi.update(String(targetId), {
          email: newEmailLower,
          name: editName,
          position: editPosition,
          gender: editGender,
          phoneNumber: editWhatsApp || '',
          ...updates
        });
      }
 
      // 2. Update in Firestore users if user is already registered
      try {
        const users = await listUserProfiles();
        const cleanStaffName = cleanTeacherPrefix(editName);
        const matchedUsers = users.filter((user) => 
          (user.email || '').toLowerCase().trim() === oldEmailLower ||
          (user.email || '').toLowerCase().trim() === newEmailLower ||
          (editingStaff?.authUid && user.uid === editingStaff.authUid) ||
          (cleanStaffName && cleanTeacherPrefix(String(user.displayName || user.nama || user.name || '')) === cleanStaffName && cleanStaffName.length >= 3)
        );
        for (const matchedUser of matchedUsers) {
          await upsertUserProfile(matchedUser.uid, {
            email: newEmailLower,
            displayName: editName,
            nama: editName,
            name: editName,
            position: editPosition,
            gender: editGender,
            phoneNumber: editWhatsApp || '',
            ...updates
          });
        }
      } catch (uErr) {
        console.warn("Gagal update Firestore users:", uErr);
      }

      // 4. BIDIRECTIONAL SYNC: Sync teacher name in halaqah_groups and students
      try {
        if (role === 'guru_tahfidz') {
          const halaqahTeacherUpdates: Array<{ id: string; teacher: string }> = [];

          // Fetch all students for guruHalaqah sync from D1 cache
          const allStudentsData = await getStudents(true);
          const studentD1Updates: Promise<any>[] = [];

          const cleanStr = (name: string) => {
            if (!name) return '';
            return name.toLowerCase()
              .replace(/^(ustadz|ustadzah|ust|ustd|guru|pembimbing|drs|dr|h|haji|hj)\.?\s+/g, '')
              .trim()
              .replace(/\s+/g, ' ');
          };
          const oldName = editingStaff.name || '';
          
          availableHalaqahGroups.forEach(g => {
            const wasTeacher = g.teacher && oldName && cleanStr(g.teacher) === cleanStr(oldName);
            const isAssignedNow = editAssignedHalaqahIds.includes(g.id);

            if (isAssignedNow) {
              // Jika sekarang ditunjuk, simpan nama pembimbing di registry D1
              if (g.registryId) halaqahTeacherUpdates.push({ id: g.registryId, teacher: editName });

              // Update guruHalaqah for all students in this group name in D1
              allStudentsData.forEach(s => {
                if (s.namaHalaqah && s.namaHalaqah.trim().toLowerCase() === g.name.trim().toLowerCase()) {
                  studentD1Updates.push(updateStudentD1(s.id, { guruHalaqah: editName }));
                }
              });
            } else if (wasTeacher) {
              // Jika sebelumnya ditunjuk tapi kini dilepas, kosongkan pembimbing di registry D1
              if (g.registryId) halaqahTeacherUpdates.push({ id: g.registryId, teacher: '-' });

              // Reset guruHalaqah for students in this group in D1
              allStudentsData.forEach(s => {
                if (s.namaHalaqah && s.namaHalaqah.trim().toLowerCase() === g.name.trim().toLowerCase()) {
                  studentD1Updates.push(updateStudentD1(s.id, { guruHalaqah: '-' }));
                }
              });
            }
          });

          for (const u of halaqahTeacherUpdates) {
            await halaqahApi.ubah(u.id, { teacher: u.teacher });
          }
          if (studentD1Updates.length > 0) {
            await Promise.all(studentD1Updates);
          }

          // Cascade rename: jika nama staf berubah, perbarui juga semua santri yang guruHalaqah-nya masih memakai nama lama (meski namaHalaqah kosong)
          const trimmedOld = oldName.trim();
          const trimmedNew = stripTeacherPrefix(editName.trim());
          if (trimmedOld && trimmedNew && trimmedOld.toLowerCase() !== editName.trim().toLowerCase()) {
            const matchedIds: string[] = [];
            allStudentsData.forEach(s => {
              if (!s.id || !s.guruHalaqah) return;
              if (isSameTeacher(s.guruHalaqah, trimmedOld)) {
                matchedIds.push(s.id);
              }
            });
            if (matchedIds.length > 0) {
              await studentsApi.bulkPatch(matchedIds, { guruHalaqah: trimmedNew });
              invalidateStudentCache();
            }
            const registry = await halaqahApi.list();
            for (const reg of registry) {
              if (reg.teacher && isSameTeacher(reg.teacher, trimmedOld)) {
                await halaqahApi.ubah(reg.id, { teacher: trimmedNew });
              }
            }
          }
        }
      } catch (syncErr) {
        console.warn("Gagal sinkronisasi kelompok/siswa:", syncErr);
      }

      // 5. SYNC NAMA GURU DI PPAK HALAQAH GROUPS (Cloudflare D1 via /api/ppak)
      try {
        const oldName = (editingStaff.name || '').trim();
        const newName = editName.trim();
        if (oldName && newName && oldName !== newName) {
          const cleanStr = (name: string) => name.toLowerCase().trim().replace(/\s+/g, ' ');
          const ppakGroups = await ppakApi.halaqahGroups.list();
          const target = cleanStr(oldName);
          const groupsToClean = (ppakGroups || []).filter(group => {
            const gurus: string[] = Array.isArray(group.gurus) ? group.gurus : [];
            return gurus.some(g => g && cleanStr(g) === target);
          });
          for (const group of groupsToClean) {
            const updatedGurus = (Array.isArray(group.gurus) ? group.gurus : [])
              .map(g => (g && cleanStr(g) === target) ? newName : g);
            await ppakApi.halaqahGroups.save({ ...group, gurus: updatedGurus });
          }
        }
      } catch (ppakSyncErr) {
        console.warn("Gagal sinkronisasi nama guru di PPAK:", ppakSyncErr);
      }

      toast({ title: 'Staf berhasil diperbarui', description: `${editName} telah disimpan.`, variant: 'success' });
      setIsEditOpen(false);
      invalidateStaffCache();
      refetchAuthorizedStaff();
    } catch (error) {
      console.error("Error editing staff:", error);
      toast({ title: 'Gagal mengedit staf', description: 'Terjadi kesalahan saat menyimpan perubahan.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteStaff = async (id: string, email: string, staffName?: string) => {
    setLoading(true);
    try {
      // 1. Hapus dari Cloudflare D1 (satu-satunya datastore staf)
      await staffApi.remove(id);

      // 2. Bersihkan field guruHalaqah di data santri untuk guru yang dihapus (non-blocking)
      if (staffName) {
        try {
          await withTimeout((async () => {
            const cachedStudents = await getStudents({ includeInactive: true });
            const cleanDeleted = staffName.trim().toLowerCase();
            const affectedIds = (cachedStudents as any[]).filter(s => {
              const sGuru = String(s.guruHalaqah || '').trim().toLowerCase();
              const sGuruClean = sGuru.replace(/^(ustadzah|ustadz|usth|ust\.?\s*)/i, '').trim();
              const deletedClean = cleanDeleted.replace(/^(ustadzah|ustadz|usth|ust\.?\s*)/i, '').trim();
              return Boolean(s.id) && (sGuruClean === deletedClean || sGuru === cleanDeleted);
            }).map(s => s.id);
            if (affectedIds.length > 0) {
              await studentsApi.bulkPatch(affectedIds, { guruHalaqah: '' });
              invalidateStudentCache();
            }
          })(), 15000);
        } catch (e) {
          console.warn('Gagal membersihkan guruHalaqah santri:', e);
        }
      }

      invalidateStaffCache();
      toast({ title: 'Staf berhasil dihapus', description: `${email} telah dihapus dari daftar otorisasi.`, duration: 2000, variant: 'success' });
      refetchAuthorizedStaff();
    } catch (error) {
      console.error("Error deleting staff:", error);
      toast({ title: 'Gagal menghapus staf', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto p-4 md:p-8 space-y-6">
      <div className="bg-primary/10 p-4 md:p-5 rounded-xl mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-primary">Data Kepegawaian (TU / HRD)</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Basis data resmi kepegawaian, NIP/NIY, penugasan, integrasi API Hijrah, dan pemetaan email resmi staf.
          </p>
        </div>
        <div className="shrink-0 bg-white/80 dark:bg-slate-900/80 border border-primary/20 rounded-xl p-3 text-xs flex items-center gap-2">
          <span>🔐 Ingin atur role / password?</span>
          <a href="/admin-panel?tab=users" className="text-primary font-bold hover:underline flex items-center gap-1">
            Buka Akun Login & Hak Akses →
          </a>
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Kelola Staf</CardTitle>
          <CardDescription>Tambahkan atau impor daftar staf yang diizinkan untuk mendaftar akun.</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={importMode} onValueChange={(value) => setImportMode(value as 'manual' | 'bulk')} className="w-full">
            <TabsList className="w-full">
              <TabsTrigger value="manual">Tambah Manual</TabsTrigger>
              <TabsTrigger value="bulk">Impor Massal</TabsTrigger>
            </TabsList>

            <TabsContent value="manual" className="mt-4 space-y-6">
              <h3 className="text-lg font-semibold">Tambah Staf Baru (Manual)</h3>
              <form onSubmit={handleSingleStaffSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="staff-email">Email</Label>
                  <Input id="staff-email" type="email" value={singleStaffEmail} onChange={(e) => setSingleStaffEmail(e.target.value)} placeholder="email@example.com" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="staff-name">Nama Lengkap</Label>
                  <Input id="staff-name" type="text" value={singleStaffName} onChange={(e) => setSingleStaffName(e.target.value)} placeholder="Nama Lengkap Staf" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="staff-position">Posisi</Label>
                  <Select value={singleStaffPosition} onValueChange={setSingleStaffPosition} required>
                    <SelectTrigger id="staff-position">
                      <SelectValue placeholder="Pilih Posisi" />
                    </SelectTrigger>
                    <SelectContent>
                      {positions.map(pos => <SelectItem key={pos} value={pos}>{pos}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="staff-gender">Jenis Kelamin</Label>
                  <Select value={singleStaffGender} onValueChange={setSingleStaffGender} required>
                    <SelectTrigger id="staff-gender">
                      <SelectValue placeholder="Pilih Jenis Kelamin" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Ikhwan">Ikhwan (Laki-laki)</SelectItem>
                      <SelectItem value="Akhwat">Akhwat (Perempuan)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="staff-institution">Lembaga Utama</Label>
                  <Select value={singleStaffInstitution} onValueChange={(val) => {
                    setSingleStaffInstitution(val);
                    // Jika role wali_kelas, sinkronkan ke lembaga kelas secara otomatis
                    if (getRoleFromPosition(singleStaffPosition) === 'wali_kelas' && val !== 'PONDOK') {
                      setSingleStaffAssignedLembaga(val);
                      setSingleStaffAssignedClass('');
                    }
                  }} required>
                    <SelectTrigger id="staff-institution">
                      <SelectValue placeholder="Pilih Lembaga" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableInstitutions.map(inst => (
                        <SelectItem key={inst} value={inst}>{inst}</SelectItem>
                      ))}
                      <SelectItem value="PONDOK">PONDOK (Pusat)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Wali Kelas dynamic assignment fields */}
                {getRoleFromPosition(singleStaffPosition) === 'wali_kelas' && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="staff-assigned-lembaga">Lembaga Kelas</Label>
                      <Select value={singleStaffAssignedLembaga} onValueChange={(val) => {
                        setSingleStaffAssignedLembaga(val);
                        setSingleStaffInstitution(val);
                        setSingleStaffAssignedClass(''); // reset kelas saat lembaga ganti
                      }} required>
                        <SelectTrigger id="staff-assigned-lembaga">
                          <SelectValue placeholder="Pilih Lembaga Kelas" />
                        </SelectTrigger>
                        <SelectContent>
                          {availableInstitutions.filter(inst => inst !== 'PONDOK').map(inst => (
                            <SelectItem key={inst} value={inst}>{inst}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="staff-class">Kelas Diampu</Label>
                      <Select value={singleStaffAssignedClass} onValueChange={(val) => {
                        setSingleStaffAssignedClass(val);
                        const autoLembaga = classLembagaMap[val];
                        if (autoLembaga) {
                          setSingleStaffAssignedLembaga(autoLembaga);
                          setSingleStaffInstitution(autoLembaga);
                        }
                      }} required>
                        <SelectTrigger id="staff-class">
                          <SelectValue placeholder={singleStaffAssignedLembaga ? 'Pilih Kelas' : 'Pilih Lembaga Kelas dulu'} />
                        </SelectTrigger>
                        <SelectContent className="max-h-[200px] overflow-y-auto">
                          {availableClasses
                            .filter(c => !singleStaffAssignedLembaga || classLembagaMap[c] === singleStaffAssignedLembaga)
                            .map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </>
                )}

                {/* Guru Tahfizh dynamic assignment fields */}
                {getRoleFromPosition(singleStaffPosition) === 'guru_tahfidz' && (
                  <div className="space-y-2 md:col-span-2">
                    <Label>Kelompok Halaqah — bisa pilih lebih dari satu</Label>
                    {/* Badge halaqah terpilih */}
                    {singleStaffAssignedHalaqahIds.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-1">
                        {singleStaffAssignedHalaqahIds.map(id => {
                          const grp = availableHalaqahGroups.find(g => g.id === id);
                          return (
                            <span key={id} className="inline-flex items-center gap-1.5 bg-teal-100 text-teal-800 text-xs font-bold px-2.5 py-1 rounded-full border border-teal-200">
                              {grp?.id || id}
                              <button type="button" onClick={() => setSingleStaffAssignedHalaqahIds(prev => prev.filter(x => x !== id))} className="hover:text-red-500 transition-colors leading-none">×</button>
                            </span>
                          );
                        })}
                      </div>
                    )}
                    {/* Searchable dropdown */}
                    <div className="border rounded-xl overflow-hidden border-slate-200">
                      {/* Search input */}
                      <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-100 bg-slate-50">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                        <input
                          type="text"
                          value={singleHalaqahSearch}
                          onChange={e => setSingleHalaqahSearch(e.target.value)}
                          placeholder="Cari nama halaqah atau guru..."
                          className="flex-1 text-xs bg-transparent outline-none text-slate-700 placeholder:text-slate-400"
                        />
                        {singleHalaqahSearch && (
                          <button type="button" onClick={() => setSingleHalaqahSearch('')} className="text-slate-400 hover:text-slate-600 text-xs leading-none">×</button>
                        )}
                      </div>
                      {/* List */}
                      <div className="max-h-[180px] overflow-y-auto">
                        {filteredHalaqahForSingleStaff
                          .filter(h => !singleStaffAssignedHalaqahIds.includes(h.id))
                          .filter(h => {
                            const q = singleHalaqahSearch.toLowerCase().trim();
                            if (!q) return true;
                            return h.id.toLowerCase().includes(q) || h.name.toLowerCase().includes(q);
                          }).length === 0 ? (
                          <div className="px-3 py-3 text-xs text-slate-400 text-center italic">
                            {availableHalaqahGroups.length === 0 ? 'Memuat data…' : singleHalaqahSearch ? 'Tidak ada halaqah yang cocok' : 'Semua halaqah sudah dipilih'}
                          </div>
                        ) : (
                          filteredHalaqahForSingleStaff
                            .filter(h => !singleStaffAssignedHalaqahIds.includes(h.id))
                            .filter(h => {
                              const q = singleHalaqahSearch.toLowerCase().trim();
                              if (!q) return true;
                              return h.id.toLowerCase().includes(q) || h.name.toLowerCase().includes(q);
                            })
                            .map(h => (
                              <button
                                key={h.id}
                                type="button"
                                onClick={() => { setSingleStaffAssignedHalaqahIds(prev => [...prev, h.id]); setSingleHalaqahSearch(''); }}
                                className="w-full text-left px-3 py-2 hover:bg-teal-50 transition-colors border-b border-slate-50 last:border-0"
                              >
                                <span className="text-xs font-bold text-slate-700 block">{h.id}</span>
                                {h.name && h.name !== h.id && <span className="text-[10px] text-slate-400">{h.name}</span>}
                              </button>
                            ))
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Musyrif dynamic assignment fields */}
                {getRoleFromPosition(singleStaffPosition) === 'musyrif' && (
                  <div className="space-y-2">
                    <Label htmlFor="staff-dormitory">Asrama Pengawasan</Label>
                    <Select value={singleStaffAssignedDormitory} onValueChange={setSingleStaffAssignedDormitory} required>
                      <SelectTrigger id="staff-dormitory">
                        <SelectValue placeholder="Pilih Asrama" />
                      </SelectTrigger>
                      <SelectContent className="max-h-[200px] overflow-y-auto">
                        {availableDormitories.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="staff-whatsapp">No. WhatsApp (Opsional)</Label>
                  <Input id="staff-whatsapp" type="text" value={singleStaffWhatsApp} onChange={(e) => setSingleStaffWhatsApp(e.target.value)} placeholder="08xxxxxxxxxx" />
                </div>
                <div className="md:col-span-2 flex justify-end">
                  <Button type="submit" disabled={loading}>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    {loading ? 'Menambahkan...' : 'Tambah Staf'}
                  </Button>
                </div>
              </form>
            </TabsContent>

            <TabsContent value="bulk" className="mt-4 space-y-6">
              <h3 className="text-lg font-semibold">Impor Staf Massal</h3>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="staff-file-upload">Pilih File (.txt atau .tsv)</Label>
                  <Input id="staff-file-upload" type="file" accept=".txt,.tsv" onChange={handleFileChange} />
                </div>
                <Button onClick={handleBulkImport} disabled={loading || !file}>
                  <Upload className="mr-2 h-4 w-4" />
                  {loading ? 'Mengimpor...' : 'Impor Data Staf'}
                </Button>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
        <CardFooter>
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Petunjuk Format File Impor Massal</AlertTitle>
            <AlertDescription>
              Untuk file <code className="font-mono bg-muted p-1 rounded">.txt</code> atau <code className="font-mono bg-muted p-1 rounded">.tsv</code>: satu staf per baris dengan format:<br />
              <code className="font-mono bg-muted p-1 rounded">EMAIL | NAMA_LENGKAP | POSISI | NO_WA (Opsional)</code><br />
              Contoh: <code className="font-mono bg-muted p-1 rounded">ahmad@ponpes.com | Ust. Ahmad | Guru | 081234567890</code><br />
              Pastikan setiap baris memiliki email, nama lengkap, dan posisi yang dipisahkan oleh karakter pipa (<code className="font-mono">|</code>).
            </AlertDescription>
          </Alert>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <CardTitle>Daftar Staf yang Diotorisasi</CardTitle>
            <CardDescription>Daftar staf aktif resmi Pesantren At-Tauhid. Data pegawai mengikuti sinkronisasi API Hijrah; staf yang tidak ada di Hijrah otomatis dinonaktifkan.</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              onClick={() => setIsEmailMappingOpen(true)}
              variant="outline"
              className="border-violet-300 text-violet-700 bg-violet-50/50 hover:bg-violet-100 rounded-xl gap-2 font-bold text-xs shrink-0"
            >
              <Mail className="w-3.5 h-3.5 text-violet-600" />
              Kelola Email Staf
              {authorizedStaffList.some(s => isDummyEmail(s.email)) && (
                <span className="ml-1 px-1.5 py-0.5 bg-amber-500 text-white text-[10px] font-black rounded-full leading-none">
                  {authorizedStaffList.filter(s => isDummyEmail(s.email)).length}
                </span>
              )}
            </Button>
            <Button
              onClick={() => setIsSyncHijrahOpen(true)}
              variant="outline"
              className="border-sky-300 text-sky-700 bg-sky-50/50 hover:bg-sky-100 rounded-xl gap-2 font-bold text-xs shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5 text-sky-600" />
              Sinkronisasi Hijrah
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
              <Input
                placeholder="Cari staf (nama, email, posisi)..."
                value={staffSearchQuery}
                onChange={(e) => setStaffSearchQuery(e.target.value)}
                className="pl-9 h-10 rounded-xl"
              />
            </div>
            <div className="flex items-center gap-1.5 text-xs bg-slate-100 dark:bg-slate-800 p-1 rounded-xl self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setStaffFilterType('all')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                  staffFilterType === 'all'
                    ? 'bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                Semua ({authorizedStaffList.length})
              </button>
              <button
                type="button"
                onClick={() => setStaffFilterType('dummy')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                  staffFilterType === 'dummy'
                    ? 'bg-amber-500 text-white shadow-sm'
                    : 'text-amber-700 dark:text-amber-400 hover:bg-amber-100/60'
                }`}
              >
                Dummy ({authorizedStaffList.filter(s => isDummyEmail(s.email)).length})
              </button>
              <button
                type="button"
                onClick={() => setStaffFilterType('valid')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                  staffFilterType === 'valid'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100/60'
                }`}
              >
                Valid ({authorizedStaffList.filter(s => !isDummyEmail(s.email)).length})
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Nama</TableHead>
                  <TableHead>Posisi</TableHead>
                  <TableHead>Lembaga</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingAuthorizedStaff ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <TableRow key={i}>
                       <TableCell colSpan={6}><Skeleton className="h-8 w-full" /></TableCell>
                    </TableRow>
                  ))
                ) : filteredStaffList.length > 0 ? (
                  filteredStaffList.map(staff => (
                    <TableRow key={staff.id}>
                      <TableCell>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-medium text-slate-800 dark:text-slate-200">{staff.email}</span>
                          {isDummyEmail(staff.email) ? (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-800 border border-amber-200" title="Email dummy Hijrah, belum terhubung ke email login pengguna">
                              Dummy
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200" title="Email login valid">
                              Valid
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{staff.name || '-'}</TableCell>
                      <TableCell>{staff.position || '-'}</TableCell>
                      <TableCell>{staff.institution || 'PONDOK'}</TableCell>
                      <TableCell>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          (staff as any).status === 'nonaktif'
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}>
                          {(staff as any).status || 'aktif'}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end items-center gap-2">
                          <Button 
                            variant="outline" 
                            size="icon" 
                            onClick={() => handleOpenEdit(staff)}
                            className="h-8 w-8 text-blue-600 hover:bg-blue-50 border-blue-200"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="destructive" size="icon" disabled={loading} className="h-8 w-8">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Hapus Staf?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Tindakan ini akan menghapus email <span className="font-bold">{staff.email}</span> dari daftar staf yang diotorisasi. Mereka tidak akan bisa mendaftar akun baru. Apakah Anda yakin?
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Batal</AlertDialogCancel>
                                <AlertDialogAction onClick={() => handleDeleteStaff(staff.id, staff.email)}>
                                  Ya, Hapus
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground py-4 font-semibold text-xs">
                      {staffSearchQuery ? 'Tidak ada staf yang cocok dengan pencarian.' : 'Tidak ada staf yang diotorisasi.'}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <GuruRosterManager />

      {/* ─── MODAL EDIT STAF ─── */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-lg rounded-[1.75rem] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-2xl p-0 overflow-hidden flex flex-col max-h-[90vh]">
          {/* Header strip */}
          <div className="px-6 pt-6 pb-4 border-b border-slate-100 dark:border-slate-700 bg-gradient-to-br from-violet-50 to-white dark:from-slate-700 dark:to-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-violet-100 dark:bg-violet-800/60 flex items-center justify-center text-violet-600 dark:text-violet-300 shrink-0">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              </div>
              <div>
                <DialogTitle className="text-base font-black text-slate-800 dark:text-slate-100">Edit Data Staf</DialogTitle>
                <DialogDescription className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Perbarui profil dan penugasan staf.</DialogDescription>
              </div>
            </div>
          </div>

          <form onSubmit={handleEditStaffSubmit} className="flex flex-col min-h-0 flex-1">
            <div className="px-6 py-5 space-y-4 overflow-y-auto flex-1">

              {/* Email Akun */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="edit-email" className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                    Email Akun <span className="text-rose-500">*</span>
                  </label>
                  {editingStaff && editEmail.toLowerCase().trim() !== (editingStaff.email || '').toLowerCase().trim() && (
                    <span className="text-[9px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300 px-2 py-0.5 rounded-full">
                      Email Diubah
                    </span>
                  )}
                </div>
                <div className="relative">
                  <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                  <Input
                    id="edit-email"
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    required
                    className="pl-9 h-11 rounded-xl border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-sm font-medium focus:ring-2 focus:ring-violet-500/20 focus:border-violet-400"
                    placeholder="email@domain.com..."
                  />
                </div>
              </div>

              {/* Nama */}
              <div className="space-y-1.5">
                <label htmlFor="edit-name" className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                  Nama Lengkap <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                  <Input
                    id="edit-name"
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                    className="pl-9 h-11 rounded-xl border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-sm font-medium focus:ring-2 focus:ring-violet-500/20 focus:border-violet-400"
                    placeholder="Nama lengkap staf..."
                  />
                </div>
              </div>

              {/* 2-col: Posisi + Jenis Kelamin */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="edit-position" className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                    Posisi <span className="text-rose-500">*</span>
                  </label>
                  <Select value={editPosition} onValueChange={setEditPosition} required>
                    <SelectTrigger id="edit-position" className="h-11 rounded-xl border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-sm">
                      <SelectValue placeholder="Pilih posisi" />
                    </SelectTrigger>
                    <SelectContent position="popper" className="max-h-[240px] overflow-y-auto">
                      {positions.map(pos => <SelectItem key={pos} value={pos}>{pos}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="edit-gender" className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                    Jenis Kelamin <span className="text-rose-500">*</span>
                  </label>
                  <Select value={editGender} onValueChange={setEditGender} required>
                    <SelectTrigger id="edit-gender" className="h-11 rounded-xl border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-sm">
                      <SelectValue placeholder="Pilih" />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectItem value="Ikhwan">🧑 Ikhwan</SelectItem>
                      <SelectItem value="Akhwat">👩 Akhwat</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Lembaga Utama */}
              <div className="space-y-1.5">
                <label htmlFor="edit-institution" className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                  Lembaga Utama <span className="text-rose-500">*</span>
                </label>
                <Select value={editInstitution} onValueChange={(val) => {
                  setEditInstitution(val);
                  // Jika role wali_kelas, sinkronkan ke lembaga kelas secara otomatis
                  if (getRoleFromPosition(editPosition) === 'wali_kelas' && val !== 'PONDOK') {
                    setEditAssignedLembaga(val);
                    setEditAssignedClass('');
                  }
                }} required>
                  <SelectTrigger id="edit-institution" className="h-11 rounded-xl border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-sm">
                    <SelectValue placeholder={availableInstitutions.length === 0 ? "Memuat lembaga…" : "Pilih lembaga"} />
                  </SelectTrigger>
                  <SelectContent position="popper" className="max-h-[200px] overflow-y-auto">
                    {availableInstitutions.length === 0 ? (
                      <div className="px-4 py-3 text-xs text-slate-400 text-center">Memuat data…</div>
                    ) : (
                      <>
                        {availableInstitutions.map(inst => (
                          <SelectItem key={inst} value={inst}>{inst}</SelectItem>
                        ))}
                        <SelectItem value="PONDOK">PONDOK (Pusat)</SelectItem>
                      </>
                    )}
                  </SelectContent>
                </Select>
              </div>

              {/* ── Penugasan kondisional ── */}

              {/* Wali Kelas */}
              {getRoleFromPosition(editPosition) === 'wali_kelas' && (
                <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 space-y-3">
                  <p className="text-[10px] font-black text-amber-600 dark:text-amber-400 uppercase tracking-widest">📚 Penugasan Wali Kelas</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">Lembaga</label>
                      <Select value={editAssignedLembaga} onValueChange={(val) => {
                        setEditAssignedLembaga(val);
                        setEditInstitution(val);
                        setEditAssignedClass(''); // reset kelas saat lembaga ganti
                      }} required>
                        <SelectTrigger className="h-10 rounded-xl border-amber-200 text-sm bg-white dark:bg-slate-900">
                          <SelectValue placeholder="Pilih Lembaga" />
                        </SelectTrigger>
                        <SelectContent>
                          {availableInstitutions.filter(i => i !== 'PONDOK').map(inst => (
                            <SelectItem key={inst} value={inst}>{inst}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">Kelas</label>
                      <Select value={editAssignedClass} onValueChange={(val) => {
                        setEditAssignedClass(val);
                        const autoLembaga = classLembagaMap[val];
                        if (autoLembaga) { setEditAssignedLembaga(autoLembaga); setEditInstitution(autoLembaga); }
                      }} required>
                        <SelectTrigger className="h-10 rounded-xl border-amber-200 text-sm bg-white dark:bg-slate-900">
                          <SelectValue placeholder={editAssignedLembaga ? 'Pilih kelas' : 'Pilih Lembaga dulu'} />
                        </SelectTrigger>
                        <SelectContent className="max-h-[200px] overflow-y-auto">
                          {availableClasses
                            .filter(c => !editAssignedLembaga || classLembagaMap[c] === editAssignedLembaga)
                            .map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              )}

              {/* Guru Tahfizh */}
              {getRoleFromPosition(editPosition) === 'guru_tahfidz' && (
                <div className="p-4 rounded-2xl bg-teal-50 dark:bg-teal-800/20 border border-teal-200 dark:border-teal-700 space-y-3">
                  <p className="text-[10px] font-black text-teal-600 dark:text-teal-400 uppercase tracking-widest">📖 Kelompok Halaqah — bisa pilih lebih dari satu</p>

                  {/* Badge halaqah terpilih */}
                  {editAssignedHalaqahIds.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {editAssignedHalaqahIds.map((id, idx) => (
                        <span key={id} className="inline-flex items-center gap-1.5 bg-teal-100 dark:bg-teal-800/60 text-teal-800 dark:text-teal-200 text-xs font-bold px-2.5 py-1.5 rounded-full border border-teal-300 dark:border-teal-600">
                          <span className="w-4 h-4 rounded-full bg-teal-500 text-white text-[9px] font-black flex items-center justify-center shrink-0">{idx + 1}</span>
                          {id}
                          <button
                            type="button"
                            onClick={() => setEditAssignedHalaqahIds(prev => prev.filter(x => x !== id))}
                            className="ml-0.5 text-teal-400 hover:text-red-500 transition-colors font-black leading-none"
                          >×</button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400 italic">Belum ada halaqah dipilih</p>
                  )}

                  {/* Searchable list */}
                  <div className="border border-teal-200 dark:border-teal-700 rounded-xl overflow-hidden bg-white dark:bg-slate-800">
                    {/* Search input */}
                    <div className="flex items-center gap-2 px-3 py-2 border-b border-teal-100 dark:border-teal-700 bg-teal-50/50 dark:bg-teal-900/20">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#5eead4" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                      <input
                        type="text"
                        value={editHalaqahSearch}
                        onChange={e => setEditHalaqahSearch(e.target.value)}
                        placeholder="Cari halaqah atau nama guru..."
                        className="flex-1 text-xs bg-transparent outline-none text-slate-700 dark:text-slate-200 placeholder:text-slate-400"
                      />
                      {editHalaqahSearch && (
                        <button type="button" onClick={() => setEditHalaqahSearch('')} className="text-slate-400 hover:text-slate-600 text-xs leading-none">×</button>
                      )}
                    </div>
                    {/* List */}
                    <div className="max-h-[180px] overflow-y-auto">
                      {filteredHalaqahForEdit
                        .filter(h => !editAssignedHalaqahIds.includes(h.id))
                        .filter(h => {
                          const q = editHalaqahSearch.toLowerCase().trim();
                          if (!q) return true;
                          return h.id.toLowerCase().includes(q) || h.name.toLowerCase().includes(q);
                        }).length === 0 ? (
                        <div className="px-3 py-3 text-xs text-slate-400 text-center italic">
                          {availableHalaqahGroups.length === 0 ? 'Memuat data…' : editHalaqahSearch ? 'Tidak ada halaqah yang cocok' : 'Semua halaqah sudah dipilih'}
                        </div>
                      ) : (
                        filteredHalaqahForEdit
                          .filter(h => !editAssignedHalaqahIds.includes(h.id))
                          .filter(h => {
                            const q = editHalaqahSearch.toLowerCase().trim();
                            if (!q) return true;
                            return h.id.toLowerCase().includes(q) || h.name.toLowerCase().includes(q);
                          })
                          .map(h => (
                            <button
                              key={h.id}
                              type="button"
                              onClick={() => { setEditAssignedHalaqahIds(prev => [...prev, h.id]); setEditHalaqahSearch(''); }}
                              className="w-full text-left px-3 py-2.5 hover:bg-teal-50 dark:hover:bg-teal-900/30 transition-colors border-b border-slate-50 dark:border-slate-700/50 last:border-0"
                            >
                              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 block">{h.id}</span>
                              {h.name && h.name !== h.id && <span className="text-[10px] text-slate-400">{h.name}</span>}
                            </button>
                          ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Musyrif */}
              {getRoleFromPosition(editPosition) === 'musyrif' && (
                <div className="p-4 rounded-2xl bg-fuchsia-50 dark:bg-fuchsia-950/20 border border-fuchsia-200 dark:border-fuchsia-800 space-y-2">
                  <p className="text-[10px] font-black text-fuchsia-600 dark:text-fuchsia-400 uppercase tracking-widest">🏠 Asrama Pengawasan</p>
                  <Select value={editAssignedDormitory} onValueChange={setEditAssignedDormitory} required>
                    <SelectTrigger className="h-10 rounded-xl border-fuchsia-200 text-sm bg-white dark:bg-slate-900">
                      <SelectValue placeholder={availableDormitories.length === 0 ? "Memuat asrama…" : "Pilih asrama"} />
                    </SelectTrigger>
                    <SelectContent className="max-h-[200px] overflow-y-auto">
                      {availableDormitories.length === 0 ? (
                        <div className="px-4 py-3 text-xs text-slate-400 text-center">Memuat data…</div>
                      ) : (
                        availableDormitories.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)
                      )}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* WhatsApp */}
              <div className="space-y-1.5">
                <label htmlFor="edit-whatsapp" className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                  No. WhatsApp <span className="text-slate-300 font-normal">(Opsional)</span>
                </label>
                <div className="relative">
                  <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13.5a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.6 2.69h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 10a16 16 0 0 0 6 6l1.27-.95a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 17.18z"/></svg>
                  <Input
                    id="edit-whatsapp"
                    type="text"
                    value={editWhatsApp}
                    onChange={(e) => setEditWhatsApp(e.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className="pl-9 h-11 rounded-xl border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Footer actions */}
            <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-700 bg-white dark:bg-slate-800 flex justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsEditOpen(false)}
                className="rounded-xl h-10 px-5 text-sm font-bold border-slate-200"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={loading}
                className="rounded-xl h-10 px-6 text-sm font-black bg-violet-600 hover:bg-violet-500 text-white shadow-md shadow-violet-500/25 active:scale-95 transition-all"
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
                    Menyimpan…
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M20 6L9 17l-5-5"/></svg>
                    Simpan Perubahan
                  </span>
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Sinkronisasi Hijrah */}
      <SyncHijrahModal
        isOpen={isSyncHijrahOpen}
        onClose={() => setIsSyncHijrahOpen(false)}
        onSuccess={refetchAuthorizedStaff}
        defaultType="staff"
      />

      {/* Modal Kelola Email Staf */}
      <StaffEmailMappingModal
        isOpen={isEmailMappingOpen}
        onClose={() => setIsEmailMappingOpen(false)}
        staffList={authorizedStaffList}
        onSuccess={refetchAuthorizedStaff}
      />
    </div>
  );
};

export default StaffManagementPage;
