import React, { useState, useEffect, useRef } from 'react';
import {
  Megaphone,
  Mic,
  Volume2,
  Play,
  Square,
  Copy,
  Check,
  Globe,
  Video,
  FileText,
  MessageSquare,
  Sparkles,
  Download,
  Share2,
  Printer,
  ChevronRight,
  ShieldCheck,
  BookOpen,
  CheckCircle2,
  Maximize2,
  RefreshCw,
  Pause
} from 'lucide-react';
import { uploadToCloudinarySigned } from '@/services/cloudinaryUpload';
import { useToast } from '@/components/ui/use-toast';

// Preset Templates per Kategori
interface TemplateItem {
  id: string;
  category: string;
  titleIndo: string;
  titleArab: string;
  vo30sIndo: string;
  vo30sArab: string;
  waTextIndo: string;
  waTextArab: string;
  visualCues: string[];
}

const TEMPLATES: TemplateItem[] = [
  {
    id: 'kalender-pendidikan',
    category: 'Kalender & Akademik',
    titleIndo: 'Fitur Baru Kalender Pendidikan Wali Santri',
    titleArab: 'المفاجأة السارة: التقويم الدراسي لولي الأمر',
    vo30sIndo: 'Assalamu’alaikum Warahmatullahi Wabarakatuh. Ayah dan Bunda wali santri, kini hadir menu Kalender Pendidikan di aplikasi iCentre At-Tauhid! Dapatkan kemudahan memantau agenda akademik, jadwal ujian, hingga tanggal libur & kepulangan putra-putri kita langsung dari genggaman Anda. Yuk, cek aplikasi iCentre sekarang!',
    vo30sArab: 'السلام عليكم ورحمة الله وبركاته. أهلاً بكم أولياء الأمور الكرام. يسعدنا إعلان إطلاق قائمة "التقويم الدراسي" في تطبيق iCentre. تصفحوا مواعيد الاختبارات والعطلات والأجرام الدراسية بكل سهولة ويسر. اطّلعوا عليها الآن عبر التطبيق!',
    waTextIndo: `*📢 PENGUMUMAN WALI SANTRI: FITUR KALENDER PENDIDIKAN*

Assalamu'alaikum Warahmatullahi Wabarakatuh.

Ayah dan Bunda wali santri yang dirahmati Allah,
Dalam rangka menyelaraskan agenda pesantren dan keluarga, kini telah hadir menu *Kalender Pendidikan* di aplikasi iCentre At-Tauhid.

Melalui menu ini, Ayah & Bunda dapat melihat:
✅ Jadwal Ujian & Evaluasi KBM
✅ Tanggal Libur & Kepulangan Santri
✅ Agenda Kunjungan Wali Santri
✅ Acara & Kajian Akbar Pesantren

Silakan buka aplikasi iCentre dan pilih menu *Kalender Akademik*.

Wassalamu'alaikum Warahmatullahi Wabarakatuh.
_Pusat Informasi IC At-Tauhid_`,
    waTextArab: `*📢 إعلان مهم لأولياء الأمور: التقويم الدراسي*

السلام عليكم ورحمة الله وبركاته.

أولياء الأمور الكرام حفظكم الله،
حرصاً على تنظيم المواعيد والأنشطة، يسعدنا إعلامكم بتوفير جدول *التقويم الدراسي* عبر تطبيق iCentre At-Tauhid.

يتضمن التقويم:
✅ مواعيد الاختبارات والتقييمات
✅ أيام العطلات وعودة الطلاب
✅ مواعيد زيارة أولياء الأمور
✅ الأنشطة واللقاءات العلمية

يمكنكم الاطلاع عليه الآن عبر التطبيق.

وجزاكم الله خيراً.
_مركز المعلومات - معهد التوحيد_`,
    visualCues: [
      '00:00 - Kaligrafi Bismillah & Logo IC At-Tauhid',
      '00:05 - Kinetik Tipografi: Pengumuman Kalender Pendidikan',
      '00:15 - Tampilan Poin Fitur (Ujian, Libur, Kunjungan)',
      '00:25 - Call to Action: Buka Aplikasi iCentre'
    ]
  },
  {
    id: 'tahfidz-setoran',
    category: 'Tahfidz & Halaqah',
    titleIndo: 'Laporan & Capaian Setoran Tahfidz Santri',
    titleArab: 'متابعة حفظ القرآن الكريم وتسميع الأجزاء',
    vo30sIndo: 'Assalamu’alaikum Warahmatullahi Wabarakatuh. Alhamdulillaah, putra-putri kita terus bersemangat meniti hafalan Al-Qur’an di Halaqah Tahfidz At-Tauhid. Ayah dan Bunda kini dapat memantau capaian Ziyadah dan Muraja’ah harian secara realtime di iCentre. Mari senantiasa mendoakan keberkahan hafalan mereka!',
    vo30sArab: 'السلام عليكم ورحمة الله وبركاته. الحمد لله الذي بنعمته تتم الصالحات. يواصل طلابنا حفظ القرآن الكريم بكل همة وإتقان. يمكنك الآن متابعة التسميع اليومي والمراجعة عبر تطبيق iCentre. بارك الله في أبنائنا وأقر أعينكم بهم!',
    waTextIndo: `*📖 MUKHITABAH TAHFIDZ & HALAQAH AL-QUR'AN*

Assalamu'alaikum Warahmatullahi Wabarakatuh.

Alhamdulillaah, perkembangan hafalan Al-Qur'an para santri terus menunjukkan peningkatan yang menggembirakan.

Ayah & Bunda dapat memantau:
🟢 Capaian Harian Ziyadah (Hafalan Baru)
🔵 Capaian Muraja'ah (Pengulangan Hafalan)
🟡 Nilai Tajwid & Makhraj
🔴 Rekap Setoran Ujian Juz

Mari terus berikan dorongan semangat dan doa terbaik dari rumah.

Wassalamu'alaikum Warahmatullahi Wabarakatuh.
_Pengasuhan Tahfidz IC At-Tauhid_`,
    waTextArab: `*📖 تقرير متابعة حفظ القرآن الكريم*

السلام عليكم ورحمة الله وبركاته.

الحمد لله الذي وفق أبناءنا المستمر في حلقات حفظ القرآن الكريم بمعهد التوحيد.

يمكنكم الاطلاع عبر التطبيق على:
🟢 الزيادة اليومية (الحفظ الجديد)
🔵 المراجعة والتثبيت
🟡 درجات التجويد ومخارج الحروف
🔴 نتيجه اختبار الأجزاء

نسأل الله أن يجعل أبناءنا من أهل القرآن وخاصته.

والسلام عليكم ورحمة الله وبركاته.
_قسم تحفيظ القرآن الكريم_`,
    visualCues: [
      '00:00 - Kaligrafi Ayat Al-Qur’an & Motif Geometris',
      '00:07 - Tipografi Bergerak: Pantau Hafalan Santri',
      '00:18 - Efek Waveform Suara & Poin Ziyadah/Muraja’ah',
      '00:28 - Doa Keberkahan Hafalan & Closing Logo'
    ]
  },
  {
    id: 'asrama-kepulangan',
    category: 'Asrama & Keasramaan',
    titleIndo: 'Informasi Kepulangan & Kedatangan Santri',
    titleArab: 'تعليمات عودة الطلاب والإجازة المدرسية',
    vo30sIndo: 'Assalamu’alaikum Warahmatullahi Wabarakatuh. Diberitahukan kepada seluruh wali santri, penjemputan kepulangan santri akan dilaksanakan sesuai jadwal resmi pondok. Mohon Ayah dan Bunda memperhatikan tata tertib perizinan dan barang bawaan yang telah ditentukan. Syukron wa Jazaakumullaahu Khairan.',
    vo30sArab: 'السلام عليكم ورحمة الله وبركاته. نسترعي انتباه أولياء الأمور الكرام إلى أن موعد عودة الطلاب للإجازة سيكون وفق الجدول المحدد. نرجو الالتزام بالتعليمات والضوابط الموضحة عبر التطبيق. جزاكم الله خيراً.',
    waTextIndo: `*🏠 INFORMASI KEASRAMAAN & KEPULANGAN SANTRI*

Assalamu'alaikum Warahmatullahi Wabarakatuh.

Diberitahukan kepada Yth. Ayah dan Bunda Wali Santri IC At-Tauhid:

📌 *Ketentuan Kepulangan Santri:*
1. Penjemputan dimulai pukul 08.00 WIB sesuai jadwal kelas.
2. Wajib menunjukkan kartu izin perizinan di aplikasi iCentre.
3. Memastikan perlengkapan santri lengkap dan rapi.

Mohon utamakan keselamatan dan ketertiban selama di area pondok.

Wassalamu'alaikum Warahmatullahi Wabarakatuh.
_Kesantrian & Keasramaan IC At-Tauhid_`,
    waTextArab: `*🏠 إشعار قسم السكن الداخلي والعودة*

السلام عليكم ورحمة الله وبركاته.

السادة أولياء الأمور الأفاضل،
نحيطكم علماً بتعليمات الإجازة وعودة الطلاب:

📌 *التعليمات:*
١. يبدأ استقبال أولياء الأمور من الساعة ٨:٠٠ صباحاً.
٢. إبراز تصريح الخروج عبر تطبيق iCentre.
٣. التأكد من مكتملات الطالب والأغراض الشخصية.

شاكرين لكم حسن تعاونكم معنا.

والسلام عليكم ورحمة الله وبركاته.
_إدارة السكن والتربية_`,
    visualCues: [
      '00:00 - Pola Islami Emerald Gold & Judul Kepulangan',
      '00:08 - Teks Kinetik: Syarat Penjemputan & Izin',
      '00:20 - Gelombang Audio VO & Pengingat Ketertiban',
      '00:30 - Logo IC At-Tauhid'
    ]
  },
  {
    id: 'ujian-raport',
    category: 'Ujian & Raport',
    titleIndo: 'Pelaksanaan Ujian Asesmen & Pembagian Raport',
    titleArab: 'مواعيد الاختبارات وتسليم التقرير الدراسي',
    vo30sIndo: 'Assalamu’alaikum Warahmatullahi Wabarakatuh. Menjelang pelaksanaan Ujian Asesmen Semester, mohon Ayah dan Bunda turut memotivasi dan menjaga kesehatan putra-putri kita. Hasil evaluasi dan nilai raport dapat diakses secara transparan melalui iCentre. Selamat belajar dan semoga sukses!',
    vo30sArab: 'السلام عليكم ورحمة الله وبركاته. بمناسبة قرب الاختبارات الفصلية، نرجو منكم تشجيع أبنائنا والدعاء لهم بالتوفيق والنجاح. ستتوفر النتائج والتقارير الدراسية عبر تطبيق iCentre. نتمنى لأبنائنا دوام التميز!',
    waTextIndo: `*📝 PENGUMUMAN PELAKSANAAN UJIAN & EVALUASI*

Assalamu'alaikum Warahmatullahi Wabarakatuh.

Bapak dan Ibu Wali Santri yang dirahmati Allah,
InsyaAllah pelaksanaan Ujian Asesmen Semester akan segera dimulai.

Mohon dukungan Ayah & Bunda dari rumah:
🔹 Mendoakan kelancaran ujian santri
🔹 Menjaga komunikasi yang menenangkan
🔹 Mengakses rekapitulasi nilai via aplikasi iCentre

Semoga Allah Ta'ala memberikan kemudahan dan hasil terbaik.

Wassalamu'alaikum Warahmatullahi Wabarakatuh.
_Bagian Kurikulum IC At-Tauhid_`,
    waTextArab: `*📝 إشعار بداية الاختبارات الفصلية*

السلام عليكم ورحمة الله وبركاته.

أولياء الأمور الأفاضل،
تأتيكم هذه الرسالة للتذكير بانطلاق الاختبارات الفصلية للطلاب.

نرجو منكم:
🔹 الدعاء لأبنائنا بالتوفيق والفتوح
🔹 تقديم الدعم النفسي والتشجيع
🔹 متابعة النتيجة عبر تطبيق iCentre

مع أطيب تمنياتنا للجميع بالتفوق والنجاح.

والسلام عليكم ورحمة الله وبركاته.
_قسم الشؤون التعليمية_`,
    visualCues: [
      '00:00 - Ornamen Geometris Navy Gold & Judul Ujian',
      '00:08 - Tipografi Motivasi & Transparansi Nilai',
      '00:20 - Waveform Audio VO & Pesan Sukses',
      '00:30 - Logo At-Tauhid'
    ]
  }
];

// Helper to sanitize markdown, emojis, and symbols so TTS reads smoothly and human-like
function cleanTextForSpeech(rawText: string): string {
  if (!rawText) return '';
  return rawText
    // Remove emojis
    .replace(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '')
    // Remove markdown formatting (* _ ~ ` #)
    .replace(/[*_~`#]/g, '')
    // Replace bullet points and symbols with pauses (full stops)
    .replace(/[•✅📌🟢🔵🟡🔴🔹]/g, '.')
    // Convert line breaks and multiple spaces into natural punctuation pauses
    .replace(/\n+/g, '. ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Helper to filter strictly male voices (strictly no female voices)
function isMaleVoice(voice: SpeechSynthesisVoice): boolean {
  const name = voice.name.toLowerCase();
  const femaleKeywords = [
    'female', 'gadis', 'salma', 'zira', 'hazel', 'heather', 'susan', 
    'victoria', 'catherine', 'layla', 'laila', 'fatimah', 'maryam', 
    'zeina', 'hana', 'muna', 'yara', 'woman', 'girl', 'perempuan', 'wanita',
    'microsoft gadis', 'google bahasa indonesia'
  ];
  return !femaleKeywords.some(kw => name.includes(kw));
}

interface VoiceCharacter {
  id: string;
  titleIndo: string;
  titleArab: string;
  desc: string;
  badge: string;
  gender: 'male' | 'female';
  lang: 'ar' | 'id';
  rate: number;
  pitch: number;
}

const VOICE_CHARACTERS: VoiceCharacter[] = [
  // Indonesian Voice Characters (Male & Warm)
  {
    id: 'ustadz_id',
    titleIndo: 'Ustadz Penceramah',
    titleArab: 'الشيخ الداعية',
    desc: 'Wibawa, Khusyuk & Hangat (Indonesia)',
    badge: 'ID INDO',
    gender: 'male',
    lang: 'id',
    rate: 0.85,
    pitch: 0.95,
  },
  {
    id: 'narator_id',
    titleIndo: 'Narator Resmi',
    titleArab: 'المذيع الرسمي',
    desc: 'Jelas, Profesional & Resmi (Indonesia)',
    badge: 'ID INDO',
    gender: 'male',
    lang: 'id',
    rate: 0.9,
    pitch: 1.0,
  },
  {
    id: 'announcer_id',
    titleIndo: 'Host / Announcer',
    titleArab: 'مقدم البرامج',
    desc: 'Energik, Ramah & Komunikatif (Indonesia)',
    badge: 'ID INDO',
    gender: 'male',
    lang: 'id',
    rate: 0.95,
    pitch: 1.05,
  },

  // Arabic Voice Characters (Male & Fusha)
  {
    id: 'khatib',
    titleIndo: 'Penceramah Arab',
    titleArab: 'خطيب',
    desc: 'Khutbah & Ceramah (Arab Fusha)',
    badge: 'SA AR',
    gender: 'male',
    lang: 'ar',
    rate: 0.85,
    pitch: 0.9,
  },
  {
    id: 'doa',
    titleIndo: 'Doa & Narasi Arab',
    titleArab: 'دعاء',
    desc: 'Lembut, Tartil, Khusyuk (Arab)',
    badge: 'SA AR',
    gender: 'male',
    lang: 'ar',
    rate: 0.75,
    pitch: 0.95,
  },
  {
    id: 'iklan',
    titleIndo: 'Iklan Arab',
    titleArab: 'إعلان',
    desc: 'Energik & Promosi (Arab)',
    badge: 'SA AR',
    gender: 'male',
    lang: 'ar',
    rate: 1.0,
    pitch: 1.05,
  },
  {
    id: 'tahfizi',
    titleIndo: 'Motivasi Arab',
    titleArab: 'تحفيزي',
    desc: 'Semangat & Inspiratif (Arab)',
    badge: 'SA AR',
    gender: 'male',
    lang: 'ar',
    rate: 0.9,
    pitch: 1.0,
  },
];

export default function RedaksiPengumumanPage() {
  const { toast } = useToast();
  // States Topik & Redaksi
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('kalender-pendidikan');
  const [langMode, setLangMode] = useState<'indo' | 'arab' | 'bilingual'>('indo');
  const [outputFormat, setOutputFormat] = useState<'vo30' | 'wa' | 'teleprompter'>('vo30');

  // Karakter Suara States
  const [selectedCharacterId, setSelectedCharacterId] = useState<string>('ustadz_id');
  const [voiceFilterTab, setVoiceFilterTab] = useState<'all' | 'id' | 'ar'>('id');

  // Audio Speech States & Natural Controls
  const [isPlayingAudio, setIsPlayingAudio] = useState<boolean>(false);
  const [speechRate, setSpeechRate] = useState<number>(0.85);
  const [speechPitch, setSpeechPitch] = useState<number>(0.95);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>('');
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const isPlayingAudioRef = useRef<boolean>(false);

  // Recorder States
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [audioBlobUrl, setAudioBlobUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Teleprompter States
  const [showTeleprompter, setShowTeleprompter] = useState<boolean>(false);
  const [teleScrollSpeed, setTeleScrollSpeed] = useState<number>(2);
  const [isTeleScrolling, setIsTeleScrolling] = useState<boolean>(true);
  const teleprompterRef = useRef<HTMLDivElement | null>(null);

  // Keyboard shortcut listener for Teleprompter (Escape key)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showTeleprompter) {
        setShowTeleprompter(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showTeleprompter]);

  // Video Animation Canvas States
  const [isGeneratingVideo, setIsGeneratingVideo] = useState<boolean>(false);
  const [videoProgress, setVideoProgress] = useState<number>(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Get current active template
  const activeTemplate = TEMPLATES.find(t => t.id === selectedTemplateId) || TEMPLATES[0];

  // Initialize Speech Synthesis Voices
  useEffect(() => {
    const updateVoices = () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const voices = window.speechSynthesis.getVoices();
        setAvailableVoices(voices);
      }
    };

    updateVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = updateVoices;
    }
  }, []);

  // Text builder based on language mode
  const getActiveText = () => {
    if (outputFormat === 'wa') {
      if (langMode === 'arab') return activeTemplate.waTextArab;
      if (langMode === 'bilingual') return `${activeTemplate.waTextArab}\n\n═══════════════════\n\n${activeTemplate.waTextIndo}`;
      return activeTemplate.waTextIndo;
    } else {
      if (langMode === 'arab') return activeTemplate.vo30sArab;
      if (langMode === 'bilingual') return `${activeTemplate.vo30sArab}\n\n(Terjemahan):\n${activeTemplate.vo30sIndo}`;
      return activeTemplate.vo30sIndo;
    }
  };

  // Audio Player State
  const [voiceEngine, setVoiceEngine] = useState<'google_native' | 'browser'>('google_native');
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  // Play AI Speech (Natural & Human-Like Speech Synthesizer)
  const handlePlaySpeech = () => {
    if (isPlayingAudio) {
      isPlayingAudioRef.current = false;
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
        audioPlayerRef.current.currentTime = 0;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setIsPlayingAudio(false);
      return;
    }

    const rawText = getActiveText();
    const cleanText = cleanTextForSpeech(rawText);
    const langCode = langMode === 'arab' ? 'ar' : 'id';

    setIsPlayingAudio(true);
    isPlayingAudioRef.current = true;

    if (voiceEngine === 'google_native') {
      playGoogleTTSChunks(cleanText, langCode);
    } else {
      playBrowserSynthesis(cleanText, langCode);
    }
  };

  // Multi-chunk continuous Google TTS playback
  const playGoogleTTSChunks = (fullText: string, langCode: string) => {
    const sentences = fullText.match(/[^.!?]+[.!?]+/g) || [fullText];
    const chunks: string[] = [];
    let current = '';

    for (const sentence of sentences) {
      if ((current + sentence).length > 180) {
        if (current.trim()) chunks.push(current.trim());
        current = sentence;
      } else {
        current += ' ' + sentence;
      }
    }
    if (current.trim()) chunks.push(current.trim());

    let chunkIndex = 0;

    const playNextChunk = () => {
      if (chunkIndex >= chunks.length || !isPlayingAudioRef.current) {
        setIsPlayingAudio(false);
        isPlayingAudioRef.current = false;
        return;
      }

      const chunkText = chunks[chunkIndex];
      chunkIndex++;
      const encodedText = encodeURIComponent(chunkText);
      const audioUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodedText}&tl=${langCode}&client=tw-ob`;

      if (!audioPlayerRef.current) {
        audioPlayerRef.current = new Audio();
      }

      const player = audioPlayerRef.current;
      player.src = audioUrl;
      player.playbackRate = speechRate;

      player.onended = () => {
        if (isPlayingAudioRef.current) {
          playNextChunk();
        }
      };

      player.onerror = () => {
        playBrowserSynthesis(fullText, langCode);
      };

      player.play().catch(() => {
        playBrowserSynthesis(fullText, langCode);
      });
    };

    playNextChunk();
  };

  const playBrowserSynthesis = (cleanText: string, langCode: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setIsPlayingAudio(false);
      isPlayingAudioRef.current = false;
      toast({
        title: 'Text-to-Speech tidak didukung',
        description: 'Gunakan browser Chrome atau Edge terbaru untuk memutar suara.',
        variant: 'destructive',
      });      return;
    }

    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel();
    }

    const utterance = new SpeechSynthesisUtterance(cleanText);

    if (availableVoices.length > 0) {
      let chosenVoice: SpeechSynthesisVoice | undefined;

      if (selectedVoiceURI) {
        chosenVoice = availableVoices.find(v => v.voiceURI === selectedVoiceURI);
      }

      if (!chosenVoice) {
        const matched = availableVoices
          .filter(v => v.lang.toLowerCase().startsWith(langCode))
          .filter(isMaleVoice);

        chosenVoice = matched.find(v => {
          const n = v.name.toLowerCase();
          return n.includes('ardi') || n.includes('shakir') || n.includes('hamed') || n.includes('arat') || n.includes('maged') || n.includes('tariq') || n.includes('male') || n.includes('pria');
        }) || matched.find(v => 
          v.name.includes('Natural') || v.name.includes('Neural') || v.name.includes('Online')
        ) || matched[0];
      }

      if (chosenVoice) {
        utterance.voice = chosenVoice;
      }
    }

    utterance.rate = speechRate;
    utterance.pitch = speechPitch;

    utterance.onstart = () => {
      setIsPlayingAudio(true);
      isPlayingAudioRef.current = true;
    };
    utterance.onend = () => {
      setIsPlayingAudio(false);
      isPlayingAudioRef.current = false;
    };
    utterance.onerror = (e: any) => {
      if (e.error === 'interrupted' || e.error === 'canceled') return;
      setIsPlayingAudio(false);
      isPlayingAudioRef.current = false;
    };

    setIsPlayingAudio(true);
    isPlayingAudioRef.current = true;

    setTimeout(() => {
      try {
        window.speechSynthesis.speak(utterance);
      } catch (err) {
        setIsPlayingAudio(false);
        isPlayingAudioRef.current = false;
      }
    }, 50);
  };

  // Generate & Download Audio File per Voice Character
  const [isGeneratingAudioFile, setIsGeneratingAudioFile] = useState<boolean>(false);

  const handleDownloadGeneratedAudio = async () => {
    const rawText = getActiveText();
    const cleanText = cleanTextForSpeech(rawText);
    const langCode = langMode === 'arab' ? 'ar' : 'id';
    const activeChar = VOICE_CHARACTERS.find(c => c.id === selectedCharacterId) || VOICE_CHARACTERS[0];

    setIsGeneratingAudioFile(true);

    try {
      const encodedText = encodeURIComponent(cleanText.slice(0, 300));
      const audioUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodedText}&tl=${langCode}&client=tw-ob`;

      const response = await fetch(audioUrl);
      if (!response.ok) throw new Error('Gagal mengambil stream audio.');

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.download = `Audio_VO_${activeChar.id}_${activeTemplate.id}.mp3`;
      link.href = url;
      link.click();
      toast({
        title: 'File audio berhasil diunduh',
        description: `Suara AI ${activeChar.titleIndo} tersimpan di perangkat Anda.`,
        variant: 'success',
      });
    } catch (err) {
      toast({
        title: 'Gagal membuat file audio',
        description: 'Pastikan koneksi internet stabil, lalu coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setIsGeneratingAudioFile(false);
    }
  };

  // Microhpone Recording Logic
  const handleToggleRecord = async () => {
    if (isRecording) {
      if (mediaRecorderRef.current) {
        mediaRecorderRef.current.stop();
        setIsRecording(false);
      }
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaRecorderRef.current = new MediaRecorder(stream);
        audioChunksRef.current = [];

        mediaRecorderRef.current.ondataavailable = (event) => {
          if (event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        mediaRecorderRef.current.onstop = () => {
          const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          const url = URL.createObjectURL(blob);
          setAudioBlobUrl(url);
          stream.getTracks().forEach(track => track.stop());
        };

        mediaRecorderRef.current.start();
        setIsRecording(true);
      } catch (err) {
        toast({
          title: 'Mikrofon tidak dapat diakses',
          description: 'Pastikan izin mikrofon sudah diberikan pada browser.',
          variant: 'destructive',
        });
      }
    }
  };

  // Teleprompter Auto-scroll
  useEffect(() => {
    let scrollInterval: any = null;
    if (showTeleprompter && isTeleScrolling && teleprompterRef.current) {
      scrollInterval = setInterval(() => {
        if (teleprompterRef.current) {
          teleprompterRef.current.scrollTop += teleScrollSpeed;
        }
      }, 50);
    }
    return () => clearInterval(scrollInterval);
  }, [showTeleprompter, isTeleScrolling, teleScrollSpeed]);

  // Copy to Clipboard
  const handleCopyText = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: 'Teks disalin ke clipboard', variant: 'success' });
  };

  // Open WhatsApp Share
  const handleOpenWhatsApp = () => {
    const text = encodeURIComponent(getActiveText());
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
  };

  // Continuous Live Canvas Animation & Video Exporter
  const animFrameRef = useRef<number | null>(null);
  const frameCountRef = useRef<number>(0);

  // Live Canvas Draw Function
  const drawCanvasFrame = (ctx: CanvasRenderingContext2D, width: number, height: number, frame: number) => {
    // 1. Background Gradient Emerald & Dark Navy
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#064e3b');
    bgGrad.addColorStop(0.5, '#022c22');
    bgGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. Islamic Geometric Patterns (Syar'i Star Accent)
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.15)';
    ctx.lineWidth = 2;
    for (let i = 0; i < width; i += 80) {
      for (let j = 0; j < height; j += 80) {
        ctx.strokeRect(i + (frame % 20), j, 40, 40);
      }
    }

    // 3. Header Banner & Kaligrafi Bismillah
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 32px serif';
    ctx.textAlign = 'center';
    ctx.fillText('بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ', width / 2, 120);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 34px sans-serif';
    ctx.fillText('PESANTREN IC AT-TAUHID', width / 2, 180);

    ctx.fillStyle = '#34d399';
    ctx.font = '600 22px sans-serif';
    ctx.fillText('• Pusat Pengumuman & Informasi Wali Santri •', width / 2, 220);

    // 4. Kinetic Typography Animated Text Box
    const boxY = 320;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(40, boxY, width - 80, 680, 24);
    } else {
      ctx.rect(40, boxY, width - 80, 680);
    }
    ctx.fill();
    ctx.stroke();

    // Title
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(activeTemplate.titleIndo, width / 2, boxY + 70);

    // Arabic Title
    ctx.fillStyle = '#6ee7b7';
    ctx.font = 'bold 28px serif';
    ctx.fillText(activeTemplate.titleArab, width / 2, boxY + 125);

    // Audio Waveform Animation (Syar'i Wave Visualizer)
    const waveY = boxY + 200;
    ctx.fillStyle = '#f59e0b';
    for (let w = 0; w < 30; w++) {
      const barHeight = Math.sin((frame + w) * 0.25) * 35 + 45;
      ctx.fillRect(140 + w * 15, waveY - barHeight / 2, 8, barHeight);
    }

    // Kinetic Body Text
    ctx.fillStyle = '#f8fafc';
    ctx.font = '22px sans-serif';
    ctx.textAlign = 'center';

    const textToDraw = langMode === 'arab' ? activeTemplate.vo30sArab : activeTemplate.vo30sIndo;
    const words = textToDraw.split(' ');
    let line = '';
    let yPos = boxY + 280;

    for (let n = 0; n < words.length; n++) {
      const testLine = line + words[n] + ' ';
      const metrics = ctx.measureText(testLine);
      if (metrics.width > 540 && n > 0) {
        ctx.fillText(line, width / 2, yPos);
        line = words[n] + ' ';
        yPos += 38;
        if (yPos > boxY + 600) break;
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line, width / 2, yPos);

    // 5. Footer Syar'i Badge (Tanpa Gambar Bernyawa)
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('✨ Terhubung Resmi di Aplikasi iCentre At-Tauhid ✨', width / 2, 1180);
  };

// Upload Video Blob ke Cloudinary.
// Penandatanganan (signed upload) dilakukan di Worker lewat
// services/cloudinaryUpload.ts, sehingga apiSecret TIDAK lagi ada di kode
// klien ini. Modul tersebut otomatis jatuh ke unsigned preset bila Worker
// tidak tersedia, sehingga perilakunya tetap sama seperti sebelumnya.
async function uploadToCloudinary(videoBlob: Blob, filename: string): Promise<string> {
  return uploadToCloudinarySigned(videoBlob, filename, {
    resourceType: 'video',
    uploadPreset: 'video upload',
  });
}

// Continuous Canvas Animation Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = 720;
    canvas.height = 1280;

    const render = () => {
      frameCountRef.current += 1;
      drawCanvasFrame(ctx, canvas.width, canvas.height, frameCountRef.current);
      animFrameRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [selectedTemplateId, langMode]);

  // Video Export & Cloudinary States
  const [videoExportFormat, setVideoExportFormat] = useState<'mp4' | 'webm'>('mp4');
  const [cloudinaryUrl, setCloudinaryUrl] = useState<string | null>(null);
  const [isUploadingCloudinary, setIsUploadingCloudinary] = useState<boolean>(false);

  // Record Canvas Stream to REAL MP4/WebM Video File & Upload to Cloudinary
  const handleGenerateVideoAnimation = () => {
    const canvas = canvasRef.current;
    if (!canvas) {
      toast({ title: 'Canvas video belum siap', variant: 'destructive' });
      return;
    }

    const stream = (canvas as any).captureStream ? (canvas as any).captureStream(30) : null;
    if (!stream) {
      toast({
        title: 'Perekaman video tidak didukung',
        description: 'Browser ini tidak mendukung canvas capture — gambar PNG akan diunduh sebagai gantinya.',
      });
      const link = document.createElement('a');
      link.download = `Video_Animasi_Pengumuman_${activeTemplate.id}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      return;
    }

    setIsGeneratingVideo(true);
    setVideoProgress(0);

    const chunks: Blob[] = [];
    const preferredType = videoExportFormat === 'mp4' ? 'video/mp4' : 'video/webm';
    
    let mimeType = preferredType;
    if (!MediaRecorder.isTypeSupported(mimeType)) {
      mimeType = MediaRecorder.isTypeSupported('video/mp4;codecs=avc1')
        ? 'video/mp4;codecs=avc1'
        : MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
    }

    let mediaRecorder: MediaRecorder;
    try {
      mediaRecorder = new MediaRecorder(stream, { mimeType });
    } catch (e) {
      mediaRecorder = new MediaRecorder(stream);
    }

    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    mediaRecorder.onstop = async () => {
      setIsGeneratingVideo(false);
      setVideoProgress(100);
      
      const fileExt = videoExportFormat === 'mp4' ? 'mp4' : 'webm';
      const filename = `Video_Animasi_Pengumuman_${activeTemplate.id}.${fileExt}`;
      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      
      // Local Download
      const link = document.createElement('a');
      link.download = filename;
      link.href = url;
      link.click();

      // Cloudinary Upload
      setIsUploadingCloudinary(true);
      try {
        const uploadedUrl = await uploadToCloudinary(blob, filename);
        setCloudinaryUrl(uploadedUrl);
        toast({
          title: 'Video berhasil dibuat',
          description: 'Video tersimpan di Cloudinary dan sudah diunduh ke perangkat.',
          variant: 'success',
        });
      } catch (err: any) {
        console.error('Cloudinary Upload Error:', err);
        toast({
          title: 'Video hanya tersimpan lokal',
          description: `Upload Cloudinary gagal: ${err?.message || 'Error'}`,
          variant: 'destructive',
        });
      } finally {
        setIsUploadingCloudinary(false);
      }
    };

    mediaRecorder.start();

    // Record for 6 seconds
    let progressCounter = 0;
    const interval = setInterval(() => {
      progressCounter += 16;
      setVideoProgress(Math.min(99, Math.floor((progressCounter / 6000) * 100)));
      if (progressCounter >= 6000) {
        clearInterval(interval);
        mediaRecorder.stop();
      }
    }, 100);
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 p-4 md:p-8 font-sans">
      {/* Header Banner */}
      <div className="max-w-6xl mx-auto bg-gradient-to-r from-emerald-900 via-slate-800 to-emerald-950 border border-emerald-500/30 rounded-3xl p-6 md:p-8 mb-8 shadow-2xl relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 opacity-10 pointer-events-none text-emerald-400">
          <Megaphone size={280} />
        </div>
        
        <div className="relative z-10">
          <div className="inline-flex items-center gap-2 bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs px-3 py-1.5 rounded-full font-bold uppercase tracking-wider mb-4">
            <ShieldCheck size={14} className="text-emerald-400" />
            Aturan Baku Pesantren: Bebas Gambar Bernyawa (100% Syar'i)
          </div>
          
          <h1 className="text-2xl md:text-4xl font-black tracking-tight text-white flex items-center gap-3">
            <Megaphone className="text-emerald-400" /> Pusat Redaksi & VO Studio
          </h1>
          <p className="text-slate-300 text-sm md:text-base max-w-3xl mt-2 leading-relaxed">
            Buat dan kelola naskah Voice Over (VO), Suara AI Native Bahasa Arab/Indonesia, Teks WhatsApp Broadcast, serta Video Animasi Kinetik Syar'i untuk <strong className="text-emerald-400">SELURUH kegiatan pesantren</strong>.
          </p>
        </div>
      </div>

      {/* Main Grid Container */}
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Selector Kategori & Pengaturan */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* Box Kategori Kegiatan */}
          <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-5 backdrop-blur-md">
            <h3 className="text-xs uppercase tracking-widest text-slate-400 font-extrabold mb-4 flex items-center gap-2">
              <BookOpen size={16} className="text-emerald-400" /> 1. Kategori Kegiatan
            </h3>
            
            <div className="grid grid-cols-1 gap-2.5">
              {TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  onClick={() => {
                    setSelectedTemplateId(tpl.id);
                  }}
                  className={`text-left p-3.5 rounded-xl border transition-all flex items-center justify-between ${
                    selectedTemplateId === tpl.id
                      ? 'bg-emerald-600/30 border-emerald-400 text-white shadow-lg shadow-emerald-950/50'
                      : 'bg-slate-900/60 border-slate-700/60 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <div>
                    <div className="text-xs text-emerald-400 font-semibold">{tpl.category}</div>
                    <div className="text-sm font-bold mt-0.5">{tpl.titleIndo}</div>
                  </div>
                  <ChevronRight size={16} className={selectedTemplateId === tpl.id ? 'text-emerald-400' : 'text-slate-500'} />
                </button>
              ))}
            </div>
          </div>

          {/* Box Opsi Bahasa & Native Dialek */}
          <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-5 backdrop-blur-md">
            <h3 className="text-xs uppercase tracking-widest text-slate-400 font-extrabold mb-4 flex items-center gap-2">
              <Globe size={16} className="text-emerald-400" /> 2. Bahasa & Dialek Suara
            </h3>

            <div className="grid grid-cols-3 gap-2 mb-4">
              <button
                onClick={() => setLangMode('indo')}
                className={`py-2.5 px-3 rounded-lg text-xs font-bold transition-all border ${
                  langMode === 'indo'
                    ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-700'
                }`}
              >
                🇮🇩 Indonesia
              </button>

              <button
                onClick={() => setLangMode('arab')}
                className={`py-2.5 px-3 rounded-lg text-xs font-bold transition-all border ${
                  langMode === 'arab'
                    ? 'bg-amber-500 border-amber-400 text-slate-950'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-700'
                }`}
              >
                🇸🇦 Native Arab
              </button>

              <button
                onClick={() => setLangMode('bilingual')}
                className={`py-2.5 px-3 rounded-lg text-xs font-bold transition-all border ${
                  langMode === 'bilingual'
                    ? 'bg-teal-500 border-teal-400 text-slate-950'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-700'
                }`}
              >
                🌐 Bilingual
              </button>
            </div>

            {/* Selector Karakter Suara Pria (Sesuai Desain Screenshot) */}
            <div className="mb-4 bg-slate-900/80 p-4 rounded-xl border border-slate-700">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="text-xs font-bold text-slate-200">Pilih Karakter Suara Pria</span>
                <div className="flex items-center gap-1 text-[10px]">
                  <button
                    onClick={() => setVoiceFilterTab('all')}
                    className={`px-2 py-1 rounded-md font-semibold transition-all ${
                      voiceFilterTab === 'all' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Semua Pria
                  </button>
                  <button
                    onClick={() => setVoiceFilterTab('id')}
                    className={`px-2 py-1 rounded-md font-semibold transition-all ${
                      voiceFilterTab === 'id' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Indonesia
                  </button>
                  <button
                    onClick={() => setVoiceFilterTab('ar')}
                    className={`px-2 py-1 rounded-md font-semibold transition-all ${
                      voiceFilterTab === 'ar' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Arab (العربية)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {VOICE_CHARACTERS
                  .filter(c => voiceFilterTab === 'all' || (voiceFilterTab === 'ar' && c.lang === 'ar') || (voiceFilterTab === 'id' && c.lang === 'id'))
                  .map((char) => (
                    <button
                      key={char.id}
                      onClick={() => {
                        setSelectedCharacterId(char.id);
                        setSpeechRate(char.rate);
                        if (char.lang === 'ar') setLangMode('arab');
                      }}
                      className={`text-left p-3 rounded-xl border transition-all relative ${
                        selectedCharacterId === char.id
                          ? 'bg-indigo-950/60 border-indigo-500 shadow-md ring-2 ring-indigo-500/50'
                          : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-bold text-white flex items-center gap-1">
                          {char.titleIndo} <span className="text-amber-400 font-serif">({char.titleArab})</span>
                        </span>
                        <span className="bg-amber-400/20 text-amber-300 border border-amber-400/40 text-[9px] font-extrabold px-1.5 py-0.5 rounded">
                          {char.badge}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 leading-snug">{char.desc}</p>
                    </button>
                  ))}
              </div>
            </div>

            {/* Voice Engine Selector */}
            <div className="mb-4 bg-slate-900/60 p-3 rounded-xl border border-slate-700/60">
              <label className="block text-xs text-slate-400 font-bold mb-2">Engine Suara AI:</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setVoiceEngine('google_native')}
                  className={`py-2 px-2.5 rounded-lg text-xs font-bold transition-all border text-left flex items-center justify-between ${
                    voiceEngine === 'google_native'
                      ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span>✨ Google Native (Manusia)</span>
                  {voiceEngine === 'google_native' && <CheckCircle2 size={14} className="text-amber-400" />}
                </button>

                <button
                  onClick={() => setVoiceEngine('browser')}
                  className={`py-2 px-2.5 rounded-lg text-xs font-bold transition-all border text-left flex items-center justify-between ${
                    voiceEngine === 'browser'
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span>💻 Voice System OS</span>
                  {voiceEngine === 'browser' && <CheckCircle2 size={14} className="text-emerald-400" />}
                </button>
              </div>
            </div>

            {/* Specific System Voice Selector Dropdown (When Available) */}
            {availableVoices.length > 0 && (
              <div className="mb-3 bg-slate-900/60 p-3 rounded-xl border border-slate-700/60">
                <label className="block text-xs text-slate-400 font-bold mb-1.5">Pilih Suara Spesifik Perangkat (Neural/Natural):</label>
                <select
                  value={selectedVoiceURI}
                  onChange={(e) => setSelectedVoiceURI(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-xs text-slate-200 focus:outline-none focus:border-amber-400"
                >
                  <option value="">-- Otomatis Pilih Suara Pria Natural Terbaik --</option>
                  {availableVoices
                    .filter(v => langMode === 'arab' ? v.lang.toLowerCase().includes('ar') : v.lang.toLowerCase().includes('id'))
                    .filter(isMaleVoice)
                    .map(v => (
                      <option key={v.voiceURI} value={v.voiceURI}>
                        👨 {v.name} ({v.lang})
                      </option>
                    ))}
                </select>
              </div>
            )}

            {/* Tempo & Pitch Control Sliders */}
            <div className="bg-slate-900/60 p-3 rounded-xl border border-slate-700/60 space-y-3">
              <div>
                <div className="flex justify-between text-xs text-slate-400 font-bold mb-1.5">
                  <span>Kecepatan Pembacaan AI:</span>
                  <span className="text-amber-400 font-mono">{speechRate}x</span>
                </div>
                <input
                  type="range"
                  min="0.6"
                  max="1.3"
                  step="0.05"
                  value={speechRate}
                  onChange={(e) => setSpeechRate(parseFloat(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-400 font-bold mb-1.5">
                  <span>Nada Suara / Pitch (Wibawa Humanis):</span>
                  <span className="text-emerald-400 font-mono">{speechPitch}x</span>
                </div>
                <input
                  type="range"
                  min="0.7"
                  max="1.3"
                  step="0.05"
                  value={speechPitch}
                  onChange={(e) => setSpeechPitch(parseFloat(e.target.value))}
                  className="w-full accent-emerald-400 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Box Opsi Format Redaksi */}
          <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-5 backdrop-blur-md">
            <h3 className="text-xs uppercase tracking-widest text-slate-400 font-extrabold mb-4 flex items-center gap-2">
              <FileText size={16} className="text-emerald-400" /> 3. Format Output Redaksi
            </h3>

            <div className="space-y-2">
              <button
                onClick={() => setOutputFormat('vo30')}
                className={`w-full text-left p-3 rounded-xl border text-xs font-bold flex items-center justify-between ${
                  outputFormat === 'vo30'
                    ? 'bg-emerald-600/30 border-emerald-400 text-emerald-300'
                    : 'bg-slate-900/60 border-slate-700 text-slate-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Video size={16} /> Script VO Video (Reels/Shorts 30s)
                </div>
                {outputFormat === 'vo30' && <CheckCircle2 size={16} />}
              </button>

              <button
                onClick={() => setOutputFormat('wa')}
                className={`w-full text-left p-3 rounded-xl border text-xs font-bold flex items-center justify-between ${
                  outputFormat === 'wa'
                    ? 'bg-emerald-600/30 border-emerald-400 text-emerald-300'
                    : 'bg-slate-900/60 border-slate-700 text-slate-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  <MessageSquare size={16} /> Teks Broadcast WhatsApp
                </div>
                {outputFormat === 'wa' && <CheckCircle2 size={16} />}
              </button>
            </div>
          </div>

        </div>

        {/* Right Column: Interactive Studio & Preview */}
        <div className="lg:col-span-8 space-y-6">

          {/* Main Display Studio Card */}
          <div className="bg-slate-800/90 border border-slate-700 rounded-3xl p-6 shadow-2xl backdrop-blur-md relative">
            
            {/* Header Display */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-6 border-b border-slate-700/80">
              <div>
                <span className="text-xs text-amber-400 font-extrabold uppercase tracking-wider">{activeTemplate.category}</span>
                <h2 className="text-xl md:text-2xl font-bold text-white mt-0.5">{activeTemplate.titleIndo}</h2>
                <p className="text-xs text-emerald-400 font-serif text-right dir-rtl mt-1">{activeTemplate.titleArab}</p>
              </div>

              {/* Action Toolbar */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handlePlaySpeech}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all shadow-md ${
                    isPlayingAudio
                      ? 'bg-rose-600 hover:bg-rose-700 text-white animate-pulse'
                      : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-950/40'
                  }`}
                >
                  {isPlayingAudio ? (
                    <>
                      <Square size={14} className="fill-current text-white" />
                      <span>Hentikan Suara</span>
                    </>
                  ) : (
                    <>
                      <Play size={14} className="fill-current text-slate-950" />
                      <span>Dengarkan Voice AI</span>
                    </>
                  )}
                </button>

                <button
                  onClick={handleDownloadGeneratedAudio}
                  disabled={isGeneratingAudioFile}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 shadow-lg shadow-indigo-950/40 disabled:opacity-50"
                >
                  {isGeneratingAudioFile ? <RefreshCw className="animate-spin" size={14} /> : <Download size={14} />}
                  {isGeneratingAudioFile ? 'Generating Audio...' : '📥 Unduh File Audio (.mp3)'}
                </button>

                <button
                  onClick={() => setShowTeleprompter(true)}
                  className="bg-slate-700 hover:bg-slate-600 text-slate-200 px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border border-slate-600"
                >
                  <Maximize2 size={14} /> Teleprompter
                </button>
              </div>
            </div>

            {/* Display Text Content Area */}
            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 md:p-6 mb-6 font-mono text-sm leading-relaxed text-slate-200 relative group">
              <pre className="whitespace-pre-wrap font-sans">{getActiveText()}</pre>

              <button
                onClick={() => handleCopyText(getActiveText())}
                className="absolute top-4 right-4 bg-slate-800 hover:bg-slate-700 text-emerald-400 border border-slate-700 p-2 rounded-xl text-xs font-bold flex items-center gap-1 shadow-lg transition-all"
                title="Salin Teks"
              >
                <Copy size={14} /> Salin
              </button>
            </div>

            {/* Visual Cues Timeline Table (For VO Script Format) */}
            {outputFormat === 'vo30' && (
              <div className="mb-6 bg-slate-900/80 rounded-2xl p-4 border border-slate-700/80">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-400 mb-3 flex items-center gap-2">
                  <Video size={14} /> Timeline Visual Cue Video (Tanpa Makhluk Bernyawa)
                </h4>
                <div className="space-y-2 text-xs">
                  {activeTemplate.visualCues.map((cue, idx) => (
                    <div key={idx} className="flex items-center gap-3 p-2 rounded-lg bg-slate-950/60 border border-slate-800/60 text-slate-300">
                      <span className="text-amber-400 font-mono font-bold">•</span>
                      <span>{cue}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Audio Recorder Studio */}
            <div className="bg-gradient-to-r from-slate-900 via-emerald-950/40 to-slate-900 border border-emerald-500/20 rounded-2xl p-5 mb-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h4 className="text-sm font-bold text-white flex items-center gap-2">
                    <Mic className="text-rose-400" size={16} /> Direct Audio Recorder (Rekam Suara Ustadz)
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">Rekam suara langsung dari mikrofon HP/Laptop dan unduh file audio hasil rekaman.</p>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={handleToggleRecord}
                    className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
                      isRecording
                        ? 'bg-rose-600 hover:bg-rose-700 text-white animate-bounce'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    }`}
                  >
                    <Mic size={14} />
                    {isRecording ? '⏹ Stop Rekaman' : '🎙️ Mulai Rekam Audio'}
                  </button>

                  {audioBlobUrl && (
                    <a
                      href={audioBlobUrl}
                      download={`Rekaman_VO_${activeTemplate.id}.webm`}
                      className="bg-amber-500 hover:bg-amber-400 text-slate-950 px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5"
                    >
                      <Download size={14} /> Unduh Audio (.webm)
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Syar'i Video Animation Generator Canvas Section */}
            <div className="bg-slate-900 border border-slate-700/80 rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                <div>
                  <h4 className="text-sm font-bold text-white flex items-center gap-2">
                    <Sparkles className="text-amber-400" size={16} /> Generator Video Animasi Kinetik Syar'i
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">Hasilkan preview gambar/video animasi pengumuman (Tanpa Makhluk Bernyawa) dalam format 9:16 Shorts/Reels.</p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="bg-slate-950 p-1 rounded-xl border border-slate-800 flex items-center text-xs">
                    <button
                      onClick={() => setVideoExportFormat('mp4')}
                      className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                        videoExportFormat === 'mp4' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      MP4
                    </button>
                    <button
                      onClick={() => setVideoExportFormat('webm')}
                      className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                        videoExportFormat === 'webm' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      WebM
                    </button>
                  </div>

                  <button
                    onClick={handleGenerateVideoAnimation}
                    disabled={isGeneratingVideo}
                    className="bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold px-5 py-2.5 rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-amber-950/40 disabled:opacity-50"
                  >
                    {isGeneratingVideo ? <RefreshCw className="animate-spin" size={14} /> : <Video size={14} />}
                    {isGeneratingVideo ? `Merekam Video (${videoProgress}%)...` : `🎬 Rekam & Export Video (.${videoExportFormat.toUpperCase()})`}
                  </button>
                </div>
              </div>

              {/* Hidden HTML Canvas element for rendering */}
              <div className="flex justify-center bg-slate-950 p-4 rounded-xl border border-slate-800">
                <canvas
                  ref={canvasRef}
                  className="w-[200px] h-[355px] rounded-lg border border-amber-500/30 shadow-2xl object-contain bg-slate-900"
                />
              </div>

              {/* Cloudinary Upload Status & Link Card */}
              {isUploadingCloudinary && (
                <div className="mt-4 bg-sky-950/40 border border-sky-500/30 p-4 rounded-xl text-xs text-sky-300 flex items-center justify-between animate-pulse">
                  <div className="flex items-center gap-2">
                    <RefreshCw size={14} className="animate-spin text-sky-400" />
                    <span>Mengunggah video ke Cloudinary (<strong className="text-white font-mono">bqd9a4h4</strong>)...</span>
                  </div>
                </div>
              )}

              {cloudinaryUrl && !isUploadingCloudinary && (
                <div className="mt-4 bg-gradient-to-r from-slate-950 via-sky-950/40 to-slate-950 border border-sky-500/40 p-4 rounded-2xl text-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sky-400 font-extrabold flex items-center gap-1.5 uppercase tracking-wider">
                      ☁️ Video Ter-host di Cloudinary
                    </span>
                    <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded text-[10px] font-bold">
                      Aktif & Online
                    </span>
                  </div>

                  <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800 flex items-center justify-between font-mono text-[11px] text-slate-300">
                    <span className="truncate max-w-[360px] md:max-w-[500px] text-sky-300">{cloudinaryUrl}</span>
                    <button
                      onClick={() => handleCopyText(cloudinaryUrl)}
                      className="bg-sky-600 hover:bg-sky-500 text-white font-bold px-3 py-1 rounded-lg flex items-center gap-1 shrink-0 ml-2"
                    >
                      <Copy size={12} /> Salin Link
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <a
                      href={cloudinaryUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-slate-800 hover:bg-slate-700 text-sky-300 border border-sky-500/30 px-3.5 py-1.5 rounded-xl font-bold flex items-center gap-1.5"
                    >
                      <Globe size={13} /> Buka Video
                    </a>

                    <button
                      onClick={() => {
                        const waText = `${getActiveText()}\n\n🎬 *Link Video Animasi:* ${cloudinaryUrl}`;
                        window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(waText)}`, '_blank');
                      }}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-1.5 rounded-xl flex items-center gap-1.5 shadow"
                    >
                      <Share2 size={13} /> 📲 Kirim WA + Link Video Cloudinary
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Action Footer */}
            <div className="mt-8 pt-6 border-t border-slate-700/80 flex flex-wrap items-center justify-between gap-4">
              <button
                onClick={handleOpenWhatsApp}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-6 py-3 rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-emerald-950/50"
              >
                <Share2 size={16} /> 📲 Bagikan Langsung ke WhatsApp Wali Santri
              </button>

              <button
                onClick={() => window.print()}
                className="bg-slate-700 hover:bg-slate-600 text-slate-200 font-bold px-5 py-3 rounded-xl text-xs flex items-center gap-2 border border-slate-600"
              >
                <Printer size={16} /> Cetak / Simpan PDF
              </button>
            </div>

          </div>

        </div>

      </div>

      {/* Teleprompter Fullscreen Modal */}
      {showTeleprompter && (
        <div className="fixed inset-0 z-50 bg-slate-950 text-slate-100 flex flex-col p-6 font-sans">
          {/* Teleprompter Header Controls */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <div className="flex items-center gap-3">
              <span className="bg-rose-600 text-white text-xs px-3 py-1 rounded-full font-bold uppercase tracking-wider animate-pulse">
                MODE TELEPROMPTER
              </span>
              <span className="text-sm font-bold text-slate-300">{activeTemplate.titleIndo}</span>
            </div>

            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 bg-slate-900 border border-slate-700 px-3 py-1.5 rounded-xl text-xs">
                <span className="text-slate-400 font-bold">Kecepatan Gulir:</span>
                <input
                  type="range"
                  min="1"
                  max="6"
                  value={teleScrollSpeed}
                  onChange={(e) => setTeleScrollSpeed(parseInt(e.target.value))}
                  className="accent-emerald-400 cursor-pointer"
                />
              </div>

              <button
                onClick={() => setIsTeleScrolling(!isTeleScrolling)}
                className="bg-slate-800 hover:bg-slate-700 text-amber-400 px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 border border-slate-700"
              >
                {isTeleScrolling ? <Pause size={14} /> : <Play size={14} />}
                {isTeleScrolling ? 'Pause Scroll' : 'Play Scroll'}
              </button>

              <button
                onClick={() => setShowTeleprompter(false)}
                className="bg-rose-600/30 border border-rose-500/50 hover:bg-rose-600 text-white px-4 py-2 rounded-xl text-xs font-bold"
              >
                Tutup (Esc)
              </button>
            </div>
          </div>

          {/* Teleprompter Text Display Area */}
          <div
            ref={teleprompterRef}
            className="flex-1 overflow-y-auto py-16 px-8 md:px-24 space-y-12 text-center text-3xl md:text-5xl font-extrabold leading-relaxed text-amber-300 selection:bg-emerald-600"
          >
            <p className="text-slate-500 text-sm uppercase tracking-widest">[ MULAI MEMBACA NASKAH HARAPAN DI BAWAH INI ]</p>
            <p className="dir-rtl font-serif text-emerald-400">{activeTemplate.vo30sArab}</p>
            <p className="text-white">{activeTemplate.vo30sIndo}</p>
            <p className="text-slate-500 text-sm uppercase tracking-widest">[ SELESAI ]</p>
          </div>
        </div>
      )}

    </div>
  );
}
