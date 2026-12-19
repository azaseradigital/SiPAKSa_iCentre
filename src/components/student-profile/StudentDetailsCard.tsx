import React from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Trash2, Pencil, Printer } from 'lucide-react';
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
import { formatInstitution } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import { resolveOfficialTeacherName } from '@/hooks/useStudentData';
import { punyaPenugasanHalaqah } from '@/utils/guruHalaqahOptions';
import { generateBiodataSantriPDF } from '@/utils/biodataPdfGenerator';
import { generateKeteranganDiriPDF } from '@/utils/keteranganDiriPdfGenerator';
import { pilihNamaKepalaSekolah } from '@/utils/keteranganDiriData';

interface StudentDetails {
  id?: string;
  id_santri?: string;
  nama?: string;
  kelas: string;
  tingkat: string;
  lembaga?: string;
  guruHalaqah?: string;
  dormitory: string;
  points: number;
  noTes?: string;
  nis?: string;
  nisn?: string;
  nik?: string;
  jenisKelamin?: string;
  tempatLahir?: string;
  tanggalLahir?: string;
  alamat?: string;
  alamatOrtu?: string;
  namaAyah?: string;
  namaIbu?: string;
  namaOrangTua?: string;
  hpOrtu?: string;
}

interface StudentDetailsCardProps {
  studentName: string;
  studentDetails: StudentDetails | null;
  loading: boolean;
  isDeleting: boolean;
  isDeletingViolations: boolean;
  onEdit: () => void;
  onDeleteStudent: () => void;
  onDeleteAllViolations: () => void;
}

export const StudentDetailsCard: React.FC<StudentDetailsCardProps> = ({
  studentName,
  studentDetails,
  loading,
  isDeleting,
  isDeletingViolations,
  onEdit,
  onDeleteStudent,
  onDeleteAllViolations,
}) => {
  const { role, roles, position, positions, assignedHalaqahId, assignedHalaqahName, assignedHalaqahIds } = useAuth();
  const isAdmin = React.useMemo(() => {
    const userRoles = roles || [];
    const userPositions = positions || [];
    return role === 'admin' ||
      role === 'super_admin' ||
      role === 'superadmin' ||
      userRoles.includes('admin') ||
      userRoles.includes('super_admin') ||
      userRoles.includes('superadmin') ||
      position === 'TU' ||
      position === 'Tata Usaha' ||
      position === 'Kepala Sekolah' ||
      position === 'Admin' ||
      position === 'Super Admin' ||
      userPositions.includes('TU') ||
      userPositions.includes('Tata Usaha') ||
      userPositions.includes('Kepala Sekolah') ||
      userPositions.includes('Admin') ||
      userPositions.includes('Super Admin');
  }, [role, roles, position, positions]);

  const { authorizedStaffList } = useAuthorizedStaff();

  const isHalaqahTeacher = React.useMemo(() => {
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
      p.includes('tata usaha') ||
      p.includes('kepala sekolah')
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

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-1/3" />
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </CardContent>
        <CardFooter className="flex justify-end gap-2">
          <Skeleton className="h-10 w-24" />
          <Skeleton className="h-10 w-24" />
          <Skeleton className="h-10 w-24" />
        </CardFooter>
      </Card>
    );
  }

  if (!studentDetails) {
    return null; // Or a message indicating student not found, handled by parent
  }

  const formatGender = (gender?: string) => {
    if (!gender) return '—';
    const g = gender.toUpperCase();
    if (g === 'L' || g.includes('LAKI')) return 'Laki-laki';
    if (g === 'P' || g.includes('PEREMPUAN')) return 'Perempuan';
    return gender;
  };

  const formatTTL = (tempat?: string, tanggal?: string) => {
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

  const isLaki =
    (studentDetails.jenisKelamin || '').toUpperCase() === 'L' ||
    (studentDetails.jenisKelamin || '').toUpperCase().includes('LAKI');
  const isPerempuan =
    (studentDetails.jenisKelamin || '').toUpperCase() === 'P' ||
    (studentDetails.jenisKelamin || '').toUpperCase().includes('PEREMPUAN');

  return (
    <Card className="border border-slate-200 dark:border-slate-800 shadow-md overflow-hidden bg-white dark:bg-[#121417]">
      <CardHeader className="bg-slate-50 dark:bg-[#181b20] border-b border-slate-200 dark:border-slate-800/80 py-4 px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base sm:text-lg font-black tracking-wider text-slate-900 dark:text-white uppercase flex items-center gap-2">
              BIODATA SANTRI
            </CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Pondok Pesantren Islamic Centre At-Tauhid
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold px-3 py-1 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 rounded-lg border border-emerald-200 dark:border-emerald-800/60">
              {formatInstitution(studentDetails.lembaga || studentDetails.tingkat)}
            </span>
            <span className="text-xs font-bold px-3 py-1 bg-slate-200/80 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-lg border border-slate-300/60 dark:border-slate-700">
              Kelas {studentDetails.kelas}
            </span>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="p-4 sm:p-6">
        {/* TABEL BIODATA SANTRI */}
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-100 dark:bg-[#1e2229] border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 font-bold">
                <th className="py-3 px-3 sm:px-4 text-center w-12 sm:w-16 border-r border-slate-200 dark:border-slate-800">No</th>
                <th className="py-3 px-3 sm:px-4 text-left w-2/5 sm:w-1/3 border-r border-slate-200 dark:border-slate-800">Data Identitas</th>
                <th className="py-3 px-3 sm:px-4 text-left">Keterangan / Isian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 bg-white dark:bg-[#14171c]">
              {/* 1. Nama Lengkap Santri */}
              <tr className="hover:bg-slate-50/60 dark:hover:bg-[#191d24]/60 transition-colors">
                <td className="py-3 px-3 sm:px-4 text-center font-bold text-slate-600 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800">1.</td>
                <td className="py-3 px-3 sm:px-4 font-bold text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800">Nama Lengkap Santri</td>
                <td className="py-3 px-3 sm:px-4 font-bold text-slate-900 dark:text-white">
                  <span className="text-slate-400 font-normal mr-2">:</span>
                  {studentName || '—'}
                </td>
              </tr>

              {/* 2. Nomor Induk Santri (NIS) */}
              <tr className="hover:bg-slate-50/60 dark:hover:bg-[#191d24]/60 transition-colors">
                <td className="py-3 px-3 sm:px-4 text-center font-bold text-slate-600 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800">2.</td>
                <td className="py-3 px-3 sm:px-4 font-bold text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800">
                  <span className="flex items-center gap-1.5">
                    Nomor Induk Santri (NIS)
                    <span className="text-[10px] font-semibold text-blue-600 bg-blue-50 dark:bg-blue-950/50 px-1.5 py-0.5 rounded border border-blue-200">Resmi</span>
                  </span>
                </td>
                <td className="py-3 px-3 sm:px-4 font-bold font-mono text-slate-900 dark:text-white">
                  <span className="text-slate-400 font-normal font-sans mr-2">:</span>
                  {studentDetails.nis || <span className="text-slate-400 font-normal italic">Belum ada NIS</span>}
                </td>
              </tr>

              {/* 3. Nomor Induk Siswa Nasional (NISN) */}
              <tr className="hover:bg-slate-50/60 dark:hover:bg-[#191d24]/60 transition-colors">
                <td className="py-3 px-3 sm:px-4 text-center font-bold text-slate-600 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800">3.</td>
                <td className="py-3 px-3 sm:px-4 font-bold text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800">Nomor Induk Siswa Nasional (NISN)</td>
                <td className="py-3 px-3 sm:px-4 font-bold font-mono text-slate-900 dark:text-white">
                  <span className="text-slate-400 font-normal font-sans mr-2">:</span>
                  {studentDetails.nisn || '—'}
                </td>
              </tr>

              {/* 4. Nomor Induk Kependudukan (NIK) */}
              <tr className="hover:bg-slate-50/60 dark:hover:bg-[#191d24]/60 transition-colors">
                <td className="py-3 px-3 sm:px-4 text-center font-bold text-slate-600 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800">4.</td>
                <td className="py-3 px-3 sm:px-4 font-bold text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800">Nomor Induk Kependudukan (NIK)</td>
                <td className="py-3 px-3 sm:px-4 font-bold font-mono text-slate-900 dark:text-white">
                  <span className="text-slate-400 font-normal font-sans mr-2">:</span>
                  {studentDetails.nik || '—'}
                </td>
              </tr>

              {/* 5. ID Santri (ID Sistem Internal SiPAKSa) */}
              <tr className="hover:bg-slate-50/60 dark:hover:bg-[#191d24]/60 transition-colors">
                <td className="py-3 px-3 sm:px-4 text-center font-bold text-slate-600 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800">5.</td>
                <td className="py-3 px-3 sm:px-4 font-bold text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800">
                  <span className="flex items-center gap-1.5">
                    ID Santri (SiPAKSa / Kartu)
                    <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 rounded border border-emerald-200">Sistem</span>
                  </span>
                </td>
                <td className="py-3 px-3 sm:px-4 font-bold font-mono text-emerald-700 dark:text-emerald-400">
                  <span className="text-slate-400 font-normal font-sans mr-2">:</span>
                  {studentDetails.id_santri || '—'}
                </td>
              </tr>

              {/* 6. Jenis Kelamin */}
              <tr className="hover:bg-slate-50/60 dark:hover:bg-[#191d24]/60 transition-colors">
                <td className="py-3 px-3 sm:px-4 text-center font-bold text-slate-600 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800">6.</td>
                <td className="py-3 px-3 sm:px-4 font-bold text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800">Jenis Kelamin</td>
                <td className="py-3 px-3 sm:px-4 text-slate-900 dark:text-slate-100">
                  <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                    <span className="text-slate-400 mr-[-8px] sm:mr-[-16px]">:</span>
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <span className={`inline-flex items-center justify-center w-4 h-4 rounded border text-xs font-bold ${isLaki ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-400 dark:border-slate-600 text-transparent'}`}>
                        ✓
                      </span>
                      <span className={isLaki ? 'font-bold text-emerald-700 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-400'}>
                        Laki-laki
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <span className={`inline-flex items-center justify-center w-4 h-4 rounded border text-xs font-bold ${isPerempuan ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-400 dark:border-slate-600 text-transparent'}`}>
                        ✓
                      </span>
                      <span className={isPerempuan ? 'font-bold text-emerald-700 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-400'}>
                        Perempuan
                      </span>
                    </span>
                  </div>
                </td>
              </tr>

              {/* 7. Tempat, Tanggal Lahir */}
              <tr className="hover:bg-slate-50/60 dark:hover:bg-[#191d24]/60 transition-colors">
                <td className="py-3 px-3 sm:px-4 text-center font-bold text-slate-600 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800">7.</td>
                <td className="py-3 px-3 sm:px-4 font-bold text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800">Tempat, Tanggal Lahir</td>
                <td className="py-3 px-3 sm:px-4 font-semibold text-slate-900 dark:text-slate-100">
                  <span className="text-slate-400 font-normal mr-2">:</span>
                  {formatTTL(studentDetails.tempatLahir, studentDetails.tanggalLahir)}
                </td>
              </tr>

              {/* 8. Nama Orang Tua */}
              <tr className="bg-slate-50/40 dark:bg-[#161a20]/40">
                <td className="py-2.5 px-3 sm:px-4 text-center font-bold text-slate-600 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800">8.</td>
                <td className="py-2.5 px-3 sm:px-4 font-bold text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800" colSpan={2}>
                  Nama Orang Tua
                </td>
              </tr>

              {/* 8.a Nama Ayah */}
              <tr className="hover:bg-slate-50/60 dark:hover:bg-[#191d24]/60 transition-colors">
                <td className="py-2.5 px-3 sm:px-4 text-center text-slate-400 border-r border-slate-200 dark:border-slate-800"></td>
                <td className="py-2.5 px-3 sm:px-4 pl-6 sm:pl-8 font-medium text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800">
                  a. Nama Ayah
                </td>
                <td className="py-2.5 px-3 sm:px-4 font-semibold text-slate-900 dark:text-slate-100">
                  <span className="text-slate-400 font-normal mr-2">:</span>
                  {studentDetails.namaAyah || (!studentDetails.namaIbu ? studentDetails.namaOrangTua : '') || '—'}
                </td>
              </tr>

              {/* 8.b Nama Ibu */}
              <tr className="hover:bg-slate-50/60 dark:hover:bg-[#191d24]/60 transition-colors">
                <td className="py-2.5 px-3 sm:px-4 text-center text-slate-400 border-r border-slate-200 dark:border-slate-800"></td>
                <td className="py-2.5 px-3 sm:px-4 pl-6 sm:pl-8 font-medium text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800">
                  b. Nama Ibu
                </td>
                <td className="py-2.5 px-3 sm:px-4 font-semibold text-slate-900 dark:text-slate-100">
                  <span className="text-slate-400 font-normal mr-2">:</span>
                  {studentDetails.namaIbu || '—'}
                </td>
              </tr>

              {/* 9. No. HP Orang Tua / WhatsApp */}
              <tr className="hover:bg-slate-50/60 dark:hover:bg-[#191d24]/60 transition-colors">
                <td className="py-3 px-3 sm:px-4 text-center font-bold text-slate-600 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800">9.</td>
                <td className="py-3 px-3 sm:px-4 font-bold text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800">No. HP Orang Tua / WA</td>
                <td className="py-3 px-3 sm:px-4 font-semibold text-slate-900 dark:text-slate-100">
                  <span className="text-slate-400 font-normal mr-2">:</span>
                  {studentDetails.hpOrtu || '—'}
                </td>
              </tr>

              {/* 10. Alamat Orang Tua */}
              <tr className="hover:bg-slate-50/60 dark:hover:bg-[#191d24]/60 transition-colors">
                <td className="py-3 px-3 sm:px-4 text-center font-bold text-slate-600 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800">10.</td>
                <td className="py-3 px-3 sm:px-4 font-bold text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800">Alamat Orang Tua</td>
                <td className="py-3 px-3 sm:px-4 font-semibold text-slate-900 dark:text-slate-100">
                  <div className="flex items-start gap-2">
                    <span className="text-slate-400 font-normal">:</span>
                    <span className="leading-relaxed">
                      {studentDetails.alamatOrtu || studentDetails.alamat || '—'}
                    </span>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Informasi Tambahan / Akademik & Asrama */}
        <div className="mt-5 pt-4 border-t border-dashed border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50/60 dark:bg-[#181b20]/60 p-3.5 rounded-xl text-xs">
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">NIS Santri</p>
            <p className="font-bold font-mono text-slate-800 dark:text-slate-200">{studentDetails.nis || '—'}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Status Asrama</p>
            <p className="font-bold text-slate-800 dark:text-slate-200">{studentDetails.dormitory || '—'}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Guru Halaqah</p>
            <p className="font-bold text-slate-800 dark:text-slate-200 truncate">
              {studentDetails.guruHalaqah ? (resolveOfficialTeacherName(studentDetails.guruHalaqah, authorizedStaffList) || studentDetails.guruHalaqah) : '—'}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Total Poin</p>
            <p className={`font-black ${studentDetails.points > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
              {studentDetails.points ?? 0}
            </p>
          </div>
        </div>
      </CardContent>
      <CardFooter className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-end gap-2 p-4 sm:p-6 border-t border-slate-100 dark:border-slate-800/80">
        <Button
          variant="outline"
          onClick={() => generateBiodataSantriPDF({
            nama: studentName,
            ...studentDetails
          })}
          className="w-full sm:w-auto text-xs font-bold rounded-xl h-9 text-emerald-700 dark:text-emerald-450 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800"
        >
          <Printer className="mr-2 h-3.5 w-3.5" />
          Cetak Biodata
        </Button>

        <Button
          variant="outline"
          onClick={() => generateKeteranganDiriPDF(
            { ...studentDetails, nama: studentName },
            { kepalaSekolah: pilihNamaKepalaSekolah(authorizedStaffList, studentDetails?.tingkat) },
          )}
          className="w-full sm:w-auto text-xs font-bold rounded-xl h-9 text-info hover:bg-info/10 border-info/30"
        >
          <Printer className="mr-2 h-3.5 w-3.5" />
          Cetak Keterangan Diri
        </Button>

        <Button
          variant="outline"
          onClick={onEdit}
          disabled={!isAdmin && !isHalaqahTeacher}
          className="w-full sm:w-auto text-xs font-bold rounded-xl h-9"
        >
          <Pencil className="mr-2 h-3.5 w-3.5" />
          Edit Data
        </Button>

        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="outline"
              disabled={!isAdmin || isDeletingViolations}
              className="w-full sm:w-auto text-xs font-bold rounded-xl h-9 text-amber-600 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/20"
            >
              <Trash2 className="mr-2 h-3.5 w-3.5" />
              Hapus Riwayat Pelanggaran
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Hapus Semua Riwayat Pelanggaran?</AlertDialogTitle>
              <AlertDialogDescription>
                Tindakan ini akan menghapus <span className="font-bold">SEMUA</span> riwayat pelanggaran untuk santri <span className="font-bold">{studentName}</span>. Data santri itu sendiri (nama, kelas, lembaga, poin) <span className="font-bold">TIDAK AKAN</span> dihapus, tetapi total poinnya akan diatur ulang ke 0. Tindakan ini tidak dapat dibatalkan. Apakah Anda yakin?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Batal</AlertDialogCancel>
              <AlertDialogAction onClick={onDeleteAllViolations} disabled={isDeletingViolations}>
                {isDeletingViolations ? 'Menghapus...' : 'Ya, Hapus Riwayat'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="destructive"
              disabled={!isAdmin || isDeleting}
              className="w-full sm:w-auto text-xs font-bold rounded-xl h-9 shadow-sm"
            >
              <Trash2 className="mr-2 h-3.5 w-3.5" />
              Hapus Santri
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Apakah Anda yakin?</AlertDialogTitle>
              <AlertDialogDescription>
                Tindakan ini akan menghapus santri <span className="font-bold">{studentName}</span> secara permanen, termasuk semua riwayat absensi dan pelanggarannya. Tindakan ini tidak dapat dibatalkan.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Batal</AlertDialogCancel>
              <AlertDialogAction onClick={onDeleteStudent} disabled={isDeleting}>
                {isDeleting ? 'Menghapus...' : 'Ya, Hapus Permanen'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardFooter>
    </Card>
  );
};