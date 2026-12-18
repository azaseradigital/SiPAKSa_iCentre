import React, { useState } from 'react';
import { StaffMusyrif, MusyrifAttendance, AttendanceStatus } from '../types';
import { Users, CheckCircle2, AlertCircle, Clock, Check, Sparkles } from 'lucide-react';

interface Props {
  kehadiranText: string;
  kehadiranDetail: MusyrifAttendance[];
  staffList: StaffMusyrif[];
  onTextChange: (text: string) => void;
  onDetailChange: (detail: MusyrifAttendance[]) => void;
}

const STATUS_OPTIONS: AttendanceStatus[] = ['Hadir', 'Izin', 'Sakit', 'Alpa', 'Tugas Luar'];

export const KehadiranMusyrifSection: React.FC<Props> = ({
  kehadiranText,
  kehadiranDetail,
  staffList,
  onTextChange,
  onDetailChange
}) => {
  const [showRoster, setShowRoster] = useState(false);

  // Initialize or align attendance list with current staffList
  const currentDetail: MusyrifAttendance[] = staffList.map((st) => {
    const existing = kehadiranDetail.find((d) => d.staffId === st.id);
    return {
      ...(existing || {
        staffId: st.id,
        nama: st.nama,
        peran: st.peran,
        status: 'Hadir',
        keterangan: ''
      }),
      asrama: st.asramaBinaan || existing?.asrama || ''
    };
  });

  const handleStatusChange = (staffId: string, status: AttendanceStatus) => {
    const updated = currentDetail.map((item) =>
      item.staffId === staffId ? { ...item, status } : item
    );
    onDetailChange(updated);
  };

  const handleKeteranganChange = (staffId: string, keterangan: string) => {
    const updated = currentDetail.map((item) =>
      item.staffId === staffId ? { ...item, keterangan } : item
    );
    onDetailChange(updated);
  };

  const setAllStatus = (status: AttendanceStatus) => {
    const updated = currentDetail.map((item) => ({ ...item, status }));
    onDetailChange(updated);
  };

  const generateSummaryText = () => {
    const total = currentDetail.length;
    const hadir = currentDetail.filter((d) => d.status === 'Hadir');
    const izin = currentDetail.filter((d) => d.status === 'Izin');
    const sakit = currentDetail.filter((d) => d.status === 'Sakit');
    const alpa = currentDetail.filter((d) => d.status === 'Alpa');
    const tugasLuar = currentDetail.filter((d) => d.status === 'Tugas Luar');

    let summary = '';
    if (hadir.length === total) {
      summary = `Alhamdulillah seluruh musyrif & staf (${total} orang) hadir lengkap bertugas mendampingi santri sesuai jadwal piket.`;
    } else {
      const parts = [`Total musyrif & staf: ${total} orang. Hadir: ${hadir.length} orang.`];
      if (izin.length > 0) {
        parts.push(`Izin: ${izin.map((i) => `${i.nama}${i.keterangan ? ` (${i.keterangan})` : ''}`).join(', ')}.`);
      }
      if (sakit.length > 0) {
        parts.push(`Sakit: ${sakit.map((s) => `${s.nama}${s.keterangan ? ` (${s.keterangan})` : ''}`).join(', ')}.`);
      }
      if (tugasLuar.length > 0) {
        parts.push(`Tugas Luar: ${tugasLuar.map((t) => `${t.nama}${t.keterangan ? ` (${t.keterangan})` : ''}`).join(', ')}.`);
      }
      if (alpa.length > 0) {
        parts.push(`Tanpa Keterangan: ${alpa.map((a) => a.nama).join(', ')}.`);
      }
      summary = parts.join(' ');
    }
    onTextChange(summary);
  };

  return (
    <div className="bg-card rounded-xl border border-border p-5 shadow-xs transition-all hover:shadow-md">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
        <div className="flex items-center gap-2.5">
          <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-bold text-sm">
            1
          </span>
          <h2 className="text-lg font-bold text-foreground">Kehadiran musyrif:</h2>
        </div>
        
        <div className="flex items-center gap-2">
          <button
            type="button"
            id="toggle-musyrif-roster-btn"
            onClick={() => setShowRoster(!showRoster)}
            className="text-xs font-medium px-3 py-1.5 rounded-lg border border-border text-foreground bg-muted/50 hover:bg-muted flex items-center gap-1.5 transition-colors"
          >
            <Users className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            {showRoster ? 'Sembunyikan Roster Musyrif' : 'Buka Checklist Presensi Musyrif'}
          </button>
        </div>
      </div>

      <div className="mt-4 space-y-4">
        <div>
          <label htmlFor="kehadiran-musyrif-text" className="block text-xs font-semibold text-muted-foreground mb-1">
            Ringkasan Kehadiran Musyrif (Sesuai Format Laporan)
          </label>
          <textarea
            id="kehadiran-musyrif-text"
            rows={3}
            value={kehadiranText}
            onChange={(e) => onTextChange(e.target.value)}
            placeholder="Tuliskan catatan kehadiran musyrif atau gunakan tombol 'Rangkum Otomatis dari Checklist'..."
            className="w-full p-3 text-sm text-foreground bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition-colors"
          />
        </div>

        {showRoster && (
          <div className="p-4 bg-muted/50 rounded-xl border border-border space-y-3 animate-in fade-in duration-150">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                Presensi Staf & Musyrif ({staffList.length} Personel Terdaftar di Database)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAllStatus('Hadir')}
                  className="text-xs px-2.5 py-1 rounded-md bg-background border border-border text-muted-foreground hover:text-emerald-700 dark:hover:text-emerald-400 hover:border-emerald-300 transition-colors"
                >
                  Set Semua Hadir
                </button>
                <button
                  type="button"
                  id="generate-summary-kehadiran-btn"
                  onClick={generateSummaryText}
                  className="text-xs px-2.5 py-1 rounded-md bg-emerald-600 text-white font-medium hover:bg-emerald-700 flex items-center gap-1 transition-colors shadow-xs"
                >
                  <Sparkles className="w-3 h-3" />
                  Rangkum ke Teks
                </button>
              </div>
            </div>

            <div className="divide-y divide-border bg-card rounded-lg border border-border overflow-hidden text-sm">
              {currentDetail.map((staff) => (
                <div key={staff.staffId} className="p-3 flex flex-col md:flex-row md:items-center justify-between gap-2 hover:bg-muted/50">
                  <div className="min-w-[180px]">
                    <div className="font-semibold text-foreground text-sm">{staff.nama}</div>
                    <div className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                      {staff.asrama ? (staff.asrama.toLowerCase().startsWith('asrama') ? staff.asrama : `Asrama ${staff.asrama}`) : staff.peran}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {STATUS_OPTIONS.map((st) => {
                      const isSelected = staff.status === st;
                      let activeClass = 'bg-muted text-muted-foreground hover:bg-muted/80';
                      if (isSelected) {
                        if (st === 'Hadir') activeClass = 'bg-emerald-600 text-white font-medium';
                        else if (st === 'Izin') activeClass = 'bg-amber-600 text-white font-medium';
                        else if (st === 'Sakit') activeClass = 'bg-blue-600 text-white font-medium';
                        else if (st === 'Tugas Luar') activeClass = 'bg-purple-600 text-white font-medium';
                        else activeClass = 'bg-rose-600 text-white font-medium';
                      }
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleStatusChange(staff.staffId, st)}
                          className={`px-2.5 py-1 text-xs rounded-md transition-colors ${activeClass}`}
                        >
                          {st}
                        </button>
                      );
                    })}
                  </div>

                  <div className="w-full md:w-56">
                    <input
                      type="text"
                      value={staff.keterangan || ''}
                      onChange={(e) => handleKeteranganChange(staff.staffId, e.target.value)}
                      placeholder="Keterangan / tugas piket..."
                      className="w-full px-2.5 py-1 text-xs bg-background text-foreground border border-border rounded-md focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
