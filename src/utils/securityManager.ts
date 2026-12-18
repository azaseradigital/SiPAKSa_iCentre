import { getUserProfile } from '@/services/userProfileService';
import { type UserRole, type UserPosition, normalizeRole, getRoleFromPosition } from '@/config/rolesConfig';

// Re-export agar import lama tidak perlu diubah
export type { UserRole, UserPosition };

export interface Permission {
  action: string;
  resource: string;
  conditions?: Record<string, any>;
}

export interface SecurityContext {
  userId: string;
  role: UserRole;
  position?: UserPosition;
  email: string;
  name: string;
  permissions: Permission[];
}

export interface SecurityCheck {
  allowed: boolean;
  reason?: string;
  requiresConfirmation?: boolean;
  requiresBackup?: boolean;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
}

class SecurityManager {
  private readonly ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
    super_admin: [
      { action: '*', resource: '*' },
    ],
    admin: [
      { action: 'create', resource: 'violation' },
      { action: 'read',   resource: 'violation' },
      { action: 'update', resource: 'violation' },
      { action: 'delete', resource: 'violation' },
      { action: 'bulk_delete', resource: 'violation' },
      { action: 'create', resource: 'student' },
      { action: 'read',   resource: 'student' },
      { action: 'update', resource: 'student' },
      { action: 'delete', resource: 'student' },
      { action: 'create', resource: 'attendance' },
      { action: 'read',   resource: 'attendance' },
      { action: 'update', resource: 'attendance' },
      { action: 'delete', resource: 'attendance' },
      { action: 'bulk_delete', resource: 'attendance' },
      { action: 'create', resource: 'violation_type' },
      { action: 'read',   resource: 'violation_type' },
      { action: 'update', resource: 'violation_type' },
      { action: 'delete', resource: 'violation_type' },
      { action: 'backup', resource: '*' },
      { action: 'restore', resource: '*' },
      { action: 'export', resource: '*' },
      { action: 'bulk_operations', resource: '*' },
    ],
    admin_asrama: [
      { action: 'create', resource: 'violation' },
      { action: 'read',   resource: 'violation' },
      { action: 'update', resource: 'violation' },
      { action: 'read',   resource: 'student' },
      { action: 'create', resource: 'attendance' },
      { action: 'read',   resource: 'attendance' },
      { action: 'update', resource: 'attendance' },
      { action: 'read',   resource: 'violation_type' },
    ],
    kepala_sekolah: [
      { action: 'create', resource: 'violation' },
      { action: 'read',   resource: 'violation' },
      { action: 'update', resource: 'violation' },
      { action: 'delete', resource: 'violation' },
      { action: 'create', resource: 'student' },
      { action: 'read',   resource: 'student' },
      { action: 'update', resource: 'student' },
      { action: 'create', resource: 'attendance' },
      { action: 'read',   resource: 'attendance' },
      { action: 'update', resource: 'attendance' },
      { action: 'read',   resource: 'violation_type' },
      { action: 'export', resource: '*' },
    ],
    kesiswaan: [
      { action: 'create', resource: 'violation' },
      { action: 'read',   resource: 'violation' },
      { action: 'update', resource: 'violation' },
      { action: 'read',   resource: 'student' },
      { action: 'create', resource: 'attendance' },
      { action: 'read',   resource: 'attendance' },
      { action: 'update', resource: 'attendance' },
      { action: 'read',   resource: 'violation_type' },
      { action: 'export', resource: '*' },
    ],
    kurikulum: [
      { action: 'read',   resource: 'student' },
      { action: 'read',   resource: 'attendance' },
      { action: 'read',   resource: 'violation_type' },
    ],
    keuangan: [
      { action: 'read',   resource: 'student' },
      { action: 'read',   resource: 'attendance' },
    ],
    wali_kelas: [
      { action: 'create', resource: 'violation' },
      { action: 'read',   resource: 'violation' },
      { action: 'update', resource: 'violation', conditions: { ownRecords: true } },
      { action: 'read',   resource: 'student' },
      { action: 'create', resource: 'attendance' },
      { action: 'read',   resource: 'attendance' },
      { action: 'read',   resource: 'violation_type' },
    ],
    guru_tahfidz: [
      { action: 'create', resource: 'violation' },
      { action: 'read',   resource: 'violation' },
      { action: 'update', resource: 'violation', conditions: { ownRecords: true } },
      { action: 'read',   resource: 'student' },
      { action: 'create', resource: 'attendance' },
      { action: 'read',   resource: 'attendance' },
      { action: 'read',   resource: 'violation_type' },
    ],
    guru: [
      { action: 'create', resource: 'violation' },
      { action: 'read',   resource: 'violation' },
      { action: 'update', resource: 'violation', conditions: { ownRecords: true } },
      { action: 'read',   resource: 'student' },
      { action: 'create', resource: 'attendance' },
      { action: 'read',   resource: 'attendance' },
      { action: 'read',   resource: 'violation_type' },
    ],
    musyrif: [
      { action: 'create', resource: 'violation' },
      { action: 'read',   resource: 'violation' },
      { action: 'read',   resource: 'student' },
      { action: 'create', resource: 'attendance' },
      { action: 'read',   resource: 'attendance' },
      { action: 'read',   resource: 'violation_type' },
    ],
    penguji: [
      { action: 'read',   resource: 'student' },
      { action: 'update', resource: 'student' },
      { action: 'read',   resource: 'attendance' },
    ],
    tu: [
      { action: 'create', resource: 'violation' },
      { action: 'read',   resource: 'violation' },
      { action: 'update', resource: 'violation' },
      { action: 'read',   resource: 'student' },
      { action: 'create', resource: 'student' },
      { action: 'update', resource: 'student' },
      { action: 'create', resource: 'attendance' },
      { action: 'read',   resource: 'attendance' },
      { action: 'update', resource: 'attendance' },
      { action: 'read',   resource: 'violation_type' },
      { action: 'export', resource: '*' },
    ],
    petugas_monitor: [
      { action: 'create', resource: 'violation' },
      { action: 'read',   resource: 'violation' },
      { action: 'update', resource: 'violation' },
      { action: 'read',   resource: 'student' },
      { action: 'create', resource: 'attendance' },
      { action: 'read',   resource: 'attendance' },
      { action: 'update', resource: 'attendance' },
      { action: 'read',   resource: 'violation_type' },
    ],
    pengurus_yayasan: [
      { action: 'read', resource: 'violation' },
      { action: 'read', resource: 'student' },
      { action: 'read', resource: 'attendance' },
      { action: 'read', resource: 'violation_type' },
      { action: 'export', resource: '*' },
    ],
    ortu: [
      { action: 'read',   resource: 'student',    conditions: { ownChild: true } },
      { action: 'read',   resource: 'attendance', conditions: { ownChild: true } },
      { action: 'read',   resource: 'violation',  conditions: { ownChild: true } },
    ],
    viewer: [
      { action: 'read', resource: 'violation' },
      { action: 'read', resource: 'student' },
      { action: 'read', resource: 'attendance' },
      { action: 'read', resource: 'violation_type' },
    ],
    user: [
      { action: 'read', resource: 'violation_type' },
    ],
  };

  private readonly CRITICAL_OPERATIONS = [
    'bulk_delete',
    'delete_all',
    'reset_data',
    'system_restore',
    'user_management'
  ];

  private readonly HIGH_RISK_THRESHOLDS = {
    bulk_delete: 5,
    data_modification: 10,
    user_count: 50
  };

  /**
   * Get user security context
   */
  async getUserSecurityContext(userId: string): Promise<SecurityContext | null> {
    try {
      // Profil dibaca dari Cloudflare D1 (sumber tunggal data login sejak 2026-10-11).
      const userData = await getUserProfile(userId);

      if (!userData) {
        console.error('User profile not found:', userId);
        return null;
      }

      // Normalisasi alias lama (wali_santri → ortu, teacher → guru, staff → tu)
      let role = normalizeRole(userData.role as string) as UserRole;
      const position = userData.position as UserPosition;

      // Fallback: jika role masih 'user' atau tidak dikenali, derive dari jabatan
      if (role === 'user' || !this.ROLE_PERMISSIONS[role]) {
        role = getRoleFromPosition(position);
      }
      
      const permissions = this.ROLE_PERMISSIONS[role] ?? this.ROLE_PERMISSIONS.viewer;

      return {
        userId,
        role,
        position,
        email: (userData.email as string) || '',
        name: (userData.name as string) || (userData.displayName as string) || 'Unknown User',
        permissions
      };
    } catch (error) {
      console.error('Error fetching user security context:', error);
      return null;
    }
  }

  /**
   * Check if user has permission for specific action
   */
  checkPermission(
    context: SecurityContext,
    action: string,
    resource: string,
    options?: {
      ownRecord?: boolean;
      itemCount?: number;
      metadata?: Record<string, any>;
    }
  ): SecurityCheck {
    try {
      // Super admin bypass
      if (context.role === 'super_admin') {
        return this.createSecurityCheck(true, action, options?.itemCount);
      }

      // Check if user has the specific permission
      const hasPermission = context.permissions.some(permission => {
        const actionMatch = permission.action === '*' || permission.action === action;
        const resourceMatch = permission.resource === '*' || permission.resource === resource;
        
        if (actionMatch && resourceMatch) {
          // Check conditions if present
          if (permission.conditions) {
            if (permission.conditions.ownRecords && !options?.ownRecord) {
              return false;
            }
          }
          return true;
        }
        return false;
      });

      if (!hasPermission) {
        return {
          allowed: false,
          reason: `Tidak memiliki izin untuk ${action} pada ${resource}`,
          riskLevel: 'low'
        };
      }

      return this.createSecurityCheck(true, action, options?.itemCount);
    } catch (error) {
      console.error('Error checking permission:', error);
      return {
        allowed: false,
        reason: 'Error saat memeriksa izin',
        riskLevel: 'critical'
      };
    }
  }

  /**
   * Check if operation requires additional security measures
   */
  private createSecurityCheck(
    allowed: boolean, 
    action: string, 
    itemCount: number = 1
  ): SecurityCheck {
    const isCritical = this.CRITICAL_OPERATIONS.includes(action);
    const isHighVolume = itemCount > this.HIGH_RISK_THRESHOLDS.bulk_delete;
    
    let riskLevel: SecurityCheck['riskLevel'] = 'low';
    let requiresConfirmation = false;
    let requiresBackup = false;

    if (isCritical || isHighVolume) {
      riskLevel = 'critical';
      requiresConfirmation = true;
      requiresBackup = true;
    } else if (action.includes('delete') || action.includes('modify')) {
      if (itemCount > 1) {
        riskLevel = 'high';
        requiresConfirmation = true;
        requiresBackup = true;
      } else {
        riskLevel = 'medium';
        requiresConfirmation = action.includes('delete');
      }
    }

    return {
      allowed,
      requiresConfirmation,
      requiresBackup,
      riskLevel
    };
  }

  /**
   * Validate bulk operation security
   */
  validateBulkOperation(
    context: SecurityContext,
    action: string,
    resource: string,
    itemCount: number,
    itemNames?: string[]
  ): SecurityCheck & { maxAllowed?: number } {
    const baseCheck = this.checkPermission(context, action, resource, { itemCount });
    
    if (!baseCheck.allowed) {
      return baseCheck;
    }

    // Additional checks for bulk operations
    const maxAllowed = this.getMaxBulkOperationLimit(context.role, action);
    
    if (itemCount > maxAllowed) {
      return {
        allowed: false,
        reason: `Operasi bulk dibatasi maksimal ${maxAllowed} item untuk role ${context.role}`,
        riskLevel: 'critical',
        maxAllowed
      };
    }

    // Critical bulk operations require additional verification
    if (itemCount > this.HIGH_RISK_THRESHOLDS.bulk_delete) {
      return {
        ...baseCheck,
        riskLevel: 'critical',
        requiresConfirmation: true,
        requiresBackup: true,
        maxAllowed
      };
    }

    return { ...baseCheck, maxAllowed };
  }

  /**
   * Get maximum allowed items for bulk operations based on role
   */
  private getMaxBulkOperationLimit(role: UserRole, action: string): number {
    const limits: Partial<Record<UserRole, Record<string, number>>> = {
      super_admin:    { delete: 1000, bulk_delete: 1000, update: 1000 },
      admin:          { delete: 100,  bulk_delete: 100,  update: 200 },
      admin_asrama:   { delete: 50,   bulk_delete: 50,   update: 100 },
      kepala_sekolah: { delete: 50,   bulk_delete: 50,   update: 100 },
      kesiswaan:      { delete: 50,   bulk_delete: 50,   update: 100 },
      tu:             { delete: 50,   bulk_delete: 50,   update: 100 },
      petugas_monitor:{ delete: 50,   bulk_delete: 50,   update: 50 },
      penguji:        { delete: 0,    bulk_delete: 0,    update: 50 },
      guru:           { delete: 10,   bulk_delete: 10,   update: 50 },
      guru_tahfidz:   { delete: 10,   bulk_delete: 10,   update: 50 },
      wali_kelas:     { delete: 10,   bulk_delete: 10,   update: 50 },
      kurikulum:      { delete: 0,    bulk_delete: 0,    update: 20 },
      keuangan:       { delete: 0,    bulk_delete: 0,    update: 10 },
      musyrif:        { delete: 5,    bulk_delete: 5,    update: 20 },
      ortu:           { delete: 0,    bulk_delete: 0,    update: 0 },
      viewer:         { delete: 0,    bulk_delete: 0,    update: 0 },
      user:           { delete: 0,    bulk_delete: 0,    update: 0 },
    };

    return limits[role]?.[action] ?? 0;
  }

  /**
   * Log security event
   */
  logSecurityEvent(
    context: SecurityContext,
    action: string,
    resource: string,
    result: SecurityCheck,
    metadata?: Record<string, any>
  ): void {
    const logLevel = result.allowed ? 'info' : 'warn';
    const message = result.allowed 
      ? `Security check passed: ${context.name} (${context.role}) ${action} ${resource}`
      : `Security check failed: ${context.name} (${context.role}) ${action} ${resource} - ${result.reason}`;

    console[logLevel](message, {
      userId: context.userId,
      role: context.role,
      action,
      resource,
      allowed: result.allowed,
      riskLevel: result.riskLevel,
      metadata
    });
  }

  /**
   * Get security recommendations for user
   */
  getSecurityRecommendations(context: SecurityContext): string[] {
    const recommendations: string[] = [];

    if (context.role === 'admin' || context.role === 'super_admin') {
      recommendations.push('Selalu buat backup sebelum operasi penghapusan bulk');
      recommendations.push('Gunakan konfirmasi ganda untuk operasi kritikal');
      recommendations.push('Review log audit secara berkala');
    }

    if (context.role !== 'super_admin') {
      recommendations.push('Hubungi super admin untuk operasi yang memerlukan izin tinggi');
    }

    recommendations.push('Logout setelah selesai menggunakan sistem');
    recommendations.push('Jangan tinggalkan komputer tanpa pengawasan saat login');

    return recommendations;
  }
}

export const securityManager = new SecurityManager();

/**
 * Hook for using security features in components
 */
export function useSecurity() {
  return {
    getUserContext: securityManager.getUserSecurityContext.bind(securityManager),
    checkPermission: securityManager.checkPermission.bind(securityManager),
    validateBulkOperation: securityManager.validateBulkOperation.bind(securityManager),
    logSecurityEvent: securityManager.logSecurityEvent.bind(securityManager),
    getRecommendations: securityManager.getSecurityRecommendations.bind(securityManager)
  };
}