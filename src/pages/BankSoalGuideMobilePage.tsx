import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

type TabId = 'alur' | 'ucapan' | 'paket' | 'nilai';

const C = {
  bg: '#F0FDFA',
  card: '#FFFFFF',
  border: '#CCFBF1',
  teal: '#0D9488',
  tealD: '#0F766E',
  text: '#1E293B',
  muted: '#64748B',
  ok: '#10B981',
  warn: '#F59E0B',
};

const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: 'alur', label: 'Alur', icon: '📋' },
  { id: 'ucapan', label: 'Ucapan', icon: '🗣️' },
  { id: 'paket', label: 'Paket', icon: '📦' },
  { id: 'nilai', label: 'Nilai', icon: '✓' },
];

const ALUR_STEPS = [
  'Pilih santri, jenis ujian, juz & paket',
  'Pilih soal opsional (4/5) bila perlu',
  'Generate Paket Soal',
  'Baca ucapan sesuai tipe soal',
  'Isi KR / KS / KB di footer bawah',
  'Klik Selesai → isi tajwid → Simpan',
  'Panggil santri berikutnya',
];

const CHECKLIST = [
  'Santri, juz, paket sudah benar',
  'Audio & qari siap',
  '1 sesi = 1 paket (bukan 3 paket)',
  'Nilai objektif per soal',
];

const SCRIPTS: { type: string; short: string; quote: string }[] = [
  {
    type: 'Pembuka',
    short: 'Mulai ujian',
    quote: 'Bismillah, kita mulai ujian. Dengarkan instruksi dengan baik, baca dengan tartil.',
  },
  {
    type: 'Sambung Ayat',
    short: 'Lanjut ayat berikut',
    quote: 'Perhatikan ayat ini, lalu lanjutkan ke ayat berikutnya.',
  },
  {
    type: 'Potongan Tengah',
    short: 'Lengkapi ayat',
    quote: 'Perhatikan potongan ini, silakan lengkapi ayat sampai selesai.',
  },
  {
    type: 'Mundur',
    short: 'Ayat sebelumnya',
    quote: 'Perhatikan ayat ini, sebutkan ayat sebelumnya.',
  },
  {
    type: 'Identifikasi Halaman',
    short: 'Sebut ayat di halaman',
    quote: 'Sebutkan ayat-ayat yang terdapat pada halaman ini.',
  },
  {
    type: 'Santri ragu',
    short: 'Ulangi bacaan',
    quote: 'Silakan ulangi dari awal ayat.',
  },
  {
    type: 'Penutup soal',
    short: 'Selesai 1 soal',
    quote: 'Cukup, baik.',
  },
  {
    type: 'Penutup sesi',
    short: 'Akhiri ujian',
    quote: 'Jazakallahu khairan, kita lanjut penilaian tajwid.',
  },
];

const PAKET_RULES: { jenis: string; paket: string; note?: string }[] = [
  { jenis: 'Pekanan', paket: 'Paket 1', note: 'P2 jika stabil' },
  { jenis: 'PTS 1 / 2', paket: 'Paket 2' },
  { jenis: 'PAS 1 / 2', paket: 'P2 atau P3' },
  { jenis: 'Kenaikan Juz', paket: 'Paket 3', note: 'Wajib' },
  { jenis: 'Akhir', paket: 'Paket 3', note: 'Wajib' },
  { jenis: 'Ujian Marhalah', paket: 'Min. P2' },
];

const PAKET_INFO = [
  { n: '1', desc: '5 soal mudah', use: 'Pemantauan rutin' },
  { n: '2', desc: '3 mudah + 2 sedang', use: 'Evaluasi menengah' },
  { n: '3', desc: '2M + 2S + 1 sulit', use: 'Evaluasi komprehensif' },
];

export default function BankSoalGuideMobilePage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<TabId>('alur');
  const [expandedScript, setExpandedScript] = useState<number | null>(0);

  return (
    <div style={{
      minHeight: '100dvh',
      background: C.bg,
      color: C.text,
      fontFamily: "'Cairo', 'Segoe UI', sans-serif",
      paddingBottom: 'calc(72px + env(safe-area-inset-bottom, 0px))',
    }}>
      <style>{`
        * { box-sizing: border-box; }
        .hp-tab:active { transform: scale(0.97); }
        .hp-script-card:active { opacity: 0.92; }
      `}</style>

      {/* Header */}
      <header style={{
        position: 'sticky',
        top: 0,
        zIndex: 30,
        background: `linear-gradient(135deg, ${C.tealD} 0%, ${C.teal} 100%)`,
        padding: '12px 14px',
        paddingTop: 'max(12px, env(safe-area-inset-top))',
        boxShadow: '0 2px 12px rgba(13,148,136,0.2)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            onClick={() => navigate(-1)}
            style={{
              background: 'rgba(255,255,255,0.2)',
              border: 'none',
              color: '#fff',
              borderRadius: 8,
              padding: '8px 12px',
              fontSize: 14,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            ←
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#fff', lineHeight: 1.2 }}>
              Panduan Ujian HP
            </div>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.85)', marginTop: 2 }}>
              Cheat sheet praktis untuk guru
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/bank-soal-guide')}
            style={{
              background: 'rgba(255,255,255,0.15)',
              border: '1px solid rgba(255,255,255,0.35)',
              color: '#fff',
              borderRadius: 8,
              padding: '6px 10px',
              fontSize: 10,
              fontWeight: 700,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            Versi Lengkap
          </button>
        </div>
      </header>

      <main style={{ padding: '12px 14px' }}>
        {tab === 'alur' && (
          <>
            <div style={{
              background: C.card,
              border: `1px solid ${C.border}`,
              borderRadius: 14,
              padding: 14,
              marginBottom: 12,
            }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: C.teal, marginBottom: 12 }}>
                Alur 1 Sesi Ujian
              </div>
              {ALUR_STEPS.map((step, i) => (
                <div
                  key={step}
                  style={{
                    display: 'flex',
                    gap: 12,
                    alignItems: 'flex-start',
                    marginBottom: i < ALUR_STEPS.length - 1 ? 12 : 0,
                  }}
                >
                  <div style={{
                    flexShrink: 0,
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    background: `${C.teal}18`,
                    border: `2px solid ${C.teal}`,
                    color: C.teal,
                    fontSize: 13,
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                    {i + 1}
                  </div>
                  <div style={{ fontSize: 14, lineHeight: 1.5, paddingTop: 4 }}>{step}</div>
                </div>
              ))}
            </div>

            <div style={{
              background: `${C.ok}12`,
              border: `1px solid ${C.ok}40`,
              borderRadius: 14,
              padding: 14,
            }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: C.tealD, marginBottom: 10 }}>
                ✓ Checklist Cepat
              </div>
              {CHECKLIST.map((item) => (
                <div key={item} style={{ display: 'flex', gap: 8, marginBottom: 8, fontSize: 13, lineHeight: 1.45 }}>
                  <span style={{ color: C.ok, fontWeight: 700 }}>✓</span>
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === 'ucapan' && (
          <>
            <p style={{ fontSize: 12, color: C.muted, margin: '0 0 12px', lineHeight: 1.5 }}>
              Ketuk kartu untuk memperbesar ucapan. Baca langsung ke santri.
            </p>
            {SCRIPTS.map((s, i) => {
              const open = expandedScript === i;
              return (
                <button
                  key={s.type}
                  type="button"
                  className="hp-script-card"
                  onClick={() => setExpandedScript(open ? null : i)}
                  style={{
                    display: 'block',
                    width: '100%',
                    textAlign: 'left',
                    background: C.card,
                    border: `1px solid ${open ? C.teal : C.border}`,
                    borderRadius: 12,
                    padding: 12,
                    marginBottom: 8,
                    cursor: 'pointer',
                    boxShadow: open ? `0 0 0 2px ${C.teal}22` : 'none',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 800, color: C.teal }}>{s.type}</div>
                      <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>{s.short}</div>
                    </div>
                    <span style={{ fontSize: 12, color: C.muted }}>{open ? '▲' : '▼'}</span>
                  </div>
                  {open && (
                    <div style={{
                      marginTop: 10,
                      padding: '10px 12px',
                      background: C.bg,
                      borderLeft: `3px solid ${C.teal}`,
                      borderRadius: '0 8px 8px 0',
                      fontSize: 15,
                      lineHeight: 1.65,
                      fontStyle: 'italic',
                      color: C.text,
                    }}>
                      «{s.quote}»
                    </div>
                  )}
                </button>
              );
            })}
          </>
        )}

        {tab === 'paket' && (
          <>
            <div style={{
              background: `${C.warn}15`,
              border: `1px solid ${C.warn}50`,
              borderRadius: 10,
              padding: '10px 12px',
              fontSize: 12,
              lineHeight: 1.5,
              marginBottom: 12,
              color: C.text,
            }}>
              <strong>Ingat:</strong> 1 santri = 1 sesi = <strong>1 paket</strong> (bukan wajib 3 paket).
            </div>

            <div style={{ display: 'grid', gap: 8, marginBottom: 14 }}>
              {PAKET_INFO.map((p) => (
                <div
                  key={p.n}
                  style={{
                    background: C.card,
                    border: `1px solid ${C.border}`,
                    borderRadius: 12,
                    padding: '10px 12px',
                    display: 'flex',
                    gap: 12,
                    alignItems: 'center',
                  }}
                >
                  <div style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    background: C.teal,
                    color: '#fff',
                    fontSize: 18,
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}>
                    {p.n}
                  </div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700 }}>{p.desc}</div>
                    <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>{p.use}</div>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ fontSize: 12, fontWeight: 800, color: C.teal, marginBottom: 8 }}>
              Pemetaan Jenis Ujian
            </div>
            {PAKET_RULES.map((r) => (
              <div
                key={r.jenis}
                style={{
                  background: C.card,
                  border: `1px solid ${C.border}`,
                  borderRadius: 10,
                  padding: '10px 12px',
                  marginBottom: 6,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <span style={{ fontSize: 13, fontWeight: 600 }}>{r.jenis}</span>
                <div style={{ textAlign: 'right' }}>
                  <span style={{
                    fontSize: 12,
                    fontWeight: 800,
                    color: r.note === 'Wajib' ? C.teal : C.text,
                    background: `${C.teal}15`,
                    padding: '3px 8px',
                    borderRadius: 6,
                  }}>
                    {r.paket}
                  </span>
                  {r.note && r.note !== 'Wajib' && (
                    <div style={{ fontSize: 10, color: C.muted, marginTop: 2 }}>{r.note}</div>
                  )}
                </div>
              </div>
            ))}

            <div style={{ marginTop: 12, fontSize: 11, color: C.muted, lineHeight: 1.5 }}>
              Soal: 3 wajib (Sambung, Potongan, Sambung) + 2 opsional (Mundur, Identifikasi Halaman).
            </div>
          </>
        )}

        {tab === 'nilai' && (
          <>
            <div style={{ fontSize: 13, fontWeight: 800, color: C.teal, marginBottom: 8 }}>
              1. Nilai Kelancaran Hafalan (Maks 100)
            </div>
            <div style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr 1fr',
              gap: 8,
              marginBottom: 10,
            }}>
              {[
                { label: 'KR', sub: 'Ringan', pts: '-1', color: '#60A5FA', desc: 'Mad/ghunnah kurang sedikit, jeda wajar' },
                { label: 'KS', sub: 'Sedang', pts: '-2', color: '#FBBF24', desc: 'Ragu diulang, salah harakat dikoreksi' },
                { label: 'KB', sub: 'Berat', pts: '-3', color: '#F87171', desc: 'Lupa dibimbing kata/ayat, tertukar ayat' },
              ].map((item) => (
                <div
                  key={item.label}
                  style={{
                    background: C.card,
                    border: `1px solid ${item.color}55`,
                    borderRadius: 12,
                    padding: '10px 6px',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: 18, fontWeight: 800, color: item.color }}>{item.label}</div>
                  <div style={{ fontSize: 10, color: C.muted, marginTop: 1 }}>{item.sub}</div>
                  <div style={{ fontSize: 13, fontWeight: 800, marginTop: 4, color: C.text }}>{item.pts} Poin</div>
                </div>
              ))}
            </div>

            <div style={{
              background: C.card,
              border: `1px solid ${C.border}`,
              borderRadius: 12,
              padding: 12,
              marginBottom: 14,
            }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: C.teal, marginBottom: 4 }}>Rumus Skor Hafalan</div>
              <div style={{
                background: C.bg,
                borderRadius: 6,
                padding: '8px 10px',
                fontSize: 12,
                fontFamily: 'monospace',
                color: C.text,
              }}>
                Skor Soal = Poin Maks − (KR×1) − (KS×2) − (KB×3)
              </div>
              <div style={{ fontSize: 11, color: C.muted, marginTop: 6, lineHeight: 1.5 }}>
                • <strong>MTA (30 Juz)</strong>: KKM Hafalan <strong>≥ 86</strong> (Mutqin)<br/>
                • <strong>SDITA / SMPITA / SMAITA</strong>: KKM Hafalan <strong>≥ 75</strong>
              </div>
            </div>

            <div style={{ fontSize: 13, fontWeight: 800, color: C.teal, marginBottom: 8 }}>
              2. Penilaian Tajwid (5 Klaster — 100 Poin)
            </div>
            <div style={{ display: 'grid', gap: 6, marginBottom: 14 }}>
              {[
                { name: 'Makharijul Huruf', ar: 'مخرج الحروف', max: 25, desc: 'Makhraj 29 huruf hijaiyyah, cegah lahn jali' },
                { name: 'Sifatul Huruf & Qolqolah', ar: 'صفة الحروف', max: 20, desc: 'Hams/jahr, isti\'la, ithbaq, qalqalah sukun' },
                { name: 'Ahkamul Madd wal Qashr', ar: 'أحكام المد', max: 20, desc: 'Kadar 2 harakat (thabi\'i) & mad far\'i (4-6)' },
                { name: 'Ahkamul Huruf & Ghunnah', ar: 'أحكام الغنة', max: 25, desc: 'Nun/Mim mati, ghunnah musyaddadah, idgham' },
                { name: 'Ahkamul Waqaf wal Ibtida\'', ar: 'الوقف والابتداء', max: 10, desc: 'Tanda waqaf, washal, ibtida\', pelihara makna' },
              ].map((c) => (
                <div
                  key={c.name}
                  style={{
                    background: C.card,
                    border: `1px solid ${C.border}`,
                    borderRadius: 10,
                    padding: '10px 12px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div style={{ flex: 1, paddingRight: 8 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: C.text }}>
                      {c.name} <span style={{ color: C.teal, fontSize: 11 }}>({c.ar})</span>
                    </div>
                    <div style={{ fontSize: 10, color: C.muted, marginTop: 2 }}>{c.desc}</div>
                  </div>
                  <div style={{
                    background: `${C.teal}15`,
                    color: C.tealD,
                    padding: '4px 8px',
                    borderRadius: 6,
                    fontSize: 11,
                    fontWeight: 800,
                    whiteSpace: 'nowrap',
                  }}>
                    Maks {c.max}
                  </div>
                </div>
              ))}
            </div>

            <div style={{
              background: C.card,
              border: `1px solid ${C.border}`,
              borderRadius: 12,
              padding: 12,
              marginBottom: 14,
            }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: C.teal, marginBottom: 6 }}>Rasio Predikat Tajwid</div>
              <div style={{ fontSize: 11, color: C.muted, lineHeight: 1.6 }}>
                • <strong>Sangat Baik</strong> (100%): 100 poin<br/>
                • <strong>Baik</strong> (80%): 80 poin<br/>
                • <strong>Cukup</strong> (60%): 60 poin (<strong>KKM Minimal Tajwid</strong>)<br/>
                • <strong>Kurang</strong> (40%): 40 poin
              </div>
              <div style={{ fontSize: 10, color: C.warn, marginTop: 6, fontStyle: 'italic' }}>
                ⚠️ Standar LPTQ: Nilai tajwid minimal 60 agar bebas lahn jali (huruf tertukar).
              </div>
            </div>

            <div style={{
              background: `linear-gradient(135deg, ${C.tealD}, ${C.teal})`,
              borderRadius: 14,
              padding: 14,
              textAlign: 'center',
              color: '#fff',
              marginBottom: 12,
            }}>
              <div style={{ fontSize: 11, opacity: 0.9, marginBottom: 2 }}>Rumus Nilai Akhir Resmi</div>
              <div style={{ fontSize: 15, fontWeight: 800, fontFamily: 'monospace', margin: '4px 0' }}>
                (Nilai Hafalan + Nilai Tajwid) ÷ 2
              </div>
              <div style={{ fontSize: 11, marginTop: 4, opacity: 0.95, lineHeight: 1.5 }}>
                • <strong>MTA (3 Pilar LPTQ)</strong>: Hafalan ≥ 86, Tajwid ≥ 60, Akhir ≥ 75<br/>
                • <strong>Formal (SDITA, SMPITA, SMAITA)</strong>: Murni Nilai Akhir ≥ 75<br/>
                <span style={{ fontSize: 10, opacity: 0.85 }}>MTA wajib penuhi 3 pilar tanpa remedial. Lembaga formal murni KKM Akhir 75.</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/bank-soal')}
              style={{
                width: '100%',
                marginTop: 14,
                padding: '14px',
                background: C.card,
                border: `2px solid ${C.teal}`,
                borderRadius: 12,
                color: C.teal,
                fontSize: 14,
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              → Buka Ujian Tahfidz
            </button>
          </>
        )}
      </main>

      {/* Bottom tab bar */}
      <nav style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 40,
        background: C.card,
        borderTop: `1px solid ${C.border}`,
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        boxShadow: '0 -4px 20px rgba(0,0,0,0.06)',
      }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)' }}>
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                className="hp-tab"
                onClick={() => setTab(t.id)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 2,
                  padding: '10px 4px 12px',
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  color: active ? C.teal : C.muted,
                }}
              >
                <span style={{ fontSize: 18, lineHeight: 1 }}>{t.icon}</span>
                <span style={{ fontSize: 10, fontWeight: active ? 800 : 600 }}>{t.label}</span>
                {active && (
                  <span style={{
                    width: 20,
                    height: 3,
                    borderRadius: 2,
                    background: C.teal,
                    marginTop: 2,
                  }} />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
