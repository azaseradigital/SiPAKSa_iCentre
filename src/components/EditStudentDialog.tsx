import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Pencil } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { useAuth } from '@/contexts/AuthContext';
import { punyaPenugasanHalaqah } from '@/utils/guruHalaqahOptions';
import { formatInstitution } from '@/lib/utils';
import { useCanSeeTkta } from '@/lib/lembagaVisibility';
import { useStudentData, stripTeacherPrefix } from '@/hooks/useStudentData';
import { useDuplicateCheck } from '@/hooks/useDuplicateCheck';
import { decideDuplicateSave } from '@/utils/studentDuplicatePolicy';
import { DuplicateWarning } from '@/components/DuplicateWarning';
import { generateNextIdSantri, isValidIdSantri } from '@/utils/idSantriGenerator';
import { resolveEffectiveCurriculumClass } from '@/config/curriculumData';
import { Sparkles } from 'lucide-react';
import { getEditStudentSyncKey, shouldSyncEditStudentForm } from '@/utils/editStudentFormSync';
import { formatTanggalLahirTampilan, maskTanggalLahir, tanggalLahirKeIso, tanggalLahirLengkap } from '@/utils/tanggalLahirInput';

interface StudentData {
  id?: string;
  nama: string;
  id_santri?: string;
  nis?: string;
  noTes?: string;
  nisn?: string;
  nik?: string;
  jenisKelamin?: string;
  kelas: string;
  lembaga?: string;
  tingkat: string;
  dormitory: string;
  guruHalaqah?: string;
  tempatLahir?: string;
  tanggalLahir?: string;
  alamat?: string;
  namaAyah?: string;
  namaIbu?: string;
  hpOrtu?: string;
  angkatan?: string;
  status?: string;
}

interface EditStudentDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  student: StudentData | null;
  onSave: (updatedData: StudentData) => Promise<void>;
  onDelete?: (studentId: string) => Promise<void>;
  isSaving: boolean;
  readOnly?: boolean;
}

export const EditStudentDialog: React.FC<EditStudentDialogProps> = ({
  isOpen,
  onOpenChange,
  student,
  onSave,
  onDelete,
  isSaving,
  readOnly = false,
}) => {
  const { role, position, assignedHalaqahId, assignedHalaqahName, assignedHalaqahIds } = useAuth();
  const canSeeTkta = useCanSeeTkta();
  const { students: allExistingStudents, guruHalaqahOptions } = useStudentData({ includeInactive: true });

  const isHalaqahTeacher = useMemo(() => {
    const r = (role || '').toLowerCase().trim();
    const p = (position || '').toLowerCase().trim();
    
    // Jangan batasi jika dia adalah admin, super admin, kepala sekolah, atau tata usaha (TU)
    if (
      r === 'admin' || 
      r === 'super_admin' || 
      r === 'superadmin' || 
      r === 'kepala_sekolah' || 
      r === 'kepala sekolah' || 
      r === 'tu' || 
      r === 'tata_usaha' || 
      r === 'tata usaha' ||
      p.includes('admin') ||
      p.includes('tu') ||
      p.includes('tata usa') || // covers tata usaha
      p.includes('kepala sek') // covers kepala sekolah
    ) {
      return false;
    }
    
    return (
      r === 'staff' || 
      r === 'user' || 
      r === 'tahfidz' || 
      r === 'guru_tahfidz' || 
      r === 'guru_halaqah' || 
      r === 'guru' ||
      p.includes('halaqah') || 
      p.includes('tahfizh') || 
      p.includes('tahfidz') ||
      punyaPenugasanHalaqah({ assignedHalaqahId, assignedHalaqahName, assignedHalaqahIds })
    );
  }, [role, position, assignedHalaqahId, assignedHalaqahName, assignedHalaqahIds]);

  const [formData, setFormData] = useState<StudentData>({
    nama: '',
    id_santri: '',
    nis: '',
    noTes: '',
    nisn: '',
    nik: '',
    jenisKelamin: '',
    kelas: '',
    tingkat: '',
    dormitory: 'Non Asrama',
    guruHalaqah: '',
    tempatLahir: '',
    tanggalLahir: '',
    alamat: '',
    namaAyah: '',
    namaIbu: '',
    hpOrtu: '',
    angkatan: '',
    status: 'Aktif'
  });
  const { toast } = useToast();
  const confirm = useConfirm();
  const [tanggalLahirText, setTanggalLahirText] = useState('');

  const studentSyncKey = getEditStudentSyncKey(student);
  const lastSyncedStudentKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      lastSyncedStudentKeyRef.current = null;
      return;
    }
    if (!student) return;
    if (!shouldSyncEditStudentForm({
      isOpen,
      lastSyncedKey: lastSyncedStudentKeyRef.current,
      studentKey: studentSyncKey,
    })) return;

    lastSyncedStudentKeyRef.current = studentSyncKey;
    setTanggalLahirText(formatTanggalLahirTampilan(student.tanggalLahir || ''));
    setFormData({
      id: student.id,
      nama: student.nama || '',
      id_santri: student.id_santri || '',
      nis: student.nis || '',
      noTes: student.noTes || '',
      nisn: student.nisn || '',
      nik: student.nik ? String(student.nik) : '',
      jenisKelamin: student.jenisKelamin || '',
      kelas: student.kelas || '',
      lembaga: formatInstitution(student.lembaga || student.tingkat || ''),
      tingkat: formatInstitution(student.lembaga || student.tingkat || ''),
      dormitory: student.dormitory || 'Non Asrama',
      guruHalaqah: student.guruHalaqah || '',
      tempatLahir: student.tempatLahir || '',
      tanggalLahir: student.tanggalLahir || '',
      alamat: student.alamat || '',
      namaAyah: student.namaAyah || '',
      namaIbu: student.namaIbu || '',
      hpOrtu: student.hpOrtu || '',
      angkatan: student.angkatan || '',
      status: student.status || 'Aktif'
    });
  }, [isOpen, student, studentSyncKey]);

  // Real-time duplicate check excluding current student ID
  const duplicateCandidate = useMemo(() => {
    return {
      nama: formData.nama,
      nis: formData.nis,
      nisn: formData.nisn,
      nik: formData.nik,
      namaAyah: formData.namaAyah,
      namaIbu: formData.namaIbu,
      hpOrtu: formData.hpOrtu,
      tanggalLahir: formData.tanggalLahir,
    };
  }, [
    formData.nama,
    formData.nis,
    formData.nisn,
    formData.nik,
    formData.namaAyah,
    formData.namaIbu,
    formData.hpOrtu,
    formData.tanggalLahir,
  ]);

  const duplicateResult = useDuplicateCheck(
    duplicateCandidate,
    allExistingStudents,
    student?.id
  );

  const handleNisnBlur = () => {
    if (formData.nisn) {
      let clean = formData.nisn.trim();
      // Auto prefix 0 if 9 numeric digits
      if (/^\d{9}$/.test(clean)) {
        clean = '0' + clean;
        setFormData(prev => ({ ...prev, nisn: clean }));
      }
    }
  };

  const handleTanggalLahirChange = (raw: string) => {
    const masked = maskTanggalLahir(raw);
    setTanggalLahirText(masked);
    setFormData(prev => ({
      ...prev,
      tanggalLahir: tanggalLahirKeIso(masked),
    }));
  };

  const handleAutoGenerateId = () => {
    const nextId = generateNextIdSantri(
      { ...formData, tingkat: formData.tingkat || formData.lembaga },
      allExistingStudents
    );
    setFormData(prev => ({ ...prev, id_santri: nextId }));
    toast({ title: `ID Santri Otomatis: ${nextId}`, variant: 'success' });
  };

  const handleSave = async () => {
    if (readOnly || !student) return;

    if (!formData.nama || !formData.kelas || !formData.tingkat || !formData.dormitory.trim()) {
      toast({ 
        title: 'Data tidak lengkap', 
        description: 'Nama, kelas, lembaga, dan asrama wajib diisi.', 
        variant: 'destructive' 
      });
      return;
    }

    const teksTanggal = tanggalLahirText.trim();
    if (teksTanggal && !tanggalLahirLengkap(teksTanggal) && formData.tanggalLahir !== (student.tanggalLahir || '')) {
      toast({
        title: 'Format tanggal lahir belum sesuai',
        description: 'Gunakan urutan hari/bulan/tahun, mis. 13/10/2000.',
        variant: 'destructive',
      });
      return;
    }

    // Auto fix NISN 9-digit on save
    let finalNisn = formData.nisn ? formData.nisn.trim() : '';
    if (/^\d{9}$/.test(finalNisn)) {
      finalNisn = '0' + finalNisn;
    }

    const payload = {
      ...formData,
      nisn: finalNisn,
    };

    const normId = (v?: string | number) => String(v ?? '').replace(/\D/g, '');
    const normText = (v?: string | number) => String(v ?? '').toLowerCase().trim().replace(/\s+/g, ' ');
    const normPhone = (v?: string | number) => String(v ?? '').replace(/[\s\-().+]/g, '').replace(/^62/, '0').replace(/^0+/, '');

    const identifiersChanged = {
      nik: normId(formData.nik) !== normId(student.nik),
      nis: normId(formData.nis) !== normId(student.nis),
      nisn: normId(formData.nisn) !== normId(student.nisn),
    };
    const identityChanged =
      identifiersChanged.nik || identifiersChanged.nis || identifiersChanged.nisn ||
      normText(formData.nama) !== normText(student.nama) ||
      normText(formData.namaAyah) !== normText(student.namaAyah) ||
      normText(formData.namaIbu) !== normText(student.namaIbu) ||
      normPhone(formData.hpOrtu) !== normPhone(student.hpOrtu) ||
      normText(formData.tanggalLahir) !== normText(student.tanggalLahir);

    const { blockingMatch, confirmMatch } = decideDuplicateSave(duplicateResult, {
      identifiersChanged,
      identityChanged,
    });

    // Hanya blokir bila identitas yang DIUBAH bentrok dengan santri Aktif lain.
    // Bentrok lama (tidak diubah) atau dengan baris Calon/arsip cukup dikonfirmasi.
    if (blockingMatch) {
      toast({
        title: 'Bentrok Data Santri (Duplikat)',
        description: `Tidak dapat menyimpan: ${blockingMatch.reason} (Santri: "${blockingMatch.matchedStudent.nama}" - ${blockingMatch.matchedStudent.tingkat || ''} ${blockingMatch.matchedStudent.kelas || ''}).`,
        variant: 'destructive',
      });
      return;
    }

    if (confirmMatch) {
      const ok = await confirm({
        title: 'Ditemukan kemiripan data',
        description: `Data mirip dengan "${confirmMatch.matchedStudent.nama}" (${confirmMatch.matchedStudent.tingkat || ''} kelas ${confirmMatch.matchedStudent.kelas || ''}${confirmMatch.matchedStudent.status ? ` · ${confirmMatch.matchedStudent.status}` : ''}). ${confirmMatch.reason} Tetap simpan perubahan?`,
        confirmLabel: 'Tetap Simpan',
        tone: 'primary',
      });
      if (!ok) return;
    }

    await onSave(payload);
  };

  if (!student) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl shadow-xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <DialogHeader className="border-b pb-3 mb-4">
          <DialogTitle className="text-lg font-black text-slate-800 dark:text-white">Edit Data Santri</DialogTitle>
        </DialogHeader>
        
        <div className="grid gap-5 py-2 text-xs">
          {/* NAMA LENGKAP & ID SANTRI */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="edit-name" className="font-extrabold text-slate-650 dark:text-slate-350">Nama Lengkap</Label>
              <Input
                id="edit-name"
                value={formData.nama}
                onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                className="rounded-xl h-9 text-xs border-slate-200 bg-white dark:bg-slate-900 focus-visible:ring-emerald-500"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="edit-id-santri" className="font-extrabold text-slate-650 dark:text-slate-350 flex items-center gap-1">
                  ID Santri
                  {formData.id_santri && isValidIdSantri(formData.id_santri) && (
                    <span className="text-[10px] text-emerald-600 font-bold">✓</span>
                  )}
                </Label>
                {!isHalaqahTeacher && (
                  <button
                    type="button"
                    onClick={handleAutoGenerateId}
                    className="text-[10px] text-emerald-600 hover:text-emerald-700 font-bold flex items-center gap-0.5"
                    title="Generate ID otomatis format [Tahun].[Unit].[NoUrut]"
                  >
                    <Sparkles className="w-3 h-3" /> Auto
                  </button>
                )}
              </div>
              <Input
                id="edit-id-santri"
                value={formData.id_santri || ''}
                onChange={(e) => setFormData({ ...formData, id_santri: e.target.value })}
                disabled={isHalaqahTeacher}
                className="rounded-xl h-9 text-xs font-mono font-bold text-emerald-700 border-emerald-200 bg-emerald-50/50 dark:bg-slate-900"
                placeholder="24.01.001"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            {/* No. Tes */}
            <div className="space-y-1.5">
              <Label htmlFor="edit-notes" className="font-extrabold text-slate-650 dark:text-slate-350">No. Tes SPMB</Label>
              <Input
                id="edit-notes"
                value={formData.noTes || ''}
                onChange={(e) => setFormData({ ...formData, noTes: e.target.value })}
                disabled={isHalaqahTeacher}
                className="rounded-xl h-9 text-xs border-slate-200 bg-white dark:bg-slate-900"
                placeholder="Nomor Tes Masuk"
              />
            </div>
            {/* NIS */}
            <div className="space-y-1.5">
              <Label htmlFor="edit-nis" className="font-extrabold text-blue-700 dark:text-blue-400 flex items-center gap-1">
                NIS (Nomor Induk Santri)
                <span className="text-[10px] bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 px-1 rounded font-bold">Resmi</span>
              </Label>
              <Input
                id="edit-nis"
                value={formData.nis || ''}
                onChange={(e) => setFormData({ ...formData, nis: e.target.value })}
                disabled={isHalaqahTeacher}
                className="rounded-xl h-9 text-xs font-mono font-bold text-blue-700 border-blue-200 bg-blue-50/30 dark:bg-slate-900 focus-visible:ring-blue-500"
                placeholder="Nomor Induk Siswa/Santri"
              />
            </div>
            {/* NISN */}
            <div className="space-y-1.5">
              <Label htmlFor="edit-nisn" className="font-extrabold text-slate-650 dark:text-slate-350">
                NISN {formData.nisn && formData.nisn.length === 9 && <span className="text-amber-500 font-normal text-[10px]">(9 digit - akan otomatis diawali '0')</span>}
              </Label>
              <Input
                id="edit-nisn"
                value={formData.nisn || ''}
                onChange={(e) => setFormData({ ...formData, nisn: e.target.value })}
                onBlur={handleNisnBlur}
                disabled={isHalaqahTeacher}
                className="rounded-xl h-9 text-xs border-slate-200 bg-white dark:bg-slate-900"
                placeholder="Nomor Induk Siswa Nasional (10 digit)"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* NIK */}
            <div className="space-y-1.5">
              <Label htmlFor="edit-nik" className="font-extrabold text-slate-650 dark:text-slate-350">NIK</Label>
              <Input
                id="edit-nik"
                value={formData.nik || ''}
                onChange={(e) => setFormData({ ...formData, nik: e.target.value })}
                disabled={isHalaqahTeacher}
                className="rounded-xl h-9 text-xs border-slate-200 bg-white dark:bg-slate-900"
                placeholder="Nomor Induk Kependudukan (16 digit)"
              />
            </div>
            {/* GENDER / JK */}
            <div className="space-y-1.5">
              <Label htmlFor="edit-gender" className="font-extrabold text-slate-650 dark:text-slate-350">Jenis Kelamin</Label>
              <Select
                value={formData.jenisKelamin || ''}
                onValueChange={(value) => setFormData({ ...formData, jenisKelamin: value })}
                disabled={isHalaqahTeacher}
              >
                <SelectTrigger id="edit-gender" className="rounded-xl h-9 text-xs border-slate-200 bg-white dark:bg-slate-900">
                  <SelectValue placeholder="Pilih Jenis Kelamin" />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectItem value="L">L (Laki-laki)</SelectItem>
                  <SelectItem value="P">P (Perempuan)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* DUPLICATE WARNING BANNER */}
          {duplicateResult.hasDuplicate && (
            <div className="my-1">
              <DuplicateWarning result={duplicateResult} />
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            {/* LEMBAGA */}
            <div className="space-y-1.5">
              <Label htmlFor="edit-institution" className="font-extrabold text-slate-650 dark:text-slate-350">Lembaga</Label>
              <Select
                value={formData.tingkat}
                onValueChange={(value) => setFormData({ ...formData, tingkat: value, lembaga: value })}
                disabled={isHalaqahTeacher}
              >
                <SelectTrigger id="edit-institution" className="rounded-xl h-9 text-xs border-slate-200 bg-white dark:bg-slate-900">
                  <SelectValue placeholder="Pilih Lembaga" />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  {canSeeTkta && <SelectItem value="TKTA">TKTA</SelectItem>}
                  <SelectItem value="MTA">MTA</SelectItem>
                  <SelectItem value="SDITA">SDITA</SelectItem>
                  <SelectItem value="SMPITA">SMPITA</SelectItem>
                  <SelectItem value="SMAITA">SMAITA</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {/* KELAS */}
            <div className="space-y-1.5">
              <Label htmlFor="edit-class" className="font-extrabold text-slate-650 dark:text-slate-350">Kelas</Label>
              <Input
                id="edit-class"
                value={formData.kelas}
                onChange={(e) => setFormData({ ...formData, kelas: e.target.value })}
                className="rounded-xl h-9 text-xs border-slate-200 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* ASRAMA */}
            <div className="space-y-1.5">
              <Label htmlFor="edit-dormitory" className="font-extrabold text-slate-650 dark:text-slate-350">Status Asrama</Label>
              <Input
                id="edit-dormitory"
                value={formData.dormitory}
                onChange={(e) => setFormData({ ...formData, dormitory: e.target.value })}
                disabled={isHalaqahTeacher}
                placeholder="Contoh: Non Asrama, Asrama A"
                className="rounded-xl h-9 text-xs border-slate-200 bg-white dark:bg-slate-900"
              />
            </div>
            {/* ANGKATAN / TAHUN MASUK KURIKULUM */}
            <div className="space-y-1.5">
              <Label htmlFor="edit-angkatan" className="font-extrabold text-slate-650 dark:text-slate-350">
                Angkatan / Tahun Masuk
              </Label>
              <Input
                id="edit-angkatan"
                value={formData.angkatan || ''}
                onChange={(e) => setFormData({ ...formData, angkatan: e.target.value })}
                disabled={isHalaqahTeacher}
                placeholder="Tahun masuk, contoh: 2026"
                className="rounded-xl h-9 text-xs border-slate-200 bg-white dark:bg-slate-900"
              />
              {(() => {
                const eff = resolveEffectiveCurriculumClass(formData);
                if (!eff.isPindahan) return null;
                return (
                  <p className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1">
                    Santri pindahan: kurikulum tahfizh mengikuti <strong>Kelas {eff.kelasEfektif}</strong>
                  </p>
                );
              })()}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* TEMPAT LAHIR */}
            <div className="space-y-1.5">
              <Label htmlFor="edit-birthplace" className="font-extrabold text-slate-650 dark:text-slate-350">Tempat Lahir</Label>
              <Input
                id="edit-birthplace"
                value={formData.tempatLahir || ''}
                onChange={(e) => setFormData({ ...formData, tempatLahir: e.target.value })}
                disabled={isHalaqahTeacher}
                className="rounded-xl h-9 text-xs border-slate-200 bg-white dark:bg-slate-900"
              />
            </div>
            {/* TANGGAL LAHIR */}
            <div className="space-y-1.5">
              <Label htmlFor="edit-birthdate" className="font-extrabold text-slate-650 dark:text-slate-350">Tanggal Lahir</Label>
              <Input
                id="edit-birthdate"
                value={tanggalLahirText}
                onChange={(e) => handleTanggalLahirChange(e.target.value)}
                disabled={isHalaqahTeacher}
                placeholder="hh/bb/tttt, contoh 13/10/2000"
                className="rounded-xl h-9 text-xs border-slate-200 bg-white dark:bg-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* NAMA AYAH */}
            <div className="space-y-1.5">
              <Label htmlFor="edit-father" className="font-extrabold text-slate-650 dark:text-slate-350">Nama Ayah</Label>
              <Input
                id="edit-father"
                value={formData.namaAyah || ''}
                onChange={(e) => setFormData({ ...formData, namaAyah: e.target.value })}
                disabled={isHalaqahTeacher}
                className="rounded-xl h-9 text-xs border-slate-200 bg-white dark:bg-slate-900"
              />
            </div>
            {/* NAMA IBU */}
            <div className="space-y-1.5">
              <Label htmlFor="edit-mother" className="font-extrabold text-slate-650 dark:text-slate-350">Nama Ibu</Label>
              <Input
                id="edit-mother"
                value={formData.namaIbu || ''}
                onChange={(e) => setFormData({ ...formData, namaIbu: e.target.value })}
                disabled={isHalaqahTeacher}
                className="rounded-xl h-9 text-xs border-slate-200 bg-white dark:bg-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* HP ORTU */}
            <div className="space-y-1.5">
              <Label htmlFor="edit-phone" className="font-extrabold text-slate-650 dark:text-slate-350">HP Orang Tua / WA</Label>
              <Input
                id="edit-phone"
                value={formData.hpOrtu || ''}
                onChange={(e) => setFormData({ ...formData, hpOrtu: e.target.value })}
                disabled={isHalaqahTeacher}
                placeholder="Contoh: 0812xxxxxxxx"
                className="rounded-xl h-9 text-xs border-slate-200 bg-white dark:bg-slate-900"
              />
            </div>
            {/* STATUS */}
            <div className="space-y-1.5">
              <Label htmlFor="edit-status" className="font-extrabold text-slate-650 dark:text-slate-350">Status Aktif</Label>
              <Select
                value={formData.status || 'Aktif'}
                onValueChange={(value) => setFormData({ ...formData, status: value })}
                disabled={isHalaqahTeacher}
              >
                <SelectTrigger id="edit-status" className="rounded-xl h-9 text-xs border-slate-200 bg-white dark:bg-slate-900">
                  <SelectValue placeholder="Pilih Status" />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectItem value="Aktif">Aktif</SelectItem>
                  <SelectItem value="Calon">Calon</SelectItem>
                  <SelectItem value="Lulus">Lulus</SelectItem>
                  <SelectItem value="Keluar">Keluar</SelectItem>
                  <SelectItem value="Alumni">Alumni</SelectItem>
                  <SelectItem value="Non-Aktif">Non-Aktif</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* ALAMAT */}
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="edit-address" className="font-extrabold text-slate-650 dark:text-slate-350">Alamat Rumah</Label>
              <Textarea
                id="edit-address"
                value={formData.alamat || ''}
                onChange={(e) => setFormData({ ...formData, alamat: e.target.value })}
                disabled={isHalaqahTeacher}
                className="rounded-xl min-h-[60px] text-xs border-slate-200 bg-white dark:bg-slate-900 resize-y focus-visible:ring-emerald-500"
                placeholder="Masukkan alamat rumah lengkap..."
              />
            </div>
            {/* GURU HALAQAH */}
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="edit-guru-halaqah" className="font-extrabold text-slate-650 dark:text-slate-350">Guru Halaqah</Label>
              {guruHalaqahOptions.length > 0 ? (
                <Select
                  value={formData.guruHalaqah ? (guruHalaqahOptions.find(g => stripTeacherPrefix(g) === stripTeacherPrefix(formData.guruHalaqah || '') || g === formData.guruHalaqah) || formData.guruHalaqah || '__manual__') : '__none__'}
                  onValueChange={(value) => {
                    if (value === '__none__') {
                      setFormData({ ...formData, guruHalaqah: '' });
                    } else if (value === '__manual__') {
                      // Pertahankan nilai yang ada (manual/tidak ada di daftar)
                    } else {
                      setFormData({ ...formData, guruHalaqah: value });
                    }
                  }}
                  disabled={isHalaqahTeacher}
                >
                  <SelectTrigger id="edit-guru-halaqah" className="rounded-xl h-9 text-xs border-slate-200 bg-white dark:bg-slate-900">
                    <SelectValue placeholder="Pilih Guru Halaqah" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl max-h-60">
                    <SelectItem value="__none__" className="text-slate-400 italic text-xs">— Belum ditentukan —</SelectItem>
                    {guruHalaqahOptions.map(guru => (
                      <SelectItem key={guru} value={guru} className="text-xs">{guru}</SelectItem>
                    ))}
                    {/* Tampilkan nilai lama jika tidak ada di daftar resmi */}
                    {formData.guruHalaqah && !guruHalaqahOptions.some(g => stripTeacherPrefix(g) === stripTeacherPrefix(formData.guruHalaqah || '') || g === formData.guruHalaqah) && (
                      <SelectItem value={formData.guruHalaqah} className="text-xs text-amber-600">
                        {formData.guruHalaqah} (tidak ada di daftar)
                      </SelectItem>
                    )}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  id="edit-guru-halaqah"
                  value={formData.guruHalaqah || ''}
                  onChange={(e) => setFormData({ ...formData, guruHalaqah: e.target.value })}
                  disabled={isHalaqahTeacher}
                  placeholder="Nama Guru Halaqah"
                  className="rounded-xl h-9 text-xs border-slate-200 bg-white dark:bg-slate-900"
                />
              )}
            </div>
          </div>
        </div>

        <DialogFooter className="border-t pt-3 mt-4">
          <DialogClose asChild>
            <Button variant="outline" className="rounded-xl h-9 text-xs">Batal</Button>
          </DialogClose>
          <Button onClick={handleSave} disabled={isSaving} className="rounded-xl h-9 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold">
            <Pencil className="mr-1.5 h-3.5 w-3.5" />
            {isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
