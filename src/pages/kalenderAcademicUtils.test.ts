import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAcademicTp, buildAcademicPresetEventsForTp, isAcademicEventInTp, getEventDisplayAbbr, canEditKalender } from './kalenderAcademicUtils.ts';

test('normalizeAcademicTp normalizes TP values', () => {
  assert.equal(normalizeAcademicTp('2025/2026'), '2025/2026');
  assert.equal(normalizeAcademicTp(' 2026/2027 '), '2026/2027');
});

test('buildAcademicPresetEventsForTp shifts dates and stamps the selected TP', () => {
  const events = buildAcademicPresetEventsForTp('2026/2027', [{
    title: 'Awal Tahun Ajaran Baru',
    startDate: '2025-07-14',
    endDate: '2025-07-14',
    cat: 'akademik',
    desc: 'test',
    lembaga: 'all'
  }]);

  assert.equal(events[0].startDate, '2026-07-14');
  assert.equal(events[0].endDate, '2026-07-14');
  assert.equal(events[0].tp, '2026/2027');
});

test('isAcademicEventInTp matches a TP by the event tp field', () => {
  const event = { title: 'Libur', startDate: '2025-07-01', endDate: '2025-07-10', cat: 'libur', tp: '2025/2026' } as const;
  assert.equal(isAcademicEventInTp(event, '2025/2026'), true);
  assert.equal(isAcademicEventInTp(event, '2026/2027'), false);
});

test('getEventDisplayAbbr returns abbr if set, or generates smart short label', () => {
  assert.equal(getEventDisplayAbbr({ title: 'Penilaian Tengah Semester', abbr: 'PTS-1T' }), 'PTS-1T');
  assert.equal(getEventDisplayAbbr({ title: 'Asesmen Sumatif Tengah Semester' }), 'ASTS');
  assert.equal(getEventDisplayAbbr({ title: 'MPLS Tahun pelajaran Baru 2025/2026' }), 'MPLS');
});

test('canEditKalender gives edit permission for kesiswaan role & variations', () => {
  // Direct role 'kesiswaan'
  assert.equal(canEditKalender({ role: 'kesiswaan' }), true);
  // Role variation 'waka_kesiswaan'
  assert.equal(canEditKalender({ role: 'waka_kesiswaan' }), true);
  // Position string 'Kesiswaan'
  assert.equal(canEditKalender({ role: 'guru', position: 'Staf Kesiswaan' }), true);
  // Roles array ['kesiswaan']
  assert.equal(canEditKalender({ role: 'guru', roles: ['kesiswaan'] }), true);
  // Positions array ['Kesiswaan']
  assert.equal(canEditKalender({ role: 'guru', positions: ['Waka Kesiswaan'] }), true);

  // Admin & Kepsek
  assert.equal(canEditKalender({ role: 'admin' }), true);
  assert.equal(canEditKalender({ role: 'kepala_sekolah' }), true);

  // Non-authorized roles
  assert.equal(canEditKalender({ role: 'ortu' }), false);
  assert.equal(canEditKalender({ role: 'viewer' }), false);
});

