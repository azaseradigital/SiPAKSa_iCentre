-- Migration 083: Kolom denied_users di menu_permissions
-- Daftar guru/user yang aksesnya DICABUT untuk menu ini. Deny menang atas
-- allowed_roles dan allowed_users; Super Admin tetap kebal.
ALTER TABLE menu_permissions ADD COLUMN denied_users TEXT NOT NULL DEFAULT '[]';
