import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Shield, 
  AlertTriangle, 
  Archive, 
  Activity, 
  Download,
  Calendar,
  Clock,
  RefreshCw
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useBackup } from '@/utils/backupService';
import { useAuditLog } from '@/utils/auditLogger';
import { useBackupScheduler } from '@/utils/backupScheduler';
import { formatDistanceToNow } from 'date-fns';
import { id } from 'date-fns/locale';

export function SecurityDashboard() {
  const { currentUser, role } = useAuth();
  const { getBackupHistory, downloadBackup } = useBackup();
  const { getLogs, getCriticalActivities, generateReport } = useAuditLog();
  const { getSchedules, getUpcoming, toggleSchedule, runNow } = useBackupScheduler();

  const [backups, setBackups] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [criticalActivities, setCriticalActivities] = useState<any[]>([]);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [upcomingBackups, setUpcomingBackups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Only allow admin and super_admin to access security dashboard
  if (role !== 'admin' && role !== 'super_admin') {
    return (
      <Alert>
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>
          Anda tidak memiliki izin untuk mengakses dashboard keamanan.
        </AlertDescription>
      </Alert>
    );
  }

  useEffect(() => {
    loadSecurityData();
  }, []);

  const loadSecurityData = async () => {
    setLoading(true);
    try {
      const [backupHistory, recentLogs, criticalActs, currentSchedules, upcoming] = await Promise.all([
        getBackupHistory(),
        getLogs({ limit: 20 }),
        getCriticalActivities(24),
        getSchedules(),
        getUpcoming(5)
      ]);

      setBackups(backupHistory);
      setAuditLogs(recentLogs);
      setCriticalActivities(criticalActs);
      setSchedules(currentSchedules);
      setUpcomingBackups(upcoming);
    } catch (error) {
      console.error('Error loading security data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadBackup = async (backup: any) => {
    try {
      await downloadBackup(backup);
    } catch (error) {
      console.error('Gagal mengunduh cadangan:', error);
    }
  };

  const handleToggleSchedule = async (scheduleId: string, enabled: boolean) => {
    await toggleSchedule(scheduleId, enabled);
    await loadSecurityData();
  };

  const handleRunScheduleNow = async (scheduleId: string) => {
    await runNow(scheduleId);
    await loadSecurityData();
  };

  const handleExportAuditReport = async () => {
    const report = await generateReport({ limit: 100, format: 'json' });
    const blob = new Blob([report], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sipaksa_audit_report_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case 'critical':
        return <Badge variant="destructive">Critical</Badge>;
      case 'high':
        return <Badge variant="destructive">High</Badge>;
      case 'medium':
        return <Badge variant="secondary">Medium</Badge>;
      case 'low':
        return <Badge variant="outline">Low</Badge>;
      default:
        return <Badge variant="outline">{severity}</Badge>;
    }
  };

  const getActionBadge = (action: string) => {
    switch (action) {
      case 'delete':
      case 'bulk_delete':
        return <Badge variant="destructive">{action.replace('_', ' ')}</Badge>;
      case 'create':
        return <Badge variant="default">Create</Badge>;
      case 'update':
        return <Badge variant="secondary">Update</Badge>;
      case 'backup':
        return <Badge variant="outline">Backup</Badge>;
      default:
        return <Badge variant="outline">{action}</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Shield className="h-8 w-8" />
            Dashboard Keamanan
          </h1>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader>
                <div className="h-6 bg-gray-200 rounded"></div>
              </CardHeader>
              <CardContent>
                <div className="h-20 bg-gray-200 rounded"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <Shield className="h-8 w-8 text-blue-600" />
          Dashboard Keamanan
        </h1>
        <Button onClick={loadSecurityData} variant="outline" size="sm">
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Security Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Archive className="h-4 w-4 text-blue-500" />
              Total Backup
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{backups.length}</div>
            <p className="text-xs text-muted-foreground">
              {backups.filter(b => {
                const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
                return new Date(b.timestamp) > oneWeekAgo;
              }).length} dalam 7 hari terakhir
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Activity className="h-4 w-4 text-green-500" />
              Aktivitas Audit
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{auditLogs.length}</div>
            <p className="text-xs text-muted-foreground">
              {criticalActivities.length} aktivitas kritikal
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Calendar className="h-4 w-4 text-purple-500" />
              Jadwal Backup
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{schedules.filter(s => s.enabled).length}</div>
            <p className="text-xs text-muted-foreground">
              dari {schedules.length} total jadwal
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Clock className="h-4 w-4 text-orange-500" />
              Backup Berikutnya
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-sm font-medium">
              {upcomingBackups.length > 0 ? 
                formatDistanceToNow(new Date(Date.now() + upcomingBackups[0].timeUntil), { 
                  addSuffix: true,
                  locale: id 
                }) : 
                'Tidak terjadwal'
              }
            </div>
            <p className="text-xs text-muted-foreground">
              {upcomingBackups.length > 0 ? upcomingBackups[0].schedule.name : ''}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Critical Activities Alert */}
      {criticalActivities.length > 0 && (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            <strong>{criticalActivities.length} aktivitas kritikal</strong> terdeteksi dalam 24 jam terakhir. 
            Periksa tab Audit Log untuk detail.
          </AlertDescription>
        </Alert>
      )}

      {/* Detailed Tabs */}
      <Tabs defaultValue="backups" className="space-y-4">
        <TabsList>
          <TabsTrigger value="backups">Riwayat Backup</TabsTrigger>
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
          <TabsTrigger value="schedules">Jadwal Backup</TabsTrigger>
        </TabsList>

        <TabsContent value="backups" className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold">Riwayat Backup</h3>
            <Button onClick={handleExportAuditReport} variant="outline" size="sm">
              <Download className="h-4 w-4 mr-2" />
              Export Report
            </Button>
          </div>
          
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Waktu</TableHead>
                    <TableHead>Tipe</TableHead>
                    <TableHead>Items</TableHead>
                    <TableHead>Trigger</TableHead>
                    <TableHead>Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {backups.slice(0, 10).map((backup) => (
                    <TableRow key={backup.metadata.backupId}>
                      <TableCell>
                        <div className="text-sm">
                          {new Date(backup.timestamp).toLocaleString('id-ID')}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(backup.timestamp), { locale: id })} yang lalu
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {backup.type}
                        </Badge>
                      </TableCell>
                      <TableCell>{backup.metadata.totalItems}</TableCell>
                      <TableCell className="text-xs">{backup.metadata.triggerAction}</TableCell>
                      <TableCell>
                        <Button 
                          onClick={() => handleDownloadBackup(backup)}
                          variant="outline" 
                          size="sm"
                        >
                          <Download className="h-3 w-3" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="audit" className="space-y-4">
          <h3 className="text-lg font-semibold">Log Audit Terbaru</h3>
          
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Waktu</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Aksi</TableHead>
                    <TableHead>Resource</TableHead>
                    <TableHead>Severity</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {auditLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell>
                        <div className="text-sm">
                          {new Date(log.timestamp).toLocaleString('id-ID')}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(log.timestamp), { locale: id })} yang lalu
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm font-medium">{log.userName}</div>
                        <div className="text-xs text-muted-foreground">{log.userEmail}</div>
                      </TableCell>
                      <TableCell>
                        {getActionBadge(log.action)}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">{log.resource}</div>
                        {log.resourceName && (
                          <div className="text-xs text-muted-foreground">{log.resourceName}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        {getSeverityBadge(log.severity)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={log.success ? "default" : "destructive"}>
                          {log.success ? "Success" : "Failed"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="schedules" className="space-y-4">
          <h3 className="text-lg font-semibold">Jadwal Backup Otomatis</h3>
          
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nama</TableHead>
                    <TableHead>Tipe</TableHead>
                    <TableHead>Frekuensi</TableHead>
                    <TableHead>Waktu</TableHead>
                    <TableHead>Terakhir</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {schedules.map((schedule) => (
                    <TableRow key={schedule.id}>
                      <TableCell className="font-medium">{schedule.name}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{schedule.type}</Badge>
                      </TableCell>
                      <TableCell>{schedule.frequency}</TableCell>
                      <TableCell>{schedule.time}</TableCell>
                      <TableCell>
                        {schedule.lastRun ? (
                          <div className="text-xs">
                            {formatDistanceToNow(new Date(schedule.lastRun), { locale: id })} yang lalu
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-xs">Belum pernah</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={schedule.enabled ? "default" : "secondary"}>
                          {schedule.enabled ? "Aktif" : "Nonaktif"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button
                            onClick={() => handleToggleSchedule(schedule.id, !schedule.enabled)}
                            variant="outline"
                            size="sm"
                          >
                            {schedule.enabled ? "Nonaktifkan" : "Aktifkan"}
                          </Button>
                          <Button
                            onClick={() => handleRunScheduleNow(schedule.id)}
                            variant="outline"
                            size="sm"
                            disabled={!schedule.enabled}
                          >
                            Jalankan
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}