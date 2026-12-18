import { backupService, BackupOptions } from './backupService';
import { auditLogger } from './auditLogger';

export interface BackupSchedule {
  id: string;
  name: string;
  type: BackupOptions['type'];
  frequency: 'daily' | 'weekly' | 'monthly' | 'manual';
  time: string; // HH:MM format
  dayOfWeek?: number; // 0-6 for weekly
  dayOfMonth?: number; // 1-31 for monthly
  enabled: boolean;
  lastRun?: Date;
  nextRun?: Date;
  retainCount: number; // Number of backups to keep
}

class BackupScheduler {
  private schedules: BackupSchedule[] = [];
  private intervalId: number | null = null;
  private readonly CHECK_INTERVAL = 60000; // Check every minute

  /**
   * Initialize scheduler with default schedules
   */
  constructor() {
    this.loadDefaultSchedules();
    this.startScheduler();
  }

  /**
   * Load default backup schedules
   */
  private loadDefaultSchedules(): void {
    this.schedules = [
      {
        id: 'daily-violations',
        name: 'Backup Harian Pelanggaran',
        type: 'violation',
        frequency: 'daily',
        time: '23:30',
        enabled: true,
        retainCount: 7,
        nextRun: this.calculateNextRun('daily', '23:30')
      },
      {
        id: 'weekly-full',
        name: 'Backup Mingguan Lengkap',
        type: 'all',
        frequency: 'weekly',
        time: '02:00',
        dayOfWeek: 0, // Sunday
        enabled: true,
        retainCount: 4,
        nextRun: this.calculateNextRun('weekly', '02:00', 0)
      },
      {
        id: 'monthly-archive',
        name: 'Backup Bulanan Arsip',
        type: 'all',
        frequency: 'monthly',
        time: '01:00',
        dayOfMonth: 1,
        enabled: true,
        retainCount: 12,
        nextRun: this.calculateNextRun('monthly', '01:00', undefined, 1)
      }
    ];
  }

  /**
   * Start the backup scheduler
   */
  startScheduler(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }

    this.intervalId = window.setInterval(() => {
      this.checkAndRunSchedules();
    }, this.CHECK_INTERVAL);

    console.log('📅 Backup scheduler started');
  }

  /**
   * Stop the backup scheduler
   */
  stopScheduler(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    console.log('⏹️ Backup scheduler stopped');
  }

  /**
   * Check schedules and run due backups
   */
  private async checkAndRunSchedules(): Promise<void> {
    const now = new Date();
    
    for (const schedule of this.schedules) {
      if (!schedule.enabled || !schedule.nextRun) continue;
      
      if (now >= schedule.nextRun) {
        await this.runScheduledBackup(schedule);
      }
    }
  }

  /**
   * Run a scheduled backup
   */
  private async runScheduledBackup(schedule: BackupSchedule): Promise<void> {
    try {
      console.log(`🔄 Running scheduled backup: ${schedule.name}`);
      
      const backupId = await backupService.createBackup({
        type: schedule.type,
        triggerUser: 'system',
        triggerAction: `scheduled_backup_${schedule.frequency}`
      });

      // Update schedule
      schedule.lastRun = new Date();
      schedule.nextRun = this.calculateNextRun(
        schedule.frequency,
        schedule.time,
        schedule.dayOfWeek,
        schedule.dayOfMonth
      );

      // Log the backup
      await auditLogger.logSystemAction(
        'backup',
        {
          uid: 'system',
          email: 'system@sipaksa.local',
          name: 'System Scheduler'
        },
        {
          description: `Scheduled backup completed: ${schedule.name}`,
          metadata: {
            scheduleId: schedule.id,
            backupId,
            backupType: schedule.type,
            frequency: schedule.frequency
          }
        }
      );

      console.log(`✅ Scheduled backup completed: ${schedule.name} (${backupId})`);
    } catch (error) {
      console.error(`❌ Scheduled backup failed: ${schedule.name}`, error);
      
      // Log the error
      await auditLogger.logError(
        'backup',
        {
          uid: 'system',
          email: 'system@sipaksa.local',
          name: 'System Scheduler'
        },
        'system',
        error as Error,
        {
          resourceName: schedule.name,
          metadata: {
            scheduleId: schedule.id,
            backupType: schedule.type,
            frequency: schedule.frequency
          }
        }
      );

      // Reschedule for next interval (don't skip due to error)
      schedule.nextRun = this.calculateNextRun(
        schedule.frequency,
        schedule.time,
        schedule.dayOfWeek,
        schedule.dayOfMonth
      );
    }
  }

  /**
   * Calculate next run time for a schedule
   */
  private calculateNextRun(
    frequency: BackupSchedule['frequency'],
    time: string,
    dayOfWeek?: number,
    dayOfMonth?: number
  ): Date {
    const now = new Date();
    const [hours, minutes] = time.split(':').map(Number);
    
    let nextRun = new Date();
    nextRun.setHours(hours, minutes, 0, 0);

    switch (frequency) {
      case 'daily':
        if (nextRun <= now) {
          nextRun.setDate(nextRun.getDate() + 1);
        }
        break;
        
      case 'weekly':
        if (dayOfWeek !== undefined) {
          nextRun.setDate(nextRun.getDate() + ((dayOfWeek - nextRun.getDay() + 7) % 7));
          if (nextRun <= now) {
            nextRun.setDate(nextRun.getDate() + 7);
          }
        }
        break;
        
      case 'monthly':
        if (dayOfMonth !== undefined) {
          nextRun.setDate(dayOfMonth);
          if (nextRun <= now) {
            nextRun.setMonth(nextRun.getMonth() + 1);
          }
        }
        break;
        
      case 'manual':
        // Manual schedules don't have automatic next run
        return new Date(0);
    }

    return nextRun;
  }

  /**
   * Add a new backup schedule
   */
  addSchedule(schedule: Omit<BackupSchedule, 'id' | 'nextRun'>): string {
    const id = `schedule_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const newSchedule: BackupSchedule = {
      ...schedule,
      id,
      nextRun: this.calculateNextRun(
        schedule.frequency,
        schedule.time,
        schedule.dayOfWeek,
        schedule.dayOfMonth
      )
    };

    this.schedules.push(newSchedule);
    this.saveSchedulesToLocalStorage();
    
    console.log(`➕ Added backup schedule: ${newSchedule.name}`);
    return id;
  }

  /**
   * Update an existing schedule
   */
  updateSchedule(id: string, updates: Partial<BackupSchedule>): boolean {
    const scheduleIndex = this.schedules.findIndex(s => s.id === id);
    if (scheduleIndex === -1) return false;

    const schedule = this.schedules[scheduleIndex];
    Object.assign(schedule, updates);
    
    // Recalculate next run if timing changed
    if (updates.frequency || updates.time || updates.dayOfWeek || updates.dayOfMonth) {
      schedule.nextRun = this.calculateNextRun(
        schedule.frequency,
        schedule.time,
        schedule.dayOfWeek,
        schedule.dayOfMonth
      );
    }

    this.saveSchedulesToLocalStorage();
    console.log(`📝 Updated backup schedule: ${schedule.name}`);
    return true;
  }

  /**
   * Remove a schedule
   */
  removeSchedule(id: string): boolean {
    const initialLength = this.schedules.length;
    this.schedules = this.schedules.filter(s => s.id !== id);
    
    if (this.schedules.length < initialLength) {
      this.saveSchedulesToLocalStorage();
      console.log(`🗑️ Removed backup schedule: ${id}`);
      return true;
    }
    return false;
  }

  /**
   * Get all schedules
   */
  getSchedules(): BackupSchedule[] {
    return [...this.schedules];
  }

  /**
   * Get schedule by ID
   */
  getSchedule(id: string): BackupSchedule | undefined {
    return this.schedules.find(s => s.id === id);
  }

  /**
   * Enable/disable a schedule
   */
  toggleSchedule(id: string, enabled: boolean): boolean {
    const schedule = this.schedules.find(s => s.id === id);
    if (!schedule) return false;

    schedule.enabled = enabled;
    this.saveSchedulesToLocalStorage();
    
    console.log(`${enabled ? '✅' : '⏸️'} ${enabled ? 'Enabled' : 'Disabled'} backup schedule: ${schedule.name}`);
    return true;
  }

  /**
   * Run a schedule manually
   */
  async runScheduleNow(id: string): Promise<boolean> {
    const schedule = this.schedules.find(s => s.id === id);
    if (!schedule) return false;

    try {
      await this.runScheduledBackup(schedule);
      return true;
    } catch (error) {
      console.error(`Failed to run schedule ${id}:`, error);
      return false;
    }
  }

  /**
   * Get next scheduled backup times
   */
  getUpcomingBackups(limit: number = 5): Array<{schedule: BackupSchedule; timeUntil: number}> {
    return this.schedules
      .filter(s => s.enabled && s.nextRun)
      .map(schedule => ({
        schedule,
        timeUntil: schedule.nextRun!.getTime() - Date.now()
      }))
      .sort((a, b) => a.timeUntil - b.timeUntil)
      .slice(0, limit);
  }

  /**
   * Save schedules to localStorage for persistence
   */
  private saveSchedulesToLocalStorage(): void {
    try {
      localStorage.setItem('sipaksa_backup_schedules', JSON.stringify(this.schedules));
    } catch (error) {
      console.warn('Could not save backup schedules to localStorage:', error);
    }
  }

  /**
   * Load schedules from localStorage
   */
  private loadSchedulesFromLocalStorage(): void {
    try {
      const saved = localStorage.getItem('sipaksa_backup_schedules');
      if (saved) {
        const parsed = JSON.parse(saved);
        this.schedules = parsed.map((s: any) => ({
          ...s,
          lastRun: s.lastRun ? new Date(s.lastRun) : undefined,
          nextRun: s.nextRun ? new Date(s.nextRun) : undefined
        }));
      }
    } catch (error) {
      console.warn('Could not load backup schedules from localStorage:', error);
      this.loadDefaultSchedules();
    }
  }

  /**
   * Initialize with persistence
   */
  initializeWithPersistence(): void {
    this.loadSchedulesFromLocalStorage();
    this.startScheduler();
  }
}

// Create singleton instance
export const backupScheduler = new BackupScheduler();

/**
 * Hook for using backup scheduler in components
 */
export function useBackupScheduler() {
  return {
    getSchedules: backupScheduler.getSchedules.bind(backupScheduler),
    addSchedule: backupScheduler.addSchedule.bind(backupScheduler),
    updateSchedule: backupScheduler.updateSchedule.bind(backupScheduler),
    removeSchedule: backupScheduler.removeSchedule.bind(backupScheduler),
    toggleSchedule: backupScheduler.toggleSchedule.bind(backupScheduler),
    runNow: backupScheduler.runScheduleNow.bind(backupScheduler),
    getUpcoming: backupScheduler.getUpcomingBackups.bind(backupScheduler),
    start: backupScheduler.startScheduler.bind(backupScheduler),
    stop: backupScheduler.stopScheduler.bind(backupScheduler)
  };
}