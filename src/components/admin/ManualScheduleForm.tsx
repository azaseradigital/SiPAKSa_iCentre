import React, { useState } from 'react';
import { 
  User, 
  Calendar, 
  MapPin, 
  Clock, 
  Save, 
  Type,
  ChevronRight,
  Zap,
  CheckCircle2
} from 'lucide-react';
import { 
  G, 
  GL, 
  OK,
  cardStyle, 
  btnStyle, 
  inpStyle, 
  lblStyle, 
  SHADOW 
} from '@/utils/monicaShared';
import { AdminDataService } from '@/services/adminDataService';
import { useToast } from '@/hooks/use-toast';

interface ManualScheduleFormProps {
  masterGuru: any[];
  onRefresh: () => void;
}

const HARI_LIST = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Ahad"];
const PEKAN_LIST = ["Pekan 1", "Pekan 2", "Pekan 3", "Pekan 4", "Tiap Pekan"];
const SESI_LIST = ["Sesi 1", "Sesi 2", "Full Day", "Pagi", "Siang", "Malam"];
const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni", 
  "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

export default function ManualScheduleForm({ masterGuru, onRefresh }: ManualScheduleFormProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  
  const [formData, setFormData] = useState({
    guruId: '',
    nama: '',
    hari: 'Senin',
    sesi: 'Sesi 1',
    lokasi: '',
    pekan: 'Tiap Pekan',
    bulan: MONTH_NAMES[new Date().getMonth()],
    jabatan: '',
    jenisKelamin: ''
  });

  const handleGuruChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = e.target.value;
    const guru = masterGuru.find(g => String(g.id) === id);
    if (guru) {
      setFormData(prev => ({
        ...prev,
        guruId: id,
        nama: guru.nama || '',
        jabatan: guru.jabatan || 'Asatidzah',
        jenisKelamin: guru.jenisKelamin || ''
      }));
    } else {
      setFormData(prev => ({ ...prev, guruId: '', nama: '', jabatan: '', jenisKelamin: '' }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.guruId || !formData.lokasi) {
      toast({
        title: "Data Tidak Lengkap",
        description: "Mohon pilih guru dan isi lokasi tugas.",
        variant: "destructive"
      });
      return;
    }

    setLoading(true);
    try {
      const id = `M-${Date.now()}`;
      const updates: any = {};
      
      // If "Semua Bulan" is selected, we save it as "" so useJadwalPiket handles it correctly for all months
      const bulanValue = formData.bulan === "Semua Bulan" ? "" : formData.bulan;
      
      updates[`jadwal/${id}`] = {
        ...formData,
        id,
        bulan: bulanValue,
        hari: [formData.hari],
        hari_raw: formData.hari,
        aktif: true,
        type: 'manual',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      await AdminDataService.bulkUpdateJadwal(updates);
      
      toast({
        title: "Jadwal Ditambahkan",
        description: `Berhasil menambahkan jadwal untuk ${formData.nama}`,
        variant: "success"
      });

      // Reset Form partial
      setFormData(prev => ({
        ...prev,
        lokasi: ''
      }));
      
      onRefresh();
    } catch (error) {
      console.error(error);
      toast({
        title: "Gagal Menyimpan",
        description: "Terjadi kesalahan pada Firebase.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 animate-in zoom-in-95 duration-300">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Nama Guru */}
        <div className="space-y-2">
          <label style={lblStyle} className="flex items-center gap-2">
            <User size={14} className="text-emerald-500" /> Nama Petugas
          </label>
          <select 
            value={formData.guruId}
            onChange={handleGuruChange}
            style={inpStyle}
            className="w-full h-12 px-4 rounded-2xl bg-gray-50 border border-gray-100 focus:bg-white focus:ring-4 focus:ring-emerald-500/5 focus:border-emerald-500 transition-all outline-none text-sm font-bold"
          >
            <option value="">-- Pilih Guru --</option>
            {[...masterGuru].sort((a,b) => String(a.nama || "").localeCompare(String(b.nama || ""))).map(g => (
              <option key={g.id} value={g.id}>{g.nama || g.name} ({g.jabatan || g.position || 'Staf'})</option>
            ))}
          </select>
        </div>

        {/* Lokasi */}
        <div className="space-y-2">
          <label style={lblStyle} className="flex items-center gap-2">
            <MapPin size={14} className="text-emerald-500" /> Lokasi Tugas
          </label>
          <input 
            placeholder="Contoh: Sekolah, Masjid, Kantin"
            value={formData.lokasi}
            onChange={e => setFormData(prev => ({ ...prev, lokasi: e.target.value }))}
            style={inpStyle}
            className="w-full h-12 px-4 rounded-2xl bg-gray-50 border border-gray-100 focus:bg-white focus:ring-4 focus:ring-emerald-500/5 focus:border-emerald-500 transition-all outline-none text-sm font-bold"
          />
        </div>

        {/* Hari & Sesi */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label style={lblStyle} className="flex items-center gap-2">
              <Calendar size={14} className="text-emerald-500" /> Hari
            </label>
            <select 
              value={formData.hari}
              onChange={e => setFormData(prev => ({ ...prev, hari: e.target.value }))}
              style={inpStyle}
              className="w-full h-12 px-4 rounded-2xl bg-gray-50 border border-gray-100 text-sm font-bold outline-none"
            >
              {HARI_LIST.map(h => <option key={h} value={h}>{h}</option>)}
            </select>
          </div>
          <div className="space-y-2">
            <label style={lblStyle} className="flex items-center gap-2">
              <Clock size={14} className="text-emerald-500" /> Sesi
            </label>
            <select 
              value={formData.sesi}
              onChange={e => setFormData(prev => ({ ...prev, sesi: e.target.value }))}
              style={inpStyle}
              className="w-full h-12 px-4 rounded-2xl bg-gray-50 border border-gray-100 text-sm font-bold outline-none"
            >
              {SESI_LIST.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>

        {/* Pekan & Bulan */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label style={lblStyle} className="flex items-center gap-2">
              <Zap size={14} className="text-emerald-500" /> Pekan
            </label>
            <select 
              value={formData.pekan}
              onChange={e => setFormData(prev => ({ ...prev, pekan: e.target.value }))}
              style={inpStyle}
              className="w-full h-12 px-4 rounded-2xl bg-gray-50 border border-gray-100 text-sm font-bold outline-none"
            >
              {PEKAN_LIST.map(p => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <div className="space-y-2">
            <label style={lblStyle} className="flex items-center gap-2">
              <Type size={14} className="text-emerald-500" /> Bulan
            </label>
            <select 
              value={formData.bulan}
              onChange={e => setFormData(prev => ({ ...prev, bulan: e.target.value }))}
              style={inpStyle}
              className="w-full h-12 px-4 rounded-2xl bg-gray-50 border border-gray-100 text-sm font-bold outline-none"
            >
              <option value="Semua Bulan">Semua Bulan</option>
              {MONTH_NAMES.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
        </div>

      </div>

      <div className="pt-4 border-t border-gray-50 flex items-center justify-between gap-4">
        <div className="hidden md:flex items-center gap-2 text-emerald-600">
           <CheckCircle2 size={16} />
           <span className="text-[10px] font-black uppercase tracking-widest leading-none">Status: Siap Simpan</span>
        </div>
        
        <button 
          type="submit"
          disabled={loading}
          className="w-full md:w-auto h-14 px-10 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black text-xs uppercase tracking-[0.15em] shadow-lg shadow-emerald-200 transition-all flex items-center justify-center gap-3 active:scale-95 disabled:bg-gray-400"
        >
          {loading ? 'Menyimpan...' : (
            <>
              Simpan Jadwal <Save size={16} />
            </>
          )}
        </button>
      </div>
    </form>
  );
}
