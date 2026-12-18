-- Update Dormitory Occupancy via Cloudflare D1 SQL
-- Jalankan via Wrangler CLI atau Cloudflare Dashboard

-- Abu Bakar: 13 santri
UPDATE dormitories 
SET current_occupancy = 13 
WHERE name LIKE '%Abu bakar%' OR name LIKE '%abubakar%';

-- Ali: 18 santri
UPDATE dormitories 
SET current_occupancy = 18 
WHERE name LIKE '%Ali%' AND name NOT LIKE '%Khalid%';

-- Sa'ad: 18 santri
UPDATE dormitories 
SET current_occupancy = 18 
WHERE name LIKE "%Sa'ad%" OR name LIKE '%saad%';

-- Sa'id: 18 santri
UPDATE dormitories 
SET current_occupancy = 18 
WHERE name LIKE "%Sa'id%" OR name LIKE '%said%';

-- Umar: 2 santri
UPDATE dormitories 
SET current_occupancy = 2 
WHERE name LIKE '%Umar%';

-- Ustman: 17 santri
UPDATE dormitories 
SET current_occupancy = 17 
WHERE name LIKE '%Ustman%' OR name LIKE '%utsman%';

-- Zaid: 17 santri
UPDATE dormitories 
SET current_occupancy = 17 
WHERE name LIKE '%Zaid%';

-- Verifikasi hasil
SELECT id, name, capacity, current_occupancy 
FROM dormitories 
ORDER BY name;
