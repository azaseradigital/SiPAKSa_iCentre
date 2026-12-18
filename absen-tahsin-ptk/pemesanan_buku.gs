/**
 * Google Apps Script — Pemesanan Buku Diniyah
 * Paste script ini di: Extensions > Apps Script > Code.gs
 * Lalu Deploy > New deployment > Web App > Execute as: Me > Who has access: Anyone
 * Salin URL deployment ke APPS_SCRIPT_URL di PemesananBukuPage.tsx
 */

const SHEET_PESANAN = 'Pesanan';
const SHEET_BUKU    = 'Buku';

// Daftar kolom header sesuai tabel
const HEADERS = [
  'ID', 'Tanggal', 'NIK', 'Nama', 'Kelas', 'Lembaga',
  'ABY', 'Fikih Matan Abu Syuja', 'Silsilah Hadist 1',
  'Syarah Matan Jurumiyyah', 'Tasrif Hasan bin Ahmad',
  'Qoulu Sadid', 'Durus Menal Quran', 'Al Firqotun Najiyyah',
  'Tarikh', 'Dzikir Pagi Sore',
  'Jumlah', 'Status', 'Dicatat Oleh'
];

const BUKU_KODE = [
  'ABY','FIKIH','HADIST','JURUMIYYAH','TASRIF',
  'QOULU','DURUS','FIRQOTUN','TARIKH','DZIKIR'
];

// ── Setup sheet otomatis ──────────────────────────────────────────────────────
function setupSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // Sheet Pesanan
  let sheet = ss.getSheetByName(SHEET_PESANAN);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_PESANAN);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length)
      .setBackground('#1e3a5f')
      .setFontColor('#ffffff')
      .setFontWeight('bold')
      .setHorizontalAlignment('center');
    sheet.setFrozenRows(1);
  }

  // Sheet Buku (referensi harga)
  let bukuSheet = ss.getSheetByName(SHEET_BUKU);
  if (!bukuSheet) {
    bukuSheet = ss.insertSheet(SHEET_BUKU);
    bukuSheet.appendRow(['Kode', 'Nama Buku', 'Harga']);
    const daftarBuku = [
      ['ABY',        'ABY',                        130000],
      ['FIKIH',      'Fikih Matan Abu Syuja',       80000],
      ['HADIST',     'Silsilah Hadist 1',            37000],
      ['JURUMIYYAH', 'Syarah Matan Jurumiyyah',      40000],
      ['TASRIF',     'Tasrif Hasan bin Ahmad',       34000],
      ['QOULU',      'Qoulu Sadid',                  30000],
      ['DURUS',      'Durus Menal Quran',             32000],
      ['FIRQOTUN',   'Al Firqotun Najiyyah',          19000],
      ['TARIKH',     'Tarikh',                        60000],
      ['DZIKIR',     'Dzikir Pagi Sore',               9000],
    ];
    bukuSheet.getRange(2, 1, daftarBuku.length, 3).setValues(daftarBuku);
  }

  return 'Setup selesai';
}

// ── Handle HTTP request ───────────────────────────────────────────────────────
function doGet(e) {
  // Jika ada parameter 'payload', proses sebagai aksi data (dari browser fetch GET)
  if (e.parameter && e.parameter.payload) {
    try {
      const data = JSON.parse(e.parameter.payload);
      const action = data.action || 'getAll';

      if (action === 'add')          return jsonResponse(tambahPesanan(data));
      if (action === 'update')       return jsonResponse(updatePesanan(data));
      if (action === 'updateStatus') return jsonResponse(updateStatus(data.id, data.status));
      if (action === 'delete')       return jsonResponse(hapusPesanan(data.id));
      if (action === 'bulkAdd')      return jsonResponse(bulkTambah(data.pesanan));
      if (action === 'setup')        return jsonResponse({ message: setupSheet() });

      return jsonResponse({ error: 'Action tidak dikenal: ' + action });
    } catch (err) {
      return jsonResponse({ success: false, error: 'Parse error: ' + err.toString() });
    }
  }

  // Request GET biasa tanpa payload — baca data
  const action = e.parameter.action || 'getAll';
  if (action === 'getAll')          return jsonResponse(getAllPesanan());
  if (action === 'getByLembaga')    return jsonResponse(getPesananByLembaga(e.parameter.lembaga));
  if (action === 'setup')           return jsonResponse({ message: setupSheet() });

  return jsonResponse({ error: 'Action tidak dikenal' });
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const action = data.action || 'add';

    if (action === 'add')          return jsonResponse(tambahPesanan(data));
    if (action === 'update')       return jsonResponse(updatePesanan(data));
    if (action === 'updateStatus') return jsonResponse(updateStatus(data.id, data.status));
    if (action === 'delete')       return jsonResponse(hapusPesanan(data.id));
    if (action === 'bulkAdd')      return jsonResponse(bulkTambah(data.pesanan));

    return jsonResponse({ error: 'Action tidak dikenal' });
  } catch (err) {
    return jsonResponse({ success: false, error: err.toString() });
  }
}

// ── CRUD Functions ────────────────────────────────────────────────────────────
function getAllPesanan() {
  const sheet = getOrCreateSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];

  const data = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
  return data
    .filter(row => row[0]) // ada ID
    .map(row => rowToObject(row));
}

function getPesananByLembaga(lembaga) {
  return getAllPesanan().filter(p => p.lembaga === lembaga);
}

function tambahPesanan(data) {
  const sheet = getOrCreateSheet();
  const id = data.id || 'P' + Date.now();
  const row = objectToRow({ ...data, id });
  sheet.appendRow(row);
  autoFormatLastRow(sheet);
  return { success: true, id };
}

function bulkTambah(pesananArr) {
  if (!pesananArr || !pesananArr.length) return { success: false, error: 'Data kosong' };
  const sheet = getOrCreateSheet();
  pesananArr.forEach(data => {
    const id = data.id || 'P' + Date.now() + Math.random().toString(36).slice(2, 6);
    sheet.appendRow(objectToRow({ ...data, id }));
  });
  autoFormatLastRow(sheet);
  return { success: true, count: pesananArr.length };
}

function updatePesanan(data) {
  if (!data.id) return { success: false, error: 'ID tidak ada' };
  const sheet = getOrCreateSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return { success: false, error: 'Data kosong' };

  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues().flat();
  const rowIdx = ids.indexOf(data.id);
  if (rowIdx === -1) return { success: false, error: 'ID tidak ditemukan' };

  const row = objectToRow(data);
  sheet.getRange(rowIdx + 2, 1, 1, row.length).setValues([row]);
  autoFormatLastRow(sheet);
  return { success: true };
}

function updateStatus(id, status) {
  const sheet = getOrCreateSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return { success: false, error: 'Data kosong' };

  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues().flat();
  const rowIdx = ids.indexOf(id);
  if (rowIdx === -1) return { success: false, error: 'ID tidak ditemukan' };

  // Kolom Status = kolom 18 (index 17 = 0-based, +2 = row offset +1 header +1 = rowIdx+2)
  const statusColIdx = HEADERS.indexOf('Status') + 1;
  sheet.getRange(rowIdx + 2, statusColIdx).setValue(status);
  return { success: true };
}

function hapusPesanan(id) {
  const sheet = getOrCreateSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return { success: false, error: 'Data kosong' };

  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues().flat();
  const rowIdx = ids.indexOf(id);
  if (rowIdx === -1) return { success: false, error: 'ID tidak ditemukan' };

  sheet.deleteRow(rowIdx + 2);
  return { success: true };
}
function getOrCreateSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_PESANAN);
  if (!sheet) {
    setupSheet();
    sheet = ss.getSheetByName(SHEET_PESANAN);
  }
  return sheet;
}

function objectToRow(data) {
  // Konversi objek buku → harga masing-masing kolom
  const HARGA = {
    ABY:130000, FIKIH:80000, HADIST:37000, JURUMIYYAH:40000, TASRIF:34000,
    QOULU:30000, DURUS:32000, FIRQOTUN:19000, TARIKH:60000, DZIKIR:9000
  };
  const bukuValues = BUKU_KODE.map(k => (data.buku && data.buku[k]) ? HARGA[k] : 0);

  return [
    data.id || '',
    data.tanggal || new Date().toLocaleDateString('id-ID'),
    data.nik || '',
    data.nama || '',
    data.kelas || '',
    data.lembaga || '',
    ...bukuValues,
    data.jumlah || bukuValues.reduce((s, v) => s + v, 0),
    data.status || 'Belum Bayar',
    data.dicatatOleh || '',
  ];
}

function rowToObject(row) {
  const buku = {};
  const HARGA = {
    ABY:130000, FIKIH:80000, HADIST:37000, JURUMIYYAH:40000, TASRIF:34000,
    QOULU:30000, DURUS:32000, FIRQOTUN:19000, TARIKH:60000, DZIKIR:9000
  };
  BUKU_KODE.forEach((k, i) => {
    buku[k] = Number(row[6 + i]) > 0;
  });

  return {
    id: String(row[0]),
    tanggal: row[1] ? String(row[1]) : '',
    nik: String(row[2]),
    nama: String(row[3]),
    kelas: String(row[4]),
    lembaga: String(row[5]),
    buku,
    jumlah: Number(row[16]) || 0,
    status: String(row[17]) || 'Belum Bayar',
    dicatatOleh: String(row[18]) || '',
  };
}

function autoFormatLastRow(sheet) {
  const lastRow = sheet.getLastRow();
  const colCount = HEADERS.length;
  const range = sheet.getRange(lastRow, 1, 1, colCount);

  // Alternating row color
  if (lastRow % 2 === 0) {
    range.setBackground('#f0f4ff');
  } else {
    range.setBackground('#ffffff');
  }

  // Format kolom harga (7-16 = buku, 17 = jumlah)
  sheet.getRange(lastRow, 7, 1, 11)
    .setNumberFormat('"Rp"#,##0');
}

function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
