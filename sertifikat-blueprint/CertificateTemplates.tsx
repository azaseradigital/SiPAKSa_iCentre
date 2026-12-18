// src/components/CertificateTemplates.tsx
// 4 template sertifikat A4 landscape. Dependensi: react, html2canvas, jspdf (sudah dipakai di modul Kartu Ujian).
// Catatan html2canvas: layout memakai posisi absolut + ukuran tetap (tanpa nested flexbox),
// dekorasi memakai SVG tanpa teks, semua teks berupa HTML biasa.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

export const CERT_W = 1123; // A4 landscape @96dpi
export const CERT_H = 794;

export type CertVariant = 'zamrud' | 'klasik' | 'midnight' | 'modern';

export interface CertificateData {
  nomor: string;
  nama: string;
  peran: string; // contoh: PESERTA, PEMATERI, PANITIA
  jenisKegiatan: string; // contoh: Pelatihan
  namaKegiatan?: string; // opsional, tampil di bawah jenis kegiatan
  penyelenggara: string;
  tanggal: string; // "12 Desember 2026"
  tempat: string;
  kotaTerbit: string;
  tanggalTerbit: string;
  jabatanPenandatangan: string;
  namaPenandatangan: string;
  kalimatPenutup: string;
  logoUrl?: string; // pakai data URL / same-origin agar lolos html2canvas
  ttdUrl?: string;
}

export const DEFAULT_DATA: CertificateData = {
  nomor: '001/SRT/IC-AT/XII/2026',
  nama: 'NAMA PESERTA',
  peran: 'PESERTA',
  jenisKegiatan: 'Pelatihan',
  penyelenggara: 'Ponpes Islamic Centre At-Tauhid Bangka Belitung',
  tanggal: '____________',
  tempat: '____________',
  kotaTerbit: 'Bangka Belitung',
  tanggalTerbit: '____________',
  jabatanPenandatangan: 'Pimpinan Ponpes Islamic Centre At-Tauhid',
  namaPenandatangan: '',
  kalimatPenutup:
    'Semoga ilmu dan keterampilan yang diperoleh dapat memberikan manfaat serta menjadi bekal dalam meningkatkan kompetensi dan profesionalitas dalam menjalankan tugas dan tanggung jawab.',
};

interface Theme {
  label: string;
  bg: string;
  ink: string;
  head: string; // warna judul & nama
  gold: string;
  muted: string;
  plateBg: string;
  ribbonBg: string;
  ribbonInk: string;
  offsetX: number; // geser konten agar tidak menimpa pita samping
}

export const THEMES: Record<CertVariant, Theme> = {
  zamrud: { label: 'Zamrud Emas', bg: '#FBFAF4', ink: '#2b2b2b', head: '#0F4D2E', gold: '#C9A24B', muted: '#4a4a4a', plateBg: '#F3E9C8', ribbonBg: '#0F4D2E', ribbonInk: '#F3E3A6', offsetX: 0 },
  klasik: { label: 'Klasik Bingkai', bg: '#FFFDF5', ink: '#2b2b2b', head: '#7A1F2B', gold: '#B8913A', muted: '#555', plateBg: '#FBF3DC', ribbonBg: '#7A1F2B', ribbonInk: '#FBEFC8', offsetX: 0 },
  midnight: { label: 'Sacred Midnight', bg: '#0A1628', ink: '#E8E4D4', head: '#D4AF37', gold: '#D4AF37', muted: '#B9B7AA', plateBg: '#122540', ribbonBg: '#1B7A5C', ribbonInk: '#FFFFFF', offsetX: 0 },
  modern: { label: 'Modern Minimal', bg: '#FFFFFF', ink: '#1f2933', head: '#12513A', gold: '#C9A24B', muted: '#52606d', plateBg: '#F1F5F2', ribbonBg: '#12513A', ribbonInk: '#FFFFFF', offsetX: 0 },
};

export const CERT_FONT_URL =
  'https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Cormorant+Garamond:ital,wght@0,500;0,700;1,500&family=Lora:ital,wght@0,400;0,600;1,400&display=swap';

function useCertFonts() {
  useEffect(() => {
    if (document.getElementById('cert-fonts')) return;
    const l = document.createElement('link');
    l.id = 'cert-fonts';
    l.rel = 'stylesheet';
    l.href = CERT_FONT_URL;
    document.head.appendChild(l);
  }, []);
}

/* ---------- Dekorasi SVG (tanpa teks) ---------- */
const Star: React.FC<{ id: string; color: string; opacity: number }> = ({ id, color, opacity }) => (
  <pattern id={id} width="64" height="64" patternUnits="userSpaceOnUse">
    <g fill="none" stroke={color} strokeOpacity={opacity} strokeWidth="1">
      <rect x="20" y="20" width="24" height="24" />
      <rect x="20" y="20" width="24" height="24" transform="rotate(45 32 32)" />
    </g>
  </pattern>
);

const Corner: React.FC<{ color: string; t: string }> = ({ color, t }) => (
  <g transform={t} fill="none" stroke={color} strokeWidth="3">
    <path d="M0 90 V14 Q0 0 14 0 H90" />
    <path d="M14 70 V28 Q14 14 28 14 H70" strokeWidth="1.2" />
    <rect x="30" y="30" width="12" height="12" fill={color} stroke="none" transform="rotate(45 36 36)" />
  </g>
);

const Decor: React.FC<{ v: CertVariant; th: Theme }> = ({ v, th }) => {
  const W = CERT_W, H = CERT_H;
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
      <defs>
        <linearGradient id={`g-${v}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0A3A22" />
          <stop offset="1" stopColor="#1C7A4A" />
        </linearGradient>
        <linearGradient id={`m-${v}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0E1F3A" />
          <stop offset="1" stopColor="#0A1628" />
        </linearGradient>
        <Star id={`s-${v}`} color={th.gold} opacity={v === 'midnight' ? 0.12 : 0.1} />
      </defs>
      <rect width={W} height={H} fill={th.bg} />
      {v === 'midnight' && <rect width={W} height={H} fill={`url(#m-${v})`} />}

      {v === 'zamrud' && (
        <>
          <rect x="30" y="30" width={W - 60} height={H - 60} fill="none" stroke={th.gold} strokeOpacity="0.5" strokeWidth="1.5" />
          <g fill={`url(#g-${v})`}>
            <path d={`M0 0 H340 C250 40 120 80 0 200 Z`} />
            <path d={`M${W} 0 H790 C880 36 1010 70 ${W} 180 Z`} />
            <path d={`M0 ${H} V630 C150 700 330 780 540 ${H} Z`} />
            <path d={`M${W} ${H} V640 C960 715 800 780 690 ${H} Z`} />
          </g>
          <g fill="none" stroke={th.gold} strokeWidth="4">
            <path d="M0 214 C125 92 255 52 362 0" />
            <path d={`M${W} 196 C1010 84 890 46 770 0`} />
            <path d={`M0 614 C150 684 340 764 560 ${H}`} />
            <path d={`M${W} 624 C960 700 790 766 670 ${H}`} />
          </g>
        </>
      )}

      {v === 'klasik' && (
        <>
          <rect width={W} height={H} fill={`url(#s-${v})`} />
          <rect x="22" y="22" width={W - 44} height={H - 44} fill="none" stroke={th.gold} strokeWidth="4" />
          <rect x="36" y="36" width={W - 72} height={H - 72} fill="none" stroke={th.head} strokeWidth="1.5" />
          <Corner color={th.gold} t="translate(46 46)" />
          <Corner color={th.gold} t={`translate(${W - 46} 46) scale(-1 1)`} />
          <Corner color={th.gold} t={`translate(46 ${H - 46}) scale(1 -1)`} />
          <Corner color={th.gold} t={`translate(${W - 46} ${H - 46}) scale(-1 -1)`} />
        </>
      )}

      {v === 'midnight' && (
        <>
          <rect width={W} height={H} fill={`url(#s-${v})`} />
          <rect x="24" y="24" width={W - 48} height={H - 48} fill="none" stroke={th.gold} strokeWidth="2.5" />
          <rect x="34" y="34" width={W - 68} height={H - 68} fill="none" stroke="#1B7A5C" strokeWidth="1.5" />
          <Corner color={th.gold} t="translate(44 44)" />
          <Corner color={th.gold} t={`translate(${W - 44} 44) scale(-1 1)`} />
          <Corner color={th.gold} t={`translate(44 ${H - 44}) scale(1 -1)`} />
          <Corner color={th.gold} t={`translate(${W - 44} ${H - 44}) scale(-1 -1)`} />
        </>
      )}

      {v === 'modern' && (
        <>
          <rect width="56" height={H} fill={th.head} />
          <rect x="66" width="3" height={H} fill={th.gold} />
          <rect x={W - 56} width="56" height={H} fill={th.head} />
          <rect x={W - 69} width="3" height={H} fill={th.gold} />
          <rect x="56" y={H - 10} width={W - 112} height="10" fill={th.gold} />
          <polygon points={`${W - 56},0 ${W - 56},170 ${W - 260},0`} fill={th.plateBg} />
          <polygon points="56,0 56,120 190,0" fill={th.plateBg} />
        </>
      )}
    </svg>
  );
};

/* ---------- Sertifikat (ukuran tetap 1123x794) ---------- */
const abs = (top: number, extra: React.CSSProperties = {}): React.CSSProperties => ({
  position: 'absolute', left: 0, width: CERT_W, top, textAlign: 'center', ...extra,
});

export const Certificate = React.forwardRef<HTMLDivElement, { variant: CertVariant; data: CertificateData }>(
  ({ variant, data }, ref) => {
    const th = THEMES[variant];
    const nameSize = data.nama.length <= 22 ? 38 : data.nama.length <= 32 ? 32 : 26;
    const serif = "'Cormorant Garamond', Georgia, serif";
    const body = "'Lora', Georgia, serif";
    const cap = "'Cinzel', Georgia, serif";
    const plate: React.CSSProperties = { border: `2px solid ${th.gold}`, background: th.plateBg, padding: 4 };
    return (
      <div ref={ref} style={{ position: 'relative', width: CERT_W, height: CERT_H, overflow: 'hidden', background: th.bg, color: th.ink, fontFamily: body }}>
        <Decor v={variant} th={th} />

        {data.logoUrl ? (
          <div style={abs(44)}><img src={data.logoUrl} alt="" style={{ height: 92 }} /></div>
        ) : (
          <div style={abs(52, { fontFamily: cap, color: th.head, fontWeight: 700, fontSize: 22, letterSpacing: 2 })}>
            PONPES ISLAMIC CENTRE AT-TAUHID
            <div style={{ fontSize: 13, color: th.gold, letterSpacing: 6, marginTop: 4 }}>BANGKA BELITUNG</div>
          </div>
        )}

        <div style={abs(144, { fontFamily: cap, fontWeight: 700, fontSize: 66, letterSpacing: 8, color: th.head })}>SERTIFIKAT</div>
        <div style={abs(222, { fontSize: 13, color: th.muted })}>Nomor: {data.nomor || '...............................'}</div>
        <div style={abs(256, { fontFamily: serif, fontSize: 20, fontStyle: 'italic', color: th.muted })}>Diberikan kepada:</div>

        <div style={{ position: 'absolute', left: (CERT_W - 600) / 2, top: 286, width: 600 }}>
          <div style={plate}>
            <div style={{ border: `1px solid ${th.gold}`, height: 58, lineHeight: '58px', textAlign: 'center', fontFamily: serif, fontWeight: 700, fontSize: nameSize, letterSpacing: 2, color: th.head, whiteSpace: 'nowrap' }}>
              {data.nama.toUpperCase()}
            </div>
          </div>
        </div>

        <div style={abs(372, { fontFamily: serif, fontSize: 19, fontStyle: 'italic', color: th.muted })}>Sebagai</div>
        <div style={{ position: 'absolute', left: (CERT_W - 300) / 2, top: 400, width: 300, height: 42, lineHeight: '42px', textAlign: 'center', background: th.ribbonBg, color: th.ribbonInk, border: `2px solid ${th.gold}`, fontFamily: cap, fontWeight: 700, fontSize: 22, letterSpacing: 6 }}>
          {data.peran.toUpperCase()}
        </div>

        <div style={abs(468, { fontSize: 15.5, lineHeight: '26px', padding: '0 190px', boxSizing: 'border-box' })}>
          Dalam kegiatan {data.jenisKegiatan}{data.namaKegiatan ? ` “${data.namaKegiatan}”` : ''} yang diselenggarakan oleh {data.penyelenggara} pada tanggal {data.tanggal}, bertempat di {data.tempat}.
        </div>
        <div style={abs(548, { fontFamily: serif, fontStyle: 'italic', fontSize: 17, lineHeight: '24px', color: th.muted, padding: '0 230px', boxSizing: 'border-box' })}>
          {data.kalimatPenutup}
        </div>

        <div style={{ position: 'absolute', left: 700, top: 628, width: 320, textAlign: 'center', fontSize: 13.5, lineHeight: '20px' }}>
          <div>{data.kotaTerbit}, {data.tanggalTerbit}</div>
          <div style={{ fontWeight: 600, color: th.head }}>{data.jabatanPenandatangan}</div>
          <div style={{ height: 62 }}>{data.ttdUrl && <img src={data.ttdUrl} alt="" style={{ height: 58 }} />}</div>
          <div style={{ borderTop: `1px solid ${th.ink}`, width: 240, margin: '0 auto', paddingTop: 4, fontWeight: 600 }}>
            {data.namaPenandatangan || '\u00A0'}
          </div>
        </div>
      </div>
    );
  }
);
Certificate.displayName = 'Certificate';

/* ---------- Pratinjau berskala ---------- */
const Scaled: React.FC<{ scale: number; children: React.ReactNode }> = ({ scale, children }) => (
  <div style={{ width: CERT_W * scale, height: CERT_H * scale, overflow: 'hidden' }}>
    <div style={{ width: CERT_W, height: CERT_H, transform: `scale(${scale})`, transformOrigin: 'top left' }}>{children}</div>
  </div>
);

/* ---------- Ekspor ---------- */
async function capture(node: HTMLElement) {
  await document.fonts.ready;
  const html2canvas = (await import('html2canvas')).default;
  return html2canvas(node, { scale: 3, useCORS: true, backgroundColor: null, width: CERT_W, height: CERT_H, windowWidth: CERT_W, windowHeight: CERT_H });
}
const safe = (s: string) => s.replace(/[^\w\-]+/g, '_');

export async function downloadPng(node: HTMLElement, nama: string) {
  const c = await capture(node);
  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = `Sertifikat_${safe(nama)}.png`;
  a.click();
}
export async function downloadPdf(node: HTMLElement, nama: string) {
  const c = await capture(node);
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  pdf.addImage(c.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 297, 210);
  pdf.save(`Sertifikat_${safe(nama)}.pdf`);
}

/* ---------- Pemilih template ---------- */
export const CertificateTemplatePicker: React.FC<{ data?: Partial<CertificateData>; initial?: CertVariant }> = ({ data, initial = 'zamrud' }) => {
  useCertFonts();
  const [variant, setVariant] = useState<CertVariant>(initial);
  const [busy, setBusy] = useState(false);
  const full: CertificateData = { ...DEFAULT_DATA, ...data };
  const exportRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.6);

  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(Math.min(1, el.clientWidth / CERT_W)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const run = async (fn: typeof downloadPng) => {
    if (!exportRef.current) return;
    setBusy(true);
    try { await fn(exportRef.current, full.nama); } finally { setBusy(false); }
  };

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 12, marginBottom: 16 }}>
        {(Object.keys(THEMES) as CertVariant[]).map((v) => (
          <button key={v} type="button" onClick={() => setVariant(v)} aria-pressed={variant === v}
            style={{ padding: 6, cursor: 'pointer', borderRadius: 8, background: '#fff', border: variant === v ? '2px solid #1B7A5C' : '2px solid #d9d9d9' }}>
            <Scaled scale={0.16}><Certificate variant={v} data={full} /></Scaled>
            <div style={{ fontSize: 13, marginTop: 6 }}>{THEMES[v].label}</div>
          </button>
        ))}
      </div>

      <div ref={boxRef} style={{ width: '100%', border: '1px solid #ddd' }}>
        <Scaled scale={scale}><Certificate variant={variant} data={full} /></Scaled>
      </div>

      <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
        <button type="button" disabled={busy} onClick={() => run(downloadPng)}>Unduh PNG</button>
        <button type="button" disabled={busy} onClick={() => run(downloadPdf)}>Unduh PDF</button>
      </div>

      {/* salinan ukuran penuh, di luar layar, khusus untuk ekspor */}
      <div style={{ position: 'fixed', left: -10000, top: 0, pointerEvents: 'none' }} aria-hidden>
        <Certificate ref={exportRef} variant={variant} data={full} />
      </div>
    </div>
  );
};

export default CertificateTemplatePicker;

/* Pemakaian:
<CertificateTemplatePicker data={{ nama: 'Ahmad Fulan', nomor: '012/SRT/IC-AT/XII/2026', tanggal: '12 Desember 2026', tempat: 'Aula At-Tauhid', logoUrl: '/logo-attauhid.png' }} />
*/
