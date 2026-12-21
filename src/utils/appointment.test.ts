import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APPOINTMENT_TIME_SLOTS,
  addDaysIsoDate,
  buildAppointmentCode,
  buildAppointmentIcs,
  buildQueueNumber,
  buildTicketMatrix,
  buildTicketQrPath,
  describeGateForEmergency,
  formatVietnameseDate,
  isValidVietnamesePhone,
  isValidVisitDate,
  normalizeVietnamesePhone,
  todayIsoDate,
  validateAppointment,
  type AppointmentInput,
} from './appointment';

const NOW = new Date('2026-12-21T03:00:00Z'); // 10:00 Asia/Bangkok

const validInput: AppointmentInput = {
  patientName: 'Nguyễn Văn An',
  patientPhone: '0912 345 678',
  blockId: 'A2',
  visitDate: '2026-12-23',
  timeSlot: APPOINTMENT_TIME_SLOTS[0],
  idMode: 'vneid',
};

test('phone numbers are normalised and validated for Vietnamese carriers', () => {
  assert.equal(normalizeVietnamesePhone('+84 912 345 678'), '0912345678');
  assert.equal(normalizeVietnamesePhone('84 912 345 678'), '0912345678');
  assert.equal(normalizeVietnamesePhone('0912.345.678'), '0912345678');
  assert.equal(normalizeVietnamesePhone('0123456789'), '0123456789');

  assert.equal(isValidVietnamesePhone('0912 345 678'), true);
  assert.equal(isValidVietnamesePhone('0353919595'), true);
  assert.equal(isValidVietnamesePhone('12345'), false);
  assert.equal(isValidVietnamesePhone('0000000000'), false);
  assert.equal(isValidVietnamesePhone(''), false);
});

test('visit date validation accepts today..+60 days and rejects the rest', () => {
  const today = todayIsoDate(NOW);
  assert.equal(today, '2026-12-21');
  assert.equal(isValidVisitDate(today, NOW), true);
  assert.equal(isValidVisitDate(addDaysIsoDate(today, 1), NOW), true);
  assert.equal(isValidVisitDate(addDaysIsoDate(today, 60), NOW), true);
  assert.equal(isValidVisitDate(addDaysIsoDate(today, 61), NOW), false);
  assert.equal(isValidVisitDate(addDaysIsoDate(today, -1), NOW), false);
  assert.equal(isValidVisitDate('23/12/2026', NOW), false);
  assert.equal(formatVietnameseDate('2026-12-23'), '23/12/2026');
});

test('validateAppointment returns per-field Vietnamese errors for bad input', () => {
  const empty = validateAppointment(
    { ...validInput, patientName: '', patientPhone: '', visitDate: '2020-01-01', timeSlot: 'giờ nào đó' },
    NOW,
  );
  assert.equal(empty.ok, false);
  assert.ok(empty.errors.patientName);
  assert.ok(empty.errors.patientPhone);
  assert.ok(empty.errors.visitDate);
  assert.ok(empty.errors.timeSlot);

  const badPhone = validateAppointment({ ...validInput, patientPhone: 'abc' }, NOW);
  assert.equal(badPhone.ok, false);
  assert.ok(badPhone.errors.patientPhone);

  const badName = validateAppointment({ ...validInput, patientName: 'A1$$' }, NOW);
  assert.equal(badName.ok, false);
  assert.ok(badName.errors.patientName);

  assert.equal(validateAppointment(validInput, NOW).ok, true);
});

test('ticket codes and queue numbers are deterministic, stable and unique per input', () => {
  const codeA = buildAppointmentCode(validInput, 'A2');
  const codeB = buildAppointmentCode({ ...validInput }, 'A2');
  assert.equal(codeA, codeB);
  assert.match(codeA, /^HB[A-Z0-9]+-[A-Z0-9]{6}$/);

  const other = buildAppointmentCode({ ...validInput, patientPhone: '0987 654 321' }, 'A2');
  assert.notEqual(codeA, other);
  assert.equal(buildAppointmentCode(validInput, 'B7').startsWith('HBB7-'), true);

  const queue = buildQueueNumber(validInput, 'A2');
  assert.match(queue, /^A2-\d{3}$/);
  assert.equal(queue, buildQueueNumber({ ...validInput }, 'A2'));
});

test('ICS calendar export is a valid all-day-safe VEVENT with a 2h alarm', () => {
  const ics = buildAppointmentIcs(
    {
      code: 'HBA2-ABCD23',
      queueNumber: 'A2-042',
      blockCode: 'A2',
      blockName: 'Nhà A2 · Khoa Khám Bệnh Ngoại trú',
      gateName: 'Cổng số 1 (Chính)',
      date: '2026-12-23',
      slot: APPOINTMENT_TIME_SLOTS[0],
      name: 'Nguyễn Văn An',
    },
    { createdAt: NOW },
  );

  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.trimEnd().endsWith('END:VCALENDAR'));
  assert.ok(ics.includes('BEGIN:VEVENT'));
  assert.ok(ics.includes('DTSTART:20261223T003000Z'), '07:30 +07:00 should be 00:30 UTC');
  assert.ok(ics.includes('DTEND:20261223T013000Z'));
  assert.ok(ics.includes('TRIGGER:-PT120M'));
  assert.ok(ics.includes('Số thứ tự A2-042'));
  // Commas inside text values must be escaped per RFC 5545.
  assert.ok(!/LOCATION:[^\r\n]*,[^\r\n]*\r\nLOCATION/.test(ics));
  const lines = ics.split('\r\n');
  for (const line of lines) {
    assert.ok(line.length <= 400, `ICS line too long: ${line.slice(0, 60)}`);
  }
});

test('ticket matrix is deterministic, correctly sized with three finder patterns', () => {
  const grid = buildTicketMatrix('HBA2-ABCD23');
  assert.equal(grid.length, 25);
  assert.ok(grid.every((row) => row.length === 25));

  const again = buildTicketMatrix('HBA2-ABCD23');
  assert.equal(JSON.stringify(grid), JSON.stringify(again));

  // Top-left finder pattern: dark 7x7 border with dark 3x3 core.
  assert.equal(grid[0][0], true);
  assert.equal(grid[0][6], true);
  assert.equal(grid[3][3], true);
  assert.equal(grid[1][1], false);
  assert.equal(grid[0][24], true, 'top-right finder present');
  assert.equal(grid[24][0], true, 'bottom-left finder present');

  const diff = buildTicketMatrix('HBB7-ZZZZ99');
  assert.notEqual(JSON.stringify(grid), JSON.stringify(diff));

  const path = buildTicketQrPath('HBA2-ABCD23');
  assert.ok(path.startsWith('M'));
  assert.ok((path.match(/M/g) ?? []).length > 100);
});

test('emergency gate guidance always points at a real entrance', () => {
  assert.ok(describeGateForEmergency('B4', 'gate1').includes('B4'));
  assert.ok(describeGateForEmergency('B6', 'gate2').includes('Cổng số 2'));
  assert.ok(describeGateForEmergency('ĐT', 'gate_rear').includes('vành đai'));
  assert.ok(describeGateForEmergency('A2', 'gate1').includes('Cổng số 1'));
});
