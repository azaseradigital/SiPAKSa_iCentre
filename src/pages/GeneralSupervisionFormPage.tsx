import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { 
  ArrowLeft, 
  Save, 
  Send, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  Sparkles, 
  BookOpen, 
  User, 
  Calendar, 
  Award,
  Users
} from 'lucide-react';
import { 
  GENERAL_SUPERVISION_CATEGORIES, 
  GeneralSupervision, 
  GeneralSupervisionItem, 
  StudentInterviewNote,
  getGeneralGradeFromPercentage,
  getGeneralCategoryColor,
  isCategoryActiveForPosition,
  isIndicatorActiveForPosition
} from '../types/generalSupervision';
import { getGeneralSupervisionById, saveGeneralSupervision, getGuruAndWaliKelasList } from '../services/generalSupervisionService';
import SupervisionGallery from '../components/SupervisionGallery';
import MediaUploader from '../components/MediaUploader';
import { useToast } from '@/components/ui/use-toast';

export const GeneralSupervisionFormPage: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { id } = useParams<{ id: string }>();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [teachersList, setTeachersList] = useState<{ id: string; name: string; position: string; institution?: string }[]>([]);

  // Metadata States
  const [teacherId, setTeacherId] = useState('');
  const [teacherName, setTeacherName] = useState('');
  const [position, setPosition] = useState<'Guru Mata Pelajaran' | 'Wali Kelas' | 'Guru & Wali Kelas'>('Guru Mata Pelajaran');
  const [subject, setSubject] = useState('');
  const [institution, setInstitution] = useState('SMPIT Al-Qur\'an At-Tauhid');
  const [supervisionDate, setSupervisionDate] = useState(new Date().toISOString().split('T')[0]);
  const [period, setPeriod] = useState('Semester Ganjil');
  const [year, setYear] = useState('2025/2026');

  // Scores State: Map key `${category_code}-${indicator_number}` -> score 1-5
  const [scores, setScores] = useState<{ [key: string]: number }>({});
  const [scoreInputStrings, setScoreInputStrings] = useState<{ [key: string]: string }>({});
  const [indicatorNotes, setIndicatorNotes] = useState<{ [key: string]: string }>({});

  // Student Interviews Dynamic Table
  const [studentInterviews, setStudentInterviews] = useState<StudentInterviewNote[]>([
    { id: '1', student_name: '', class_name: '', observation_result: '' }
  ]);

  // Qualitative Summary States
  const [strengths, setStrengths] = useState('');
  const [weaknesses, setWeaknesses] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [actionPlan, setActionPlan] = useState('');
  const [generalNotes, setGeneralNotes] = useState('');

  // Photos State
  const [documentationPhotos, setDocumentationPhotos] = useState<string[]>([]);

  useEffect(() => {
    fetchInitialData();
  }, [id]);

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      // Ambil daftar Guru dan Wali Kelas (Guru Tahfidz dikecualikan)
      const staff = await getGuruAndWaliKelasList();
      if (staff.length > 0) {
        setTeachersList(staff.map(s => ({
          id: s.id,
          name: s.name,
          position: s.position,       // 'Guru Mata Pelajaran' | 'Wali Kelas' | 'Guru & Wali Kelas'
          institution: s.institution, // untuk auto-set lembaga
        })));
      }

      if (id) {
        const data = await getGeneralSupervisionById(id);
        if (data) {
          setTeacherId(data.teacher_id || '');
          setTeacherName(data.teacher_name || '');
          setPosition((data.position as any) || 'Guru Mata Pelajaran');
          setSubject(data.subject || '');
          setInstitution(data.institution || 'SMPIT Al-Qur\'an At-Tauhid');
          setSupervisionDate(data.supervision_date || new Date().toISOString().split('T')[0]);
          setPeriod(data.period || 'Semester Ganjil');
          setYear(data.year || '2025/2026');

          setStrengths(data.strengths || '');
          setWeaknesses(data.weaknesses || '');
          setRecommendations(data.recommendations || '');
          setActionPlan(data.action_plan || '');
          setGeneralNotes(data.general_notes || '');
          setDocumentationPhotos(data.documentation_photos || []);
          setStudentInterviews(data.student_interviews && data.student_interviews.length > 0 ? data.student_interviews : [
            { id: '1', student_name: '', class_name: '', observation_result: '' }
          ]);

          if (data.items && data.items.length > 0) {
            const loadedScores: { [key: string]: number } = {};
            const loadedStrings: { [key: string]: string } = {};
            const loadedNotes: { [key: string]: string } = {};
            data.items.forEach(item => {
              const key = `${item.category_code}-${item.indicator_number}`;
              loadedScores[key] = item.score;
              loadedStrings[key] = String(item.score);
              if (item.notes) loadedNotes[key] = item.notes;
            });
            setScores(loadedScores);
            setScoreInputStrings(loadedStrings);
            setIndicatorNotes(loadedNotes);
          }
        }
      }
    } catch (error) {
      console.error('Error fetching initial data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Subtotal Calculations with decimal precision
  const calculateCategorySubtotal = (categoryCode: string) => {
    if (!isCategoryActiveForPosition(categoryCode, position)) return 0;
    const category = GENERAL_SUPERVISION_CATEGORIES.find(c => c.code === categoryCode);
    if (!category) return 0;
    const raw = category.indicators.reduce((sum, ind) => {
      if (!isIndicatorActiveForPosition(categoryCode, ind.number, position)) return sum;
      const key = `${categoryCode}-${ind.number}`;
      return sum + (scores[key] || 0);
    }, 0);
    return Math.round(raw * 10) / 10;
  };

  const calculateCategoryMaxScore = (categoryCode: string) => {
    if (!isCategoryActiveForPosition(categoryCode, position)) return 0;
    const category = GENERAL_SUPERVISION_CATEGORIES.find(c => c.code === categoryCode);
    if (!category) return 0;
    const activeIndicators = category.indicators.filter(ind => isIndicatorActiveForPosition(categoryCode, ind.number, position));
    return activeIndicators.length * 5;
  };

  const scoreMengajar = calculateCategorySubtotal('mengajar');
  const maxMengajar = calculateCategoryMaxScore('mengajar');

  const scorePengelolaanKelas = calculateCategorySubtotal('pengelolaan_kelas');
  const maxPengelolaanKelas = calculateCategoryMaxScore('pengelolaan_kelas');

  const scoreWawancaraSiswa = calculateCategorySubtotal('wawancara_siswa');
  const maxWawancaraSiswa = calculateCategoryMaxScore('wawancara_siswa');

  const scoreLuarKelas = calculateCategorySubtotal('luar_kelas');
  const maxLuarKelas = calculateCategoryMaxScore('luar_kelas');

  const totalScore = scoreMengajar + scorePengelolaanKelas + scoreWawancaraSiswa + scoreLuarKelas;
  const maxScore = maxMengajar + maxPengelolaanKelas + maxWawancaraSiswa + maxLuarKelas;
  const percentage = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;
  const categoryGrade = getGeneralGradeFromPercentage(percentage);
  const calculatedScore = maxScore > 0
    ? (() => {
        const val = (totalScore / maxScore) * 100;
        return val % 1 === 0 ? val.toFixed(0) : val.toFixed(2);
      })()
    : '0';

  // Student Interview Helper Handlers
  const addStudentInterviewRow = () => {
    setStudentInterviews(prev => [
      ...prev,
      { id: Date.now().toString(), student_name: '', class_name: '', observation_result: '' }
    ]);
  };

  const removeStudentInterviewRow = (rowId: string) => {
    setStudentInterviews(prev => prev.filter(r => r.id !== rowId));
  };

  const updateStudentInterviewRow = (rowId: string, field: keyof StudentInterviewNote, val: string) => {
    setStudentInterviews(prev => prev.map(r => r.id === rowId ? { ...r, [field]: val } : r));
  };

  // Save / Submit Handler
  const handleSave = async (statusToSave: 'draft' | 'submitted') => {
    if (!teacherName.trim()) {
      toast({ title: 'Mohon isi nama guru yang dievaluasi!', variant: 'destructive' });
      return;
    }

    setSubmitting(true);
    try {
      const itemsList: GeneralSupervisionItem[] = [];
      GENERAL_SUPERVISION_CATEGORIES.forEach(cat => {
        if (!isCategoryActiveForPosition(cat.code, position)) return;
        cat.indicators.forEach(ind => {
          if (!isIndicatorActiveForPosition(cat.code, ind.number, position)) return;
          const key = `${cat.code}-${ind.number}`;
          const scoreVal = scores[key] || 0;
          itemsList.push({
            category_code: cat.code,
            category_name: cat.name,
            indicator_number: ind.number,
            indicator_text: ind.text,
            score: scoreVal,
            notes: indicatorNotes[key] || ''
          });
        });
      });

      const payload: Partial<GeneralSupervision> = {
        teacher_id: teacherId,
        teacher_name: teacherName,
        position,
        subject,
        institution,
        supervision_date: supervisionDate,
        period,
        year,
        status: statusToSave,
        
        score_mengajar: scoreMengajar,
        max_mengajar: maxMengajar,
        score_pengelolaan_kelas: scorePengelolaanKelas,
        max_pengelolaan_kelas: maxPengelolaanKelas,
        score_wawancara_siswa: scoreWawancaraSiswa,
        max_wawancara_siswa: maxWawancaraSiswa,
        score_luar_kelas: scoreLuarKelas,
        max_luar_kelas: maxLuarKelas,

        total_score: totalScore,
        max_score: maxScore,
        percentage,
        category: categoryGrade,

        strengths,
        weaknesses,
        recommendations,
        action_plan: actionPlan,
        general_notes: generalNotes,
        student_interviews: studentInterviews.filter(s => s.student_name.trim() !== ''),
        documentation_photos: documentationPhotos,
        items: itemsList
      };

      await saveGeneralSupervision(payload, id);
      toast({ title: statusToSave === 'submitted' ? 'Supervisi berhasil disubmit!' : 'Draft supervisi berhasil disimpan!' });
      navigate('/general-supervision');
    } catch (error) {
      console.error('Error saving supervision:', error);
      toast({ title: 'Gagal menyimpan supervisi.', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="p-12 text-center text-slate-400">Memuat formulir supervisi...</div>;
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-6 pb-24">
      {/* Top Back Navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate('/general-supervision')}
          className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-blue-600 transition"
        >
          <ArrowLeft size={16} />
          <span>Kembali ke Daftar Supervisi</span>
        </button>

        <span className="text-xs font-bold px-3 py-1 bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 rounded-full border border-blue-200 dark:border-blue-800">
          {institution}
        </span>
      </div>

      {/* Header Info Banner */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 shadow-sm border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
          <h2 className="text-lg font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <BookOpen className="text-blue-600" size={20} />
            <span>{id ? 'Edit' : 'Formulir Evaluasi &'} Supervisi Guru / Wali Kelas</span>
          </h2>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500">Hasil:</span>
            <span className={`px-3 py-1 rounded-full text-xs font-black border ${getGeneralCategoryColor(categoryGrade)}`}>
              {totalScore} / {maxScore} ({calculatedScore}) — {categoryGrade}
            </span>
          </div>
        </div>

        {/* Metadata Inputs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Guru Selector / Input */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Nama Guru Ter-evaluasi *
            </label>
            {teachersList.length > 0 ? (
              <select
                value={teacherName}
                onChange={e => {
                  const val = e.target.value;
                  setTeacherName(val);
                  const selectedStaff = teachersList.find(s => s.name === val);
                  if (selectedStaff) {
                    setTeacherId(selectedStaff.id);
                    // Set jabatan langsung dari data staf (sudah benar dari service)
                    setPosition(selectedStaff.position as any);
                    // Auto-set lembaga dari institusi staf jika tersedia
                    if (selectedStaff.institution) {
                      const inst = selectedStaff.institution.toUpperCase();
                      if (inst.includes('SMA')) setInstitution("SMAITA Al-Qur'an At-Tauhid");
                      else if (inst.includes('SMP')) setInstitution("SMPIT Al-Qur'an At-Tauhid");
                      else if (inst.includes('SD')) setInstitution("SDITA Al-Qur'an At-Tauhid");
                      else if (inst.includes('MTA')) setInstitution("MTA Al-Qur'an At-Tauhid");
                    }
                  }
                }}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">-- Pilih Guru / Wali Kelas --</option>
                {teachersList.map(t => (
                  <option key={t.id} value={t.name}>{t.name} ({t.position})</option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={teacherName}
                onChange={e => setTeacherName(e.target.value)}
                placeholder="Ketik Nama Lengkap Guru..."
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500"
              />
            )}
          </div>

          {/* Jabatan */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Jabatan / Tugas *
            </label>
            <select
              value={position}
              onChange={e => setPosition(e.target.value as any)}
              className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="Guru Mata Pelajaran">Guru Mata Pelajaran</option>
              <option value="Wali Kelas">Wali Kelas</option>
              <option value="Guru & Wali Kelas">Guru & Wali Kelas</option>
            </select>
          </div>

          {/* Mata Pelajaran */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Mata Pelajaran (Mapel)
            </label>
            <input
              type="text"
              value={subject}
              onChange={e => setSubject(e.target.value)}
              placeholder="Misal: IPA / Bahasa Indonesia / Matematika..."
              className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Tanggal Observasi */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Tanggal Observasi *
            </label>
            <input
              type="date"
              value={supervisionDate}
              onChange={e => setSupervisionDate(e.target.value)}
              className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Periode */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Periode Supervisi *
            </label>
            <select
              value={period}
              onChange={e => setPeriod(e.target.value)}
              className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="Semester Ganjil">Semester Ganjil</option>
              <option value="Semester Genap">Semester Genap</option>
            </select>
          </div>

          {/* Tahun Ajaran */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Tahun Ajaran *
            </label>
            <input
              type="text"
              value={year}
              onChange={e => setYear(e.target.value)}
              placeholder="2025/2026"
              className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Lembaga */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Lembaga / Unit *
            </label>
            <select
              value={institution}
              onChange={e => setInstitution(e.target.value)}
              className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="SMPIT Al-Qur'an At-Tauhid">SMPIT Al-Qur'an At-Tauhid</option>
              <option value="SMAITA Al-Qur'an At-Tauhid">SMAITA Al-Qur'an At-Tauhid</option>
              <option value="SDITA Al-Qur'an At-Tauhid">SDITA Al-Qur'an At-Tauhid</option>
              <option value="MTA Al-Qur'an At-Tauhid">MTA Al-Qur'an At-Tauhid</option>
            </select>
          </div>
        </div>
      </div>

      {/* 4 Rubrik Categories Form Accordions */}
      <div className="space-y-5">
        {GENERAL_SUPERVISION_CATEGORIES.filter(cat => isCategoryActiveForPosition(cat.code, position)).map((cat, idx) => {
          let catSubtotal = 0;
          let catMax = 0;
          if (cat.code === 'mengajar') { catSubtotal = scoreMengajar; catMax = maxMengajar; }
          if (cat.code === 'pengelolaan_kelas') { catSubtotal = scorePengelolaanKelas; catMax = maxPengelolaanKelas; }
          if (cat.code === 'wawancara_siswa') { catSubtotal = scoreWawancaraSiswa; catMax = maxWawancaraSiswa; }
          if (cat.code === 'luar_kelas') { catSubtotal = scoreLuarKelas; catMax = maxLuarKelas; }

          const visibleIndicators = cat.indicators.filter(ind => isIndicatorActiveForPosition(cat.code, ind.number, position));
          const catDisplayNum = idx + 1;

          return (
            <div key={cat.code} className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
              {/* Category Header */}
              <div className="p-3 sm:p-4 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
                <h3 className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5 leading-snug">
                  <span className="px-1.5 py-0.5 bg-blue-600 text-white rounded text-[11px] font-extrabold shrink-0">{catDisplayNum}</span>
                  <span>KATEGORI {catDisplayNum}: {cat.name.toUpperCase()} ({visibleIndicators.length} Indikator)</span>
                </h3>

                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-[10px] sm:text-xs font-bold text-slate-500 hidden sm:inline">Subtotal:</span>
                  <span className="px-2.5 py-0.5 sm:py-1 bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-200 text-xs font-black rounded-lg border border-blue-300 dark:border-blue-800 whitespace-nowrap">
                    {catMax > 0 ? ((catSubtotal / catMax) * 100 % 1 === 0 ? ((catSubtotal / catMax) * 100).toFixed(0) : ((catSubtotal / catMax) * 100).toFixed(2)) : '0'}
                  </span>
                </div>
              </div>

              {/* Indicators List */}
              <div className="divide-y divide-slate-100 dark:divide-slate-700/50 p-2 sm:p-4 space-y-3">
                {visibleIndicators.map(ind => {
                  const key = `${cat.code}-${ind.number}`;
                  const currentScore = scores[key] || 0;
                  const rawVal = scoreInputStrings[key] !== undefined ? scoreInputStrings[key] : (currentScore ? String(currentScore) : '');

                  return (
                    <div key={ind.number} className="pt-2.5 first:pt-0 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-start gap-1.5 flex-1 pr-1 leading-snug">
                          <span className="text-blue-600 dark:text-blue-400 font-mono font-extrabold shrink-0">{ind.number}.</span>
                          <span>{ind.text}</span>
                        </span>

                        {/* Inline Compact Score Input (0 - 5.0) with Mobile Numpad Popup */}
                        <div className="flex items-center gap-1 shrink-0 bg-slate-100/80 dark:bg-slate-900/80 px-2 py-1 rounded-xl border border-slate-200 dark:border-slate-700">
                          <span className="text-[10px] font-bold text-slate-400 hidden xs:inline">Skor</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            pattern="[0-9.,]*"
                            value={rawVal}
                            onFocus={e => e.target.select()}
                            onChange={e => {
                              const valStr = e.target.value.replace(',', '.');
                              if (valStr === '' || /^[0-5]?\.?[0-9]*$/.test(valStr)) {
                                setScoreInputStrings(prev => ({ ...prev, [key]: valStr }));
                                const val = parseFloat(valStr);
                                setScores(prev => ({
                                  ...prev,
                                  [key]: isNaN(val) ? 0 : Math.min(5, Math.max(0, val))
                                }));
                              }
                            }}
                            onBlur={() => {
                              if (rawVal.endsWith('.')) {
                                const cleaned = rawVal.replace(/\.$/, '');
                                setScoreInputStrings(prev => ({ ...prev, [key]: cleaned }));
                              }
                            }}
                            placeholder="0"
                            className="w-12 py-0.5 px-1 text-center bg-white dark:bg-slate-800 border border-blue-300 dark:border-slate-600 rounded-lg text-xs font-mono font-bold text-blue-700 dark:text-blue-300 outline-none focus:ring-2 focus:ring-blue-500"
                          />
                          <span className="text-[10px] text-slate-400 font-bold">/ 5</span>
                        </div>
                      </div>

                      {/* Optional Notes */}
                      <input
                        type="text"
                        value={indicatorNotes[key] || ''}
                        onChange={e => setIndicatorNotes(prev => ({ ...prev, [key]: e.target.value }))}
                        placeholder={`Catatan observasi indikator #${ind.number} (opsional)...`}
                        className="w-full px-2.5 py-1 bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700/80 rounded-lg text-[11px] outline-none focus:ring-1 focus:ring-blue-500 text-slate-800 dark:text-slate-200"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Tabel Wawancara Siswa */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 shadow-sm border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Users className="text-blue-600" size={18} />
            <span>Tabel Hasil Pengamatan & Wawancara Siswa ({studentInterviews.length})</span>
          </h3>

          <button
            type="button"
            onClick={addStudentInterviewRow}
            className="flex items-center gap-1 px-3 py-1.5 bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 text-xs font-bold rounded-lg border border-blue-200 dark:border-blue-800 hover:bg-blue-100 transition"
          >
            <Plus size={14} />
            <span>Tambah Siswa</span>
          </button>
        </div>

        <div className="space-y-3">
          {studentInterviews.map((row, idx) => (
            <div key={row.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700">
              <div className="sm:col-span-1 text-center font-bold text-xs text-slate-400">
                #{idx + 1}
              </div>
              <div className="sm:col-span-4">
                <input
                  type="text"
                  value={row.student_name}
                  onChange={e => updateStudentInterviewRow(row.id, 'student_name', e.target.value)}
                  placeholder="Nama Siswa yang Diwawancara..."
                  className="w-full p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none"
                />
              </div>
              <div className="sm:col-span-6">
                <input
                  type="text"
                  value={row.observation_result}
                  onChange={e => updateStudentInterviewRow(row.id, 'observation_result', e.target.value)}
                  placeholder="Hasil Pengamatan / Respon Siswa (guru mengajar bagus, alat peraga, dll)..."
                  className="w-full p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none"
                />
              </div>
              <div className="sm:col-span-1 text-right">
                <button
                  type="button"
                  onClick={() => removeStudentInterviewRow(row.id)}
                  className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition"
                  title="Hapus Baris Siswa"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Ringkasan Strengths, Weaknesses, Recommendations, Action Plan */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 shadow-sm border border-slate-200 dark:border-slate-700 space-y-4">
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 border-b border-slate-200 dark:border-slate-700 pb-2">
          📝 Ringkasan Evaluasi & Rencana Tindak Lanjut
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-1">
              [+] Kelebihan Utama (Strengths)
            </label>
            <textarea
              rows={3}
              value={strengths}
              onChange={e => setStrengths(e.target.value)}
              placeholder="Kelebihan utama guru dalam mengajar & pengelolaan kelas..."
              className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1">
              [-] Hal yang Perlu Diperbaiki (Weaknesses)
            </label>
            <textarea
              rows={3}
              value={weaknesses}
              onChange={e => setWeaknesses(e.target.value)}
              placeholder="Hal-hal yang masih perlu ditingkatkan..."
              className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-blue-700 dark:text-blue-400 mb-1">
              [*] Rekomendasi
            </label>
            <textarea
              rows={3}
              value={recommendations}
              onChange={e => setRecommendations(e.target.value)}
              placeholder="Rekomendasi pembinaan untuk guru..."
              className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-purple-700 dark:text-purple-400 mb-1">
              [&gt;] Rencana Tindak Lanjut (Action Plan)
            </label>
            <textarea
              rows={3}
              value={actionPlan}
              onChange={e => setActionPlan(e.target.value)}
              placeholder="Langkah konkret tindak lanjut..."
              className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>
        </div>
      </div>

      {/* Dokumentasi Foto Supervisi */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 shadow-sm border border-slate-200 dark:border-slate-700 space-y-4">
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700 pb-2">
          📸 Dokumentasi Foto Supervisi ({documentationPhotos.length})
        </h3>

        {documentationPhotos.length > 0 && (
          <div className="mb-4">
            <SupervisionGallery
              photos={documentationPhotos}
              onDelete={async (photoUrl) => {
                setDocumentationPhotos(prev => prev.filter(p => p !== photoUrl));
              }}
              readOnly={false}
            />
          </div>
        )}

        <MediaUploader
          onUpload={async (_files, dataUrls) => {
            setDocumentationPhotos(prev => [...prev, ...dataUrls]);
          }}
          maxFiles={8}
        />
      </div>

      {/* Fixed Bottom Actions Bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white/90 dark:bg-slate-800/90 backdrop-blur-md border-t border-slate-200 dark:border-slate-700 p-4 shadow-xl z-30 flex items-center justify-between max-w-7xl mx-auto">
        <div className="text-xs text-slate-500 hidden sm:block">
          Evaluasi Guru/Wali Kelas • {institution}
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <button
            type="button"
            onClick={() => handleSave('draft')}
            disabled={submitting}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition disabled:opacity-50"
          >
            <Save size={16} />
            <span>Simpan Draft</span>
          </button>

          <button
            type="button"
            onClick={() => handleSave('submitted')}
            disabled={submitting}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 transition disabled:opacity-50 active:scale-95"
          >
            <Send size={16} />
            <span>{submitting ? 'Menyimpan...' : 'Submit Supervisi'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default GeneralSupervisionFormPage;
