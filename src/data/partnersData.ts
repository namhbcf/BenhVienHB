/**
 * Open-Meteo weather → 3D scene helpers for Bệnh viện Đa khoa Hòa Bình.
 *
 * Tệp này chỉ còn các hàm thời tiết thuần (không gọi mạng). Các danh sách
 * đối tác / y tế số / ngân hàng–bảo hiểm chưa kiểm chứng đã được gỡ bỏ
 * (xem docs/research/06-ai-and-realism-audit.md §3.3).
 */

export type Weather3DEffect =
  | 'clear'
  | 'cloudy'
  | 'mist'
  | 'rain'
  | 'heavyRain'
  | 'thunderstorm'
  | 'snow';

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
