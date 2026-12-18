/**
 * Helper murni siaran kegiatan (halaman proyektor publik + panel panitia).
 * Tanpa dependensi React/DOM supaya bisa diuji lewat check script.
 */

import type { SiaranPublikInfo, SiaranTampilan } from '../types/kegiatanPanitia';
import { waktuKeMenit } from './kegiatanPanitia.ts';

export const TAMPILAN_SIARAN_LABEL: Record<SiaranTampilan, string> = {
  idle: 'Menunggu',
  materi: 'Materi',
  pengumuman: 'Pengumuman',
  video: 'Video',
};

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

/** Ambil ID video dari tautan YouTube (watch, youtu.be, shorts, embed, live). */
export const idYouTube = (url: string): string | null => {
  const teks = (url || '').trim();
  if (!teks) return null;
  let parsed: URL;
  try {
    parsed = new URL(teks);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase().replace(/^www\.|^m\./, '');
  let id = '';
  if (host === 'youtu.be') {
    id = parsed.pathname.split('/').filter(Boolean)[0] || '';
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (parsed.pathname === '/watch') {
      id = parsed.searchParams.get('v') || '';
    } else {
      const bagian = parsed.pathname.split('/').filter(Boolean);
      if (['shorts', 'embed', 'live', 'v'].includes(bagian[0] || '')) id = bagian[1] || '';
    }
  }
  return YOUTUBE_ID.test(id) ? id : null;
};

export type VideoSiaran =
  | { jenis: 'youtube'; embedUrl: string }
  | { jenis: 'berkas'; src: string };

/** Tentukan cara memutar tautan video di proyektor; null bila tidak sah. */
export const parseVideoSiaran = (url: string): VideoSiaran | null => {
  const teks = (url || '').trim();
  if (!/^https?:\/\//i.test(teks)) return null;
  const yt = idYouTube(teks);
  if (yt) {
    return {
      jenis: 'youtube',
      embedUrl: `https://www.youtube-nocookie.com/embed/${yt}?rel=0&modestbranding=1&playsinline=1&autoplay=1`,
    };
  }
  if (/\.(mp4|webm|ogg|ogv|m3u8)(\?.*)?$/i.test(teks)) {
    return { jenis: 'berkas', src: teks };
  }
  return null;
};

export const halamanValid = (halaman: number, jumlahSlide: number): number => {
  if (!Number.isFinite(jumlahSlide) || jumlahSlide <= 0) return 0;
  const h = Number.isFinite(halaman) ? Math.trunc(halaman) : 0;
  return Math.min(Math.max(0, h), jumlahSlide - 1);
};

export interface WaktuRundown {
  tanggal?: string;
  waktu_mulai?: string;
  waktu_selesai?: string;
  agenda?: string;
}

/**
 * Agenda yang sedang berlangsung sekarang (jam WIB). Agenda tanpa jam
 * numerik ("Pagi", "Siang") tidak dianggap sesi berjalan.
 */
export const sesiBerjalanRundown = <T extends WaktuRundown>(
  rows: T[],
  now: Date = new Date(),
): T | null => {
  const wib = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const tanggal = wib.toISOString().slice(0, 10);
  const menit = wib.getUTCHours() * 60 + wib.getUTCMinutes();
  for (const row of rows) {
    if (row.tanggal && row.tanggal !== tanggal) continue;
    const mulai = waktuKeMenit(row.waktu_mulai);
    const selesai = waktuKeMenit(row.waktu_selesai);
    if (mulai !== null && selesai !== null && menit >= mulai && menit < selesai) {
      return row;
    }
  }
  return null;
};

export type TampilanProyektor =
  | { jenis: 'idle' }
  | { jenis: 'materi'; judul: string; slides: string[]; halaman: number }
  | { jenis: 'pengumuman'; teks: string }
  | { jenis: 'video'; video: VideoSiaran };

/**
 * Tampilan yang benar-benar dirender proyektor dari state siaran publik.
 * Siaran nonaktif atau data tidak lengkap jatuh ke idle (layar menunggu),
 * bukan layar kosong/rusak.
 */
export const tampilanProyektor = (siaran: SiaranPublikInfo['siaran']): TampilanProyektor => {
  if (!siaran.aktif) return { jenis: 'idle' };
  if (siaran.tampilan === 'materi') {
    const slides = siaran.materi?.slides ?? [];
    if (!siaran.materi || slides.length === 0) return { jenis: 'idle' };
    return {
      jenis: 'materi',
      judul: siaran.materi.judul,
      slides,
      halaman: halamanValid(siaran.halaman, slides.length),
    };
  }
  if (siaran.tampilan === 'pengumuman') {
    const teks = (siaran.pengumuman || '').trim();
    return teks ? { jenis: 'pengumuman', teks } : { jenis: 'idle' };
  }
  if (siaran.tampilan === 'video') {
    const video = parseVideoSiaran(siaran.video_url);
    return video ? { jenis: 'video', video } : { jenis: 'idle' };
  }
  return { jenis: 'idle' };
};

/** Ukuran huruf pengumuman menyesuaikan panjang teks agar tetap terbaca dari belakang. */
export const kelasHurufPengumuman = (teks: string): string => {
  const panjang = teks.trim().length;
  if (panjang <= 40) return 'text-5xl md:text-7xl';
  if (panjang <= 120) return 'text-4xl md:text-6xl';
  if (panjang <= 280) return 'text-3xl md:text-5xl';
  return 'text-2xl md:text-4xl';
};

export const urlSiaranPublik = (eventId: string, origin: string): string =>
  `${origin.replace(/\/+$/, '')}/siaran/${encodeURIComponent(eventId)}`;
