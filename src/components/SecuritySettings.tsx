import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { 
  Shield, 
  Lock, 
  Archive, 
  Clock,
  AlertTriangle,
  CheckCircle,
  Settings
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useBackupScheduler } from '@/utils/backupScheduler';
import { useToast } from '@/components/ui/use-toast';

interface SecuritySettingsData {
  // Backup Settings
  autoBackupEnabled: boolean;
  backupRetentionDays: number;
  criticalOperationBackup: boolean;
  
  // Confirmation Settings
  requireConfirmationForDelete: boolean;
  requireConfirmationForBulkOps: boolean;
  bulkOperationThreshold: number;
  
  // Audit Settings
  auditLogRetentionDays: number;
  logAllOperations: boolean;
  logFailedAttempts: boolean;
  
  // Security Settings
  sessionTimeoutMinutes: number;
  maxFailedAttempts: number;
  enforceStrongPasswords: boolean;
}

export function SecuritySettings() {
  const { currentUser, role } = useAuth();
  const { addSchedule, getSchedules, updateSchedule } = useBackupScheduler();
  const { toast } = useToast();

  const [settings, setSettings] = useState<SecuritySettingsData>({
    autoBackupEnabled: true,
    backupRetentionDays: 30,
    criticalOperationBackup: true,
    requireConfirmationForDelete: true,
    requireConfirmationForBulkOps: true,
    bulkOperationThreshold: 5,
    auditLogRetentionDays: 90,
    logAllOperations: true,
    logFailedAttempts: true,
    sessionTimeoutMinutes: 60,
    maxFailedAttempts: 3,
    enforceStrongPasswords: true
  });

  const [loading, setLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  // Only allow admin and super_admin to access security settings
  if (role !== 'admin' && role !== 'super_admin') {
    return (
      <Alert>
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>
          Anda tidak memiliki izin untuk mengakses pengaturan keamanan.
        </AlertDescription>
      </Alert>
    );
  }

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      // Load settings from localStorage or Firebase
      const savedSettings = localStorage.getItem('sipaksa_security_settings');
      if (savedSettings) {
        setSettings(JSON.parse(savedSettings));
      }
    } catch (error) {
      console.error('Error loading security settings:', error);
    }
  };

  const saveSettings = async () => {
    setSaveStatus('saving');
    setLoading(true);

    try {
      // Save to localStorage (in production, you might want to save to Firebase)
      localStorage.setItem('sipaksa_security_settings', JSON.stringify(settings));
      
      // Update backup schedules if auto backup settings changed
      if (settings.autoBackupEnabled) {
        const currentSchedules = getSchedules();
        const dailyBackupExists = currentSchedules.some(s => s.id === 'daily-violations');
        
        if (!dailyBackupExists) {
          addSchedule({
            name: 'Auto Backup Harian',
            type: 'violation',
            frequency: 'daily',
            time: '23:30',
            enabled: true,
            retainCount: settings.backupRetentionDays
          });
        }
      }

      setSaveStatus('saved');
      toast({
        title: 'Pengaturan Tersimpan',
        description: 'Pengaturan keamanan telah berhasil disimpan.',
        variant: 'success'
      });

      // Reset status after 3 seconds
      setTimeout(() => setSaveStatus('idle'), 3000);
    } catch (error) {
      console.error('Error saving security settings:', error);
      setSaveStatus('error');
      toast({
        title: 'Gagal Menyimpan',
        description: 'Terjadi kesalahan saat menyimpan pengaturan.',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const resetToDefaults = () => {
    setSettings({
      autoBackupEnabled: true,
      backupRetentionDays: 30,
      criticalOperationBackup: true,
      requireConfirmationForDelete: true,
      requireConfirmationForBulkOps: true,
      bulkOperationThreshold: 5,
      auditLogRetentionDays: 90,
      logAllOperations: true,
      logFailedAttempts: true,
      sessionTimeoutMinutes: 60,
      maxFailedAttempts: 3,
      enforceStrongPasswords: true
    });
    toast({
      title: 'Reset ke Default',
      description: 'Pengaturan telah direset ke nilai default.',
    });
  };

  const getSaveButtonIcon = () => {
    switch (saveStatus) {
      case 'saving':
        return <Clock className="h-4 w-4 animate-spin" />;
      case 'saved':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'error':
        return <AlertTriangle className="h-4 w-4 text-red-500" />;
      default:
        return <Settings className="h-4 w-4" />;
    }
  };

  const getSaveButtonText = () => {
    switch (saveStatus) {
      case 'saving':
        return 'Menyimpan...';
      case 'saved':
        return 'Tersimpan';
      case 'error':
        return 'Gagal';
      default:
        return 'Simpan Pengaturan';
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <Shield className="h-8 w-8 text-blue-600" />
          Pengaturan Keamanan
        </h1>
        <div className="flex gap-2">
          <Button onClick={resetToDefaults} variant="outline">
            Reset Default
          </Button>
          <Button 
            onClick={saveSettings} 
            disabled={loading}
            className={saveStatus === 'saved' ? 'bg-green-600 hover:bg-green-700' : ''}
          >
            {getSaveButtonIcon()}
            {getSaveButtonText()}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Backup Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Archive className="h-5 w-5 text-blue-500" />
              Pengaturan Backup
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="auto-backup">Backup Otomatis</Label>
              <Switch
                id="auto-backup"
                checked={settings.autoBackupEnabled}
                onCheckedChange={(checked) => setSettings(prev => ({ ...prev, autoBackupEnabled: checked }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="retention-days">Retensi Backup (hari)</Label>
              <Input
                id="retention-days"
                type="number"
                min="7"
                max="365"
                value={settings.backupRetentionDays}
                onChange={(e) => setSettings(prev => ({ ...prev, backupRetentionDays: parseInt(e.target.value) || 30 }))}
              />
              <p className="text-xs text-muted-foreground">
                Backup lama akan dihapus setelah periode ini
              </p>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="critical-backup">Backup untuk Operasi Kritikal</Label>
                <p className="text-xs text-muted-foreground">Otomatis backup sebelum operasi penghapusan</p>
              </div>
              <Switch
                id="critical-backup"
                checked={settings.criticalOperationBackup}
                onCheckedChange={(checked) => setSettings(prev => ({ ...prev, criticalOperationBackup: checked }))}
              />
            </div>
          </CardContent>
        </Card>

        {/* Confirmation Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-orange-500" />
              Pengaturan Konfirmasi
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="confirm-delete">Konfirmasi untuk Penghapusan</Label>
              <Switch
                id="confirm-delete"
                checked={settings.requireConfirmationForDelete}
                onCheckedChange={(checked) => setSettings(prev => ({ ...prev, requireConfirmationForDelete: checked }))}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="confirm-bulk">Konfirmasi untuk Operasi Bulk</Label>
              <Switch
                id="confirm-bulk"
                checked={settings.requireConfirmationForBulkOps}
                onCheckedChange={(checked) => setSettings(prev => ({ ...prev, requireConfirmationForBulkOps: checked }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="bulk-threshold">Threshold Operasi Bulk</Label>
              <Input
                id="bulk-threshold"
                type="number"
                min="1"
                max="100"
                value={settings.bulkOperationThreshold}
                onChange={(e) => setSettings(prev => ({ ...prev, bulkOperationThreshold: parseInt(e.target.value) || 5 }))}
              />
              <p className="text-xs text-muted-foreground">
                Operasi yang mempengaruhi lebih dari jumlah ini akan memerlukan konfirmasi
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Audit Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-red-500" />
              Pengaturan Audit
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="audit-retention">Retensi Log Audit (hari)</Label>
              <Input
                id="audit-retention"
                type="number"
                min="30"
                max="365"
                value={settings.auditLogRetentionDays}
                onChange={(e) => setSettings(prev => ({ ...prev, auditLogRetentionDays: parseInt(e.target.value) || 90 }))}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="log-all">Log Semua Operasi</Label>
              <Switch
                id="log-all"
                checked={settings.logAllOperations}
                onCheckedChange={(checked) => setSettings(prev => ({ ...prev, logAllOperations: checked }))}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="log-failed">Log Percobaan Gagal</Label>
              <Switch
                id="log-failed"
                checked={settings.logFailedAttempts}
                onCheckedChange={(checked) => setSettings(prev => ({ ...prev, logFailedAttempts: checked }))}
              />
            </div>
          </CardContent>
        </Card>

        {/* Session & Security Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-green-500" />
              Keamanan Sesi
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="session-timeout">Timeout Sesi (menit)</Label>
              <Select 
                value={settings.sessionTimeoutMinutes.toString()}
                onValueChange={(value) => setSettings(prev => ({ ...prev, sessionTimeoutMinutes: parseInt(value) }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="30">30 menit</SelectItem>
                  <SelectItem value="60">1 jam</SelectItem>
                  <SelectItem value="120">2 jam</SelectItem>
                  <SelectItem value="240">4 jam</SelectItem>
                  <SelectItem value="480">8 jam</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="max-attempts">Maksimal Percobaan Login Gagal</Label>
              <Input
                id="max-attempts"
                type="number"
                min="1"
                max="10"
                value={settings.maxFailedAttempts}
                onChange={(e) => setSettings(prev => ({ ...prev, maxFailedAttempts: parseInt(e.target.value) || 3 }))}
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="strong-passwords">Wajibkan Password Kuat</Label>
                <p className="text-xs text-muted-foreground">Minimal 8 karakter dengan kombinasi huruf, angka, dan simbol</p>
              </div>
              <Switch
                id="strong-passwords"
                checked={settings.enforceStrongPasswords}
                onCheckedChange={(checked) => setSettings(prev => ({ ...prev, enforceStrongPasswords: checked }))}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Security Recommendations */}
      <Card>
        <CardHeader>
          <CardTitle>Rekomendasi Keamanan</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Alert>
              <CheckCircle className="h-4 w-4" />
              <AlertDescription>
                <strong>Aktifkan backup otomatis</strong> untuk melindungi data dari kehilangan tidak disengaja.
              </AlertDescription>
            </Alert>
            
            <Alert>
              <CheckCircle className="h-4 w-4" />
              <AlertDescription>
                <strong>Gunakan konfirmasi ganda</strong> untuk semua operasi penghapusan data.
              </AlertDescription>
            </Alert>
            
            <Alert>
              <CheckCircle className="h-4 w-4" />
              <AlertDescription>
                <strong>Monitor log audit secara berkala</strong> untuk mendeteksi aktivitas mencurigakan.
              </AlertDescription>
            </Alert>
            
            <Alert>
              <CheckCircle className="h-4 w-4" />
              <AlertDescription>
                <strong>Atur timeout sesi yang wajar</strong> untuk mencegah akses tidak sah.
              </AlertDescription>
            </Alert>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}