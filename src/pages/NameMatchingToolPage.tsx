import React, { useState, useMemo } from 'react';
import { useStudentData } from '@/hooks/useStudentData';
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
  Edit2,
  Save,
  RefreshCw,
  FileSpreadsheet
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { studentsApi } from '@/services/sipaksaApi';
import { invalidateStudentCache } from '@/services/globalStudentCache';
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

interface MatchResult {
  excelName: string;
  status: 'perfect' | 'possible' | 'no-match';
  dbMatch: string | null;
  studentId: string | null;
  suggestions: Array<{ name: string; id: string; score: number }>;
  selectedMatch?: string;
  selectedId?: string;
}

export default function NameMatchingToolPage() {
  const { students, loading } = useStudentData({ ignoreIsolation: true });
  const { toast } = useToast();
  const [matchResults, setMatchResults] = useState<MatchResult[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'perfect' | 'possible' | 'no-match'>('all');
  const [isConfirmDialogOpen, setIsConfirmDialogOpen] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // Normalize name for matching
  const normalizeName = (name: string): string => {
    if (!name) return '';
    let clean = name.toLowerCase()
      .replace(/^(ustadz|ustadzah|ust|usth|kh|kyai|nyai|dr|drs|prof)\.?\s+/i, '')
      .replace(/,\s*(lc|ma|spd|mpd|s\.pd|m\.pd|s\.ag|m\.ag).*$/i, '');
    return clean.replace(/[^a-z0-9]/g, '').trim();
  };

  // Calculate similarity score
  const calculateSimilarity = (str1: string, str2: string): number => {
    const norm1 = normalizeName(str1);
    const norm2 = normalizeName(str2);
    
    if (norm1 === norm2) return 100;
    
    // Substring match
    if (norm1.length > 6 && norm2.length > 6) {
      if (norm1.includes(norm2) || norm2.includes(norm1)) return 90;
    }
    
    // Word intersection
    const words1 = str1.toLowerCase().replace(/[^a-z\s]/g, '').replace(/\b(m|muh|muhammad)\b/g, '').trim().split(/\s+/).filter(w => w.length > 2);
    const words2 = str2.toLowerCase().replace(/[^a-z\s]/g, '').replace(/\b(m|muh|muhammad)\b/g, '').trim().split(/\s+/).filter(w => w.length > 2);
    
    let sharedWords = 0;
    for (const w1 of words1) {
      if (words2.includes(w1)) sharedWords++;
    }
    
    if (sharedWords >= 2) return 80;
    if (words1.length === 1 && words2.length === 1 && sharedWords === 1) return 75;
    
    // Levenshtein distance for short strings
    if (norm1.length <= 10 && norm2.length <= 10) {
      const distance = levenshteinDistance(norm1, norm2);
      const maxLen = Math.max(norm1.length, norm2.length);
      return Math.round((1 - distance / maxLen) * 100);
    }
    
    return 0;
  };

  // Levenshtein distance algorithm
  const levenshteinDistance = (str1: string, str2: string): number => {
    const matrix: number[][] = [];
    
    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }
    
    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }
    
    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }
    
    return matrix[str2.length][str1.length];
  };

  // Find matches for a name
  const findMatches = (excelName: string): MatchResult => {
    const suggestions = students
      .map(s => ({
        name: s.nama,
        id: s.id,
        score: calculateSimilarity(excelName, s.nama)
      }))
      .filter(s => s.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);

    const bestMatch = suggestions[0];
    
    let status: 'perfect' | 'possible' | 'no-match' = 'no-match';
    let dbMatch: string | null = null;
    let studentId: string | null = null;

    if (bestMatch) {
      if (bestMatch.score === 100) {
        status = 'perfect';
        dbMatch = bestMatch.name;
        studentId = bestMatch.id;
      } else if (bestMatch.score >= 75) {
        status = 'possible';
        dbMatch = bestMatch.name;
        studentId = bestMatch.id;
      }
    }

    return {
      excelName,
      status,
      dbMatch,
      studentId,
      suggestions,
      selectedMatch: dbMatch || undefined,
      selectedId: studentId || undefined
    };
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

      const results: MatchResult[] = [];
      const seenNames = new Set<string>();

      for (const row of data) {
        const name = row['Nama'] || row['Nama Santri'] || row['nama'] || row['NAMA'];
        if (name && !seenNames.has(name)) {
          seenNames.add(name);
          results.push(findMatches(name));
        }
      }

      setMatchResults(results);
      toast({ 
        title: 'Berhasil!', 
        description: `${results.length} nama berhasil diproses`,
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

  // Update selected match
  const updateSelectedMatch = (index: number, name: string, id: string) => {
    const updated = [...matchResults];
    updated[index].selectedMatch = name;
    updated[index].selectedId = id;
    setMatchResults(updated);
  };

  // Apply changes to database
  const handleApplyChanges = async () => {
    const changesToApply = matchResults.filter(r => 
      r.selectedMatch && 
      r.selectedId && 
      r.excelName !== r.selectedMatch
    );

    if (changesToApply.length === 0) {
      toast({ 
        title: 'Tidak ada perubahan', 
        description: 'Tidak ada nama yang perlu diupdate',
        variant: 'default'
      });
      return;
    }

    setIsConfirmDialogOpen(true);
  };

  const confirmApplyChanges = async () => {
    const changesToApply = matchResults.filter(r => 
      r.selectedMatch && 
      r.selectedId && 
      r.excelName !== r.selectedMatch
    );

    setIsProcessing(true);
    setIsConfirmDialogOpen(false);

    try {
      for (const change of changesToApply) {
        if (change.selectedId && change.selectedMatch) {
          await studentsApi.patch(change.selectedId, { nama: change.excelName });
        }
      }
      invalidateStudentCache();
      
      toast({ 
        title: 'Berhasil!', 
        description: `${changesToApply.length} nama berhasil diupdate di database`,
        variant: 'default'
      });

      // Refresh results
      const refreshed = matchResults.map(r => {
        if (r.selectedId && r.excelName !== r.selectedMatch) {
          return {
            ...r,
            status: 'perfect' as const,
            dbMatch: r.excelName,
            selectedMatch: r.excelName
          };
        }
        return r;
      });
      setMatchResults(refreshed);
    } catch (error) {
      toast({ 
        title: 'Gagal update', 
        description: 'Terjadi kesalahan saat update database',
        variant: 'destructive'
      });
    } finally {
      setIsProcessing(false);
    }
  };

  // Export results to Excel
  const handleExportResults = () => {
    const exportData = matchResults.map(r => ({
      'Nama di Excel': r.excelName,
      'Status': r.status === 'perfect' ? 'Perfect Match' : r.status === 'possible' ? 'Possible Match' : 'No Match',
      'Nama di Database': r.dbMatch || '-',
      'Similarity Score': r.suggestions[0]?.score || 0,
      'Suggestion 1': r.suggestions[0]?.name || '-',
      'Suggestion 2': r.suggestions[1]?.name || '-',
      'Suggestion 3': r.suggestions[2]?.name || '-'
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Name Matching Results');
    XLSX.writeFile(wb, `name-matching-${new Date().toISOString().split('T')[0]}.xlsx`);

    toast({ 
      title: 'Berhasil!', 
      description: 'Hasil matching berhasil diexport',
      variant: 'default'
    });
  };

  // Filtered results
  const filteredResults = useMemo(() => {
    return matchResults.filter(r => {
      const matchesSearch = searchQuery === '' || 
        r.excelName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (r.dbMatch && r.dbMatch.toLowerCase().includes(searchQuery.toLowerCase()));
      
      const matchesFilter = filterStatus === 'all' || r.status === filterStatus;
      
      return matchesSearch && matchesFilter;
    });
  }, [matchResults, searchQuery, filterStatus]);

  // Statistics
  const stats = useMemo(() => {
    return {
      total: matchResults.length,
      perfect: matchResults.filter(r => r.status === 'perfect').length,
      possible: matchResults.filter(r => r.status === 'possible').length,
      noMatch: matchResults.filter(r => r.status === 'no-match').length
    };
  }, [matchResults]);

  return (
    <div className="flex flex-col">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-8 md:p-10 text-white shadow-lg">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center gap-4 mb-6">
            <div className="p-4 bg-white/20 rounded-2xl backdrop-blur-md">
              <Search className="w-8 h-8" />
            </div>
            <div>
              <h1 className="text-3xl font-black tracking-tight">Name Matching Tool</h1>
              <p className="text-blue-50/80 font-medium mt-1">Cocokkan nama di Excel dengan database santri</p>
            </div>
          </div>

          {matchResults.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-white/10 backdrop-blur-sm p-4 rounded-2xl border border-white/10">
                <p className="text-xs font-bold text-blue-200 uppercase tracking-wider mb-1">Total Nama</p>
                <p className="text-2xl font-black">{stats.total}</p>
              </div>
              <div className="bg-white/10 backdrop-blur-sm p-4 rounded-2xl border border-white/10">
                <p className="text-xs font-bold text-green-200 uppercase tracking-wider mb-1">Perfect Match</p>
                <p className="text-2xl font-black">{stats.perfect}</p>
              </div>
              <div className="bg-white/10 backdrop-blur-sm p-4 rounded-2xl border border-white/10">
                <p className="text-xs font-bold text-yellow-200 uppercase tracking-wider mb-1">Possible Match</p>
                <p className="text-2xl font-black">{stats.possible}</p>
              </div>
              <div className="bg-white/10 backdrop-blur-sm p-4 rounded-2xl border border-white/10">
                <p className="text-xs font-bold text-red-200 uppercase tracking-wider mb-1">No Match</p>
                <p className="text-2xl font-black">{stats.noMatch}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 space-y-6">
        {/* Upload Section */}
        {matchResults.length === 0 && (
          <Card className="rounded-[2rem] border-none shadow-xl bg-white dark:bg-card">
            <CardHeader className="p-8">
              <CardTitle className="text-2xl font-black">Upload Excel</CardTitle>
              <CardDescription className="text-base font-medium">
                Upload file Excel yang berisi daftar nama santri untuk dicocokkan dengan database
              </CardDescription>
            </CardHeader>
            <CardContent className="p-8 pt-0">
              <div className="border-2 border-dashed border-slate-200 dark:border-border rounded-3xl p-12 text-center hover:border-blue-400 hover:bg-blue-50/50 dark:hover:bg-blue-950/40 transition-all cursor-pointer"
                   onClick={() => fileInputRef.current?.click()}>
                <Upload className="w-16 h-16 mx-auto text-slate-600 dark:text-slate-300 mb-4" />
                <p className="text-lg font-bold text-slate-700 dark:text-slate-200 mb-2">Klik untuk upload Excel</p>
                <p className="text-sm text-slate-600 dark:text-slate-300 font-medium">Format: .xlsx atau .xls</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 font-medium mt-2">Kolom yang diperlukan: <strong>Nama</strong> atau <strong>Nama Santri</strong></p>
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
        {matchResults.length > 0 && (
          <>
            {/* Control Bar */}
            <Card className="rounded-[2rem] border-none shadow-xl bg-white dark:bg-card">
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row gap-4">
                  <div className="relative flex-1">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600 dark:text-slate-300" size={20} />
                    <Input
                      placeholder="Cari nama..."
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
                      <SelectItem value="perfect">Perfect Match</SelectItem>
                      <SelectItem value="possible">Possible Match</SelectItem>
                      <SelectItem value="no-match">No Match</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    onClick={handleExportResults}
                    variant="outline"
                    className="h-12 rounded-xl font-bold border-slate-200 dark:border-border"
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Export
                  </Button>
                  <Button
                    onClick={() => fileInputRef.current?.click()}
                    variant="outline"
                    className="h-12 rounded-xl font-bold border-slate-200 dark:border-border"
                  >
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Upload Baru
                  </Button>
                  <Button
                    onClick={handleApplyChanges}
                    disabled={isProcessing}
                    className="h-12 rounded-xl font-black bg-gradient-to-r from-emerald-600 to-teal-600"
                  >
                    <Save className="w-4 h-4 mr-2" />
                    Apply Changes
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Results Table */}
            <Card className="rounded-[2rem] border-none shadow-xl bg-white dark:bg-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-muted text-muted-foreground">
                    <tr>
                      <th className="px-6 py-4 text-left text-xs font-black uppercase tracking-widest">No</th>
                      <th className="px-6 py-4 text-left text-xs font-black uppercase tracking-widest">Nama di Excel</th>
                      <th className="px-6 py-4 text-left text-xs font-black uppercase tracking-widest">Status</th>
                      <th className="px-6 py-4 text-left text-xs font-black uppercase tracking-widest">Match di Database</th>
                      <th className="px-6 py-4 text-left text-xs font-black uppercase tracking-widest">Suggestions</th>
                      <th className="px-6 py-4 text-left text-xs font-black uppercase tracking-widest">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-border">
                    {filteredResults.map((result, index) => (
                      <tr key={index} className="hover:bg-slate-50 dark:hover:bg-muted/50 transition-colors">
                        <td className="px-6 py-4 text-sm font-bold text-slate-600 dark:text-slate-300">{index + 1}</td>
                        <td className="px-6 py-4">
                          <p className="text-sm font-black text-slate-800 dark:text-slate-100">{result.excelName}</p>
                        </td>
                        <td className="px-6 py-4">
                          {result.status === 'perfect' && (
                            <Badge className="bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-none">
                              <CheckCircle2 className="w-3 h-3 mr-1" />
                              Perfect
                            </Badge>
                          )}
                          {result.status === 'possible' && (
                            <Badge className="bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-none">
                              <AlertCircle className="w-3 h-3 mr-1" />
                              Possible
                            </Badge>
                          )}
                          {result.status === 'no-match' && (
                            <Badge className="bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-none">
                              <XCircle className="w-3 h-3 mr-1" />
                              No Match
                            </Badge>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                            {result.selectedMatch || '-'}
                          </p>
                          {result.suggestions[0] && (
                            <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                              Score: {result.suggestions[0].score}%
                            </p>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          {result.suggestions.length > 0 ? (
                            <Select
                              value={result.selectedId || ''}
                              onValueChange={(id) => {
                                const selected = result.suggestions.find(s => s.id === id);
                                if (selected) {
                                  updateSelectedMatch(matchResults.indexOf(result), selected.name, selected.id);
                                }
                              }}
                            >
                              <SelectTrigger className="w-full h-9 text-xs font-bold rounded-lg">
                                <SelectValue placeholder="Pilih match..." />
                              </SelectTrigger>
                              <SelectContent className="rounded-xl">
                                {result.suggestions.map((sug) => (
                                  <SelectItem key={sug.id} value={sug.id} className="text-xs font-bold">
                                    {sug.name} ({sug.score}%)
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          ) : (
                            <p className="text-xs text-slate-600 dark:text-slate-300 italic">Tidak ada suggestions</p>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          {result.selectedMatch && result.excelName !== result.selectedMatch && (
                            <Badge variant="outline" className="text-xs font-bold border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-400">
                              Will Update
                            </Badge>
                          )}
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
            <DialogTitle className="text-2xl font-black">Konfirmasi Update</DialogTitle>
            <DialogDescription className="font-bold text-slate-600 dark:text-slate-300">
              Anda akan mengupdate nama santri di database. Perubahan ini tidak bisa di-undo.
            </DialogDescription>
          </DialogHeader>
          <div className="py-6">
            <div className="bg-amber-50 dark:bg-amber-950/30 p-4 rounded-2xl border border-amber-100 dark:border-amber-800 flex gap-3">
              <AlertCircle className="text-amber-700 dark:text-amber-400 flex-shrink-0" size={20} />
              <div>
                <p className="text-sm font-bold text-amber-700 dark:text-amber-300 mb-2">
                  {matchResults.filter(r => r.selectedMatch && r.selectedId && r.excelName !== r.selectedMatch).length} nama akan diupdate
                </p>
                <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                  Pastikan Anda sudah memeriksa semua perubahan sebelum melanjutkan.
                </p>
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setIsConfirmDialogOpen(false)} className="rounded-xl font-bold">
              Batal
            </Button>
            <Button onClick={confirmApplyChanges} className="bg-emerald-600 hover:bg-emerald-700 rounded-xl font-black">
              Ya, Update Sekarang
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
