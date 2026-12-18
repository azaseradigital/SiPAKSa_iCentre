/**
 * ArabiyyahHubPage.tsx
 * Pusat Bahasa Arab — hasil penggabungan aplikasi SiPAKSA Arabiyyah ke iCentre.
 *
 * Semua materi dibaca dari D1 lewat `/api/arabiyyah/content`. Materi bawaan di
 * `arabiyyahBawaan.ts` hanya jadi tampilan cadangan bila server belum berisi,
 * dan dapat disalin ke D1 dengan satu tombol oleh guru/musyrif.
 * Audio: `arabicTts` (proxy Worker), bukan Firestore/RTDB.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  Megaphone,
  Languages,
  ListChecks,
  MessageSquareText,
  Mic,
  Settings2,
  Sparkles,
  Type,
} from 'lucide-react';
import {
  arabiyyahContentApi,
  arabiyyahSetoranApi,
  type ArabiyyahContentItem,
  type ArabiyyahContentKind,
} from '@/services/sipaksaApi';
import {
  ARABIC_VOICE_OPTIONS,
  getSumberAudioTerakhir,
  isArabicTtsAvailable,
  langgananSumberAudio,
  playArabicSpeech,
  type ArabicVoice,
  type StatusAudio,
} from '@/services/arabicTts';
import { bawaanUntukKind } from '@/data/arabiyyahBawaan';
import { bisaMenulisArabiyyah } from '@/lib/arabiyyahAccess';
import { useAuth } from '@/contexts/AuthContext';
import PlayArab from '@/components/arabiyyah/PlayArab';
import SantriCari from '@/components/arabiyyah/SantriCari';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { CachedStudent } from '@/services/globalStudentCache';

const VOICE_STORAGE_KEY = 'arabiyyah_tts_voice';

const TABS: Array<{ kind: ArabiyyahContentKind; label: string; icon: typeof BookOpen }> = [
  { kind: 'maklumat',       label: 'Maklumat',       icon: Megaphone },
  { kind: 'khutbah',        label: 'Khutbah & Kultum', icon: Mic },
  { kind: 'nasehat',        label: 'Nasehat',        icon: Sparkles },
  { kind: 'hiwar',          label: 'Hiwar',          icon: MessageSquareText },
  { kind: 'mufradat',       label: 'Mufradat',       icon: Languages },
  { kind: 'kalimat_harian', label: 'Kalimat Harian', icon: Type },
];

/**
 * Amiri diunduh lewat Google Fonts supaya teks Arab tampil sama di Android,
 * iOS, dan Windows. "Traditional Arabic" cuma ada di PC yang memasang Office,
 * jadi tanpa font web tiap perangkat menampilkan naskh yang beda-beda.
 */
const ARAB_FONT = "'Amiri','Traditional Arabic','Scheherazade New',serif";

const ARAB = 'font-semibold leading-[2.1] text-slate-900';

/** Satu-satunya cara menulis Arab di modul ini: arah, perataan, dan font-nya sama. */
function ArabTeks({ text, className = 'text-lg sm:text-xl' }: { text: string; className?: string }) {
  return (
    <p dir="rtl" className={`${ARAB} text-right ${className}`} style={{ fontFamily: ARAB_FONT }}>
      {text}
    </p>
  );
}

function ArabBlok({ text, voice }: { text: string; voice: ArabicVoice }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-2xl bg-emerald-50/50 p-4">
      <ArabTeks text={text} className="min-w-0 flex-1" />
      <PlayArab text={text} voice={voice} />
    </div>
  );
}

function Baris({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-[10px] font-black uppercase tracking-widest text-emerald-600">{label}</p>
      <div className="text-sm font-medium leading-relaxed text-slate-600">{children}</div>
    </div>
  );
}

const KartuDasar: React.FC<{ item: ArabiyyahContentItem; children: React.ReactNode }> = ({ item, children }) => (
  <article className="rounded-[28px] border border-emerald-50/60 bg-white p-5 shadow-sm transition-shadow hover:shadow-lg hover:shadow-emerald-900/5 sm:rounded-[32px] sm:p-6">
    <div className="mb-4 flex flex-wrap items-center gap-2">
      {item.meta?.lencana && (
        <span className="rounded-full bg-amber-50 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-amber-600">
          {item.meta.lencana}
        </span>
      )}
      {item.meta?.kategori && (
        <span className="rounded-full bg-blue-50 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-blue-600">
          {item.meta.kategori}
        </span>
      )}
      {item.level && (
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-emerald-600">
          {item.level}
        </span>
      )}
      {item.meta?.durasiMenit ? (
        <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-slate-500">
          {item.meta.durasiMenit} menit
        </span>
      ) : null}
      {item.pointsDeduction > 0 && (
        <span className="rounded-full bg-red-50 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-red-500">
          pembebasan {item.pointsDeduction} poin
        </span>
      )}
    </div>

    <h3 className="text-base font-extrabold leading-snug text-slate-900 sm:text-lg">{item.title}</h3>
    {item.titleAr && (
      <p dir="rtl" className="mt-1 text-right text-lg font-bold text-emerald-700 sm:text-xl" style={{ fontFamily: ARAB_FONT }}>
        {item.titleAr}
      </p>
    )}

    <div className="mt-4 space-y-4">{children}</div>
  </article>
);

export default function ArabiyyahHubPage() {
  const navigate = useNavigate();
  const auth = useAuth();
  const bolehTulis = bisaMenulisArabiyyah(auth);
  const perlukanLogin = !isArabicTtsAvailable();

  const [kind, setKind] = useState<ArabiyyahContentKind>('maklumat');
  const [items, setItems] = useState<ArabiyyahContentItem[]>([]);
  const [bawaan, setBawaan] = useState(false);
  const [loading, setLoading] = useState(true);
  const [voice, setVoice] = useState<ArabicVoice>(() => {
    try {
      const tersimpan = localStorage.getItem(VOICE_STORAGE_KEY) as ArabicVoice | null;
      return tersimpan && ARABIC_VOICE_OPTIONS.includes(tersimpan) ? tersimpan : 'Charon';
    } catch {
      return 'Charon';
    }
  });
  const [sumberAudio, setSumberAudio] = useState<StatusAudio | null>(getSumberAudioTerakhir);

  const [setoranItem, setSetoranItem] = useState<ArabiyyahContentItem | null>(null);
  const [setoranSantri, setSetoranSantri] = useState<CachedStudent | null>(null);
  const [setoranPoin, setSetoranPoin] = useState(10);
  const [setoranCatatan, setSetoranCatatan] = useState('');
  const [menyimpanSetoran, setMenyimpanSetoran] = useState(false);

  useEffect(() => langgananSumberAudio(setSumberAudio), []);

  const muat = useCallback(async (k: ArabiyyahContentKind) => {
    setLoading(true);
    setBawaan(false);
    try {
      const data = await arabiyyahContentApi.list(k);
      if (data && data.length > 0) {
        setItems(data);
      } else {
        setItems(bawaanUntukKind(k));
        setBawaan(true);
      }
    } catch {
      setItems(bawaanUntukKind(k));
      setBawaan(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { muat(kind); }, [kind, muat]);

  const salinBawaan = async () => {
    const daftar = bawaanUntukKind(kind);
    try {
      for (const it of daftar) await arabiyyahContentApi.upsert(it);
      toast.success(`${daftar.length} materi bawaan tersimpan di server.`);
      muat(kind);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyimpan materi bawaan.');
    }
  };

  const bukaSetoran = (item: ArabiyyahContentItem) => {
    setSetoranItem(item);
    setSetoranSantri(null);
    setSetoranPoin(item.pointsDeduction > 0 ? item.pointsDeduction : 10);
    setSetoranCatatan(`Setoran hiwar: ${item.title}`);
  };

  const simpanSetoran = async () => {
    if (!setoranSantri || !setoranItem) {
      toast.error('Pilih santri terlebih dahulu.');
      return;
    }
    setMenyimpanSetoran(true);
    try {
      const res = await arabiyyahSetoranApi.record({
        santriId: setoranSantri.id,
        santriNis: setoranSantri.nis || undefined,
        santriName: setoranSantri.nama,
        contentId: setoranItem.id,
        jenis: 'hiwar',
        points: setoranPoin,
        keterangan: setoranCatatan || undefined,
        pencatatNama: auth.displayName || undefined,
      });
      toast.success(
        res.pointsAfter === null
          ? 'Setoran tercatat (poin santri tidak berubah).'
          : `Setoran tercatat. Sisa poin santri: ${res.pointsAfter}`
      );
      setSetoranItem(null);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mencatat setoran.');
    } finally {
      setMenyimpanSetoran(false);
    }
  };

  const isi = useMemo(() => {
    if (loading) {
      return (
        <div className="grid gap-4">
          {[1, 2, 3].map(i => <div key={i} className="h-52 animate-pulse rounded-[32px] bg-white" />)}
        </div>
      );
    }
    if (items.length === 0) {
      return (
        <div className="rounded-[32px] border border-dashed border-emerald-100 bg-white p-10 text-center">
          <p className="text-sm font-bold text-slate-500">Belum ada materi untuk kategori ini.</p>
        </div>
      );
    }
    return (
      <div className="grid gap-4">
        {items.map(item => (
          <div key={item.id}>
            <Kartu kind={kind} item={item} voice={voice} />
            {kind === 'hiwar' && bolehTulis && !bawaan && (
              <button
                type="button"
                onClick={() => bukaSetoran(item)}
                className="mt-2 inline-flex items-center gap-2 rounded-full bg-emerald-700 px-4 py-2 text-xs font-black uppercase tracking-wider text-white hover:bg-emerald-800"
              >
                <ClipboardCheck size={14} /> Catat Setoran
              </button>
            )}
          </div>
        ))}
      </div>
    );
  }, [loading, items, kind, voice, bolehTulis, bawaan]);

  return (
    <div className="pb-16">
      <div className="relative overflow-hidden bg-emerald-700 px-4 pb-20 pt-10 sm:px-6 sm:pt-12">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white blur-3xl" />
          <div className="absolute -bottom-10 -left-10 h-48 w-48 rounded-full bg-white blur-2xl" />
        </div>

        <div className="relative z-10">
          <p dir="rtl" className="text-right text-2xl font-bold text-emerald-100" style={{ fontFamily: ARAB_FONT }}>
            قِسْمُ اللُّغَةِ العَرَبِيَّةِ
          </p>
          <h1 className="mt-1 text-2xl font-black text-white sm:text-3xl">Pusat Bahasa Arab</h1>
          <p className="mt-1 text-sm font-medium tracking-wide text-emerald-100">
            Pembiasaan bahasa resmi pondok — maklumat, khutbah, nasehat, hiwar &amp; mufradat
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            <Settings2 size={14} className="text-emerald-200" />
            <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-200">Suara</span>
            {ARABIC_VOICE_OPTIONS.map(v => (
              <button
                key={v}
                type="button"
                onClick={() => { setVoice(v); localStorage.setItem(VOICE_STORAGE_KEY, v); }}
                className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                  voice === v ? 'bg-white text-emerald-700' : 'bg-white/15 text-white hover:bg-white/25'
                }`}
              >
                {v}
              </button>
            ))}
            {sumberAudio && (
              <span
                title={
                  sumberAudio.sumber === 'gemini'
                    ? 'Audio dibuat oleh Gemini TTS — suara yang dipilih benar-benar dipakai.'
                    : 'Yang terdengar adalah logat Arab dari peramban, bukan suara yang dipilih.'
                }
                className={`rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-wider ${
                  sumberAudio.sumber === 'gemini' ? 'bg-emerald-400/25 text-white' : 'bg-amber-400 text-amber-950'
                }`}
              >
                {sumberAudio.sumber === 'gemini' ? 'Suara AI' : 'Suara bawaan perangkat'}
              </span>
            )}
            {bolehTulis && (
              <button
                type="button"
                onClick={() => navigate('/arabiyyah/kelola')}
                className="ml-auto inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-xs font-black uppercase tracking-wider text-white hover:bg-white/25"
              >
                <BookOpen size={14} /> Kelola Materi
              </button>
            )}
          </div>

          {sumberAudio?.sumber === 'browser' && (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-amber-400/15 px-3 py-2">
              <p className="min-w-0 flex-1 text-[11px] font-semibold leading-relaxed text-amber-100">
                {sumberAudio.alasan}
              </p>
              {perlukanLogin && (
                <button
                  type="button"
                  onClick={() => navigate('/login?redirect=%2Farabiyyah')}
                  className="rounded-full bg-amber-400 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-amber-950 hover:bg-amber-300"
                >
                  Masuk
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="relative z-20 -mt-10 px-4 sm:px-6">
        <div className="mb-5 flex gap-2 overflow-x-auto rounded-[28px] border border-emerald-50 bg-white p-2 shadow-sm">
          {TABS.map(t => {
            const Icon = t.icon;
            const aktif = kind === t.kind;
            return (
              <button
                key={t.kind}
                type="button"
                onClick={() => setKind(t.kind)}
                className={`flex shrink-0 items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-black transition-colors ${
                  aktif ? 'bg-emerald-700 text-white' : 'text-slate-500 hover:bg-emerald-50'
                }`}
              >
                <Icon size={15} /> {t.label}
              </button>
            );
          })}
        </div>

        {bawaan && !loading && (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-3xl border border-amber-100 bg-amber-50 px-5 py-4">
            <CalendarDays size={16} className="text-amber-600" />
            <p className="flex-1 text-xs font-bold text-amber-700">
              Menampilkan materi bawaan aplikasi Arabiyyah lama. Simpan ke server agar bisa diedit dan ditambah.
            </p>
            {bolehTulis && (
              <button
                type="button"
                onClick={salinBawaan}
                className="rounded-full bg-amber-600 px-4 py-2 text-xs font-black uppercase tracking-wider text-white hover:bg-amber-700"
              >
                Muat ke Server
              </button>
            )}
          </div>
        )}

        {isi}
      </div>

      <Dialog open={Boolean(setoranItem)} onOpenChange={open => { if (!open) setSetoranItem(null); }}>
        <DialogContent className="max-w-md rounded-[28px]">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900">
              Catat Setoran — {setoranItem?.titleAr || setoranItem?.title}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <SantriCari value={setoranSantri} onChange={setSetoranSantri} />

            <div className="flex items-center gap-3">
              <label className="text-xs font-black uppercase tracking-widest text-slate-500" htmlFor="poin-setoran">
                Pembebasan poin
              </label>
              <input
                id="poin-setoran"
                type="number"
                min={0}
                max={50}
                value={setoranPoin}
                onChange={e => setSetoranPoin(Number(e.target.value) || 0)}
                className="w-24 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-slate-800 outline-none focus:border-emerald-400"
              />
            </div>

            <textarea
              value={setoranCatatan}
              onChange={e => setSetoranCatatan(e.target.value)}
              rows={2}
              placeholder="Catatan (misal: lancar, hafal 6 baris)"
              className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 outline-none focus:border-emerald-400"
            />

            <p className="text-[11px] font-semibold text-slate-400">
              Server mengurangi poin santri pada tabel students — tidak ada double entry di halaman Pelanggaran.
            </p>

            <button
              type="button"
              disabled={menyimpanSetoran || !setoranSantri}
              onClick={simpanSetoran}
              className="w-full rounded-2xl bg-emerald-700 py-3 text-sm font-black uppercase tracking-wider text-white disabled:opacity-50"
            >
              {menyimpanSetoran ? 'Menyimpan…' : 'Simpan Setoran'}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Renderer per kategori ────────────────────────────────────────────────────

const KartuList = ({ item, children }: { item: ArabiyyahContentItem; children: React.ReactNode }) => (
  <KartuDasar item={item}>{children}</KartuDasar>
);

function Kartu({
  kind,
  item,
  voice,
}: {
  kind: ArabiyyahContentKind;
  item: ArabiyyahContentItem;
  voice: ArabicVoice;
}) {
  const meta = item.meta || {};

  if (kind === 'hiwar' && meta.dialogue?.length) {
    // Seluruh dialog dibaca dalam SATU permintaan TTS supaya suaranya utuh dan
    // konsisten seperti blok bacaan di tab Maklumat; per baris tetap tersedia.
    const dialogUtuh = meta.dialogue.map(l => l.arabic).join(' ');
    return (
      <KartuList item={item}>
        {item.bodyAr && <ArabBlok text={item.bodyAr} voice={voice} />}
        <Baris label="Ringkasan">
          <ListChecks size={14} className="mr-1 inline text-emerald-500" /> {item.body}
        </Baris>

        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600">Dialog</p>
            <PlayArab text={dialogUtuh} voice={voice} variant="teks" />
          </div>
          <div className="space-y-3">
            {meta.dialogue.map((line, i) => (
              <div key={i} className="rounded-2xl bg-emerald-50/50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 flex-1 text-xs font-black text-emerald-700">{line.speaker}</p>
                  <PlayArab text={line.arabic} voice={voice} />
                </div>
                <ArabTeks text={line.arabic} className="mt-1" />
                <p className="mt-2 border-t border-emerald-100 pt-2 text-sm font-medium leading-relaxed text-slate-600">
                  {line.indonesian}
                </p>
              </div>
            ))}
          </div>
        </div>

        {meta.mufradat?.length ? (
          <Baris label="Mufradat dialog">
            <div className="flex flex-wrap gap-2">
              {meta.mufradat.map((w, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => PlayArabText(w.arabic, voice)}
                  className="rounded-full border border-emerald-100 bg-emerald-50/50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                  title="Klik untuk mendengarkan"
                >
                  <span dir="rtl" className="text-base" style={{ fontFamily: ARAB_FONT }}>{w.arabic}</span> · {w.indonesian}
                </button>
              ))}
            </div>
          </Baris>
        ) : null}

        {meta.grammarNotes?.length ? (
          <Baris label="Catatan Nahwu">
            <ul className="list-disc space-y-1 pl-5">
              {meta.grammarNotes.map((n, i) => <li key={i}>{n}</li>)}
            </ul>
          </Baris>
        ) : null}

        {meta.practiceFillInBlanks?.length ? (
          <Baris label="Latihan Isian">
            <ol className="space-y-2">
              {meta.practiceFillInBlanks.map((p, i) => (
                <li key={i} className="rounded-xl bg-slate-50 p-3">
                  <ArabTeks text={p.question} className="text-base" />
                  <p className="mt-1 text-[11px] font-semibold text-slate-400">{p.hint}</p>
                  <details className="mt-1">
                    <summary className="cursor-pointer text-[11px] font-black uppercase tracking-wider text-emerald-600">Jawaban</summary>
                    <p dir="rtl" className="mt-1 text-right text-lg font-bold text-emerald-700" style={{ fontFamily: ARAB_FONT }}>{p.blankWord}</p>
                  </details>
                </li>
              ))}
            </ol>
          </Baris>
        ) : null}

        {meta.practiceTranslation?.length ? (
          <Baris label="Latihan Terjemahan">
            <ol className="space-y-2">
              {meta.practiceTranslation.map((p, i) => (
                <li key={i} className="rounded-xl bg-slate-50 p-3">
                  <p className="text-sm font-semibold text-slate-700">{p.indonesian}</p>
                  <details className="mt-1">
                    <summary className="cursor-pointer text-[11px] font-black uppercase tracking-wider text-emerald-600">Bahasa Arab</summary>
                    <p dir="rtl" className="mt-1 text-right text-lg font-bold text-emerald-700" style={{ fontFamily: ARAB_FONT }}>{p.correctArabic}</p>
                  </details>
                </li>
              ))}
            </ol>
          </Baris>
        ) : null}
      </KartuList>
    );
  }

  if (kind === 'mufradat' && meta.mufradat?.length) {
    return (
      <KartuList item={item}>
        <div className="space-y-2">
          {meta.mufradat.map((w, i) => (
            <div key={i} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <ArabTeks text={w.arabic} />
                  {w.plural && (
                    <p className="mt-1 text-sm font-bold text-slate-500">
                      jamak: <span dir="rtl" className="text-base" style={{ fontFamily: ARAB_FONT }}>{w.plural}</span>
                    </p>
                  )}
                  <p className="mt-1 text-sm font-bold text-emerald-700">{w.indonesian}</p>
                </div>
                <PlayArab text={w.example || w.arabic} voice={voice} />
              </div>
              {w.example && (
                <div className="mt-3 border-t border-slate-200 pt-3">
                  <ArabTeks text={w.example} className="text-base" />
                  {w.exampleId && <p className="mt-1 text-xs font-medium italic text-slate-500">{w.exampleId}</p>}
                </div>
              )}
            </div>
          ))}
        </div>
      </KartuList>
    );
  }

  if (kind === 'khutbah') {
    return (
      <KartuList item={item}>
        {meta.sasaran && <Baris label="Sasaran">{meta.sasaran}</Baris>}
        {meta.muqaddimahAr && (
          <Baris label="Muqaddimah">
            <ArabBlok text={meta.muqaddimahAr} voice={voice} />
            {meta.muqaddimahId && <p className="mt-2 text-xs font-medium italic text-slate-500">{meta.muqaddimahId}</p>}
          </Baris>
        )}
        {meta.sorotan?.length ? (
          <Baris label="Kerangka Isi">
            <ol className="space-y-3">
              {meta.sorotan.map((s, i) => (
                <li key={i} className="rounded-2xl border border-slate-100 p-4">
                  <p className="text-sm font-extrabold text-slate-800">{s.heading}</p>
                  {s.arabicQuote && (
                    <div className="mt-2 flex items-start justify-between gap-3 rounded-xl bg-emerald-50/50 p-3">
                      <ArabTeks text={s.arabicQuote} className="min-w-0 flex-1 text-lg" />
                      <PlayArab text={s.arabicQuote} voice={voice} />
                    </div>
                  )}
                  <p className="mt-2 text-sm font-medium text-slate-600">{s.description}</p>
                </li>
              ))}
            </ol>
          </Baris>
        ) : null}
        {meta.duaAr && (
          <Baris label="Doa Penutup">
            <ArabBlok text={meta.duaAr} voice={voice} />
            {meta.duaId && <p className="mt-2 text-xs font-medium italic text-slate-500">{meta.duaId}</p>}
          </Baris>
        )}
        {meta.penutup && <Baris label="Catatan Pembawaan">{meta.penutup}</Baris>}
        {item.body && <Baris label="Inti Pesan">{item.body}</Baris>}
      </KartuList>
    );
  }

  // maklumat / nasehat / kalimat_harian memakai tata letak umum
  return (
    <KartuList item={item}>
      {item.bodyAr && <ArabBlok text={item.bodyAr} voice={voice} />}
      {item.body && <Baris label={kind === 'nasehat' ? 'Penjelasan' : 'Terjemahan & Makna'}>{item.body}</Baris>}
      {meta.sumber && <Baris label="Rujukan">{meta.sumber}</Baris>}
      {meta.konteks && <Baris label="Konteks Pemakaian">{meta.konteks}</Baris>}
      {meta.nahwuSingkat && <Baris label="Catatan Nahwu">{meta.nahwuSingkat}</Baris>}
      {meta.aturan?.length ? (
        <Baris label="Poin Tata Tertib">
          <ul className="list-disc space-y-1 pl-5">
            {meta.aturan.map((a, i) => <li key={i}>{a}</li>)}
          </ul>
        </Baris>
      ) : null}
      {meta.grammarNotes?.length ? (
        <details className="rounded-2xl bg-slate-50 p-4">
          <summary className="cursor-pointer text-xs font-black uppercase tracking-widest text-emerald-700">
            Bedah Nahwu ({meta.grammarNotes.length})
          </summary>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm font-medium text-slate-600">
            {meta.grammarNotes.map((n, i) => <li key={i}>{n}</li>)}
          </ul>
        </details>
      ) : null}
      {meta.penempatan && <Baris label="Penempatan Poster">{meta.penempatan}</Baris>}
    </KartuList>
  );
}

/** Chip mufradat: putar kata tanpa merender tombol terpisah. */
function PlayArabText(text: string, voice: ArabicVoice) {
  playArabicSpeech(text, voice).catch(() => {});
}
