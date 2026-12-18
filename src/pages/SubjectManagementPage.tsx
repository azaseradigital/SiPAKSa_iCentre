import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { Plus, Trash2, Save, Edit, RefreshCw, BookOpen } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { getSubjects, saveSubject, deleteSubject, Subject, getTeacherTargets, saveTeacherTarget, TeacherTarget } from '@/services/scheduleService';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const SubjectManagementPage = () => {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teacherTargets, setTeacherTargets] = useState<TeacherTarget[]>([]);
  const [loading, setLoading] = useState(true);
  
  const { authorizedStaffList, loadingAuthorizedStaff } = useAuthorizedStaff();
  const { toast } = useToast();
  const confirm = useConfirm();

  const [isSubjectDialogOpen, setIsSubjectDialogOpen] = useState(false);
  const [currentSubject, setCurrentSubject] = useState<Subject | null>(null);

  const [isTargetDialogOpen, setIsTargetDialogOpen] = useState(false);
  const [currentTarget, setCurrentTarget] = useState<TeacherTarget | null>(null);
  const [searchPTK, setSearchPTK] = useState('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const subs = await getSubjects();
      setSubjects(subs);
      const targets = await getTeacherTargets();
      setTeacherTargets(targets);
    } catch (error) {
      console.error(error);
      toast({ title: 'Error', description: 'Gagal memuat data', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSubject) return;
    try {
      let subjToSave = { ...currentSubject };
      if (!subjToSave.id) {
        subjToSave.id = subjToSave.code.toLowerCase().replace(/\s+/g, '-');
      }
      await saveSubject(subjToSave);
      toast({ title: 'Berhasil', description: 'Mata pelajaran disimpan' });
      setIsSubjectDialogOpen(false);
      fetchData();
    } catch (error) {
      toast({ title: 'Gagal', description: 'Gagal menyimpan mata pelajaran', variant: 'destructive' });
    }
  };

  const handleDeleteSubject = async (id: string) => {
    const confirmed = await confirm({
      title: 'Hapus mata pelajaran ini?',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (confirmed) {
      try {
        await deleteSubject(id);
        toast({ title: 'Berhasil', description: 'Mata pelajaran dihapus' });
        fetchData();
      } catch (error) {
        toast({ title: 'Gagal', description: 'Gagal menghapus', variant: 'destructive' });
      }
    }
  };

  const handleSaveTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentTarget) return;
    try {
      await saveTeacherTarget(currentTarget);
      toast({ title: 'Berhasil', description: 'Target jam disimpan' });
      setIsTargetDialogOpen(false);
      fetchData();
    } catch (error) {
      toast({ title: 'Gagal', description: 'Gagal menyimpan target', variant: 'destructive' });
    }
  };

  const filteredStaff = authorizedStaffList.filter(staff => 
    staff.name?.toLowerCase().includes(searchPTK.toLowerCase()) || 
    staff.email?.toLowerCase().includes(searchPTK.toLowerCase())
  );

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-emerald-600" />
            Kelola Mata Pelajaran & Guru
          </h1>
          <p className="text-gray-500 mt-1">Atur mata pelajaran, target jam mengajar, dan beban guru.</p>
        </div>
      </div>

      <Tabs defaultValue="subjects" className="w-full">
        <TabsList className="w-full mb-4">
          <TabsTrigger value="subjects">Mata Pelajaran</TabsTrigger>
          <TabsTrigger value="teachers">Target Jam Mengajar</TabsTrigger>
        </TabsList>
        
        <TabsContent value="subjects">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Daftar Mata Pelajaran</CardTitle>
                <CardDescription>Mata pelajaran yang tersedia di sistem.</CardDescription>
              </div>
              <Button onClick={() => { setCurrentSubject({ id: '', code: '', name: '', color: '#3b82f6' }); setIsSubjectDialogOpen(true); }}>
                <Plus className="w-4 h-4 mr-2" /> Tambah Mapel
              </Button>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-4">Memuat...</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Kode</TableHead>
                      <TableHead>Nama Mata Pelajaran</TableHead>
                      <TableHead>Warna</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {subjects.length === 0 ? (
                      <TableRow><TableCell colSpan={4} className="text-center">Belum ada mata pelajaran</TableCell></TableRow>
                    ) : (
                      subjects.map(sub => (
                        <TableRow key={sub.id}>
                          <TableCell className="font-medium">{sub.code}</TableCell>
                          <TableCell>{sub.name}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <div className="w-4 h-4 rounded-full" style={{ backgroundColor: sub.color }} />
                              <span className="text-xs uppercase">{sub.color}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button variant="ghost" size="sm" onClick={() => { setCurrentSubject(sub); setIsSubjectDialogOpen(true); }}>
                              <Edit className="w-4 h-4 text-blue-600" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => handleDeleteSubject(sub.id)}>
                              <Trash2 className="w-4 h-4 text-red-600" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="teachers">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Target Jam Mengajar</CardTitle>
                <CardDescription>Tetapkan target jam pelajaran untuk masing-masing PTK.</CardDescription>
              </div>
              <Button onClick={() => { setCurrentTarget({ email: '', name: '', targetHours: 24 }); setIsTargetDialogOpen(true); }}>
                <Plus className="w-4 h-4 mr-2" /> Set Target Guru
              </Button>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-4">Memuat...</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nama Guru</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Target Jam</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {teacherTargets.length === 0 ? (
                      <TableRow><TableCell colSpan={4} className="text-center">Belum ada target yang diatur</TableCell></TableRow>
                    ) : (
                      teacherTargets.map(tgt => (
                        <TableRow key={tgt.email}>
                          <TableCell className="font-medium">{tgt.name}</TableCell>
                          <TableCell>{tgt.email}</TableCell>
                          <TableCell>{tgt.targetHours} Jam</TableCell>
                          <TableCell className="text-right">
                            <Button variant="ghost" size="sm" onClick={() => { setCurrentTarget(tgt); setIsTargetDialogOpen(true); }}>
                              <Edit className="w-4 h-4 text-blue-600" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dialog Mata Pelajaran */}
      <Dialog open={isSubjectDialogOpen} onOpenChange={setIsSubjectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{currentSubject?.id ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveSubject} className="space-y-4">
            <div className="space-y-2">
              <Label>Kode Mata Pelajaran</Label>
              <Input 
                value={currentSubject?.code || ''} 
                onChange={e => setCurrentSubject(prev => prev ? {...prev, code: e.target.value} : null)}
                placeholder="Contoh: MAT, IPA, PAI"
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Nama Mata Pelajaran</Label>
              <Input 
                value={currentSubject?.name || ''} 
                onChange={e => setCurrentSubject(prev => prev ? {...prev, name: e.target.value} : null)}
                placeholder="Contoh: Matematika, Ilmu Pengetahuan Alam"
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Warna (Untuk Jadwal)</Label>
              <div className="flex gap-2">
                <Input 
                  type="color" 
                  value={currentSubject?.color || '#3b82f6'} 
                  onChange={e => setCurrentSubject(prev => prev ? {...prev, color: e.target.value} : null)}
                  className="w-16 p-1 h-10"
                />
                <Input 
                  type="text" 
                  value={currentSubject?.color || '#3b82f6'} 
                  onChange={e => setCurrentSubject(prev => prev ? {...prev, color: e.target.value} : null)}
                  className="flex-1"
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsSubjectDialogOpen(false)}>Batal</Button>
              <Button type="submit">Simpan</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Target Jam */}
      <Dialog open={isTargetDialogOpen} onOpenChange={setIsTargetDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{currentTarget?.email ? 'Edit Target Jam' : 'Set Target Jam Guru'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveTarget} className="space-y-4">
            {!currentTarget?.email || currentTarget.email === '' ? (
              <div className="space-y-2">
                <Label>Pilih Guru (PTK)</Label>
                <Input 
                  placeholder="Cari nama..." 
                  value={searchPTK}
                  onChange={e => setSearchPTK(e.target.value)}
                  className="mb-2"
                />
                <div className="border rounded-md max-h-40 overflow-y-auto">
                  {loadingAuthorizedStaff ? (
                    <div className="p-2 text-sm text-center">Memuat PTK...</div>
                  ) : filteredStaff.length === 0 ? (
                    <div className="p-2 text-sm text-center">Tidak ada PTK ditemukan</div>
                  ) : (
                    filteredStaff.map(staff => (
                      <div 
                        key={staff.email} 
                        className="p-2 text-sm hover:bg-slate-100 cursor-pointer border-b last:border-0"
                        onClick={() => setCurrentTarget(prev => prev ? {...prev, email: staff.email, name: staff.name} : null)}
                      >
                        <div className="font-medium">{staff.name}</div>
                        <div className="text-xs text-gray-500">{staff.email}</div>
                      </div>
                    ))
                  )}
                </div>
                {currentTarget?.name && (
                  <div className="mt-2 text-sm text-emerald-600">
                    Terpilih: <strong>{currentTarget.name}</strong> ({currentTarget.email})
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <Label>Nama Guru</Label>
                <Input value={currentTarget.name} disabled />
              </div>
            )}
            <div className="space-y-2">
              <Label>Target Jam Mengajar (Per Pekan)</Label>
              <Input 
                type="number" 
                min="1"
                value={currentTarget?.targetHours || 24} 
                onChange={e => setCurrentTarget(prev => prev ? {...prev, targetHours: parseInt(e.target.value) || 0} : null)}
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsTargetDialogOpen(false)}>Batal</Button>
              <Button type="submit" disabled={!currentTarget?.email}>Simpan</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SubjectManagementPage;
