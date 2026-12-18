function exportToExcel() {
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
        status: 'error',
        message: 'Tidak ada data untuk diekspor'
      };
    }
    
    const csvContent = convertToCSV(values);
    const blob = Utilities.newBlob(csvContent, 'text/csv', 'Absensi_PTK_' + new Date().toISOString().split('T')[0] + '.csv');
    
    return {
      status: 'success',
      url: blob.getUrl(),
      fileName: blob.getName(),
      fileSize: blob.getBytes().length
    };
  } catch (error) {
    return {
      status: 'error',
      message: error.toString()
    };
  }
}

function exportToPDF() {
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
        status: 'error',
        message: 'Tidak ada data untuk diekspor'
      };
    }
    
    const tempSS = SpreadsheetApp.create('Temp PDF Export');
    const tempSheet = tempSS.getActiveSheet();
    tempSheet.getRange(1, 1, values.length, values[0].length).setValues(values);
    
    const pdfBlob = tempSS.getBlob().getAs('application/pdf')
      .setName('Absensi_PTK_' + new Date().toISOString().split('T')[0] + '.pdf');
    
    DriveApp.getRootFolder().createFile(pdfBlob);
    
    tempSS.clear();
    tempSS.clear();
    
    return {
      status: 'success',
      url: pdfBlob.getUrl(),
      fileName: pdfBlob.getName(),
      fileSize: pdfBlob.getBytes().length
    };
  } catch (error) {
    return {
      status: 'error',
      message: error.toString()
    };
  }
}

function convertToCSV(arr) {
  const array = arr || [];
  let str = '';
  
  for (let i = 0; i < array.length; i++) {
    let line = '';
    for (let j = 0; j < array[i].length; j++) {
      if (line !== '') line += ',';
      line += array[i][j];
    }
    str += line + '\r\n';
  }
  
  return str;
}

function getFilteredData(filterDate, filterKegiatan) {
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
        status: 'error',
        message: 'Tidak ada data'
      };
    }
    
    const headers = values[0];
    const data = values.slice(1);
    
    let filteredData = data.filter(row => {
      if (filterDate) {
        const rowDate = row[1];
        if (rowDate !== filterDate) return false;
      }
      
      if (filterKegiatan) {
        const rowKegiatan = row[5];
        if (rowKegiatan !== filterKegiatan) return false;
      }
      
      return true;
    });
    
    return {
      status: 'success',
      headers: headers,
      data: filteredData,
      totalRecords: filteredData.length
    };
  } catch (error) {
    return {
      status: 'error',
      message: error.toString()
    };
  }
}
