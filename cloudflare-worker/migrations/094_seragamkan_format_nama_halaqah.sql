-- 094_seragamkan_format_nama_halaqah.sql
-- Menyeragamkan format kode halaqah ke pola baku "<PREFIX> <HQA|HQI|HQ>-<3 digit>"
-- (SD HQA-006, SM HQI-003, SA HQA-001, MT HQ-001) pada students.namaHalaqah dan
-- halaqah_groups. Idempoten: hanya menyentuh nilai berformat spasi.

UPDATE students
SET namaHalaqah = CASE namaHalaqah
  WHEN 'SD HQA 006' THEN 'SD HQA-006'
  WHEN 'SD HQA 008' THEN 'SD HQA-008'
  WHEN 'SD HQA 036' THEN 'SD HQA-036'
  WHEN 'SD HQA 048' THEN 'SD HQA-048'
  WHEN 'SD HQA 053' THEN 'SD HQA-053'
  WHEN 'SD HQI 024' THEN 'SD HQI-024'
  WHEN 'MT HQ 001' THEN 'MT HQ-001'
  WHEN 'MT HQ 002' THEN 'MT HQ-002'
  WHEN 'MT HQ 003' THEN 'MT HQ-003'
  WHEN 'SA HQA 001' THEN 'SA HQA-001'
  WHEN 'SA HQI 001' THEN 'SA HQI-001'
  WHEN 'SA HQI 002' THEN 'SA HQI-002'
  WHEN 'SA HQI 003' THEN 'SA HQI-003'
  WHEN 'SA HQI 004' THEN 'SA HQI-004'
  WHEN 'SA HQI 005' THEN 'SA HQI-005'
  WHEN 'SA HQI 006' THEN 'SA HQI-006'
END,
updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE namaHalaqah IN (
  'SD HQA 006', 'SD HQA 008', 'SD HQA 036', 'SD HQA 048', 'SD HQA 053', 'SD HQI 024',
  'MT HQ 001', 'MT HQ 002', 'MT HQ 003',
  'SA HQA 001', 'SA HQI 001', 'SA HQI 002', 'SA HQI 003', 'SA HQI 004', 'SA HQI 005', 'SA HQI 006'
);

UPDATE halaqah_groups
SET name = CASE name
  WHEN 'MT HQ 001' THEN 'MT HQ-001'
  WHEN 'MT HQ 002' THEN 'MT HQ-002'
  WHEN 'MT HQ 003' THEN 'MT HQ-003'
  WHEN 'SA HQA 001' THEN 'SA HQA-001'
  WHEN 'SA HQI 001' THEN 'SA HQI-001'
  WHEN 'SA HQI 002' THEN 'SA HQI-002'
  WHEN 'SA HQI 003' THEN 'SA HQI-003'
  WHEN 'SA HQI 004' THEN 'SA HQI-004'
  WHEN 'SA HQI 005' THEN 'SA HQI-005'
  WHEN 'SA HQI 006' THEN 'SA HQI-006'
END,
code = CASE code
  WHEN 'MT HQ 001' THEN 'MT HQ-001'
  WHEN 'MT HQ 002' THEN 'MT HQ-002'
  WHEN 'MT HQ 003' THEN 'MT HQ-003'
  WHEN 'SA HQA 001' THEN 'SA HQA-001'
  WHEN 'SA HQI 001' THEN 'SA HQI-001'
  WHEN 'SA HQI 002' THEN 'SA HQI-002'
  WHEN 'SA HQI 003' THEN 'SA HQI-003'
  WHEN 'SA HQI 004' THEN 'SA HQI-004'
  WHEN 'SA HQI 005' THEN 'SA HQI-005'
  WHEN 'SA HQI 006' THEN 'SA HQI-006'
END,
updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE name IN (
  'MT HQ 001', 'MT HQ 002', 'MT HQ 003',
  'SA HQA 001', 'SA HQI 001', 'SA HQI 002', 'SA HQI 003', 'SA HQI 004', 'SA HQI 005', 'SA HQI 006'
);

UPDATE halaqah_groups
SET raw_json = json_set(raw_json, '$.name', name, '$.code', code)
WHERE json_valid(raw_json)
  AND json_extract(raw_json, '$.name') IN (
    'MT HQ 001', 'MT HQ 002', 'MT HQ 003',
    'SA HQA 001', 'SA HQI 001', 'SA HQI 002', 'SA HQI 003', 'SA HQI 004', 'SA HQI 005', 'SA HQI 006'
  );
