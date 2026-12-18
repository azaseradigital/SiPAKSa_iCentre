// shared.ts - Constants and Helpers
import { Camera, LogIn, LogOut, Plus, Download, MessageCircle, Navigation, Bell, Trash2, Pencil, X, Check, Users } from "lucide-react";

export const G="#104E2D",GL="#E1F2E8",A="#E38E00",BG="#F4F8F6",CARD="#FFFFFF";
export const TEXT="#0D1A0D",MUTED="#526652",BORDER="#C9E0D0";
export const DANGER="#D62B2B",WARN="#CC7000",OK="#0F9142";
export const CAT={ringan:"#2563EB",sedang:"#D97706",berat:"#DC2626"};
export const GLASS="rgba(255,255,255,0.7)";
export const SHADOW="0 8px 24px rgba(16,78,45,0.06)";

export let APP_PIN="1234";
export let APP_H_ADJ=0; // Tambahan Koreksi Hijriah (+1, -1, dst)

export const haversine = (la1: number, lo1: number, la2: number, lo2: number) => {
  const R = 6371000, f1 = la1 * Math.PI / 180, f2 = la2 * Math.PI / 180;
  const df = (la2 - la1) * Math.PI / 180, dl = (lo2 - lo1) * Math.PI / 180;
  const a = Math.sin(df / 2) ** 2 + Math.cos(f1) * Math.cos(f2) * Math.sin(dl / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

export const getLogicalDate = () => {
  const d = new Date();
  if (d.getHours() >= 18) {
    d.setDate(d.getDate() + 1);
  }
  return d;
};

/**
 * Kunci tanggal `yyyy-MM-dd` menurut kalender lokal. `Date.toISOString()` memakai
 * UTC sehingga kegiatan sebelum 07:00 WIB (mis. piket subuh) dapat tercatat pada
 * hari sebelumnya. Semua penulis/pembaca kehadiran memakai fungsi ini agar kunci
 * barisnya seragam.
 */
export const dateKeyLokal = (d: Date = new Date()) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

/** Kunci hari logika (bergeser setelah 18:00) dalam bentuk `yyyy-MM-dd` lokal. */
export const getLogicalDateKey = () => dateKeyLokal(getLogicalDate());

export const getHijri = (date = new Date()) => {
  try {
    const parts = new Intl.DateTimeFormat('id-ID-u-ca-islamic-nu-latn', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric'
    }).formatToParts(date);
    let day = 1, month = 1, year = 1447;
    parts.forEach(p => {
      if (p.type === 'day') day = parseInt(p.value);
      if (p.type === 'month') month = parseInt(p.value);
      if (p.type === 'year') year = parseInt(p.value);
    });
    const hijriMonths = ["", "Muharram", "Safar", "Rabiul Awal", "Rabiul Akhir", "Jumadil Awal", "Jumadil Akhir", "Rajab", "Sya'ban", "Ramadhan", "Syawal", "Dzulqa'dah", "Dzulhijjah"];
    return `${day} ${hijriMonths[month] || month} ${year} H`;
  } catch(e) {
    return "Tgl Hijriah Error";
  }
};

export const getDayName = (date = new Date()) => {
  const dRaw = date.toLocaleDateString('id-ID', {weekday: 'long'});
  return dRaw.replace(/minggu/i, "Ahad");
};

export const getFullDate = (date = new Date()) => {
  const dName = getDayName(date);
  return `${dName}, ${date.getDate()} ${date.toLocaleDateString('id-ID', {month: 'short'})} ${date.getFullYear()}`;
};

// Default constants using logical date (Past 18:00 = Tomorrow)
const logicalNow = getLogicalDate();
export const TODAY = getFullDate(logicalNow);
export const TODAY_H = getHijri(logicalNow); 
export const TODAY_DAY = getDayName(logicalNow);

export const HARI_LIST=["Ahad","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];
export const DAY=["Ahad","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];
export const MON=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];

export const safeStorage = {
  get: async (key: string) => {
    try {
      if (typeof window !== 'undefined' && (window as any).storage) return await (window as any).storage.get(key);
      return { value: localStorage.getItem(key) };
    } catch (e) { return { value: null }; }
  },
  set: async (key: string, val: string) => {
    try {
      if (typeof window !== 'undefined' && (window as any).storage) return await (window as any).storage.set(key, val);
      localStorage.setItem(key, val);
    } catch (e) {}
  }
};

export const fmt=(d: Date)=>`${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;

export const LOCATIONS = [
  { name: "Ponpes IC At Tauhid", lat: -2.1215256, lng: 106.0636576 },
  { name: "SDITA", lat: -2.0926574, lng: 106.1035186 },
];
export let PONDOK_IDX = 0; // 0: Ikhwan, 1: SDITA
export let PONDOK = LOCATIONS[0]; 
export let MAX_DIST=100;

// Whitelist Guru (Deprecated - replaced by database-driven rules)
export const SDITA_WHITELIST: string[] = [];


export const PRAYER_MAP=[
  {key:"Fajr",  name:"Subuh",  ar:"الصبح", icon:"🌙"},
  {key:"Dhuhr", name:"Dzuhur", ar:"الظهر", icon:"☀️"},
  {key:"Asr",   name:"Ashar",  ar:"العصر", icon:"🌤️"},
  {key:"Maghrib",name:"Maghrib",ar:"المغرب",icon:"🌅"},
  {key:"Isha",  name:"Isya",   ar:"العشاء",icon:"🌃"},
];

export const WMO:Record<number,string>={0:"Cerah ☀️",1:"Hampir Cerah 🌤️",2:"Berawan Sebagian ⛅",3:"Mendung ☁️",45:"Berkabut 🌫️",48:"Kabut Beku 🌫️",51:"Gerimis Ringan 🌦️",53:"Gerimis 🌦️",55:"Gerimis Lebat 🌧️",61:"Hujan Ringan 🌧️",63:"Hujan 🌧️",65:"Hujan Lebat 🌧️",80:"Hujan Lokal 🌦️",81:"Hujan Deras Lokal 🌧️",82:"Hujan Sangat Deras ⛈️",95:"Badai Petir ⛈️",96:"Badai + Hujan Es ⛈️",99:"Badai Hebat ⛈️"};

export const AREAS = [
  {id:1,name:"Asrama",icon:"🏠",items:['Kebersihan kamar mandi', 'Kebersihan lantai asrama', 'Tempat sampah dikosongkan', 'Sepatu tersusun rapi', 'Tidak ada barang berserakan'], notes: [], ket: "", reportedBy: null, reportedAt: null, results: {}},
  {id:2,name:"Halaman Depan",icon:"🌿",items:["Bebas Sampah","Sudah Disapu","Tanaman Rapi"], notes: [], ket: "", reportedBy: null, reportedAt: null, results: {}},
  {id:3,name:"Halaman Belakang",icon:"🌳",items:["Bebas Sampah","Sudah Disapu","Drainase Lancar"], notes: [], ket: "", reportedBy: null, reportedAt: null, results: {}},
  {id:4,name:"WC Kelas",icon:"🚿",items:["Lantai Kering","Air Lancar","Tidak Bau","Sabun Ada"], type: 'daily', notes: [], ket: "", reportedBy: null, reportedAt: null, results: {}},
  {id:20, name: "Kelas 7A", icon: "🏫", type: 'kbm', items: ["Piket dilaksanakan", "Lantai & Meja Rapi", "Papan Tulis Bersih", "Sampah Terbuang", "Rak Sepatu Rapi", "Teras Kelas Bersih"], notes: [], ket: "", reportedBy: null, reportedAt: null, results: {}},
  {id:21, name: "Kelas 7B", icon: "🏫", type: 'kbm', items: ["Piket dilaksanakan", "Lantai & Meja Rapi", "Papan Tulis Bersih", "Sampah Terbuang", "Rak Sepatu Rapi", "Teras Kelas Bersih"], notes: [], ket: "", reportedBy: null, reportedAt: null, results: {}},
  {id:220, name: "Kelas 7C", icon: "🏫", type: 'kbm', items: ["Piket dilaksanakan", "Lantai & Meja Rapi", "Papan Tulis Bersih", "Sampah Terbuang", "Rak Sepatu Rapi", "Teras Kelas Bersih"], notes: [], ket: "", reportedBy: null, reportedAt: null, results: {}},
  {id:221, name: "Kelas 7D", icon: "🏫", type: 'kbm', items: ["Piket dilaksanakan", "Lantai & Meja Rapi", "Papan Tulis Bersih", "Sampah Terbuang", "Rak Sepatu Rapi", "Teras Kelas Bersih"], notes: [], ket: "", reportedBy: null, reportedAt: null, results: {}},
  {id:23, name: "Kelas 8A", icon: "🏫", type: 'kbm', items: ["Piket dilaksanakan", "Lantai & Meja Rapi", "Papan Tulis Bersih", "Sampah Terbuang", "Rak Sepatu Rapi", "Teras Kelas Bersih"], notes: [], ket: "", reportedBy: null, reportedAt: null, results: {}},
  {id:24, name: "Kelas 8B", icon: "🏫", type: 'kbm', items: ["Piket dilaksanakan", "Lantai & Meja Rapi", "Papan Tulis Bersih", "Sampah Terbuang", "Rak Sepatu Rapi", "Teras Kelas Bersih"], notes: [], ket: "", reportedBy: null, reportedAt: null, results: {}},
  {id:240, name: "Kelas 8C", icon: "🏫", type: 'kbm', items: ["Piket dilaksanakan", "Lantai & Meja Rapi", "Papan Tulis Bersih", "Sampah Terbuang", "Rak Sepatu Rapi", "Teras Kelas Bersih"], notes: [], ket: "", reportedBy: null, reportedAt: null, results: {}},
  {id:25, name: "Kelas 9A", icon: "🏫", type: 'kbm', items: ["Piket dilaksanakan", "Lantai & Meja Rapi", "Papan Tulis Bersih", "Sampah Terbuang", "Rak Sepatu Rapi", "Teras Kelas Bersih"], notes: [], ket: "", reportedBy: null, reportedAt: null, results: {}},
  {id:26, name: "Kelas 9B", icon: "🏫", type: 'kbm', items: ["Piket dilaksanakan", "Lantai & Meja Rapi", "Papan Tulis Bersih", "Sampah Terbuang", "Rak Sepatu Rapi", "Teras Kelas Bersih"], notes: [], ket: "", reportedBy: null, reportedAt: null, results: {}},
  {id:260, name: "Kelas 9C", icon: "🏫", type: 'kbm', items: ["Piket dilaksanakan", "Lantai & Meja Rapi", "Papan Tulis Bersih", "Sampah Terbuang", "Rak Sepatu Rapi", "Teras Kelas Bersih"], notes: [], ket: "", reportedBy: null, reportedAt: null, results: {}},
  {id:27, name: "Kelas 10A", icon: "🏫", type: 'kbm', items: ["Piket dilaksanakan", "Lantai & Meja Rapi", "Papan Tulis Bersih", "Sampah Terbuang", "Rak Sepatu Rapi", "Teras Kelas Bersih"], notes: [], ket: "", reportedBy: null, reportedAt: null, results: {}},
  {id:28, name: "Kelas 10B", icon: "🏫", type: 'kbm', items: ["Piket dilaksanakan", "Lantai & Meja Rapi", "Papan Tulis Bersih", "Sampah Terbuang", "Rak Sepatu Rapi", "Teras Kelas Bersih"], notes: [], ket: "", reportedBy: null, reportedAt: null, results: {}},
  {id:29, name: "Kelas 11A", icon: "🎓", type: 'kbm', items: ["Piket dilaksanakan", "Lantai & Meja Rapi", "Papan Tulis Bersih", "Sampah Terbuang", "Rak Sepatu Rapi", "Teras Kelas Bersih"], notes: [], ket: "", reportedBy: null, reportedAt: null, results: {}},
  {id:30, name: "Kelas 12A", icon: "🎓", type: 'kbm', items: ["Piket dilaksanakan", "Lantai & Meja Rapi", "Papan Tulis Bersih", "Sampah Terbuang", "Rak Sepatu Rapi", "Teras Kelas Bersih"], notes: [], ket: "", reportedBy: null, reportedAt: null, results: {}},
  {id:31, name: "Kelas MTA 1", icon: "🎓", type: 'kbm', items: ["Piket dilaksanakan", "Lantai & Meja Rapi", "Papan Tulis Bersih", "Sampah Terbuang", "Rak Sepatu Rapi", "Teras Kelas Bersih"], notes: [], ket: "", reportedBy: null, reportedAt: null, results: {}},
  {id:320, name: "Kelas MTA 2", icon: "🎓", type: 'kbm', items: ["Piket dilaksanakan", "Lantai & Meja Rapi", "Papan Tulis Bersih", "Sampah Terbuang", "Rak Sepatu Rapi", "Teras Kelas Bersih"], notes: [], ket: "", reportedBy: null, reportedAt: null, results: {}},
  {id:5,name:"Jemuran",icon:"👕",items:["Area Rapi","Tali Oke","Bebas Sampah"], notes: [], ket: "", reportedBy: null, reportedAt: null, results: {}},
  {id:6,name:"WC Asrama",icon:"🚿",items:["Lantai Kering","Air Lancar","Tidak Bau","Sabun Ada"], notes: [], ket: "", reportedBy: null, reportedAt: null, results: {}},
  {id:7,name:"WC Masjid",icon:"🕌",items:["Lantai Kering","Air Lancar","Tidak Bau","Sabun Ada"], notes: [], ket: "", reportedBy: null, reportedAt: null, results: {}},
  {id:8,name:"Temuan Kerusakan Fasilitas",icon:"🛠️",items:["Pintu/Jendela","Lampu/Listrik","Kran/Air","Plafon/Atap","Lain-lain"], notes: [], ket: "", reportedBy: null, reportedAt: null, results: {}},
];

export const ASRAMA_LIST = [
  {id: "ALI", name: "Asrama Ali", icon: "🏠", musyrif: "Davin"},
  {id: "UMAR", name: "Asrama Umar", icon: "🏠", musyrif: "Ustadz Ibrohim"},
  {id: "ZAID", name: "Asrama Zaid", icon: "🏠", musyrif: "Subhi"},
  {id: "SAID", name: "Asrama Said", icon: "🏠", musyrif: "Ustadz Wahyudi"},
  {id: "SAAD", name: "Asrama Sa'ad", icon: "🏠", musyrif: "Dzaky Akmal"},
  {id: "ABU_BAKAR", name: "Asrama Abu Bakar", icon: "🏠", musyrif: "Ustadz Wahyudi Abu Amr"},
  {id: "UTSMAN", name: "Asrama Utsman", icon: "🏠", musyrif: "Imam"}
];

export const MUROQOBAH_CATS = [
  {
    id: 'sore_maghrib', name: 'Kegiatan Sore & Maghrib', icon: '🌅', color: '#F59E0B',
    items: [
      'Membangunkan santri tidur siang',
      'Mengawasi kegiatan main sore',
      'Mengawasi mandi sore',
      'Mengawasi sholat maghrib',
      "Membimbing halaqoh/kegiatan bahasa ba'da maghrib"
    ]
  },
  {
    id: 'malam_istirahat', name: 'Kegiatan Malam & Istirahat', icon: '🌙', color: '#6366F1',
    items: [
      'Mengawasi makan malam',
      'Mendampingi belajar malam',
      'Memberikan bimbingan dan motivasi sebelum istirahat',
      'Mengawasi persiapan istirahat',
      'Memeriksa keadaan sekitar kamar sambil mengabsen',
      'Mematikan lampu kamar',
      'Memastikan kelengkapan peralatan asrama'
    ]
  },
  {
    id: 'subuh_pagi', name: 'Kegiatan Subuh & Pagi', icon: '☀️', color: '#10B981',
    items: [
      'Membangunkan santri qiyamul lail',
      'Membangunkan santri untuk sahur puasa sunnah Kamis',
      'Membangunkan santri untuk sholat subuh',
      'Memastikan santri sudah ke masjid seluruhnya',
      'Membimbing halaqoh tahfidz shubuh',
      'Mengawasi sarapan santri',
      'Mengawasi piket santri',
      'Mengawasi mandi santri',
      'Memastikan semua santri berangkat untuk KBM'
    ]
  }
];

export const INIT_VIO: any[] = [];
export const VIO_CHART=[{d:"Sen",r:0,s:0,b:0},{d:"Sel",r:0,s:0,b:0},{d:"Rab",r:0,s:0,b:0},{d:"Kam",r:0,s:0,b:0},{d:"Jum",r:0,s:0,b:0},{d:"Sab",r:0,s:0,b:0},{d:"Ahd",r:0,s:0,b:0}];
export const PIE_DATA=[{name:"Ringan",value:0,color:CAT.ringan},{name:"Sedang",value:0,color:CAT.sedang},{name:"Berat",value:0,color:CAT.berat}];

export const INIT_JADWAL: any[] = [];

export async function loadSettings() {
  const r = await safeStorage.get("icentre-cfg");
  if (r && r.value) {
    try {
      const c = JSON.parse(r.value);
      if (c.lat && c.lng) { PONDOK.lat = c.lat; PONDOK.lng = c.lng; }
      if (c.dist) MAX_DIST = c.dist;
      if (c.pin) APP_PIN = c.pin;
      if (c.hAdj !== undefined) APP_H_ADJ = c.hAdj;
      if (c.pondokIdx !== undefined) {
          PONDOK_IDX = c.pondokIdx;
          PONDOK = LOCATIONS[PONDOK_IDX];
      }
    } catch(e) {}
  }
}
export async function saveSettings(lat: number, lng: number, dist: number, pin: string, hAdj: number = 0, pIdx: number = 0) {
  PONDOK_IDX = pIdx; PONDOK = LOCATIONS[pIdx];
  MAX_DIST = dist; APP_PIN = pin; APP_H_ADJ = hAdj;
  await safeStorage.set("icentre-cfg", JSON.stringify({lat, lng, dist, pin, hAdj, pondokIdx: pIdx}));
}
export async function wipeData() {
  await safeStorage.set("icentre-jadwal", "[]");
  await safeStorage.set("icentre-absensi", "{}");
  await safeStorage.set("icentre-cfg", "");
  window.location.reload();
}

export async function fetchAladhan(lat: number, lng: number){
  const ts=Math.floor(Date.now()/1000);
  const r=await fetch(`https://api.aladhan.com/v1/timings/${ts}?latitude=${lat}&longitude=${lng}&method=20`);
  return (await r.json()).data.timings;
}
export async function fetchWeather(lat: number, lng: number){
  const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weathercode,precipitation_probability&timezone=Asia%2FJakarta`);
  return (await r.json()).current;
}

// Styles
export const cardStyle: React.CSSProperties={
  background:CARD,borderRadius:24,padding:"20px 18px",marginBottom:16,
  boxShadow:"0 10px 30px rgba(16,78,45,0.04), 0 4px 10px rgba(0,0,0,0.01)",
  border:`1.5px solid ${BORDER}44`,position:"relative",overflow:"hidden"
};

export const btnStyle=(bg=G,fg="#fff",p="12px 20px"): React.CSSProperties=>({
  background:bg,color:fg,border:"none",borderRadius:14,padding:p,fontFamily:"inherit",
  fontWeight:700,fontSize:14,cursor:"pointer",display:"flex",alignItems:"center",gap:8,
  justifyContent:"center",boxShadow:"0 4px 12px "+bg+"22",transition:"all .2s linear"
});

export const badgeStyle=(c="#3B82F6"): React.CSSProperties=>({
  background:c+"15",color:c,borderRadius:20,padding:"4px 10px",fontSize:10,fontWeight:800,
  display:"inline-block",textTransform:"uppercase",letterSpacing:0.3
});

export const inpStyle: React.CSSProperties={
  width:"100%",border:`1.5px solid ${BORDER}`,borderRadius:12,padding:"11px 15px",
  fontFamily:"inherit",fontSize:14,outline:"none",boxSizing:"border-box",background:"#FFFFFF"
};

export const lblStyle: React.CSSProperties={
  fontSize:11,fontWeight:700,color:MUTED,marginBottom:6,display:"block",textTransform:"uppercase",letterSpacing:0.4
};

export const rowStyle: React.CSSProperties={display:"flex",alignItems:"center",gap:10};
export const sbStyle: React.CSSProperties={display:"flex",alignItems:"center",justifyContent:"space-between"};
