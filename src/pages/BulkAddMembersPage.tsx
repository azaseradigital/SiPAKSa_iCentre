import React, { useState, useMemo } from 'react';
import { useStudentData } from '@/hooks/useStudentData';
import { AdminDataService, AsramaData } from '@/services/adminDataService';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { 
  Upload, 
  CheckCircle2, 
  AlertCircle, 
  XCircle, 
  Download,
  Search,
  Users,
  UserPlus,
  Save,
  RefreshCw,
  Trash2
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { studentsApi } from '@/services/sipaksaApi';
import { invalidateStudentCache } from '@/services/globalStudentCache';
import { formatInstitution } from '@/lib/utils';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';

interface StudentToAdd {
  nama: string;
  nis: string;
  nisn: string;
  nik: string;
  kelas: string;
  lembaga: string;
  status: 'new' | 'existing' | 'duplicate';
  existingId?: string;
  existingData?: any;
  rowIndex: number;
}

export default function BulkAddMembersPage() {
  const { students, loading } = useStudentData({ ignoreIsolation: true });
  const { toast } = useToast();
  const [asramaList, setAsramaList] = useState<AsramaData[]>([]);
  const [studentsToAdd, setStudentsToAdd] = useState<StudentToAdd[]>([]);
  const [selectedAsrama, setSelectedAsrama] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'new' | 'existing' | 'duplicate'>('all');
  const [isConfirmDialogOpen, setIsConfirmDialogOpen] = useState(false);
  const [processingProgress, setProcessingProgress] = useState(0);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // Load asrama data
  React.useEffect(() => {
    const unsubscribe = AdminDataService.subscribeToAsrama(setAsramaList);
    return unsubscribe;
  }, []);

  // Check if student exists in database
  const checkStudentExists = (nama: string, nis: string, nisn: string, nik: string): { exists: boolean; student?: any } => {
    // Priority 1: Check by NISN (most reliable)
    if (nisn) {
      const byNisn = students.find(s => s.nisn && s.nisn.toString().toLowerCase() === nisn.toString().toLowerCase());
      if (byNisn) return { exists: true, student: byNisn };
    }

    // Priority 2: Check by NIK (very reliable)
    if (nik) {
      const byNik = students.find(s => s.nik && s.nik.toString().toLowerCase() === nik.toString().toLowerCase());
      if (byNik) return { exists: true, student: byNik };
    }

    // Priority 3: Check by NIS (reliable)
    if (nis) {
      const byNis = students.find(s => s.nis && s.nis.toString().toLowerCase() === nis.toString().toLowerCase());
      if (byNis) return { exists: true, student: byNis };
    }

    // Priority 4: Check by name (fuzzy matching)
    const normalizeName = (name: string) => {
      return name.toLowerCase().replace(/[^a-z0-9]/g, '').trim();
    };

    const normalizedInput = normalizeName(nama);
    const byName = students.find(s => {
      const normalizedDb = normalizeName(s.nama);
      return normalizedDb === normalizedInput || 
             (normalizedInput.length > 6 && normalizedDb.includes(normalizedInput)) ||
             (normalizedDb.length > 6 && normalizedInput.includes(normalizedDb));
    });

    if (byName) return { exists: true, student: byName };
    return { exists: false };
  };

  // Process Excel data
  const processExcelData = (data: any[]): StudentToAdd[] => {
    const processed: StudentToAdd[] = [];
    const seenNisn = new Set<string>();
    const seenNik = new Set<string>();
    const seenNis = new Set<string>();
    const seenNames = new Set<string>();

    data.forEach((row, index) => {
      const nama = (row['Nama'] || row['Nama Santri'] || row['nama'] || row['NAMA'] || '').toString().trim();
      const nis = (row['NIS'] || row['nis'] || '').toString().trim();
      const nisn = (row['NISN'] || row['nisn'] || '').toString().trim();
      const nik = (row['NIK'] || row['nik'] || '').toString().trim();
      const kelas = (row['Kelas'] || row['kelas'] || '').toString().trim();
      const lembaga = (row['Lembaga'] || row['Tingkat'] || row['lembaga'] || row['tingkat'] || '').toString().trim();

      if (!nama) return; // Skip empty names

      let status: 'new' | 'existing' | 'duplicate' = 'new';
      let existingId: string | undefined;
      let existingData: any | undefined;

      // Check for duplicates in current Excel
      const nameKey = nama.toLowerCase();
      const nisKey = nis.toLowerCase();
      const nisnKey = nisn.toLowerCase();
      const nikKey = nik.toLowerCase();
      
      if ((nisn && seenNisn.has(nisnKey)) || 
          (nik && seenNik.has(nikKey)) || 
          (nis && seenNis.has(nisKey)) || 
          seenNames.has(nameKey)) {
        status = 'duplicate';
      } else {
        // Check if exists in database
        const { exists, student } = checkStudentExists(nama, nis, nisn, nik);
        if (exists && student) {
          status = 'existing';
          existingId = student.id;
          existingData = student;
        }

        // Mark as seen
        if (nisn) seenNisn.add(nisnKey);
        if (nik) seenNik.add(nikKey);
        if (nis) seenNis.add(nisKey);
        seenNames.add(nameKey);
      }

      processed.push({
        nama,
        nis,
        nisn,
        nik,
        kelas,
        lembaga,
        status,
        existingId,
        existingData,
        rowIndex: index + 1
      });
    });

    return processed;
  };

  // Handle Excel upload
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    toast({ title: 'Memproses file...', description: 'Sedang membaca data Excel' });

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json<any>(worksheet);

      const processed = processExcelData(data);
      setStudentsToAdd(processed);

      toast({ 
        title: 'Berhasil!', 
        description: `${processed.length} data berhasil diproses`,
        variant: 'default'
      });
    } catch (error) {
      toast({ 
        title: 'Gagal membaca file', 
        description: 'Pastikan format Excel benar',
        variant: 'destructive'
      });
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Remove student from list
  const removeStudent = (index: number) => {
    const updated = studentsToAdd.filter((_, i) => i !== index);
    setStudentsToAdd(updated);
  };

  // Handle bulk add
  const handleBulkAdd = async () => {
    if (!selectedAsrama) {
      toast({ 
        title: 'Pilih Asrama', 
        description: 'Silakan pilih asrama tujuan terlebih dahulu',
        variant: 'destructive'
      });
      return;
    }

    const toProcess = studentsToAdd.filter(s => s.status !== 'duplicate');
    if (toProcess.length === 0) {
      toast({ 
        title: 'Tidak ada data', 
        description: 'Tidak ada santri yang bisa diproses',
        variant: 'default'
      });
      return;
    }

    setIsConfirmDialogOpen(true);
  };

  const confirmBulkAdd = async () => {
    const toProcess = studentsToAdd.filter(s => s.status !== 'duplicate');
    
    setIsProcessing(true);
    setIsConfirmDialogOpen(false);
    setProcessingProgress(0);

    try {
      const existingIds: string[] = [];
      const newStudents: any[] = [];
      let newCount = 0;
      let updateCount = 0;

      for (let i = 0; i < toProcess.length; i++) {
        const student = toProcess[i];
        setProcessingProgress(Math.round(((i + 1) / toProcess.length) * 100));

        if (student.status === 'existing' && student.existingId) {
          // Update existing student's asrama
          existingIds.push(student.existingId);
          updateCount++;
        } else if (student.status === 'new') {
          // Santri baru, ID dibuat di sisi klien lalu disimpan ke Cloudflare D1
          newStudents.push({
            id: crypto.randomUUID(),
            nama: student.nama,
            nis: student.nis,
            nisn: student.nisn || '',
            nik: student.nik || '',
            kelas: student.kelas,
            tingkat: formatInstitution(student.lembaga || '') || student.lembaga || '',
            dormitory: selectedAsrama,
            points: 0,
            status: 'Aktif',
            namaHalaqah: '',
            guruHalaqah: '',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
          newCount++;
        }
      }

      // Simpan ke Cloudflare D1 (maks 500 santri per request)
      for (let i = 0; i < newStudents.length; i += 500) {
        await studentsApi.bulkCreate(newStudents.slice(i, i + 500) as any);
      }
      if (existingIds.length > 0) {
        await studentsApi.bulkPatch(existingIds, { dormitory: selectedAsrama });
      }
      invalidateStudentCache();

      toast({ 
        title: 'Berhasil!', 
        description: `${newCount} santri baru ditambahkan, ${updateCount} santri diupdate ke ${selectedAsrama}`,
        variant: 'default'
      });

      // Reset form
      setStudentsToAdd([]);
      setSelectedAsrama('');
      setProcessingProgress(0);
    } catch (error) {
      toast({ 
        title: 'Gagal memproses', 
        description: 'Terjadi kesalahan saat menyimpan data',
        variant: 'destructive'
      });
    } finally {
      setIsProcessing(false);
    }
  };

  // Export template
  const handleExportTemplate = () => {
    const templateData = [
      {
        'No': 1,
        'NISN': '0103940406',
        'NIK': '19040221110000',
        'Nama': 'Zahid Azzam Ramadhan',
        'NIS': '001',
        'Kelas': '10A',
        'Lembaga': 'SMAITA'
      },
      {
        'No': 2,
        'NISN': '0004188556',
        'NIK': '19710210000000',
        'Nama': 'Hizfar Fahlavi',
        'NIS': '002',
        'Kelas': '10A',
        'Lembaga': 'SMAITA'
      },
      {
        'No': 3,
        'NISN': '0061055465',
        'NIK': '31710090908000',
        'Nama': 'Dzikril Huda',
        'NIS': '003',
        'Kelas': '10B',
        'Lembaga': 'SMAITA'
      },
      {
        'No': 4,
        'NISN': '0061998604',
        'NIK': '19710110000000',
        'Nama': 'Ilpan Nuriski',
        'NIS': '004',
        'Kelas': '11A',
        'Lembaga': 'SMAITA'
      },
      {
        'No': 5,
        'NISN': '0068474652',
        'NIK': '18050114120800',
        'Nama': 'Yoga Fadli',
        'NIS': '005',
        'Kelas': '11B',
        'Lembaga': 'SMAITA'
      }
    ];

    const ws = XLSX.utils.json_to_sheet(templateData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template');
    XLSX.writeFile(wb, 'template-bulk-add-members.xlsx');

    toast({ 
      title: 'Template Downloaded', 
      description: 'Template Excel berhasil didownload dengan format lengkap (NISN, NIK)',
      variant: 'default'
    });
  };

  // Filtered results
  const filteredStudents = useMemo(() => {
    return studentsToAdd.filter(s => {
      const matchesSearch = searchQuery === '' || 
        s.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
        String(s.nis).toLowerCase().includes(searchQuery.toLowerCase()) ||
        String(s.nisn).toLowerCase().includes(searchQuery.toLowerCase()) ||
        String(s.nik).toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.kelas.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesFilter = filterStatus === 'all' || s.status === filterStatus;
      
      return matchesSearch && matchesFilter;
    });
  }, [studentsToAdd, searchQuery, filterStatus]);

  // Statistics
  const stats = useMemo(() => {
    return {
      total: studentsToAdd.length,
      new: studentsToAdd.filter(s => s.status === 'new').length,
      existing: studentsToAdd.filter(s => s.status === 'existing').length,
      duplicate: studentsToAdd.filter(s => s.status === 'duplicate').length
    };
  }, [studentsToAdd]);

  return (
    <div className="flex flex-col">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-600 to-teal-600 p-8 md:p-10 text-white shadow-lg">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center gap-4 mb-6">
            <div className="p-4 bg-white/20 rounded-2xl backdrop-blur-md">
              <UserPlus className="w-8 h-8" />
            </div>
            <div>
              <h1 className="text-3xl font-black tracking-tight">Bulk Add Members Tool</h1>
              <p className="text-emerald-50/80 font-medium mt-1">Tambah banyak santri sekaligus ke asrama</p>
            </div>
          </div>

          {studentsToAdd.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-white/10 backdrop-blur-sm p-4 rounded-2xl border border-white/10">
                <p className="text-xs font-bold text-emerald-200 uppercase tracking-wider mb-1">Total Data</p>
                <p className="text-2xl font-black">{stats.total}</p>
              </div>
              <div className="bg-white/10 backdrop-blur-sm p-4 rounded-2xl border border-white/10">
                <p className="text-xs font-bold text-green-200 uppercase tracking-wider mb-1">Santri Baru</p>
                <p className="text-2xl font-black">{stats.new}</p>
              </div>
              <div className="bg-white/10 backdrop-blur-sm p-4 rounded-2xl border border-white/10">
                <p className="text-xs font-bold text-yellow-200 uppercase tracking-wider mb-1">Sudah Ada</p>
                <p className="text-2xl font-black">{stats.existing}</p>
              </div>
              <div className="bg-white/10 backdrop-blur-sm p-4 rounded-2xl border border-white/10">
                <p className="text-xs font-bold text-red-200 uppercase tracking-wider mb-1">Duplikat</p>
                <p className="text-2xl font-black">{stats.duplicate}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 space-y-6">
        {/* Upload Section */}
        {studentsToAdd.length === 0 && (
          <Card className="rounded-[2rem] border-none shadow-xl bg-white dark:bg-card">
            <CardHeader className="p-8">
              <CardTitle className="text-2xl font-black">Upload Excel</CardTitle>
              <CardDescription className="text-base font-medium">
                Upload file Excel yang berisi daftar santri untuk ditambahkan ke asrama. 
                Kolom NISN dan NIK akan meningkatkan akurasi deteksi santri existing.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-8 pt-0 space-y-6">
              <div className="border-2 border-dashed border-slate-200 dark:border-border rounded-3xl p-12 text-center hover:border-emerald-400 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/40 transition-all cursor-pointer"
                   onClick={() => fileInputRef.current?.click()}>
                <Upload className="w-16 h-16 mx-auto text-slate-600 dark:text-slate-300 mb-4" />
                <p className="text-lg font-bold text-slate-700 dark:text-slate-200 mb-2">Klik untuk upload Excel</p>
                <p className="text-sm text-slate-600 dark:text-slate-300 font-medium">Format: .xlsx atau .xls</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 font-medium mt-2">
                  Kolom yang diperlukan: <strong>Nama, NIS</strong><br/>
                  Kolom opsional: <strong>NISN, NIK, Kelas, Lembaga</strong><br/>
                  <span className="text-emerald-700 dark:text-emerald-400">NISN & NIK meningkatkan akurasi deteksi existing santri</span>
                </p>
              </div>

              <div className="flex justify-center">
                <Button
                  onClick={handleExportTemplate}
                  variant="outline"
                  className="h-12 rounded-xl font-bold border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download Template Excel
                </Button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={handleFileUpload}
                disabled={isProcessing}
              />
            </CardContent>
          </Card>
        )}

        {/* Results Section */}
        {studentsToAdd.length > 0 && (
          <>
            {/* Control Bar */}
            <Card className="rounded-[2rem] border-none shadow-xl bg-white dark:bg-card">
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row gap-4">
                  <div className="relative flex-1">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600 dark:text-slate-300" size={20} />
                    <Input
                      placeholder="Cari nama, NIS, NISN, NIK, atau kelas..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-12 h-12 bg-slate-50 dark:bg-muted/50 border-none rounded-xl font-bold"
                    />
                  </div>
                  <Select value={filterStatus} onValueChange={(v: any) => setFilterStatus(v)}>
                    <SelectTrigger className="w-full md:w-48 h-12 rounded-xl border-none bg-slate-50 dark:bg-muted/50 font-bold">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value="all">Semua Status</SelectItem>
                      <SelectItem value="new">Santri Baru</SelectItem>
                      <SelectItem value="existing">Sudah Ada</SelectItem>
                      <SelectItem value="duplicate">Duplikat</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={selectedAsrama} onValueChange={setSelectedAsrama}>
                    <SelectTrigger className="w-full md:w-64 h-12 rounded-xl border-none bg-slate-50 dark:bg-muted/50 font-bold">
                      <SelectValue placeholder="Pilih Asrama Tujuan" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value="Non Asrama">Non Asrama</SelectItem>
                      {asramaList.map(asrama => (
                        <SelectItem key={asrama.id} value={asrama.name}>
                          {asrama.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    onClick={() => fileInputRef.current?.click()}
                    variant="outline"
                    className="h-12 rounded-xl font-bold border-slate-200 dark:border-border"
                  >
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Upload Baru
                  </Button>
                  <Button
                    onClick={handleBulkAdd}
                    disabled={isProcessing || !selectedAsrama}
                    className="h-12 rounded-xl font-black bg-gradient-to-r from-emerald-600 to-teal-600"
                  >
                    <Save className="w-4 h-4 mr-2" />
                    Tambah ke Asrama
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Progress Bar */}
            {isProcessing && processingProgress > 0 && (
              <Card className="rounded-[2rem] border-none shadow-xl bg-white dark:bg-card">
                <CardContent className="p-6">
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm font-bold">
                      <span>Memproses data...</span>
                      <span>{processingProgress}%</span>
                    </div>
                    <Progress value={processingProgress} className="h-2" />
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Results Table */}
            <Card className="rounded-[2rem] border-none shadow-xl bg-white dark:bg-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-muted text-muted-foreground">
                    <tr>
                      <th className="px-6 py-4 text-left text-xs font-black uppercase tracking-widest">No</th>
                      <th className="px-6 py-4 text-left text-xs font-black uppercase tracking-widest">Nama</th>
                      <th className="px-6 py-4 text-left text-xs font-black uppercase tracking-widest">NIS</th>
                      <th className="px-6 py-4 text-left text-xs font-black uppercase tracking-widest">NISN</th>
                      <th className="px-6 py-4 text-left text-xs font-black uppercase tracking-widest">NIK</th>
                      <th className="px-6 py-4 text-left text-xs font-black uppercase tracking-widest">Kelas</th>
                      <th className="px-6 py-4 text-left text-xs font-black uppercase tracking-widest">Lembaga</th>
                      <th className="px-6 py-4 text-left text-xs font-black uppercase tracking-widest">Status</th>
                      <th className="px-6 py-4 text-left text-xs font-black uppercase tracking-widest">Info</th>
                      <th className="px-6 py-4 text-left text-xs font-black uppercase tracking-widest">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-border">
                    {filteredStudents.map((student, index) => (
                      <tr key={index} className="hover:bg-slate-50 dark:hover:bg-muted/50 transition-colors">
                        <td className="px-6 py-4 text-sm font-bold text-slate-600 dark:text-slate-300">{student.rowIndex}</td>
                        <td className="px-6 py-4">
                          <p className="text-sm font-black text-slate-800 dark:text-slate-100">{student.nama}</p>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{student.nis || '-'}</p>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-xs font-bold text-slate-600 dark:text-slate-300">{student.nisn || '-'}</p>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-xs font-bold text-slate-600 dark:text-slate-300">{student.nik || '-'}</p>
                        </td>
                        <td className="px-6 py-4">
                          <Badge variant="outline" className="text-xs font-bold border-slate-200 dark:border-border text-slate-600 dark:text-slate-300">
                            {student.kelas || '-'}
                          </Badge>
                        </td>
                        <td className="px-6 py-4">
                          <Badge variant="outline" className="text-xs font-bold border-slate-200 dark:border-border text-slate-600 dark:text-slate-300">
                            {student.lembaga || '-'}
                          </Badge>
                        </td>
                        <td className="px-6 py-4">
                          {student.status === 'new' && (
                            <Badge className="bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-none">
                              <UserPlus className="w-3 h-3 mr-1" />
                              Baru
                            </Badge>
                          )}
                          {student.status === 'existing' && (
                            <Badge className="bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-none">
                              <CheckCircle2 className="w-3 h-3 mr-1" />
                              Sudah Ada
                            </Badge>
                          )}
                          {student.status === 'duplicate' && (
                            <Badge className="bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-none">
                              <XCircle className="w-3 h-3 mr-1" />
                              Duplikat
                            </Badge>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          {student.status === 'existing' && student.existingData && (
                            <div className="text-xs text-slate-600 dark:text-slate-300">
                              <p>Asrama: {student.existingData.dormitory || 'Non Asrama'}</p>
                              <p>Kelas: {student.existingData.kelas || '-'}</p>
                            </div>
                          )}
                          {student.status === 'duplicate' && (
                            <p className="text-xs text-rose-500 dark:text-rose-400 italic">
                              Nama/NIS sudah ada di Excel
                            </p>
                          )}
                          {student.status === 'new' && (
                            <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                              Akan ditambahkan
                            </p>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <Button
                            onClick={() => removeStudent(studentsToAdd.indexOf(student))}
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 text-rose-500 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}
      </main>

      {/* Confirm Dialog */}
      <Dialog open={isConfirmDialogOpen} onOpenChange={setIsConfirmDialogOpen}>
        <DialogContent className="rounded-3xl border-none shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black">Konfirmasi Bulk Add</DialogTitle>
            <DialogDescription className="font-bold text-slate-600 dark:text-slate-300">
              Anda akan menambahkan santri ke <strong>{selectedAsrama}</strong>
            </DialogDescription>
          </DialogHeader>
          <div className="py-6">
            <div className="bg-emerald-50 dark:bg-emerald-950/30 p-4 rounded-2xl border border-emerald-100 dark:border-emerald-800 flex gap-3">
              <Users className="text-emerald-700 dark:text-emerald-400 flex-shrink-0" size={20} />
              <div>
                <p className="text-sm font-bold text-emerald-700 dark:text-emerald-300 mb-2">
                  {stats.new} santri baru akan ditambahkan
                </p>
                <p className="text-sm font-bold text-emerald-700 dark:text-emerald-300 mb-2">
                  {stats.existing} santri existing akan dipindah ke asrama ini
                </p>
                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  {stats.duplicate} duplikat akan diabaikan
                </p>
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setIsConfirmDialogOpen(false)} className="rounded-xl font-bold">
              Batal
            </Button>
            <Button onClick={confirmBulkAdd} className="bg-emerald-600 hover:bg-emerald-700 rounded-xl font-black">
              Ya, Tambahkan Sekarang
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}