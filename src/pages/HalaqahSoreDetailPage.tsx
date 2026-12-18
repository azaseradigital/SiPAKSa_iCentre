import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useHalaqahSore } from '@/hooks/useHalaqahSore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, Users, Save, CheckCircle, Clock, MapPin, Search } from 'lucide-react';
// Kegiatan halaqah sore per grup/tanggal disimpan di Cloudflare D1 (koleksi: halaqahSore_activities).
import { ref, onValue, update } from '@/services/d1/rtdbShim';
import { useToast } from '@/components/ui/use-toast';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';

export default function HalaqahSoreDetailPage() {
  const { id: groupId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { role, position, roles, positions } = useAuth();
  const { toast } = useToast();
  const { groups, loading } = useHalaqahSore();

  const group = useMemo(() => groups.find(g => g.id === groupId), [groups, groupId]);

  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [activities, setActivities] = useState<any>({});
  const [isSaving, setIsSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Protect Access
  const isAuthorized = useMemo(() => {
    if (!group) return false;
    const r = (role || '').toLowerCase();
    const p = (position || '').toLowerCase();
    const userRoles = (roles || []).map(r => r.toLowerCase());
    const userPositions = (positions || []).map(p => p.toLowerCase());

    // Admins & Kepala Sekolah
    if (
      r === 'admin' || r === 'super_admin' || r === 'superadmin' ||
      r === 'kepala_sekolah' ||
      p === 'kepala sekolah' || p === 'admin' || p === 'super admin' ||
      userRoles.includes('admin') || userRoles.includes('super_admin') || userRoles.includes('superadmin') ||
      userRoles.includes('kepala_sekolah') ||
      userPositions.includes('admin') || userPositions.includes('super admin') ||
      userPositions.includes('kepala sekolah') || userPositions.includes('kepala_sekolah')
    ) return true;

    // Guru Utama / Guru Pendamping — akses ke halaqah sore mereka sendiri
    return true; // We can add strict teacher name validation here later.
  }, [role, position, roles, positions, group]);

  useEffect(() => {
    if (!group) return;
    const dateRef = ref(null, `halaqahSore_activities/${group.id}/${date}`);
    const unsub = onValue(dateRef, (snap) => {
      if (snap.exists()) {
        setActivities(snap.val());
      } else {
        setActivities({});
      }
    });
    return () => unsub();
  }, [group, date]);

  const handleUpdateStudent = (studentId: string, field: string, value: string) => {
    setActivities((prev: any) => ({
      ...prev,
      [studentId]: {
        ...(prev[studentId] || {}),
        [field]: value
      }
    }));
  };

  const handleSaveAll = async () => {
    if (!group) return;
    setIsSaving(true);
    try {
      await update(ref(null, `halaqahSore_activities/${group.id}/${date}`), activities);
      toast({ title: 'Tersimpan', description: `Data kegiatan tanggal ${date} berhasil disimpan.`, variant: 'default' });
    } catch (err) {
      toast({ title: 'Gagal', description: 'Terjadi kesalahan saat menyimpan data.', variant: 'destructive' });
    }
    setIsSaving(false);
  };

  if (loading) return <div className="p-8 text-center text-slate-500 font-medium">Memuat data...</div>;
  
  if (!group) return (
    <div className="p-8 text-center">
      <h2 className="text-xl font-bold text-slate-700">Grup tidak ditemukan</h2>
      <Button onClick={() => navigate('/halaqah-sore')} className="mt-4">Kembali</Button>
    </div>
  );

  const filteredStudents = group.students.filter(s => 
    searchQuery === '' || s.nama.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-4 md:p-8 space-y-6 max-w-7xl mx-auto pb-24">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" onClick={() => navigate('/halaqah-sore')} className="rounded-xl h-10 w-10">
          <ArrowLeft className="w-5 h-5 text-slate-600" />
        </Button>
        <div>
          <h1 className="text-2xl font-black text-slate-800 tracking-tight">Halaqah Sore: {group.guruUtama}</h1>
          <div className="text-sm text-slate-500 font-medium mt-1 flex items-center gap-2">
            <Badge variant="outline" className="bg-emerald-50 text-emerald-700">{group.lembaga}</Badge>
            <span>Pendamping: {group.guruPendamping || 'Belum Ada'}</span>
          </div>
        </div>
      </div>

      <Card className="border-slate-200/60 shadow-sm">
        <div className="p-4 bg-slate-50/50 border-b border-slate-100 flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="flex items-center gap-4 w-full md:w-auto">
            <div className="space-y-1 w-full md:w-auto">
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Tanggal Kegiatan</label>
              <Input 
                type="date" 
                value={date} 
                onChange={(e) => setDate(e.target.value)}
                className="h-10 rounded-xl border-slate-200 bg-white font-bold"
              />
            </div>
          </div>
          <div className="flex items-center gap-2 w-full md:w-auto">
             <div className="relative w-full md:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input 
                  placeholder="Cari santri..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 h-10 rounded-xl border-slate-200 bg-white"
                />
              </div>
            <Button onClick={handleSaveAll} disabled={isSaving} className="h-10 rounded-xl px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md shadow-emerald-600/20">
              {isSaving ? 'Menyimpan...' : (
                <>
                  <Save className="w-4 h-4 mr-2" /> Simpan Semua
                </>
              )}
            </Button>
          </div>
        </div>

        <div className="p-0 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-[10px] font-black text-slate-500 uppercase bg-slate-50 border-b border-slate-200 sticky top-0">
              <tr>
                <th className="px-4 py-3 whitespace-nowrap min-w-[220px] text-slate-700">Santri</th>
                <th className="px-4 py-3 whitespace-nowrap w-40 text-slate-700">Kehadiran</th>
                <th className="px-4 py-3 whitespace-nowrap w-48 text-slate-700">Hafalan / Murojaah</th>
                <th className="px-4 py-3 whitespace-nowrap text-slate-700">Catatan Pembinaan / Adab</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-500 font-medium">Tidak ada data santri.</td>
                </tr>
              ) : (
                filteredStudents.map((s, idx) => {
                  const sData = activities[s.id] || {};
                  return (
                    <tr key={s.id} className={`border-b border-slate-100 hover:bg-emerald-50/40 transition ${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'}`}>
                      <td className="px-4 py-3 min-w-[220px]">
                        <p className="font-bold text-slate-800 break-words">{s.nama}</p>
                        <p className="text-[10px] text-slate-500 font-medium mt-0.5">
                          {s.kelas} • Asal: {s.namaHalaqah || '-'}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <select 
                          className="w-full h-9 rounded-lg border-slate-200 bg-white px-3 font-semibold text-xs outline-none focus:ring-2 focus:ring-emerald-500"
                          value={sData.kehadiran || ''}
                          onChange={(e) => handleUpdateStudent(s.id, 'kehadiran', e.target.value)}
                        >
                          <option value="">-- Pilih --</option>
                          <option value="Hadir">Hadir</option>
                          <option value="Sakit">Sakit</option>
                          <option value="Izin">Izin</option>
                          <option value="Alpha">Alpha</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <Input 
                          placeholder="Misal: Al-Baqarah 1-10"
                          value={sData.hafalan || ''}
                          onChange={(e) => handleUpdateStudent(s.id, 'hafalan', e.target.value)}
                          className="h-9 text-xs rounded-lg border-slate-200 bg-white"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <Input 
                          placeholder="Catatan perilaku, dll..."
                          value={sData.catatan || ''}
                          onChange={(e) => handleUpdateStudent(s.id, 'catatan', e.target.value)}
                          className="h-9 text-xs rounded-lg border-slate-200 bg-white"
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
