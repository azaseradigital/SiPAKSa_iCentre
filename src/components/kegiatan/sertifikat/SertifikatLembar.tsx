/**
 * Pratinjau lembar sertifikat dari template layer (mm).
 * Semua posisi memakai satuan mm yang sama dengan PDF, sehingga thumbnail
 * galeri, pratinjau dialog, dan hasil cetak berasal dari data yang sama.
 */
import { useEffect, useId } from 'react';
import { cn } from '@/lib/utils';
import {
  BIDANG_LEBAR_MM,
  BIDANG_TINGGI_MM,
  hitungMotif,
  idSegelSertifikat,
  isiToken,
  kolomTandaTangan,
  kotakStempelSertifikat,
  kotakTandaTanganSertifikat,
  labelTempatTanggal,
  normalisasiGambarTtd,
  pusatTanggalTandaTangan,
  tataLetakTandaTangan,
  ukuranLapisanTeks,
  ukuranTeksTandaTangan,
  type GambarTtdSertifikat,
  type GerakJalur,
  type LapisanSertifikat,
  type PengaturanTempatTanggal,
  type SertifikatData,
  type SertifikatFont,
  type SertifikatTemplate,
  type ZonaTandaTangan,
} from '@/utils/sertifikatTemplate';

export const PX_PER_MM = 96 / 25.4;

const FONT_CSS: Record<SertifikatFont, string> = {
  sans: 'Helvetica, Arial, sans-serif',
  serif: '"Times New Roman", Times, serif',
  script: 'Georgia, "Times New Roman", Times, serif',
  display: '"Cinzel", Georgia, serif',
  garamond: '"Cormorant Garamond", Georgia, serif',
  lora: '"Lora", Georgia, serif',
};

const URL_FONT_SERTIFIKAT = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Cormorant+Garamond:ital,wght@0,500;0,700;1,500&family=Lora:ital,wght@0,400;0,600;1,400&display=swap';

function pastikanFontSertifikat() {
  if (typeof document === 'undefined' || document.getElementById('sertifikat-fonts')) return;
  const tautan = document.createElement('link');
  tautan.id = 'sertifikat-fonts';
  tautan.rel = 'stylesheet';
  tautan.href = URL_FONT_SERTIFIKAT;
  document.head.appendChild(tautan);
}

const ALIGN_CSS = { kiri: 'left', tengah: 'center', kanan: 'right' } as const;
const JUSTIFY_CSS = { kiri: 'flex-start', tengah: 'center', kanan: 'flex-end' } as const;

const mm = (nilai: number) => `${nilai}mm`;

const jalurKePath = (gerak: GerakJalur[]): string => gerak.map(gerakItem => {
  const [a, b, c, d, e, f] = gerakItem.koord;
  if (gerakItem.op === 'm') return `M${a} ${b}`;
  if (gerakItem.op === 'l') return `L${a} ${b}`;
  if (gerakItem.op === 'c') return `C${a} ${b} ${c} ${d} ${e} ${f}`;
  if (gerakItem.op === 'q') return `Q${a} ${b} ${c} ${d}`;
  return 'Z';
}).join(' ');

interface Props {
  template: SertifikatTemplate;
  data: SertifikatData;
  tempatTanggal?: PengaturanTempatTanggal;
  gambarTtd?: GambarTtdSertifikat;
  skala?: number;
  kelas?: string;
}

function Lapisan({ lapisan, data }: { lapisan: LapisanSertifikat; data: SertifikatData }) {
  const idGradasi = `gradasi-${useId().replace(/:/g, '')}`;

  if (lapisan.tipe === 'kotak') {
    return (
      <div
        className="absolute"
        style={{
          left: mm(lapisan.x),
          top: mm(lapisan.y),
          width: mm(lapisan.w),
          height: mm(lapisan.h),
          background: lapisan.isi,
          border: lapisan.garis ? `${lapisan.tebal ?? 0.4}mm solid ${lapisan.garis}` : undefined,
          borderRadius: lapisan.radius ? mm(lapisan.radius) : undefined,
          opacity: lapisan.opacity,
          boxSizing: 'border-box',
          printColorAdjust: 'exact',
          WebkitPrintColorAdjust: 'exact',
        }}
      />
    );
  }

  if (lapisan.tipe === 'gambar') {
    return (
      <img
        src="/logo-ict.png"
        alt=""
        draggable={false}
        className="absolute select-none object-contain"
        style={{
          left: mm(lapisan.x),
          top: mm(lapisan.y),
          width: mm(lapisan.w),
          height: mm(lapisan.h),
          opacity: lapisan.opacity,
        }}
      />
    );
  }

  if (lapisan.tipe === 'garis') {
    return (
      <svg
        className="pointer-events-none absolute inset-0"
        width="100%"
        height="100%"
        viewBox={`0 0 ${BIDANG_LEBAR_MM} ${BIDANG_TINGGI_MM}`}
        preserveAspectRatio="none"
        style={{ opacity: lapisan.opacity }}
      >
        <line
          x1={lapisan.x1}
          y1={lapisan.y1}
          x2={lapisan.x2}
          y2={lapisan.y2}
          stroke={lapisan.warna}
          strokeWidth={lapisan.tebal ?? 0.4}
          strokeLinecap="round"
          strokeDasharray={lapisan.putus ? '1.6 1.2' : undefined}
        />
      </svg>
    );
  }

  if (lapisan.tipe === 'jalur') {
    return (
      <svg
        className="pointer-events-none absolute inset-0"
        width="100%"
        height="100%"
        viewBox={`0 0 ${BIDANG_LEBAR_MM} ${BIDANG_TINGGI_MM}`}
        preserveAspectRatio="none"
        style={{ opacity: lapisan.opacity }}
      >
        {lapisan.gradasi && (
          <defs>
            <linearGradient id={idGradasi} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={lapisan.gradasi.dari} />
              <stop offset="1" stopColor={lapisan.gradasi.ke} />
            </linearGradient>
          </defs>
        )}
        <path
          d={jalurKePath(lapisan.gerak)}
          fill={lapisan.gradasi ? `url(#${idGradasi})` : lapisan.isi ?? 'none'}
          stroke={lapisan.garis ?? 'none'}
          strokeWidth={lapisan.tebal ?? 0.4}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (lapisan.tipe === 'poligon') {
    return (
      <svg
        className="pointer-events-none absolute inset-0"
        width="100%"
        height="100%"
        viewBox={`0 0 ${BIDANG_LEBAR_MM} ${BIDANG_TINGGI_MM}`}
        preserveAspectRatio="none"
        style={{ opacity: lapisan.opacity }}
      >
        <polygon
          points={lapisan.titik.map(titik => `${titik.x},${titik.y}`).join(' ')}
          fill={lapisan.isi ?? 'none'}
          stroke={lapisan.garis ?? 'none'}
          strokeWidth={lapisan.tebal ?? 0.4}
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (lapisan.tipe === 'motif') {
    const geometri = hitungMotif(lapisan.motif, lapisan.w, lapisan.h);
    const kelompok = new Map<number, string[]>();
    for (const segmen of geometri.segmen) {
      const tebal = segmen.tebal ?? lapisan.tebal ?? 0.35;
      const daftar = kelompok.get(tebal) ?? [];
      daftar.push(`M${segmen.x1} ${segmen.y1}L${segmen.x2} ${segmen.y2}`);
      kelompok.set(tebal, daftar);
    }
    return (
      <svg
        className="pointer-events-none absolute inset-0"
        width="100%"
        height="100%"
        viewBox={`0 0 ${BIDANG_LEBAR_MM} ${BIDANG_TINGGI_MM}`}
        preserveAspectRatio="none"
        style={{ opacity: lapisan.opacity }}
      >
        <g transform={`translate(${lapisan.x} ${lapisan.y})`} fill="none" stroke={lapisan.warna}>
          {[...kelompok].map(([tebal, path]) => (
            <path key={tebal} d={path.join('')} strokeWidth={tebal} />
          ))}
          {geometri.lingkaran.map((lingkaran, i) => (
            <circle key={i} cx={lingkaran.cx} cy={lingkaran.cy} r={lingkaran.r} />
          ))}
          {geometri.poligon?.map((poligon, i) => (
            <polygon
              key={i}
              points={poligon.titik.map(([x, y]) => `${x},${y}`).join(' ')}
              fill={lapisan.warna}
              stroke="none"
            />
          ))}
        </g>
      </svg>
    );
  }

  const isi = isiToken(lapisan.isi, data);
  const ukuran = ukuranLapisanTeks(lapisan, data);
  const satuBaris = lapisan.id === 'nama';
  return (
    <div
      className="absolute overflow-hidden"
      style={{
        left: mm(lapisan.x),
        top: mm(lapisan.y),
        width: mm(lapisan.w),
        height: mm(lapisan.h),
        color: lapisan.warna,
        fontFamily: FONT_CSS[lapisan.font],
        fontSize: `${ukuran}pt`,
        fontWeight: lapisan.tebal ? 700 : 400,
        fontStyle: lapisan.miring ? 'italic' : 'normal',
        textAlign: ALIGN_CSS[lapisan.rata ?? 'kiri'],
        letterSpacing: lapisan.spasi ? mm(lapisan.spasi) : undefined,
        lineHeight: lapisan.baris ?? 1.22,
        whiteSpace: satuBaris ? 'nowrap' : 'pre-wrap',
        overflowWrap: satuBaris ? 'normal' : 'break-word',
        textTransform: lapisan.hurufBesar ? 'uppercase' : undefined,
        display: lapisan.tengahVertikal ? 'flex' : undefined,
        alignItems: lapisan.tengahVertikal ? 'center' : undefined,
        justifyContent: lapisan.tengahVertikal
          ? JUSTIFY_CSS[lapisan.rata ?? 'kiri']
          : undefined,
        opacity: lapisan.opacity,
        printColorAdjust: 'exact',
        WebkitPrintColorAdjust: 'exact',
      }}
    >
      {isi}
    </div>
  );
}

function BlokTandaTangan({
  zona,
  data,
  tempatTanggal,
  gambarTtd,
}: {
  zona: ZonaTandaTangan;
  data: SertifikatData;
  tempatTanggal?: PengaturanTempatTanggal;
  gambarTtd: GambarTtdSertifikat;
}) {
  const kolom = kolomTandaTangan(zona, data.penandaTangan.length);
  const pusatTanggal = pusatTanggalTandaTangan(zona, kolom);
  const tanggal = labelTempatTanggal(data, tempatTanggal);
  const tata = tataLetakTandaTangan(zona);
  const ukuran = ukuranTeksTandaTangan(zona);
  const font = FONT_CSS[zona.font ?? 'sans'];
  const warnaTeks = zona.warnaTeks ?? '#475569';
  const kotakStempel = gambarTtd.stempel
    ? kotakStempelSertifikat(zona, kolom)
    : null;
  return (
    <>
      <div
        className="absolute text-center"
        style={{
          left: mm(pusatTanggal - 40),
          top: mm(zona.y + tata.tanggal),
          width: mm(80),
          color: warnaTeks,
          fontFamily: font,
          fontSize: `${ukuran.tanggal}pt`,
        }}
      >
        {tanggal}
      </div>
      {kolom.map((k, i) => {
        const penanda = data.penandaTangan[i] ?? data.penandaTangan[0];
        const berkasTtd = gambarTtd.tandaTangan[i] ?? null;
        const kotakTtd = berkasTtd ? kotakTandaTanganSertifikat(zona, k) : null;
        return (
          <div key={i}>
            <div
              className="absolute text-center"
              style={{
                left: mm(k.x),
                top: mm(zona.y + tata.jabatan),
                width: mm(k.w),
                color: zona.warnaJabatan ?? warnaTeks,
                fontFamily: font,
                fontSize: `${ukuran.jabatan}pt`,
              }}
            >
              {penanda.jabatan}
            </div>
            {kotakTtd && berkasTtd && (
              <img
                src={berkasTtd}
                alt=""
                draggable={false}
                className="pointer-events-none absolute select-none object-contain"
                style={{
                  left: mm(kotakTtd.x),
                  top: mm(kotakTtd.y),
                  width: mm(kotakTtd.w),
                  height: mm(kotakTtd.h),
                }}
              />
            )}
            <div
              className="absolute"
              style={{
                left: mm(k.cx - (k.w * 0.75) / 2),
                top: mm(zona.y + tata.garis),
                width: mm(k.w * 0.75),
                height: '0.3mm',
                background: zona.warnaGaris ?? '#94a3b8',
              }}
            />
            <div
              className="absolute text-center"
              style={{
                left: mm(k.x),
                top: mm(zona.y + tata.nama),
                width: mm(k.w),
                color: zona.warnaNama ?? '#0f172a',
                fontFamily: font,
                fontSize: `${ukuran.nama}pt`,
                fontWeight: 700,
                lineHeight: 1.2,
                whiteSpace: 'pre-wrap',
                overflowWrap: 'break-word',
              }}
            >
              {penanda.nama}
            </div>
          </div>
        );
      })}
      {kotakStempel && gambarTtd.stempel && (
        <img
          src={gambarTtd.stempel}
          alt=""
          draggable={false}
          className="pointer-events-none absolute select-none object-contain"
          style={{
            left: mm(kotakStempel.x),
            top: mm(kotakStempel.y),
            width: mm(kotakStempel.w),
            height: mm(kotakStempel.h),
          }}
        />
      )}
    </>
  );
}

export function SertifikatLembar({ template, data, tempatTanggal, gambarTtd, skala = 1, kelas }: Props) {
  useEffect(() => {
    pastikanFontSertifikat();
  }, []);

  const gambar = normalisasiGambarTtd(gambarTtd);
  const lembar = (
    <div
      className={cn('sertifikat-sheet relative overflow-hidden', kelas)}
      style={{
        width: mm(BIDANG_LEBAR_MM),
        height: mm(BIDANG_TINGGI_MM),
        backgroundColor: template.latar,
        backgroundImage: template.latarGradasi
          ? `linear-gradient(to bottom, ${template.latarGradasi.dari}, ${template.latarGradasi.ke})`
          : undefined,
        printColorAdjust: 'exact',
        WebkitPrintColorAdjust: 'exact',
      }}
    >
      {template.lapisan
        .filter(lapisan => !(gambar.stempel && idSegelSertifikat(lapisan.id)))
        .map(lapisan => (
          <Lapisan key={lapisan.id} lapisan={lapisan} data={data} />
        ))}
      <BlokTandaTangan
        zona={template.tandaTangan}
        data={data}
        tempatTanggal={tempatTanggal}
        gambarTtd={gambar}
      />
    </div>
  );

  if (skala === 1) return lembar;

  return (
    <div
      className="relative shrink-0 overflow-hidden"
      style={{
        width: `${BIDANG_LEBAR_MM * PX_PER_MM * skala}px`,
        height: `${BIDANG_TINGGI_MM * PX_PER_MM * skala}px`,
      }}
    >
      <div style={{ transform: `scale(${skala})`, transformOrigin: 'top left' }}>{lembar}</div>
    </div>
  );
}
