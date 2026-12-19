/**
 * src/services/d1/rtdbShim.ts
 * Façad yang bentuknya sengaja sama dengan `firebase/database` (modular v9) agar
 * pemindahan jalur baca/tulis dari Realtime Database ke Cloudflare D1 cukup
 * mengganti BARIS IMPORT-nya saja — panggilan ref()/get()/set()/update()/remove()/
 * push()/onValue() di halaman tetap terbaca sama.
 *
 *   -import { ref, get, set, onValue } from 'firebase/database';
 *   +import { ref, get, set, onValue } from '@/services/d1/rtdbShim';
 *
 * Pemetaan path: segmen pertama = nama koleksi, sisanya = id dokumen.
 *   'piketData/2026-10-11/areas'  -> app_documents('piketData', '2026-10-11/areas')
 *   'settings/attendance'         -> app_documents('settings', 'attendance')
 *   'halaqah_rules/MTA'           -> app_documents('halaqah_rules', 'MTA')
 *
 * Baca pada path induk mengembalikan gabungan dokumen induk + seluruh turunannya
 * (subtree), sehingga `get(ref(rtdb,'piketData/2026-10-11'))` tetap berbentuk
 * `{ areas: {...}, prayer: {...}, violations: {...} }` tidak peduli ditulis sebagai
 * satu dokumen induk atau tiga dokumen anak.
 *
 * onValue() diganti polling (default 20 detik, hanya saat tab terlihat) dan
 * mengembalikan fungsi unsubscribe seperti Firebase.
 *
 * CATATAN: path yang sudah punya tabel + rute khusus di Worker (pelanggaran,
 * absensi santri, calendar_events, users/{uid}, menu_permissions, academic_years,
 * ppak_*, internal_memos) sebaiknya memakai API khusus masing-masing, bukan shim
 * ini, supaya tidak ada dua sumber kebenaran. See PATH_OVERRIDES for exceptions.
 */

import { docsApi } from './docStore';

// ── tipe dasar ───────────────────────────────────────────────────────────────

export interface DRef {
  /** Nama koleksi D1 (app_documents.collection). */
  collection: string;
  /** Id dokumen; null berarti akar koleksi. */
  id: string | null;
  /** Path RTDB asal, untuk debug. */
  path: string;
  /** Operasi query() yang menemani baca. */
  _ops?: QueryOp[];
}

type QueryOp =
  | { kind: 'orderByChild'; field: string }
  | { kind: 'limitToFirst'; n: number }
  | { kind: 'limitToLast'; n: number }
  | { kind: 'startAt'; value: unknown }
  | { kind: 'endAt'; value: unknown }
  | { kind: 'equalTo'; value: unknown };

/** Sentinel — diselesaikan saat tulis menjadi nilai numerik terkini + by. */
export function increment(by: number): { $inc: number } { return { $inc: by }; }
/** Sentinel — diganti stempel waktu klien. */
export function serverTimestamp(): { $ts: true } { return { $ts: true }; }

interface Entry { key: string; value: unknown }

export class DSnapshot {
  constructor(
    public readonly key: string,
    private readonly entries: Entry[],
    private readonly own: unknown,
    private readonly isLeaf: boolean,
  ) {}

  exists(): boolean {
    return this.isLeaf ? this.own !== null && this.own !== undefined : this.entries.length > 0;
  }

  /** Nilai pada path. Node list bernomor 0..n-1 dikembalikan sebagai array, sama seperti RTDB. */
  val(): any {
    if (this.isLeaf) return densify(this.own);
    if (this.entries.length === 0) return null;
    const numeric = this.entries.every(e => /^\d+$/.test(e.key));
    if (numeric) {
      const sorted = [...this.entries].sort((a, b) => Number(a.key) - Number(b.key));
      const dense = sorted.every((e, i) => Number(e.key) === i);
      if (dense) return sorted.map(e => densify(e.value));
    }
    const out: Record<string, unknown> = {};
    for (const e of this.entries) out[e.key] = densify(e.value);
    return out;
  }

  /** Anak langsung, searah query (orderByChild/limit sudah diterapkan pada urutan ini). */
  forEach(cb: (child: DSnapshot) => boolean | void): void {
    for (const e of this.entries) {
      const childEntries = collectChildren(this.entries, e.key);
      const snap = new DSnapshot(e.key, childEntries, e.value, childEntries.length === 0);
      if (cb(snap) === true) return;
    }
  }

  numChildren(): number { return this.entries.length; }
  get priority(): unknown { return null; }
  child(rel: string): DSnapshot {
    const parts = (rel || '').split('/').filter(Boolean);
    let found: Entry | undefined;
    let level: Entry[] = this.entries;
    let value = this.isLeaf ? this.own : undefined;
    for (const p of parts) {
      if (found) {
        const kids = collectChildren(level, found.key);
        found = kids.find(k => lastSegment(k.key) === p || k.key === p);
        level = found ? collectChildren(level, found.key) : [];
        continue;
      }
      if (this.isLeaf) {
        const obj = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
        value = obj[p];
        found = undefined;
        continue;
      }
      found = level.find(k => lastSegment(k.key) === p || k.key === p);
      level = found ? collectChildren(level, found.key) : [];
    }
    if (found) return new DSnapshot(parts[parts.length - 1], level, found.value, level.length === 0);
    return new DSnapshot(parts[parts.length - 1] || this.key, [], value, true);
  }
}

function lastSegment(path: string): string {
  const i = path.lastIndexOf('/');
  return i === -1 ? path : path.slice(i + 1);
}

/**
 * Kembalikan node berkey "0,1,2,..." sebagai array, sebagaimana RTDB menyajikan
 * list. Kunci 'id' yang ditambahkan backend diabaikan agar kerapatannya terjaga.
 */
function densify(value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).filter(k => k !== 'id');
  if (keys.length === 0 || !keys.every(k => /^\d+$/.test(k))) return value;
  const nums = keys.map(Number).sort((a, b) => a - b);
  if (!nums.every((n, i) => n === i)) return value;
  const out: unknown[] = [];
  for (const n of nums) out[n] = obj[String(n)];
  return out;
}

/** Semua entry yang berada tepat satu tingkat di bawah `parentPath`. */
function collectChildren(entries: Entry[], parentPath: string): Entry[] {
  const prefix = parentPath + '/';
  const out: Entry[] = [];
  for (const e of entries) {
    if (!e.key.startsWith(prefix)) continue;
    const rel = e.key.slice(prefix.length);
    if (!rel || rel.includes('/')) continue;
    out.push({ key: rel, value: e.value });
  }
  return out;
}

// ── pemetaan path ────────────────────────────────────────────────────────────

interface Override {
  re: RegExp;
  collection: string;
  id: (m: RegExpMatchArray) => string;
}

/**
 * Path yang rumah D1-nya sudah ditentukan namanya (agar cocok dengan data yang
 * sudah diimpor pada migrasi 041), menggantikan aturan "segmen pertama = koleksi".
 */
const PATH_OVERRIDES: Override[] = [
  {
    re: /^students\/([^/]+)\/tahfidz\/riwayat\/?$/,
    collection: 'tahfidz_riwayat',
    id: m => m[1],
  },
];

function mapPath(raw: string): { collection: string; id: string | null } {
  const path = String(raw || '').replace(/^\/+|\/+$/g, '');
  if (!path) return { collection: '_root', id: null };

  for (const o of PATH_OVERRIDES) {
    const m = path.match(o.re);
    if (m) return { collection: o.collection, id: o.id(m) };
  }

  const i = path.indexOf('/');
  if (i === -1) return { collection: path, id: null };
  return { collection: path.slice(0, i), id: path.slice(i + 1) };
}

/**
 * `ref(rtdb, 'settings/attendance')` — argumen pertama (instance rtdb) diterima dan
 * diabaikan supaya pemanggilan lama tidak perlu diubah.
 */
export function ref(_dbOrPath: unknown, path?: string): DRef {
  const p = typeof _dbOrPath === 'string' && path === undefined ? _dbOrPath : (path || '');
  const mapped = mapPath(String(p));
  return { ...mapped, path: String(p || '').replace(/^\/+|\/+$/g, '') };
}

export function child(parent: DRef, rel: string): DRef {
  const joined = [parent.path, rel].filter(Boolean).join('/');
  return ref(null, joined);
}

/** Terapkan operasi query pada daftar entry (dipakai saat membaca). */
function applyOps(entries: Entry[], ops?: QueryOp[]): Entry[] {
  if (!ops || ops.length === 0) return entries;
  let list = [...entries];
  const orderBy = ops.find(o => o.kind === 'orderByChild') as { field: string } | undefined;
  const eq = ops.find(o => o.kind === 'equalTo') as { value: unknown } | undefined;
  const from = ops.find(o => o.kind === 'startAt') as { value: unknown } | undefined;
  const to = ops.find(o => o.kind === 'endAt') as { value: unknown } | undefined;
  const first = ops.find(o => o.kind === 'limitToFirst') as { n: number } | undefined;
  const last = ops.find(o => o.kind === 'limitToLast') as { n: number } | undefined;

  if (eq) list = list.filter(e => matchValue(e.value, (eq as any).field, eq.value));
  if (from) list = list.filter(e => cmp(e.value, orderBy?.field) >= cmp(from.value, undefined));
  if (to) list = list.filter(e => cmp(e.value, orderBy?.field) <= cmp(to.value, undefined));
  if (orderBy) list.sort((a, b) => cmp(a.value, orderBy.field) - cmp(b.value, orderBy.field) || a.key.localeCompare(b.key));
  if (first) list = list.slice(0, first.n);
  if (last) list = list.slice(-last.n);
  return list;
}

function matchValue(value: unknown, field: string | undefined, target: unknown): boolean {
  if (value === null || typeof value !== 'object') return false;
  const v = field ? (value as Record<string, unknown>)[field] : value;
  return v === target;
}

function cmp(value: unknown, field?: string): number {
  const v = field && value && typeof value === 'object'
    ? (value as Record<string, unknown>)[field]
    : value;
  if (typeof v === 'number') return v;
  if (typeof v === 'string') { const n = Number(v); return Number.isNaN(n) ? 0 : n; }
  return 0;
}

// ── baca ─────────────────────────────────────────────────────────────────────

/** Ambil dokumen pada sebuah ref sebagai DSnapshot. */
export async function get(target: DRef): Promise<DSnapshot> {
  const { collection, id } = target;
  if (collection === '_root') {
    // ref(rtdb) tanpa path — tidak ada satu pun node "akar" yang dipakai aplikasi,
    // jadi kembalikan snapshot kosong alih-alih menarik seluruh isi D1.
    return new DSnapshot('root', [], null, false);
  }

  if (id === null) {
    // Server membatasi satu halaman list (default 1000); tarik semua halaman
    // agar koleksi besar (mis. holiday_tasks) tidak terpotong diam-diam.
    const rows: Awaited<ReturnType<typeof docsApi.list>> = [];
    const PAGE_SIZE = 1000;
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const page = await docsApi.list(collection, { limit: PAGE_SIZE, offset });
      rows.push(...page);
      if (page.length < PAGE_SIZE) break;
    }
    // Susun pohon dari seluruh id ('a/b/c' -> {a:{b:{c:val}}}), lalu anak tingkat
    // pertama menjadi entry snapshot ini (supaya .val() dan .forEach() setara RTDB).
    const tree: Record<string, unknown> = {};
    for (const r of rows) insertPath(tree, String(r.id), stripMeta(r));
    const entries = applyOps(Object.entries(tree).map(([key, value]) => ({ key, value })), target._ops);
    return new DSnapshot(lastSegment(collection), entries, null, false);
  }

  const own = await docsApi.get(collection, id).catch(() => null);
  const kids = await docsApi.list(collection, { prefix: id + '/' }).catch(() => []);
  const merged = mergeSubtree(own, id, kids.map(k => ({ key: String(k.id), value: stripMeta(k) })));
  const entries = applyOps(Object.keys(merged.children).map(key => ({ key, value: merged.children[key] })), target._ops);
  const isLeaf = entries.length === 0;
  return new DSnapshot(lastSegment(id), entries, isLeaf ? merged.own : null, isLeaf);
}

function stripMeta(row: Record<string, any>): unknown {
  if (row && row.__raw === true) return row.value ?? null;
  // `id` sengaja TIDAK dibuang: banyak node RTDB menyimpan id di dalam val()-nya.
  const { created_at: _c, updated_at: _u, size_bytes: _s, chunk_count: _n, __raw: _r, ...rest } = row || {};
  if (Object.keys(rest).length === 0) return null;
  return rest;
}

/** Sisipkan nilai pada pohon menurut path 'a/b/c' (menggabungkan cabang yang sama). */
function insertPath(tree: Record<string, unknown>, id: string, value: unknown): void {
  const parts = String(id || '').split('/').filter(Boolean);
  if (parts.length === 0) return;
  let cursor = tree;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i];
    if (!cursor[p] || typeof cursor[p] !== 'object' || Array.isArray(cursor[p])) cursor[p] = {};
    cursor = cursor[p] as Record<string, unknown>;
  }
  const leaf = parts[parts.length - 1];
  cursor[leaf] = deepMerge(cursor[leaf], value);
}

/**
 * Gabungkan dokumen induk dengan turunannya. Nilai pada dokumen induk menang untuk
 * key yang sama, tetapi key dari anak tetap muncul (mis. induk menyimpan fields
 * lain sementara anak 'induk/areas' menambahkan areas).
 */
function mergeSubtree(own: unknown, id: string, kids: Entry[]): { own: unknown; children: Record<string, unknown> } {
  const children: Record<string, unknown> = {};
  if (own && typeof own === 'object' && !Array.isArray(own)) {
    for (const [k, v] of Object.entries(own as Record<string, unknown>)) {
      // Kolom id yang dikembalikan backend bukan anak data — buang agar node
      // berkey numerik (0,1,2...) tetap terbaca sebagai array seperti RTDB.
      if (k === 'id' && (v === id || v === undefined)) continue;
      children[k] = v;
    }
  }
  for (const kid of kids) {
    const rel = kid.key.slice(id.length + 1);
    if (!rel) continue;
    const parts = rel.split('/');
    if (parts.length === 1) {
      children[parts[0]] = deepMerge(children[parts[0]], kid.value);
    } else {
      // Bangun bertingkat: 'areas/morning' -> children.areas = {morning: ...}
      let cursor = children as Record<string, unknown>;
      for (let i = 0; i < parts.length - 1; i++) {
        const p = parts[i];
        if (!cursor[p] || typeof cursor[p] !== 'object' || Array.isArray(cursor[p])) cursor[p] = {};
        cursor = cursor[p] as Record<string, unknown>;
      }
      const leaf = parts[parts.length - 1];
      cursor[leaf] = deepMerge(cursor[leaf], kid.value);
    }
  }
  return { own: own ?? null, children };
}

function deepMerge(base: unknown, patch: unknown): unknown {
  if (!base) return patch;
  if (!patch) return base;
  if (typeof base !== 'object' || typeof patch !== 'object' || Array.isArray(base) || Array.isArray(patch)) return patch;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(patch as Record<string, unknown>)) out[k] = deepMerge(out[k], v);
  return out;
}

export function query(target: DRef, ...ops: QueryOp[]): DRef {
  return { ...target, _ops: [...(target._ops || []), ...ops] };
}
export const orderByChild = (field: string): QueryOp => ({ kind: 'orderByChild', field });
export const limitToFirst = (n: number): QueryOp => ({ kind: 'limitToFirst', n });
export const limitToLast = (n: number): QueryOp => ({ kind: 'limitToLast', n });
export const startAt = (value: unknown): QueryOp => ({ kind: 'startAt', value });
export const endAt = (value: unknown): QueryOp => ({ kind: 'endAt', value });
export const equalTo = (value: unknown): QueryOp => ({ kind: 'equalTo', value });

// ── tulis ────────────────────────────────────────────────────────────────────

/** Selesaikan sentinel ($inc / $ts) terhadap nilai yang tersimpan sekarang. */
async function resolveSentinels(collection: string, id: string, patch: any): Promise<any> {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    if (patch && typeof patch === 'object' && '$ts' in patch) return Date.now();
    if (patch && typeof patch === 'object' && '$inc' in patch) {
      const cur = Number(await docsApi.get(collection, id)) || 0;
      return cur + Number((patch as any).$inc);
    }
    return patch;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch as Record<string, unknown>)) {
    if (v && typeof v === 'object' && '$ts' in (v as object)) { out[k] = Date.now(); continue; }
    if (v && typeof v === 'object' && '$inc' in (v as object)) {
      const current = await currentValueAt(collection, id, k);
      out[k] = (Number(current) || 0) + Number((v as any).$inc);
      continue;
    }
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      out[k] = await resolveSentinels(collection, `${id}/${k}`, v);
      continue;
    }
    out[k] = v;
  }
  return out;
}

async function currentValueAt(collection: string, id: string, rel: string): Promise<unknown> {
  const parts = rel.split('/').filter(Boolean);
  const head = await docsApi.get<Record<string, any>>(collection, id).catch(() => null);
  let cursor: unknown = head;
  for (const p of parts) {
    if (!cursor || typeof cursor !== 'object') return null;
    cursor = (cursor as Record<string, unknown>)[p];
  }
  return cursor;
}

export async function set(target: DRef, value: unknown): Promise<void> {
  if (!target.id) throw new Error(`set() pada akar koleksi '${target.collection}' tidak didukung — pakai ref bertingkat`);
  const resolved = await resolveSentinels(target.collection, target.id, value);
  await docsApi.set(target.collection, target.id, resolved ?? null);
}

/**
 * `update(ref(rtdb,'a/b'), { x: 1 })` dan bentuk multi-path RTDB
 * `update(ref(rtdb), { 'a/b/x': 1, 'c/d': 2 })` — keduanya didukung. Pada ref yang
 * menunjuk induk (id null), setiap kunci diperlakukan sebagai path relatif.
 */
export async function update(target: DRef, partial: Record<string, unknown>): Promise<void> {
  if (!target.id) {
    for (const [rel, value] of Object.entries(partial || {})) {
      const path = [target.path, rel].filter(Boolean).join('/');
      const t = ref(null, path);
      if (!t.id) throw new Error(`path update tidak valid: ${path}`);
      // Seperti RTDB: nilai null pada update berarti hapus node. Tanpa ini
      // patch kosong hanya menulis ulang dokumen dan penghapusan diam-diam gagal.
      if (value === null) {
        await remove(t);
        continue;
      }
      await update(t, value as Record<string, unknown>);
    }
    return;
  }
  const resolved = await resolveSentinels(target.collection, target.id, partial);
  await docsApi.update(target.collection, target.id, resolved as Record<string, unknown>);
}

export async function remove(target: DRef): Promise<void> {
  if (target.id) {
    await docsApi.remove(target.collection, target.id);
    const kids = await docsApi.list(target.collection, { prefix: target.id + '/', meta: true }).catch(() => []);
    if (kids.length) await docsApi.removeMany(target.collection, kids.map(k => String(k.id)));
    return;
  }
  const all = await docsApi.list(target.collection, { meta: true }).catch(() => []);
  if (all.length) await docsApi.removeMany(target.collection, all.map(r => String(r.id)));
}

/** Kunci ala-RTDB: diurutkan menurut waktu lalu di-pad, plus entropy acak. */
function pushKey(): string {
  const time = Date.now().toString(36).toUpperCase().padStart(8, '0');
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `-${time}-${rand}`;
}

export interface ThenableRef extends Promise<DRef> {
  key: string;
  ref: DRef;
  collection: string;
  id: string | null;
  path: string;
}

/**
 * `push(listRef, value)` menulis dan mengembalikan ref (punya `.key`) yang juga
 * dapat di-await — sama seperti ThenableReference pada firebase/database.
 * `await push(listRef)` tanpa nilai mengembalikan ref kosong untuk di-set belakangan.
 */
export function push(target: DRef, value?: unknown): ThenableRef {
  const key = pushKey();
  const parentPath = target.path || target.collection;
  const fullPath = [parentPath, key].filter(Boolean).join('/');
  const newRef = ref(null, fullPath);
  const write: Promise<void> = value === undefined ? Promise.resolve() : set(newRef, value);

  // Nilai yang dihasilkan await HARUS objek biasa (tanpa .then) — kalau tidak,
  // resolusi promise akan memanggil then() miliknya sendiri tanpa henti.
  const plain: any = { ...newRef, key, ref: newRef };
  const thenable: any = {
    ...plain,
    then: (onF?: (v: any) => any, onR?: (e: any) => any) => write.then(() => plain).then(onF, onR),
    catch: (onR?: (e: any) => any) => write.then(() => plain).catch(onR),
    finally: (fn?: () => void) => write.then(() => plain).finally(fn),
  };
  return thenable as ThenableRef;
}

// ── langganan ────────────────────────────────────────────────────────────────

export interface OnValueOptions { intervalMs?: number }

/**
 * Pengganti onValue(): polling. Callback menerima DSnapshot; hanya dipanggil bila
 * isinya berubah. Berhenti otomatis saat tab tersembunyi.
 */
export function onValue(
  target: DRef,
  callback: (snap: DSnapshot) => void,
  errorCallback?: (error: Error) => void,
  options?: OnValueOptions,
): () => void {
  let berhenti = false;
  let signature = '';
  const intervalMs = options?.intervalMs ?? 20_000;

  const tarik = async () => {
    if (berhenti) return;
    try {
      const snap = await get(target);
      const json = JSON.stringify(snap.val() ?? null);
      if (json !== signature) {
        signature = json;
        if (!berhenti) callback(snap);
      }
    } catch (error) {
      if (!berhenti) errorCallback?.(error as Error);
    }
  };

  void tarik();
  const timer = window.setInterval(() => {
    if (document.visibilityState === 'visible') void tarik();
  }, intervalMs);
  const onFokus = () => { void tarik(); };
  window.addEventListener('focus', onFokus);
  document.addEventListener('visibilitychange', onFokus);

  return () => {
    berhenti = true;
    window.clearInterval(timer);
    window.removeEventListener('focus', onFokus);
    document.removeEventListener('visibilitychange', onFokus);
  };
}

/** `get(ref)` versi callback — tidak dipakai aplikasi, disediakan demi kelengkapan. */
export const value = get;
