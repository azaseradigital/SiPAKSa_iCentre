import React, { useRef, useState } from 'react';
import { 
  Upload, 
  FileDown, 
  Database, 
  AlertCircle,
  CheckCircle2,
  Trash2,
  FileSpreadsheet,
  ClipboardList,
  ChevronRight
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { AdminDataService } from '@/services/adminDataService';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';

interface ExcelImportToolProps {
  onRefresh: () => void;
  activeTab?: 'jadwal' | 'guru' | 'santri' | 'vio';
}

export default function ExcelImportTool({ onRefresh, activeTab = 'jadwal' }: ExcelImportToolProps) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);
  const [importMode, setImportMode] = useState<'excel' | 'paste'>('excel');
  const [pasteData, setPasteData] = useState("");
  const [loading, setLoading] = useState(false);

  const dayMap: Record<string, string> = {
    'senin': 'Senin', 'selasa': 'Selasa', 'rabu': 'Rabu', 
    'kamis': 'Kamis', 'jumat': 'Jumat', "jum'at": 'Jumat',
    'sabtu': 'Sabtu', 'ahad': 'Ahad', 'minggu': 'Ahad'
  };

  const downloadTemplate = () => {
    let ws;
    if (activeTab === 'jadwal') {
      ws = XLSX.utils.aoa_to_sheet([
        ["No", "Nama", "Jabatan", "Pekan", "Hari", "Tanggal", "Sesi", "Jam"],
        ["1", "Ikhwan Fadhilah", "Bendahara Yayasan", "Pekan 1", "Sabtu", "02 Mei", "Sesi 1", "08.00-12.00"],
        ["2", "Andhika Nayottama", "Wali Kelas", "Pekan 1", "Sabtu", "02 Mei", "Sesi 2", "13.00-17.00"]
      ]);
    } else if (activeTab === 'guru') {
      ws = XLSX.utils.aoa_to_sheet([
        ["Nama Lengkap", "Jabatan", "Lembaga", "Jenis Kelamin", "PIN"],
        ["John Doe", "Pengelola", "Ponpes ICT", "Ikhwan", "1234"]
      ]);
    } else {
      ws = XLSX.utils.aoa_to_sheet([["Data"]]);
    }

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template");
    XLSX.writeFile(wb, `Template_SiPAKSa_${activeTab}.xlsx`);
  };

  const processImportRows = async (rows: any[][]) => {
    if (rows.length < 1) return;
    setLoading(true);

    try {
      const updates: any = {};
      const ts = Date.now();
      let count = 0;

      for (let i = 0; i < rows.length; i++) {
        const cols = rows[i];
        if (!cols || cols.length === 0) continue;
        
        const firstCol = String(cols[0] || "").trim();
        if (!firstCol || firstCol.toLowerCase().includes("hari") || firstCol.toLowerCase().includes("nama")) continue;

        if (activeTab === 'jadwal') {
          let rawHari, rawNama, jabatan, rawPekan, rawBulan, rawAktif, rawSesi, rawTanggal, rawJam;
          
          if (cols.length === 8 && (String(cols[0]).toLowerCase() === "no" || !isNaN(Number(cols[0])))) {
            // New 8-Column Format: No, Nama, Jabatan, Pekan, Hari, Tanggal, Sesi, Jam
            rawNama = String(cols[1] || "").trim();
            jabatan = String(cols[2] || "").trim();
            rawPekan = String(cols[3] || "Tiap Pekan").trim();
            rawHari = String(cols[4] || "").trim();
            rawTanggal = String(cols[5] || "").trim();
            rawSesi = String(cols[6] || "Sesi 1").trim();
            rawJam = String(cols[7] || "").trim();
            rawAktif = "true";

            // Detect Bulan from Tanggal if possible
            rawBulan = (() => {
              if (!rawTanggal) return "";
              const mLow = rawTanggal.toLowerCase();
              if (mLow.includes("jan")) return "Januari";
              if (mLow.includes("feb")) return "Februari";
              if (mLow.includes("mar")) return "Maret";
              if (mLow.includes("apr")) return "April";
              if (mLow.includes("mei")) return "Mei";
              if (mLow.includes("jun")) return "Juni";
              if (mLow.includes("jul")) return "Juli";
              if (mLow.includes("agu")) return "Agustus";
              if (mLow.includes("sep")) return "September";
              if (mLow.includes("okt")) return "Oktober";
              if (mLow.includes("nov")) return "November";
              if (mLow.includes("des")) return "Desember";
              return "";
            })();
          } else if (cols.length === 6) {
            // Legacy format: Hari, Nama, WaktuPagi, LokasiPagi, WaktuSiang, LokasiSiang
            rawHari = String(cols[0] || "").trim();
            rawNama = String(cols[1] || "").trim();
            const lokasiPagi = String(cols[3] || "").trim();
            const lokasiSiang = String(cols[5] || "").trim();
            
            // Create two entries for legacy format (one for each session automatically)
            const id1 = `IMP-${ts}-${i}-1`;
            updates[`jadwal/${id1}`] = {
              id: id1, nama: rawNama, jabatan: lokasiPagi || "Petugas Piket",
              hari: [dayMap[rawHari.toLowerCase()] || rawHari], hari_raw: dayMap[rawHari.toLowerCase()] || rawHari,
              sesi: "Sesi 1", pekan: "Tiap Pekan", bulan: "", aktif: true
            };
            const id2 = `IMP-${ts}-${i}-2`;
            updates[`jadwal/${id2}`] = {
              id: id2, nama: rawNama, jabatan: lokasiSiang || lokasiPagi || "Petugas Piket",
              hari: [dayMap[rawHari.toLowerCase()] || rawHari], hari_raw: dayMap[rawHari.toLowerCase()] || rawHari,
              sesi: "Sesi 2", pekan: "Tiap Pekan", bulan: "", aktif: true
            };
            count += 2;
            continue; 
          } else {
            // New format: Hari, Nama, LokasiPagi, LokasiSiang, Pekan, Bulan, Aktif (7 Columns)
            rawHari = String(cols[0] || "").trim();
            rawNama = String(cols[1] || "").trim();
            const lokasiPagi = String(cols[2] || "").trim();
            const lokasiSiang = String(cols[3] || "").trim();
            rawPekan = String(cols[4] || "Tiap Pekan").trim();
            rawBulan = String(cols[5] || "").trim();
            rawAktif = String(cols[6] || "").trim().toLowerCase();

            // Create two entries
            const nHar = dayMap[rawHari.toLowerCase()] || rawHari;
            const akt = rawAktif ? !(rawAktif === "0" || rawAktif === "false" || rawAktif === "tidak" || rawAktif === "nonaktif") : true;

            const id1 = `IMP-${ts}-${i}-1`;
            updates[`jadwal/${id1}`] = {
              id: id1, nama: rawNama, jabatan: lokasiPagi || "Petugas Piket",
              hari: [nHar], hari_raw: nHar, sesi: "Sesi 1", pekan: rawPekan, bulan: rawBulan, aktif: akt
            };
            const id2 = `IMP-${ts}-${i}-2`;
            updates[`jadwal/${id2}`] = {
              id: id2, nama: rawNama, jabatan: lokasiSiang || lokasiPagi || "Petugas Piket",
              hari: [nHar], hari_raw: nHar, sesi: "Sesi 2", pekan: rawPekan, bulan: rawBulan, aktif: akt
            };
            count += 2;
            continue;
          }

          if (!rawHari || !rawNama) continue;

          const normHari = dayMap[rawHari.toLowerCase()] || rawHari;
          const aktif = rawAktif ? !(rawAktif === "0" || rawAktif === "false" || rawAktif === "tidak" || rawAktif === "nonaktif") : true;

          const id = `IMP-8-${ts}-${i}`;
          updates[`jadwal/${id}`] = {
            id,
            nama: rawNama,
            jabatan: jabatan || "Petugas Piket",
            hari: [normHari],
            hari_raw: normHari,
            sesi: rawSesi || "Full Day",
            pekan: rawPekan || "Tiap Pekan",
            bulan: rawBulan || "",
            tanggal: rawTanggal || "",
            jam: rawJam || "",
            aktif: aktif
          };
          count++;
        } else if (activeTab === 'guru') {
          const nama = String(cols[0] || "").trim();
          if (!nama) continue;
          const id = `G-${ts}-${i}`;
          updates[`roster/${id}`] = {
            id,
            nama,
            jabatan: String(cols[1] || "Staf").trim(),
            lembaga: String(cols[2] || "SMPITA").trim(),
            jenisKelamin: String(cols[3] || "Ikhwan").trim(),
            pin: String(cols[4] || "1234").trim(),
            order: i
          };
          count++;
        }
      }

      if (count > 0) {
        await AdminDataService.bulkUpdateJadwal(updates);
        toast({
          title: 'Impor berhasil',
          description: `${count} entri ${activeTab} diimpor.`,
          variant: 'success',
        });
        onRefresh();
        setPasteData("");
      } else {
        toast({ title: 'Tidak ada data valid yang ditemukan', variant: 'destructive' });
      }
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal memproses data', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleImportExcel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const data = new Uint8Array(event.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const ws = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(ws, { header: 1 }) as any[][];
        await processImportRows(rows);
      } catch (err) {
        toast({ title: 'Gagal membaca file Excel', variant: 'destructive' });
      } finally {
        if (fileRef.current) fileRef.current.value = "";
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handlePasteImport = () => {
    if (!pasteData.trim()) return;
    const rows = pasteData.split(/\r?\n/).map(row => row.split('\t').map(c => c.trim()));
    processImportRows(rows);
  };

  const clearDatabase = async () => {
    const confirmed = await confirm({
      title: 'Hapus seluruh database ini?',
      description: 'Seluruh data pada tab ini akan dihapus dan tindakan ini tidak bisa dibatalkan.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!confirmed) return;
    try {
      const path = activeTab === 'jadwal' ? 'jadwal' : activeTab === 'guru' ? 'roster' : activeTab;
      const updates: any = {};
      updates[path] = null;
      await AdminDataService.bulkUpdateJadwal(updates);
      toast({ title: 'Database dikosongkan', variant: 'success' });
      onRefresh();
    } catch (e) {
      toast({ title: 'Gagal mengosongkan database', variant: 'destructive' });
    }
  };

  return (
    <div className="bg-white border border-gray-100 rounded-[2.5rem] p-6 shadow-sm">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-emerald-200">
            <Database size={20} />
          </div>
          <div>
            <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest">Database Manager</h3>
            <div className="h-0.5 w-8 bg-emerald-500 rounded-full mt-1" />
          </div>
        </div>
        
        <div className="flex bg-gray-100/80 p-1 rounded-xl">
           <button 
             onClick={() => setImportMode('excel')}
             className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase transition-all ${importMode === 'excel' ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-400'}`}
           >
             Excel
           </button>
           <button 
             onClick={() => setImportMode('paste')}
             className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase transition-all ${importMode === 'paste' ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-400'}`}
           >
             Paste
           </button>
        </div>
      </div>

      {importMode === 'excel' ? (
        <div className="grid grid-cols-2 gap-4 mb-6">
          <button
            onClick={() => fileRef.current?.click()}
            disabled={loading}
            className="bg-emerald-600 text-white h-16 rounded-2xl font-black text-xs transition-all hover:bg-emerald-700 hover:shadow-lg hover:shadow-emerald-200 flex flex-col items-center justify-center gap-1 active:scale-95 disabled:opacity-50"
          >
            <Upload size={18} />
            {loading ? "PROCESSING..." : "Upload File"}
          </button>
          <button
            onClick={clearDatabase}
            className="bg-rose-50 text-rose-700 h-16 rounded-2xl font-black text-xs transition-all hover:bg-rose-100 flex flex-col items-center justify-center gap-1 active:scale-95"
          >
            <Trash2 size={18} />
            KOSONGKAN
          </button>
        </div>
      ) : (
        <div className="space-y-4 mb-6">
          <textarea 
            value={pasteData}
            onChange={e => setPasteData(e.target.value)}
            placeholder={"Senin\tMahmudin\tLokasi Pagi\tLokasi Siang\tPekan 1\tJanuari\ttrue"}
            className="w-full h-40 bg-gray-50 border border-dashed border-gray-200 rounded-2xl p-4 text-[11px] font-mono focus:bg-white focus:border-emerald-500 transition-all outline-none no-scrollbar"
          />
          <div className="flex gap-3">
            <button
              onClick={handlePasteImport}
              disabled={loading || !pasteData.trim()}
              className="flex-1 bg-emerald-600 text-white h-14 rounded-2xl font-black text-xs transition-all hover:bg-emerald-700 shadow-lg shadow-emerald-100 flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50"
            >
              <ClipboardList size={18} />
              {loading ? "MEMPROSES..." : "IMPORT DARI TEXT"}
            </button>
            <button
              onClick={clearDatabase}
              className="w-14 bg-rose-50 text-rose-700 rounded-2xl flex items-center justify-center transition-all hover:bg-rose-100"
            >
              <Trash2 size={18} />
            </button>
          </div>
        </div>
      )}

      <button
        onClick={downloadTemplate}
        className="w-full h-12 flex items-center justify-center gap-2 text-gray-400 hover:text-emerald-600 transition-colors group"
      >
        <FileDown size={14} className="group-hover:bounce" />
        <span className="text-[10px] font-black uppercase tracking-wider">Unduh Template Excel</span>
        <ChevronRight size={10} className="ml-1 opacity-0 group-hover:opacity-100 transition-all" />
      </button>

      <input 
        type="file" 
        ref={fileRef} 
        onChange={handleImportExcel} 
        accept=".xlsx, .xls, .csv" 
        hidden 
      />

      <div className="mt-6 p-4 bg-emerald-50/50 rounded-2xl border border-emerald-100 italic">
        <div className="flex gap-3">
          <AlertCircle size={16} className="text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-[10px] text-emerald-900 font-black uppercase tracking-widest mb-1">Panduan Impor {activeTab}:</p>
            <p className="text-[9px] text-emerald-700/80 leading-relaxed font-bold">
              Urutan Kolom: <br />
              {activeTab === 'jadwal' ? (
                <span className="inline-block mt-1 bg-white px-2 py-0.5 rounded border border-emerald-100 shadow-sm text-emerald-900 not-italic">
                  No · Nama · Jabatan · Pekan · Hari · Tanggal · Sesi · Jam
                </span>
              ) : (
                <span className="inline-block mt-1 bg-white px-2 py-0.5 rounded border border-emerald-100 shadow-sm text-emerald-900 not-italic">
                  Nama · Jabatan · Lembaga · Jenis Kelamin · PIN
                </span>
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
