import { useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  MessageCircle,
  Navigation,
  Phone,
  QrCode,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  getBlockById,
  HOSPITAL_BLOCKS,
  HOSPITAL_GATES,
  HOSPITAL_PROFILE_2026,
} from '../data/hospitalData';

export type DigitalHealthTab = 'booking' | 'bhyt' | 'zalo' | 'vietqr';

interface DigitalHealthModalProps {
  open: boolean;
  initialTab?: DigitalHealthTab;
  initialBlockId?: string | null;
  onClose: () => void;
  onRouteToBlock: (blockId: string) => void;
}

const BOOKABLE_BLOCKS = HOSPITAL_BLOCKS.filter((b) => b.category === 'clinical');

const VIETQR_PACKAGES = [
  { id: 'kham-bhyt', label: 'Khám bệnh BHYT (đồng chi trả)', amount: '38.700 đ', counter: 'Quầy Kiosk · Nhà A2' },
  { id: 'kham-yc', label: 'Khám theo yêu cầu (Chuyên gia)', amount: '150.000 đ', counter: 'Khoa Khám dịch vụ · Nhà A6' },
  { id: 'xet-nghiem', label: 'Gói Xét nghiệm Sinh hóa cơ bản', amount: '295.000 đ', counter: 'Tầng 2 · Nhà B3' },
  { id: 'mri-ct', label: 'Chẩn đoán hình ảnh CT / MRI', amount: '1.250.000 đ', counter: 'Khu Cộng hưởng từ · Nhà B16' },
];

export function DigitalHealthModal({
  open,
  initialTab = 'booking',
  initialBlockId,
  onClose,
  onRouteToBlock,
}: DigitalHealthModalProps) {
  const [tab, setTab] = useState<DigitalHealthTab>(initialTab);
  const [selectedBlockId, setSelectedBlockId] = useState<string>('A2');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [idMode, setIdMode] = useState<'vneid' | 'bhyt'>('vneid');
  const [visitDate, setVisitDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [timeSlot, setTimeSlot] = useState('07:30 – 08:30');
  const [ticket, setTicket] = useState<{
    code: string;
    queueNumber: string;
    blockId: string;
    blockCode: string;
    blockName: string;
    gateName: string;
    date: string;
    slot: string;
    idLabel: string;
    name: string;
  } | null>(null);
  const [selectedQrPkg, setSelectedQrPkg] = useState(VIETQR_PACKAGES[0].id);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    if (initialBlockId && BOOKABLE_BLOCKS.some((b) => b.id === initialBlockId)) {
      setSelectedBlockId(initialBlockId);
    } else if (initialBlockId) {
      setSelectedBlockId('A2');
    }
    setTicket(null);
  }, [open, initialTab, initialBlockId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const activeBlock = useMemo(
    () => getBlockById(selectedBlockId) ?? BOOKABLE_BLOCKS[0],
    [selectedBlockId],
  );

  const activeQrPkg = useMemo(
    () => VIETQR_PACKAGES.find((p) => p.id === selectedQrPkg) ?? VIETQR_PACKAGES[0],
    [selectedQrPkg],
  );

  if (!open) return null;

  const handleSubmitBooking = (e: React.FormEvent) => {
    e.preventDefault();
    const block = activeBlock;
    const gate = HOSPITAL_GATES[block.preferredGate];
    const seedNum = (block.code.charCodeAt(0) * 17 + visitDate.charCodeAt(visitDate.length - 1) * 7) % 89 + 10;
    const queue = `${block.code}-0${seedNum}`;
    const code = `HB2026-${block.code}${seedNum}`;
    setTicket({
      code,
      queueNumber: queue,
      blockId: block.id,
      blockCode: block.code,
      blockName: block.name,
      gateName: gate.shortName,
      date: visitDate,
      slot: timeSlot,
      idLabel: idMode === 'vneid' ? 'CCCD gắn chip / VNeID Mức 2' : 'Thẻ BHYT / VssID',
      name: patientName.trim() || 'Bệnh nhân đăng ký trực tuyến',
    });
  };

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tiện ích Y tế số & Đặt lịch khám Bệnh viện Đa khoa Hòa Bình"
      className="fixed inset-0 z-[1060] flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/60 dark:border-slate-700/80 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 px-5 py-4">
          <div>
            <div className="text-xs font-semibold text-sky-700 dark:text-sky-400">
              Hệ sinh thái Y tế số · EMR Bệnh án điện tử · Bên thứ 5
            </div>
            <h2 className="mt-0.5 text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              Tiện ích Bệnh nhân & Thanh toán không tiền mặt
            </h2>
          </div>
          <button
            type="button"
            aria-label="Đóng cửa sổ tiện ích bệnh nhân"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-1 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 px-5 py-2">
          {(
            [
              { id: 'booking', label: 'Đặt lịch & VNeID', Icon: CalendarCheck2 },
              { id: 'bhyt', label: 'Tra cứu BHYT', Icon: ShieldCheck },
              { id: 'zalo', label: 'Zalo OA & CSKH', Icon: MessageCircle },
              { id: 'vietqr', label: 'VietQR / VietinBank', Icon: QrCode },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                tab === id
                  ? 'bg-slate-900 dark:bg-sky-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="hb-scroll flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {tab === 'booking' && (
            <>
              {!ticket ? (
                <form onSubmit={handleSubmitBooking} className="space-y-3.5">
                  <div className="rounded-xl border border-sky-200/80 dark:border-sky-900/70 bg-sky-50/70 dark:bg-sky-950/40 p-3 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                    <span className="font-bold text-sky-900 dark:text-sky-300">Tiếp đón thông minh VNeID / CCCD: </span>
                    Tạo phiếu hẹn trước để quét mã tại Kiosk tự động ở Khoa Khám bệnh (Nhà A2) hoặc Khoa Khám dịch vụ (Nhà A6), đồng bộ trực tiếp với bản đồ đường vào 3D.
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Khối nhà / Chuyên khoa dự kiến
                      </label>
                      <select
                        value={selectedBlockId}
                        onChange={(e) => setSelectedBlockId(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 focus:border-sky-600 focus:outline-none"
                      >
                        {BOOKABLE_BLOCKS.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.code} — {b.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Hình thức định danh tiếp đón
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setIdMode('vneid')}
                          className={`rounded-xl border py-2 text-xs font-semibold transition-colors ${
                            idMode === 'vneid'
                              ? 'border-sky-700 bg-sky-700 text-white'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          VNeID / CCCD
                        </button>
                        <button
                          type="button"
                          onClick={() => setIdMode('bhyt')}
                          className={`rounded-xl border py-2 text-xs font-semibold transition-colors ${
                            idMode === 'bhyt'
                              ? 'border-emerald-700 bg-emerald-700 text-white'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          BHYT / VssID
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Họ và tên người khám
                      </label>
                      <input
                        type="text"
                        value={patientName}
                        onChange={(e) => setPatientName(e.target.value)}
                        placeholder="VD: Nguyễn Văn An"
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Số điện thoại nhận Zalo / SMS
                      </label>
                      <input
                        type="tel"
                        value={patientPhone}
                        onChange={(e) => setPatientPhone(e.target.value)}
                        placeholder="VD: 0912 345 678"
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Ngày khám dự kiến
                      </label>
                      <input
                        type="date"
                        value={visitDate}
                        onChange={(e) => setVisitDate(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-sky-600 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Khung giờ ưu tiên
                      </label>
                      <select
                        value={timeSlot}
                        onChange={(e) => setTimeSlot(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 focus:border-sky-600 focus:outline-none"
                      >
                        <option value="07:30 – 08:30">07:30 – 08:30 (Sáng sớm)</option>
                        <option value="08:30 – 10:00">08:30 – 10:00 (Buổi sáng)</option>
                        <option value="13:30 – 15:00">13:30 – 15:00 (Đầu giờ chiều)</option>
                        <option value="15:00 – 16:30">15:00 – 16:30 (Cuối chiều)</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Cần hỗ trợ đặt lịch qua tổng đài? Gọi{' '}
                      <a
                        href={`tel:${HOSPITAL_PROFILE_2026.hotline.replace(/\./g, '')}`}
                        className="font-bold text-slate-900 dark:text-white hover:underline"
                      >
                        {HOSPITAL_PROFILE_2026.hotline}
                      </a>
                    </div>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-sky-700 px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-sky-800"
                    >
                      <CalendarCheck2 className="h-3.5 w-3.5" />
                      Tạo phiếu hẹn khám điện tử
                    </button>
                  </div>
                </form>
              ) : (
                <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/35 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <div>
                        <div className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
                          Đã tạo Phiếu hẹn khám điện tử dự kiến
                        </div>
                        <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                          Quét mã tại Kiosk hoặc xuất trình {ticket.idLabel} khi đến quầy
                        </div>
                      </div>
                    </div>
                    <span className="rounded-lg bg-slate-900 dark:bg-emerald-600 px-2.5 py-1 font-mono text-xs font-bold text-white tabular-nums">
                      {ticket.queueNumber}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-3 text-xs">
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Người khám</div>
                      <div className="font-bold text-slate-900 dark:text-white">{ticket.name}</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Mã hồ sơ</div>
                      <div className="font-mono font-bold text-sky-700 dark:text-sky-400">{ticket.code}</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Điểm tiếp đón</div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        {ticket.blockCode} · {ticket.blockName}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Thời gian & Cổng vào</div>
                      <div className="font-semibold text-slate-900 dark:text-white tabular-nums">
                        {ticket.date} ({ticket.slot}) · {ticket.gateName}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onRouteToBlock(ticket.blockId);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-sky-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 dark:hover:bg-sky-700"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      Dẫn đường 3D tới {ticket.blockCode} ngay
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(
                          'ticket',
                          `Phiếu hẹn BVĐK Hòa Bình | Mã: ${ticket.code} | STT: ${ticket.queueNumber} | Khối: ${ticket.blockCode} (${ticket.gateName}) | ${ticket.date} ${ticket.slot}`,
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {copiedKey === 'ticket' ? 'Đã sao chép!' : 'Sao chép phiếu'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTicket(null)}
                      className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline px-2 py-2"
                    >
                      Đặt lại lịch khác
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'bhyt' && (
            <div className="space-y-3.5">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3.5 space-y-2 text-xs">
                <div className="font-bold text-slate-900 dark:text-white">
                  Tra cứu giá trị sử dụng thẻ BHYT & Bảo lãnh viện phí Bảo Việt
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  Bệnh viện Đa khoa Hòa Bình tiếp nhận khám chữa bệnh BHYT liên thông toàn quốc bằng <strong>CCCD gắn chip</strong>, ứng dụng <strong>VNeID mức 2</strong>, <strong>VssID</strong> và hỗ trợ bảo lãnh trực tiếp cho khách hàng <strong>Bảo hiểm Bảo Việt</strong>.
                </p>
                <ul className="space-y-1.5 pt-1 text-slate-700 dark:text-slate-200">
                  <li>1. Chuẩn bị mã số BHXH (10 chữ số) hoặc CCCD gắn chip còn hiệu lực.</li>
                  <li>2. Khám BHYT thông thường đi thẳng vào <strong>Nhà A2 (Khoa Khám bệnh)</strong> qua Cổng số 1.</li>
                  <li>3. Cấp cứu 24/7 (không cần giấy chuyển tuyến) rẽ trái ngay Cổng 1 vào <strong>Nhà B4</strong>.</li>
                </ul>
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href="https://baohiemxahoi.gov.vn/tracuu/Pages/tra-cuu-thoi-han-su-dung-the-bhyt.aspx"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-800"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Mở Cổng tra cứu BHYT (BHXH Việt Nam)
                </a>
                <button
                  type="button"
                  onClick={() => {
                    onRouteToBlock('A2');
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700"
                >
                  <Navigation className="h-3.5 w-3.5 text-sky-600" />
                  Dẫn đường 3D tới quầy BHYT (Nhà A2)
                </button>
              </div>
            </div>
          )}

          {tab === 'zalo' && (
            <div className="space-y-3.5">
              <div className="rounded-xl border border-sky-200 dark:border-sky-900/70 bg-sky-50/70 dark:bg-sky-950/35 p-4 space-y-2 text-xs">
                <div className="font-bold text-sky-950 dark:text-sky-200">
                  Kênh Chăm sóc Khách hàng & Nhận kết quả số (Zalo OA / Hotline)
                </div>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                  Kết nối Phòng Công tác Xã hội (Tầng 1 · Nhà A1) và Tổng đài hướng dẫn bệnh nhân để nhận số thứ tự, tra cứu lịch trực chuyên gia từ BV Bạch Mai / Việt Đức / Tim Hà Nội và nhận thông báo kết quả xét nghiệm LIS.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                  <a
                    href={`tel:${HOSPITAL_PROFILE_2026.hotline.replace(/\./g, '')}`}
                    className="flex items-center justify-between rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 p-3 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
                  >
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Tổng đài CSKH 24/7</div>
                      <div className="font-mono text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {HOSPITAL_PROFILE_2026.hotline}
                      </div>
                    </div>
                    <Phone className="h-4 w-4 text-emerald-600" />
                  </a>
                  <a
                    href={HOSPITAL_PROFILE_2026.website}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-xl border border-sky-200 dark:border-sky-800 bg-white dark:bg-slate-900 p-3 hover:bg-sky-50 dark:hover:bg-sky-950/40 transition-colors"
                  >
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Cổng thông tin điện tử</div>
                      <div className="text-xs font-bold text-sky-700 dark:text-sky-400">
                        benhviendakhoatinhhoabinh.vn
                      </div>
                    </div>
                    <ExternalLink className="h-4 w-4 text-sky-600" />
                  </a>
                </div>
              </div>
            </div>
          )}

          {tab === 'vietqr' && (
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px] gap-4 items-start">
              <div className="space-y-3">
                <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Bệnh viện phối hợp cùng <strong>VietinBank</strong> và <strong>Viettel</strong> triển khai thiết bị hiển thị mã <strong>VietQR động</strong> tại các quầy thu viện phí (Nhà A2, A6, B3) giúp thanh toán không tiền mặt trong 5 giây.
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Chọn hạng mục tham khảo quy trình quét mã tại quầy:
                  </div>
                  {VIETQR_PACKAGES.map((pkg) => (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => setSelectedQrPkg(pkg.id)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                        selectedQrPkg === pkg.id
                          ? 'border-sky-600 bg-sky-50/90 dark:bg-sky-950/60 text-slate-900 dark:text-white'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="font-semibold truncate">{pkg.label}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{pkg.counter}</div>
                      </div>
                      <span className="font-mono font-bold text-sky-700 dark:text-sky-400 whitespace-nowrap tabular-nums">
                        {pkg.amount}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Crisp local SVG VietQR preview card (zero broken external image risk) */}
              <div className="flex flex-col items-center rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-3.5 text-center shadow-xs">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-sky-700 dark:text-sky-400">
                  <CreditCard className="h-3.5 w-3.5" />
                  VietQR · VietinBank
                </div>
                <svg
                  viewBox="0 0 120 120"
                  className="mt-2.5 h-36 w-36 rounded-lg bg-white p-2 border border-slate-200"
                  aria-label="Minh họa mã VietQR thanh toán viện phí tại quầy"
                >
                  <rect width="120" height="120" fill="#ffffff" />
                  {/* Finder squares */}
                  <rect x="8" y="8" width="28" height="28" fill="#0f172a" />
                  <rect x="13" y="13" width="18" height="18" fill="#ffffff" />
                  <rect x="17" y="17" width="10" height="10" fill="#0284c7" />
                  <rect x="84" y="8" width="28" height="28" fill="#0f172a" />
                  <rect x="89" y="13" width="18" height="18" fill="#ffffff" />
                  <rect x="93" y="17" width="10" height="10" fill="#0284c7" />
                  <rect x="8" y="84" width="28" height="28" fill="#0f172a" />
                  <rect x="13" y="89" width="18" height="18" fill="#ffffff" />
                  <rect x="17" y="93" width="10" height="10" fill="#dc2626" />
                  {/* Deterministic matrix modules */}
                  {[
                    [44, 12], [52, 12], [68, 12], [44, 20], [60, 20], [72, 20],
                    [48, 28], [64, 28], [12, 44], [24, 44], [40, 44], [56, 44], [76, 44], [92, 44], [104, 44],
                    [16, 54], [32, 54], [48, 54], [72, 54], [88, 54], [100, 54],
                    [12, 66], [28, 66], [44, 66], [64, 66], [80, 66], [96, 66],
                    [44, 80], [56, 80], [76, 80], [92, 80], [104, 80],
                    [48, 92], [68, 92], [84, 92], [100, 92],
                    [44, 104], [60, 104], [76, 104], [96, 104],
                  ].map(([x, y], idx) => (
                    <rect key={idx} x={x} y={y} width="7" height="7" rx="1" fill="#0f172a" />
                  ))}
                  <rect x="52" y="52" width="16" height="16" rx="3" fill="#dc2626" />
                  <rect x="58" y="55" width="4" height="10" fill="#ffffff" />
                  <rect x="55" y="58" width="10" height="4" fill="#ffffff" />
                </svg>
                <div className="mt-2 font-mono text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                  {activeQrPkg.amount}
                </div>
                <div className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                  Mã QR động in trực tiếp trên màn hình quầy thu phí BVĐK Hòa Bình
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
