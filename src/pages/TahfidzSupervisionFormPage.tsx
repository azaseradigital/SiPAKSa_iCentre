import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { 
  ArrowLeft, 
  Save, 
  Send, 
  CheckCircle, 
  Building, 
  User, 
  Calendar,
  Sparkles,
  Info,
  ChevronDown,
  Search
} from 'lucide-react';
import { 
  getTahfidzSupervisionById, 
  createTahfidzSupervision, 
  updateTahfidzSupervision,
  getTeachersList,
  getHalaqahStudentsByTeacher,
  getTahfidzSupervisionTemplate,
  formatToWaNumber,
  formatDisplayPhone,
  extractValidPhoneNumbers,
  HalaqahStudent
} from '../services/tahfidzSupervisionService';
import { 
  SUPERVISION_CATEGORIES, 
  SupervisionCategory,
  TahfidzSupervisionItem, 
  getCategoryFromPercentage, 
  getCategoryColor,
  getScoreLabel,
  generateIndicatorNote,
  getMaxScore,
  Teacher
} from '../types/tahfidzSupervision';
import SupervisionGallery from '../components/SupervisionGallery';
import MediaUploader from '../components/MediaUploader';
import { useToast } from '@/components/ui/use-toast';

export const TahfidzSupervisionFormPage: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;

  const [loading, setLoading] = useState(false);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [teacherName, setTeacherName] = useState('');
  const [institution, setInstitution] = useState('SMAITA');
  const [supervisionDate, setSupervisionDate] = useState(new Date().toISOString().split('T')[0]);
  const [period, setPeriod] = useState('Semester 1');
  const [year, setYear] = useState('2025/2026');
  const [notes, setNotes] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [strengths, setStrengths] = useState('');
  const [weaknesses, setWeaknesses] = useState('');
  const [actionPlan, setActionPlan] = useState('');
  const [studentFeedback, setStudentFeedback] = useState('');
  const [studentRating, setStudentRating] = useState<number | undefined>(undefined);
  const [parentFeedback, setParentFeedback] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [parentRating, setParentRating] = useState<number | undefined>(undefined);
  const [principalFeedback, setPrincipalFeedback] = useState('');
  const [principalRating, setPrincipalRating] = useState<number | undefined>(undefined);
  const [mudirName, setMudirName] = useState('Ali Agustian Bahri, S.Pt., Lc.');

  // Documentation Photos
  const [documentationPhotos, setDocumentationPhotos] = useState<string[]>([]);

  // Halaqah Students for 360 Feedback
  const [halaqahStudents, setHalaqahStudents] = useState<HalaqahStudent[]>([]);
  const [selectedStudentForSurvey, setSelectedStudentForSurvey] = useState('');
  const [selectedStudentForParent, setSelectedStudentForParent] = useState('');
  const [showQuestionGuide, setShowQuestionGuide] = useState(false);
  const [showWaCustomizer, setShowWaCustomizer] = useState(false);
  const [customWaMessage, setCustomWaMessage] = useState('');

  // Dropdown states
  const [teacherDropdownOpen, setTeacherDropdownOpen] = useState(false);
  const [teacherSearchQuery, setTeacherSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Dynamic Categories state
  const [categories, setCategories] = useState<SupervisionCategory[]>(SUPERVISION_CATEGORIES);

  // Scores map: key = `${categoryNumber}_${indicatorNumber}` -> score 1..5
  const [scores, setScores] = useState<{ [key: string]: number }>({});
  const [itemNotes, setItemNotes] = useState<{ [key: string]: string }>({});

  useEffect(() => {
    fetchTeachers();
    getTahfidzSupervisionTemplate().then(loadedCats => {
      setCategories(loadedCats);
      if (isEdit && id) {
        loadSupervision(id);
      } else {
        initDefaultScores(loadedCats);
      }
    });
  }, [id]);

  useEffect(() => {
    if (teacherName) {
      getHalaqahStudentsByTeacher(teacherName).then(list => setHalaqahStudents(list));
    } else {
      setHalaqahStudents([]);
    }
  }, [teacherName]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setTeacherDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchTeachers = async () => {
    const list = await getTeachersList();
    setTeachers(list);
  };

  const initDefaultScores = (catsList: SupervisionCategory[] = categories) => {
    const initialScores: { [key: string]: number } = {};
    const initialNotes: { [key: string]: string } = {};

    catsList.forEach(cat => {
      cat.indicators.forEach(ind => {
        const key = `${cat.number}_${ind.number}`;
        initialScores[key] = 4; // Default to 4 (Jayyid Jiddan)
        initialNotes[key] = generateIndicatorNote(cat.name, ind.text, 4);
      });
    });

    setScores(initialScores);
    setItemNotes(initialNotes);
  };

  const loadSupervision = async (supId: string) => {
    setLoading(true);
    try {
      const data = await getTahfidzSupervisionById(supId);
      if (data) {
        setTeacherName(data.teacher_name);
        setInstitution(data.institution || 'SMAITA');
        setSupervisionDate(data.supervision_date);
        setPeriod(data.period);
        setYear(data.year);
        setNotes(data.notes || '');
        setRecommendations(data.recommendations || '');
        setStrengths(data.strengths || '');
        setWeaknesses(data.weaknesses || '');
        setActionPlan(data.action_plan || '');
        setStudentFeedback(data.student_feedback || '');
        setStudentRating(data.student_rating);
        setParentFeedback(data.parent_feedback || '');
        setParentPhone(data.parent_phone || '');
        setParentRating(data.parent_rating);
        setPrincipalFeedback(data.principal_feedback || '');
        setPrincipalRating(data.principal_rating);
        setMudirName(data.mudir_name || 'Ali Agustian Bahri, S.Pt., Lc.');
        setDocumentationPhotos(data.documentation_photos || []);

        if (data.items && data.items.length > 0) {
          const loadedScores: { [key: string]: number } = {};
          const loadedNotes: { [key: string]: string } = {};
          data.items.forEach(item => {
            const key = `${item.category_number}_${item.indicator_number}`;
            loadedScores[key] = item.score;
            loadedNotes[key] = item.notes || '';
          });
          setScores(loadedScores);
          setItemNotes(loadedNotes);
        }
      }
    } catch (error) {
      console.error('Error loading supervision:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleScoreChange = (catNumber: number, indNumber: number, catName: string, indText: string, score: number) => {
    const key = `${catNumber}_${indNumber}`;
    setScores(prev => ({ ...prev, [key]: score }));
    setItemNotes(prev => ({
      ...prev,
      [key]: generateIndicatorNote(catName, indText, score)
    }));
  };

  const handleNoteChange = (catNumber: number, indNumber: number, noteVal: string) => {
    const key = `${catNumber}_${indNumber}`;
    setItemNotes(prev => ({ ...prev, [key]: noteVal }));
  };

  // Calculations
  const calculateTotals = () => {
    let totalScore = 0;
    const maxPossibleScore = categories.reduce((sum, cat) => sum + cat.indicators.length * 5, 0);

    categories.forEach(cat => {
      cat.indicators.forEach(ind => {
        const key = `${cat.number}_${ind.number}`;
        const s = scores[key] || 0;
        totalScore += s;
      });
    });

    const percentage = maxPossibleScore > 0 ? Math.round((totalScore / maxPossibleScore) * 100) : 0;
    const category = getCategoryFromPercentage(percentage);

    return { totalScore, maxPossibleScore, percentage, category };
  };

  const { totalScore: currentTotalScore, maxPossibleScore, percentage: currentPercentage, category: currentCategory } = calculateTotals();
  const calculatedScore = maxPossibleScore > 0
    ? (() => {
        const val = (currentTotalScore / maxPossibleScore) * 100;
        return val % 1 === 0 ? val.toFixed(0) : val.toFixed(2);
      })()
    : '0';

  const handleSave = async (status: 'draft' | 'submitted') => {
    if (!teacherName.trim()) {
      toast({ title: 'Isi atau pilih Nama Guru Tahfidz terlebih dahulu.', variant: 'destructive' });
      return;
    }

    setLoading(true);
    try {
      const itemsList: TahfidzSupervisionItem[] = [];

      categories.forEach(cat => {
        cat.indicators.forEach(ind => {
          const key = `${cat.number}_${ind.number}`;
          itemsList.push({
            category_number: cat.number,
            category_name: cat.name,
            indicator_number: ind.number,
            indicator_text: ind.text,
            score: (scores[key] || 0) as 1 | 2 | 3 | 4 | 5,
            notes: itemNotes[key] || ''
          });
        });
      });

      const payload = {
        supervisor_id: 'supervisor_current',
        teacher_name: teacherName,
        institution,
        supervision_date: supervisionDate,
        period,
        year,
        total_score: currentTotalScore,
        max_score: maxPossibleScore,
        percentage: currentPercentage,
        category: currentCategory,
        status,
        notes,
        recommendations,
        strengths,
        weaknesses,
        action_plan: actionPlan,
        student_feedback: studentFeedback,
        student_rating: studentRating || null,
        parent_feedback: parentFeedback,
        parent_phone: parentPhone,
        parent_rating: parentRating || null,
        principal_feedback: principalFeedback,
        principal_rating: principalRating || null,
        mudir_name: mudirName,
        documentation_photos: documentationPhotos,
        items: itemsList
      };

      if (isEdit && id) {
        await updateTahfidzSupervision(id, payload);
      } else {
        await createTahfidzSupervision(payload as any);
      }

      toast({ title: `Data supervisi berhasil disimpan sebagai ${status.toUpperCase()}!` });
      navigate('/tahfidz-supervision');
    } catch (error) {
      console.error('Error saving supervision:', error);
      toast({ title: 'Gagal menyimpan data supervisi.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const filteredTeachers = teachers.filter(t => 
    (t.name ?? '').toLowerCase().includes(teacherSearchQuery.toLowerCase())
  );

  return (
    <div className="pb-20 text-slate-800 dark:text-slate-100">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/tahfidz-supervision')}
            className="p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-100 transition"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl md:text-2xl font-bold">
              {isEdit ? 'Edit Form Supervisi Tahfidz' : 'Form Evaluation Supervisi Guru Tahfidz'}
            </h1>
            <p className="text-xs md:text-sm text-slate-500">
              Rubrik Penilaian 10 Kategori Kinerja Guru Al-Qur'an & Tahfidz
            </p>
          </div>
        </div>

        {/* Live Score Counter */}
        <div className="flex items-center gap-4 bg-white dark:bg-slate-800 p-3 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <div className="text-right">
            <p className="text-xs text-slate-400 font-medium">Total Skor / Persentase</p>
            <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
              {currentTotalScore} <span className="text-xs font-normal text-slate-400">/ {maxPossibleScore}</span> ({calculatedScore})
            </p>
          </div>
          <span className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border ${getCategoryColor(currentCategory)}`}>
            {currentCategory}
          </span>
        </div>
      </div>

      {/* Main Metadata Section */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 mb-6 shadow-sm border border-slate-200 dark:border-slate-700 grid grid-cols-1 md:grid-cols-3 gap-4">
        
        {/* Custom Searchable Dropdown for Teacher */}
        <div className="relative" ref={dropdownRef}>
          <label className="block text-xs font-semibold text-slate-500 mb-1.5 flex items-center gap-1.5">
            <User className="w-4 h-4 text-emerald-600" />
            Nama Guru Tahfidz *
          </label>
          
          <div
            onClick={() => setTeacherDropdownOpen(!teacherDropdownOpen)}
            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus-within:ring-2 focus-within:ring-emerald-500 cursor-pointer flex items-center justify-between shadow-sm transition"
          >
            <span className={teacherName ? 'text-slate-900 dark:text-slate-100 font-bold' : 'text-slate-400'}>
              {teacherName || 'Pilih ustadz / ustadzah...'}
            </span>
            <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${teacherDropdownOpen ? 'rotate-180' : ''}`} />
          </div>

          {teacherDropdownOpen && (
            <div className="absolute left-0 right-0 top-full mt-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              <div className="p-2 border-b border-slate-100 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50 flex items-center gap-2">
                <Search className="w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={teacherSearchQuery}
                  onChange={e => setTeacherSearchQuery(e.target.value)}
                  placeholder="Ketik untuk mencari nama..."
                  className="w-full bg-transparent text-xs outline-none text-slate-800 dark:text-slate-100"
                  autoFocus
                />
              </div>

              <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700/40">
                {filteredTeachers.length === 0 ? (
                  <div className="p-3 text-xs text-slate-400 text-center">Nama ustadz/ustadzah tidak ditemukan</div>
                ) : (
                  filteredTeachers.map(t => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setTeacherName(t.name);
                        setTeacherDropdownOpen(false);
                        setTeacherSearchQuery('');
                        if (t.institution) {
                          const instUpper = t.institution.toUpperCase();
                          if (instUpper.includes('SMA')) setInstitution('SMAITA');
                          else if (instUpper.includes('SMP')) setInstitution('SMPITA');
                          else if (instUpper.includes('SD')) setInstitution('SDITA');
                        }
                      }}
                      className="w-full text-left px-4 py-2.5 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-xs font-semibold flex items-center justify-between transition"
                    >
                      <span className="text-slate-900 dark:text-slate-100">{t.name}</span>
                      {t.institution && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500 font-bold">
                          {t.institution}
                        </span>
                      )}
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1.5 flex items-center gap-1.5">
            <Building className="w-4 h-4 text-emerald-600" />
            Lembaga / Unit *
          </label>
          <select
            value={institution}
            onChange={e => setInstitution(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:ring-2 focus:ring-emerald-500 outline-none shadow-sm"
          >
            <option value="SMAITA">SMAITA (SMA IT At-Tauhid)</option>
            <option value="SMPITA">SMPITA (SMP IT At-Tauhid)</option>
            <option value="SDITA">SDITA (SD IT At-Tauhid)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1.5 flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-emerald-600" />
            Tanggal Supervisi *
          </label>
          <input
            type="date"
            value={supervisionDate}
            onChange={e => setSupervisionDate(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:ring-2 focus:ring-emerald-500 outline-none shadow-sm"
          />
        </div>
      </div>

      {/* Periode & Tahun */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 mb-6 shadow-sm border border-slate-200 dark:border-slate-700 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1.5">Periode Supervisi *</label>
          <input
            type="text"
            value={period}
            onChange={e => setPeriod(e.target.value)}
            placeholder="Contoh: Semester 1, Januari, Semester Genap..."
            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:ring-2 focus:ring-emerald-500 outline-none shadow-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1.5">Tahun Ajaran *</label>
          <input
            type="text"
            value={year}
            onChange={e => setYear(e.target.value)}
            placeholder="Contoh: 2025/2026"
            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:ring-2 focus:ring-emerald-500 outline-none shadow-sm"
          />
        </div>
      </div>

      {/* Rubric Categories Section */}
      <div className="space-y-6 mb-8">
        {categories.map(category => (
          <div key={category.number} className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="bg-gradient-to-r from-slate-100 to-emerald-50/50 dark:from-slate-800 dark:to-emerald-950/30 px-5 py-3 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm md:text-base flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs flex items-center justify-center font-extrabold">
                    {category.number}
                  </span>
                  {category.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{category.description}</p>
              </div>
            </div>

            <div className="p-5 space-y-5 divide-y divide-slate-100 dark:divide-slate-700/60">
              {category.indicators.map((ind, iIdx) => {
                const key = `${category.number}_${ind.number}`;
                const currentScore = scores[key] || 4;
                const currentNote = itemNotes[key] || '';

                return (
                  <div key={ind.number} className={iIdx === 0 ? '' : 'pt-5'}>
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-3">
                      <div className="flex-1">
                        <h4 className="font-semibold text-slate-800 dark:text-slate-200 text-xs md:text-sm">
                          {ind.number}. {ind.text}
                        </h4>
                      </div>

                      {/* 1..5 Rating Buttons */}
                      <div className="flex items-center gap-1.5 self-start lg:self-auto">
                        {[1, 2, 3, 4, 5].map(scoreVal => (
                          <button
                            key={scoreVal}
                            type="button"
                            onClick={() => handleScoreChange(category.number, ind.number, category.name, ind.text, scoreVal)}
                            className={`w-9 h-9 rounded-xl text-xs font-extrabold transition transform active:scale-95 flex flex-col items-center justify-center border ${
                              currentScore === scoreVal
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-600/30'
                                : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <span>{scoreVal}</span>
                          </button>
                        ))}
                        <span className="text-xs font-bold text-emerald-600 ml-2 w-24">
                          {getScoreLabel(currentScore)}
                        </span>
                      </div>
                    </div>

                    {/* Auto generated note input */}
                    <div className="bg-slate-50 dark:bg-slate-900/60 p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-700/60 text-xs flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-500 flex-shrink-0" />
                      <input
                        type="text"
                        value={currentNote}
                        onChange={e => handleNoteChange(category.number, ind.number, e.target.value)}
                        placeholder="Catatan hasil pengamatan supervisi..."
                        className="w-full bg-transparent outline-none text-slate-700 dark:text-slate-300 font-medium"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Ringkasan: Strengths, Weaknesses, Recommendations, Action Plan */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 mb-6 shadow-sm border border-slate-200 dark:border-slate-700 space-y-4">
        <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700 pb-2">📋 Ringkasan Hasil Supervisi</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5">✅ Kelebihan & Aspek Positif Guru</label>
            <textarea
              rows={4}
              value={strengths}
              onChange={e => setStrengths(e.target.value)}
              placeholder="Hal-hal positif yang sudah dilakukan dengan baik..."
              className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5">⚠️ Hal yang Perlu Diperbaiki (Weaknesses)</label>
            <textarea
              rows={4}
              value={weaknesses}
              onChange={e => setWeaknesses(e.target.value)}
              placeholder="Hal-hal yang masih perlu ditingkatkan atau diperbaiki..."
              className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5">💡 Rekomendasi / Saran Perbaikan</label>
            <textarea
              rows={4}
              value={recommendations}
              onChange={e => setRecommendations(e.target.value)}
              placeholder="Saran tindak lanjut untuk peningkatan kualitas pengajaran..."
              className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5">📋 Rencana Tindak Lanjut (Action Plan)</label>
            <textarea
              rows={4}
              value={actionPlan}
              onChange={e => setActionPlan(e.target.value)}
              placeholder="Action plan konkret yang akan dijalankan..."
              className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1.5">📝 Catatan Umum</label>
          <textarea
            rows={2}
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Catatan tambahan lainnya..."
            className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      {/* MASUKAN DAN SARAN UNTUK PEMBINAAN HALAQAH TAHFIZH */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 mb-6 shadow-sm border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <span>MASUKAN DAN SARAN UNTUK PEMBINAAN HALAQAH TAHFIZH</span>
            </h3>
            {teacherName && (
              <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">
                Dihubungkan dengan anggota halaqah {teacherName} ({halaqahStudents.length} santri terdeteksi)
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowQuestionGuide(!showQuestionGuide)}
            className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 transition self-start md:self-auto"
          >
            💡 {showQuestionGuide ? 'Sembunyikan Panduan Aspek' : 'Panduan Aspek Evaluasi 360°'}
          </button>
        </div>

        {/* Accordion Panduan Aspek */}
        {showQuestionGuide && (
          <div className="p-4 bg-amber-50/70 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-800 text-xs space-y-3 text-amber-950 dark:text-amber-200 animate-in fade-in duration-150">
            <h4 className="font-bold text-amber-900 dark:text-amber-100 flex items-center gap-1.5">
              <span>📌 Rincian Aspek Penilaian 360° per Pihak:</span>
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 divide-y md:divide-y-0 md:divide-x divide-amber-200/80 dark:divide-amber-800/60">
              <div className="pt-2 md:pt-0 md:pr-3">
                <span className="font-bold text-emerald-800 dark:text-emerald-300 block mb-1">👦 1. Santri (Aspek Observasi/Wawancara):</span>
                <ul className="list-disc list-inside space-y-1 text-slate-700 dark:text-slate-300">
                  <li>Kesabaran dan sikap guru saat membimbing</li>
                  <li>Kejelasan penyampaian materi tahsin/tahfizh</li>
                  <li>Kemudahan memahami koreksi bacaan</li>
                  <li>Kedisiplinan pelaksanaan halaqah</li>
                  <li>Suasana halaqah (nyaman, kondusif, memotivasi)</li>
                  <li>Motivasi yang diberikan guru kepada santri</li>
                </ul>
              </div>

              <div className="pt-2 md:pt-0 md:px-3">
                <span className="font-bold text-sky-800 dark:text-sky-300 block mb-1">👨‍👩‍👧 2. Orang Tua (Aspek WA/Wawancara):</span>
                <ul className="list-disc list-inside space-y-1 text-slate-700 dark:text-slate-300">
                  <li>Rutinitas & kedisiplinan muroja'ah anak di rumah</li>
                  <li>Kesenangan/antusiasme anak mengikuti halaqah</li>
                  <li>Komunikasi guru dengan orang tua</li>
                  <li>Aksesibilitas guru (mudah dihubungi)</li>
                  <li>Perubahan adab dan akhlak anak</li>
                  <li>Saran untuk peningkatan pembinaan</li>
                </ul>
              </div>

              <div className="pt-2 md:pt-0 md:pl-3">
                <span className="font-bold text-purple-800 dark:text-purple-300 block mb-1">🏫 3. Kepala Sekolah (Aspek Evaluasi):</span>
                <ul className="list-disc list-inside space-y-1 text-slate-700 dark:text-slate-300">
                  <li>Kedisiplinan kehadiran & ketepatan waktu halaqah</li>
                  <li>Kepatuhan SOP Tahfizh & administrasi</li>
                  <li>Koordinasi & kerja sama dalam tim</li>
                  <li>Tanggung jawab target hafalan santri</li>
                  <li>Profesionalisme & integritas guru</li>
                </ul>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Santri */}
          <div className="p-3.5 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-xl border border-emerald-200/80 dark:border-emerald-800/60 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  <span>👦 1. SANTRI (Observasi/Wawancara)</span>
                </label>
              </div>

              {/* Skor Santri 1-5 */}
              <div className="mb-3 bg-white dark:bg-slate-900 p-2 rounded-lg border border-emerald-200 dark:border-slate-700">
                <label className="block text-[10px] font-bold text-emerald-700 dark:text-emerald-400 mb-1">Skor Kuantitatif Santri (1-5):</label>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map(scoreVal => (
                    <button
                      key={scoreVal}
                      type="button"
                      onClick={() => setStudentRating(scoreVal)}
                      className={`flex-1 py-1 rounded-md text-xs font-bold transition ${
                        studentRating === scoreVal
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-emerald-100'
                      }`}
                    >
                      {scoreVal} ★
                    </button>
                  ))}
                </div>
              </div>

              {/* Selector Santri Anggota Halaqah */}
              {halaqahStudents.length > 0 && (
                <div className="mb-2">
                  <label className="block text-[10px] text-slate-500 font-semibold mb-1">Pilih Santri Anggota Halaqah:</label>
                  <select
                    value={selectedStudentForSurvey}
                    onChange={e => {
                      const stId = e.target.value;
                      setSelectedStudentForSurvey(stId);
                      const st = halaqahStudents.find(s => s.id === stId);
                      if (st) {
                        setStudentFeedback(prev => prev ? `${prev}\n• [${st.nama}]: ` : `• [${st.nama}]: `);
                      }
                    }}
                    className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-slate-700 rounded-lg text-xs font-medium outline-none text-slate-800 dark:text-slate-100"
                  >
                    <option value="">-- Tambah Catatan Santri --</option>
                    {halaqahStudents.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.nama} {s.kelas ? `(${s.kelas})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <label className="block text-[10px] font-bold text-slate-500 mb-1">Catatan Respon Santri:</label>
              <textarea
                rows={4}
                value={studentFeedback}
                onChange={e => setStudentFeedback(e.target.value)}
                placeholder="Catatan kualitatif tentang kesabaran, kejelasan talaqqi, kedisiplinan, suasana halaqah, & motivasi guru..."
                className="w-full p-2.5 bg-white dark:bg-slate-900 border border-emerald-200 dark:border-slate-700 rounded-lg text-xs outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Ortu */}
          <div className="p-3.5 bg-sky-50/50 dark:bg-sky-950/20 rounded-xl border border-sky-200/80 dark:border-sky-800/60 flex flex-col justify-between">
            <div>
              {(() => {
                const cleanWaForLink = formatToWaNumber(parentPhone);
                const selectedStudentData = halaqahStudents.find(s => s.id === selectedStudentForParent);

                return (
                  <>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-bold text-sky-800 dark:text-sky-300">
                        <span>👨‍👩‍👧 2. ORANG TUA (WhatsApp/Wawancara)</span>
                      </label>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setShowWaCustomizer(!showWaCustomizer)}
                          className="text-[10px] font-bold px-1.5 py-0.5 bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300 rounded hover:bg-sky-200 transition"
                        >
                          ✏️ Draft
                        </button>

                        {cleanWaForLink ? (
                          <a
                            href={`https://wa.me/${cleanWaForLink}?text=${encodeURIComponent(
                              customWaMessage.trim() || `Assalamu'alaikum Warahmatullah, Bapak/Ibu wali dari ${
                                selectedStudentData?.nama || 'Ananda'
                              }. Kami dari Tim Supervisi Bidang Tahfizh Al-Qur'an Ponpes IC At-Tauhid Bangka Belitung ingin menanyakan umpan balik/masukan terkait bimbingan Tahfidz Ananda bersama ${teacherName}.\n\nMohon masukan Bapak/Ibu mengenai:\n1. Muroja'ah Ananda di rumah\n2. Kesenangan Ananda mengikuti halaqah\n3. Komunikasi & keaktifan Ustadz/Ustadzah\n4. Perubahan adab & akhlak Ananda\n\nTerima kasih.`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[10px] font-bold px-2 py-0.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-md transition flex items-center gap-1 shadow-sm"
                            title={`Kirim WA ke https://wa.me/${cleanWaForLink}`}
                          >
                            💬 WA
                          </a>
                        ) : parentPhone ? (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 rounded">
                            ⚠️ No Invalid
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {/* Skor Ortu 1-5 */}
                    <div className="mb-3 bg-white dark:bg-slate-900 p-2 rounded-lg border border-sky-200 dark:border-slate-700">
                      <label className="block text-[10px] font-bold text-sky-700 dark:text-sky-400 mb-1">Skor Kuantitatif Ortu (1-5):</label>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map(scoreVal => (
                          <button
                            key={scoreVal}
                            type="button"
                            onClick={() => setParentRating(scoreVal)}
                            className={`flex-1 py-1 rounded-md text-xs font-bold transition ${
                              parentRating === scoreVal
                                ? 'bg-sky-600 text-white shadow-sm'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-sky-100'
                            }`}
                          >
                            {scoreVal} ★
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Custom WA Message Editor */}
                    {showWaCustomizer && (
                      <div className="mb-2 p-2 bg-sky-100/60 dark:bg-sky-950/60 rounded-lg border border-sky-300/60">
                        <label className="block text-[10px] font-bold text-sky-900 dark:text-sky-200 mb-1">
                          ✏️ Draf Pesan WA Kustom:
                        </label>
                        <textarea
                          rows={3}
                          value={customWaMessage}
                          onChange={e => setCustomWaMessage(e.target.value)}
                          placeholder={`Assalamu'alaikum Warahmatullah...`}
                          className="w-full p-2 bg-white dark:bg-slate-900 border border-sky-300 rounded text-xs outline-none"
                        />
                      </div>
                    )}

                    {/* Selector Ortu Santri */}
                    {halaqahStudents.length > 0 && (
                      <div className="mb-2">
                        <label className="block text-[10px] text-slate-500 font-semibold mb-1">Pilih Santri (Auto-fill WA Ortu):</label>
                        <select
                          value={selectedStudentForParent}
                          onChange={e => {
                            const stId = e.target.value;
                            setSelectedStudentForParent(stId);
                            const st = halaqahStudents.find(s => s.id === stId);
                            if (st) {
                              if (st.primaryPhone) {
                                setParentPhone(st.primaryPhone);
                              } else if (st.phoneNumbers && st.phoneNumbers.length > 0) {
                                setParentPhone(st.phoneNumbers[0]);
                              } else if (st.hpOrtu) {
                                const clean = formatToWaNumber(st.hpOrtu);
                                setParentPhone(clean || st.hpOrtu);
                              }
                            }
                          }}
                          className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 border border-sky-300 dark:border-slate-700 rounded-lg text-xs font-medium outline-none text-slate-800 dark:text-slate-100"
                        >
                          <option value="">-- Pilih Ortu Santri --</option>
                          {halaqahStudents.map(s => {
                            const display = s.hpOrtu || (s.phoneNumbers && s.phoneNumbers.length > 0 ? s.phoneNumbers.map(p => formatDisplayPhone(p)).join(' / ') : '');
                            return (
                              <option key={s.id} value={s.id}>
                                {s.nama} {display ? `[WA: ${display}]` : '[WA: -]'}
                              </option>
                            );
                          })}
                        </select>

                        {/* Jika santri memiliki lebih dari 1 kontak yang terdeteksi */}
                        {selectedStudentData && selectedStudentData.phoneNumbers && selectedStudentData.phoneNumbers.length > 1 && (
                          <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] text-slate-500 font-semibold">Opsi No:</span>
                            {selectedStudentData.phoneNumbers.map((num, idx) => {
                              const isSelected = formatToWaNumber(parentPhone) === num;
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => setParentPhone(num)}
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-md transition ${
                                    isSelected
                                      ? 'bg-emerald-600 text-white shadow-xs'
                                      : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/60'
                                  }`}
                                >
                                  📞 Kontak {idx + 1}: {formatDisplayPhone(num)}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="mb-2">
                      <input
                        type="text"
                        value={parentPhone}
                        onChange={e => setParentPhone(e.target.value)}
                        placeholder="No. WA Ortu (misal: 08123456789 atau 628123456789)..."
                        className="w-full p-2 bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 rounded-lg text-xs outline-none font-mono"
                      />
                      {cleanWaForLink && (
                        <p className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-1 font-medium">
                          <span>✅ Link Siap Hubungi:</span>
                          <span className="font-mono font-bold">+{cleanWaForLink}</span>
                          <span className="text-slate-400">({formatDisplayPhone(cleanWaForLink)})</span>
                        </p>
                      )}
                    </div>
                  </>
                );
              })()}

              <label className="block text-[10px] font-bold text-slate-500 mb-1">Catatan Respon Orang Tua:</label>
              <textarea
                rows={3}
                value={parentFeedback}
                onChange={e => setParentFeedback(e.target.value)}
                placeholder="Catatan kualitatif tentang muroja'ah rumah, komunikasi guru, perubahan adab & masukan ortu..."
                className="w-full p-2.5 bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 rounded-lg text-xs outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          {/* Kepsek */}
          <div className="p-3.5 bg-purple-50/50 dark:bg-purple-950/20 rounded-xl border border-purple-200/80 dark:border-purple-800/60 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold text-purple-800 dark:text-purple-300">
                  <span>🏫 3. KEPALA SEKOLAH / LEMBAGA</span>
                </label>
              </div>

              {/* Skor Kepsek 1-5 */}
              <div className="mb-3 bg-white dark:bg-slate-900 p-2 rounded-lg border border-purple-200 dark:border-slate-700">
                <label className="block text-[10px] font-bold text-purple-700 dark:text-purple-400 mb-1">Skor Kuantitatif Kepsek (1-5):</label>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map(scoreVal => (
                    <button
                      key={scoreVal}
                      type="button"
                      onClick={() => setPrincipalRating(scoreVal)}
                      className={`flex-1 py-1 rounded-md text-xs font-bold transition ${
                        principalRating === scoreVal
                          ? 'bg-purple-600 text-white shadow-sm'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-purple-100'
                      }`}
                    >
                      {scoreVal} ★
                    </button>
                  ))}
                </div>
              </div>

              <label className="block text-[10px] font-bold text-slate-500 mb-1">Catatan Kepala Sekolah:</label>
              <textarea
                rows={6}
                value={principalFeedback}
                onChange={e => setPrincipalFeedback(e.target.value)}
                placeholder="Catatan kualitatif tentang kedisiplinan, SOP, kelengkapan administrasi, koordinasi, & profesionalisme..."
                className="w-full p-2.5 bg-white dark:bg-slate-900 border border-purple-200 dark:border-slate-700 rounded-lg text-xs outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Tanda Tangan */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 mb-6 shadow-sm border border-slate-200 dark:border-slate-700 space-y-4">
        <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700 pb-2">✍️ Tanda Tangan PDF</h3>
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1.5">Nama Mudir Umum (untuk tanda tangan PDF)</label>
          <input
            type="text"
            value={mudirName}
            onChange={e => setMudirName(e.target.value)}
            placeholder="Nama lengkap Mudir Umum..."
            className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      {/* Dokumentasi Foto Supervisi */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 mb-6 shadow-sm border border-slate-200 dark:border-slate-700 space-y-4">
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700 pb-2 flex items-center justify-between">
          <span>📸 Dokumentasi Foto Supervisi ({documentationPhotos.length})</span>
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
          Total Skor: <strong className="text-emerald-600 font-bold">{currentTotalScore} / {maxPossibleScore} ({calculatedScore})</strong>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          <button
            disabled={loading}
            onClick={() => handleSave('draft')}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 px-5 py-2.5 rounded-xl font-semibold text-xs transition hover:bg-slate-200"
          >
            <Save className="w-4 h-4" /> Simpan Draft
          </button>

          <button
            disabled={loading}
            onClick={() => handleSave('submitted')}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-6 py-2.5 rounded-xl font-bold text-xs shadow-lg shadow-emerald-600/30 transition transform active:scale-95"
          >
            <Send className="w-4 h-4" /> Simpan Final Supervisi
          </button>
        </div>
      </div>
    </div>
  );
};

export default TahfidzSupervisionFormPage;
