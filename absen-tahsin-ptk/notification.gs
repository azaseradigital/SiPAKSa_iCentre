function sendEmailNotification(email, subject, message) {
  try {
    MailApp.sendEmail({
      to: email,
      subject: subject,
      htmlBody: message
    });
    
    return {
      status: 'success',
      message: 'Email terkirim ke ' + email
    };
  } catch (error) {
    return {
      status: 'error',
      message: error.toString()
    };
  }
}

function sendAbsensiNotification(namaGuru, jabatan, kegiatan, status, keterangan) {
  try {
    const ss = SpreadsheetApp.openByUrl(SPREADSHEET_URL);
    const sheet = ss.getSheetByName('DaftarGuru');
    
    if (!sheet) {
      return {
        status: 'error',
        message: 'Sheet DaftarGuru tidak ditemukan'
      };
    }
    
    const dataRange = sheet.getDataRange();
    const values = dataRange.getValues();
    
    let adminEmail = null;
    
    for (let i = 1; i < values.length; i++) {
      if (values[i][1] && values[i][1].toLowerCase().includes('admin')) {
        adminEmail = values[i][2] || 'admin@school.com';
        break;
      }
    }
    
    if (!adminEmail) {
      adminEmail = Session.getActiveUser().getEmail();
    }
    
    const now = new Date();
    const timestamp = Utilities.formatDate(now, "GMT+7", "dd/MM/yyyy HH:mm:ss");
    const tanggal = Utilities.formatDate(now, "GMT+7", "dd/MM/yyyy");
    
    const emailSubject = `🔔 Absensi PTK Baru - ${namaGuru}`;
    
    const emailBody = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #667eea;">🔔 Notifikasi Absensi PTK Baru</h2>
        
        <div style="background: #f3f4f6; padding: 20px; border-radius: 10px; margin: 20px 0;">
          <h3 style="color: #333; margin-top: 0;">Data Absensi</h3>
          
          <table style="width: 100%; border-collapse: collapse; margin-top: 10px;">
            <tr>
              <td style="padding: 10px; border-bottom: 1px solid #ddd;"><strong>Tanggal:</strong></td>
              <td style="padding: 10px; border-bottom: 1px solid #ddd;">${tanggal}</td>
            </tr>
            <tr>
              <td style="padding: 10px; border-bottom: 1px solid #ddd;"><strong>Waktu:</strong></td>
              <td style="padding: 10px; border-bottom: 1px solid #ddd;">${timestamp}</td>
            </tr>
            <tr>
              <td style="padding: 10px; border-bottom: 1px solid #ddd;"><strong>Nama Guru:</strong></td>
              <td style="padding: 10px; border-bottom: 1px solid #ddd;">${namaGuru}</td>
            </tr>
            <tr>
              <td style="padding: 10px; border-bottom: 1px solid #ddd;"><strong>Jabatan:</strong></td>
              <td style="padding: 10px; border-bottom: 1px solid #ddd;">${jabatan}</td>
            </tr>
            <tr>
              <td style="padding: 10px; border-bottom: 1px solid #ddd;"><strong>Kegiatan:</strong></td>
              <td style="padding: 10px; border-bottom: 1px solid #ddd;">${kegiatan}</td>
            </tr>
            <tr>
              <td style="padding: 10px; border-bottom: 1px solid #ddd;"><strong>Status:</strong></td>
              <td style="padding: 10px; border-bottom: 1px solid #ddd; color: ${getStatusColor(status)};">${status}</td>
            </tr>
            ${keterangan ? `<tr>
              <td style="padding: 10px; border-bottom: 1px solid #ddd;"><strong>Keterangan:</strong></td>
              <td style="padding: 10px; border-bottom: 1px solid #ddd;">${keterangan}</td>
            </tr>` : ''}
          </table>
        </div>
        
        <p style="color: #666; font-size: 14px;">Terima kasih atas kehadiran dan kontribusi Anda dalam kegiatan PTK.</p>
        
        <div style="background: #667eea; color: white; padding: 15px; border-radius: 10px; text-align: center; margin-top: 20px;">
          <p style="margin: 0; font-size: 16px;">Absensi PTK - Sistem Informasi Kehadiran</p>
          <p style="margin: 5px 0 0 0; font-size: 12px; opacity: 0.8;">Ponpes IC At Tauhid</p>
        </div>
      </div>
    `;
    
    MailApp.sendEmail({
      to: adminEmail,
      subject: emailSubject,
      htmlBody: emailBody
    });
    
    return {
      status: 'success',
      message: 'Notifikasi email terkirim ke ' + adminEmail
    };
  } catch (error) {
    return {
      status: 'error',
      message: error.toString()
    };
  }
}

function getStatusColor(status) {
  switch (status) {
    case 'Hadir': return '#10b981';
    case 'Izin': return '#f59e0b';
    case 'Sakit': return '#f97316';
    case 'Alpha': return '#ef4444';
    default: return '#374151';
  }
}

function sendDailySummary() {
  try {
    const stats = getDashboardStats();
    
    if (stats.status !== 'success') {
      return {
        status: 'error',
        message: stats.message
      };
    }
    
    const emailSubject = `📊 Ringkasan Absensi PTK Harian - ${Utilities.formatDate(new Date(), "GMT+7", "dd/MM/yyyy")}`;
    
    const emailBody = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #667eea;">📊 Ringkasan Absensi PTK Harian</h2>
        
        <div style="background: #f3f4f6; padding: 20px; border-radius: 10px; margin: 20px 0;">
          <h3 style="color: #333; margin-top: 0;">Statistik Hari Ini</h3>
          
          <table style="width: 100%; border-collapse: collapse; margin-top: 10px;">
            <tr>
              <td style="padding: 10px; border-bottom: 1px solid #ddd;"><strong>Total Absensi:</strong></td>
              <td style="padding: 10px; border-bottom: 1px solid #ddd;">${stats.todayRecords}</td>
            </tr>
            <tr>
              <td style="padding: 10px; border-bottom: 1px solid #ddd;"><strong>Hadir:</strong></td>
              <td style="padding: 10px; border-bottom: 1px solid #ddd; color: #10b981;">${stats.hadirCount}</td>
            </tr>
            <tr>
              <td style="padding: 10px; border-bottom: 1px solid #ddd;"><strong>Izin:</strong></td>
              <td style="padding: 10px; border-bottom: 1px solid #ddd; color: #f59e0b;">${stats.izinCount}</td>
            </tr>
            <tr>
              <td style="padding: 10px; border-bottom: 1px solid #ddd;"><strong>Sakit:</strong></td>
              <td style="padding: 10px; border-bottom: 1px solid #ddd; color: #f97316;">${stats.sakitCount}</td>
            </tr>
            <tr>
              <td style="padding: 10px; border-bottom: 1px solid #ddd;"><strong>Alpha:</strong></td>
              <td style="padding: 10px; border-bottom: 1px solid #ddd; color: #ef4444;">${stats.alphaCount}</td>
            </tr>
          </table>
        </div>
        
        <p style="color: #666; font-size: 14px;">Total guru yang terdaftar: ${stats.totalGuru}</p>
        <p style="color: #666; font-size: 14px;">Total kegiatan: ${stats.kegiatanCount}</p>
        
        <div style="background: #667eea; color: white; padding: 15px; border-radius: 10px; text-align: center; margin-top: 20px;">
          <p style="margin: 0; font-size: 16px;">Absensi PTK - Sistem Informasi Kehadiran</p>
          <p style="margin: 5px 0 0 0; font-size: 12px; opacity: 0.8;">Ponpes IC At Tauhid</p>
        </div>
      </div>
    `;
    
    const adminEmail = Session.getActiveUser().getEmail();
    
    MailApp.sendEmail({
      to: adminEmail,
      subject: emailSubject,
      htmlBody: emailBody
    });
    
    return {
      status: 'success',
      message: 'Email ringkasan harian terkirim ke ' + adminEmail
    };
  } catch (error) {
    return {
      status: 'error',
      message: error.toString()
    };
  }
}
