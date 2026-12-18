-- Migration 071: Kolom allowed_users di menu_permissions
-- Memungkinkan admin membatasi atau mengizinkan akses menu untuk guru/user tertentu
ALTER TABLE menu_permissions ADD COLUMN allowed_users TEXT NOT NULL DEFAULT '[]';
