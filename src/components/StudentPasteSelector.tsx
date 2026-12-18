import React, { useState } from 'react';
import { ClipboardList, X, CheckCircle2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';

interface Student {
  id: string;
  nama: string;
  [key: string]: any;
}

interface StudentPasteSelectorProps {
  students: Student[];
  selectedIds: string[];
  onSelect: (ids: string[]) => void;
  onFilterMatched?: (matchedIds: string[] | null) => void;
  placeholder?: string;
}

export default function StudentPasteSelector({ 
  students, 
  selectedIds, 
  onSelect,
  onFilterMatched,
  placeholder = "Salin dan tempel daftar nama santri dari Excel (satu nama per baris atau dipisahkan tab)..."
}: StudentPasteSelectorProps) {
  const [pasteText, setPasteText] = useState('');
  const [matchResults, setMatchResults] = useState<{
    matched: Student[];
    unmatched: string[];
  } | null>(null);

  const COMMON_NAME_PREFIXES = new Set([
    'muhammad', 'muhamad', 'mochammad', 'mohamad', 'mohammad', 'muh', 'm', 'md',
    'ahmad', 'achmad', 'nur', 'siti', 'abdul', 'al', 'bin', 'binti'
  ]);

  const normalizeStudentName = (name: string): string => {
    if (!name) return '';
    return name.toLowerCase()
      .replace(/^(ustadzah|ustadzh|ustazah|ustadz|ustaz|ustad|ustz\.|ustz|ust\.|ust|ustah|ustd|kh|kyai|nyai|dr|drs|prof|syaikh|syekh)\.?[\s\u00A0]+/i, '')
      .replace(/,\s*(lc|ma|spd|mpd|s\.pd|m\.pd|s\.ag|m\.ag).*$/i, '')
      .replace(/['’`"]/g, '') // hilangkan petik (Muta'allim -> mutaallim)
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  };

  const getNonCommonWords = (words: string[]): string[] => {
    return words.filter(w => w.length > 1 && !COMMON_NAME_PREFIXES.has(w));
  };

  const calculateNameMatchScore = (queryName: string, candidateName: string): number => {
    const qNorm = normalizeStudentName(queryName);
    const cNorm = normalizeStudentName(candidateName);

    if (!qNorm || !cNorm) return 0;

    // 1. Exact Match setelah normalisasi
    if (qNorm === cNorm) return 100;

    const qWords = qNorm.split(' ').filter(Boolean);
    const cWords = cNorm.split(' ').filter(Boolean);

    // Mencegah nama 1 kata mencocokkan nama panjang (misal "Muhammad" mencocokkan "Muhammad Shakeel Ali Zaflan")
    // atau "Abdillah" mencocokkan "Uwais Abdillah"
    if (qWords.length === 1 && cWords.length > 1) return 0;
    if (cWords.length === 1 && qWords.length > 1) return 0;

    // 2. Normalisasi singkatan awal (M. / Muh. / Md. -> Muhammad)
    const qExpWords = qWords.map((w, i) => (i === 0 && (w === 'm' || w === 'muh' || w === 'md') ? 'muhammad' : w));
    const cExpWords = cWords.map((w, i) => (i === 0 && (w === 'm' || w === 'muh' || w === 'md') ? 'muhammad' : w));

    if (qExpWords.join(' ') === cExpWords.join(' ')) {
      return 95;
    }

    // 3. Evaluasi kata pembeda unik (Non-common words)
    const qUnique = getNonCommonWords(qExpWords);
    const cUnique = getNonCommonWords(cExpWords);

    if (qUnique.length === 0 || cUnique.length === 0) {
      return 0;
    }

    // Kata-kata unik di query yang cocok dengan candidate
    const matchedUniqueWords = qUnique.filter(qw => 
      cUnique.some(cw => cw === qw || (qw.length >= 5 && cw.length >= 5 && (qw.includes(cw) || cw.includes(qw))))
    );

    // JIKA ADA KATA UNIK DI QUERY YANG HILANG DI CANDIDATE
    // Contoh: Query "Muhammad Titan Zain", candidate "Muhammad Faiz Zain" (kata "titan" hilang!)
    // Ini BUKAN orang yang sama -> skor 0!
    const missingUnique = qUnique.filter(qw => !matchedUniqueWords.includes(qw));
    if (missingUnique.length > 0) {
      return 0;
    }

    // JIKA ADA KATA UNIK DI CANDIDATE YANG TIDAK ADA DI QUERY
    // Contoh: Query "Salman Alfarisi Urwah", candidate "Muhammad Salman Alfarisi" (kata "urwah" hilang dari query)
    const extraInCandidate = cUnique.filter(cw => 
      !qUnique.some(qw => qw === cw || (qw.length >= 5 && cw.length >= 5 && (qw.includes(cw) || cw.includes(qw))))
    );
    if (extraInCandidate.length > 0) {
      return 0;
    }

    // Seluruh kata unik cocok persis
    const ratio = matchedUniqueWords.length / Math.max(qUnique.length, cUnique.length);
    return Math.round(ratio * 90);
  };

  const handlePaste = () => {
    if (!pasteText.trim()) {
      setMatchResults(null);
      return;
    }

    const lines = pasteText.split(/\r?\n/);
    const names: string[] = [];

    lines.forEach(line => {
      if (!line.trim()) return;
      const parts = line.split('\t');
      parts.forEach(part => {
        if (part.trim()) {
          names.push(part.trim());
        }
      });
    });

    const matched: Student[] = [];
    const unmatched: string[] = [];
    const usedIds = new Set<string>();

    names.forEach(name => {
      let bestStudent: Student | null = null;
      let highestScore = 0;

      for (const student of students) {
        if (usedIds.has(student.id)) continue;
        const score = calculateNameMatchScore(name, student.nama);
        if (score > highestScore) {
          highestScore = score;
          bestStudent = student;
        }
      }

      // Ambang batas ketat: hanya terima jika skor >= 85 (exact atau ejaan sangat mendekati)
      if (bestStudent && highestScore >= 85) {
        matched.push(bestStudent);
        usedIds.add(bestStudent.id);
      } else {
        unmatched.push(name);
      }
    });

    setMatchResults({ matched, unmatched });

    // Otomatis centang dan langsung filter tabel untuk menampilkan santri yang ditemukan
    const matchedIds = matched.map(s => s.id);
    onSelect(matchedIds);
    if (onFilterMatched) {
      onFilterMatched(matchedIds.length > 0 ? matchedIds : null);
    }
  };

  const handleApplySelection = () => {
    if (matchResults) {
      const newSelectedIds = [...new Set([...selectedIds, ...matchResults.matched.map(s => s.id)])];
      onSelect(newSelectedIds);
      if (onFilterMatched) {
        onFilterMatched(newSelectedIds.length > 0 ? newSelectedIds : null);
      }
    }
  };

  const handleClear = () => {
    setPasteText('');
    setMatchResults(null);
    if (onFilterMatched) {
      onFilterMatched(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-purple-600" />
          <span className="text-sm font-bold text-slate-800">Cari & Filter Santri via Tempel Teks (Excel / WA)</span>
        </div>
        {matchResults && (
          <Button 
            onClick={handleClear}
            variant="ghost"
            size="sm"
            className="h-7 text-xs text-rose-600 hover:bg-rose-50 font-bold"
          >
            <X className="w-3.5 h-3.5 mr-1" />
            Reset Pencarian Tempel
          </Button>
        )}
      </div>
      
      <Textarea
        value={pasteText}
        onChange={(e) => setPasteText(e.target.value)}
        placeholder={placeholder}
        className="h-28 font-mono text-xs bg-white rounded-xl border-slate-200"
      />
      
      <div className="flex gap-2">
        <Button 
          onClick={handlePaste}
          disabled={!pasteText.trim()}
          className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-9.5 rounded-xl shadow-xs"
        >
          <ClipboardList className="w-4 h-4 mr-2" />
          {matchResults ? 'Cari Ulang' : 'Cari & Filter Santri'}
        </Button>
        {matchResults && (
          <Button 
            onClick={handleClear}
            variant="outline"
            className="h-9.5 px-3.5 text-xs font-bold rounded-xl border-slate-200 text-slate-600 hover:bg-slate-50"
          >
            <X className="w-4 h-4 mr-1" /> Bersihkan
          </Button>
        )}
      </div>

      {matchResults && (
        <div className="space-y-3">
          {matchResults.matched.length > 0 && (
            <div className="p-3.5 bg-emerald-50 rounded-2xl border border-emerald-200">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span className="text-xs font-black text-emerald-900">
                    {matchResults.matched.length} Santri Ditemukan (Otomatis Difilter & Dicentang di Tabel)
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                {matchResults.matched.map(s => (
                  <Badge key={s.id} className="bg-emerald-100 text-emerald-800 border-emerald-200 text-xs font-semibold">
                    {s.nama} ({s.tingkat || s.institution || '-'} {s.kelas ? `• Kls ${s.kelas}` : ''})
                  </Badge>
                ))}
              </div>
            </div>
          )}
          
          {matchResults.unmatched.length > 0 && (
            <div className="p-3.5 bg-amber-50 rounded-2xl border border-amber-200">
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle className="w-4 h-4 text-amber-600" />
                <span className="text-xs font-black text-amber-900">
                  {matchResults.unmatched.length} Nama Tidak Ditemukan di Database:
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                {matchResults.unmatched.map((name, i) => (
                  <Badge key={i} variant="outline" className="bg-white text-amber-800 border-amber-300 text-xs">
                    {name}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
