const SPREADSHEET_URL = 'https://docs.google.com/spreadsheets/d/1y_PDaEsumxXpYVe650GmHfQkoVWoS_lVCnXwRhqlJR8/edit?gid=496729660';
const SHEET_ABSENSI = 'DataAbsen';
const SHEET_GURU = 'DaftarGuru';
const SHEET_KEGIATAN = 'DaftarKegiatan';

function doGet(e) {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Absensi Guru - Tahsin & PTK')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .setSandboxMode(HtmlService.SandboxMode.IFRAME)
    .setFaviconUrl('https://www.google.com/images/icons/product/drive-32.png');
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const output = submitAbsensi(data);
    return ContentService.createTextOutput(JSON.stringify(output))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({
      status: 'error',
      message: error.toString()
    }))
    .setMimeType(ContentService.MimeType.JSON);
  }
}

function getDataGuru() {
  try {
    const ss = SpreadsheetApp.openByUrl(SPREADSHEET_URL);
    const sheet = ss.getSheetByName(SHEET_GURU);
    
    if (!sheet) {
      return {
        status: 'error',
        message: 'Sheet DaftarGuru tidak ditemukan'
      };
    }
    
    const dataRange = sheet.getDataRange();
    const values = dataRange.getValues();
    
    if (values.length <= 1) {
      return {
        status: 'error',
        message: 'Tidak ada data guru dalam sheet'
      };
    }
    
    const data = values.slice(1).map(row => ({
      nama: row[0],
      jabatan: row[1]
    }));
    
    return {
      status: 'success',
      data: data
    };
  } catch (error) {
    return {
      status: 'error',
      message: error.toString()
    };
  }
}

function getDaftarKegiatan() {
  try {
    const ss = SpreadsheetApp.openByUrl(SPREADSHEET_URL);
    const sheet = ss.getSheetByName(SHEET_KEGIATAN);
    
    if (!sheet) {
      return {
        status: 'error',
        message: 'Sheet DaftarKegiatan tidak ditemukan'
      };
    }
    
    const dataRange = sheet.getDataRange();
    const values = dataRange.getValues();
    
    if (values.length <= 1) {
      return {
        status: 'error',
        message: 'Tidak ada data kegiatan dalam sheet'
      };
    }
    
    const data = values.slice(1).map(row => ({
      namaKegiatan: row[0],
      kategori: row[1]
    }));
    
    return {
      status: 'success',
      data: data
    };
  } catch (error) {
    return {
      status: 'error',
      message: error.toString()
    };
  }
}

function submitAbsensi(data) {
  try {
    const ss = SpreadsheetApp.openByUrl(SPREADSHEET_URL);
    let sheet = ss.getSheetByName(SHEET_ABSENSI);
    
    if (!sheet) {
      sheet = ss.insertSheet(SHEET_ABSENSI);
      sheet.appendRow([
        'Timestamp',
        'Tanggal',
        'Jam Masuk',
        'Nama Guru',
        'Jabatan',
        'Kegiatan',
        'Status',
        'Keterangan'
      ]);
    }
    
    const now = new Date();
    const timestamp = Utilities.formatDate(now, "GMT+7", "dd/MM/yyyy HH:mm:ss");
    const tanggal = Utilities.formatDate(new Date(data.tanggal), "GMT+7", "dd/MM/yyyy");
    
    sheet.appendRow([
      timestamp,
      tanggal,
      data.jamMasuk,
      data.namaGuru,
      data.jabatan,
      data.kegiatan,
      data.status,
      data.keterangan
    ]);
    
    return {
      status: 'success',
      message: 'Absensi berhasil disimpan'
    };
  } catch (error) {
    return {
      status: 'error',
      message: error.toString()
    };
  }
}
