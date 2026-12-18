function filterByDate(startDate, endDate) {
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
        filteredData: []
      };
    }
    
    const headers = values[0];
    const data = values.slice(1);
    
    let filteredData = data.filter(row => {
      const rowDate = row[1];
      
      if (startDate && rowDate < startDate) return false;
      if (endDate && rowDate > endDate) return false;
      
      return true;
    });
    
    return {
      status: 'success',
      headers: headers,
      filteredData: filteredData,
      totalRecords: filteredData.length
    };
  } catch (error) {
    return {
      status: 'error',
      message: error.toString()
    };
  }
}

function filterByKegiatan(kegiatan) {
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
        filteredData: []
      };
    }
    
    const headers = values[0];
    const data = values.slice(1);
    
    let filteredData = data.filter(row => {
      const rowKegiatan = row[5];
      
      if (kegiatan && rowKegiatan !== kegiatan) return false;
      
      return true;
    });
    
    return {
      status: 'success',
      headers: headers,
      filteredData: filteredData,
      totalRecords: filteredData.length
    };
  } catch (error) {
    return {
      status: 'error',
      message: error.toString()
    };
  }
}

function filterByStatus(status) {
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
        filteredData: []
      };
    }
    
    const headers = values[0];
    const data = values.slice(1);
    
    let filteredData = data.filter(row => {
      const rowStatus = row[6];
      
      if (status && rowStatus !== status) return false;
      
      return true;
    });
    
    return {
      status: 'success',
      headers: headers,
      filteredData: filteredData,
      totalRecords: filteredData.length
    };
  } catch (error) {
    return {
      status: 'error',
      message: error.toString()
    };
  }
}

function filterByGuru(namaGuru) {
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
        filteredData: []
      };
    }
    
    const headers = values[0];
    const data = values.slice(1);
    
    let filteredData = data.filter(row => {
      const rowNamaGuru = row[3];
      
      if (namaGuru && rowNamaGuru !== namaGuru) return false;
      
      return true;
    });
    
    return {
      status: 'success',
      headers: headers,
      filteredData: filteredData,
      totalRecords: filteredData.length
    };
  } catch (error) {
    return {
      status: 'error',
      message: error.toString()
    };
  }
}

function advancedFilter(startDate, endDate, kegiatan, status, namaGuru) {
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
        filteredData: []
      };
    }
    
    const headers = values[0];
    const data = values.slice(1);
    
    let filteredData = data.filter(row => {
      const rowDate = row[1];
      const rowKegiatan = row[5];
      const rowStatus = row[6];
      const rowNamaGuru = row[3];
      
      if (startDate && rowDate < startDate) return false;
      if (endDate && rowDate > endDate) return false;
      if (kegiatan && rowKegiatan !== kegiatan) return false;
      if (status && rowStatus !== status) return false;
      if (namaGuru && rowNamaGuru !== namaGuru) return false;
      
      return true;
    });
    
    return {
      status: 'success',
      headers: headers,
      filteredData: filteredData,
      totalRecords: filteredData.length,
      filters: {
        startDate: startDate,
        endDate: endDate,
        kegiatan: kegiatan,
        status: status,
        namaGuru: namaGuru
      }
    };
  } catch (error) {
    return {
      status: 'error',
      message: error.toString()
    };
  }
}
