-- Migration 017: Tabel menu_permissions
-- Menyimpan aturan akses dinamis per route per role
-- Jika sebuah route tidak ada di tabel ini, fallback ke permission statis di sidebarMenuConfig

CREATE TABLE IF NOT EXISTS menu_permissions (
  id          TEXT PRIMARY KEY,          -- UUID, sama dengan route path (url-encoded)
  route       TEXT NOT NULL UNIQUE,      -- contoh: /hasil-ujian
  label       TEXT NOT NULL,             -- label tampilan, contoh: SiPelta - Hasil Ujian
  group_label TEXT NOT NULL DEFAULT '',  -- grup menu, contoh: Akademik & Halaqah
  -- JSON array of role strings yang DIIZINKAN, contoh: '["all"]' atau '["super_admin","admin"]'
  -- Nilai khusus: ["all"] = semua role, ["none"] = tidak ada yang bisa akses
  allowed_roles TEXT NOT NULL DEFAULT '["all"]',
  -- JSON array of institution strings yang DIKECUALIKAN dari blokir, contoh: '["SDITA"]'
  -- kosong = berlaku untuk semua institusi
  exclude_institutions TEXT NOT NULL DEFAULT '[]',
  -- JSON array of user emails / identifiers yang DIBERIKAN AKSES KHUSUS
  allowed_users TEXT NOT NULL DEFAULT '[]',
  is_active   INTEGER NOT NULL DEFAULT 1, -- 0 = rule ini dinonaktifkan (fallback ke statis)
  updated_by  TEXT,
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_menu_permissions_route ON menu_permissions(route);
CREATE INDEX IF NOT EXISTS idx_menu_permissions_active ON menu_permissions(is_active);
