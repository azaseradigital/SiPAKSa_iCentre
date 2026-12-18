// Master data admin (homepage_slides, monitoring_categories, admin_piket_areas,
// admin_kajian, admin_channels, settings/global, jadwal/*, roster/*) sudah pindah
// dari Realtime Database ke dokumen D1 (tabel app_documents via /api/docs).
import { ref, get, set, push, update, remove, onValue, query, orderByChild } from '@/services/d1/rtdbShim';
import { getAuth } from 'firebase/auth';
import { invalidateMenuPermissionsCache } from '@/hooks/useMenuPermissions';
import { getStaff } from '@/services/globalStaffCache';
import { cacheService } from '@/services/cacheService';
import { violationTypesApi, dormitoriesApi } from '@/services/sipaksaApi';
import { getStudents } from '@/services/globalStudentCache';

// ── Menu Permissions: punya tabel + rute khusus di D1 (`menu_permissions`) ───
// Tidak boleh masuk app_documents, jadi memakai /api/menu-permissions langsung.
const MENU_PERMS_BASE_URL = (import.meta.env.VITE_SIPAKSA_API_URL as string)
  || 'https://sipaksa.azaseradigital.workers.dev';

interface MenuPermissionRow {
  id: string;
  route: string;
  label: string;
  group_label: string;
  allowed_roles: string[];
  exclude_institutions: string[];
  is_active: boolean;
  updated_by: string | null;
  updated_at: string;
}

async function menuPermCall<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  const user = getAuth().currentUser;
  const token = await user?.getIdToken().catch(() => null);
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${MENU_PERMS_BASE_URL}${path}`, { ...init, headers });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.ok === false) {
    throw new Error((json && json.error) || `HTTP ${res.status} pada ${path}`);
  }
  return json.data as T;
}

// Types
export interface AsramaData {
  id: string;
  code: string;
  name: string;
  musyrif: string;
  capacity: number;
  currentOccupancy: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserData {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'petugas' | 'musyrif' | 'viewer' | 'kepala_sekolah' | 'guru' | 'guru_tahfidz' | 'kesiswaan';
  roles?: string[];
  permissions: string[];
  asramaAccess: string[];
  isActive: boolean;
  lastLogin?: string;
  createdAt?: string;
  updatedAt?: string;
  position?: string;
  positions?: string[];
}

export interface SlideData {
  id: string;
  image: string;
  title: string;
  desc: string;
  isActive: boolean;
  order: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CategoryData {
  id: string;
  name: string;
  description: string;
  icon: string;
  indicators: string[];
  isActive: boolean;
  order: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface MenuPermission {
  menuId: string;
  menuName: string;
  roles: string[];
  description: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface KajianData {
  id: string;
  title: string;
  ustadz: string;
  date?: string;
  day: string;
  time: string;
  location: string;
  desc: string;
  isActive: boolean;
  type: 'rutin' | 'tematik';
  updatedAt?: string;
}

export interface ChannelDakwah {
  id: string;
  name: string;
  platform: string;
  url: string;
  icon: string;
  isActive: boolean;
  updatedAt?: string;
}

// Admin Data Service Class
// Nama-nama di bawah ini adalah nama koleksi dokumen D1 (app_documents.collection),
// bukan lagi node Realtime Database.
export class AdminDataService {
  private static readonly SLIDES_PATH = 'homepage_slides';
  static readonly PIKET_AREAS_PATH = 'admin_piket_areas';
  static readonly CATEGORIES_PATH = 'monitoring_categories';
  static readonly PERMISSIONS_PATH = 'menu_permissions';
  static readonly ROSTER_PATH = 'roster';
  private static readonly KAJIAN_PATH = 'admin_kajian';
  private static readonly CHANNELS_PATH = 'admin_channels';

  // ── Asrama Operations — Cloudflare D1 `dormitories` ───────────────────────
  // D1 tidak punya listener realtime, jadi daftar asrama di-cache di modul ini
  // dan tiap subscriber diberi ulang data setelah mutasi.
  private static asramaSubscribers = new Set<(data: AsramaData[]) => void>();
  private static asramaCache: AsramaData[] | null = null;
  private static asramaInflight: Promise<AsramaData[]> | null = null;

  private static async loadAsrama(force = false): Promise<AsramaData[]> {
    if (this.asramaCache && !force) return this.asramaCache;
    if (this.asramaInflight && !force) return this.asramaInflight;

    const promise = dormitoriesApi.list({ includeInactive: true })
      .then((list) => {
        this.asramaCache = list.map(a => ({
          id: a.id,
          code: a.code || '',
          name: a.name,
          musyrif: a.musyrif || '',
          capacity: Number(a.capacity || 0),
          currentOccupancy: Number(a.currentOccupancy || 0),
          isActive: a.isActive !== false,
          createdAt: a.createdAt || undefined,
          updatedAt: a.updatedAt || undefined,
        }));
        this.asramaInflight = null;
        this.asramaSubscribers.forEach(fn => fn(this.asramaCache as AsramaData[]));
        return this.asramaCache;
      })
      .catch((err) => {
        this.asramaInflight = null;
        console.error('[adminDataService] Gagal memuat data asrama dari D1:', err);
        return this.asramaCache || [];
      });

    this.asramaInflight = promise;
    return promise;
  }

  static async createAsrama(asramaData: Omit<AsramaData, 'id' | 'createdAt' | 'updatedAt'>) {
    const { id } = await dormitoriesApi.upsert({ ...asramaData });
    await this.loadAsrama(true);
    return id;
  }

  static async updateAsrama(id: string, asramaData: Partial<AsramaData>) {
    await dormitoriesApi.update(id, asramaData);
    await this.loadAsrama(true);
  }

  static async deleteAsrama(id: string) {
    await dormitoriesApi.remove(id);
    await this.loadAsrama(true);
  }

  static subscribeToAsrama(callback: (data: AsramaData[]) => void) {
    this.asramaSubscribers.add(callback);
    this.loadAsrama().then((list) => callback(list));
    return () => { this.asramaSubscribers.delete(callback); };
  }

  static async getAsrama(): Promise<AsramaData[]> {
    return this.loadAsrama();
  }

  // Slide Operations — koleksi D1 `homepage_slides`
  static async createSlide(slideData: Omit<SlideData, 'id' | 'createdAt' | 'updatedAt'>) {
    const newRef = push(ref(null, this.SLIDES_PATH));
    const data = {
      ...slideData,
      id: newRef.key,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    await set(newRef, data);
    return newRef.key;
  }

  static async updateSlide(id: string, slideData: Partial<SlideData>) {
    await update(ref(null, `${this.SLIDES_PATH}/${id}`), {
      ...slideData,
      updatedAt: new Date().toISOString()
    });
  }

  static async deleteSlide(id: string) {
    await remove(ref(null, `${this.SLIDES_PATH}/${id}`));
  }

  static subscribeToSlides(callback: (data: SlideData[]) => void) {
    const slidesRef = ref(null, this.SLIDES_PATH);
    const slidesQuery = query(slidesRef, orderByChild('order'));
    
    return onValue(slidesQuery, (snapshot) => {
      if (!snapshot.exists()) {
        try { localStorage.removeItem('slide_config'); } catch (_) {}
        callback([]);
        return;
      }
      const data = snapshot.val();
      const list = Object.keys(data)
        .map(key => {
          const item = { ...data[key], id: key } as SlideData;
          // Purge legacy dummy unsplash slides from Firebase
          if (item.image && (item.image.includes('unsplash.com') || item.image.includes('placeholder'))) {
            try {
              remove(ref(null, `${this.SLIDES_PATH}/${key}`));
            } catch (_) {}
            return null;
          }
          return item;
        })
        .filter((item): item is SlideData => item !== null)
        .sort((a, b) => (a.order || 0) - (b.order || 0));
      
      callback(list);
      
      // Update localStorage for homepage (legacy fallback)
      try {
        const activeSlides = list.filter(slide => slide.isActive);
        if (activeSlides.length > 0) {
          localStorage.setItem('slide_config', JSON.stringify(activeSlides));
        } else {
          localStorage.removeItem('slide_config');
        }
      } catch (e) {
        console.warn("Storage quota exceeded for slide_config, skipping cache.", e);
      }
    });
  }

  // Category Operations — dokumen D1 koleksi `monitoring_categories`
  static async createCategory(categoryData: Omit<CategoryData, 'id' | 'createdAt' | 'updatedAt'>) {
    const newRef = push(ref(null, this.CATEGORIES_PATH));
    const data = {
      ...categoryData,
      id: newRef.key,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    await set(newRef, data);
    cacheService.clear('monitoring_categories');
    return newRef.key;
  }

  static async updateCategory(id: string, categoryData: Partial<CategoryData>) {
    await update(ref(null, `${this.CATEGORIES_PATH}/${id}`), {
      ...categoryData,
      updatedAt: new Date().toISOString()
    });
    cacheService.clear('monitoring_categories');
  }

  static async deleteCategory(id: string) {
    await remove(ref(null, `${this.CATEGORIES_PATH}/${id}`));
    cacheService.clear('monitoring_categories');
  }

  static subscribeToCategories(callback: (data: CategoryData[]) => void) {
    const categoriesRef = ref(null, this.CATEGORIES_PATH);
    const categoriesQuery = query(categoriesRef, orderByChild('order'));
    
    return onValue(categoriesQuery, (snapshot) => {
      if (!snapshot.exists()) {
        callback([]);
        return;
      }
      const data = snapshot.val();
      const list = Object.keys(data)
        .map(key => ({ ...data[key], id: key }))
        .sort((a, b) => (a.order || 0) - (b.order || 0)) as CategoryData[];
      callback(list);
    });
  }

  static async getMonitoringCategories(): Promise<CategoryData[]> {
    return cacheService.getOrFetch('monitoring_categories', async () => {
      const categoriesRef = ref(null, this.CATEGORIES_PATH);
      const snapshot = await get(categoriesRef);
      if (!snapshot.exists()) return [];
      const data = snapshot.val();
      return Object.keys(data)
        .map(key => ({ ...data[key], id: key }))
        .sort((a, b) => (a.order || 0) - (b.order || 0)) as CategoryData[];
    }, 10 * 60 * 1000);
  }

  // Piket Area Operations
  static async createPiketArea(areaData: any) {
    const newRef = push(ref(null, this.PIKET_AREAS_PATH));
    const data = {
      ...areaData,
      id: newRef.key,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    await set(newRef, data);
    cacheService.clear('admin_piket_areas');
    return newRef.key;
  }

  static async updatePiketArea(id: string, areaData: Partial<any>) {
    await update(ref(null, `${this.PIKET_AREAS_PATH}/${id}`), {
      ...areaData,
      updatedAt: new Date().toISOString()
    });
    cacheService.clear('admin_piket_areas');
  }

  static async deletePiketArea(id: string) {
    await remove(ref(null, `${this.PIKET_AREAS_PATH}/${id}`));
    cacheService.clear('admin_piket_areas');
  }

  static subscribeToPiketAreas(callback: (data: any[]) => void) {
    const areasRef = ref(null, this.PIKET_AREAS_PATH);
    return onValue(areasRef, (snapshot) => {
      if (!snapshot.exists()) {
        callback([]);
        return;
      }
      const data = snapshot.val();
      const list = Object.keys(data)
        .map(key => ({ ...data[key], id: key }))
        .sort((a, b) => (a.order || 0) - (b.order || 0));
      callback(list);
    });
  }

  static async getPiketAreas(): Promise<any[]> {
    return cacheService.getOrFetch('admin_piket_areas', async () => {
      const snapshot = await get(ref(null, this.PIKET_AREAS_PATH));
      if (!snapshot.exists()) return [];
      const data = snapshot.val();
      return Object.keys(data)
        .map(key => ({ ...data[key], id: key }))
        .sort((a, b) => (a.order || 0) - (b.order || 0));
    }, 10 * 60 * 1000);
  }

  // Menu Permission Operations
  // Tujuan D1: tabel `menu_permissions` (rute /api/menu-permissions) — BUKAN app_documents.
  private static menuPermCache: MenuPermissionRow[] = [];

  static async updateMenuPermission(menuId: string, permissionData: Omit<MenuPermission, 'createdAt' | 'updatedAt'>) {
    const existing = this.menuPermCache.find(r => r.route === menuId);
    const row = await menuPermCall<MenuPermissionRow>(
      `/api/menu-permissions/${encodeURIComponent(menuId)}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          route: menuId,
          label: permissionData.menuName || menuId,
          // group_label & exclude_institutions dipertahankan agar tidak menimpa
          // pengelompokan sidebar yang sudah diatur di MenuAccessManager.
          group_label: existing?.group_label || permissionData.description || '',
          allowed_roles: permissionData.roles?.length ? permissionData.roles : ['all'],
          exclude_institutions: existing?.exclude_institutions || [],
          is_active: existing ? existing.is_active : true,
        }),
      }
    );
    this.menuPermCache = existing
      ? this.menuPermCache.map(r => (r.route === menuId ? row : r))
      : [...this.menuPermCache, row];
    invalidateMenuPermissionsCache();
  }

  static subscribeToMenuPermissions(callback: (data: MenuPermission[]) => void) {
    let berhenti = false;
    const tarik = async () => {
      try {
        const rows = await menuPermCall<MenuPermissionRow[]>('/api/menu-permissions');
        if (berhenti) return;
        this.menuPermCache = Array.isArray(rows) ? rows : [];
        callback(this.menuPermCache.map(r => ({
          menuId: r.route,
          menuName: r.label,
          roles: r.allowed_roles || [],
          // kolom `description` pada UI lama membawa label grup dari D1
          description: r.group_label || '',
          updatedAt: r.updated_at,
        })));
      } catch (error) {
        console.error('Error memuat izin menu dari D1:', error);
        if (!berhenti) callback([]);
      }
    };

    void tarik();
    // D1 tidak punya listener realtime — disamakan dengan polling shim (20 detik).
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void tarik();
    }, 20_000);

    return () => {
      berhenti = true;
      window.clearInterval(timer);
    };
  }

  // Jadwal & Roster Operations
  // Path 'jadwal/{...}' dan 'roster/{...}' ditulis sebagai dokumen D1 (app_documents).
  static async bulkUpdate(updates: Record<string, any>) {
    await update(ref(null), updates);
  }

  static async bulkUpdateJadwal(updates: Record<string, any>) {
    await update(ref(null), updates);
  }

  // Roster (Guru) Operations
  // Daftar staf baca dari D1 `authorized_staff` lewat /api/staff (globalStaffCache).
  static subscribeToRoster(callback: (data: any[]) => void) {
    const rosterRef = ref(null, this.ROSTER_PATH);
    
    let rosterData: any[] = [];
    let authStaffData: any[] = [];

    const handleUpdate = () => {
      // Filter out invalid roster entries first
      const validRoster = rosterData.filter(g => (g.nama || g.name || "").trim().length > 0);
      
      // Merge unique by name and ID
      const combined = [...validRoster];
      const seenNames = new Set(validRoster.map(g => (String(g.nama || g.name || "").toLowerCase().trim())));
      const seenIds = new Set(validRoster.map(g => String(g.id)));

      authStaffData.forEach(s => {
        const name = String(s.name || s.nama || "").trim();
        const sid = String(s.id);
        
        if (name && !seenNames.has(name.toLowerCase()) && !seenIds.has(sid)) {
          combined.push({
            id: sid,
            nama: name,
            jabatan: s.position || s.jabatan || "Staf",
            jenisKelamin: s.gender || s.jenisKelamin || "",
            source: 'auth'
          });
          seenNames.add(name.toLowerCase());
          seenIds.add(sid);
        }
      });

      callback(combined);
    };

    const unsubRoster = onValue(rosterRef, (snap) => {
      const data = snap.val();
      rosterData = data ? Object.keys(data).map(key => ({ ...data[key], id: key })) : [];
      handleUpdate();
    });

    let berhentiStaff = false;
    getStaff()
      .then((staff) => {
        if (berhentiStaff) return;
        authStaffData = staff.map(s => ({ ...s }));
        handleUpdate();
      })
      .catch((err) => console.error('[adminDataService] Gagal memuat staf dari D1:', err));

    return () => {
      berhentiStaff = true;
      unsubRoster();
    };
  }

  static async getRoster(): Promise<any[]> {
    return cacheService.getOrFetch('roster_combined', async () => {
      const [rosterSnap, staffList] = await Promise.all([
        get(ref(null, this.ROSTER_PATH)),
        getStaff().catch(() => [] as any[]),
      ]);

      const rosterData = rosterSnap.exists()
        ? Object.keys(rosterSnap.val()).map(key => ({ ...rosterSnap.val()[key], id: key }))
        : [];
      const authStaffData = staffList.map(s => ({ ...s }));

      const validRoster = rosterData.filter(g => (g.nama || g.name || "").trim().length > 0);
      const combined = [...validRoster];
      const seenNames = new Set(validRoster.map(g => String(g.nama || g.name || "").toLowerCase().trim()));
      const seenIds = new Set(validRoster.map(g => String(g.id)));

      authStaffData.forEach(s => {
        const name = String(s.name || s.nama || "").trim();
        const sid = String(s.id);
        if (name && !seenNames.has(name.toLowerCase()) && !seenIds.has(sid)) {
          combined.push({
            id: sid,
            nama: name,
            jabatan: s.position || s.jabatan || "Staf",
            jenisKelamin: s.gender || s.jenisKelamin || "",
            source: 'auth'
          });
          seenNames.add(name.toLowerCase());
          seenIds.add(sid);
        }
      });
      return combined;
    }, 10 * 60 * 1000);
  }

  // Students (Santri) — Cloudflare Worker (D1) lewat cache global
  static subscribeToStudents(callback: (data: any[]) => void) {
    let cancelled = false;
    getStudents({ includeInactive: true })
      .then(list => { if (!cancelled) callback(list as any[]); })
      .catch(err => {
        console.error('[adminDataService] Gagal memuat santri dari D1:', err);
        if (!cancelled) callback([]);
      });
    return () => { cancelled = true; };
  }

  // Violation Types Operations (D1 lewat Cloudflare Worker)
  static subscribeToViolationTypes(callback: (data: any[]) => void) {
    let cancelled = false;
    AdminDataService.getViolationTypes()
      .then(list => { if (!cancelled) callback(list); })
      .catch(() => { if (!cancelled) callback([]); });
    return () => { cancelled = true; };
  }

  static async getViolationTypes(): Promise<any[]> {
    return cacheService.getOrFetch('violation_types', async () => {
      const rows = await violationTypesApi.list();
      return rows.map(r => ({
        id: r.id,
        name: r.name,
        points: r.points,
        icon: r.icon ?? null,
        isPredefined: r.isPredefined ?? false,
      }));
    }, 10 * 60 * 1000);
  }

  /** Panggil setelah master jenis pelanggaran diubah agar pembaca lain tidak memakai cache lama. */
  static clearViolationTypesCache() {
    cacheService.clear('violation_types');
  }

  // Global Settings (Rotation Cursor, Locked Months, etc.)
  static async getGlobalSettings() {
    const snapshot = await get(ref(null, 'settings/global'));
    return snapshot.exists() ? snapshot.val() : {};
  }

  static async updateGlobalSettings(data: any) {
    await update(ref(null, 'settings/global'), data);
  }

  // Initialize default data if nodes are empty
  static async initializeDefaultData() {
    try {
      // Initialize Asrama — cek master data di Cloudflare D1
      const existingAsrama = await dormitoriesApi.list({ includeInactive: true }).catch(() => [] as any[]);
      if (existingAsrama.length === 0) {
        const defaultAsrama = [
          { code: 'UTSMAN', name: 'Asrama Utsman', musyrif: 'Akmal Falah', capacity: 30, currentOccupancy: 25, isActive: true },
          { code: 'UMAR', name: 'Asrama Umar', musyrif: 'Zidan', capacity: 30, currentOccupancy: 28, isActive: true },
          { code: 'ABU_BAKAR', name: 'Asrama Abu Bakar', musyrif: 'Septian', capacity: 30, currentOccupancy: 22, isActive: true },
          { code: 'SAID', name: 'Asrama Said', musyrif: 'Arif', capacity: 30, currentOccupancy: 27, isActive: true },
          { code: 'ZAID', name: 'Asrama Zaid', musyrif: 'Wahyudi', capacity: 30, currentOccupancy: 24, isActive: true },
          { code: 'SAAD', name: 'Asrama Sa\'ad', musyrif: 'Akmal Falah', capacity: 30, currentOccupancy: 26, isActive: true },
          { code: 'ALI', name: 'Asrama Ali', musyrif: 'Abdullah', capacity: 30, currentOccupancy: 23, isActive: true }
        ];

        for (const asrama of defaultAsrama) {
          await this.createAsrama(asrama);
        }
        console.log('Default asrama initialized successfully');
      }

      // Initialize Monitoring Categories
      const categoriesSnapshot = await get(ref(null, this.CATEGORIES_PATH));
      if (!categoriesSnapshot.exists()) {
        const defaultCategories = [
          {
            name: 'Kedisiplinan Tidur & Bangun',
            description: 'Monitoring waktu tidur dan bangun santri',
            icon: '😴',
            indicators: [
              'Santri tidur sesuai jadwal malam pondok',
              'Bangun tidur tepat waktu (sebelum subuh)',
              'Tidak bergadang atau berbicara keras di waktu malam',
              'Langsung bersiap untuk sholat malam setelah bangun'
            ],
            isActive: true,
            order: 1
          },
          {
            name: 'Sholat Tahajud / Qiyamullail',
            description: 'Monitoring pelaksanaan sholat malam',
            icon: '🤲',
            indicators: [
              'Santri bangun untuk tahajud sesuai jadwal',
              'Pelaksanaan qiyamullail dilakukan dengan tertib',
              'Tidak ada santri yang tertinggal sholat malam'
            ],
            isActive: true,
            order: 2
          },
          {
            name: 'Kedisiplinan Makan',
            description: 'Monitoring adab dan jadwal makan',
            icon: '🍽️',
            indicators: [
              'Santri makan di tempat sesuai nama asrama',
              'Petugas penyaji bergilir sesuai jadwal kamar',
              'Papan adab makan terpasang dan dibaca santri'
            ],
            isActive: true,
            order: 3
          },
          {
            name: 'Kebersihan Asrama',
            description: 'Monitoring kebersihan kamar dan lingkungan',
            icon: '🧹',
            indicators: [
              'Kamar santri bersih dan rapi setiap pagi',
              'Tempat sampah tersedia dan digunakan dengan benar',
              'Santri ikut menjaga kebersihan lingkungan pondok'
            ],
            isActive: true,
            order: 4
          },
          {
            name: 'Bahasa Arab',
            description: 'Monitoring penggunaan bahasa resmi ma\'had',
            icon: '🗣️',
            indicators: [
              'Musyrif dan santri berbahasa Arab sesuai aturan',
              'Program lughah berjalan setiap hari',
              'Pengawas aktif menegur pelanggaran bahasa'
            ],
            isActive: true,
            order: 5
          }
        ];

        for (const cat of defaultCategories) {
          await this.createCategory(cat);
        }
        console.log('Default monitoring categories initialized');
      }

      // Initialize Piket Areas
      const piketSnapshot = await get(ref(null, this.PIKET_AREAS_PATH));
      if (!piketSnapshot.exists()) {
        const defaultPiketAreas = [
          {
            id: 1,
            name: "Asrama",
            icon: "🏠",
            items: ['Kebersihan kamar mandi', 'Kebersihan lantai asrama', 'Tempat sampah dikosongkan', 'Sepatu tersusun rapi', 'Tidak ada barang berserakan'],
            order: 1,
            isActive: true
          },
          {
            id: 2,
            name: "Halaman Depan",
            icon: "🌿",
            items: ["Bebas Sampah", "Sudah Disapu", "Tanaman Rapi"],
            order: 2,
            isActive: true
          },
          {
            id: 3,
            name: "Halaman Belakang",
            icon: "🌳",
            items: ["Bebas Sampah", "Sudah Disapu", "Drainase Lancar"],
            order: 3,
            isActive: true
          },
          {
            id: 4,
            name: "WC Kelas",
            icon: "🚿",
            items: ["Lantai Kering", "Air Lancar", "Tidak Bau", "Sabun Ada"],
            order: 4,
            isActive: true
          }
        ];

        for (const area of defaultPiketAreas) {
          const { id, ...rest } = area;
          await this.createPiketArea({ ...rest, pId: id }); // Using pId for legacy compatibility if needed
        }
        console.log('Default piket areas initialized');
      }



      // Initialize Kajian & Channels
      const kajianSnap = await get(ref(null, this.KAJIAN_PATH));
      if (!kajianSnap.exists()) {
        await this.createKajian({
          title: "Kajian Rutin Kitab Tauhid",
          ustadz: "Ustadz Abu Hamzah",
          day: "Setiap Sabtu",
          time: "Ba'da Ashar",
          location: "Masjid IC At Tauhid",
          desc: "Pembahasan mendalam kitab Tauhid karya Syaikh Muhammad bin Abdul Wahhab.",
          isActive: true,
          type: 'rutin'
        });
      }

      const channelSnap = await get(ref(null, this.CHANNELS_PATH));
      if (!channelSnap.exists()) {
        await this.createChannel({
          name: "YouTube IC At Tauhid",
          platform: "YouTube",
          url: "https://youtube.com/@icattauhid",
          icon: "youtube",
          isActive: true
        });
      }
    } catch (error) {
      console.error('Error initializing default data:', error);
    }
  }

  // Kajian Operations
  static async createKajian(data: Omit<KajianData, 'id' | 'updatedAt'>) {
    const newRef = push(ref(null, this.KAJIAN_PATH));
    await set(newRef, { ...data, id: newRef.key, updatedAt: new Date().toISOString() });
  }

  static async updateKajian(id: string, data: Partial<KajianData>) {
    await update(ref(null, `${this.KAJIAN_PATH}/${id}`), { ...data, updatedAt: new Date().toISOString() });
  }

  static async deleteKajian(id: string) {
    await remove(ref(null, `${this.KAJIAN_PATH}/${id}`));
  }

  static subscribeToKajian(
    callback: (data: KajianData[]) => void,
    onError?: (error: Error) => void
  ) {
    return onValue(
      ref(null, this.KAJIAN_PATH),
      (snapshot) => {
        if (!snapshot.exists()) {
          callback([]);
          return;
        }
        const data = snapshot.val();
        callback(Object.keys(data).map(key => ({ ...data[key], id: key })));
      },
      (error) => {
        console.error('Error subscribing to kajian:', error);
        onError?.(error);
      }
    );
  }

  // Channel Operations
  static async createChannel(data: Omit<ChannelDakwah, 'id' | 'updatedAt'>) {
    const newRef = push(ref(null, this.CHANNELS_PATH));
    await set(newRef, { ...data, id: newRef.key, updatedAt: new Date().toISOString() });
  }

  static async updateChannel(id: string, data: Partial<ChannelDakwah>) {
    await update(ref(null, `${this.CHANNELS_PATH}/${id}`), { ...data, updatedAt: new Date().toISOString() });
  }

  static async deleteChannel(id: string) {
    await remove(ref(null, `${this.CHANNELS_PATH}/${id}`));
  }

  static subscribeToChannels(
    callback: (data: ChannelDakwah[]) => void,
    onError?: (error: Error) => void
  ) {
    return onValue(
      ref(null, this.CHANNELS_PATH),
      (snapshot) => {
        if (!snapshot.exists()) {
          callback([]);
          return;
        }
        const data = snapshot.val();
        callback(Object.keys(data).map(key => ({ ...data[key], id: key })));
      },
      (error) => {
        console.error('Error subscribing to channels:', error);
        onError?.(error);
      }
    );
  }
}

export default AdminDataService;
