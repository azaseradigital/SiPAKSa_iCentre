/**
 * Pagination Helper untuk dokumen D1 (app_documents)
 * Mengurangi bandwidth dengan load data secara bertahap.
 *
 * Bentuk panggilannya sengaja mengikuti pola query RTDB lama lewat rtdbShim:
 * segmen pertama path = koleksi, sisanya = id dokumen.
 */

import {
  ref,
  query,
  orderByChild,
  limitToFirst,
  startAt,
  endAt,
  get,
  type DRef,
} from '@/services/d1/rtdbShim';

export interface PaginationResult<T> {
  data: T[];
  lastKey: string | null;
  hasMore: boolean;
  total?: number;
}

export interface PaginationOptions {
  limit?: number;
  startAtValue?: string | number | null;
  endAtValue?: string | number | null;
  orderBy?: string;
}

/**
 * Fetch data dengan pagination dari Firebase Realtime Database
 * 
 * @param path Path ke node Firebase (e.g., 'students', 'sesi_ujian')
 * @param options Opsi pagination
 * @returns Data yang sudah dipaginasi dengan metadata
 * 
 * @example
 * // Load halaman pertama
 * const page1 = await fetchPaginatedData('students', {
 *   orderBy: 'nama',
 *   limit: 50
 * });
 * 
 * // Load halaman berikutnya
 * const page2 = await fetchPaginatedData('students', {
 *   orderBy: 'nama',
 *   limit: 50,
 *   startAtValue: page1.lastKey
 * });
 */
export async function fetchPaginatedData<T>(
  path: string,
  options: PaginationOptions = {}
): Promise<PaginationResult<T>> {
  const {
    limit = 50,
    startAtValue = null,
    endAtValue = null,
    orderBy = 'nama'
  } = options;

  try {
    // Build query
    let q: DRef = query(
      ref(path),
      orderByChild(orderBy),
      limitToFirst(limit + 1) // +1 untuk cek apakah ada data berikutnya
    );

    // Add range filters
    if (startAtValue !== null) {
      q = query(q, startAt(startAtValue));
    }
    if (endAtValue !== null) {
      q = query(q, endAt(endAtValue));
    }

    // Fetch data
    const snapshot = await get(q);

    if (!snapshot.exists()) {
      return {
        data: [],
        lastKey: null,
        hasMore: false,
        total: 0
      };
    }

    // Convert to array
    const items: T[] = [];
    snapshot.forEach((child) => {
      items.push({
        id: child.key,
        ...child.val()
      } as T);
    });

    // Check jika ada data berikutnya
    const hasMore = items.length > limit;
    
    // Remove extra item yang digunakan untuk cek hasMore
    if (hasMore) {
      items.pop();
    }

    // Get last key untuk pagination berikutnya
    const lastKey = items.length > 0 ? (items[items.length - 1] as any)[orderBy] : null;

    return {
      data: items,
      lastKey,
      hasMore,
      total: items.length
    };

  } catch (error) {
    console.error('[PaginationHelper] Error fetching paginated data:', error);
    throw error;
  }
}

/**
 * Fetch data dengan filter dan pagination
 * 
 * @example
 * const activeStudents = await fetchFilteredData('students', {
 *   filterBy: 'status',
 *   filterValue: 'Aktif',
 *   limit: 50
 * });
 */
export async function fetchFilteredData<T>(
  path: string,
  options: PaginationOptions & {
    filterBy?: string;
    filterValue?: string | number | boolean;
  }
): Promise<PaginationResult<T>> {
  const { filterBy, filterValue, ...paginationOptions } = options;

  if (!filterBy || filterValue === undefined) {
    return fetchPaginatedData<T>(path, paginationOptions);
  }

  return fetchPaginatedData<T>(path, {
    ...paginationOptions,
    orderBy: filterBy,
    startAtValue: filterValue as string | number,
    endAtValue: filterValue as string | number
  });
}

/**
 * Custom hook untuk pagination dengan React
 * 
 * @example
 * const { data, loadMore, hasMore, loading } = usePagination('students', {
 *   orderBy: 'nama',
 *   limit: 50
 * });
 */
export function usePaginationState<T>(initialData: T[] = []) {
  const [data, setData] = React.useState<T[]>(initialData);
  const [lastKey, setLastKey] = React.useState<string | null>(null);
  const [hasMore, setHasMore] = React.useState(true);
  const [loading, setLoading] = React.useState(false);

  const loadMore = async (
    path: string,
    options: PaginationOptions = {}
  ) => {
    if (loading || !hasMore) return;

    setLoading(true);
    try {
      const result = await fetchPaginatedData<T>(path, {
        ...options,
        startAtValue: lastKey
      });

      setData(prev => [...prev, ...result.data]);
      setLastKey(result.lastKey);
      setHasMore(result.hasMore);
    } catch (error) {
      console.error('[usePaginationState] Error:', error);
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setData([]);
    setLastKey(null);
    setHasMore(true);
    setLoading(false);
  };

  return {
    data,
    lastKey,
    hasMore,
    loading,
    loadMore,
    reset
  };
}

// Add React import for the hook
import React from 'react';
