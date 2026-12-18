const fs = require('fs');
const data = JSON.parse(fs.readFileSync('firebase-backup-icentre/piket_live_restore.json', 'utf8'));

function esc(s) {
  if (s === null || s === undefined) return 'NULL';
  return "'" + String(s).replace(/'/g, "''") + "'";
}

const now = new Date().toISOString();
const lines = [];
lines.push('BEGIN TRANSACTION;');
lines.push('DELETE FROM piket_jadwal;');
lines.push('DELETE FROM piket_shift;');
lines.push('DELETE FROM piket_lokasi;');
lines.push('DELETE FROM piket_guru_override;');

for (const d of data.piket_lokasi) {
  const x = d.data || {};
  lines.push(
    `INSERT OR REPLACE INTO piket_lokasi (id,nama,jenis,warna,created_at,updated_at) VALUES (${esc(d.id)},${esc(x.nama || '')},${esc(x.jenis || 'Luar')},${esc(x.warna || 'blue')},${esc(now)},${esc(now)});`
  );
}

for (const d of data.piket_shift) {
  const x = d.data || {};
  const lokJson = x.lokasi_ids ? esc(JSON.stringify(x.lokasi_ids)) : 'NULL';
  lines.push(
    `INSERT OR REPLACE INTO piket_shift (id,nama,jam_mulai,jam_selesai,lokasi_ids_json,created_at,updated_at) VALUES (${esc(d.id)},${esc(x.nama || '')},${esc(x.jam_mulai || '')},${esc(x.jam_selesai || '')},${lokJson},${esc(now)},${esc(now)});`
  );
}

for (const d of data.piket_guru) {
  const x = d.data || {};
  const aktif = x.aktif === false || x.aktif === 0 || x.aktif === 'false' ? 0 : 1;
  lines.push(
    `INSERT OR REPLACE INTO piket_guru_override (id,aktif,mapel,kelas,updated_at) VALUES (${esc(d.id)},${aktif},${esc(x.mapel ?? null)},${esc(x.kelas ?? null)},${esc(now)});`
  );
}

for (const d of data.piket_jadwal) {
  const x = d.data || {};
  lines.push(
    `INSERT OR REPLACE INTO piket_jadwal (id,semester,tahun_ajaran,hari,shift_id,lokasi_id,guru_id,partner_id,status,keterangan,created_at,updated_at) VALUES (${esc(d.id)},${esc(x.semester || '1')},${esc(x.tahun_ajaran || '2026/2027')},${esc(x.hari || '')},${esc(x.shift_id || '')},${esc(x.lokasi_id || '')},${esc(x.guru_id || '')},${esc(x.partner_id ?? null)},${esc(x.status || 'aktif')},${esc(x.keterangan ?? null)},${esc(now)},${esc(now)});`
  );
}

lines.push('COMMIT;');
fs.writeFileSync('firebase-backup-icentre/piket_restore_to_d1.sql', lines.join('\n'));
console.log('SQL statements:', lines.length);
console.log({
  lokasi: data.piket_lokasi.length,
  shift: data.piket_shift.length,
  guru: data.piket_guru.length,
  jadwal: data.piket_jadwal.length,
});
