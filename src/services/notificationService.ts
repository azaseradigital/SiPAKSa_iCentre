import { notificationsApi } from './sipaksaApi';
import { listUsersByRoles, listUserProfiles } from './userProfileService';

export type NotificationType = 'info' | 'success' | 'warning' | 'error';

const ADMIN_ROLES = ['admin', 'super_admin'];
const PARENT_ROLES = new Set(['ortu', 'wali_santri']);

function collectStudentIds(user: { santriIds?: unknown; santriId?: unknown }): string[] {
  const ids: string[] = [];
  if (Array.isArray(user.santriIds)) {
    ids.push(...user.santriIds.map(String));
  } else if (user.santriIds && typeof user.santriIds === 'object') {
    ids.push(...Object.values(user.santriIds as Record<string, unknown>).map(String));
  }
  if (user.santriId) ids.push(String(user.santriId));
  return ids.filter(Boolean);
}

export async function getParentUserIdsByStudentId(studentId: string): Promise<string[]> {
  if (!studentId) return [];
  const parentIds = new Set<string>();

  try {
    const users = await listUserProfiles();
    users.forEach((user) => {
      if (!user?.role || !PARENT_ROLES.has(user.role)) return;
      const linkedIds = collectStudentIds(user);
      if (linkedIds.includes(studentId)) parentIds.add(user.uid);
    });
  } catch (error) {
    console.error('Error fetching parent users (D1 user profiles):', error);
  }

  return [...parentIds];
}

export async function getAdminUserIds(): Promise<string[]> {
  const ids = new Set<string>();

  try {
    const users = await listUsersByRoles(ADMIN_ROLES);
    users.forEach((user) => ids.add(user.uid));
  } catch (error) {
    console.error('Error fetching admin users (D1 user profiles):', error);
  }

  return [...ids];
}

export async function sendNotificationsToUsers(
  userIds: string[],
  message: string,
  type: NotificationType,
  link?: string
): Promise<void> {
  const uniqueIds = [...new Set(userIds.filter(Boolean))];
  if (uniqueIds.length === 0) return;

  const timestamp = new Date().toISOString();
  // Satu POST berisi array: Worker melakukan INSERT per baris dengan
  // ON CONFLICT(id) DO NOTHING, jadi notifikasi tidak bisa kembar.
  await notificationsApi.kirimBulk(uniqueIds.map((userId) => ({
    userId,
    message,
    type,
    link: link ?? null,
    read: false,
    timestamp,
  })));
}

export async function notifyAdmins(
  message: string,
  type: NotificationType,
  link?: string
): Promise<void> {
  const adminIds = await getAdminUserIds();
  await sendNotificationsToUsers(adminIds, message, type, link);
}

export async function notifyParentsOfStudent(
  studentId: string,
  message: string,
  type: NotificationType,
  link?: string
): Promise<void> {
  const parentIds = await getParentUserIdsByStudentId(studentId);
  await sendNotificationsToUsers(parentIds, message, type, link ?? '/ortu-dashboard');
}
