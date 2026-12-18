const { createClient } = require('@supabase/supabase-js');

// Supabase configuration - GANTI DENGAN KREDENSIAL ANDA
const supabaseUrl = 'your_supabase_url_here';
const supabaseServiceKey = 'your_supabase_service_key_here'; // Service key with admin privileges

if (!supabaseUrl || !supabaseServiceKey || supabaseUrl.includes('your_supabase') || supabaseServiceKey.includes('your_supabase')) {
  console.error('❌ Missing Supabase configuration!');
  console.log('Please edit restore-data.js and replace your_supabase_url_here and your_supabase_service_key_here with your actual credentials');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

const sampleViolations = [
  {
    tanggal: new Date(Date.now() - 24 * 60 * 60 * 1000), // 1 day ago
    nama_santri: 'Ahmad Fauzi',
    kelas: '1A',
    tingkat: 'SMP',
    jenis_pelanggaran: 'Tidak mengenakan seragam sesuai ketentuan',
    keterangan: 'Tidak memakai dasi',
    points_added: 5,
    pencatat_nama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    nama_santri: 'Muhammad Ridho',
    kelas: '2B',
    tingkat: 'SMP',
    jenis_pelanggaran: 'Terlambat masuk sekolah',
    keterangan: 'Terlambat 15 menit',
    points_added: 3,
    pencatat_nama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
    nama_santri: 'Abdul Rahman',
    kelas: '3A',
    tingkat: 'SMP',
    jenis_pelanggaran: 'Tidak melaksanakan salat sunnah Qobliyah',
    keterangan: '',
    points_added: 2,
    pencatat_nama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
    nama_santri: 'Zaid Malik',
    kelas: '1C',
    tingkat: 'SMP',
    jenis_pelanggaran: 'Bermain-main di dalam masjid',
    keterangan: 'Berbicara keras saat di masjid',
    points_added: 4,
    pencatat_nama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
    nama_santri: 'Omar Hakim',
    kelas: '2A',
    tingkat: 'SMP',
    jenis_pelanggaran: 'Tidak memakai kopiah pada waktu dan tempat yang diwajibkan',
    keterangan: 'Saat salat berjamaah',
    points_added: 3,
    pencatat_nama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
    nama_santri: 'Yusuf Ibrahim',
    kelas: '3B',
    tingkat: 'SMP',
    jenis_pelanggaran: 'Terlambat masuk masjid pada waktu salat berjamaah',
    keterangan: 'Terlambat salat maghrib',
    points_added: 4,
    pencatat_nama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
    nama_santri: 'Hamza Ali',
    kelas: '1B',
    tingkat: 'SMP',
    jenis_pelanggaran: 'Tidak berdzikir setelah salat wajib',
    keterangan: '',
    points_added: 2,
    pencatat_nama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
    nama_santri: 'Bilal Hassan',
    kelas: '2C',
    tingkat: 'SMP',
    jenis_pelanggaran: 'Mengobrol di dalam masjid tanpa keperluan syari',
    keterangan: 'Mengobrol saat khutbah',
    points_added: 5,
    pencatat_nama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 9 * 24 * 60 * 60 * 1000),
    nama_santri: 'Salman Farisi',
    kelas: '3C',
    tingkat: 'SMP',
    jenis_pelanggaran: 'Bermain-main saat kegiatan belajar atau halaqah',
    keterangan: 'Mengganggu teman saat belajar',
    points_added: 4,
    pencatat_nama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
    nama_santri: 'Khalid Walid',
    kelas: '1A',
    tingkat: 'SMP',
    jenis_pelanggaran: 'Tidak memakai kaos kaki sesuai aturan yang berlaku',
    keterangan: 'Memakai kaos kaki berwarna',
    points_added: 2,
    pencatat_nama: 'Admin Sistem'
  },
  // Data SMA
  {
    tanggal: new Date(Date.now() - 11 * 24 * 60 * 60 * 1000),
    nama_santri: 'Anas Malik',
    kelas: '1A',
    tingkat: 'SMA',
    jenis_pelanggaran: 'Bermain-main di dalam masjid',
    keterangan: 'Tertawa keras di masjid',
    points_added: 4,
    pencatat_nama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000),
    nama_santri: 'Fadil Hasan',
    kelas: '2A',
    tingkat: 'SMA',
    jenis_pelanggaran: 'Terlambat masuk masjid pada waktu salat berjamaah',
    keterangan: 'Terlambat salat subuh',
    points_added: 5,
    pencatat_nama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 3 * 60 * 60 * 1000), // 3 hours ago
    nama_santri: 'Naufal Hakim',
    kelas: '1A',
    tingkat: 'SMP',
    jenis_pelanggaran: 'Tidak mengenakan seragam sesuai ketentuan',
    keterangan: 'Sepatu tidak sesuai aturan',
    points_added: 3,
    pencatat_nama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 60 * 60 * 1000), // 1 hour ago
    nama_santri: 'Aziz Rahman',
    kelas: '1B',
    tingkat: 'SMP',
    jenis_pelanggaran: 'Bermain-main di dalam masjid',
    keterangan: 'Main ponsel di masjid',
    points_added: 5,
    pencatat_nama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 30 * 60 * 1000), // 30 minutes ago
    nama_santri: 'Hakim Faruq',
    kelas: '2B',
    tingkat: 'SMP',
    jenis_pelanggaran: 'Mengobrol di dalam masjid tanpa keperluan syari',
    keterangan: 'Mengobrol saat imam khutbah',
    points_added: 4,
    pencatat_nama: 'Admin Sistem'
  }
];

async function restoreViolationData() {
  console.log('🚀 Starting data restoration...');
  
  try {
    // Check current data count
    const { count: currentCount } = await supabase
      .from('pelanggaran')
      .select('*', { count: 'exact', head: true });
    
    console.log(`📊 Current violation records: ${currentCount || 0}`);

    if (currentCount && currentCount > 0) {
      console.log('⚠️  Warning: There are existing violations in the database.');
      console.log('This script will add MORE data, not replace existing data.');
    }

    // Insert sample data
    const { data, error } = await supabase
      .from('pelanggaran')
      .insert(sampleViolations);

    if (error) {
      console.error('❌ Error inserting data:', error.message);
      return;
    }

    // Check final count
    const { count: finalCount } = await supabase
      .from('pelanggaran')
      .select('*', { count: 'exact', head: true });

    console.log(`✅ Data restoration completed!`);
    console.log(`📈 Total violation records now: ${finalCount}`);
    console.log(`➕ Added ${sampleViolations.length} sample violation records`);

  } catch (error) {
    console.error('❌ Unexpected error:', error);
  }
}

// Run the restoration
restoreViolationData();