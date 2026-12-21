import test from 'node:test';
import assert from 'node:assert/strict';
import { HOSPITAL_BLOCKS, getBlockById } from '../data/hospitalData';
import {
  buildDepartmentDirectory,
  getOfficialDepartments,
  groupDepartmentHitsByBlock,
  normalizeVietnamese,
  resolveDepartmentDestination,
  searchHospitalDirectory,
} from './hospitalSearch';

test('normalizeVietnamese folds diacritics, đ and punctuation consistently', () => {
  assert.equal(normalizeVietnamese('Khoa Răng – Hàm – Mặt'), 'khoa rang ham mat');
  assert.equal(normalizeVietnamese('Đa khoa Hòa Bình'), 'da khoa hoa binh');
  assert.equal(normalizeVietnamese('  Cấp   Cứu 24/7 '), 'cap cuu 24 7');
  assert.equal(normalizeVietnamese(''), '');
  assert.equal(normalizeVietnamese('B8'), 'b8');
});

test('diacritic-insensitive search finds clinical departments typed without accents', () => {
  const cardio = searchHospitalDirectory('tim mach', { kind: 'department' });
  assert.ok(cardio.length > 0, 'expected results for "tim mach"');
  assert.ok(
    cardio.some((h) => h.kind === 'department' && h.department.blockId === 'B7'),
    'Nội tim mạch should resolve to B7',
  );

  const stroke = searchHospitalDirectory('dot quy', { kind: 'department' });
  // "đột quỵ" is a synonym used by patients; it must at least not crash and stay array-shaped
  assert.ok(Array.isArray(stroke));

  const dentistry = searchHospitalDirectory('rang ham mat', { kind: 'department' });
  assert.ok(
    dentistry.some((h) => h.kind === 'department' && h.department.blockId === 'B6'),
    'Răng Hàm Mặt should resolve to B6',
  );

  const emergency = searchHospitalDirectory('cap cuu', { kind: 'department' });
  assert.ok(
    emergency.some((h) => h.kind === 'department' && h.department.blockId === 'B4'),
    'Hồi sức cấp cứu should resolve to B4',
  );
});

test('accented queries and block codes both work, and blocks are searchable', () => {
  const accented = searchHospitalDirectory('Nội tim mạch', { kind: 'department' });
  assert.ok(accented.some((h) => h.kind === 'department' && h.department.blockId === 'B7'));

  const byCode = searchHospitalDirectory('B8');
  assert.ok(byCode.some((h) => h.kind === 'block' && h.block.id === 'B8'));

  const byLowerCode = searchHospitalDirectory('b8', { kind: 'block' });
  assert.equal(byLowerCode[0]?.kind, 'block');
  assert.equal(byLowerCode[0].kind === 'block' ? byLowerCode[0].block.id : '', 'B8');

  const pharmacy = searchHospitalDirectory('duoc', { kind: 'department' });
  assert.ok(pharmacy.length > 0);
});

test('empty query returns all 33 blocks and category filter keeps the subset', () => {
  const all = searchHospitalDirectory('');
  assert.equal(all.length, HOSPITAL_BLOCKS.length);
  assert.ok(all.every((h) => h.kind === 'block'));

  const clinical = searchHospitalDirectory('', { category: 'clinical' });
  assert.ok(clinical.length > 0);
  assert.ok(clinical.length < HOSPITAL_BLOCKS.length);
  assert.ok(
    clinical.every((h) => h.kind === 'block' && h.block.category === 'clinical'),
  );

  const limited = searchHospitalDirectory('', { limit: 5 });
  assert.equal(limited.length, 5);
});

test('department directory merges the official 45 units with floor plans, without duplicates', () => {
  const directory = buildDepartmentDirectory();
  assert.ok(directory.length >= 45, `expected >= 45 entries, got ${directory.length}`);

  const official = getOfficialDepartments();
  assert.equal(official.length, 45);

  for (const name of official) {
    const found = directory.filter((d) => d.name === name);
    assert.equal(found.length, 1, `expected exactly one directory entry for "${name}"`);
    assert.ok(getBlockById(found[0].blockId), `unknown block for "${name}"`);
  }

  const keys = new Set(directory.map((d) => `${d.name}|${d.blockId}`));
  assert.equal(keys.size, directory.length, 'directory must be de-duplicated');
});

test('resolveDepartmentDestination returns a usable block, floor and gate', () => {
  const cardio = resolveDepartmentDestination('noi tim mach');
  assert.ok(cardio);
  assert.equal(cardio.blockId, 'B7');
  assert.ok(cardio.floorLabel.length > 0);
  assert.ok(cardio.gateName.length > 0);
  assert.ok(cardio.label.includes(cardio.blockCode));

  const unknown = resolveDepartmentDestination('bộ môn không tồn tại xyz');
  assert.equal(unknown, null);
});

test('groupDepartmentHitsByBlock groups hits per building', () => {
  const hits = searchHospitalDirectory('nhi', { kind: 'department' });
  const grouped = groupDepartmentHitsByBlock(hits);
  assert.ok(grouped.size >= 1);
  for (const [blockId, list] of grouped) {
    assert.ok(getBlockById(blockId));
    assert.ok(list.length >= 1);
  }
});

test('search never returns duplicates and respects the limit', () => {
  const hits = searchHospitalDirectory('b', { limit: 10 });
  assert.ok(hits.length <= 10);
  const seen = new Set<string>();
  for (const hit of hits) {
    const key =
      hit.kind === 'block' ? `b:${hit.block.id}` : `d:${hit.department.blockId}:${hit.department.name}`;
    assert.ok(!seen.has(key), `duplicate hit ${key}`);
    seen.add(key);
  }
});
