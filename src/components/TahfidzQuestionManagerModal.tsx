import React, { useState, useEffect } from 'react';
import { 
  X, 
  Plus, 
  Trash2, 
  Edit2, 
  Save, 
  RotateCcw, 
  ChevronDown, 
  ChevronUp, 
  Check, 
  BookOpen, 
  AlertCircle
} from 'lucide-react';
import { SupervisionCategory, SupervisionIndicator } from '../types/tahfidzSupervision';
import { useConfirm } from '@/components/layout';
import { 
  getTahfidzSupervisionTemplate, 
  saveTahfidzSupervisionTemplate, 
  resetTahfidzSupervisionTemplate 
} from '../services/tahfidzSupervisionService';

interface TahfidzQuestionManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

export const TahfidzQuestionManagerModal: React.FC<TahfidzQuestionManagerModalProps> = ({
  isOpen,
  onClose,
  onSaved
}) => {
  const confirm = useConfirm();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [categories, setCategories] = useState<SupervisionCategory[]>([]);
  const [expandedCategory, setExpandedCategory] = useState<number | null>(1);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Form states for new items
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [showAddCat, setShowAddCat] = useState(false);

  const [editingCatNumber, setEditingCatNumber] = useState<number | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatDesc, setEditCatDesc] = useState('');

  const [newIndicatorText, setNewIndicatorText] = useState<{ [catNum: number]: string }>({});
  const [editingIndicator, setEditingIndicator] = useState<{ catNum: number; indNum: number } | null>(null);
  const [editIndicatorText, setEditIndicatorText] = useState('');

  useEffect(() => {
    if (isOpen) {
      loadTemplate();
    }
  }, [isOpen]);

  const loadTemplate = async () => {
    setLoading(true);
    try {
      const data = await getTahfidzSupervisionTemplate();
      setCategories(data);
      if (data.length > 0) {
        setExpandedCategory(data[0].number);
      }
    } catch (error) {
      console.error('Failed to load template:', error);
      setErrorMessage('Gagal memuat daftar pertanyaan.');
    } finally {
      setLoading(false);
    }
  };

  const reindexCategories = (cats: SupervisionCategory[]): SupervisionCategory[] => {
    return cats.map((cat, catIdx) => ({
      ...cat,
      number: catIdx + 1,
      indicators: cat.indicators.map((ind, indIdx) => ({
        ...ind,
        number: indIdx + 1
      }))
    }));
  };

  const handleSaveAll = async () => {
    setSaving(true);
    setSuccessMessage('');
    setErrorMessage('');
    try {
      const cleanCategories = reindexCategories(categories);
      await saveTahfidzSupervisionTemplate(cleanCategories);
      setCategories(cleanCategories);
      setSuccessMessage('Daftar pertanyaan supervisi berhasil disimpan!');
      if (onSaved) onSaved();
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (error) {
      console.error('Error saving template:', error);
      setErrorMessage('Gagal menyimpan perubahan.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = async () => {
    const confirmed = await confirm({
      title: 'Kembalikan ke standar default?',
      description: 'Semua penyesuaian kustom pada daftar pertanyaan akan direset.',
      confirmLabel: 'Reset',
      tone: 'danger',
    });
    if (!confirmed) {
      return;
    }
    setSaving(true);
    try {
      const defaults = await resetTahfidzSupervisionTemplate();
      setCategories(defaults);
      setSuccessMessage('Template pertanyaan berhasil dikembalikan ke standar default.');
      if (onSaved) onSaved();
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (error) {
      console.error('Failed to reset template:', error);
      setErrorMessage('Gagal mengembalikan ke standar default.');
    } finally {
      setSaving(false);
    }
  };

  // Add Category
  const handleAddCategory = () => {
    if (!newCatName.trim()) return;
    const newCatNum = categories.length + 1;
    const newCat: SupervisionCategory = {
      number: newCatNum,
      name: newCatName.trim(),
      description: newCatDesc.trim() || 'Kategori supervisi baru',
      indicators: []
    };
    const updated = reindexCategories([...categories, newCat]);
    setCategories(updated);
    setNewCatName('');
    setNewCatDesc('');
    setShowAddCat(false);
    setExpandedCategory(newCatNum);
  };

  // Edit Category
  const startEditCategory = (cat: SupervisionCategory) => {
    setEditingCatNumber(cat.number);
    setEditCatName(cat.name);
    setEditCatDesc(cat.description);
  };

  const saveEditCategory = (catNumber: number) => {
    if (!editCatName.trim()) return;
    const updated = categories.map(c => {
      if (c.number === catNumber) {
        return { ...c, name: editCatName.trim(), description: editCatDesc.trim() };
      }
      return c;
    });
    setCategories(updated);
    setEditingCatNumber(null);
  };

  // Delete Category
  const handleDeleteCategory = async (catNumber: number) => {
    const confirmed = await confirm({
      title: 'Hapus kategori ini?',
      description: 'Seluruh pertanyaan di dalam kategori ini ikut terhapus.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!confirmed) return;
    const updated = reindexCategories(categories.filter(c => c.number !== catNumber));
    setCategories(updated);
  };

  // Add Indicator
  const handleAddIndicator = (catNumber: number) => {
    const text = newIndicatorText[catNumber];
    if (!text || !text.trim()) return;

    const updated = categories.map(c => {
      if (c.number === catNumber) {
        const nextIndNum = c.indicators.length + 1;
        const newInd: SupervisionIndicator = {
          number: nextIndNum,
          text: text.trim()
        };
        return {
          ...c,
          indicators: [...c.indicators, newInd]
        };
      }
      return c;
    });

    setCategories(reindexCategories(updated));
    setNewIndicatorText({ ...newIndicatorText, [catNumber]: '' });
  };

  // Edit Indicator
  const startEditIndicator = (catNum: number, ind: SupervisionIndicator) => {
    setEditingIndicator({ catNum, indNum: ind.number });
    setEditIndicatorText(ind.text);
  };

  const saveEditIndicator = (catNum: number, indNum: number) => {
    if (!editIndicatorText.trim()) return;

    const updated = categories.map(c => {
      if (c.number === catNum) {
        return {
          ...c,
          indicators: c.indicators.map(i => i.number === indNum ? { ...i, text: editIndicatorText.trim() } : i)
        };
      }
      return c;
    });

    setCategories(updated);
    setEditingIndicator(null);
  };

  // Delete Indicator
  const handleDeleteIndicator = (catNum: number, indNum: number) => {
    const updated = categories.map(c => {
      if (c.number === catNum) {
        return {
          ...c,
          indicators: c.indicators.filter(i => i.number !== indNum)
        };
      }
      return c;
    });

    setCategories(reindexCategories(updated));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-4xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Kelola Pertanyaan Supervisi Tahfidz
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tambah, edit, atau hapus kategori dan indikator penilaian supervisi
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Notifications */}
        {successMessage && (
          <div className="mx-6 mt-4 p-3 bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800 rounded-xl text-sm flex items-center space-x-2">
            <Check className="w-5 h-5 flex-shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}
        {errorMessage && (
          <div className="mx-6 mt-4 p-3 bg-rose-50 text-rose-800 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800 rounded-xl text-sm flex items-center space-x-2">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {loading ? (
            <div className="py-12 text-center">
              <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
              <p className="text-sm text-slate-500">Memuat template pertanyaan...</p>
            </div>
          ) : (
            <>
              {/* Category List */}
              <div className="space-y-3">
                {categories.map(cat => {
                  const isExpanded = expandedCategory === cat.number;
                  const isEditingThisCat = editingCatNumber === cat.number;

                  return (
                    <div 
                      key={cat.number} 
                      className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-800/40 overflow-hidden shadow-sm hover:border-slate-300 dark:hover:border-slate-700 transition-all"
                    >
                      {/* Category Header */}
                      <div className="flex items-center justify-between p-4 bg-slate-50/70 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800">
                        {isEditingThisCat ? (
                          <div className="flex-1 space-y-2 pr-4">
                            <input
                              type="text"
                              value={editCatName}
                              onChange={e => setEditCatName(e.target.value)}
                              className="w-full px-3 py-1.5 text-sm font-semibold rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                              placeholder="Nama Kategori"
                            />
                            <input
                              type="text"
                              value={editCatDesc}
                              onChange={e => setEditCatDesc(e.target.value)}
                              className="w-full px-3 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300"
                              placeholder="Deskripsi Kategori"
                            />
                            <div className="flex space-x-2 pt-1">
                              <button
                                onClick={() => saveEditCategory(cat.number)}
                                className="px-3 py-1 bg-emerald-600 text-white text-xs rounded-lg font-medium hover:bg-emerald-700 transition-colors flex items-center space-x-1"
                              >
                                <Save className="w-3.5 h-3.5" />
                                <span>Simpan</span>
                              </button>
                              <button
                                onClick={() => setEditingCatNumber(null)}
                                className="px-3 py-1 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs rounded-lg font-medium"
                              >
                                Batal
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div 
                            className="flex-1 flex items-center space-x-3 cursor-pointer select-none"
                            onClick={() => setExpandedCategory(isExpanded ? null : cat.number)}
                          >
                            <span className="w-7 h-7 flex items-center justify-center rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                              {cat.number}
                            </span>
                            <div>
                              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                                {cat.name}
                              </h3>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {cat.description} • ({cat.indicators.length} indikator)
                              </p>
                            </div>
                          </div>
                        )}

                        <div className="flex items-center space-x-1 ml-2">
                          {!isEditingThisCat && (
                            <>
                              <button
                                onClick={() => startEditCategory(cat)}
                                title="Edit Kategori"
                                className="p-1.5 text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteCategory(cat.number)}
                                title="Hapus Kategori"
                                className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          <button
                            onClick={() => setExpandedCategory(isExpanded ? null : cat.number)}
                            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700"
                          >
                            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      {/* Indicators List */}
                      {isExpanded && (
                        <div className="p-4 space-y-3 bg-white dark:bg-slate-900/40">
                          {cat.indicators.length === 0 ? (
                            <p className="text-xs text-slate-400 italic py-1">Belum ada pertanyaan pada kategori ini.</p>
                          ) : (
                            <div className="space-y-2">
                              {cat.indicators.map(ind => {
                                const isEditingInd = editingIndicator?.catNum === cat.number && editingIndicator?.indNum === ind.number;

                                return (
                                  <div 
                                    key={ind.number} 
                                    className="flex items-start justify-between p-3 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 group hover:border-slate-200 dark:hover:border-slate-700 transition-colors"
                                  >
                                    {isEditingInd ? (
                                      <div className="flex-1 space-y-2 pr-2">
                                        <textarea
                                          value={editIndicatorText}
                                          onChange={e => setEditIndicatorText(e.target.value)}
                                          rows={2}
                                          className="w-full p-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                                        />
                                        <div className="flex space-x-2">
                                          <button
                                            onClick={() => saveEditIndicator(cat.number, ind.number)}
                                            className="px-2.5 py-1 bg-emerald-600 text-white text-xs rounded-md font-medium"
                                          >
                                            Simpan
                                          </button>
                                          <button
                                            onClick={() => setEditingIndicator(null)}
                                            className="px-2.5 py-1 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs rounded-md"
                                          >
                                            Batal
                                          </button>
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="flex items-start space-x-2 flex-1 pr-2">
                                        <span className="inline-block mt-0.5 px-1.5 py-0.5 text-[10px] font-bold rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                                          {cat.number}.{ind.number}
                                        </span>
                                        <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                                          {ind.text}
                                        </p>
                                      </div>
                                    )}

                                    {!isEditingInd && (
                                      <div className="flex items-center space-x-1 opacity-80 group-hover:opacity-100">
                                        <button
                                          onClick={() => startEditIndicator(cat.number, ind)}
                                          title="Edit Pertanyaan"
                                          className="p-1 text-slate-400 hover:text-amber-600 dark:hover:text-amber-400"
                                        >
                                          <Edit2 className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          onClick={() => handleDeleteIndicator(cat.number, ind.number)}
                                          title="Hapus Pertanyaan"
                                          className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Add Indicator Input */}
                          <div className="pt-2 flex items-center space-x-2">
                            <input
                              type="text"
                              value={newIndicatorText[cat.number] || ''}
                              onChange={e => setNewIndicatorText({ ...newIndicatorText, [cat.number]: e.target.value })}
                              onKeyDown={e => {
                                if (e.key === 'Enter') handleAddIndicator(cat.number);
                              }}
                              placeholder={`+ Tambah pertanyaan baru di Kategori ${cat.number}...`}
                              className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder-slate-400"
                            />
                            <button
                              onClick={() => handleAddIndicator(cat.number)}
                              disabled={!newIndicatorText[cat.number]?.trim()}
                              className="px-3 py-1.5 bg-emerald-600 disabled:opacity-50 text-white text-xs rounded-lg font-medium hover:bg-emerald-700 transition-colors flex items-center space-x-1"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Tambah</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Add New Category Box */}
              {showAddCat ? (
                <div className="p-4 border border-dashed border-emerald-300 dark:border-emerald-700 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-xl space-y-3">
                  <h4 className="text-xs font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">
                    Tambah Kategori Supervisi Baru
                  </h4>
                  <input
                    type="text"
                    value={newCatName}
                    onChange={e => setNewCatName(e.target.value)}
                    placeholder="Nama Kategori (misal: Evaluasi Media Pembelajaran)"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    value={newCatDesc}
                    onChange={e => setNewCatDesc(e.target.value)}
                    placeholder="Deskripsi singkat kategori"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                  <div className="flex space-x-2">
                    <button
                      onClick={handleAddCategory}
                      className="px-4 py-1.5 bg-emerald-600 text-white text-xs font-semibold rounded-lg hover:bg-emerald-700 transition-colors"
                    >
                      Simpan Kategori Baru
                    </button>
                    <button
                      onClick={() => setShowAddCat(false)}
                      className="px-4 py-1.5 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium rounded-lg"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setShowAddCat(true)}
                  className="w-full py-2.5 border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-500 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 flex items-center justify-center space-x-2 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Kategori Baru</span>
                </button>
              )}
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
          <button
            onClick={handleResetDefault}
            disabled={saving || loading}
            className="px-3.5 py-2 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs rounded-xl font-medium transition-colors flex items-center space-x-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset ke Default Standard</span>
          </button>

          <div className="flex items-center space-x-3">
            <button
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs rounded-xl font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Tutup
            </button>
            <button
              onClick={handleSaveAll}
              disabled={saving || loading}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs rounded-xl font-bold shadow-lg shadow-emerald-600/20 transition-all flex items-center space-x-2 disabled:opacity-50"
            >
              {saving ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Menyimpan...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Simpan Perubahan Pertanyaan</span>
                </>
              )}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};

export default TahfidzQuestionManagerModal;
