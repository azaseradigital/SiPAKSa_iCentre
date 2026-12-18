/**
 * Hook optimasi untuk membaca dokumen D1 (app_documents) lewat rtdbShim.
 * Nama, argumen, tipe, dan bentuk data yang dikembalikan 100% sama dengan versi
 * Firebase RTDB sebelumnya — hanya sumber datanya yang berpindah.
 *
 * Pemetaan path: segmen pertama = koleksi, sisanya = id dokumen
 * (mis. 'settings/holidayCountdown' -> app_documents('settings','holidayCountdown')).
 */

import { useEffect, useState, useCallback, useRef } from 'react';
import {
  ref,
  get,
  onValue,
  query,
  orderByChild,
  equalTo as equalToOp,
  startAt as startAtOp,
  endAt as endAtOp,
  limitToFirst as limitToFirstOp,
  limitToLast as limitToLastOp,
  type DRef,
  type DSnapshot,
} from '@/services/d1/rtdbShim';
import { cacheService } from '@/services/cacheService';

/** Tipe pengganti `DatabaseReference` / `Query` firebase/database (kontrak lama). */
export type DatabaseReference = DRef;
export type Query = DRef;
export type { DSnapshot };

/**
 * Hook untuk fetch data satu kali (tidak real-time)
 * Lebih efisien daripada onValue untuk data yang tidak sering berubah
 * 
 * @example
 * const { data, loading, error, refetch } = useFirebaseGet('students');
 */
export function useFirebaseGet<T>(
  path: string,
  options: {
    cache?: boolean;
    cacheTTL?: number;
    autoFetch?: boolean;
  } = {}
) {
  const { cache = true, cacheTTL = 5 * 60 * 1000, autoFetch = true } = options;

  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(autoFetch);
  const [error, setError] = useState<Error | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      // Check cache jika enabled
      if (cache) {
        const cached = cacheService.get<T>(path, cacheTTL);
        if (cached) {
          setData(cached);
          setLoading(false);
          return cached;
        }
      }

      // Fetch dari D1 (app_documents lewat rtdbShim)
      const snapshot = await get(ref(path));
      const result = snapshot.exists() ? snapshot.val() as T : null;

      // Save to cache
      if (cache && result) {
        cacheService.set(path, result);
      }

      setData(result);
      return result;

    } catch (err) {
      const error = err as Error;
      setError(error);
      console.error(`[useFirebaseGet] Error fetching ${path}:`, error);
      return null;
    } finally {
      setLoading(false);
    }
  }, [path, cache, cacheTTL]);

  useEffect(() => {
    if (autoFetch) {
      fetchData();
    }
  }, [fetchData, autoFetch]);

  const refetch = useCallback(() => {
    // Clear cache sebelum refetch
    if (cache) {
      cacheService.clear(path);
    }
    return fetchData();
  }, [fetchData, cache, path]);

  return { data, loading, error, refetch };
}

/**
 * Hook untuk real-time listener dengan throttling
 * Mengurangi update frequency untuk menghemat bandwidth
 * 
 * @example
 * const { data, loading } = useFirebaseRealtime('live_attendance', {
 *   throttleMs: 2000 // Update max setiap 2 detik
 * });
 */
export function useFirebaseRealtime<T>(
  path: string,
  options: {
    throttleMs?: number;
    enabled?: boolean;
  } = {}
) {
  const { throttleMs = 1000, enabled = true } = options;

  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const lastUpdateRef = useRef<number>(0);
  const pendingDataRef = useRef<T | null>(null);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }

    const dbRef = ref(path);

    const handleValue = (snapshot: DSnapshot) => {
      const newData = snapshot.exists() ? snapshot.val() as T : null;
      const now = Date.now();

      // Throttling logic
      if (now - lastUpdateRef.current < throttleMs) {
        // Update pending, akan diproses nanti
        pendingDataRef.current = newData;
        return;
      }

      // Update immediately
      lastUpdateRef.current = now;
      setData(newData);
      setLoading(false);
    };

    const unsubscribe = onValue(dbRef, handleValue);

    // Setup interval untuk process pending updates
    const intervalId = setInterval(() => {
      if (pendingDataRef.current !== null) {
        setData(pendingDataRef.current);
        pendingDataRef.current = null;
        lastUpdateRef.current = Date.now();
      }
    }, throttleMs);

    return () => {
      unsubscribe();
      clearInterval(intervalId);
    };
  }, [path, throttleMs, enabled]);

  return { data, loading };
}

/**
 * Hook untuk query dengan filter
 * Lebih efisien karena filtering di server-side
 * 
 * @example
 * const { data, loading } = useFirebaseQuery('students', {
 *   orderBy: 'kelas',
 *   equalTo: '7A'
 * });
 */
export function useFirebaseQuery<T>(
  path: string,
  options: {
    orderBy: string;
    equalTo?: string | number | boolean;
    startAt?: string | number;
    endAt?: string | number;
    limitToFirst?: number;
    limitToLast?: number;
    cache?: boolean;
    cacheTTL?: number;
  }
) {
  const { cache = true, cacheTTL = 5 * 60 * 1000, ...queryOptions } = options;

  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  // Generate cache key dari options
  const cacheKey = `query_${path}_${JSON.stringify(queryOptions)}`;

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError(null);

      try {
        // Check cache
        if (cache) {
          const cached = cacheService.get<T[]>(cacheKey, cacheTTL);
          if (cached) {
            setData(cached);
            setLoading(false);
            return;
          }
        }

        // Build query
        const { orderBy: field, equalTo, startAt, endAt, limitToFirst, limitToLast } = queryOptions;

        let q: DRef = query(ref(path), orderByChild(field));

        if (equalTo !== undefined) {
          q = query(q, equalToOp(equalTo));
        }
        if (startAt !== undefined) {
          q = query(q, startAtOp(startAt));
        }
        if (endAt !== undefined) {
          q = query(q, endAtOp(endAt));
        }
        if (limitToFirst !== undefined) {
          q = query(q, limitToFirstOp(limitToFirst));
        }
        if (limitToLast !== undefined) {
          q = query(q, limitToLastOp(limitToLast));
        }

        // Fetch
        const snapshot = await get(q);
        
        if (!snapshot.exists()) {
          setData([]);
          setLoading(false);
          return;
        }

        // Convert to array
        const items: T[] = [];
        snapshot.forEach(child => {
          items.push({
            id: child.key,
            ...child.val()
          } as T);
        });

        // Cache result
        if (cache) {
          cacheService.set(cacheKey, items);
        }

        setData(items);

      } catch (err) {
        const error = err as Error;
        setError(error);
        console.error('[useFirebaseQuery] Error:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [path, cacheKey, cache, cacheTTL, JSON.stringify(queryOptions)]);

  const refetch = useCallback(() => {
    cacheService.clear(cacheKey);
    // Trigger re-render akan fetch ulang karena dependency array
  }, [cacheKey]);

  return { data, loading, error, refetch };
}

/**
 * Hook untuk lazy loading dengan intersection observer
 * Data hanya di-fetch ketika component visible
 * 
 * @example
 * const { data, loading, ref } = useFirebaseLazy('students');
 * return <div ref={ref}>{data ? renderData() : <Skeleton />}</div>
 */
export function useFirebaseLazy<T>(path: string, options = {}) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [shouldFetch, setShouldFetch] = useState(false);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const elementRef = useRef<HTMLDivElement | null>(null);

  const { data: fetchedData, loading: fetchLoading } = useFirebaseGet<T>(path, {
    ...options,
    autoFetch: shouldFetch
  });

  useEffect(() => {
    if (fetchedData) {
      setData(fetchedData);
    }
  }, [fetchedData]);

  useEffect(() => {
    setLoading(fetchLoading);
  }, [fetchLoading]);

  useEffect(() => {
    // Setup intersection observer
    observerRef.current = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry.isIntersecting && !shouldFetch) {
          setShouldFetch(true);
        }
      },
      { threshold: 0.1 }
    );

    const currentElement = elementRef.current;
    if (currentElement) {
      observerRef.current.observe(currentElement);
    }

    return () => {
      if (observerRef.current && currentElement) {
        observerRef.current.unobserve(currentElement);
      }
    };
  }, [shouldFetch]);

  return { data, loading, ref: elementRef };
}
