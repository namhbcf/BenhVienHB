/**
 * Real-world 3rd/4th/5th-party clinical network, digital health ecosystem,
 * banking/insurance partners, and Open-Meteo 3D weather sync helpers
 * for Bệnh viện Đa khoa Hòa Bình (Bệnh viện Đa khoa tỉnh Hòa Bình).
 */

/**
 * Trạng thái khí quyển cho cảnh 3D.
 * - 'clear' | 'cloudy' | 'mist' | 'rain': các trạng thái nền (giữ nguyên để tương thích với
 *   chu trình chuyển thời tiết thủ công trong App.tsx và cảnh 3D hiện có).
 * - 'heavyRain' | 'thunderstorm' | 'snow': các mức thời tiết chi tiết hơn theo mã WMO
 *   (mưa to/mưa rào lớn, dông sét, tuyết rơi) để nhãn hiển thị không còn gộp chung là "mưa nhẹ".
 */
export type Weather3DEffect =
  | 'clear'
  | 'cloudy'
  | 'mist'
  | 'rain'
  | 'heavyRain'
  | 'thunderstorm'
  | 'snow';

export interface CentralHospitalPartner {
  id: string;
  name: string;
  shortName: string;
  tier: string;
  scope: string;
  specialties: string[];
  linkedBlockIds: string[];
  accent: 'sky' | 'rose' | 'emerald' | 'amber' | 'indigo';
}

export interface DigitalHealthSystem {
  id: string;
  code: string;
  name: string;
  badge: string;
  description: string;
  linkedBlockId?: string;
}

export interface EcosystemPartner {
  id: string;
  name: string;
  category: 'Thanh toán số' | 'Bảo hiểm & BHYT' | 'Định danh công dân' | 'Chăm sóc bệnh nhân';
  summary: string;
  actionLabel: string;
  url?: string;
  modalTab?: 'booking' | 'bhyt' | 'zalo' | 'vietqr';
}

export const CENTRAL_HOSPITAL_PARTNERS: CentralHospitalPartner[] = [
  {
    id: 'bach-mai',
    name: 'Bệnh viện Bạch Mai',
    shortName: 'BV Bạch Mai',
    tier: 'Hợp tác toàn diện & Bệnh viện vệ tinh',
    scope: 'Chuyển giao kỹ thuật cao, hội chẩn trực tuyến Telehealth, đào tạo bác sĩ chuyên khoa sâu.',
    specialties: ['Hồi sức tích cực', 'Đột quỵ', 'Nội tim mạch', 'Nội tiết', 'Thận nhân tạo'],
    linkedBlockIds: ['B3', 'B7', 'B9'],
    accent: 'sky',
  },
  {
    id: 'viet-duc',
    name: 'Bệnh viện Hữu nghị Việt Đức',
    shortName: 'BV Việt Đức',
    tier: 'Chỉ đạo tuyến & Phẫu thuật chuyên sâu',
    scope: 'Hỗ trợ kỹ thuật mổ nội soi, phẫu thuật chấn thương chỉnh hình, sọ não và gây mê hồi sức.',
    specialties: ['Chấn thương chỉnh hình', 'Ngoại thần kinh', 'Ngoại tổng hợp', 'Gây mê hồi sức'],
    linkedBlockIds: ['B8', 'B3'],
    accent: 'emerald',
  },
  {
    id: 'tim-ha-noi',
    name: 'Bệnh viện Tim Hà Nội',
    shortName: 'BV Tim Hà Nội',
    tier: 'Ký kết hợp tác chuyên ngành Tim mạch',
    scope: 'Triển khai can thiệp mạch vành (DSA), cấy máy tạo nhịp tim vĩnh viễn và siêu âm trong lòng mạch.',
    specialties: ['Can thiệp tim mạch', 'Điện sinh lý tim', 'Nội tim mạch'],
    linkedBlockIds: ['B7', 'B9'],
    accent: 'rose',
  },
  {
    id: 'nhi-trung-uong',
    name: 'Bệnh viện Nhi Trung ương',
    shortName: 'BV Nhi TW',
    tier: 'Bệnh viện vệ tinh Nhi khoa & Sơ sinh',
    scope: 'Đào tạo hồi sức sơ sinh, điều trị bệnh lý nhi khoa nặng và hội chẩn liên viện 24/7.',
    specialties: ['Nhi khoa', 'Hồi sức sơ sinh', 'Sản - Nhi'],
    linkedBlockIds: ['B6'],
    accent: 'amber',
  },
  {
    id: 'bv-k',
    name: 'Bệnh viện K Trung ương',
    shortName: 'BV K Trung ương',
    tier: 'Liên kết chuyên khoa Ung bướu',
    scope: 'Phác đồ hóa trị, chăm sóc giảm nhẹ, giải phẫu bệnh và phẫu thuật khối u tuyến tỉnh.',
    specialties: ['Ung bướu', 'Phẫu thuật ung bướu', 'Giải phẫu bệnh'],
    linkedBlockIds: ['B5', 'B8', 'B4'],
    accent: 'indigo',
  },
  {
    id: 'dai-hoc-y-hn',
    name: 'Bệnh viện Đại học Y Hà Nội',
    shortName: 'BV ĐH Y Hà Nội',
    tier: 'Hội chẩn từ xa Telehealth & Đào tạo',
    scope: 'Giao ban hội chẩn ca bệnh khó hàng tuần, chẩn đoán hình ảnh cộng hưởng từ & cắt lớp vi tính.',
    specialties: ['Chẩn đoán hình ảnh', 'Nội soi can thiệp', 'Đào tạo nhân lực'],
    linkedBlockIds: ['B3', 'B16'],
    accent: 'sky',
  },
];

export const DIGITAL_HEALTH_SYSTEMS: DigitalHealthSystem[] = [
  {
    id: 'emr',
    code: 'EMR',
    name: 'Bệnh án điện tử không giấy tờ',
    badge: 'Giải thưởng Chuyển đổi số Việt Nam',
    description:
      'Đơn vị tuyến tỉnh tiên phong tại Hòa Bình thay thế hoàn toàn bệnh án giấy, liên thông dữ liệu khám chữa bệnh toàn viện.',
    linkedBlockId: 'A1',
  },
  {
    id: 'his-hsm',
    code: 'HIS + HSM',
    name: 'Quản lý bệnh viện & Chữ ký số tập trung',
    badge: 'Đạt chuẩn Bộ Y tế',
    description:
      'Tiếp đón khám bệnh bằng CCCD gắn chip/VNeID, ký số hồ sơ điện tử nhanh chóng ngay tại phòng khám.',
    linkedBlockId: 'A2',
  },
  {
    id: 'lis',
    code: 'LIS 2-chiều',
    name: 'Hệ thống Xét nghiệm tự động',
    badge: 'Trả kết quả số',
    description:
      'Kết nối 2 chiều máy xét nghiệm huyết học, hóa sinh, vi sinh — đồng bộ kết quả trực tiếp tới bác sĩ điều trị.',
    linkedBlockId: 'B3',
  },
  {
    id: 'pacs',
    code: 'PACS',
    name: 'Chẩn đoán hình ảnh không in phim',
    badge: 'CT · MRI · X-Quang · DSA',
    description:
      'Lưu trữ & truyền tải hình ảnh độ phân giải cao, hỗ trợ hội chẩn từ xa trực tiếp với bệnh viện tuyến Trung ương.',
    linkedBlockId: 'B16',
  },
  {
    id: 'kiosk',
    code: 'KIOSK',
    name: 'Kiosk đăng ký & Thanh toán không tiền mặt',
    badge: 'VietQR · CCCD',
    description:
      'Lấy số thứ tự tự động tại Khoa Khám bệnh (Nhà A2) & Khám dịch vụ (Nhà A6), thanh toán viện phí bằng mã QR động.',
    linkedBlockId: 'A2',
  },
];

export const ECOSYSTEM_PARTNERS: EcosystemPartner[] = [
  {
    id: 'vneid',
    name: 'VNeID & CCCD gắn chip',
    category: 'Định danh công dân',
    summary: 'Xuất trình thẻ BHYT tích hợp trên VNeID mức 2 để đăng ký khám nhanh tại Nhà A2 & A6.',
    actionLabel: 'Đặt lịch & Check-in',
    modalTab: 'booking',
  },
  {
    id: 'vietinbank-vietqr',
    name: 'VietinBank & Viettel · VietQR',
    category: 'Thanh toán số',
    summary: 'Thanh toán viện phí không tiền mặt qua thiết bị hiển thị mã VietQR động ngay tại khoa phòng.',
    actionLabel: 'Xem mã VietQR',
    modalTab: 'vietqr',
  },
  {
    id: 'baoviet-bhyt',
    name: 'Bảo hiểm Bảo Việt & BHYT Liên thông',
    category: 'Bảo hiểm & BHYT',
    summary: 'Hỗ trợ bảo lãnh viện phí nội trú/ngoại trú và tra cứu quyền lợi BHYT trực tuyến toàn quốc.',
    actionLabel: 'Tra cứu BHYT',
    modalTab: 'bhyt',
  },
  {
    id: 'zalo-oa',
    name: 'Zalo OA & Tổng đài CSKH',
    category: 'Chăm sóc bệnh nhân',
    summary: 'Nhận số thứ tự, nhắc lịch tái khám và hỗ trợ giải đáp 24/7 qua Hotline 0353.919.595.',
    actionLabel: 'Mở hướng dẫn Zalo',
    modalTab: 'zalo',
  },
];

/**
 * Pure helper mapping WMO Open-Meteo weather codes (the subset Open-Meteo returns)
 * into 3D scene atmosphere states:
 * - 0, 1: quang đãng / ít mây → 'clear'
 * - 2, 3: mây rải rác / nhiều mây → 'cloudy'
 * - 45, 48: sương mù → 'mist'
 * - 51–55 (mưa phùn), 56–57 (mưa phùn đóng băng), 61/63 (mưa nhẹ/vừa),
 *   66–67 (mưa đóng băng), 80/81 (mưa rào nhẹ/vừa), 83–84 → 'rain'
 * - 65 (mưa to), 82 (mưa rào lớn) → 'heavyRain'
 * - 71–77 (tuyết rơi/tuyết hạt), 85/86 (mưa tuyết) → 'snow'
 * - 95 (dông sét), 96/99 (dông kèm mưa đá) → 'thunderstorm'
 * Giá trị null/không hữu hạn hoặc mã lạ được quy về 'clear' (an toàn cho giao diện).
 */
export function mapWeatherCodeTo3DEffect(weatherCode: number | null | undefined): Weather3DEffect {
  if (weatherCode == null || !Number.isFinite(weatherCode)) return 'clear';
  if (weatherCode === 45 || weatherCode === 48) return 'mist';
  if (weatherCode === 65 || weatherCode === 82) return 'heavyRain';
  if (weatherCode === 95 || weatherCode === 96 || weatherCode === 99) return 'thunderstorm';
  if ((weatherCode >= 71 && weatherCode <= 77) || weatherCode === 85 || weatherCode === 86) {
    return 'snow';
  }
  if ((weatherCode >= 51 && weatherCode <= 67) || (weatherCode >= 80 && weatherCode <= 84)) {
    return 'rain';
  }
  if (weatherCode === 2 || weatherCode === 3) return 'cloudy';
  return 'clear';
}

function getBaseWeatherEffectLabel(effect: Weather3DEffect): string {
  switch (effect) {
    case 'mist':
      return 'Sương mù thung lũng';
    case 'rain':
      return 'Mưa nhẹ Hòa Bình';
    case 'heavyRain':
      return 'Mưa lớn Hòa Bình';
    case 'thunderstorm':
      return 'Dông sét Hòa Bình';
    case 'snow':
      return 'Tuyết rơi Hòa Bình';
    case 'cloudy':
      return 'Nhiều mây dịu';
    case 'clear':
    default:
      return 'Trời quang nắng đẹp';
  }
}

/**
 * Nhãn tiếng Việt cho trạng thái thời tiết 3D.
 * Tham số `weatherCode` (WMO, tuỳ chọn) cho phép nơi gọi chỉ có hiệu ứng chung 'rain'
 * vẫn hiển thị đúng nhãn chi tiết khi mã thực tế là mưa to (65, 82), dông sét (95, 96, 99)
 * hoặc tuyết rơi (71–77, 85, 86). Không truyền mã thì giữ nguyên nhãn theo `effect`.
 */
export function getWeatherEffectLabel(
  effect: Weather3DEffect,
  weatherCode?: number | null,
): string {
  if (effect === 'rain' && weatherCode != null && Number.isFinite(weatherCode)) {
    const detailed = mapWeatherCodeTo3DEffect(weatherCode);
    if (detailed === 'heavyRain' || detailed === 'thunderstorm' || detailed === 'snow') {
      return getBaseWeatherEffectLabel(detailed);
    }
  }
  return getBaseWeatherEffectLabel(effect);
}
