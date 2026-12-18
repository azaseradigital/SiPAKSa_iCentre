import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

const HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Ahad'];

export const exportJadwalToPDF = (jadwals: any[], gurus: any[], lokasis: any[], shifts: any[]) => {
  const doc = new jsPDF('landscape');
  
  doc.setFontSize(16);
  doc.text('Jadwal Piket Guru', 14, 20);
  
  doc.setFontSize(10);
  doc.text(`Tanggal Cetak: ${new Date().toLocaleDateString('id-ID')}`, 14, 28);

  const tableData: any[] = [];

  shifts.forEach(shift => {
    const validLokasis = lokasis.filter(lok => !shift.lokasi_ids || shift.lokasi_ids.length === 0 || shift.lokasi_ids.includes(lok.id));
    
    validLokasis.forEach((lok, index) => {
      const row: any[] = [];
      
      // First column: Shift (merged using rowSpan)
      if (index === 0) {
        row.push({
          content: `${shift.nama}\n${shift.jam_mulai} - ${shift.jam_selesai}`,
          rowSpan: validLokasis.length,
          styles: { valign: 'middle', fontStyle: 'bold' }
        });
      }
      
      // Second column: Lokasi
      row.push({
        content: lok.nama,
        styles: { fontStyle: 'bold', textColor: [71, 85, 105] }
      });
      
      // Hari columns
      HARI.forEach(hari => {
        let cellText = '';
        const itemJadwals = jadwals.filter(j => j.hari === hari && j.shift_id === shift.id && j.lokasi_id === lok.id);
        
        if (itemJadwals.length > 0) {
          itemJadwals.forEach(item => {
            const guru = gurus.find(g => g.id === item.guru_id);
            if (guru) {
              cellText += `${guru.nama}\n`;
            }
          });
        }
        
        row.push(cellText.trim());
      });
      
      tableData.push(row);
    });
  });

  autoTable(doc, {
    head: [['Shift / Waktu', 'Lokasi', ...HARI]],
    body: tableData,
    startY: 35,
    styles: { fontSize: 8, cellPadding: 3, valign: 'top' },
    headStyles: { fillColor: [16, 185, 129] },
    columnStyles: {
      0: { cellWidth: 35, fontStyle: 'bold' },
      1: { cellWidth: 35 } // Width for Lokasi
    },
    theme: 'grid',
    rowPageBreak: 'avoid'
  });

  doc.save('Jadwal_Piket.pdf');
};

export const exportJadwalToExcel = (jadwals: any[], gurus: any[], lokasis: any[], shifts: any[]) => {
  const exportData: any[] = [];

  shifts.forEach(shift => {
    HARI.forEach(hari => {
      const validLokasis = lokasis.filter(lok => !shift.lokasi_ids || shift.lokasi_ids.length === 0 || shift.lokasi_ids.includes(lok.id));
      validLokasis.forEach(lok => {
        const itemJadwals = jadwals.filter(j => j.hari === hari && j.shift_id === shift.id && j.lokasi_id === lok.id);
        
        if (itemJadwals.length > 0) {
          itemJadwals.forEach(item => {
            const guru = gurus.find(g => g.id === item.guru_id);
            exportData.push({
              Hari: hari,
              Shift: shift.nama,
              'Jam Mulai': shift.jam_mulai,
              'Jam Selesai': shift.jam_selesai,
              Lokasi: lok.nama,
              Guru: guru?.nama || 'Unknown'
            });
          });
        } else {
          // Empty slot
          exportData.push({
            Hari: hari,
            Shift: shift.nama,
            'Jam Mulai': shift.jam_mulai,
            'Jam Selesai': shift.jam_selesai,
            Lokasi: lok.nama,
            Guru: ''
          });
        }
      });
    });
  });

  const ws = XLSX.utils.json_to_sheet(exportData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Piket Guru");
  XLSX.writeFile(wb, "Piket_Guru.xlsx");
};

export const parseExcelToJadwals = async (file: File, gurus: any[], lokasis: any[], shifts: any[]): Promise<any[]> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const json = XLSX.utils.sheet_to_json(worksheet) as any[];

        const newJadwals: any[] = [];

        json.forEach(row => {
          if (!row.Hari || !row.Shift || !row.Lokasi || !row.Guru) return;
          if (row.Guru.trim() === '') return;

          const hari = row.Hari;
          const shiftName = row.Shift;
          const lokasiName = row.Lokasi;
          const guruName = row.Guru;

          const shift = shifts.find(s => s.nama.toLowerCase() === shiftName.toLowerCase());
          const lokasi = lokasis.find(l => l.nama.toLowerCase() === lokasiName.toLowerCase());
          const guru = gurus.find(g => g.nama.toLowerCase() === guruName.toLowerCase());

          if (shift && lokasi && guru) {
            newJadwals.push({
              hari,
              shift_id: shift.id,
              lokasi_id: lokasi.id,
              guru_id: guru.id,
              status: 'aktif'
            });
          }
        });

        resolve(newJadwals);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = (err) => reject(err);
    reader.readAsBinaryString(file);
  });
};
