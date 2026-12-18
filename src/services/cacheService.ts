/**
 * Cache Service untuk mengurangi Firebase Realtime Database bandwidth
 * Menyimpan data di memory dengan TTL (Time To Live)
 */

interface CacheItem<T> {
  data: T;
  timestamp: number;
}

class CacheService {
  private cache = new Map<string, CacheItem<any>>();
  private readonly DEFAULT_TTL = 5 * 60 * 1000; // 5 menit default

  /**
   * Ambil data dari cache
   * @param key Cache key
   * @param ttl Custom TTL dalam milliseconds (opsional)
   * @returns Data jika masih valid, null jika expired/tidak ada
   */
  get<T>(key: string, ttl?: number): T | null {
    const item = this.cache.get(key);
    if (!item) return null;

    const maxAge = ttl ?? this.DEFAULT_TTL;
    const age = Date.now() - item.timestamp;

    if (age > maxAge) {
      // Cache expired, hapus
      this.cache.delete(key);
      return null;
    }

    console.log(`[CacheService] Cache HIT: ${key} (age: ${Math.round(age / 1000)}s)`);
    return item.data as T;
  }

  /**
   * Simpan data ke cache
   * @param key Cache key
   * @param data Data yang akan disimpan
   */
  set<T>(key: string, data: T): void {
    this.cache.set(key, {
      data,
      timestamp: Date.now()
    });
    console.log(`[CacheService] Cache SET: ${key}`);
  }

  /**
   * Hapus cache
   * @param key Cache key (opsional). Jika tidak ada, hapus semua cache
   */
  clear(key?: string): void {
    if (key) {
      this.cache.delete(key);
      console.log(`[CacheService] Cache CLEARED: ${key}`);
    } else {
      this.cache.clear();
      console.log(`[CacheService] All cache CLEARED`);
    }
  }

  /**
   * Cek apakah cache tersedia dan masih valid
   * @param key Cache key
   * @param ttl Custom TTL dalam milliseconds (opsional)
   */
  has(key: string, ttl?: number): boolean {
    return this.get(key, ttl) !== null;
  }

  /**
   * Ambil atau fetch data (jika cache tidak ada)
   * @param key Cache key
   * @param fetcher Function untuk fetch data jika cache tidak ada
   * @param ttl Custom TTL dalam milliseconds (opsional)
   */
  async getOrFetch<T>(
    key: string,
    fetcher: () => Promise<T>,
    ttl?: number
  ): Promise<T> {
    // Cek cache dulu
    const cached = this.get<T>(key, ttl);
    if (cached !== null) {
      return cached;
    }

    // Fetch data baru
    console.log(`[CacheService] Cache MISS: ${key} - Fetching...`);
    const data = await fetcher();
    this.set(key, data);
    return data;
  }

  /**
   * Dapatkan statistik cache
   */
  getStats() {
    return {
      size: this.cache.size,
      keys: Array.from(this.cache.keys()),
      totalMemory: JSON.stringify(Array.from(this.cache.entries())).length
    };
  }
}

// Export singleton instance
export const cacheService = new CacheService();

// Export class jika ingin membuat instance baru
export default CacheService;
