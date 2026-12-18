function getDashboardStats() {
  try {
    const ss = SpreadsheetApp.openByUrl(SPREADSHEET_URL);
    const sheet = ss.getSheetByName(SHEET_ABSENSI);
    
    if (!sheet) {
      return {
        status: 'error',
        message: 'Sheet DataAbsen tidak ditemukan'
      };
    }
    
    const dataRange = sheet.getDataRange();
    const values = dataRange.getValues();
    
    if (values.length <= 1) {
      return {
        status: 'success',
        totalRecords: 0,
        totalGuru: 0,
        hadirCount: 0,
        izinCount: 0,
        sakitCount: 0,
        alphaCount: 0,
        kegiatanCount: 0,
        todayRecords: 0
      };
    }
    
    const headers = values[0];
    const data = values.slice(1);
    
    const todayStr = Utilities.formatDate(new Date(), "GMT+7", "dd/MM/yyyy");
    
    let hadirCount = 0;
    let izinCount = 0;
    let sakitCount = 0;
    let alphaCount = 0;
    let todayRecords = 0;
    const kegiatanSet = new Set();
    const guruSet = new Set();
    
    data.forEach(row => {
      const tanggal = row[1];
      const status = row[6];
      const kegiatan = row[5];
      const namaGuru = row[3];
      
      if (tanggal === todayStr) {
        todayRecords++;
      }
      
      switch (status) {
        case 'Hadir': hadirCount++; break;
        case 'Izin': izinCount++; break;
        case 'Sakit': sakitCount++; break;
        case 'Alpha': alphaCount++; break;
      }
      
      kegiatanSet.add(kegiatan);
      guruSet.add(namaGuru);
    });
    
    return {
      status: 'success',
      totalRecords: data.length,
      totalGuru: guruSet.size,
      hadirCount: hadirCount,
      izinCount: izinCount,
      sakitCount: sakitCount,
      alphaCount: alphaCount,
      kegiatanCount: kegiatanSet.size,
      todayRecords: todayRecords,
      kegiatanList: Array.from(kegiatanSet),
      guruList: Array.from(guruSet)
    };
  } catch (error) {
    return {
      status: 'error',
      message: error.toString()
    };
  }
}

function getDailyReport() {
  try {
    const ss = SpreadsheetApp.openByUrl(SPREADSHEET_URL);
    const sheet = ss.getSheetByName(SHEET_ABSENSI);
    
    if (!sheet) {
      return {
        status: 'error',
        message: 'Sheet DataAbsen tidak ditemukan'
      };
    }
    
    const dataRange = sheet.getDataRange();
    const values = dataRange.getValues();
    
    if (values.length <= 1) {
      return {
        status: 'success',
        dailyReport: []
      };
    }
    
    const headers = values[0];
    const data = values.slice(1);
    
    const dailyReport = {};
    
    data.forEach(row => {
      const tanggal = row[1];
      const status = row[6];
      
      if (!dailyReport[tanggal]) {
        dailyReport[tanggal] = {
          tanggal: tanggal,
          hadir: 0,
          izin: 0,
          sakit: 0,
          alpha: 0,
          total: 0
        };
      }
      
      dailyReport[tanggal].total++;
      
      switch (status) {
        case 'Hadir': dailyReport[tanggal].hadir++; break;
        case 'Izin': dailyReport[tanggal].izin++; break;
        case 'Sakit': dailyReport[tanggal].sakit++; break;
        case 'Alpha': dailyReport[tanggal].alpha++; break;
      }
    });
    
    const reportArray = Object.values(dailyReport).sort((a, b) => {
      return new Date(b.tanggal) - new Date(a.tanggal);
    });
    
    return {
      status: 'success',
      dailyReport: reportArray,
      totalDays: reportArray.length
    };
  } catch (error) {
    return {
      status: 'error',
      message: error.toString()
    };
  }
}

function getKegiatanReport() {
  try {
    const ss = SpreadsheetApp.openByUrl(SPREADSHEET_URL);
    const sheet = ss.getSheetByName(SHEET_ABSENSI);
    
    if (!sheet) {
      return {
        status: 'error',
        message: 'Sheet DataAbsen tidak ditemukan'
      };
    }
    
    const dataRange = sheet.getDataRange();
    const values = dataRange.getValues();
    
    if (values.length <= 1) {
      return {
        status: 'success',
        kegiatanReport: []
      };
    }
    
    const data = values.slice(1);
    
    const kegiatanReport = {};
    
    data.forEach(row => {
      const kegiatan = row[5];
      const status = row[6];
      
      if (!kegiatanReport[kegiatan]) {
        kegiatanReport[kegiatan] = {
          kegiatan: kegiatan,
          hadir: 0,
          izin: 0,
          sakit: 0,
          alpha: 0,
          total: 0
        };
      }
      
      kegiatanReport[kegiatan].total++;
      
      switch (status) {
        case 'Hadir': kegiatanReport[kegiatan].hadir++; break;
        case 'Izin': kegiatanReport[kegiatan].izin++; break;
        case 'Sakit': kegiatanReport[kegiatan].sakit++; break;
        case 'Alpha': kegiatanReport[kegiatan].alpha++; break;
      }
    });
    
    const reportArray = Object.values(kegiatanReport).sort((a, b) => b.total - a.total);
    
    return {
      status: 'success',
      kegiatanReport: reportArray,
      totalKegiatan: reportArray.length
    };
  } catch (error) {
    return {
      status: 'error',
      message: error.toString()
    };
  }
}

function getGuruReport() {
  try {
    const ss = SpreadsheetApp.openByUrl(SPREADSHEET_URL);
    const sheet = ss.getSheetByName(SHEET_ABSENSI);
    
    if (!sheet) {
      return {
        status: 'error',
        message: 'Sheet DataAbsen tidak ditemukan'
      };
    }
    
    const dataRange = sheet.getDataRange();
    const values = dataRange.getValues();
    
    if (values.length <= 1) {
      return {
        status: 'success',
        guruReport: []
      };
    }
    
    const data = values.slice(1);
    
    const guruReport = {};
    
    data.forEach(row => {
      const namaGuru = row[3];
      const jabatan = row[4];
      const status = row[6];
      
      if (!guruReport[namaGuru]) {
        guruReport[namaGuru] = {
          namaGuru: namaGuru,
          jabatan: jabatan,
          hadir: 0,
          izin: 0,
          sakit: 0,
          alpha: 0,
          total: 0
        };
      }
      
      guruReport[namaGuru].total++;
      
      switch (status) {
        case 'Hadir': guruReport[namaGuru].hadir++; break;
        case 'Izin': guruReport[namaGuru].izin++; break;
        case 'Sakit': guruReport[namaGuru].sakit++; break;
        case 'Alpha': guruReport[namaGuru].alpha++; break;
      }
    });
    
    const reportArray = Object.values(guruReport).sort((a, b) => b.total - a.total);
    
    return {
      status: 'success',
      guruReport: reportArray,
      totalGuru: reportArray.length
    };
  } catch (error) {
    return {
      status: 'error',
      message: error.toString()
    };
  }
}
