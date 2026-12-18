// Buku Pedoman kini disimpan di Cloudflare D1 lewat rute /api/docs (app_documents).
// 'pedoman' tidak punya tabel khusus, jadi koleksi dokumen generik inilah rumahnya:
//   docs:pedoman/pesantren       -> nama pesantren
//   docs:pedoman/subtitle        -> subtitle
//   docs:pedoman/visi            -> visi
//   docs:pedoman/bab             -> seluruh daftar bab + pasal (array, urutan terjaga)
// Akar 'pedoman' sengaja dipecah per anak karena shim menolak set() pada path satu
// segmen, dan karena membaca root lewat get(ref('pedoman')) tetap menghasilkan bentuk
// PedomanData yang sama seperti node RTDB dahulu.
import { ref, get, update, onValue } from '@/services/d1/rtdbShim';
import { docsApi } from '@/services/d1/docStore';

export interface Pasal {
  id: string;
  judul: string;
  isi: string[];
}

export interface Bab {
  id: string;
  nomor: string;
  judul: string;
  icon?: any; // We'll handle icons dynamically or via a mapping
  color: string;
  pasal: Pasal[];
}

export interface PedomanData {
  pesantren: string;
  subtitle: string;
  visi: string;
  bab: Bab[];
}

export interface VioTypeParsed {
  id: string;
  name: string;
  points: number;
  kat: string;
  category?: string;
  isKebaikan?: boolean;
}

export interface SanksiParsed {
  kat: string;
  icon: string;
  items: string[];
}

export interface SanctionStage {
  minPoints: number;
  maxPoints: number;
  description: string;
}

export const defaultPedomanData: PedomanData = {
  pesantren: "Ponpes IC-At Tauhid",
  subtitle: "Buku Pedoman Santri",
  visi: "Menjadi sekolah yang mencetak generasi penghafal Al-Qur'an, berilmu, beriman, beramal dan berakhlak sesuai manhaj Ahlus Sunnah Wal Jama'ah.",
  bab: [
    {
      id: "bab1",
      nomor: "I",
      judul: "Muqaddimah",
      icon: "📜",
      color: "#1B4332",
      pasal: [
        {
          id: "bab1-p1",
          judul: "Pengertian Buku Panduan Santri",
          isi: [
            "Buku tata tertib mencakup tata tertib dan kedisiplinan serta aturan-aturan tentang hak dan kewajiban, pelanggaran, dan sanksi bagi santri/santriwati Ponpes At-Tauhid selama mereka menjadi siswa.",
            "Yang disebut dengan santri/wati adalah peserta didik yang tercatat dalam Buku Induk Lembaga-lembaga di bawah naungan Ponpes At Tauhid yaitu SMPITA, SMAITA and MTA At Tauhid.",
            "Pihak yang berwenang/terkait adalah pihak yang menurut aturan berlaku mempunyai hak untuk menetapkan and memberikan sanksi terhadap tata tertib yang telah ditetapkan oleh Ponpes At Tauhid."
          ]
        },
        {
          id: "bab1-p2",
          judul: "Tujuan and Fungsi Buku Pedoman",
          isi: [
            "Tujuan buku tata tertib adalah memaksimalkan pencapaian suasana pendidikan yang kondusif bagi santri/santriwati selama di Ponpes At-Tauhid.",
            "Fungsi: (a) Menjadi acuan tentang tata tertib, hak, kewajiban, pelanggaran, and sanksi. (b) Membantu menegakkan peraturan and ketertiban. (c) Menjadi acuan dalam penilaian sikap and akhlak (suluk), pertimbangan keikutsertaan imtihan and pengisian raport."
          ]
        }
      ]
    },
    {
      id: "bab2",
      nomor: "II",
      judul: "Hak and Kewajiban Santri",
      icon: "⚖️",
      color: "#1B4332",
      pasal: [
        {
          id: "bab2-p1",
          judul: "Hak Santri",
          isi: [
            "Memperoleh pendidikan, pengajaran, bimbingan, and pengarahan dari guru sesuai bakat, minat, and potensi.",
            "Memperoleh pelayanan dalam bidang akademik, administrasi, kesiswaan, kesehatan and hal-hal pokok keseharian.",
            "Memanfaatkan fasilitas pesantren dalam rangka kegiatan pembelajaran.",
            "Mengikuti kegiatan yang diselenggarakan pesantren sesuai tingkatan.",
            "Melapor kepada guru yang berwenang apabila merasa tidak nyaman and aman.",
            "Memperoleh penghargaan atas prestasi yang diraih.",
            "Mendapatkan izin keluar pesantren untuk keperluan pribadi dengan seizin pihak berwenang.",
            "Mendapatkan pembelaan apabila terjadi penanganan pelanggaran di luar prosedur."
          ]
        },
        {
          id: "bab2-p2a",
          judul: "Kewajiban Umum",
          isi: [
            "Menjunjung tinggi agama Islam and berakhlak mulia.",
            "Menjaga and memelihara nama baik Ponpes At Tauhid.",
            "Mematuhi peraturan and tata tertib yang telah dibuat.",
            "Mematuhi jadwal kegiatan yang telah ditetapkan.",
            "Menjaga barang inventaris pesantren — jika rusak/hilang karena kelalaian, menjadi tanggung jawab santri.",
            "Menghormati and bersikap sopan terhadap seluruh civitas pesantren.",
            "Menjaga keamanan, kebersihan, and ketertiban pesantren.",
            "Menegakkan amar ma'ruf nahi mungkar and saling menasehati.",
            "Melaporkan pelanggaran kepada pihak berwenang dengan jujur.",
            "Berlaku amanah, jujur, sopan and tolong-menolong."
          ]
        },
        {
          id: "bab2-p2b",
          judul: "Kewajiban Khusus — Saat KBM",
          isi: [
            "Mentaati peraturan sesuai yang ditetapkan lembaga masing-masing.",
            "Menghormati and bersikap baik terhadap asatidz/ah.",
            "Bertanya dengan bahasa yang baik and sopan.",
            "Menjaga keamanan, kenyamanan, kebersihan, kerapian, and ketertiban kelas.",
            "Masuk kelas sesuai waktu yang ditetapkan.",
            "Meminta izin kepada guru piket saat terlambat masuk.",
            "Menggunakan waktu istirahat dengan sebaik-baiknya — tidak diperkenankan masuk asrama.",
            "Meminta izin kepada guru mata pelajaran jika akan keluar dari kelas."
          ]
        }
      ]
    },
    {
      id: "bab3",
      nomor: "III",
      judul: "Peraturan and Tata Tertib",
      icon: "📋",
      color: "#1B4332",
      pasal: [
        {
          id: "bab3-nonasrama",
          judul: "Santri Non-Asrama",
          isi: [
            "Seluruh santri/santriwati harus tinggal di ma'had atau asrama yang ditentukan.",
            "Tidak dibenarkan tinggal di luar ma'had tanpa persetujuan and izin resmi.",
            "Santri non-asrama: Wajib ba'da subuh and ba'da ashar. Ba'da maghrib and muhadhoroh tidak wajib. Jam 7 sampai dhuhur wajib kecuali ada udzur syar'i.",
            "Dilarang membawa HP, tablet, laptop, and sejenisnya ke area ma'had.",
            "Dilarang meminjamkan barang terlarang kepada santri asrama.",
            "Wajib mengenakan pakaian seragam yang ditentukan.",
            "Dilarang jualan atau membawa barang untuk dijual."
          ]
        },
        {
          id: "bab3-umum-kewajiban",
          judul: "Tata Tertib Umum — Kewajiban",
          isi: [
            "Mengikhlaskan niat karena Allah dalam menuntut ilmu.",
            "Bersungguh-sungguh dalam menuntut ilmu.",
            "Menjauhkan diri dari faham sesat.",
            "Tinggal di pondok 24 jam (yang berasrama).",
            "Mengikuti semua program kegiatan yang ditetapkan secara tertib and disiplin.",
            "Melaksanakan shalat lima waktu di masjid secara berjama'ah kecuali udzur.",
            "Menghormati pengurus ma'had, ustadz/ah, karyawan, and seluruh santri.",
            "Berakhlak mulia dalam kehidupan sehari-hari.",
            "Santriwati wajib diantar-jemput oleh mahramnya.",
            "Menjaga keamanan, ketertiban, keindahan, kerapian, and kesehatan lingkungan.",
            "Berlaku amanah, jujur, sopan, and tolong-menolong.",
            "Melaksanakan amar ma'ruf nahi munkar sesuai kemampuan."
          ]
        },
        {
          id: "bab3-umum-larangan",
          judul: "Tata Tertib Umum — Larangan",
          isi: [
            "Menerjang larangan Allah and Rasul-Nya.",
            "Melakukan pelanggaran terhadap kewajiban tata tertib.",
            "Mempengaruhi teman untuk menentang tata tertib and melakukan kemaksiatan.",
            "Keluar atau meninggalkan kompleks pesantren tanpa izin.",
            "Berada di kamar tidur saat jam pelajaran/halaqoh berlangsung.",
            "Mengganggu ketenangan suasana belajar.",
            "Memiliki/membawa HP, walkman, MP3, and sejenisnya.",
            "Meminjam and mengendarai sepeda motor tanpa izin.",
            "Membuang sampah sembarangan atau mengotori lingkungan.",
            "Berhubungan dengan lawan jenis bukan mahram, baik langsung maupun tidak langsung."
          ]
        },
        {
          id: "bab3-kelas",
          judul: "Tata Tertib Kelas",
          isi: [
            "✅ KEWAJIBAN: Sudah berada di kelas saat jam pelajaran dimulai.",
            "✅ Santri piket harus melaksanakan tugasnya 20 menit sebelum bel.",
            "✅ Mandi, berpenampilan rapi dengan pakaian islami and berkerudung (putri).",
            "✅ Mendengarkan and memperhatikan pelajaran yang disampaikan ustadz/ah.",
            "✅ Melaksanakan tugas atau kewajiban dari ustadz/ah.",
            "✅ Santri piket menyiapkan spidol/kapur, absensi, jurnal, penggaris, penghapus.",
            "✅ Menjaga kebersihan, kerapian and keindahan kelas sesuai 6R.",
            "❌ LARANGAN: Dilarang mengotori and mencoret-coret kelas.",
            "❌ Dilarang ngantuk atau tidur saat KBM berlangsung.",
            "❌ Dilarang membuat gaduh/keributan di kelas.",
            "❌ Dilarang ngobrol atau berbisik saat belajar berlangsung.",
            "❌ Dilarang melepas jilbab/kerudung saat pelajaran berlangsung.",
            "❌ Dilarang membawa makanan, alat kosmetik, and barang bukan keperluan belajar.",
            "⚠️ SANKSI: Terlambat 10 menit = dianggap terlambat. 3x terlambat = dianggap ghoib."
          ]
        },
        {
          id: "bab3-halaqah",
          judul: "Tata Tertib Halaqah",
          isi: [
            "✅ Sebelum masuk: Meluruskan niat menghafal Al-Qur'an hanya karena Allah.",
            "✅ Mempersiapkan Al-Qur'an standar yang ditetapkan and buku perkembangan.",
            "✅ Menggunakan mushaf sendiri — tidak boleh meminjam milik teman.",
            "✅ Mengisi buku perkembangan hafalan setiap hari.",
            "✅ Berpenampilan rapi dengan pakaian islami and berjilbab.",
            "✅ Saat halaqah: Bertaqwa kepada Allah and duduk tenang.",
            "✅ Menjaga adab-adab ketika halaqah.",
            "✅ Setelah selesai: Menutup majelis dengan do'a kaffarotul majelis.",
            "✅ Meletakkan mushaf pada tempatnya.",
            "❌ LARANGAN: Dilarang membawa buku/kitab saat halaqah.",
            "❌ Dilarang membelakangi ustadz/ah ketika halaqah berlangsung.",
            "❌ Dilarang tidur, berbicara, atau mengganggu teman.",
            "❌ Dilarang makan atau minum saat halaqah.",
            "💡 Dianjurkan memakai mushaf cetakan Madinah (ukuran besar).",
            "⚠️ SANKSI: 3x terlambat = dianggap ghoib."
          ]
        },
        {
          id: "bab3-asrama",
          judul: "Tata Tertib Asrama",
          isi: [
            "✅ Sudah mapan tidur malam paling lambat jam 22.00 WIB (ada pengabsenan).",
            "✅ Tidur dengan pakaian sopan (bercelana panjang).",
            "✅ Bangun pagi min. 30 menit sebelum adzan subuh; bangun sore 15 menit sebelum adzan ashar.",
            "✅ Merapikan tempat tidur setelah tidur.",
            "✅ Melaksanakan tugas piket sesuai jadwal.",
            "✅ Menjaga ketenangan, ketentraman, and ketertiban asrama.",
            "✅ Hemat dalam semua hal (air, listrik, keuangan, dll).",
            "✅ Dianjurkan puasa sunnah, shalat malam, and ibadah sunnah lainnya.",
            "❌ LARANGAN: Dilarang tidur berdua dalam satu ranjang.",
            "❌ Dilarang berpakaian bergambar makhluk hidup atau tasyabuh dengan orang kafir.",
            "❌ Dilarang menggunakan milik orang lain tanpa izin.",
            "❌ Dilarang berkata kotor, berteriak-teriak, and berbuat kekerasan.",
            "❌ Dilarang bercerita tentang musik, film, atau hal tidak bermanfaat.",
            "❌ Dilarang memiliki/menyimpan HP, flashdisk, kartu HP, MP3 and sejenisnya.",
            "❌ Dilarang memiliki/menyimpan buku tidak syar'i (majalah, komik, novel, dll).",
            "❌ Dilarang hutang kepada santri lain tanpa izin pengurus.",
            "❌ Dilarang corat-coret tembok, almari, bangku."
          ]
        },
        {
          id: "bab3-masjid",
          judul: "Tata Tertib Masjid",
          isi: [
            "✅ Menjaga adab masuk masjid (wudhu, masuk kaki kanan, shalat tahiyatul masjid).",
            "✅ Menjaga kebersihan, kerapian, and keindahan sesuai program 6R.",
            "✅ Wajib shalat berjama'ah di masjid.",
            "✅ Shalat tarawih di masjid pondok (khusus Ramadhan).",
            "✅ Berpakaian sopan, rapi, and islami di masjid.",
            "✅ Berdzikir setelah melaksanakan shalat berjama'ah.",
            "✅ Menjaga kerapian shaf — rapat and lurus, sempurnakan shaf depan.",
            "❌ LARANGAN: Dilarang tidur malam di masjid.",
            "❌ Dilarang terlambat atau tidak shalat di masjid.",
            "❌ Dilarang membuang sampah di area masjid.",
            "❌ Dilarang membuat gaduh atau ribut di dalam masjid.",
            "❌ Dilarang berbicara setelah iqomah.",
            "❌ Dilarang membawa makanan/minuman ke dalam masjid.",
            "❌ Dilarang boros dalam penggunaan air saat wudhu.",
            "⚠️ SANKSI: Tidak shalat jama'ah = 7 poin kredit pelanggaran."
          ]
        },
        {
          id: "bab3-kamar-mandi",
          judul: "Tata Tertib Kamar Mandi & Jemuran",
          isi: [
            "✅ Menjaga adab di kamar mandi (masuk kaki kiri, keluar kaki kanan, berdo'a).",
            "✅ Menjaga kebersihan, kerapian, and kenyamanan kamar mandi sesuai 6R.",
            "✅ Mencuci/menjemur pakaian di tempat jemuran yang tersedia.",
            "✅ Segera mengambil pakaian jika sudah kering.",
            "✅ Membuang pembalut pada tempat yang disediakan.",
            "❌ LARANGAN: Dilarang boros dalam penggunaan air.",
            "❌ Dilarang berduaan dalam satu kamar mandi.",
            "❌ Dilarang mandi setelah adzan berkumandang kecuali ada hajat syar'i.",
            "❌ Dilarang membawa kertas/buku yang terdapat ayat Al-Qur'an/hadits ke kamar mandi.",
            "❌ Dilarang membaca Al-Qur'an, berdzikir, bernyanyi, atau berteriak di kamar mandi.",
            "❌ Dilarang merendam pakaian lebih dari 12 jam.",
            "❌ Dilarang membuang pembalut di kloset WC.",
            "❌ Dilarang memakai sabun, sampo, atau barang orang lain tanpa izin."
          ]
        },
        {
          id: "bab3-makan",
          judul: "Tata Tertib Makan & Dapur",
          isi: [
            "✅ Menjaga adab-adab makan.",
            "✅ Makan pada waktu and tempat yang telah ditetapkan.",
            "✅ Menghormati petugas dapur.",
            "✅ Tertib dalam mengambil makanan.",
            "✅ Mencuci nampan masing-masing setelah selesai makan.",
            "❌ LARANGAN: Dilarang menyia-nyiakan makanan and minuman.",
            "❌ Dilarang mengambil hak santri lain.",
            "❌ Dilarang meninggalkan sampah and sisa makanan di tempat makan.",
            "❌ Dilarang makan sambil berdiri/berjalan/dengan tangan kiri.",
            "❌ Dilarang membuang nasi/lauk.",
            "❌ Dilarang mencela makanan.",
            "⚠️ SANKSI: Makan di luar jam tidak dilayani kecuali ada udzur."
          ]
        },
        {
          id: "bab3-koperasi",
          judul: "Tata Tertib Koperasi 'Belanje Mart'",
          isi: [
            "✅ Antri dengan sabar sebelum dilayani.",
            "✅ Berlaku sopan terhadap petugas koperasi.",
            "✅ Usahakan membayar dengan uang pas.",
            "✅ Perhatikan jam pembelian — di luar jam belajar/halaqah.",
            "❌ LARANGAN: Dilarang berhutang di koperasi.",
            "❌ Dilarang membeli pada jam belajar atau halaqah.",
            "❌ Dilarang mengambil sesuatu tanpa membayar (mencuri/ghosob).",
            "❌ Dilarang makan jajan atau minum sebelum dibayar.",
            "⚠️ SANKSI: Tidak membayar/mencuri → harus mengganti + dilaporkan ke orang tua jika diulangi 3x."
          ]
        },
        {
          id: "bab3-tamu",
          judul: "Tata Tertib Tamu",
          isi: [
            "✅ Menjaga adab kepada tamu yang berkunjung.",
            "✅ Mengucap salam and berwajah ramah kepada tamu.",
            "✅ Menjaga nama baik Pondok Pesantren.",
            "✅ Waktu berkunjung: Pagi (07.00 – 11.30).",
            "❌ LARANGAN: Dilarang merusak inventaris ruang tamu.",
            "❌ Dilarang meletakkan barang pribadi and tidur di ruang tamu.",
            "❌ Dilarang menggunakan barang milik tamu tanpa izin.",
            "❌ Dilarang masuk ruang tamu tanpa ada kepentingan.",
            "❌ Dilarang menggunakan laptop, mp3, tablet milik tamu (kecuali HP untuk menghubungi keluarga di ruang tamu)."
          ]
        },
        {
          id: "bab3-telepon",
          judul: "Tata Tertib Telepon & HP",
          isi: [
            "📞 Santri dapat menghubungi orang tua melalui nomor HP musyrif.",
            "📞 Maksimal penggunaan: 10 menit per santri.",
            "❌ LARANGAN KERAS: Dilarang membawa HP ke asrama.",
            "❌ Dilarang menggunakan HP di lingkungan asrama/pesantren.",
            "⚠️ SANKSI HP:",
            "1x membawa HP = Nasehat, teguran, sanksi, HP disimpan.",
            "2x = Pemberitahuan ke orang tua, tidak boleh izin 2 bulan.",
            "3x = Peringatan terakhir, pemanggilan orang tua, tidak boleh ikut ujian.",
            "4x = Dikeluarkan dari pesantren.",
            "⚠️ SANKSI MP3/flashdisk/ATM: 1x = tidak boleh izin 2 bulan, barang disimpan → diserahkan ke orang tua."
          ]
        },
        {
          id: "bab3-pakaian",
          judul: "Tata Tertib Pakaian & Uang Saku",
          isi: [
            "👗 Pakaian belajar di kelas: Seragam ma'had yang sudah ditentukan.",
            "👗 Pakaian harian: Tidak membuka aurat, kerudung panjang di bawah siku (santriwati), warna tidak mencolok, tidak ketat and tidak tipis.",
            "💰 Uang saku per bulan: Maksimal Rp 250.000,-",
            "💰 Uang yang boleh dipegang: Maksimal Rp 50.000,- — selebihnya disimpan ke kantor/pembimbing asrama.",
            "📦 Pengiriman paket: Maksimal 1x dalam sebulan.",
            "❌ Dilarang berhutang sesama teman atau orang luar."
          ]
        },
        {
          id: "bab3-bahasa",
          judul: "Tata Tertib Bahasa",
          isi: [
            "🗣️ Santri wajib berbicara dengan Bahasa Arab atau Inggris sesuai kaidah yang benar di area pesantren.",
            "✅ Pengecualian: Saat KBM bersama guru mapel, atau berbicara dengan tamu/pegawai yang belum bisa berbahasa Arab/Inggris.",
            "⚠️ SANKSI Pelanggaran Bahasa:",
            "1. Hukuman langsung yang mendidik dari guru/musyrif.",
            "2. Denda Rp 5.000,- per 1 kali pelanggaran.",
            "3. Jika tidak mampu membayar → menulis mufradat maksimal 1 halaman.",
            "4. Jika sering melanggar → muhadharah di depan santri lain setelah shalat dhuhur/ashar (tanpa teks, materi dalam Bahasa Arab, dicek guru terlebih dahulu)."
          ]
        },
        {
          id: "bab3-osis-hisbah",
          judul: "B3 - Seksi Rijal Hisbah (Ibadah)",
          isi: [
            "🕌 Wajib berjama'ah di masjid, sholat tahiyatul masjid, and sholat sunnah rawatib.",
            "🕌 Wajib bangun 5 menit sebelum sholat wajib.",
            "🕌 Wajib memakai peci and baju rapi (jubah/koko) saat sholat lima waktu.",
            "🕌 Wajib mengikuti muhadharah mingguan (sabtu malam setelah isya).",
            "🕌 Wajib menebar salam kepada sesama muslim.",
            "❌ Dilarang berkata kotor, bersiul, bernyanyi, bertepuk tangan, membuat gaduh.",
            "📏 Batas pakaian bawah: setengah betis s.d. di atas mata kaki.",
            "⚠️ Rijal Hisbah bersama seksi keamanan akan menyita barang yang melanggar syariat."
          ]
        },
        {
          id: "bab3-osis-kebersihan",
          judul: "B3 - Seksi Kebersihan",
          isi: [
            "🧹 Menjaga kebersihan kamar, asrama, and seluruh area pesantren.",
            "🧹 Buang sampah pada tempatnya.",
            "🧹 Cuci kaki sebelum masuk asrama setelah olahraga.",
            "❌ Dilarang mengubah posisi ranjang/lemari tanpa izin.",
            "❌ Dilarang membawa sandal ke area halaman yang ditentukan."
          ]
        },
        {
          id: "bab3-osis-konsumsi",
          judul: "B3 - Seksi Konsumsi",
          isi: [
            "🍱 Wajib memakai alas kaki menuju ruang makan and melepas di luar.",
            "❌ Dilarang membawa peralatan makan keluar tanpa izin.",
            "❌ Dilarang makan di luar tempat makan yang ditentukan.",
            "❌ Dilarang makan and minum dengan tangan kiri.",
            "❌ Dilarang mencela makanan atau berbuat mubazir."
          ]
        },
        {
          id: "bab3-osis-olahraga",
          judul: "B3 - Seksi Olahraga",
          isi: [
            "⚽ Berolahraga hanya pada jam and tempat yang ditentukan.",
            "👕 Wajib memakai baju olahraga (dilarang pakai kemeja, pakaian sholat, dll).",
            "📋 Isi buku peminjaman alat olahraga — jika rusak/kelalaian, wajib mengganti.",
            "🚿 Cuci kaki setelah olahraga sebelum masuk asrama."
          ]
        },
        {
          id: "bab3-osis-perpus",
          judul: "B3 - Seksi Perpustakaan",
          isi: [
            "📖 Ucapkan salam sebelum masuk and keluar.",
            "📝 Isi daftar pengunjung.",
            "❌ Dilarang membawa makanan/minuman ke perpustakaan.",
            "❌ Dilarang membawa buku keluar sebelum izin penjaga.",
            "❌ Dilarang tidur di perpustakaan.",
            "⚠️ Jika menghilangkan/merusak buku, wajib mengganti."
          ]
        },
        {
          id: "bab3-osis-uks",
          judul: "B3 - Seksi Kesehatan (UKS)",
          isi: [
            "🏥 Ucapkan salam saat masuk and keluar UKS.",
            "🏥 Hanya santri sakit yang mendapat persetujuan petugas UKS boleh istirahat di sana.",
            "❌ Dilarang mengambil/memberi obat tanpa izin petugas UKS.",
            "📋 Prosedur Sakit: (1) Hari pertama: obat + pantau musrif. (2) Belum sembuh: Puskesmas. (3) 2-3 hari belum sembuh: Orang tua dihubungi. (4) Darurat: Langsung ke Puskesmas/RS."
          ]
        }
      ]
    },
    {
      id: "bab4",
      nomor: "IV",
      judul: "Perizinan",
      icon: "🗂️",
      color: "#1B4332",
      pasal: [
        {
          id: "bab4-p1",
          judul: "Jenis Perizinan",
          isi: [
            "Perizinan dalam kota (dekat ponpes): keperluan foto, berkas pendidikan lanjutan, sakit/berobat, atau keperluan lain.",
            "Perizinan luar kota (jarak ≥ 80 km dari ponpes).",
            "Jenis perizinan: insidental atau terjadwal."
          ]
        },
        {
          id: "bab4-p2",
          judul: "Masa Perizinan",
          isi: [
            "📍 Dalam kota: Izin maksimal 1 hari jam KBM. Contoh: dijemput jam 08.00 → dikembalikan maksimal jam 16.00 hari yang sama.",
            "📍 Luar kota: Maksimal 3 hari 2 malam. Contoh: dijemput Jumat jam 08.00 → dikembalikan Ahad jam 16.00.",
            "📍 Khusus: Orang tua kandung meninggal, saudara kandung (tidak termasuk bibi/paman), umrah, haji, sakit serius → izin sesuai kebijakan kepala kesantrian."
          ]
        },
        {
          id: "bab4-p3",
          judul: "Prosedur Perizinan",
          isi: [
            "1. Santri datang ke kabid kepondokan dengan pakaian rapi and syar'i, didampingi musyrif.",
            "2. Mengisi form izin: nama, alasan, waktu izin, waktu kembali → ditandatangani kepala kesantrian.",
            "3. Surat diserahkan ke satpam → data dicatat di buku jurnal → surat dikembalikan ke santri.",
            "4. Santri membawa kembali surat izin saat kembali ke ponpes."
          ]
        },
        {
          id: "bab4-p4",
          judul: "Pelanggaran & Sanksi Perizinan",
          isi: [
            "❌ Keluar ponpes tanpa izin.",
            "❌ Keluar/masuk ponpes tanpa membawa surat izin.",
            "❌ Keluar/masuk tanpa melapor ke satpam.",
            "❌ Menyalahgunakan surat izin.",
            "❌ Terlambat tanpa udzur syar'i.",
            "❌ Tidak bersedia diperiksa barang bawaannya.",
            "❌ Membawa barang yang dilarang pesantren.",
            "❌ Menginap di luar ponpes.",
            "⚠️ Santri yang melanggar mendapat sanksi and bimbingan sesuai jenis pelanggaran dari kepala kesantrian."
          ]
        }
      ]
    },
    {
      id: "bab5",
      nomor: "V",
      judul: "Kredit Poin",
      icon: "🔢",
      color: "#7B1E1E",
      pasal: [
        {
          id: "bab5-p1",
          judul: "Ketentuan Kredit Poin",
          isi: [
            "Poin maksimal: 100 poin (dihitung selama masa studi di ponpes).",
            "10–30 poin: Peringatan tertulis/lisan oleh wali kelas/musyrif.",
            "31–50 poin: Pemanggilan orang tua + SP1 + SKORSING 1 minggu.",
            "51–80 poin: Pemanggilan orang tua + SP2 + SKORSING 1 minggu.",
            "81–90 poin: Pemanggilan orang tua oleh kepala sekolah + Surat perjanjian bermaterai + SKORSING 1 minggu.",
            "100 poin: Dikembalikan kepada orang tua (dikeluarkan).",
            "Jumlah pelanggaran tidak hilang dengan kenaikan kelas."
          ]
        },
        {
          id: "bab5-kehadiran",
          judul: "Poin — A. Kehadiran",
          isi: [
            "Datang terlambat ke kelas/madrasah → 1 poin",
            "Terlambat masuk setelah izin keluar (alasan dibuat-buat) → 1 poin",
            "Tidak hadir tanpa keterangan (alpa) → 2 poin",
            "Bolos KBM → 5 poin",
            "Tidak ikut upacara hari besar nasional → 3 poin",
            "Tidak ikut upacara hari Senin → 2 poin",
            "Sakit tanpa izin ke wali kelas/surat dokter → 2 poin",
            "Izin tanpa ada izin ke wali kelas → 2 poin",
            "Keluar kelas tanpa izin saat KBM → 3 poin",
            "Membuat keterangan tidak hadir palsu → 5 poin",
            "Tidak mengikuti kegiatan ponpes → 5 poin",
            "Tidak ikut shalat berjamaah di masjid → 7 poin",
            "Membawa tamu ke ponpes tanpa izin → 15 poin",
            "Datang terlambat ke ponpes awal semester/setelah izin → 10 poin",
            "Keluar lingkungan asrama tanpa izin → 50 poin"
          ]
        },
        {
          id: "bab5-etika",
          judul: "Poin — B. Etika & Kepribadian",
          isi: [
            "Masuk ruang kantor/guru tanpa izin → 5 poin",
            "Masuk ruang kantor dengan pakaian tidak layak → 3 poin",
            "Memakai inventaris ponpes tanpa izin → 10 poin",
            "Kegiatan di luar ponpes tanpa izin → 20 poin",
            "Memanjangkan rambut → 3 poin",
            "Memanjangkan kuku → 3 poin",
            "Mewarnai/menyemir rambut / potongan mohawk/qoza → 5 poin",
            "Tidak memakai seragam sesuai ketentuan → 1 poin",
            "Tidak memakai peci/sepatu/atribut sekolah → 2 poin",
            "Berbohong/menutupi kesalahan/menghilangkan barang bukti → 40 poin",
            "Menggunakan barang orang lain tanpa izin → 15 poin",
            "Mendengarkan musik/menyimpan VCD/bernyanyi → 30 poin",
            "Berkomunikasi tidak syar'i dengan lawan jenis → 40 poin",
            "Mengeluarkan kata kotor lisan/tulisan/gambar → 30 poin",
            "Berpakaian tidak islami (isbal, celana pendek, ketat, dll) → 20 poin",
            "Membawa aksesori identik dengan orang fasik/kafir → 15 poin",
            "Menyalahgunakan surat perizinan → 15 poin",
            "Mengintimidasi, mengancam, atau membully → 80 poin",
            "Membawa/menyimpan botol miras → 80 poin",
            "Menggunakan narkoba/minuman keras → 100 poin / dikeluarkan",
            "Menjadi penyebab perkelahian → 80 poin",
            "Perkelahian terencana → 90 poin",
            "Perkelahian spontan/emosi sesaat → 50 poin",
            "Berbohong dengan sumpah/persaksian palsu → 70 poin",
            "Mengajak tonton konten porno → 80 poin",
            "Tidak sopan/kurang ajar kepada asatidz/pegawai → 90 poin",
            "Mengancam asatidz/pegawai → 90–100 poin",
            "Menentang aturan/menolak sanksi → 100 poin / dikeluarkan",
            "Homoseksual atau tindakan mengarah ke sana → 100 poin / dikeluarkan",
            "Berzina atau tindakan mengarah ke sana → 100 poin / dikeluarkan"
          ]
        },
        {
          id: "bab5-admin",
          judul: "Poin — C. Administrasi & Barang Terlarang",
          isi: [
            "Melanggar bahasa (tidak menyelesaikan sanksi) → 20 poin",
            "Mencoret/merusak inventaris OSIS → 30 poin",
            "Memalsukan surat izin/TTD/stempel/administrasi → 70 poin",
            "Mencontek saat ujian → Nilai mapel = 0",
            "Menyimpan/menonton film (Korea, dll) → 20 poin",
            "Main PlayStation/game/game online/bioskop/kartu → 30 poin",
            "Membawa koran/majalah/komik tanpa izin → 10 poin",
            "Membawa HP atau menitipkan HP → 60 poin",
            "Menggunakan HP atau sejenisnya → 75 poin",
            "Membawa/menyimpan rokok/vape → 80 poin",
            "Menyimpan/menonton majalah/film porno → 80 poin",
            "Menyimpan senjata tajam/korek api tanpa izin → 50 poin",
            "Membuat jaringan listrik ilegal → 70 poin",
            "Transaksi jual beli ilegal → 30 poin",
            "Menyewa/meminjam/mengendarai motor/mobil → 40 poin"
          ]
        },
        {
          id: "bab5-sholat",
          judul: "Poin — Sholat",
          isi: [
            "Terlambat ke Masjid → 1 poin",
            "Masbuq (Tertinggal Rakaat) → 1 poin",
            "Tidak shalat berjamaah (Tanpa udzur) → 7 poin",
            "Tidak sholat sunnah qobla & ba'da → 2 poin",
            "Tidak Dzikir selesai sholat → 2 poin",
            "Tidak Tilawah → 2 poin",
            "Meninggalkan Masjid sebelum doa selesai → 2 poin",
            "Ribut atau mengobrol di Masjid → 5 poin",
            "Main-main di Masjid → 5 poin",
            "Mengganggu yang sedang sholat → 10 poin",
            "Bercanda atau main-main saat Sholat → 10 poin",
            "Tidur saat Khutbah atau Kajian → 2 poin",
            "Lari-larian di area Masjid → 2 poin",
            "Tidak memakai peci → 1 poin",
            "Pakaian tidak rapi atau tidak sesuai → 1 poin",
            "Tidak membawa Mushaf → 1 poin",
            "Sandal tidak rapi / tidak pada tempatnya → 1 poin",
            "Membawa HP ke dalam Masjid → 40 poin"
          ]
        },
        {
          id: "bab5-kriminal",
          judul: "Poin — D. Pengerusakan & Kriminal",
          isi: [
            "Merusak fasilitas ponpes → Wajib ganti + 10 poin",
            "Pemukulan → 80 poin",
            "Mencuri di dalam/luar ponpes → 50–100 poin / dikeluarkan",
            "Pemalakan → 60 poin",
            "Berjudi → 100 poin / dikeluarkan",
            "Pemukulan dengan benda tajam/korban luka parah → 100 poin / dikeluarkan",
            "Terlibat kriminal ditangani kepolisian → 100 poin / dikeluarkan",
            "Menganiaya ustadz/staff/pegawai → 100 poin / dikeluarkan"
          ]
        }
      ]
    },
    {
      id: "bab6",
      nomor: "VI",
      judul: "Sanksi",
      icon: "⚡",
      color: "#7B1E1E",
      pasal: [
        {
          id: "bab6-kognitif",
          judul: "Sanksi Kognitif",
          isi: [
            "📝 Menulis ayat-ayat Al-Qur'an atau hadits 1–2 halaman.",
            "📝 Menulis mufradat dalam Bahasa Arab atau Inggris sebanyak 100 mufradat.",
            "📝 Menghafal ayat Al-Qur'an, hadits, matan, atau sejenisnya (jumlah sesuai tingkat pelanggaran).",
            "📝 Ceramah/presentasi di depan santri lain.",
            "📝 Mengerjakan tugas pelajaran umum and diniyah."
          ]
        },
        {
          id: "bab6-psikologis",
          judul: "Sanksi Psikologis",
          isi: [
            "😔 Diumumkan di hadapan santri.",
            "😔 Tidak diajak berbicara oleh santri lain selama beberapa waktu.",
            "😔 Membuat pengakuan di depan umum.",
            "😔 Meminta nasehat dari ustadz dengan membawa blanko nasehat.",
            "😔 Pengalungan tulisan tertentu atau pemakaian atribut tertentu."
          ]
        },
        {
          id: "bab6-fisik",
          judul: "Sanksi Fisik",
          isi: [
            "💪 Push up maksimal 10 kali (sempurna).",
            "💪 Squat jump maksimal 10 kali (sempurna).",
            "💪 Lari mengelilingi lapangan upacara maksimal 3 putaran.",
            "☀️ Penjemuran maksimal 30 menit.",
            "🧹 Membersihkan area pesantren yang ditentukan.",
            "✂️ Penggundulan (sesuai tingkat pelanggaran)."
          ]
        },
        {
          id: "bab6-denda",
          judul: "Sanksi Denda & Administrasi",
          isi: [
            "💰 DENDA: Penyitaan barang terlarang.",
            "💰 Penggantian barang/benda milik ponpes yang dirusak.",
            "💰 Denda uang bagi pelanggaran tertentu.",
            "📄 ADMINISTRASI: Membuat surat pernyataan.",
            "📄 Mendapatkan surat skorsing + pemanggilan orang tua.",
            "📄 Mendapat poin and dicatat di buku kredit poin.",
            "📄 Surat keluar dari ponpes (poin 100 atau kesalahan sangat berat)."
          ]
        },
        {
          id: "bab6-sop-skorsing",
          judul: "SOP & Prosedur Skorsing Santri",
          isi: [
            "📋 TUJUAN & PRINSIP: Penanganan pelanggaran santri berasaskan edukatif, proporsional, bertahap, objektif, menjaga martabat santri, dan berorientasi pada perbaikan perilaku serta pelibatan aktif orang tua/wali.",
            "📋 KRITERIA SKORSING: Diberikan apabila (1) Santri melakukan pelanggaran berat, (2) Melakukan pelanggaran berulang setelah beberapa kali pembinaan, (3) Akumulasi kredit poin mencapai batas sanksi (SP1: 31–50 poin, SP2: 51–80 poin, SP3: 81–90 poin), atau (4) Tim pembinaan menilai perlu penghentian sementara kegiatan normal untuk pembinaan khusus.",
            "📋 PENETAPAN RESMI: Keputusan skorsing ditetapkan melalui Surat Keputusan Sanksi Disiplin Santri resmi dari Pimpinan/Kepala Sekolah dengan mencantumkan alasan pelanggaran, jangka waktu skorsing (1 pekan), tugas pembinaan khusus, dan syarat aktif kembali.",
            "📋 KEWAJIBAN SANTRI SELAMA SKORSING: (a) Tidak mengikuti KBM dan kegiatan kepesantrenan di ma'had selama masa skorsing, (b) Menjalankan tugas pembinaan di bawah pendampingan orang tua di rumah, (c) Menjaga adab, akhlak, dan nama baik pesantren, (d) Menyelesaikan target murojaah/tahfizh, (e) Tidak melakukan pelanggaran baru.",
            "📋 TUGAS PEMBINAAN: Mengisi refleksi kesalahan tertulis, mengkaji materi pembinaan akhlak, komitmen perbaikan diri, dan target tahfizh (tugas pembinaan dilarang merendahkan martabat atau berbentuk kekerasan fisik/psikis).",
            "📋 PERTEMUAN ORANG TUA: Orang tua/wali wajib hadir ke pesantren untuk koordinasi langkah perbaikan dan menandatangani Berita Acara Pertemuan & Pembinaan Orang Tua/Wali."
          ]
        },
        {
          id: "bab6-reaktivasi",
          judul: "Prosedur Reaktivasi Pasca Skorsing",
          isi: [
            "⚠️ KETENTUAN UTAMA: Santri TIDAK OTOMATIS aktif kembali hanya karena masa hari skorsing telah berakhir.",
            "✅ SYARAT PENGAKTIFAN KEMBALI (REAKTIVASI):",
            "1. Masa skorsing telah selesai dijalani.",
            "2. Seluruh lembar tugas pembinaan dan refleksi santri telah selesai dan diverifikasi oleh Musyrif/Pembina.",
            "3. Target Qur'ani / Tahfizh selama masa pembinaan terpenuhi.",
            "4. Santri menandatangani Surat Pernyataan Kesanggupan Mematuhi Tata Tertib.",
            "5. Orang tua/wali telah menghadiri pertemuan pembinaan dan menandatangani Berita Acara.",
            "6. Santri tidak melakukan pelanggaran baru selama masa pembinaan.",
            "7. Mendapat rekomendasi tertulis kelayakan dari Musyrif/Wali Kelas/Kesantrian serta pengesahan Kepala Sekolah.",
            "📊 HASIL EVALUASI KELAYAKAN:",
            "• A. LAYAK AKTIF KEMBALI: Santri memenuhi seluruh persyaratan dan dapat kembali mengikuti seluruh kegiatan pesantren.",
            "• B. LAYAK AKTIF DENGAN PEMANTAUAN KHUSUS: Santri diperbolehkan kembali namun dalam periode pemantauan berkala (fokus pada kedisiplinan, adab, kehadiran, atau tahfizh).",
            "• C. BELUM LAYAK AKTIF: Santri belum memenuhi kriteria evaluasi dan wajib menyelesaikan pembinaan tambahan.",
            "📄 PENGESAHAN: Reaktivasi resmi diterbitkan melalui Surat Keputusan Reaktivasi Status Santri oleh Pimpinan Pondok Pesantren Islamic Centre At-Tauhid."
          ]
        }
      ]
    },
    {
      id: "bab7",
      nomor: "VII",
      judul: "Kurikulum",
      icon: "📚",
      color: "#1B4332",
      pasal: [
        {
          id: "bab7-p1",
          judul: "Mata Pelajaran",
          isi: [
            "📘 KURIKULUM NASIONAL: Matematika, IPA, IPS, Seni Budaya, Prakarya, Informatika, Bahasa Indonesia, Bahasa Inggris, PAI, PJOK.",
            "📗 KURIKULUM PONDOK: Bahasa Arab, Tahfizh, Hadits, Adab and Akhlak, Aqidah Islam, Fiqih Ibadah, Syarah Hadits, Nahwu and Shorof.",
            "📅 Kalender Pendidikan menyesuaikan Kalender Dinas Pendidikan Kota Pangkalpinang."
          ]
        },
        {
          id: "bab7-p2",
          judul: "Ujian & Kenaikan Kelas",
          isi: [
            "📝 Macam ujian: Ulangan Harian, PTS, PAS, and Ujian Sekolah (kelas 9 SMP / kelas 12 SMA).",
            "📝 Bentuk ujian: Tes Tertulis, Tes Lisan, Praktek, and Membuat Produk.",
            "📝 Nilai di bawah KKM → diberikan kesempatan remedial (nilai maksimal = KKM).",
            "🎓 KENAIKAN KELAS: Nilai pengetahuan tidak lebih dari 3 mapel di bawah KKM.",
            "🎓 Memiliki sikap and kepribadian yang baik.",
            "🎓 Ketidakhadiran tidak melebihi 5% dari jumlah jam pelajaran per pekan.",
            "🏅 KELULUSAN: Semua nilai mapel predikat tuntas, ikut Ujian Sekolah, sikap and kepribadian baik."
          ]
        }
      ]
    },
    {
      id: "bab8",
      nomor: "VIII",
      judul: "Penutup",
      icon: "🏁",
      color: "#1B4332",
      pasal: [
        {
          id: "bab8-p1",
          judul: "Ketentuan Penutup",
          isi: [
            "Kekurangan/kekeliruan dalam tata tertib ini akan diperbaiki di kemudian hari.",
            "Hal-hal yang belum diatur akan diatur kemudian oleh pihak berwenang.",
            "Tata tertib ini berlaku sejak tanggal ditetapkan sampai ada tata tertib terbaru.",
            "Ditetapkan di: Pangkalpinang, 2025.",
            "Mudir Umum: Ali Agustian Bahri, S.Pt, Lc."
          ]
        }
      ]
    }
  ]
};

/** Kunci di dalam koleksi 'pedoman' — sama seperti anak node RTDB dahulu. */
const PEDOMAN_KEYS = ['pesantren', 'subtitle', 'visi', 'bab'] as const;

/** Susun PedomanData dari nilai root; hasil identik dengan node RTDB lama. */
function normalisasiPedoman(val: any): PedomanData | null {
  if (!val || typeof val !== 'object') return null;
  // Bentuk tunggal yang mungkin tertinggal: seluruh data disimpan dalam SATU dokumen.
  const sumber = Array.isArray(val.bab) || val.pesantren !== undefined
    ? val
    : (val.pedoman && typeof val.pedoman === 'object' ? val.pedoman : val);
  const bab = Array.isArray(sumber?.bab)
    ? sumber.bab
    : (sumber?.bab && typeof sumber.bab === 'object' ? Object.values(sumber.bab) : undefined);
  if (!bab || bab.length === 0) return null;
  return {
    pesantren: sumber.pesantren ?? defaultPedomanData.pesantren,
    subtitle: sumber.subtitle ?? defaultPedomanData.subtitle,
    visi: sumber.visi ?? defaultPedomanData.visi,
    bab: bab as Bab[],
  };
}

/**
 * Tulis PedomanData sebagai dokumen per anak (docs:pedoman/{pesantren|subtitle|visi|bab}).
 * `update()` pada ref akar menangani path multi-anak, menggantikan set() RTDB yang
 * tidak mungkin dipakai pada path satu segmen lewat shim.
 */
async function tulisPedoman(data: PedomanData): Promise<void> {
  const refPedoman = ref('pedoman');
  await update(refPedoman, {
    pesantren: data.pesantren,
    subtitle: data.subtitle,
    visi: data.visi,
    bab: data.bab,
  });
  // Buang kunci lama yang tidak lagi dipakai (mis. bab sisa struktur sebelumnya).
  const semuaKunci = await docsApi.list('pedoman', { meta: true }).catch(() => []);
  const masihDipakai = new Set<string>(PEDOMAN_KEYS as unknown as string[]);
  const stale = semuaKunci.map(r => String(r.id)).filter(id => !masihDipakai.has(id));
  if (stale.length) await docsApi.removeMany('pedoman', stale);
}

export const PedomanService = {
  /**
   * Initialize Pedoman Data if missing
   */
  async seedDataIfEmpty() {
    try {
      const snapshot = await get(ref('pedoman'));

      // Tanda `{} as PedomanData` menjaga bentuk kembalian tetap PedomanData
      // (sama seperti `snapshot.val() as PedomanData` sebelumnya) — data yang
      // belum lengkap tetap terdeteksi lewat pengecekan `!data.bab` di bawah.
      const data = normalisasiPedoman(snapshot.val()) ?? ({} as unknown as PedomanData);
      const bab5 = data?.bab?.find(b => b.id === 'bab5');
      const hasSholat = bab5?.pasal?.some(p => p.id === 'bab5-sholat');
      const bab6 = data?.bab?.find(b => b.id === 'bab6');
      const hasSopSkorsing = bab6?.pasal?.some(p => p.id === 'bab6-sop-skorsing');

      const shouldUpdate = !snapshot.exists() ||
                           !data ||
                           !data.bab ||
                           data.bab.length < 8 ||
                           !hasSholat ||
                           !hasSopSkorsing;

      if (shouldUpdate) {
        console.log("Pedoman data is missing, incomplete, or outdated. Seeding/Updating...");
        // Tulis ulang seluruh isi (persis seperti set() pada node RTDB dahulu).
        await tulisPedoman(defaultPedomanData);
        return defaultPedomanData;
      }
      return data;
    } catch (error) {
      console.warn("Pedoman seed skipped or failed (likely due to permissions):", error);
      return defaultPedomanData;
    }
  },

  /**
   * Subscribe to real-time Pedoman updates
   */
  subscribeToPedoman(callback: (data: PedomanData) => void) {
    const pedomanRef = ref('pedoman');

    // Pure listener - no seeding here to avoid permission errors for non-admins
    const unsubscribe = onValue(pedomanRef, (snapshot) => {
      const data = normalisasiPedoman(snapshot.val());
      if (data) {
        callback(data);
      } else {
        // Just return default if nothing in DB, don't try to write
        callback(defaultPedomanData);
      }
    }, (error) => {
      console.error("Error subscribing to Pedoman:", error);
      // Fallback to default on error
      callback(defaultPedomanData);
    });

    return unsubscribe;
  },

  /**
   * Update full pedoman data (used by admin panel)
   */
  async updatePedoman(data: PedomanData) {
    await tulisPedoman(data);
  },

  /**
   * Reset to default data
   */
  async resetToDefault() {
    await tulisPedoman(defaultPedomanData);
  },

  /**
   * Helper to parse Bab V into List of Violations
   */
  parseViolations(bab5: Bab): VioTypeParsed[] {
    const list: VioTypeParsed[] = [];
    if (!bab5 || !bab5.pasal) return list;

    bab5.pasal.slice(1).forEach((p) => {
      const kat = p.judul.replace("Poin — ", "");
      p.isi.forEach((line, idx) => {
        // Match: "Description -> 10 poin" or "Description -> 100 poin / dikeluarkan"
        const match = line.match(/(.+) → (\d+)/);
        if (match) {
          list.push({
            id: `${p.id}-${idx}`,
            name: match[1].trim(),
            points: parseInt(match[2]),
            kat: kat
          });
        }
      });
    });

    // Add Special "Poin Kebaikan" (Remisi)
    list.unshift({ id: 'remisi-1', name: 'Prestasi / Kebaikan Luar Biasa', points: -10, kat: 'REWARD', isKebaikan: true });
    list.unshift({ id: 'remisi-2', name: 'Perbaikan Sikap Konsisten', points: -5, kat: 'REWARD', isKebaikan: true });

    return list;
  },

  /**
   * Helper to get default parsed violations from Bab V
   */
  getParsedViolations(): VioTypeParsed[] {
    const bab5 = defaultPedomanData.bab.find((b) => b.id === 'bab5') || defaultPedomanData.bab[4];
    return bab5 ? this.parseViolations(bab5) : [];
  },

  /**
   * Helper to parse Bab VI into List of Sanctions
   */
  parseSanctions(bab6: Bab): SanksiParsed[] {
    const list: SanksiParsed[] = [];
    if (!bab6 || !bab6.pasal) return list;

    bab6.pasal.forEach((p) => {
      const iconMatch = p.judul.match(/([\u2000-\u32ff]|[\ud83c-\ud83e][\udc00-\udfff])/);
      list.push({
        kat: p.judul,
        icon: iconMatch ? iconMatch[0] : "⚡",
        items: p.isi
      });
    });

    return list;
  },

  /**
   * Helper to parse Bab V Pasal 1 into Sanction Stages (Thresholds)
   */
  parseSanctionStages(bab5: Bab): SanctionStage[] {
    if (!bab5 || !bab5.pasal || bab5.pasal.length === 0) return [];
    
    // Pasal 1 usually contains the point thresholds
    const pasal1 = bab5.pasal[0];
    const stages: SanctionStage[] = [];

    pasal1.isi.forEach(line => {
       // Match "10–30 poin: Description" or "100 poin: Description"
       const rangeMatch = line.match(/(\d+)[–-](\d+) poin: (.+)/);
       const singleMatch = line.match(/(\d+) poin: (.+)/);

       if (rangeMatch) {
         stages.push({
           minPoints: parseInt(rangeMatch[1]),
           maxPoints: parseInt(rangeMatch[2]),
           description: rangeMatch[3].trim()
         });
       } else if (singleMatch) {
         stages.push({
           minPoints: parseInt(singleMatch[1]),
           maxPoints: 100, // Max limit
           description: singleMatch[2].trim()
         });
       }
    });

    return stages;
  }
};
