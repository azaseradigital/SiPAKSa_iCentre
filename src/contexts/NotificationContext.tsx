import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { notificationsApi } from '@/services/sipaksaApi';
import {
  notifyAdmins as notifyAdminsService,
  notifyParentsOfStudent as notifyParentsOfStudentService,
  NotificationType,
} from '@/services/notificationService';

interface Notification {
  id: string;
  userId: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  timestamp: Date;
  read: boolean;
  link?: string;
}

interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  markAsRead: (notificationId: string) => Promise<void>;
  addNotification: (message: string, type: Notification['type'], link?: string, targetUserId?: string) => Promise<void>;
  notifyAdmins: (message: string, type: NotificationType, link?: string) => Promise<void>;
  notifyParentsOfStudent: (studentId: string, message: string, type: NotificationType, link?: string) => Promise<void>;
  loadingNotifications: boolean;
  markAllAsRead: () => Promise<void>;
  clearReadNotifications: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (context === undefined) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};

interface NotificationProviderProps {
  children: ReactNode;
}

export const NotificationProvider: React.FC<NotificationProviderProps> = ({ children }) => {
  const { currentUser, loading: loadingAuth } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loadingNotifications, setLoadingNotifications] = useState(true);
  // Memicu ulang efek tarik-notifikasi (dipakai setelah tulis/hapus agar badge
  // langsung cocok dengan isi D1, bukan hanya state lokal).
  const [reloadTick, setReloadTick] = useState(0);
  const { toast } = useToast();

  useEffect(() => {
    if (loadingAuth || !currentUser) {
      setNotifications([]);
      setLoadingNotifications(false);
      return;
    }

    // D1 tidak punya realtime listener seperti `onSnapshot()` Firestore, jadi daftar
    // notifikasi ditarik ulang: sekali saat login, tiap 30 detik ketika tab terlihat,
    // dan setiap jendela kembali fokus. Perilaku lama (30 teratas, terbaru di atas)
    // dipertahankan supaya UI bell tidak berubah.
    let batal = false;
    setLoadingNotifications(true);

    const ambil = async () => {
      try {
        const rows = await notificationsApi.listByUser(currentUser.uid, { limit: 100 });
        if (batal) return;
        setNotifications(rows.slice(0, 30) as Notification[]);
        setLoadingNotifications(false);
      } catch (error) {
        if (batal) return;
        console.warn('Could not fetch notifications:', error);
        setNotifications([]);
        setLoadingNotifications(false);
      }
    };

    ambil();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') ambil();
    }, 30_000);
    const onFokus = () => ambil();
    window.addEventListener('focus', onFokus);

    return () => {
      batal = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', onFokus);
    };
  }, [currentUser, loadingAuth, reloadTick]);

  const markAsRead = useCallback(async (notificationId: string) => {
    try {
      await notificationsApi.tandaiDibaca(notificationId);
      // Cerminkan di state lokal supaya badge berubah seketika, tanpa menunggu
      // penarikan ulang berikutnya.
      setNotifications((prev) => prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n)));
    } catch (error) {
      console.error("Error marking notification as read:", error);
      toast({
        title: 'Gagal menandai notifikasi',
        description: 'Tidak dapat menandai notifikasi sebagai sudah dibaca.',
        variant: 'destructive',
      });
    }
  }, [toast]);

  const markAllAsRead = useCallback(async () => {
    if (!currentUser) return;
    const unreadNotifications = notifications.filter(n => !n.read);

    if (unreadNotifications.length === 0) {
      toast({ title: 'Tidak ada notifikasi baru', description: 'Semua notifikasi sudah dibaca.', duration: 2000, variant: 'default' });
      return;
    }

    try {
      // Satu pernyataan di Worker: `UPDATE notifications SET is_read = 1 WHERE user_id = ?`.
      // Cakupannya semua notifikasi milik user di D1 (loop batch lama hanya mencapai item
      // yang ada di state), lalu state lokal disamakan supaya badge langsung turun.
      await notificationsApi.tandaiSemuaDibaca(currentUser.uid);
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      toast({ title: 'Berhasil!', description: 'Semua notifikasi telah ditandai sebagai dibaca.', duration: 2000, variant: 'success' });
    } catch (error) {
      console.error("Error marking all notifications as read:", error);
      toast({ title: 'Gagal menandai semua notifikasi', variant: 'destructive' });
    }
  }, [currentUser, notifications, toast]);

  const clearReadNotifications = useCallback(async () => {
    if (!currentUser) {
      console.log("clearReadNotifications: No current user.");
      return;
    }
    const readNotifications = notifications.filter(n => n.read);

    if (readNotifications.length === 0) {
      toast({ title: 'Tidak ada notifikasi terbaca', description: 'Tidak ada notifikasi yang bisa dihapus.', duration: 2000, variant: 'default' });
      return;
    }

    try {
      // `DELETE /api/notifications/:id` per baris terbaca yang sedang ditampilkan.
      await Promise.all(readNotifications.map((n) => notificationsApi.hapus(n.id)));
      setNotifications((prev) => prev.filter((n) => !n.read));
      setReloadTick((t) => t + 1);
      toast({ title: 'Berhasil!', description: 'Semua notifikasi yang sudah dibaca telah dihapus.', duration: 2000, variant: 'success' });
    } catch (error) {
      console.error("Error clearing read notifications:", error);
      toast({ title: 'Gagal menghapus notifikasi', variant: 'destructive' });
    }
  }, [currentUser, notifications, toast]);

  const addNotification = useCallback(async (message: string, type: Notification['type'], link?: string, targetUserId?: string) => {
    if (!currentUser && !targetUserId) return;
    const userIdToUse = targetUserId || currentUser?.uid;
    if (!userIdToUse) return;
    try {
      await notificationsApi.kirim({
        userId: userIdToUse,
        message,
        type,
        link: link ?? null,
        read: false,
        timestamp: new Date().toISOString(),
      });
      // Notifikasi untuk user lain baru terlihat setelah penarikan ulang; milik user
      // aktif disisipkan langsung supaya bell-nya responsif.
      if (userIdToUse === currentUser?.uid) {
        setNotifications((prev) => [{
          id: 'lokal', userId: userIdToUse, message, type, link: link ?? undefined,
          read: false, timestamp: new Date(),
        }, ...prev].slice(0, 30));
        setReloadTick((t) => t + 1);
      }
    } catch (error) {
      // Tidak menampilkan toast: jalur ini dipanggil otomatis dari banyak aksi dan
      // kegagalan backend tidak boleh membanjiri layar pengguna.
      console.error('Error adding notification:', error);
    }
  }, [currentUser]);

  const notifyAdmins = useCallback(async (message: string, type: NotificationType, link?: string) => {
    try {
      await notifyAdminsService(message, type, link);
    } catch (error) {
      console.error('Error notifying admins:', error);
    }
  }, []);

  const notifyParentsOfStudent = useCallback(async (
    studentId: string,
    message: string,
    type: NotificationType,
    link?: string
  ) => {
    try {
      await notifyParentsOfStudentService(studentId, message, type, link);
    } catch (error) {
      console.error('Error notifying parents:', error);
    }
  }, []);

  const unreadCount = notifications.filter(n => !n.read).length;

  const value = {
    notifications,
    unreadCount,
    markAsRead,
      addNotification,
      notifyAdmins,
      notifyParentsOfStudent,
      loadingNotifications,
    markAllAsRead,
    clearReadNotifications,
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
};