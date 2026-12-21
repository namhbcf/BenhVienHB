import type { GateId } from '../data/hospitalData';

/**
 * Appointment ticket domain logic for the patient self-service flow.
 *
 * Everything here is pure and synchronous so it can be unit-tested without a
 * browser: input validation, deterministic booking codes, an RFC 5545 calendar
 * export and a deterministic (offline) QR-style matrix used as the ticket
 * fallback when the real kiosk QR is unavailable.
 */

export interface AppointmentInput {
  patientName: string;
  patientPhone: string;
  blockId: string;
  visitDate: string;
  timeSlot: string;
  idMode: 'vneid' | 'bhyt';
}

export type AppointmentField = 'patientName' | 'patientPhone' | 'blockId' | 'visitDate' | 'timeSlot';

export type AppointmentErrors = Partial<Record<AppointmentField, string>>;

export interface AppointmentValidation {
  ok: boolean;
  errors: AppointmentErrors;
}

/** Vietnamese mobile numbers, optionally with +84 prefix, spaces, dots or dashes. */
export function normalizeVietnamesePhone(raw: string): string {
  const digits = (raw || '').replace(/[^\d+]/g, '');
  if (digits.startsWith('+84')) return `0${digits.slice(3)}`;
  if (digits.startsWith('84') && digits.length === 11) return `0${digits.slice(2)}`;
  return digits;
}

export function isValidVietnamesePhone(raw: string): boolean {
  const phone = normalizeVietnamesePhone(raw);
  return /^0(2\d{8,9}|3\d{8}|5\d{8}|7\d{8}|8\d{8}|9\d{8})$/.test(phone);
}

/** YYYY-MM-DD in Asia/Bangkok local time. */
export function todayIsoDate(now: Date = new Date()): string {
  const local = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return local.toISOString().slice(0, 10);
}

export function addDaysIsoDate(isoDate: string, days: number): string {
  const base = new Date(`${isoDate}T00:00:00+07:00`);
  if (Number.isNaN(base.getTime())) return isoDate;
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

/** A booking date must be today or later, and at most 60 days ahead. */
export function isValidVisitDate(isoDate: string, now: Date = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return false;
  const target = new Date(`${isoDate}T00:00:00+07:00`);
  if (Number.isNaN(target.getTime())) return false;
  const today = todayIsoDate(now);
  if (isoDate < today) return false;
  return isoDate <= addDaysIsoDate(today, 60);
}

export const APPOINTMENT_TIME_SLOTS = [
  '07:30 – 08:30',
  '08:30 – 10:00',
  '10:00 – 11:30',
  '13:30 – 15:00',
  '15:00 – 16:30',
] as const;

export function validateAppointment(input: AppointmentInput, now: Date = new Date()): AppointmentValidation {
  const errors: AppointmentErrors = {};

  const name = (input.patientName || '').trim();
  if (name.length < 2) {
    errors.patientName = 'Vui lòng nhập họ tên người khám (ít nhất 2 ký tự).';
  } else if (name.length > 80) {
    errors.patientName = 'Họ tên quá dài (tối đa 80 ký tự).';
  } else if (!/^[\p{L}\s'.-]+$/u.test(name)) {
    errors.patientName = 'Họ tên chỉ nên gồm chữ cái, khoảng trắng và dấu \' . -';
  }

  if (!(input.patientPhone || '').trim()) {
    errors.patientPhone = 'Vui lòng nhập số điện thoại để nhận thông báo.';
  } else if (!isValidVietnamesePhone(input.patientPhone)) {
    errors.patientPhone = 'Số điện thoại chưa hợp lệ (VD: 0912 345 678).';
  }

  if (!(input.blockId || '').trim()) {
    errors.blockId = 'Vui lòng chọn khối nhà / chuyên khoa tiếp đón.';
  }

  if (!isValidVisitDate(input.visitDate, now)) {
    errors.visitDate = 'Ngày khám phải từ hôm nay tới 60 ngày tới.';
  }

  if (!(APPOINTMENT_TIME_SLOTS as readonly string[]).includes(input.timeSlot)) {
    errors.timeSlot = 'Vui lòng chọn khung giờ khám trong danh sách.';
  }

  return { ok: Object.keys(errors).length === 0, errors };
}

/**
 * Deterministic 6-character ticket code: the same patient input on the same day
 * always yields the same code, which keeps the flow reproducible in tests and
 * makes it impossible to leak sequential patient counts.
 */
export function buildAppointmentCode(input: AppointmentInput, blockCode: string): string {
  const seed = `${input.patientName.trim().toLowerCase()}|${normalizeVietnamesePhone(input.patientPhone)}|${input.visitDate}|${input.timeSlot}|${blockCode}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  let value = hash;
  for (let i = 0; i < 6; i++) {
    suffix += alphabet[value % alphabet.length];
    value = Math.floor(value / alphabet.length);
  }
  return `HB${blockCode.replace(/[^A-Z0-9]/gi, '').toUpperCase()}-${suffix}`;
}

/** Queue number such as "B7-042" — deterministic per block, date and slot. */
export function buildQueueNumber(input: AppointmentInput, blockCode: string): string {
  const seed = `${blockCode}|${input.visitDate}|${input.timeSlot}|${normalizeVietnamesePhone(input.patientPhone)}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  const number = (hash % 90) + 10;
  return `${blockCode.toUpperCase()}-${String(number).padStart(3, '0')}`;
}

export function formatVietnameseDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export interface AppointmentTicketLike {
  code: string;
  queueNumber: string;
  blockCode: string;
  blockName: string;
  gateName: string;
  date: string;
  slot: string;
  name: string;
  idLabel?: string;
}

const ICS_TIME_RANGES: Record<string, { start: [number, number]; end: [number, number] }> = {
  '07:30 – 08:30': { start: [7, 30], end: [8, 30] },
  '08:30 – 10:00': { start: [8, 30], end: [10, 0] },
  '10:00 – 11:30': { start: [10, 0], end: [11, 30] },
  '13:30 – 15:00': { start: [13, 30], end: [15, 0] },
  '15:00 – 16:30': { start: [15, 0], end: [16, 30] },
};

function icsStamp(isoDate: string, hour: number, minute: number): string {
  // Asia/Bangkok is UTC+7 with no DST; the explicit offset makes the parser
  // produce the correct UTC instant, which toISOString() then renders for ICS.
  const local = new Date(`${isoDate}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+07:00`);
  if (Number.isNaN(local.getTime())) return '';
  return `${local.toISOString().replace(/[-:]/g, '').split('.')[0]}Z`;
}

function escapeIcsText(text: string): string {
  return (text || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/**
 * Build a calendar file so patients can add the appointment to Google Calendar,
 * Apple Calendar or Zalo on their phone.
 */
export function buildAppointmentIcs(
  ticket: AppointmentTicketLike,
  options: { location?: string; createdAt?: Date } = {},
): string {
  const range = ICS_TIME_RANGES[ticket.slot] ?? ICS_TIME_RANGES['07:30 – 08:30'];
  const dtStart = icsStamp(ticket.date, range.start[0], range.start[1]);
  const dtEnd = icsStamp(ticket.date, range.end[0], range.end[1]);
  const now = (options.createdAt ?? new Date()).toISOString().replace(/[-:]/g, '').split('.')[0];

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BenhVienHB//Phieu hen kham benh//VI',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${ticket.code}@benhviendakhoatinhhoabinh.vn`,
    `DTSTAMP:${now}Z`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(`Khám bệnh tại ${ticket.blockName} (${ticket.blockCode})`)}`,
    `DESCRIPTION:${escapeIcsText(
      `Phiếu hẹn ${ticket.code} · Số thứ tự ${ticket.queueNumber} · Người khám ${ticket.name} · Vào ${ticket.gateName}`,
    )}`,
    `LOCATION:${escapeIcsText(options.location ?? 'Bệnh viện Đa khoa Hòa Bình, Đường Cù Chính Lan')}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT120M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText('Còn 2 giờ tới giờ hẹn khám. Nhớ mang CCCD/VNeID hoặc thẻ BHYT.')}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.join('\r\n')}\r\n`;
}

/**
 * Deterministic pseudo-QR matrix: a 25x25 boolean grid derived from the ticket
 * code with the three mandatory finder patterns. It is a visual fallback that
 * works fully offline (no external QR service, no canvas), clearly labelled in
 * the UI as a reference code.
 */
export function buildTicketMatrix(ticketCode: string, size = 25): boolean[][] {
  const grid: boolean[][] = Array.from({ length: size }, () => Array.from({ length: size }, () => false));

  const drawFinder = (originX: number, originY: number) => {
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 7; x++) {
        const isBorder = x === 0 || y === 0 || x === 6 || y === 6;
        const isCore = x >= 2 && x <= 4 && y >= 2 && y <= 4;
        if (originY + y < size && originX + x < size) {
          grid[originY + y][originX + x] = isBorder || isCore;
        }
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(size - 7, 0);
  drawFinder(0, size - 7);

  let hash = 0x811c9dc5;
  for (let i = 0; i < ticketCode.length; i++) {
    hash ^= ticketCode.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }

  const inFinder = (x: number, y: number) =>
    (x < 8 && y < 8) || (x >= size - 8 && y < 8) || (x < 8 && y >= size - 8);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (inFinder(x, y)) continue;
      hash ^= hash << 13;
      hash ^= hash >>> 17;
      hash ^= hash << 5;
      hash >>>= 0;
      grid[y][x] = (hash & 7) < 4;
    }
  }
  return grid;
}

/** Convert the matrix into an SVG path so it renders without any canvas. */
export function buildTicketQrPath(ticketCode: string, size = 25, moduleSize = 4): string {
  const grid = buildTicketMatrix(ticketCode, size);
  const parts: string[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (grid[y][x]) {
        parts.push(`M${x * moduleSize} ${y * moduleSize}h${moduleSize}v${moduleSize}h-${moduleSize}z`);
      }
    }
  }
  return parts.join('');
}

/** Recommended gate for a destination block, honouring the block's preferred gate. */
export function describeGateForEmergency(blockId: string, preferredGate: GateId): string {
  if (blockId === 'B4') return 'Cổng số 1 → rẽ trái ngay vào Nhà B4 (Khoa Hồi sức Cấp cứu 24/7)';
  if (preferredGate === 'gate2') return 'Cổng số 2 (lối xe máy, gần khu A1/B6/PKK)';
  if (preferredGate === 'gate_rear') return 'Cổng vành đai phía sau (Đường Trần Hưng Đạo)';
  return 'Cổng số 1 (lối ô tô & xe cấp cứu)';
}
