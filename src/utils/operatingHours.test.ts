import test from 'node:test';
import assert from 'node:assert/strict';
import { HOSPITAL_BLOCKS, getBlockById } from '../data/hospitalData';
import {
  describeHospitalHours,
  getAfterHoursEntryBlocks,
  getBlockOperatingInfo,
} from './operatingHours';

test('every one of the 33 blocks has a complete operating profile', () => {
  for (const block of HOSPITAL_BLOCKS) {
    const info = getBlockOperatingInfo(block.id);
    assert.equal(info.blockId, block.id);
    assert.ok(info.badge.length > 0, `missing badge for ${block.id}`);
    assert.ok(info.schedule.length > 0, `missing schedule for ${block.id}`);
    assert.equal(typeof info.open24h, 'boolean');
    assert.equal(typeof info.emergencyEntry, 'boolean');
  }
});

test('only Nhà B4 is a direct 24/7 emergency entry', () => {
  const emergencyBlocks = HOSPITAL_BLOCKS.filter((b) => getBlockOperatingInfo(b.id).emergencyEntry);
  assert.deepEqual(emergencyBlocks.map((b) => b.id), ['B4']);
  assert.deepEqual(getAfterHoursEntryBlocks(), ['B4']);

  const b4 = getBlockOperatingInfo('B4');
  assert.equal(b4.open24h, true);
  assert.match(b4.badge, /Cấp cứu 24\/7/);
});

test('inpatient towers are 24/7 and no longer claim office hours only', () => {
  for (const id of ['B5', 'B9', 'B7', 'B8', 'B6', 'B11', 'B12', 'B13']) {
    assert.ok(getBlockById(id), `unknown block ${id}`);
    const info = getBlockOperatingInfo(id);
    assert.equal(info.mode, 'inpatient_24_7', `${id} must be inpatient 24/7`);
    assert.equal(info.open24h, true);
    assert.match(info.schedule, /24\/7/);
  }
});

test('diagnostics, offices and service blocks get distinct schedules', () => {
  const b3 = getBlockOperatingInfo('B3');
  assert.equal(b3.mode, 'diagnostic_extended');
  assert.match(b3.schedule, /T2–T7/);
  assert.equal(b3.open24h, false, 'B3 is a diagnostics tower, not an emergency ward');

  const a2 = getBlockOperatingInfo('A2');
  assert.equal(a2.mode, 'office_hours');
  assert.match(a2.schedule, /07:00–11:30/);

  const th = getBlockOperatingInfo('TH');
  assert.equal(th.mode, 'service_hours');

  const xlnt = getBlockOperatingInfo('XLNT');
  assert.equal(xlnt.mode, 'staff_only');
  assert.match(xlnt.schedule, /không tiếp đón/);
});

test('unknown block ids degrade gracefully instead of throwing', () => {
  const info = getBlockOperatingInfo('KHONG-TON-TAI');
  assert.equal(info.mode, 'office_hours');
  assert.ok(info.schedule.length > 0);
  assert.equal(info.open24h, false);
});

test('hospital-wide hours sentence mentions 24/7 care', () => {
  const text = describeHospitalHours();
  assert.match(text, /24\/7/);
  assert.match(text, /Khám bệnh/);
});
