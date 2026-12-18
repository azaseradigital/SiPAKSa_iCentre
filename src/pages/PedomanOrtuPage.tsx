import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, BookOpen, Clock, ShieldCheck, Heart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader, PageShell, SectionCard } from '@/components/layout';

const PedomanOrtuPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <PageShell width="reading">
      <PageHeader
        title="Buku Panduan & Pedoman"
        description="Informasi penting seputar akademik dan halaqah untuk Bapak/Ibu Wali Santri."
        icon={BookOpen}
        actions={
          <Button variant="outline" size="sm" onClick={() => navigate(-1)} className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            Kembali
          </Button>
        }
      />

      <SectionCard title="Pedoman Akademik" icon={BookOpen}>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Halaman ini memuat panduan, tata tertib, dan informasi penting lainnya yang perlu diketahui
          oleh Bapak/Ibu Wali Santri.
        </p>
      </SectionCard>

      <SectionCard
        title="SOP Halaqah Sore"
        description="Fokus pembinaan tahsin dan persiapan hafalan, bukan sekadar mengejar target setoran."
        icon={Clock}
      >
        <div className="space-y-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <p>
            Halaqah sore <strong>bukanlah</strong> waktu untuk sekadar mengejar target setoran hafalan
            sebanyak-banyaknya. Halaqah sore difokuskan pada dua hal utama:
          </p>

          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
            <h4 className="mb-2 flex items-center gap-2 font-bold text-emerald-800 dark:text-emerald-300">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-200 text-xs text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200">
                1
              </span>
              Pembinaan Tahsin (30 Menit Pertama)
            </h4>
            <p className="pl-8 text-[13px] text-slate-600 dark:text-slate-300">
              Ananda dibimbing langsung oleh ustadz/ustadzah untuk memperbaiki <em>Makharijul Huruf</em>{' '}
              dan <em>Tajwid</em>. Hal ini penting agar hafalan Al-Qur'an ananda tidak hanya banyak,
              tetapi juga benar dan fasih.
            </p>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
            <h4 className="mb-2 flex items-center gap-2 font-bold text-emerald-800 dark:text-emerald-300">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-200 text-xs text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200">
                2
              </span>
              Persiapan Hafalan & Uji Acak (30 Menit Kedua)
            </h4>
            <p className="mb-2 pl-8 text-[13px] text-slate-600 dark:text-slate-300">
              Waktu ini dikhususkan agar ananda mempersiapkan hafalan yang akan disetorkan keesokan
              harinya.
            </p>
            <ul className="list-disc space-y-1 pl-12 text-[13px] text-slate-600 dark:text-slate-300">
              <li>
                Guru akan melakukan <strong>Uji Acak</strong> (mengetes kelancaran, menyambung ayat,
                atau menebak ayat).
              </li>
              <li>Tujuannya memastikan ananda benar-benar menguasai hafalannya secara mandiri.</li>
              <li>
                Ananda yang belum lancar akan diminta terus mengulang persiapannya dan belum dizinkan
                maju setoran.
              </li>
            </ul>
          </div>
        </div>
      </SectionCard>

      <div className="rounded-xl bg-gradient-to-br from-emerald-800 to-teal-900 p-6 text-white shadow-lg">
        <div className="mb-3 flex items-center gap-3">
          <Heart size={24} className="text-rose-400" />
          <h3 className="text-lg font-bold">Peran Bapak/Ibu di Rumah</h3>
        </div>
        <p className="mb-4 text-sm leading-relaxed text-emerald-50">
          Sinergi antara pondok dan rumah adalah kunci sukses lahirnya penghafal Al-Qur'an yang
          mutqin. Apabila ananda sedang berada di rumah (liburan/perizinan), mohon bantuannya untuk:
        </p>
        <ul className="space-y-3 text-sm text-emerald-100">
          <li className="flex gap-3">
            <ShieldCheck size={18} className="shrink-0 text-emerald-300" />
            <span>Mengingatkan ananda agar tetap mengulang-ulang hafalannya (Muraja'ah).</span>
          </li>
          <li className="flex gap-3">
            <ShieldCheck size={18} className="shrink-0 text-emerald-300" />
            <span>
              Sesekali mengetes hafalan ananda dengan cara <strong>Uji Acak</strong> (melanjutkan
              potongan ayat) seperti di pondok.
            </span>
          </li>
        </ul>
      </div>
    </PageShell>
  );
};

export default PedomanOrtuPage;
