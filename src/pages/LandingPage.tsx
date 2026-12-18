import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock3, CloudSun, ExternalLink, GraduationCap, Heart, Landmark, LockKeyhole, MapPin, MessageCircle, MoonStar, Pause, Play, Radio, ShieldCheck, Sparkles, Sun, Sunrise, UsersRound, Zap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useLembaga, LembagaType } from '@/contexts/LembagaContext';
import { slideConfig, SlideItem } from '@/config/menuConfig';
import { PrayerTimes, useDashboardData } from '@/hooks/useDashboardData';
import { AdminDataService } from '@/services/adminDataService';
import styles from './LandingPage.module.css';

const prayers: Array<{ label: string; key: keyof PrayerTimes; Icon: React.ComponentType<any> }> = [
  { label: 'Subuh', key: 'Fajr', Icon: MoonStar }, { label: 'Dzuhur', key: 'Dhuhr', Icon: Sun },
  { label: 'Ashar', key: 'Asr', Icon: CloudSun }, { label: 'Maghrib', key: 'Maghrib', Icon: Sunrise }, { label: "Isya'", key: 'Isha', Icon: MoonStar },
];

const faqs = [
  ['Bagaimana jika data anak saya tidak muncul setelah login?', 'Pastikan ID Santri anak Anda benar dan akun sudah terhubung dengan data yang sesuai. Bila data belum tampil, hubungi Ustadz Musyrif atau Admin Pondok untuk memeriksa keterhubungan akun wali.'],
  ['Apakah Sholat di Masjid wajib diisi oleh santri Akhwat?', 'Kewajiban sholat berjamaah di masjid ditujukan untuk santri Ikhwan. Santri Akhwat tetap dapat mencatat ibadah sholatnya sesuai pelaksanaan di rumah.'],
  ['Apakah Pantau Giat Santri dapat diisi melalui HP?', 'Ya. iCentre Smart dirancang responsif sehingga Ayah dan Bunda dapat membuka aplikasi melalui browser HP dan mengisi Pantau Giat Santri kapan saja.'],
  ['Bagaimana jika saya lupa kata sandi akun?', 'Silakan hubungi Guru Tahfizh atau Admin Pondok untuk mendapatkan bantuan pemulihan akses akun.'],
];

const menus = [
  ['PPAK — IC Attauhid', "Pembinaan Al-Qur'an Keluarga", '/ppak', BookOpen, 'emerald', false, true],
  ['Kajian Ilmiah Islamiyah', 'Jadwal dan media dakwah', '/kajian', Landmark, 'forest', false, true],
  ['Radio Dakwah', 'Siaran dakwah sunnah', '/radio-dakwah', Radio, 'blue', false, false],
  ['Masjid IC At Tauhid', 'Program Masjid Babel', 'https://masjid-icattauhid.web.app/', Landmark, 'teal', true, false],
  ['Web Ponpes IC At Tauhid Babel', 'Informasi terpadu pondok', 'https://ic-attauhid.ponpes.id/', Sparkles, 'amber', true, true],
  ['BASRI Infaq', 'Sedekah jariyah', 'https://basri-infaq.web.app/', Heart, 'rose', true, false],
  ['Lokasi Pondok', 'Buka navigasi Google Maps', 'https://maps.app.goo.gl/EQnvzqaWB529y7Eq7', MapPin, 'slate', true, false],
] as const;

const formatMiladi = (date: Date) => date.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(/minggu/i, 'Ahad');
const parseTime = (value?: string) => { const time = value?.match(/(\d{1,2}):(\d{2})/); return time ? { h: Number(time[1]), m: Number(time[2]) } : null; };

function nextPrayer(prayerTimes: PrayerTimes | null, now: Date) {
  if (!prayerTimes) return null;
  for (const prayer of prayers) {
    const parsed = parseTime(prayerTimes[prayer.key]);
    if (!parsed) continue;
    const target = new Date(now); target.setHours(parsed.h, parsed.m, 0, 0);
    if (target > now) return { ...prayer, target };
  }
  const parsed = parseTime(prayerTimes.Fajr); if (!parsed) return null;
  const target = new Date(now); target.setDate(target.getDate() + 1); target.setHours(parsed.h, parsed.m, 0, 0);
  return { ...prayers[0], target };
}

function LiveClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const timer = window.setInterval(() => setNow(new Date()), 1000); return () => window.clearInterval(timer); }, []);
  return <><time className={styles.infoValue}>{now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</time><span className={styles.infoSupporting}>Waktu Indonesia Barat</span></>;
}

function PrayerStrip({ prayerTimes, locationName }: { prayerTimes: PrayerTimes | null; locationName: string }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const timer = window.setInterval(() => setNow(new Date()), 1000); return () => window.clearInterval(timer); }, []);
  const next = useMemo(() => nextPrayer(prayerTimes, now), [prayerTimes, now]);
  const seconds = next ? Math.max(0, Math.floor((next.target.getTime() - now.getTime()) / 1000)) : 0;
  const countdown = [Math.floor(seconds / 3600), Math.floor(seconds % 3600 / 60), seconds % 60].map((part) => String(part).padStart(2, '0')).join(':');
  return <section className={styles.prayerSection} aria-labelledby="prayer-heading">
    <div className={styles.sectionHeader}><div><p className={styles.eyebrow}>Jadwal ibadah</p><h2 id="prayer-heading">Waktu salat hari ini</h2></div><span className={styles.location}><MapPin size={13} />{locationName || 'Bangka Belitung'}</span></div>
    <div className={styles.prayerGrid}>{prayers.map(({ label, key, Icon }) => <div key={key} className={`${styles.prayerCard} ${next?.key === key ? styles.activePrayer : ''}`}><Icon size={17} /><span>{label}</span><strong>{prayerTimes?.[key] || '--:--'}</strong>{next?.key === key && <em>Berikutnya</em>}</div>)}</div>
    <div className={styles.countdown} aria-live="polite"><Clock3 size={16} /><span>Menuju <strong>{next?.label || 'waktu salat berikutnya'}</strong></span><b>{next ? countdown : '--:--:--'}</b></div>
  </section>;
}

export default function LandingPage() {
  const navigate = useNavigate(); const { currentUser, loading: authLoading } = useAuth(); const { setActiveLembaga } = useLembaga();
  const { prayerTimes, weather, hijriDate, locationName, loading: dashboardLoading } = useDashboardData();
  const [slides, setSlides] = useState<SlideItem[]>(slideConfig); const [slide, setSlide] = useState(0); const [paused, setPaused] = useState(false); const [faq, setFaq] = useState<number | null>(null); const [reducedMotion, setReducedMotion] = useState(false);
  const loggedIn = !authLoading && Boolean(currentUser);
  const goLembaga = (lembaga: LembagaType) => { setActiveLembaga(lembaga); navigate(currentUser ? '/home' : `/login?portal=guru&lembaga=${lembaga}`); };
  const changeSlide = useCallback((direction: number) => setSlide((value) => slides.length ? (value + direction + slides.length) % slides.length : 0), [slides.length]);

  useEffect(() => { const params = new URLSearchParams(window.location.search); if (params.has('tab') || params.has('register')) navigate(`/ppak${window.location.search}`, { replace: true }); }, [navigate]);
  useEffect(() => { const query = window.matchMedia('(prefers-reduced-motion: reduce)'); const update = () => setReducedMotion(query.matches); update(); query.addEventListener('change', update); return () => query.removeEventListener('change', update); }, []);
  useEffect(() => AdminDataService.subscribeToSlides((data) => { const active = data.filter((item) => item.isActive && item.image && !item.image.includes('unsplash.com') && !item.image.includes('placeholder')).map((item) => ({ image: item.image, title: item.title, desc: item.desc })); setSlides(active.length ? active : slideConfig); }), []);
  useEffect(() => { setSlide((value) => Math.min(value, Math.max(slides.length - 1, 0))); }, [slides.length]);
  useEffect(() => { if (slides.length < 2 || paused || reducedMotion) return; const timer = window.setInterval(() => changeSlide(1), 5500); return () => window.clearInterval(timer); }, [changeSlide, slides.length, paused, reducedMotion]);

  return <div className={styles.page}>
    <div className={styles.background} aria-hidden="true"><i /><i /><span /></div>
    <header className={styles.header}><div className={styles.headerInner}>
      <button className={styles.brand} type="button" onClick={() => navigate('/')} aria-label="Beranda iCentre Smart"><img src="/logo-ict.png" alt="" /><span><strong>iCentre <em>Smart</em></strong><small>IC AT TAUHID BANGKA BELITUNG</small></span></button>
      <div className={styles.headerActions}><span className={styles.live}><i />Sistem aktif</span><button type="button" onClick={() => navigate(loggedIn ? '/home' : '/login')}>{loggedIn ? 'Buka beranda' : 'Masuk'} <ArrowRight size={15} /></button></div>
    </div></header>
    <main className={styles.main}>
      <div className={styles.colLeft}>
        <section className={styles.infoGrid} aria-label="Informasi utama">
          <article className={`${styles.infoCard} ${styles.hijri}`}><span><CalendarDays size={18} /></span><p>Penanggalan hijriyah</p><strong className={styles.infoValue}>{hijriDate || 'Memuat tanggal...'}</strong><small>{formatMiladi(new Date())}</small></article>
          <article className={`${styles.infoCard} ${styles.time}`}><span><Clock3 size={18} /></span><p>Waktu setempat</p><LiveClock />{!dashboardLoading && weather && <small className={styles.weather}><CloudSun size={13} />{weather.temp}°C · {weather.condition}</small>}</article>
        </section>
        <PrayerStrip prayerTimes={prayerTimes} locationName={locationName} />
        <section className={styles.hero} aria-label="Informasi iCentre Smart" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocusCapture={() => setPaused(true)} onBlurCapture={() => setPaused(false)}>
          {slides.length ? <>{slides.map((item, index) => <article key={`${item.image}-${index}`} className={`${styles.slide} ${index === slide ? styles.currentSlide : ''}`} aria-hidden={index !== slide}><img className={styles.blurImage} src={item.image} alt="" /><img className={styles.slideImage} src={item.image} alt={item.title} /><div /><section><span><Zap size={12} fill="currentColor" />Info terkini</span><h1>{item.title}</h1><p>{item.desc}</p></section></article>)}{slides.length > 1 && <div className={styles.controls}><button type="button" aria-label="Slide sebelumnya" onClick={() => changeSlide(-1)}><ChevronLeft size={17} /></button><div role="tablist" aria-label="Pilih informasi">{slides.map((item, index) => <button key={`${item.title}-${index}`} type="button" role="tab" aria-selected={index === slide} aria-label={`Informasi ${index + 1}`} className={index === slide ? styles.selectedDot : ''} onClick={() => setSlide(index)} />)}</div><button type="button" aria-label={paused ? 'Lanjutkan carousel' : 'Jeda carousel'} onClick={() => setPaused((value) => !value)}>{paused ? <Play size={14} /> : <Pause size={14} />}</button><button type="button" aria-label="Slide berikutnya" onClick={() => changeSlide(1)}><ChevronRight size={17} /></button></div>}</> : <div className={styles.fallback}><span><Sparkles size={13} />Pusat layanan digital</span><h1>Tumbuh bersama dalam <em>adab, ilmu, dan prestasi.</em></h1><p>Satu ruang digital untuk menghubungkan santri, wali, dan asatidzah di Islamic Centre At Tauhid Bangka Belitung.</p><button type="button" onClick={() => navigate('/login?portal=wali')}>Masuk sebagai wali santri <ArrowRight size={17} /></button></div>}
        </section>
        <section className={styles.public} aria-labelledby="public-title"><header><i /><p id="public-title">Pusat layanan publik</p><i /></header><div>{menus.map(([title, description, route, Icon, color, external, large]) => { const className = `${styles.menu} ${styles[`menu${color[0].toUpperCase()}${color.slice(1)}`]} ${large ? styles.large : ''}`; const content = <><span><Icon size={22} /></span><p><b>{title}</b><small>{description}</small></p>{external ? <ExternalLink size={16} /> : <ArrowRight size={17} />}</>; return external ? <a className={className} key={title} href={route} target="_blank" rel="noopener noreferrer">{content}</a> : <button className={className} key={title} type="button" onClick={() => navigate(route)}>{content}</button>; })}</div></section>
      </div>
      <div className={styles.colRight}>
        <section className={styles.portals} aria-labelledby="portal-title"><div className={styles.heading}><p className={styles.eyebrow}>Gerbang layanan digital</p><h2 id="portal-title">Sinergi santri, wali, dan asatidzah.</h2><p>Perkembangan santri dan ruang kerja pendidik, terhubung dalam satu ekosistem.</p></div><div className={styles.portalGrid}>
          <article className={`${styles.portal} ${styles.parentPortal}`}><span><UsersRound size={14} />Layanan orang tua</span><h3>Portal Wali Santri</h3><p>Pantau ibadah harian, catatan tahfizh, perkembangan, serta program PPAK keluarga.</p><div className={styles.tags}><i>Pantau Giat</i><i>PPAK Keluarga</i><i>Raport & Nilai</i></div><button type="button" onClick={() => navigate('/login?portal=wali')}><LockKeyhole size={16} /><b>Masuk akun wali santri<small>ID Santri dan tanggal lahir</small></b><ChevronRight size={18} /></button></article>
          <article className={`${styles.portal} ${styles.staffPortal}`}><span><GraduationCap size={14} />Empat lembaga resmi</span><h3>Portal Guru & Tenaga Pendidik</h3><p>Ruang kerja asatidzah dan staf untuk absensi, nilai, halaqah, dan pengelolaan akademik.</p><div className={styles.lembaga}>{(['MTA', 'SDITA', 'SMPITA', 'SMAITA'] as LembagaType[]).map((item) => <button key={item} type="button" onClick={() => goLembaga(item)}>{item}</button>)}</div><button type="button" onClick={() => navigate('/select-lembaga')}><GraduationCap size={16} /><b>Masuk portal asatidzah & staf<small>Gunakan email resmi terdaftar</small></b><ChevronRight size={18} /></button></article>
        </div></section>
        <section className={styles.spotlight}><div><span><Sunrise size={15} />Pantau giat santri</span><h2>Dari pagi, untuk masa depan.</h2><p>Catat kebiasaan baik anak di rumah dan biarkan guru mendapatkan gambaran perkembangan yang lebih utuh.</p><button type="button" onClick={() => navigate('/login?portal=wali')}>Mulai pantau giat <ArrowRight size={16} /></button></div><div className={styles.spotlightList}>{[['🕌', 'Sholat berjamaah', 'Verifikasi ibadah harian santri Ikhwan.'], ['📖', "Tilawah, muroja'ah & ziyadah", 'Catat bacaan dan progres hafalan setiap hari.'], ['🤝', 'Membantu orang tua', 'Kebiasaan baik di rumah sebagai bagian akhlak.']].map(([icon, title, text]) => <article key={title}><i>{icon}</i><p><b>{title}</b>{text}</p></article>)}</div><small><ShieldCheck size={14} />Data tersambung aman secara real-time kepada Guru Tahfizh dan Admin.</small></section>
        <section className={styles.features}>{[[BookOpen, 'Setoran tahfidz', 'Pantau perkembangan hafalan langsung dari ustadz halaqah.'], [Sparkles, 'Kedisiplinan & poin', 'Riwayat prestasi dan poin pembinaan dalam satu tempat.'], [MessageCircle, 'Hubungi musyrif', 'Komunikasi lebih dekat dengan ustadz dan musyrif.'], [ShieldCheck, 'Aman & terlindungi', 'Data hanya tersedia untuk wali yang terhubung secara sah.']].map(([Icon, title, text]) => { const FeatureIcon = Icon as React.ComponentType<{ size?: number }>; return <article key={title as string}><span><FeatureIcon size={18} /></span><h3>{title as string}</h3><p>{text as string}</p></article>; })}</section>
        <section className={styles.onboarding}><div><p className={styles.eyebrow}>Mulai dengan mudah</p><h2>Dua langkah untuk terhubung.</h2></div><ol><li><b>01</b><p><strong>Hubungi Guru Tahfizh atau Admin</strong>Daftarkan email aktif agar akun terhubung dengan data anak.</p></li><li><b>02</b><p><strong>Login dan pantau perkembangan</strong>Lihat informasi ibadah, tahfidz, dan perkembangan anak secara real-time.</p></li></ol></section>
        <section className={styles.faqSection} aria-labelledby="faq-title"><div className={styles.heading}><p className={styles.eyebrow}>Butuh bantuan?</p><h2 id="faq-title">Tanya jawab wali santri</h2></div><div>{faqs.map(([question, answer], index) => <article className={`${styles.faq} ${faq === index ? styles.openFaq : ''}`} key={question}><button type="button" onClick={() => setFaq(faq === index ? null : index)} aria-expanded={faq === index} aria-controls={`faq-${index}`}>{question}<ChevronDown size={18} /></button><div id={`faq-${index}`}><p>{answer}</p></div></article>)}</div></section>
      </div>
    </main>
    <footer className={styles.footer}><img src="/logo-ict.png" alt="" /><p>© 2026 <b>iCentre At Tauhid</b></p><small>Pondok Pesantren Islamic Centre At Tauhid</small></footer>
  </div>;
}