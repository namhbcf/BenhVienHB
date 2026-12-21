import {
  getBlockById,
  HOSPITAL_BLOCKS,
  HOSPITAL_GATES,
  HOSPITAL_PROFILE_2026,
  type GateId,
} from '../data/hospitalData';

/**
 * Offline-first emergency guidance for Bệnh viện Đa khoa Hòa Bình.
 *
 * Emergency information must never depend on the network, the Gemini API, the
 * 3D canvas or a map tile provider, so everything here is derived synchronously
 * from the baked hospital dataset and can be unit-tested without a browser.
 */

export interface EmergencyContact {
  id: string;
  label: string;
  number: string;
  /** Digits and leading + only, ready for a tel: href */
  tel: string;
  description: string;
  /** The first contact is highlighted as the primary action */
  primary: boolean;
}

export interface EmergencyStep {
  title: string;
  detail: string;
  blockId?: string;
  gateId?: GateId;
}

export interface EmergencyGuidance {
  headline: string;
  subheadline: string;
  contacts: EmergencyContact[];
  /** Block that receives 24/7 emergency care on this campus */
  emergencyBlockId: string;
  emergencyBlockCode: string;
  emergencyBlockName: string;
  gateId: GateId;
  gateName: string;
  gateShortName: string;
  steps: EmergencyStep[];
  /** What to bring / prepare while on the way */
  preparation: string[];
  /** False only if the baked dataset ever loses the emergency block */
  dataComplete: boolean;
  disclaimer: string;
  lastVerified: string;
}

export const EMERGENCY_BLOCK_ID = 'B4';
export const EMERGENCY_GATE_ID: GateId = 'gate1';
export const NATIONAL_EMERGENCY_NUMBER = '115';

function toTelDigits(raw: string): string {
  return (raw || '').replace(/[^\d+]/g, '');
}

/**
 * Build the emergency guidance card content. Pure and deterministic.
 */
export function getEmergencyGuidance(): EmergencyGuidance {
  const block = getBlockById(EMERGENCY_BLOCK_ID);
  const gate = HOSPITAL_GATES[EMERGENCY_GATE_ID];
  const hospitalHotline = HOSPITAL_PROFILE_2026.hotline;

  const contacts: EmergencyContact[] = [
    {
      id: 'cap-cuu-115',
      label: 'Cấp cứu ngoài viện (toàn quốc)',
      number: NATIONAL_EMERGENCY_NUMBER,
      tel: NATIONAL_EMERGENCY_NUMBER,
      description:
        'Gọi ngay khi bệnh nhân nguy kịch, khó thở, đau ngực dữ dội, co giật, chấn thương nặng hoặc hôn mê.',
      primary: true,
    },
    {
      id: 'tong-dai-benh-vien',
      label: 'Tổng đài Bệnh viện Đa khoa Hòa Bình',
      number: hospitalHotline,
      tel: toTelDigits(hospitalHotline),
      description:
        'Hỏi trực tiếp khoa trực, hướng dẫn chuẩn bị hồ sơ và xác nhận khả năng tiếp nhận trước khi di chuyển.',
      primary: false,
    },
  ];

  const steps: EmergencyStep[] = [
    {
      title: 'Vào bằng Cổng số 1 trên Đường Cù Chính Lan',
      detail:
        'Cổng số 1 là lối dành cho ô tô và xe cấp cứu, đi thẳng qua điểm mở dải phân cách trước mặt tiền bệnh viện. Xe cấp cứu được ưu tiên vào trước.',
      gateId: 'gate1',
      blockId: 'B4',
    },
    {
      title: 'Rẽ trái ngay sau cổng tới Nhà B4',
      detail:
        'Khoa Hồi sức Cấp cứu nằm ở Nhà B4, tầng 1 — cách cổng khoảng 70 m, có biển chỉ dẫn và khu đỗ xe cấp cứu ngay trước sảnh.',
      blockId: 'B4',
    },
    {
      title: 'Xuất trình giấy tờ tùy thân nếu có',
      detail:
        'CCCD gắn chip / VNeID hoặc thẻ BHYT giúp tiếp nhận nhanh hơn, nhưng cấp cứu luôn được xử lý trước, kể cả khi chưa có giấy tờ hoặc chưa có giấy chuyển tuyến.',
      blockId: 'B4',
    },
  ];

  const preparation = [
    'Gọi 115 trước nếu bệnh nhân không thể tự di chuyển hoặc đang nguy kịch.',
    'Mang theo đơn thuốc đang dùng, kết quả xét nghiệm/phim chụp gần nhất nếu có.',
    'Ghi lại thời điểm khởi phát triệu chứng — rất quan trọng với đột quỵ và nhồi máu cơ tim.',
    'Không tự ý cho bệnh nhân ăn uống khi nghi ngờ đột quỵ hoặc cần can thiệp phẫu thuật.',
  ];

  return {
    headline: 'Cấp cứu 24/7 tại Nhà B4',
    subheadline: `Vào ${gate.shortName} · ${gate.vehicleLabel}`,
    contacts,
    emergencyBlockId: EMERGENCY_BLOCK_ID,
    emergencyBlockCode: block?.code ?? EMERGENCY_BLOCK_ID,
    emergencyBlockName: block?.name ?? 'Nhà B4 · Khoa Hồi sức Cấp cứu 24/7',
    gateId: EMERGENCY_GATE_ID,
    gateName: gate.name,
    gateShortName: gate.shortName,
    steps,
    preparation,
    dataComplete: Boolean(block) && block?.category === 'clinical',
    disclaimer:
      'Thông tin định vị và số điện thoại dùng để hỗ trợ di chuyển. Trong tình huống nguy kịch, hãy gọi 115 ngay — không chờ phản hồi trên ứng dụng.',
    lastVerified: HOSPITAL_PROFILE_2026.updatedLabel,
  };
}

/**
 * True when the guidance still points at a real clinical block and gate.
 * Guards the UI against a future dataset edit that removes B4.
 */
export function isEmergencyGuidanceComplete(guidance: EmergencyGuidance): boolean {
  const block = getBlockById(guidance.emergencyBlockId);
  const gate = HOSPITAL_GATES[guidance.gateId];
  return Boolean(block && gate && guidance.contacts.length > 0);
}

/** Quick lookup of all blocks that host 24/7 care, used for cross-checking data edits. */
export function getTwentyFourSevenBlocks(): string[] {
  return HOSPITAL_BLOCKS.filter((b) => b.id === 'B4').map((b) => b.id);
}
