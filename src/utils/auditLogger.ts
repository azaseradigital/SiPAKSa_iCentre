import { docsApi } from '@/services/d1/docStore';

export interface AuditLogEntry {
  id?: string;
  timestamp: Date;
  userId: string;
  userEmail: string;
  userName: string;
  action: 'create' | 'update' | 'delete' | 'bulk_delete' | 'restore' | 'backup' | 'login' | 'logout';
  resource: 'violation' | 'student' | 'attendance' | 'user' | 'system' | 'violation_type' | 'settings';
  resourceId?: string;
  resourceName?: string;
  details: {
    description: string;
    affectedItems?: number;
    beforeData?: any;
    afterData?: any;
    metadata?: Record<string, any>;
  };
  ipAddress?: string;
  userAgent?: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  success: boolean;
  errorMessage?: string;
}

export interface AuditQueryOptions {
  userId?: string;
  action?: AuditLogEntry['action'];
  resource?: AuditLogEntry['resource'];
  dateRange?: { start: Date; end: Date };
  severity?: AuditLogEntry['severity'];
  limit?: number;
}

/**
 * Timestamp log bisa datang sebagai Date, string ISO, angka epoch (ms),
 * atau bentuk Firestore Timestamp lama `{ seconds, nanoseconds }`.
 */
function normalizeTimestamp(value: unknown): Date {
  if (value instanceof Date) return value;
  if (typeof value === 'number') return new Date(value);
  if (typeof value === 'string') {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return d;
    const asNumber = Number(value);
    if (!Number.isNaN(asNumber)) return new Date(asNumber);
  }
  if (value && typeof value === 'object') {
    const ts = value as { seconds?: number; nanoseconds?: number };
    if (typeof ts.seconds === 'number') return new Date(ts.seconds * 1000);
  }
  return new Date(0);
}

class AuditLogger {
  private readonly AUDIT_COLLECTION = 'audit_logs';
  private readonly MAX_LOGS_PER_USER = 1000;

  /**
   * Kunci unik ala-RTDB agar log bisa diurutkan menurut waktu pembuatan.
   */
  private newLogId(): string {
    const time = Date.now().toString(36).toUpperCase().padStart(8, '0');
    const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
    return `${time}-${rand}`;
  }

  /**
   * Baris D1 (app_documents/audit_logs) -> AuditLogEntry.
   * `timestamp` dulu disimpan Firestore sebagai Timestamp, kini sebagai string ISO
   * atau angka epoch; ketiganya dinormalisasi kembali menjadi Date.
   */
  private toEntry(row: any): AuditLogEntry {
    const { created_at: _c, updated_at: _u, size_bytes: _s, chunk_count: _n, ...rest } = row || {};
    const raw = rest as any;
    const timestamp = normalizeTimestamp(raw.timestamp ?? raw.created_at);
    return {
      ...raw,
      id: raw.id !== undefined ? String(raw.id) : undefined,
      details: raw.details ?? {},
      timestamp,
    } as AuditLogEntry;
  }

  /**
   * Log an audit event
   */
  async log(entry: Omit<AuditLogEntry, 'timestamp' | 'id'>): Promise<void> {
    try {
      const logEntry: AuditLogEntry = {
        ...entry,
        timestamp: new Date(),
        ipAddress: await this.getClientIP(),
        userAgent: navigator.userAgent
      };

      const dataToSave: Record<string, any> = {
        ...logEntry,
        timestamp: logEntry.timestamp.toISOString()
      };

      // Remove undefined values to keep the stored JSON clean
      Object.keys(dataToSave).forEach(key => {
        if (dataToSave[key] === undefined) {
          delete dataToSave[key];
        }
      });

      await docsApi.set(this.AUDIT_COLLECTION, this.newLogId(), dataToSave);

      console.log(`📋 Audit logged: ${entry.action} on ${entry.resource}`, logEntry);
    } catch (error) {
      console.error('❌ Failed to log audit entry:', error);
      // Don't throw error to avoid breaking the main operation
    }
  }

  /**
   * Log violation-related actions
   */
  async logViolationAction(
    action: AuditLogEntry['action'],
    user: { uid: string; email: string; name: string },
    details: {
      violationId?: string;
      studentName?: string;
      violationType?: string;
      affectedItems?: number;
      description: string;
      beforeData?: any;
      afterData?: any;
    }
  ): Promise<void> {
    await this.log({
      userId: user.uid,
      userEmail: user.email,
      userName: user.name,
      action,
      resource: 'violation',
      resourceId: details.violationId,
      resourceName: details.studentName || details.violationType,
      details: {
        description: details.description,
        affectedItems: details.affectedItems || 1,
        beforeData: details.beforeData,
        afterData: details.afterData,
        metadata: {
          studentName: details.studentName,
          violationType: details.violationType
        }
      },
      severity: this.determineSeverity(action, details.affectedItems || 1),
      success: true
    });
  }

  /**
   * Log student-related actions
   */
  async logStudentAction(
    action: AuditLogEntry['action'],
    user: { uid: string; email: string; name: string },
    details: {
      studentId?: string;
      studentName: string;
      description: string;
      beforeData?: any;
      afterData?: any;
    }
  ): Promise<void> {
    await this.log({
      userId: user.uid,
      userEmail: user.email,
      userName: user.name,
      action,
      resource: 'student',
      resourceId: details.studentId,
      resourceName: details.studentName,
      details: {
        description: details.description,
        beforeData: details.beforeData,
        afterData: details.afterData,
        metadata: {
          studentName: details.studentName
        }
      },
      severity: this.determineSeverity(action, 1),
      success: true
    });
  }

  /**
   * Log system-level actions
   */
  async logSystemAction(
    action: AuditLogEntry['action'],
    user: { uid: string; email: string; name: string },
    details: {
      description: string;
      affectedItems?: number;
      metadata?: Record<string, any>;
    }
  ): Promise<void> {
    await this.log({
      userId: user.uid,
      userEmail: user.email,
      userName: user.name,
      action,
      resource: 'system',
      details: {
        description: details.description,
        affectedItems: details.affectedItems,
        metadata: details.metadata
      },
      severity: action === 'backup' ? 'medium' : 'high',
      success: true
    });
  }

  /**
   * Log failed operations
   */
  async logError(
    action: AuditLogEntry['action'],
    user: { uid: string; email: string; name: string },
    resource: AuditLogEntry['resource'],
    error: Error,
    details?: {
      resourceId?: string;
      resourceName?: string;
      affectedItems?: number;
      metadata?: Record<string, any>;
    }
  ): Promise<void> {
    await this.log({
      userId: user.uid,
      userEmail: user.email,
      userName: user.name,
      action,
      resource,
      resourceId: details?.resourceId,
      resourceName: details?.resourceName,
      details: {
        description: `Failed to ${action} ${resource}`,
        affectedItems: details?.affectedItems,
        metadata: details?.metadata
      },
      severity: 'critical',
      success: false,
      errorMessage: error.message
    });
  }

  /**
   * Get audit logs with filtering
   */
  async getLogs(options: AuditQueryOptions = {}): Promise<AuditLogEntry[]> {
    try {
      const rows = await docsApi.list(this.AUDIT_COLLECTION);
      let entries = (rows || []).map(row => this.toEntry(row));

      if (options.userId) {
        entries = entries.filter(log => log.userId === options.userId);
      }
      if (options.action) {
        entries = entries.filter(log => log.action === options.action);
      }
      if (options.resource) {
        entries = entries.filter(log => log.resource === options.resource);
      }
      if (options.severity) {
        entries = entries.filter(log => log.severity === options.severity);
      }
      if (options.dateRange) {
        const from = options.dateRange.start?.getTime?.() ?? 0;
        const to = options.dateRange.end?.getTime?.() ?? Number.MAX_SAFE_INTEGER;
        entries = entries.filter(log => {
          const t = log.timestamp?.getTime?.() ?? 0;
          return t >= from && t <= to;
        });
      }

      entries.sort((a, b) => (b.timestamp?.getTime?.() ?? 0) - (a.timestamp?.getTime?.() ?? 0));

      const max = options.limit ?? 100;
      return entries.slice(0, max);
    } catch (error) {
      console.error('Error fetching audit logs:', error);
      return [];
    }
  }

  /**
   * Get recent critical activities
   */
  async getCriticalActivities(hours: number = 24): Promise<AuditLogEntry[]> {
    const since = new Date(Date.now() - hours * 60 * 60 * 1000);

    try {
      const rows = await docsApi.list(this.AUDIT_COLLECTION);
      const entries = (rows || [])
        .map(row => this.toEntry(row))
        .filter(log => log.severity === 'high' || log.severity === 'critical')
        .filter(log => (log.timestamp?.getTime?.() ?? 0) >= since.getTime());

      entries.sort((a, b) => (b.timestamp?.getTime?.() ?? 0) - (a.timestamp?.getTime?.() ?? 0));
      return entries.slice(0, 50);
    } catch (error) {
      console.error('Error fetching critical activities:', error);
      return [];
    }
  }

  /**
   * Generate audit report
   */
  async generateReport(options: AuditQueryOptions & { format?: 'json' | 'csv' }): Promise<string> {
    const logs = await this.getLogs(options);
    
    if (options.format === 'csv') {
      return this.generateCSVReport(logs);
    }
    
    return JSON.stringify(logs, null, 2);
  }

  /**
   * Determine severity based on action and scope
   */
  private determineSeverity(action: AuditLogEntry['action'], affectedItems: number): AuditLogEntry['severity'] {
    if (action === 'delete' || action === 'bulk_delete') {
      if (affectedItems > 10) return 'critical';
      if (affectedItems > 5) return 'high';
      return 'medium';
    }
    
    if (action === 'create' || action === 'update') {
      return 'low';
    }
    
    if (action === 'backup' || action === 'restore') {
      return 'medium';
    }
    
    return 'low';
  }

  /**
   * Get client IP address (approximation)
   */
  private async getClientIP(): Promise<string> {
    try {
      // This is a simplified approach - in production you might want to use a proper IP detection service
      return 'client-ip-hidden'; // For privacy reasons
    } catch {
      return 'unknown';
    }
  }

  /**
   * Generate CSV report
   */
  private generateCSVReport(logs: AuditLogEntry[]): string {
    const headers = [
      'Timestamp', 'User', 'Action', 'Resource', 'Resource Name', 
      'Description', 'Affected Items', 'Severity', 'Success', 'Error'
    ];
    
    const rows = logs.map(log => [
      log.timestamp.toISOString(),
      `${log.userName} (${log.userEmail})`,
      log.action,
      log.resource,
      log.resourceName || '',
      log.details.description,
      log.details.affectedItems || 1,
      log.severity,
      log.success ? 'Yes' : 'No',
      log.errorMessage || ''
    ]);

    return [headers, ...rows].map(row => 
      row.map(cell => `"${cell}"`).join(',')
    ).join('\n');
  }
}

export const auditLogger = new AuditLogger();

/**
 * Hook for using audit logging in components
 */
export function useAuditLog() {
  return {
    logViolation: auditLogger.logViolationAction.bind(auditLogger),
    logStudent: auditLogger.logStudentAction.bind(auditLogger),
    logSystem: auditLogger.logSystemAction.bind(auditLogger),
    logError: auditLogger.logError.bind(auditLogger),
    getLogs: auditLogger.getLogs.bind(auditLogger),
    getCriticalActivities: auditLogger.getCriticalActivities.bind(auditLogger),
    generateReport: auditLogger.generateReport.bind(auditLogger)
  };
}