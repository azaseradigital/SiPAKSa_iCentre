/**
 * useAuthorizedStaff.ts — pakai globalStaffCache
 *
 * Sebelum: tiap component mount → 3 fetch (Firestore + 2x RTDB) + 2 onValue
 *          yang re-trigger full refetch setiap ada perubahan di 'users'
 * Setelah: data di-share via singleton cache, onValue hanya schedule throttled
 *          refetch (min 30 detik antar refetch), tidak akan double-fetch
 */

import { useState, useEffect, useMemo } from 'react';
import { useToast } from '@/components/ui/use-toast';
import {
  getStaff,
  invalidateStaffCache,
  subscribeStaffCache,
  type CachedStaffMember,
} from '@/services/globalStaffCache';

// Re-export tipe untuk kompatibilitas mundur
export type AuthorizedStaffMember = CachedStaffMember;

export const useAuthorizedStaff = () => {
  const [staffList, setStaffList] = useState<AuthorizedStaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    // Load dari cache / fetch
    setLoading(true);
    getStaff()
      .then((staff) => {
        setStaffList(staff);
        setLoading(false);
      })
      .catch((error) => {
        console.error('[useAuthorizedStaff] Error fetching staff data:', error);
        toast({
          title: 'Gagal memuat daftar staf',
          description: 'Terjadi kesalahan saat mengambil daftar staf yang diizinkan.',
          variant: 'destructive',
        });
        setLoading(false);
      });

    // Subscribe ke update cache dari komponen lain / refetch
    const unsub = subscribeStaffCache((staff) => {
      setStaffList(staff);
    });
    return unsub;
  }, [toast]);

  const authorizedEmails = useMemo(() => {
    return new Set(
      staffList.map((staff) => (staff.email || '').toLowerCase()).filter(Boolean)
    );
  }, [staffList]);

  const refetchAuthorizedStaff = () => {
    invalidateStaffCache();
    setLoading(true);
    return getStaff()
      .then((staff) => {
        setStaffList(staff);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  return {
    authorizedStaffList: staffList,
    staffList,
    authorizedEmails,
    loadingAuthorizedStaff: loading,
    loading,
    refetchAuthorizedStaff,
  };
};
