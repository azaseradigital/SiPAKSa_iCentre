import React, { useState } from 'react';
import { 
  Copy, Check, Download, FileText, ExternalLink, ShieldCheck, 
  Terminal, Database, BookOpen, Layers, CheckCircle2, AlertTriangle, ArrowLeft
} from 'lucide-react';
import { Link } from 'react-router-dom';

export default function DocsIntegrationApiPage() {
  const [copiedText, setCopiedText] = useState<string | null>(null);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(id);
    setTimeout(() => setCopiedText(null), 2000);
  };

  const BASE_URL = 'https://sipaksa.azaseradigital.workers.dev/api';

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 py-10 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="mx-auto max-w-5xl">
        
        {/* Navigation Back */}
        <div className="mb-6 flex items-center justify-between">
          <Link 
            to="/" 
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 transition"
          >
            <ArrowLeft className="w-4 h-4" /> Kembali ke Portal SiPAKSa
          </Link>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Live v1.0.0
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-10 shadow-sm">
          
          {/* Header */}
          <div className="mb-8 border-b border-slate-200 dark:border-slate-800 pb-8">
            <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              SiPAKSa iCentre
            </p>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl text-slate-900 dark:text-white">
              Integration API v1
            </h1>
            <p className="mt-4 max-w-3xl text-slate-600 dark:text-slate-400 text-base leading-relaxed">
              Dokumentasi resmi API baca dan update untuk backend aplikasi pihak ketiga (Hijrah At-Tauhid, sistem presensi mesin, sistem keuangan, bot pengingat wali, dan layanan pihak ketiga lainnya).
            </p>

            {/* Quick Action Buttons */}
            <div className="mt-6 flex flex-wrap gap-3">
              <a 
                href="/docs/openapi-integration-v1.yaml" 
                target="_blank" 
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition shadow-sm"
              >
                <ExternalLink className="w-4 h-4" /> Buka OpenAPI Spec
              </a>
              <a 
                href="/docs/SiPAKSa-Integration-v1.postman_collection.json" 
                download
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-750 transition"
              >
                <Download className="w-4 h-4" /> Download Postman Collection
              </a>
              <a 
                href="/docs/integration-api.md" 
                target="_blank" 
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-750 transition"
              >
                <FileText className="w-4 h-4" /> Dokumentasi Markdown
              </a>
            </div>
          </div>

          {/* Section: Mulai Menggunakan API */}
          <section className="space-y-4">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Terminal className="w-5 h-5 text-emerald-500" /> Mulai menggunakan API
            </h2>
            <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
              API ini dirancang untuk komunikasi <strong>backend-to-backend</strong>. Jangan menanam token atau secret key pada browser, APK publik, aplikasi mobile, atau repositori git publik.
            </p>

            <div className="relative rounded-xl bg-slate-950 p-4 text-sm font-mono text-emerald-400 flex items-center justify-between border border-slate-800">
              <div className="overflow-x-auto pr-8">
                <code>{BASE_URL}</code>
              </div>
              <button 
                onClick={() => handleCopy(BASE_URL, 'base-url')}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                title="Copy Base URL"
              >
                {copiedText === 'base-url' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>

            <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
              Setiap request menggunakan salah satu header berikut:
            </p>
            <div className="grid sm:grid-cols-2 gap-3 text-sm">
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850">
                <span className="font-semibold text-slate-900 dark:text-white block mb-1">Header 1: Bearer Token</span>
                <code className="text-xs bg-white dark:bg-slate-900 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 font-mono text-emerald-600 dark:text-emerald-400 block truncate">
                  Authorization: Bearer &lt;token_integrasi&gt;
                </code>
              </div>
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850">
                <span className="font-semibold text-slate-900 dark:text-white block mb-1">Header 2: Server API Key</span>
                <code className="text-xs bg-white dark:bg-slate-900 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 font-mono text-emerald-600 dark:text-emerald-400 block truncate">
                  x-api-key: &lt;api_secret_key&gt;
                </code>
              </div>
            </div>
          </section>

          {/* Section: Scope Akses */}
          <section className="mt-10">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-emerald-500" /> Scope akses & Hak Izin
            </h2>
            <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-850 text-slate-700 dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Scope</th>
                    <th className="px-4 py-3 font-semibold">Akses</th>
                    <th className="px-4 py-3 font-semibold">Deskripsi Data</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  <tr>
                    <td className="px-4 py-3 font-mono text-emerald-600 dark:text-emerald-400 font-medium">santri:read</td>
                    <td className="px-4 py-3"><span className="px-2 py-0.5 rounded text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">Read</span></td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">Data santri aktif, NIS, NISN, rombel kelas, dan wali santri</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-mono text-emerald-600 dark:text-emerald-400 font-medium">spmb:read</td>
                    <td className="px-4 py-3"><span className="px-2 py-0.5 rounded text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">Read</span></td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">Data pendaftar baru SPMB 2027/2028 dan status kelengkapan berkas</td>
                  </tr>
                  <tr className="bg-emerald-50/50 dark:bg-emerald-950/20">
                    <td className="px-4 py-3 font-mono text-emerald-700 dark:text-emerald-400 font-bold">spmb:milestone:update</td>
                    <td className="px-4 py-3"><span className="px-2 py-0.5 rounded text-xs bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200 font-semibold">Write</span></td>
                    <td className="px-4 py-3 text-emerald-900 dark:text-emerald-200 font-medium">Memperbarui status seleksi SPMB (Tes, Lulus, dan Tidak Lulus)</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-mono text-emerald-600 dark:text-emerald-400 font-medium">ujian:read</td>
                    <td className="px-4 py-3"><span className="px-2 py-0.5 rounded text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">Read</span></td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">Riwayat 6.300+ sesi ujian tahfizh santri, nilai hafalan, tajwid & bank soal</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-mono text-emerald-600 dark:text-emerald-400 font-medium">presensi:read</td>
                    <td className="px-4 py-3"><span className="px-2 py-0.5 rounded text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">Read</span></td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">Riwayat presensi santri, staf asatidzah, dan jadwal piket</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-mono text-emerald-600 dark:text-emerald-400 font-medium">pelanggaran:read</td>
                    <td className="px-4 py-3"><span className="px-2 py-0.5 rounded text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">Read</span></td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">Catatan kedisiplinan dan arsip sanksi santri</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-mono text-emerald-600 dark:text-emerald-400 font-medium">raport:read</td>
                    <td className="px-4 py-3"><span className="px-2 py-0.5 rounded text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">Read</span></td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">Data nilai raport tahfizh, target kurikulum, dan pengaturan raport</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Section: Update Status SPMB (Milestone) */}
          <section className="mt-10 rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30 p-6">
            <h2 className="text-xl font-bold text-emerald-950 dark:text-emerald-100 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" /> Update Status SPMB (Sinkronisasi Dua Arah)
            </h2>
            <p className="mt-2 text-sm text-emerald-900 dark:text-emerald-200 leading-relaxed">
              Memungkinkan backend aplikasi pihak ketiga (seperti Hijrah At-Tauhid) memperbarui status tahapan seleksi calon santri secara instan ke sistem SiPAKSa.
            </p>

            <div className="mt-4 rounded-xl bg-slate-950 p-4 text-sm font-mono text-slate-100 overflow-x-auto border border-slate-800">
              <code>POST {BASE_URL}/spmb/&#123;id&#125;/milestone</code>
            </div>

            <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-900 p-4 text-xs sm:text-sm font-mono text-emerald-300 border border-slate-800">
{`Authorization: Bearer <TOKEN_INTEGRASI>
Content-Type: application/json

{
  "action": "lulus",
  "catatan": "Lulus tes hafalan juz 30 dengan predikat Jayyid Jiddan"
}`}
            </pre>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-mono text-slate-800 dark:text-slate-200">
                action: <strong>tes</strong>
              </div>
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
                action: <strong>lulus</strong>
              </div>
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-mono text-rose-700 dark:text-rose-400 font-semibold">
                action: <strong>tidak_lulus</strong>
              </div>
            </div>
          </section>

          {/* Section: Endpoint Utama */}
          <section className="mt-10">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Database className="w-5 h-5 text-emerald-500" /> Katalog Endpoint Utama
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              
              {/* Endpoint Item */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850 p-3.5 flex items-center justify-between">
                <div>
                  <span className="inline-block px-2 py-0.5 text-xs font-bold rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 mr-2">GET</span>
                  <code className="text-sm font-mono text-slate-800 dark:text-slate-200">/students</code>
                </div>
                <span className="text-xs text-slate-500">Daftar santri</span>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850 p-3.5 flex items-center justify-between">
                <div>
                  <span className="inline-block px-2 py-0.5 text-xs font-bold rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 mr-2">GET</span>
                  <code className="text-sm font-mono text-slate-800 dark:text-slate-200">/students/&#123;id&#125;</code>
                </div>
                <span className="text-xs text-slate-500">Detail santri</span>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850 p-3.5 flex items-center justify-between">
                <div>
                  <span className="inline-block px-2 py-0.5 text-xs font-bold rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 mr-2">GET</span>
                  <code className="text-sm font-mono text-slate-800 dark:text-slate-200">/spmb</code>
                </div>
                <span className="text-xs text-slate-500">Calon santri</span>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850 p-3.5 flex items-center justify-between">
                <div>
                  <span className="inline-block px-2 py-0.5 text-xs font-bold rounded bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 mr-2">POST</span>
                  <code className="text-sm font-mono text-slate-800 dark:text-slate-200">/spmb/&#123;id&#125;/milestone</code>
                </div>
                <span className="text-xs text-slate-500">Status seleksi</span>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850 p-3.5 flex items-center justify-between">
                <div>
                  <span className="inline-block px-2 py-0.5 text-xs font-bold rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 mr-2">GET</span>
                  <code className="text-sm font-mono text-slate-800 dark:text-slate-200">/classrooms</code>
                </div>
                <span className="text-xs text-slate-500">Rombel kelas</span>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850 p-3.5 flex items-center justify-between">
                <div>
                  <span className="inline-block px-2 py-0.5 text-xs font-bold rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 mr-2">GET</span>
                  <code className="text-sm font-mono text-slate-800 dark:text-slate-200">/halaqah</code>
                </div>
                <span className="text-xs text-slate-500">Grup halaqah</span>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850 p-3.5 flex items-center justify-between">
                <div>
                  <span className="inline-block px-2 py-0.5 text-xs font-bold rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 mr-2">GET</span>
                  <code className="text-sm font-mono text-slate-800 dark:text-slate-200">/sesi-ujian</code>
                </div>
                <span className="text-xs text-slate-500">Ujian tahfizh</span>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850 p-3.5 flex items-center justify-between">
                <div>
                  <span className="inline-block px-2 py-0.5 text-xs font-bold rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 mr-2">GET</span>
                  <code className="text-sm font-mono text-slate-800 dark:text-slate-200">/bank-soal</code>
                </div>
                <span className="text-xs text-slate-500">Bank soal Qur'an</span>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850 p-3.5 flex items-center justify-between">
                <div>
                  <span className="inline-block px-2 py-0.5 text-xs font-bold rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 mr-2">GET</span>
                  <code className="text-sm font-mono text-slate-800 dark:text-slate-200">/attendance/santri</code>
                </div>
                <span className="text-xs text-slate-500">Presensi santri</span>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850 p-3.5 flex items-center justify-between">
                <div>
                  <span className="inline-block px-2 py-0.5 text-xs font-bold rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 mr-2">GET</span>
                  <code className="text-sm font-mono text-slate-800 dark:text-slate-200">/calendar</code>
                </div>
                <span className="text-xs text-slate-500">Kalender akademik</span>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850 p-3.5 flex items-center justify-between">
                <div>
                  <span className="inline-block px-2 py-0.5 text-xs font-bold rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 mr-2">GET</span>
                  <code className="text-sm font-mono text-slate-800 dark:text-slate-200">/pelanggaran</code>
                </div>
                <span className="text-xs text-slate-500">Kedisiplinan</span>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850 p-3.5 flex items-center justify-between">
                <div>
                  <span className="inline-block px-2 py-0.5 text-xs font-bold rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 mr-2">GET</span>
                  <code className="text-sm font-mono text-slate-800 dark:text-slate-200">/raport/all</code>
                </div>
                <span className="text-xs text-slate-500">Data rapor santri</span>
              </div>

            </div>
          </section>

          {/* Section: Keamanan Token */}
          <section className="mt-10 rounded-2xl border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/20 p-5">
            <h2 className="font-bold text-amber-950 dark:text-amber-200 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-amber-600 dark:text-amber-400" /> Keamanan Token & API Key
            </h2>
            <p className="mt-2 text-sm text-amber-900 dark:text-amber-300 leading-relaxed">
              Token bersifat rahasia. Jangan kirim token atau API key melalui dokumentasi publik atau percakapan tidak terenkripsi. Simpan sebagai <code>Environment Variable</code> (secret) pada backend penerima. Jika token terpapar, segera hubungi administrator SiPAKSa untuk melakukan rotasi kunci.
            </p>
          </section>

          {/* Section: Pagination & Format */}
          <section className="mt-10">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-emerald-500" /> Pagination & Standar Response
            </h2>
            <p className="mt-3 text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
              Semua endpoint list mendukung parameter <code>limit</code> (default 50, maksimum 200) dan <code>offset</code> untuk pagination. Data dikembalikan dalam format standar:
            </p>
            <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-950 p-4 text-xs sm:text-sm font-mono text-emerald-300 border border-slate-800">
{`{
  "ok": true,
  "total": 1622,
  "limit": 50,
  "offset": 0,
  "data": [ ... ]
}`}
            </pre>
          </section>

          {/* Footer */}
          <footer className="mt-12 border-t border-slate-200 dark:border-slate-800 pt-6 text-xs text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-3">
            <span>SiPAKSa Integration API v1 · Cloudflare Edge & D1 Architecture</span>
            <span>At-Tauhid Islamic Boarding School</span>
          </footer>

        </div>
      </div>
    </main>
  );
}
