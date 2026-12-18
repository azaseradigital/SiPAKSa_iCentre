// Laporan koordinator musyrif disimpan sebagai dokumen D1 koleksi
// `laporan_koordinator_musyrif` (id dokumen = id laporan) lewat /api/docs.
import { ref, onValue, set, push, remove, update } from '@/services/d1/rtdbShim';
import { LaporanKoordinatorMusyrif, PelanggaranSantriItem } from '@/types/laporanMusyrif';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { pelanggaranApi } from '@/services/sipaksaApi';

const DB_PATH = 'laporan_koordinator_musyrif';

export const LaporanMusyrifService = {
  /**
   * Berlangganan (realtime listen) ke semua data laporan koordinator musyrif
   */
  subscribe: (callback: (data: LaporanKoordinatorMusyrif[]) => void) => {
    const dbRef = ref(null, DB_PATH);
    const unsubscribe = onValue(dbRef, (snapshot) => {
      if (snapshot.exists()) {
        const val = snapshot.val();
        const list: LaporanKoordinatorMusyrif[] = Object.keys(val).map((key) => ({
          ...val[key],
          id: key,
          presensiMusyrifList: val[key].presensiMusyrifList || [],
          pelanggaranSantri: val[key].pelanggaranSantri || [],
        }));
        // Urutkan dari yang terbaru (berdasarkan createdAt descending)
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        callback(list);
      } else {
        callback([]);
      }
    }, (error) => {
      console.error('Error fetching laporan koordinator musyrif:', error);
      callback([]);
    });

    return unsubscribe;
  },

  /**
   * Menyimpan laporan baru atau mengupdate laporan yang sudah ada
   */
  save: async (data: Partial<LaporanKoordinatorMusyrif> & { id?: string }): Promise<string> => {
    const now = Date.now();
    const cleanPresensi = (data.presensiMusyrifList || []).map((m, idx) => ({
      id: m.id || `musyrif_${now}_${idx}`,
      musyrifName: m.musyrifName || '',
      asramaName: m.asramaName || '',
      status: m.status || 'Hadir',
      keterangan: m.keterangan || '',
      jamHadir: m.jamHadir || '',
    }));

    const cleanPelanggaran: PelanggaranSantriItem[] = (data.pelanggaranSantri || []).map((p, idx) => ({
      id: p.id || `vio_${now}_${idx}`,
      studentId: p.studentId || '',
      nama: p.nama || '',
      kelas: p.kelas || '',
      asrama: p.asrama || '',
      pelanggaran: p.pelanggaran || '',
      tindakan: p.tindakan || '',
      status: p.status || 'Diproses',
      points: typeof p.points === 'number' ? p.points : 1,
      syncedToPelanggaran: !!p.syncedToPelanggaran,
      pelanggaranDocId: p.pelanggaranDocId || '',
      tanggalPelanggaran: p.tanggalPelanggaran || data.tanggalLaporan || '',
    }));

    if (data.id) {
      // Update
      const recordRef = ref(null, `${DB_PATH}/${data.id}`);
      const payload: Partial<LaporanKoordinatorMusyrif> = {
        periode: data.periode || '',
        tanggalLaporan: data.tanggalLaporan || new Date().toISOString().split('T')[0],
        koordinatorName: data.koordinatorName || '',
        koordinatorUid: data.koordinatorUid || '',
        asrama: data.asrama || 'Semua Asrama',
        kehadiranMusyrif: data.kehadiranMusyrif || '',
        presensiMusyrifList: cleanPresensi,
        pelanggaranSantri: cleanPelanggaran,
        santriPerhatianKhusus: data.santriPerhatianKhusus || '',
        masalahAsrama: data.masalahAsrama || '',
        evaluasiMusyrif: data.evaluasiMusyrif || '',
        rekomendasi: data.rekomendasi || '',
        updatedAt: now,
      };
      await update(recordRef, payload);
      return data.id;
    } else {
      // Create new
      const listRef = ref(null, DB_PATH);
      const newRef = push(listRef);
      const id = newRef.key as string;
      const payload: LaporanKoordinatorMusyrif = {
        id,
        periode: data.periode || '',
        tanggalLaporan: data.tanggalLaporan || new Date().toISOString().split('T')[0],
        koordinatorName: data.koordinatorName || '',
        koordinatorUid: data.koordinatorUid || '',
        asrama: data.asrama || 'Semua Asrama',
        kehadiranMusyrif: data.kehadiranMusyrif || '',
        presensiMusyrifList: cleanPresensi,
        pelanggaranSantri: cleanPelanggaran,
        santriPerhatianKhusus: data.santriPerhatianKhusus || '',
        masalahAsrama: data.masalahAsrama || '',
        evaluasiMusyrif: data.evaluasiMusyrif || '',
        rekomendasi: data.rekomendasi || '',
        createdAt: now,
        updatedAt: now,
      };
      await set(newRef, payload);
      return id;
    }
  },

  /**
   * Mengambil data pelanggaran resmi terbaru dari Cloudflare D1 via API
   */
  fetchCentralViolations: async (limitCount = 60): Promise<any[]> => {
    try {
      const BASE_URL = import.meta.env.VITE_SIPAKSA_API_URL || 'https://sipaksa.azaseradigital.workers.dev';
      const qs = new URLSearchParams({ limit: String(limitCount) });
      const res = await fetch(`${BASE_URL}/api/pelanggaran?${qs}`);
      const json: any = await res.json();
      if (!json.ok || !Array.isArray(json.data)) return [];
      return json.data
        .filter((v: any) => !v.isDeleted)
        .map((v: any) => ({
          ...v,
          formattedDate: v.tanggal ? String(v.tanggal).split('T')[0] : '',
        }));
    } catch (err) {
      console.error('Error fetching central violations:', err);
      return [];
    }
  },

  /**
   * Menyinkronkan pelanggaran dari laporan koordinator musyrif ke database pusat /pelanggaran
   */
  syncViolationToCentralDB: async (
    item: PelanggaranSantriItem,
    pencatat: { uid?: string; name?: string },
    studentDetails?: { id?: string; points?: number; tingkat?: string; lembaga?: string }
  ): Promise<string> => {
    const rawDate = item.tanggalPelanggaran || (item as any).tanggal;
    const tanggalDate = rawDate ? new Date(rawDate) : new Date();
    const tanggalIso = `${tanggalDate.getFullYear()}-${String(tanggalDate.getMonth() + 1).padStart(2, '0')}-${String(tanggalDate.getDate()).padStart(2, '0')}`;
    const points = typeof item.points === 'number' ? item.points : 1;

    // 1. Simpan ke Cloudflare D1 (tabel pelanggaran). id deterministik dari baris
    //    laporan: menekan "Hubungkan" dua kali tidak melahirkan dua catatan.
    const sourceId = typeof (item as any).id === 'string' ? (item as any).id.trim() : '';
    const created = await pelanggaranApi.create({
      ...(sourceId ? { id: `musyrif_${sourceId}` } : {}),
      studentId: studentDetails?.id || (item as any).studentId || (item as any).santriId,
      namaSantri: item.nama || (item as any).namaSantri || '',
      kelas: item.kelas || '',
      asrama: item.asrama || (item as any).asrama || '',
      lembaga: studentDetails?.lembaga || studentDetails?.tingkat || '',
      tingkat: studentDetails?.tingkat || '',
      jenisPelanggaran: item.pelanggaran,
      keterangan: item.tindakan ? `Tindakan: ${item.tindakan}` : 'Dicatat melalui Laporan Koordinator Musyrif',
      pointsAdded: points,
      pencatatId: pencatat.uid || '',
      pencatatNama: pencatat.name || 'Koordinator Musyrif',
      sumber: 'Laporan Koordinator Musyrif',
      tanggal: tanggalIso,
      status: 'applied',
    } as any);

    // 2. Poin santri: dinaikkan oleh Worker dari nilai tersimpan di D1
    //    (points = points + ?). Pemanggil di bagian sini hanya membawa
    //    { id: santriId, points: 0 }, jadi menulis nilai absolut dari sini
    //    justru menimpa total poin santri dengan angka pelanggaran ini saja.
    return created.id;
  },

  /**
   * Menghapus laporan berdasarkan ID
   */
  delete: async (id: string): Promise<void> => {
    const recordRef = ref(null, `${DB_PATH}/${id}`);
    await remove(recordRef);
  },

  /**
   * Format teks untuk disalin dan dikirim ke WhatsApp persis sesuai format yang diminta
   */
  formatForWhatsApp: (laporan: Partial<LaporanKoordinatorMusyrif>): string => {
    const lines: string[] = [];

    lines.push('*Laporan Koordinator Musyrif*');
    if (laporan.asrama && laporan.asrama !== 'Semua Asrama') {
      lines.push(`Asrama: ${laporan.asrama}`);
    }
    lines.push(`Periode: ${laporan.periode || '..............'}`);
    if (laporan.tanggalLaporan) {
      lines.push(`Tanggal: ${laporan.tanggalLaporan}`);
    }
    if (laporan.koordinatorName) {
      lines.push(`Koordinator: ${laporan.koordinatorName}`);
    }
    lines.push('');

    // 1. Kehadiran musyrif
    lines.push('1. Kehadiran musyrif:');
    if (laporan.presensiMusyrifList && laporan.presensiMusyrifList.length > 0) {
      laporan.presensiMusyrifList.forEach(m => {
        const statusEmoji = m.status === 'Hadir' ? '✅' : m.status === 'Izin' ? 'ℹ️' : m.status === 'Sakit' ? '🏥' : '⚠️';
        const jam = m.jamHadir ? ` (${m.jamHadir})` : '';
        const ket = m.keterangan ? ` - ${m.keterangan}` : '';
        lines.push(`• ${m.musyrifName} [${m.asramaName}]: ${statusEmoji} ${m.status}${jam}${ket}`);
      });
      if (laporan.kehadiranMusyrif?.trim()) {
        lines.push(`Catatan: ${laporan.kehadiranMusyrif.trim()}`);
      }
    } else {
      lines.push(laporan.kehadiranMusyrif?.trim() ? laporan.kehadiranMusyrif.trim() : '.........');
    }
    lines.push('');

    // 2. Pelanggaran santri
    lines.push('2. Pelanggaran santri:');
    const violations = laporan.pelanggaranSantri || [];
    if (violations.length === 0) {
      lines.push('• (Nihil / Tidak ada pelanggaran tercatat)');
    } else {
      violations.forEach((v, idx) => {
        if (violations.length > 1) {
          lines.push(`*[Santri #${idx + 1}]*`);
        }
        lines.push(`• Nama: ${v.nama || '-'}`);
        lines.push(`• Kelas: ${v.kelas || '-'}`);
        lines.push(`• Pelanggaran: ${v.pelanggaran || '-'}`);
        lines.push(`• Tindakan: ${v.tindakan || '-'}`);
        lines.push(`• Status: ${v.status || '-'}`);
        if (idx < violations.length - 1) {
          lines.push('');
        }
      });
    }
    lines.push('');

    // 3. Santri yang perlu perhatian khusus
    lines.push('3. Santri yang perlu perhatian khusus:');
    lines.push(laporan.santriPerhatianKhusus?.trim() ? laporan.santriPerhatianKhusus.trim() : '.........');
    lines.push('');

    // 4. Masalah asrama
    lines.push('4. Masalah asrama:');
    lines.push(laporan.masalahAsrama?.trim() ? laporan.masalahAsrama.trim() : '.........');
    lines.push('');

    // 5. Evaluasi musyrif
    lines.push('5. Evaluasi musyrif:');
    lines.push(laporan.evaluasiMusyrif?.trim() ? laporan.evaluasiMusyrif.trim() : '.........');
    lines.push('');

    // 6. Rekomendasi
    lines.push('6. Rekomendasi:');
    lines.push(laporan.rekomendasi?.trim() ? laporan.rekomendasi.trim() : '.........');

    return lines.join('\n');
  },

  /**
   * Ekspor dokumen PDF resmi Laporan Koordinator Musyrif
   */
  exportPdf: (laporan: LaporanKoordinatorMusyrif) => {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    let currentY = 16;

    // Kop Surat Resmi Ponpes Islamic Centre At-Tauhid
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('PONDOK PESANTREN ISLAMIC CENTRE AT-TAUHID', pageWidth / 2, currentY, { align: 'center' });
    currentY += 6;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text('BAGIAN KESANTRIAN & KEPENGASUHAN ASRAMA', pageWidth / 2, currentY, { align: 'center' });
    currentY += 4;
    doc.setFontSize(8);
    doc.setTextColor(100);
    doc.text('Sistem Informasi Terpadu iCentre SiPAKSa At-Tauhid', pageWidth / 2, currentY, { align: 'center' });
    doc.setTextColor(0);
    currentY += 4;

    // Garis Kop
    doc.setLineWidth(0.8);
    doc.line(14, currentY, pageWidth - 14, currentY);
    doc.setLineWidth(0.2);
    doc.line(14, currentY + 1, pageWidth - 14, currentY + 1);
    currentY += 8;

    // Judul Dokumen
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('LAPORAN KOORDINATOR MUSYRIF', pageWidth / 2, currentY, { align: 'center' });
    currentY += 7;

    // Metadata Laporan
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    const leftX = 16;
    const col2X = 110;

    doc.setFont('helvetica', 'bold');
    doc.text('Periode:', leftX, currentY);
    doc.setFont('helvetica', 'normal');
    doc.text(laporan.periode || '-', leftX + 22, currentY);

    doc.setFont('helvetica', 'bold');
    doc.text('Tanggal:', col2X, currentY);
    doc.setFont('helvetica', 'normal');
    doc.text(laporan.tanggalLaporan || '-', col2X + 20, currentY);
    currentY += 5;

    doc.setFont('helvetica', 'bold');
    doc.text('Koordinator:', leftX, currentY);
    doc.setFont('helvetica', 'normal');
    doc.text(laporan.koordinatorName || '-', leftX + 22, currentY);

    doc.setFont('helvetica', 'bold');
    doc.text('Asrama:', col2X, currentY);
    doc.setFont('helvetica', 'normal');
    doc.text(laporan.asrama || 'Semua Asrama', col2X + 20, currentY);
    currentY += 8;

    const checkPageBreak = (neededHeight: number) => {
      if (currentY + neededHeight > 275) {
        doc.addPage();
        currentY = 20;
      }
    };

    // Helper untuk render section dengan nomor
    const renderSection = (num: number, title: string, content: string) => {
      checkPageBreak(15);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.text(`${num}. ${title}:`, leftX, currentY);
      currentY += 5;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      const text = content?.trim() || '(Tidak ada catatan)';
      const splitText = doc.splitTextToSize(text, pageWidth - 32);
      checkPageBreak(splitText.length * 4.5 + 4);
      doc.text(splitText, leftX + 4, currentY);
      currentY += splitText.length * 4.5 + 5;
    };

    // 1. Kehadiran musyrif
    checkPageBreak(20);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('1. Kehadiran musyrif:', leftX, currentY);
    currentY += 4;

    const presensiList = laporan.presensiMusyrifList || [];
    if (presensiList.length > 0) {
      const presensiTableBody = presensiList.map((m, i) => [
        (i + 1).toString(),
        m.musyrifName || '-',
        m.asramaName || '-',
        m.status || 'Hadir',
        m.jamHadir || '-',
        m.keterangan || '-',
      ]);

      (doc as any).autoTable({
        startY: currentY,
        head: [['No', 'Nama Musyrif', 'Asrama', 'Status', 'Waktu', 'Keterangan']],
        body: presensiTableBody,
        margin: { left: 16, right: 16 },
        styles: { fontSize: 8, cellPadding: 1.8 },
        headStyles: { fillColor: [16, 78, 45], textColor: 255, fontStyle: 'bold' },
        columnStyles: {
          0: { cellWidth: 10, halign: 'center' },
          1: { cellWidth: 42 },
          2: { cellWidth: 32 },
          3: { cellWidth: 22, halign: 'center' },
          4: { cellWidth: 20, halign: 'center' },
          5: { cellWidth: 52 },
        },
      });

      currentY = (doc as any).lastAutoTable.finalY + 4;
      if (laporan.kehadiranMusyrif?.trim()) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8.5);
        const noteText = `Catatan: ${laporan.kehadiranMusyrif.trim()}`;
        const splitNote = doc.splitTextToSize(noteText, pageWidth - 32);
        checkPageBreak(splitNote.length * 4 + 4);
        doc.text(splitNote, leftX + 2, currentY);
        currentY += splitNote.length * 4 + 4;
      }
    } else {
      renderSection(1, 'Kehadiran musyrif', laporan.kehadiranMusyrif);
    }

    // 2. Pelanggaran santri (Tabel)
    checkPageBreak(25);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('2. Pelanggaran santri:', leftX, currentY);
    currentY += 4;

    const violations = laporan.pelanggaranSantri || [];
    if (violations.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9);
      doc.text('(Nihil / Tidak ada pelanggaran)', leftX + 4, currentY);
      currentY += 8;
    } else {
      const tableBody = violations.map((v, i) => [
        (i + 1).toString(),
        v.nama || '-',
        v.kelas || '-',
        v.pelanggaran || '-',
        v.tindakan || '-',
        v.status || '-',
      ]);

      (doc as any).autoTable({
        startY: currentY,
        head: [['No', 'Nama Santri', 'Kelas', 'Pelanggaran', 'Tindakan', 'Status']],
        body: tableBody,
        margin: { left: 16, right: 16 },
        styles: { fontSize: 8, cellPadding: 2 },
        headStyles: { fillColor: [16, 78, 45], textColor: 255, fontStyle: 'bold' },
        columnStyles: {
          0: { cellWidth: 10, halign: 'center' },
          1: { cellWidth: 40 },
          2: { cellWidth: 20 },
          3: { cellWidth: 42 },
          4: { cellWidth: 40 },
          5: { cellWidth: 26 },
        },
      });

      currentY = (doc as any).lastAutoTable.finalY + 6;
    }

    // 3. Santri yang perlu perhatian khusus
    renderSection(3, 'Santri yang perlu perhatian khusus', laporan.santriPerhatianKhusus);

    // 4. Masalah asrama
    renderSection(4, 'Masalah asrama', laporan.masalahAsrama);

    // 5. Evaluasi musyrif
    renderSection(5, 'Evaluasi musyrif', laporan.evaluasiMusyrif);

    // 6. Rekomendasi
    renderSection(6, 'Rekomendasi', laporan.rekomendasi);

    // Tanda Tangan
    checkPageBreak(35);
    currentY += 4;
    const signY = currentY;
    const signLeftX = 26;
    const signRightX = pageWidth - 70;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text('Mengetahui,', signLeftX, signY);
    doc.text('Kepala Kesantrian / Mudir', signLeftX, signY + 4);
    doc.text('( ........................................ )', signLeftX, signY + 24);

    doc.text('Pangkalpinang, ' + (laporan.tanggalLaporan || '-'), signRightX, signY);
    doc.text('Koordinator Musyrif,', signRightX, signY + 4);
    doc.setFont('helvetica', 'bold');
    doc.text(laporan.koordinatorName || '( ........................................ )', signRightX, signY + 24);

    // Simpan file
    const safeFilename = `Laporan_Koordinator_Musyrif_${(laporan.periode || 'Periode').replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
    doc.save(safeFilename);
  },
};
