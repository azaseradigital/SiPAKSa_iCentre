import React from 'react';
import { BackupRestoreManager } from '@/components/BackupRestoreManager';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Database, AlertTriangle, Info } from 'lucide-react';

const BackupRestorePage: React.FC = () => {
  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center gap-3 mb-6">
        <Database className="h-8 w-8 text-blue-600" />
        <div>
          <h1 className="text-3xl font-bold">Backup & Restore Data</h1>
          <p className="text-muted-foreground">
            Kelola backup dan restore data aplikasi SiPAKSa
          </p>
        </div>
      </div>

      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          <strong>Penting:</strong> Backup data secara berkala untuk melindungi data penting. 
          Restore hanya dilakukan jika benar-benar diperlukan karena dapat menimpa data yang sudah ada.
        </AlertDescription>
      </Alert>

      <Alert className="border-yellow-200 bg-yellow-50">
        <AlertTriangle className="h-4 w-4 text-yellow-600" />
        <AlertDescription className="text-yellow-800">
          <strong>Peringatan:</strong> Sebelum melakukan restore, pastikan Anda memiliki backup terbaru 
          dan memahami bahwa data yang sudah ada mungkin akan tertimpa.
        </AlertDescription>
      </Alert>

      <BackupRestoreManager />

      <Card>
        <CardHeader>
          <CardTitle>Informasi Backup</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <h4 className="font-semibold mb-2">Jenis Backup:</h4>
              <ul className="space-y-1 text-sm text-muted-foreground">
                <li>• <strong>Semua Data:</strong> Backup lengkap semua koleksi</li>
                <li>• <strong>Data Santri:</strong> Hanya data siswa</li>
                <li>• <strong>Data Pelanggaran:</strong> Hanya data pelanggaran</li>
                <li>• <strong>Data Absensi:</strong> Hanya data kehadiran</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-2">Fitur:</h4>
              <ul className="space-y-1 text-sm text-muted-foreground">
                <li>• Backup otomatis sebelum operasi kritis</li>
                <li>• Download backup sebagai file JSON</li>
                <li>• Restore data dari backup yang tersimpan</li>
                <li>• Riwayat backup dengan timestamp</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default BackupRestorePage;
