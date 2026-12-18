import React, { useCallback, useMemo, useState } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { Link } from 'react-router-dom';
import { Trash2, Check, BriefcaseMedical, FileText, X, Pencil, Clock, UserCheck } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format } from 'date-fns';

interface AttendanceRecord {
  namaSantri: string;
  status: string;
  jamMasuk?: string | null;
  id: string;
  tanggal: Date;
  aktivitas: string;
}

interface AttendanceListProps {
  students: string[];
  attendanceRecords: AttendanceRecord[];
  loading: boolean;
  isProcessing: boolean;
  onSetStatus: (studentName: string, status: 'Hadir' | 'Sakit' | 'Izin' | 'Alpa') => void;
  onDeleteAttendance: (recordId: string, studentName: string, activity: string, date: Date) => void;
  onEditAttendance: (recordId: string, newJamMasuk: string, newStatus: string) => void;
  userRole: string | null;
}

export const AttendanceList: React.FC<AttendanceListProps> = ({ 
  students, 
  attendanceRecords, 
  loading, 
  isProcessing, 
  onSetStatus, 
  onDeleteAttendance,
  onEditAttendance,
  userRole,
}) => {
  const [editDialog, setEditDialog] = useState<{
    open: boolean;
    record: AttendanceRecord | null;
    newJam: string;
    newStatus: string;
  }>({ open: false, record: null, newJam: '', newStatus: '' });

  const isAdmin = userRole === 'super_admin' || userRole === 'superadmin';

  const getRecordName = (r: any): string => {
    if (!r) return '';
    if (r.namaSantri && typeof r.namaSantri === 'string') return r.namaSantri;
    if (r.nama && typeof r.nama === 'string') return r.nama;
    if (r.studentName && typeof r.studentName === 'string') return r.studentName;
    if (r.id && typeof r.id === 'string' && r.id.includes('_')) {
      const parts = r.id.split('_');
      if (parts.length >= 3) return parts.slice(2).join('_');
    }
    return '';
  };

  const attendanceMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    attendanceRecords.forEach(record => {
      const name = getRecordName(record);
      if (name) map.set(name, record);
      const normKey = name.toLowerCase().trim().replace(/[^a-z0-9]/g, '');
      if (normKey && !map.has(normKey)) {
        map.set(normKey, record);
      }
    });
    return map;
  }, [attendanceRecords]);

  const getRecordForStudent = useCallback((studentName: string): AttendanceRecord | undefined => {
    const exact = attendanceMap.get(studentName);
    if (exact) return exact;

    const normTarget = String(studentName || '').toLowerCase().trim().replace(/[^a-z0-9]/g, '');
    const normExact = attendanceMap.get(normTarget);
    if (normExact) return normExact;

    return attendanceRecords.find(r => {
      const recName = getRecordName(r);
      const normRec = recName.toLowerCase().trim().replace(/[^a-z0-9]/g, '');
      return normRec === normTarget || (normTarget.length >= 5 && normRec.length >= 5 && (normRec.includes(normTarget) || normTarget.includes(normRec)));
    });
  }, [attendanceMap, attendanceRecords]);

  if (loading) {
    return (
      <div className="space-y-3 p-4">
        {[1, 2, 3, 4, 5].map(i => (
          <Skeleton key={i} className="h-16 w-full rounded-2xl" />
        ))}
      </div>
    );
  }

  return (
    <>
      <ScrollArea className="h-[calc(100vh-12.5rem)]">
        <div className="space-y-1.5 p-2 md:p-3">
          {students.length > 0 ? (
            students.map((studentName, index) => {
              const record = getRecordForStudent(studentName);
              const status = record?.status || 'Belum Absen';
              const jamMasuk = record?.jamMasuk;

              return (
                <div 
                  key={`${index}-${studentName}`} 
                  className={cn(
                    "group relative px-3 py-2 rounded-xl transition-all duration-150 border flex flex-col md:flex-row md:items-center justify-between gap-2",
                    status === 'Hadir' ? 'bg-emerald-500/10 border-emerald-500/30 hover:border-emerald-500/50' :
                    status === 'Sakit' ? 'bg-amber-500/10 border-amber-500/30 hover:border-amber-500/50' :
                    status === 'Izin' ? 'bg-sky-500/10 border-sky-500/30 hover:border-sky-500/50' :
                    status === 'Alpa' ? 'bg-rose-500/10 border-rose-500/30 hover:border-rose-500/50' :
                    'bg-card border-border hover:border-muted-foreground/30 hover:bg-muted/50'
                  )}
                >
                  {/* Left: Student Info & Jam */}
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className={cn(
                      "w-7 h-7 rounded-lg flex items-center justify-center font-bold text-[11px] shrink-0 transition-colors",
                      status === 'Hadir' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' :
                      status === 'Sakit' ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300' :
                      status === 'Izin' ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300' :
                      status === 'Alpa' ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300' :
                      'bg-muted text-muted-foreground'
                    )}>
                      {studentName.substring(0, 2).toUpperCase()}
                    </div>

                    <div className="min-w-0 flex-1 flex items-center gap-2 flex-wrap">
                      <Link 
                        to={`/students/${encodeURIComponent(studentName)}`} 
                        className="text-xs sm:text-sm font-semibold text-foreground hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors truncate max-w-[260px] sm:max-w-none"
                      >
                        {studentName}
                      </Link>
                      {jamMasuk && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400/90 font-mono font-medium bg-emerald-500/10 px-1.5 py-0.5 rounded">
                          <Clock className="h-2.5 w-2.5 shrink-0" />
                          {jamMasuk}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Right: Status Pill & Quick Action Buttons */}
                  <div className="flex items-center gap-1.5 shrink-0 self-end md:self-auto">
                    {/* Status Pill Badge */}
                    <span className={cn(
                      "px-2 py-0.5 text-[10px] rounded-md font-bold uppercase tracking-wider border shrink-0",
                      status === 'Hadir' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40' :
                      status === 'Sakit' ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40' :
                      status === 'Izin' ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/40' :
                      status === 'Alpa' ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40' :
                      'bg-muted text-muted-foreground border-border'
                    )}>
                      {status}
                    </span>

                    {/* Compact Status Buttons */}
                    <div className="flex items-center gap-1">
                      <button
                        onClick={(e) => { e.preventDefault(); if (!isProcessing) onSetStatus(studentName, 'Hadir'); }}
                        disabled={isProcessing}
                        title="Hadir"
                        className={cn(
                          "h-7 px-2.5 rounded-lg font-bold text-xs transition-all border flex items-center gap-1",
                          status === 'Hadir'
                            ? 'bg-emerald-500 text-slate-950 font-black border-emerald-400 shadow-sm'
                            : 'bg-muted text-muted-foreground border-border hover:bg-emerald-500/15 hover:text-emerald-700 dark:hover:text-emerald-300 hover:border-emerald-500/40'
                        )}
                      >
                        <Check className="h-3 w-3" />
                        <span className="hidden sm:inline">Hadir</span>
                      </button>

                      <button
                        onClick={(e) => { e.preventDefault(); if (!isProcessing) onSetStatus(studentName, 'Sakit'); }}
                        disabled={isProcessing}
                        title="Sakit"
                        className={cn(
                          "h-7 px-2 rounded-lg font-bold text-xs transition-all border flex items-center gap-1",
                          status === 'Sakit'
                            ? 'bg-amber-500 text-slate-950 font-black border-amber-400 shadow-sm'
                            : 'bg-muted text-muted-foreground border-border hover:bg-amber-500/15 hover:text-amber-700 dark:hover:text-amber-300 hover:border-amber-500/40'
                        )}
                      >
                        <BriefcaseMedical className="h-3 w-3" />
                        <span className="hidden sm:inline">Sakit</span>
                      </button>

                      <button
                        onClick={(e) => { e.preventDefault(); if (!isProcessing) onSetStatus(studentName, 'Izin'); }}
                        disabled={isProcessing}
                        title="Izin"
                        className={cn(
                          "h-7 px-2 rounded-lg font-bold text-xs transition-all border flex items-center gap-1",
                          status === 'Izin'
                            ? 'bg-sky-500 text-slate-950 font-black border-sky-400 shadow-sm'
                            : 'bg-muted text-muted-foreground border-border hover:bg-sky-500/15 hover:text-sky-700 dark:hover:text-sky-300 hover:border-sky-500/40'
                        )}
                      >
                        <FileText className="h-3 w-3" />
                        <span className="hidden sm:inline">Izin</span>
                      </button>

                      <button
                        onClick={(e) => { e.preventDefault(); if (!isProcessing) onSetStatus(studentName, 'Alpa'); }}
                        disabled={isProcessing}
                        title="Alpa"
                        className={cn(
                          "h-7 px-2 rounded-lg font-bold text-xs transition-all border flex items-center gap-1",
                          status === 'Alpa'
                            ? 'bg-rose-500 text-slate-950 font-black border-rose-400 shadow-sm'
                            : 'bg-muted text-muted-foreground border-border hover:bg-rose-500/15 hover:text-rose-700 dark:hover:text-rose-300 hover:border-rose-500/40'
                        )}
                      >
                        <X className="h-3 w-3" />
                        <span className="hidden sm:inline">Alpa</span>
                      </button>

                      {/* Admin Edit & Delete Actions */}
                      {record && isAdmin && (
                        <div className="flex items-center gap-0.5 ml-1 border-l border-border pl-1">
                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              if (!isProcessing) {
                                setEditDialog({
                                  open: true,
                                  record,
                                  newJam: record.jamMasuk || '',
                                  newStatus: record.status,
                                });
                              }
                            }}
                            title="Edit Jam & Status"
                            className="p-1.5 rounded-lg text-sky-600 dark:text-sky-400 hover:bg-sky-500/15 transition-colors"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>

                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <button
                                title="Hapus Absen"
                                className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 transition-colors"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Konfirmasi Hapus Absensi</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Apakah Anda yakin ingin menghapus data absensi untuk <strong>{studentName}</strong>?
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Batal</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => onDeleteAttendance(record.id, studentName, record.aktivitas, record.tanggal)}
                                  className="bg-rose-600 hover:bg-rose-500 text-white"
                                >
                                  Hapus Data
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="text-center py-16 text-muted-foreground flex flex-col items-center justify-center space-y-2">
              <UserCheck size={36} className="text-muted-foreground opacity-40 mb-1" />
              <p className="font-semibold text-sm">Tidak Ada Data Santri</p>
              <p className="text-xs text-muted-foreground">Coba sesuaikan filter atau kata kunci pencarian Anda.</p>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Dialog Edit Jam & Status Absensi */}
      <Dialog
        open={editDialog.open}
        onOpenChange={(open) => {
          if (!open) setEditDialog({ open: false, record: null, newJam: '', newStatus: '' });
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Data Absensi</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="text-xs text-muted-foreground font-semibold mb-1 block">Nama Santri</label>
              <Input
                value={editDialog.record?.namaSantri || ''}
                disabled
                className="text-sm"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground font-semibold mb-1 block">Status Kehadiran</label>
              <Select
                value={editDialog.newStatus}
                onValueChange={(val) => setEditDialog(prev => ({ ...prev, newStatus: val }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pilih status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Hadir">Hadir</SelectItem>
                  <SelectItem value="Sakit">Sakit</SelectItem>
                  <SelectItem value="Izin">Izin</SelectItem>
                  <SelectItem value="Alpa">Alpa</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground font-semibold mb-1 block">Jam Masuk (Format: HH:MM)</label>
              <Input
                value={editDialog.newJam}
                onChange={(e) => setEditDialog(prev => ({ ...prev, newJam: e.target.value }))}
                placeholder="Contoh: 07:15"
                className="text-sm"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => setEditDialog({ open: false, record: null, newJam: '', newStatus: '' })}
            >
              Batal
            </Button>
            <Button
              onClick={() => {
                if (editDialog.record) {
                  onEditAttendance(editDialog.record.id, editDialog.newJam, editDialog.newStatus);
                  setEditDialog({ open: false, record: null, newJam: '', newStatus: '' });
                }
              }}
              className="bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              Simpan Perubahan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};