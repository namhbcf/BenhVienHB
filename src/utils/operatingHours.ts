import { getBlockById, HOSPITAL_PROFILE_2026, type HospitalBlock } from '../data/hospitalData';

/**
 * Realistic opening-hours model for each campus block.
 *
 * The old UI inferred "24/7" from a hard-coded list (B3/B4/B6) and labelled every
 * other block "Giờ hành chính 07:00–17:00 · T2–T6", which is wrong for inpatient
 * towers (B5 Ung bướu, B9 Nội khoa) and for B3 (diagnostics, not an emergency
 * department). This module centralises the rules so every screen agrees.
 */

export type ServiceMode =
  /** Continuous inpatient / emergency care */
  | 'inpatient_24_7'
  /** Laboratory, imaging, pharmacy and support services with extended hours */
  | 'diagnostic_extended'
  /** Administration and back-office, weekdays only */
  | 'office_hours'
  /** Retail / parking / logistics */
  | 'service_hours'
  /** Utility buildings (waste, water, gas) — staff only */
  | 'staff_only';

export interface BlockOperatingInfo {
  blockId: string;
  mode: ServiceMode;
  /** Short label for badges, e.g. "Nội trú 24/7" */
  badge: string;
  /** Full sentence for the building drawer */
  schedule: string;
  /** Can a patient walk in here at night? */
  open24h: boolean;
  /** Receive emergency walk-ins directly? */
  emergencyEntry: boolean;
  /** Extra note shown under the schedule when relevant */
  note?: string;
}

const INPATIENT_BLOCKS = new Set([
  'B4', // Hồi sức Cấp cứu
  'B3', // ICU 1-2 (tầng 3) — but the block is a diagnostics tower overall
  'B5', // Ung bướu 6 tầng
  'B6', // Sản – Nhi
  'B7', // Nội khoa
  'B8', // Ngoại khoa
  'B9', // Nội khoa trung tâm 7 tầng
  'B11', // Truyền nhiễm
  'B12', // Kiểm soát nhiễm khuẩn
  'B13', // Y học cổ truyền
]);

const DIAGNOSTIC_BLOCKS = new Set(['B3', 'B16', 'KD']);
const OFFICE_BLOCKS = new Set(['A1', 'A2', 'A6', 'PCCC']);
const SERVICE_BLOCKS = new Set(['PKK', 'PKC1', 'PKC2', 'PKO', 'CT', 'ST', 'TH', 'HM', 'BV', 'ĐT']);
/** Bãi giữ xe: chưa có giờ phục vụ chính thức được xác minh → không bịa khung giờ. */
const PARKING_BLOCKS = new Set(['PKK', 'PKC1', 'PKC2', 'PKO']);
const STAFF_ONLY_BLOCKS = new Set(['C14', 'TN', 'TB', 'GAS', 'TD', 'NXNT', 'XLNT']);

const OFFICE_HOURS = 'T2–T6: 07:00–11:30 & 13:30–17:00';
const PARKING_HOURS = 'Theo giờ phục vụ · hỏi bảo vệ tại cổng';
const SERVICE_HOURS = 'Theo giờ phục vụ · hỏi nhân viên tại khối';
const DIAGNOSTIC_HOURS = 'T2–T7: 07:00–17:00 · Cấp cứu xét nghiệm 24/7';

/**
 * Resolve the operating profile for a block. Unknown ids fall back to office
 * hours so the UI never renders an empty schedule.
 */
export function getBlockOperatingInfo(blockId: string): BlockOperatingInfo {
  const block: HospitalBlock | undefined = getBlockById(blockId);

  if (!block) {
    return {
      blockId,
      mode: 'office_hours',
      badge: 'Giờ hành chính',
      schedule: OFFICE_HOURS,
      open24h: false,
      emergencyEntry: false,
    };
  }

  if (blockId === 'B4') {
    return {
      blockId,
      mode: 'inpatient_24_7',
      badge: 'Cấp cứu 24/7',
      schedule: 'Cấp cứu & hồi sức: 24/7, kể cả lễ Tết',
      open24h: true,
      emergencyEntry: true,
      note: 'Vào Cổng số 1, rẽ trái ngay sau cổng. Không cần giấy chuyển tuyến khi cấp cứu.',
    };
  }

  if (DIAGNOSTIC_BLOCKS.has(blockId)) {
    return {
      blockId,
      mode: 'diagnostic_extended',
      badge: 'Cận lâm sàng',
      schedule: DIAGNOSTIC_HOURS,
      open24h: false,
      emergencyEntry: false,
      note: 'Các xét nghiệm cấp cứu vẫn trực 24/7 theo yêu cầu của bác sĩ điều trị.',
    };
  }

  if (INPATIENT_BLOCKS.has(blockId)) {
    return {
      blockId,
      mode: 'inpatient_24_7',
      badge: 'Nội trú 24/7',
      schedule: 'Nội trú trực 24/7 · Tiếp đón hành chính ' + OFFICE_HOURS,
      open24h: true,
      emergencyEntry: false,
      note: 'Ngoài giờ hành chính vui lòng liên hệ điều dưỡng trực tại khoa.',
    };
  }

  if (OFFICE_BLOCKS.has(blockId)) {
    return {
      blockId,
      mode: 'office_hours',
      badge: 'Giờ hành chính',
      schedule: OFFICE_HOURS,
      open24h: false,
      emergencyEntry: false,
    };
  }

  if (SERVICE_BLOCKS.has(blockId)) {
    return {
      blockId,
      mode: 'service_hours',
      badge: 'Giờ phục vụ',
      schedule: PARKING_BLOCKS.has(blockId) ? PARKING_HOURS : SERVICE_HOURS,
      open24h: blockId === 'BV',
      emergencyEntry: false,
      note: blockId === 'BV' ? 'Phòng bảo vệ trực 24/7 tại Cổng số 1.' : undefined,
    };
  }

  if (STAFF_ONLY_BLOCKS.has(blockId)) {
    return {
      blockId,
      mode: 'staff_only',
      badge: 'Khu kỹ thuật',
      schedule: 'Khu vận hành kỹ thuật — không tiếp đón người bệnh',
      open24h: false,
      emergencyEntry: false,
    };
  }

  return {
    blockId,
    mode: 'office_hours',
    badge: 'Giờ hành chính',
    schedule: OFFICE_HOURS,
    open24h: false,
    emergencyEntry: false,
  };
}

/**
 * Which blocks a patient may walk into outside office hours.
 * Used by the "đi khám ngoài giờ" hint and to keep the emergency card honest.
 */
export function getAfterHoursEntryBlocks(): string[] {
  return ['B4'];
}

/** Human sentence combining free-text profile hours and the per-block schedule. */
export function describeHospitalHours(): string {
  const base = HOSPITAL_PROFILE_2026.workingHours;
  return `${base} · Nội trú và cấp cứu trực 24/7`;
}
