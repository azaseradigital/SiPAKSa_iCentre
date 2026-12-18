/**
 * ArabiyyahKelolaPage.tsx
 * Kelola materi Pusat Bahasa Arab (maklumat, khutbah, nasehat, hiwar, mufradat,
 * kalimat harian). Isi tersimpan di D1 melalui /api/arabiyyah/content.
 *
 * Hak tulis = guru/musyrif/admin (sama dengan aturan worker); hapus = admin.
 */

import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, Loader2, Plus, Save, Trash2 } from 'lucide-react';
import {
  arabiyyahContentApi,
  type ArabiyyahContentInput,
  type ArabiyyahContentItem,
  type ArabiyyahContentKind,
  type ArabiyyahDialogueLine,
  type ArabiyyahMufradatWord,
} from '@/services/sipaksaApi';
import { bawaanUntukKind } from '@/data/arabiyyahBawaan';
import { bisaMenghapusArabiyyah, bisaMenulisArabiyyah } from '@/lib/arabiyyahAccess';
import { useAuth } from '@/contexts/AuthContext';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const KINDS: Array<{ value: ArabiyyahContentKind; label: string }> = [
  { value: 'maklumat',       label: 'Maklumat' },
  { value: 'khutbah',        label: 'Khutbah & Kultum' },
  { value: 'nasehat',        label: 'Nasehat' },
  { value: 'hiwar',          label: 'Hiwar' },
  { value: 'mufradat',       label: 'Mufradat' },
  { value: 'kalimat_harian', label: 'Kalimat Harian' },
];

const labelClass = 'mb-1 block text-[10px] font-black uppercase tracking-widest text-emerald-600';
const inputClass = 'w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-emerald-400';

interface Draft {
  id?: string;
  kind: ArabiyyahContentKind;
  title: string;
  titleAr: string;
  level: string;
  body: string;
  bodyAr: string;
  pointsDeduction: number;
  sortOrder: number;
  isActive: boolean;
  kategori: string;
  lencana: string;
  transliteration: string;
  sumber: string;
  konteks: string;
  penempatan: string;
  aturan: string;
  grammarNotes: string;
  dialogue: ArabiyyahDialogueLine[];
  mufradat: ArabiyyahMufradatWord[];
}

const draftKosong = (kind: ArabiyyahContentKind): Draft => ({
  kind,
  title: '',
  titleAr: '',
  level: '',
  body: '',
  bodyAr: '',
  pointsDeduction: 0,
  sortOrder: 0,
  isActive: true,
  kategori: '',
  lencana: '',
  transliteration: '',
  sumber: '',
  konteks: '',
  penempatan: '',
  aturan: '',
  grammarNotes: '',
  dialogue: [],
  mufradat: [],
});

function dariItem(item: ArabiyyahContentItem): Draft {
  const m = item.meta || {};
  return {
    id: item.id,
    kind: item.kind,
    title: item.title || '',
    titleAr: item.titleAr || '',
    level: item.level || '',
    body: item.body || '',
    bodyAr: item.bodyAr || '',
    pointsDeduction: item.pointsDeduction || 0,
    sortOrder: item.sortOrder || 0,
    isActive: item.isActive,
    kategori: m.kategori || '',
    lencana: m.lencana || '',
    transliteration: m.transliteration || '',
    sumber: m.sumber || '',
    konteks: m.konteks || '',
    penempatan: m.penempatan || '',
    aturan: (m.aturan || []).join('\n'),
    grammarNotes: (m.grammarNotes || []).join('\n'),
    dialogue: m.dialogue || [],
    mufradat: m.mufradat || [],
  };
}

function kePayload(d: Draft): ArabiyyahContentInput {
  const baris = (teks: string) => teks.split('\n').map(s => s.trim()).filter(Boolean);
  return {
    id: d.id,
    kind: d.kind,
    title: d.title.trim(),
    titleAr: d.titleAr.trim() || null,
    level: d.level.trim() || null,
    body: d.body.trim() || null,
    bodyAr: d.bodyAr.trim() || null,
    pointsDeduction: Number(d.pointsDeduction) || 0,
    sortOrder: Number(d.sortOrder) || 0,
    isActive: d.isActive,
    meta: {
      kategori: d.kategori.trim() || undefined,
      lencana: d.lencana.trim() || undefined,
      transliteration: d.transliteration.trim() || undefined,
      sumber: d.sumber.trim() || undefined,
      konteks: d.konteks.trim() || undefined,
      penempatan: d.penempatan.trim() || undefined,
      aturan: baris(d.aturan).length ? baris(d.aturan) : undefined,
      grammarNotes: baris(d.grammarNotes).length ? baris(d.grammarNotes) : undefined,
      dialogue: d.dialogue.filter(l => l.arabic.trim()).length ? d.dialogue : undefined,
      mufradat: d.mufradat.filter(w => w.arabic.trim()).length ? d.mufradat : undefined,
    },
  };
}

export default function ArabiyyahKelolaPage() {
  const navigate = useNavigate();
  const auth = useAuth();
  const bolehTulis = bisaMenulisArabiyyah(auth);
  const bolehHapus = bisaMenghapusArabiyyah(auth);

  const [kind, setKind] = useState<ArabiyyahContentKind>('maklumat');
  const [items, setItems] = useState<ArabiyyahContentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [menyimpan, setMenyimpan] = useState(false);

  const muat = useCallback(async (k: ArabiyyahContentKind) => {
    setLoading(true);
    try {
      setItems(await arabiyyahContentApi.list(k, { active: 'all' }));
    } catch (err: any) {
      setItems([]);
      toast.error(err?.message || 'Gagal memuat materi dari server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { muat(kind); }, [kind, muat]);

  const simpan = async () => {
    if (!draft) return;
    if (!draft.title.trim()) {
      toast.error('Judul wajib diisi.');
      return;
    }
    setMenyimpan(true);
    try {
      await arabiyyahContentApi.upsert(kePayload(draft));
      toast.success('Materi tersimpan.');
      setDraft(null);
      muat(kind);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyimpan materi.');
    } finally {
      setMenyimpan(false);
    }
  };

  const hapus = async (id: string) => {
    try {
      await arabiyyahContentApi.remove(id);
      toast.success('Materi dihapus.');
      muat(kind);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menghapus materi.');
    }
  };

  const muatBawaan = async () => {
    const daftar = bawaanUntukKind(kind).filter(i => !items.some(x => x.id === i.id));
    if (!daftar.length) {
      toast.info('Semua materi bawaan sudah ada di server.');
      return;
    }
    try {
      for (const it of daftar) await arabiyyahContentApi.upsert(it);
      toast.success(`${daftar.length} materi bawaan dimuat.`);
      muat(kind);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memuat materi bawaan.');
    }
  };

  const ubah = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft(prev => (prev ? { ...prev, [key]: value } : prev));

  return (
    <div className="pb-16">
      <div className="relative overflow-hidden bg-emerald-700 px-6 pb-16 pt-10">
        <button
          type="button"
          onClick={() => navigate('/arabiyyah')}
          className="relative z-10 mb-5 inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-xs font-black uppercase tracking-wider text-white hover:bg-white/25"
        >
          <ArrowLeft size={14} /> Kembali
        </button>
        <h1 className="relative z-10 text-3xl font-black text-white">Kelola Materi Arabiyyah</h1>
        <p className="relative z-10 mt-1 text-sm font-medium tracking-wide text-emerald-100">
          Materi tampil di Pusat Bahasa Arab untuk seluruh santri & asatidz
        </p>
      </div>

      <div className="relative z-20 -mt-8 px-6">
        {!bolehTulis && (
          <p className="mb-4 rounded-3xl border border-amber-100 bg-amber-50 px-5 py-4 text-xs font-bold text-amber-700">
            Akun Anda hanya dapat melihat. Materi dapat diubah oleh guru, musyrif, atau admin.
          </p>
        )}

        <div className="mb-5 flex flex-wrap gap-2 rounded-[28px] border border-emerald-50 bg-white p-2 shadow-sm">
          {KINDS.map(k => (
            <button
              key={k.value}
              type="button"
              onClick={() => setKind(k.value)}
              className={`rounded-2xl px-4 py-2.5 text-xs font-black transition-colors ${
                kind === k.value ? 'bg-emerald-700 text-white' : 'text-slate-500 hover:bg-emerald-50'
              }`}
            >
              {k.label}
            </button>
          ))}
        </div>

        <div className="mb-4 flex flex-wrap gap-3">
          {bolehTulis && (
            <>
              <button
                type="button"
                onClick={() => setDraft(draftKosong(kind))}
                className="inline-flex items-center gap-2 rounded-2xl bg-emerald-700 px-5 py-3 text-xs font-black uppercase tracking-wider text-white hover:bg-emerald-800"
              >
                <Plus size={15} /> Tambah Materi
              </button>
              <button
                type="button"
                onClick={muatBawaan}
                className="inline-flex items-center gap-2 rounded-2xl border border-emerald-200 bg-white px-5 py-3 text-xs font-black uppercase tracking-wider text-emerald-700 hover:bg-emerald-50"
              >
                Import Materi Bawaan
              </button>
            </>
          )}
        </div>

        {loading ? (
          <div className="grid gap-3">
            {[1, 2, 3].map(i => <div key={i} className="h-24 animate-pulse rounded-3xl bg-white" />)}
          </div>
        ) : items.length === 0 ? (
          <p className="rounded-[32px] border border-dashed border-emerald-100 bg-white p-8 text-center text-sm font-bold text-slate-400">
            Belum ada materi pada kategori ini.
          </p>
        ) : (
          <div className="grid gap-3">
            {items.map(item => (
              <div key={item.id} className="flex items-center justify-between gap-4 rounded-3xl border border-emerald-50 bg-white p-5 shadow-sm">
                <div className="min-w-0">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-widest ${
                      item.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-400'
                    }`}>
                      {item.isActive ? 'aktif' : 'nonaktif'}
                    </span>
                    {item.level && (
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-widest text-blue-600">
                        {item.level}
                      </span>
                    )}
                    {item.pointsDeduction > 0 && (
                      <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-widest text-red-500">
                        {item.pointsDeduction} poin
                      </span>
                    )}
                  </div>
                  <p className="truncate text-sm font-extrabold text-slate-900">{item.title}</p>
                  {item.titleAr && <p dir="rtl" className="truncate text-sm font-bold text-emerald-700">{item.titleAr}</p>}
                  <p className="mt-1 truncate text-xs font-semibold text-slate-400">
                    urut {item.sortOrder}
                    {item.createdByName ? ` · ${item.createdByName}` : ''}
                  </p>
                </div>
                {bolehTulis && (
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setDraft(dariItem(item))}
                      className="rounded-full bg-emerald-50 px-4 py-2 text-xs font-black uppercase tracking-wider text-emerald-700 hover:bg-emerald-100"
                    >
                      Ubah
                    </button>
                    {bolehHapus && (
                      <button
                        type="button"
                        onClick={() => hapus(item.id)}
                        className="rounded-full p-2 text-slate-300 hover:bg-red-50 hover:text-red-500"
                        aria-label="Hapus materi"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog open={Boolean(draft)} onOpenChange={open => { if (!open) setDraft(null); }}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto rounded-[28px]">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900">
              {draft?.id ? 'Ubah Materi' : 'Tambah Materi'}
            </DialogTitle>
          </DialogHeader>

          {draft && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>Kategori</label>
                  <select
                    value={draft.kind}
                    onChange={e => ubah('kind', e.target.value as ArabiyyahContentKind)}
                    className={inputClass}
                  >
                    {KINDS.map(k => <option key={k.value} value={k.value}>{k.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Level</label>
                  <input value={draft.level} onChange={e => ubah('level', e.target.value)} placeholder="Beginner / Intermediate" className={inputClass} />
                </div>
              </div>

              <div>
                <label className={labelClass}>Judul (Indonesia)</label>
                <input value={draft.title} onChange={e => ubah('title', e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Judul (Arab)</label>
                <input dir="rtl" value={draft.titleAr} onChange={e => ubah('titleAr', e.target.value)} className={inputClass} />
              </div>

              <div>
                <label className={labelClass}>Teks Arab</label>
                <textarea dir="rtl" rows={4} value={draft.bodyAr} onChange={e => ubah('bodyAr', e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Terjemahan / Penjelasan</label>
                <textarea rows={3} value={draft.body} onChange={e => ubah('body', e.target.value)} className={inputClass} />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className={labelClass}>Pembebasan Poin</label>
                  <input type="number" min={0} value={draft.pointsDeduction} onChange={e => ubah('pointsDeduction', Number(e.target.value))} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Urutan</label>
                  <input type="number" value={draft.sortOrder} onChange={e => ubah('sortOrder', Number(e.target.value))} className={inputClass} />
                </div>
                <div className="flex items-end gap-2 pb-2">
                  <input
                    id="aktif"
                    type="checkbox"
                    checked={draft.isActive}
                    onChange={e => ubah('isActive', e.target.checked)}
                    className="h-4 w-4 accent-emerald-600"
                  />
                  <label htmlFor="aktif" className="text-xs font-bold text-slate-600">Tampil di hub</label>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>Label kategori</label>
                  <input value={draft.kategori} onChange={e => ubah('kategori', e.target.value)} placeholder="kantin / masjid / upacara" className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Lencana poster</label>
                  <input value={draft.lencana} onChange={e => ubah('lencana', e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Rujukan (nasehat)</label>
                  <input value={draft.sumber} onChange={e => ubah('sumber', e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Konteks pemakaian</label>
                  <input value={draft.konteks} onChange={e => ubah('konteks', e.target.value)} className={inputClass} />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Bacaan Latin</label>
                  <textarea rows={2} value={draft.transliteration} onChange={e => ubah('transliteration', e.target.value)} className={inputClass} />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Penempatan Poster</label>
                  <input value={draft.penempatan} onChange={e => ubah('penempatan', e.target.value)} className={inputClass} />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Poin Tata Tertib ( satu per baris )</label>
                  <textarea rows={3} value={draft.aturan} onChange={e => ubah('aturan', e.target.value)} className={inputClass} />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Catatan Nahwu ( satu per baris )</label>
                  <textarea rows={3} value={draft.grammarNotes} onChange={e => ubah('grammarNotes', e.target.value)} className={inputClass} />
                </div>
              </div>

              <EditorDialog
                rows={draft.dialogue}
                onChange={rows => ubah('dialogue', rows)}
                tambah={(() => ({ speaker: '', arabic: '', indonesian: '' }))}
                kolom={[
                  { key: 'speaker', label: 'Penutur' },
                  { key: 'arabic', label: 'Arab', rtl: true },
                  { key: 'indonesian', label: 'Terjemahan' },
                ]}
              />

              <EditorMufradat rows={draft.mufradat} onChange={rows => ubah('mufradat', rows)} />

              <button
                type="button"
                onClick={simpan}
                disabled={menyimpan}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 py-3 text-sm font-black uppercase tracking-wider text-white disabled:opacity-50"
              >
                {menyimpan ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                Simpan Materi
              </button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Editor baris berulang ────────────────────────────────────────────────────

interface Kolom {
  key: string;
  label: string;
  rtl?: boolean;
}

function EditorDialog({
  rows,
  onChange,
  tambah,
  kolom,
}: {
  rows: ArabiyyahDialogueLine[];
  onChange: (rows: ArabiyyahDialogueLine[]) => void;
  tambah: () => ArabiyyahDialogueLine;
  kolom: Kolom[];
}) {
  return (
    <div className="rounded-2xl border border-slate-100 p-4">
      <div className="mb-2 flex items-center justify-between">
        <span className={labelClass}>Baris Dialog (Hiwar)</span>
        <button
          type="button"
          onClick={() => onChange([...rows, tambah()])}
          className="rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-700 hover:bg-emerald-100"
        >
          <Plus size={12} className="mr-1 inline" /> Baris
        </button>
      </div>
      {rows.map((row, i) => (
        <div key={i} className="mb-2 grid gap-2 sm:grid-cols-[1fr_2fr_2fr_auto]">
          {kolom.map(k => (
            <input
              key={k.key}
              dir={k.rtl ? 'rtl' : undefined}
              value={String((row as any)[k.key] ?? '')}
              onChange={e => {
                const salinan = [...rows];
                salinan[i] = { ...row, [k.key]: e.target.value } as ArabiyyahDialogueLine;
                onChange(salinan);
              }}
              placeholder={k.label}
              className={inputClass}
            />
          ))}
          <button
            type="button"
            onClick={() => onChange(rows.filter((_, idx) => idx !== i))}
            className="rounded-full p-2 text-slate-300 hover:bg-red-50 hover:text-red-500"
            aria-label="Hapus baris"
          >
            <Trash2 size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}

function EditorMufradat({
  rows,
  onChange,
}: {
  rows: ArabiyyahMufradatWord[];
  onChange: (rows: ArabiyyahMufradatWord[]) => void;
}) {
  const kolom: Kolom[] = [
    { key: 'arabic', label: 'Kata (Arab)', rtl: true },
    { key: 'plural', label: 'Jamak' },
    { key: 'indonesian', label: 'Arti' },
    { key: 'example', label: 'Contoh kalimat', rtl: true },
  ];
  return (
    <div className="rounded-2xl border border-slate-100 p-4">
      <div className="mb-2 flex items-center justify-between">
        <span className={labelClass}>Mufradat</span>
        <button
          type="button"
          onClick={() => onChange([...rows, { arabic: '', indonesian: '', plural: '', example: '', exampleId: '' }])}
          className="rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-700 hover:bg-emerald-100"
        >
          <Plus size={12} className="mr-1 inline" /> Kata
        </button>
      </div>
      {rows.map((row, i) => (
        <div key={i} className="mb-2 grid gap-2 sm:grid-cols-2">
          {kolom.map(k => (
            <input
              key={k.key}
              dir={k.rtl ? 'rtl' : undefined}
              value={String((row as any)[k.key] ?? '')}
              onChange={e => {
                const salinan = [...rows];
                salinan[i] = { ...row, [k.key]: e.target.value } as ArabiyyahMufradatWord;
                onChange(salinan);
              }}
              placeholder={k.label}
              className={inputClass}
            />
          ))}
          <button
            type="button"
            onClick={() => onChange(rows.filter((_, idx) => idx !== i))}
            className="rounded-full p-2 text-slate-300 hover:bg-red-50 hover:text-red-500 sm:col-span-2"
            aria-label="Hapus kata"
          >
            <Trash2 size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
