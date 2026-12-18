import React, { useEffect, useState, useCallback } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { format } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import { piketJadwalApi } from '@/services/sipaksaApi';

interface AuditLog {
  id: string;
  action: string;
  user: string;
  description: string;
  timestamp: string;
}

export default function PiketAuditLogTab() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await piketJadwalApi.listAudit();
      setLogs(
        (data || []).map((row: any) => ({
          id: row.id,
          action: row.action,
          user: row.user || row.user_name || '-',
          description: row.description || '',
          timestamp: row.timestamp || row.created_at || '',
        }))
      );
    } catch (e) {
      console.error('[PiketAuditLogTab]', e);
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  return (
    <Card className="rounded-3xl border-slate-100 shadow-sm overflow-hidden flex flex-col h-[calc(100vh-200px)]">
      <CardHeader className="bg-slate-50 border-b border-slate-100">
        <CardTitle>Riwayat Aktivitas</CardTitle>
        <CardDescription>Menampilkan 100 riwayat aksi terakhir dari Cloudflare D1.</CardDescription>
      </CardHeader>
      <CardContent className="p-0 overflow-auto flex-1">
        {loading ? (
          <div className="p-8 text-center text-slate-500">Memuat riwayat...</div>
        ) : logs.length === 0 ? (
          <div className="p-8 text-center text-slate-500">Belum ada riwayat aktivitas.</div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-500 sticky top-0">
              <tr>
                <th className="px-6 py-3 font-semibold">Waktu</th>
                <th className="px-6 py-3 font-semibold">Pengguna</th>
                <th className="px-6 py-3 font-semibold">Aksi</th>
                <th className="px-6 py-3 font-semibold">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((log) => {
                let actionColor = 'bg-slate-100 text-slate-600';
                if (log.action.includes('ADD')) actionColor = 'bg-emerald-100 text-emerald-700';
                if (log.action.includes('UPDATE')) actionColor = 'bg-blue-100 text-blue-700';
                if (log.action.includes('DELETE')) actionColor = 'bg-rose-100 text-rose-700';
                if (log.action.includes('UNDO')) actionColor = 'bg-amber-100 text-amber-700';
                if (log.action.includes('REDO')) actionColor = 'bg-purple-100 text-purple-700';

                const waktu = log.timestamp
                  ? format(new Date(log.timestamp), 'dd MMM yyyy HH:mm', { locale: localeId })
                  : '—';

                return (
                  <tr key={log.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap text-slate-600">{waktu}</td>
                    <td className="px-6 py-4 whitespace-nowrap font-medium text-slate-800">{log.user}</td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 py-1 rounded-md text-xs font-bold ${actionColor}`}>
                        {log.action}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-600">{log.description}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
  );
}
