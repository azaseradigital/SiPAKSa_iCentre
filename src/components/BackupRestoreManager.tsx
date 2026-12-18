import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { useBackup } from '@/utils/backupService';
import { useAuth } from '@/contexts/AuthContext';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';
import { 
  Download, 
  Upload, 
  Database, 
  Users, 
  FileText, 
  Calendar,
  RefreshCw,
  AlertTriangle
} from 'lucide-react';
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

interface BackupItem {
  id: string;
  backupId: string;
  type: string;
  timestamp: Date;
  totalItems: number;
  collections: string[];
}

export const BackupRestoreManager: React.FC = () => {
  const [backups, setBackups] = useState<BackupItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const { toast } = useToast();
  const { currentUser } = useAuth();
  const { 
    createBackup, 
    getAvailableBackups, 
    restoreFromBackup, 
    downloadBackupById 
  } = useBackup();

  const fetchBackups = async () => {
    setLoading(true);
    try {
      const availableBackups = await getAvailableBackups();
      setBackups(availableBackups);
    } catch (error) {
      toast({
        title: 'Gagal memuat backup',
        description: 'Tidak dapat mengambil daftar backup yang tersedia.',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBackups();
  }, []);

  const handleCreateBackup = async (type: 'all' | 'violation' | 'student' | 'attendance') => {
    if (!currentUser) return;

    try {
      const success = await createBackup(
        type,
        `Manual backup - ${type}`,
        currentUser.email || 'Unknown user'
      );

      if (success) {
        toast({
          title: 'Backup berhasil dibuat',
          description: `Backup ${type} telah disimpan.`,
          variant: 'success'
        });
        fetchBackups(); // Refresh the list
      } else {
        toast({
          title: 'Backup gagal',
          description: 'Gagal membuat backup.',
          variant: 'destructive'
        });
      }
    } catch (error) {
      toast({
        title: 'Backup gagal',
        description: 'Terjadi kesalahan saat membuat backup.',
        variant: 'destructive'
      });
    }
  };

  const handleRestore = async (backup: BackupItem) => {
    if (!currentUser) return;

    setRestoring(true);
    try {
      const result = await restoreFromBackup(backup.backupId);
      
      if (result.success) {
        toast({
          title: 'Restore berhasil',
          description: result.message,
          variant: 'success'
        });
      } else {
        toast({
          title: 'Restore gagal',
          description: result.message,
          variant: 'destructive'
        });
      }
    } catch (error) {
      toast({
        title: 'Restore gagal',
        description: 'Terjadi kesalahan saat restore data.',
        variant: 'destructive'
      });
    } finally {
      setRestoring(false);
    }
  };

  const handleDownload = async (backup: BackupItem) => {
    setDownloadingId(backup.backupId);
    try {
      await downloadBackupById(backup.backupId);
      toast({
        title: 'Cadangan diunduh',
        description: `${getTypeLabel(backup.type)} — ${backup.totalItems} baris tersimpan sebagai berkas JSON.`
      });
    } catch (error) {
      toast({
        title: 'Gagal mengunduh',
        description: error instanceof Error ? error.message : 'Isi cadangan tidak dapat dibaca.',
        variant: 'destructive'
      });
    } finally {
      setDownloadingId(null);
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'all': return <Database className="h-4 w-4" />;
      case 'student': return <Users className="h-4 w-4" />;
      case 'violation': return <FileText className="h-4 w-4" />;
      case 'attendance': return <Calendar className="h-4 w-4" />;
      default: return <Database className="h-4 w-4" />;
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'all': return 'Semua Data';
      case 'student': return 'Data Santri';
      case 'violation': return 'Data Pelanggaran';
      case 'attendance': return 'Data Absensi';
      default: return type;
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" />
            Manajemen Backup & Restore
          </CardTitle>
          <CardDescription>
            Cadangan dibaca dan disimpan oleh server langsung dari basis data Cloudflare
            (tabel <code>system_backups</code>), sehingga isinya selalu sesuai data produksi
            terbaru — bukan salinan Firestore yang sudah tidak dipakai.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => handleCreateBackup('all')}
              disabled={loading}
              className="flex items-center gap-2"
            >
              <Database className="h-4 w-4" />
              Backup Semua Data
            </Button>
            <Button
              onClick={() => handleCreateBackup('student')}
              disabled={loading}
              variant="outline"
              className="flex items-center gap-2"
            >
              <Users className="h-4 w-4" />
              Backup Data Santri
            </Button>
            <Button
              onClick={() => handleCreateBackup('violation')}
              disabled={loading}
              variant="outline"
              className="flex items-center gap-2"
            >
              <FileText className="h-4 w-4" />
              Backup Data Pelanggaran
            </Button>
            <Button
              onClick={() => handleCreateBackup('attendance')}
              disabled={loading}
              variant="outline"
              className="flex items-center gap-2"
            >
              <Calendar className="h-4 w-4" />
              Backup Data Absensi
            </Button>
            <Button
              onClick={fetchBackups}
              disabled={loading}
              variant="ghost"
              size="sm"
              className="flex items-center gap-2"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Daftar Backup Tersedia
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8">
              <RefreshCw className="h-8 w-8 animate-spin mx-auto mb-2" />
              <p>Memuat daftar backup...</p>
            </div>
          ) : backups.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Database className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Tidak ada backup tersedia</p>
              <p className="text-sm">Buat backup terlebih dahulu untuk dapat melakukan restore</p>
            </div>
          ) : (
            <div className="space-y-3">
              {backups.map((backup) => (
                <div
                  key={backup.id}
                  className="flex items-center justify-between p-4 border rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    {getTypeIcon(backup.type)}
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">
                          {getTypeLabel(backup.type)}
                        </span>
                        <Badge variant="secondary">
                          {backup.totalItems} item
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {format(backup.timestamp, 'dd MMMM yyyy HH:mm', { locale: id })}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        ID: {backup.backupId}
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDownload(backup)}
                      disabled={downloadingId === backup.backupId}
                      className="flex items-center gap-1"
                    >
                      <Download className="h-3 w-3" />
                      {downloadingId === backup.backupId ? 'Mengunduh...' : 'Download'}
                    </Button>
                    
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="default"
                          size="sm"
                          disabled={restoring}
                          className="flex items-center gap-1"
                        >
                          <Upload className="h-3 w-3" />
                          {restoring ? 'Restoring...' : 'Restore'}
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle className="flex items-center gap-2">
                            <AlertTriangle className="h-5 w-5 text-yellow-500" />
                            Konfirmasi Restore
                          </AlertDialogTitle>
                          <AlertDialogDescription>
                            Anda akan mengembalikan {backup.totalItems} data dari cadangan{' '}
                            <strong>{getTypeLabel(backup.type)}</strong> yang dibuat pada{' '}
                            {format(backup.timestamp, 'dd MMMM yyyy HH:mm', { locale: id })}.
                            <br /><br />
                            <strong>Catatan:</strong> hanya baris yang sudah tidak ada di basis data
                            yang ditulis kembali. Data hari ini tidak ditimpa dan riwayat tidak
                            digandakan, jadi memulihkan cadangan lama tetap aman.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Batal</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => handleRestore(backup)}
                            className="bg-red-600 hover:bg-red-700"
                          >
                            Ya, Restore Data
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
