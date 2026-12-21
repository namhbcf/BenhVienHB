import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck2,
  CalendarPlus,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Info,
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
import {
  APPOINTMENT_TIME_SLOTS,
  addDaysIsoDate,
  buildAppointmentCode,
  buildAppointmentIcs,
  buildQueueNumber,
  buildTicketQrPath,
  formatVietnameseDate,
  todayIsoDate,
  validateAppointment,
  type AppointmentInput,
} from '../utils/appointment';

export type DigitalHealthTab = 'booking' | 'bhyt' | 'zalo' | 'vietqr';

interface DigitalHealthModalProps {
  open: boolean;
  initialTab?: DigitalHealthTab;
  initialBlockId?: string | null;
  onClose: () => void;
  onRouteToBlock: (blockId: string) => void;
}

const BOOKABLE_BLOCKS = HOSPITAL_BLOCKS.filter((b) => b.category === 'clinical');

const STORAGE_KEY = 'benhvienhb.appointments.v1';

/**
 * Reference price list — kept explicitly labelled as illustrative because the
 * page cannot verify real hospital tariffs.
 */
const VIETQR_PACKAGES = [
  { id: 'kham-bhyt', label: 'Khám bệnh BHYT (đồng chi trả)', amount: '38.700 đ', counter: 'Quầy Kiosk · Nhà A2' },
  { id: 'kham-yc', label: 'Khám theo yêu cầu (Chuyên gia)', amount: '150.000 đ', counter: 'Khoa Khám dịch vụ · Nhà A6' },
  { id: 'xet-nghiem', label: 'Gói Xét nghiệm Sinh hóa cơ bản', amount: '295.000 đ', counter: 'Tầng 2 · Nhà B3' },
  { id: 'mri-ct', label: 'Chẩn đoán hình ảnh CT / MRI', amount: '1.250.000 đ', counter: 'Khu Cộng hưởng từ · Nhà B16' },
];

interface StoredTicket {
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
  createdAt: string;
}

function readStoredTickets(): StoredTicket[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredTicket =>
        Boolean(item) && typeof item.code === 'string' && typeof item.date === 'string',
    );
  } catch {
    return [];
  }
}

function writeStoredTicket(ticket: StoredTicket): void {
  try {
    const existing = readStoredTickets().filter((t) => t.code !== ticket.code);
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([ticket, ...existing].slice(0, 10)),
    );
  } catch {
    // Storage can be disabled (private mode) — the ticket still works in-session.
  }
}

function downloadTextFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const FIELD_LABEL_CLASS = 'mb-1.5 block text-[13px] font-semibold leading-snug text-[var(--hb-ink)]';
const FIELD_INPUT_CLASS = 'hb-input min-h-12 px-3 py-2.5 text-[15px] leading-snug';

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
  const [visitDate, setVisitDate] = useState(() => addDaysIsoDate(todayIsoDate(), 1));
  const [timeSlot, setTimeSlot] = useState<string>(APPOINTMENT_TIME_SLOTS[0]);
  const [submitted, setSubmitted] = useState(false);
  const [ticket, setTicket] = useState<StoredTicket | null>(null);
  const [storedTickets, setStoredTickets] = useState<StoredTicket[]>([]);
  const [selectedQrPkg, setSelectedQrPkg] = useState(VIETQR_PACKAGES[0].id);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  const today = todayIsoDate();
  const maxDate = addDaysIsoDate(today, 60);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    if (initialBlockId && BOOKABLE_BLOCKS.some((b) => b.id === initialBlockId)) {
      setSelectedBlockId(initialBlockId);
    } else if (initialBlockId) {
      setSelectedBlockId('A2');
    }
    setTicket(null);
    setSubmitted(false);
    setStoredTickets(readStoredTickets());
    setVisitDate(addDaysIsoDate(todayIsoDate(), 1));
  }, [open, initialTab, initialBlockId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    const timer = window.setTimeout(() => closeButtonRef.current?.focus(), 30);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(timer);
    };
  }, [open, onClose]);

  const activeBlock = useMemo(
    () => getBlockById(selectedBlockId) ?? BOOKABLE_BLOCKS[0],
    [selectedBlockId],
  );

  const activeQrPkg = useMemo(
    () => VIETQR_PACKAGES.find((p) => p.id === selectedQrPkg) ?? VIETQR_PACKAGES[0],
    [selectedQrPkg],
  );

  const formInput: AppointmentInput = useMemo(
    () => ({
      patientName,
      patientPhone,
      blockId: selectedBlockId,
      visitDate,
      timeSlot,
      idMode,
    }),
    [patientName, patientPhone, selectedBlockId, visitDate, timeSlot, idMode],
  );

  const validation = useMemo(
    () => validateAppointment(formInput, new Date()),
    [formInput],
  );

  if (!open) return null;

  const showError = (field: keyof typeof validation.errors) =>
    submitted ? validation.errors[field] : undefined;

  const handleSubmitBooking = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!validation.ok) return;

    const block = activeBlock;
    const gate = HOSPITAL_GATES[block.preferredGate];
    const nextTicket: StoredTicket = {
      code: buildAppointmentCode(formInput, block.code),
      queueNumber: buildQueueNumber(formInput, block.code),
      blockId: block.id,
      blockCode: block.code,
      blockName: block.name,
      gateName: gate.shortName,
      date: visitDate,
      slot: timeSlot,
      idLabel: idMode === 'vneid' ? 'CCCD gắn chip / VNeID Mức 2' : 'Thẻ BHYT / VssID',
      name: patientName.trim(),
      createdAt: new Date().toISOString(),
    };
    writeStoredTicket(nextTicket);
    setStoredTickets(readStoredTickets());
    setTicket(nextTicket);
    setCopyError(null);
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      if (!navigator.clipboard) throw new Error('clipboard-unavailable');
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setCopyError(null);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setCopyError('Trình duyệt chặn sao chép. Vui lòng bôi đen nội dung phiếu và sao chép thủ công.');
    }
  };

  const handleDownloadIcs = (t: StoredTicket) => {
    const ics = buildAppointmentIcs(
      {
        code: t.code,
        queueNumber: t.queueNumber,
        blockCode: t.blockCode,
        blockName: t.blockName,
        gateName: t.gateName,
        date: t.date,
        slot: t.slot,
        name: t.name,
        idLabel: t.idLabel,
      },
      { location: `${HOSPITAL_PROFILE_2026.officialName}, ${HOSPITAL_PROFILE_2026.address2026}` },
    );
    downloadTextFile(`phieu-hen-${t.blockCode}-${t.date}.ics`, ics, 'text/calendar');
  };

  const ticketText = (t: StoredTicket) =>
    [
      'PHIẾU CHUẨN BỊ ĐI KHÁM (mô phỏng) — Bệnh viện Đa khoa Hòa Bình',
      `Mã phiếu: ${t.code} | Số thứ tự dự kiến: ${t.queueNumber}`,
      `Người khám: ${t.name} | Định danh: ${t.idLabel}`,
      `Khối: ${t.blockCode} (${t.blockName}) | Cổng vào: ${t.gateName}`,
      `Thời gian dự kiến: ${formatVietnameseDate(t.date)} · ${t.slot}`,
      `Tổng đài xác nhận: ${HOSPITAL_PROFILE_2026.hotline}`,
      'Lưu ý: phiếu này chỉ giúp chuẩn bị và dẫn đường, KHÔNG phải lịch hẹn đã được bệnh viện xác nhận.',
    ].join('\n');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="digital-health-title"
      className="fixed inset-0 z-[1060] flex items-center justify-center bg-[rgba(8,20,17,0.64)] p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="hb-sheet flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden border-t-[3px] border-t-[var(--hb-brand)] sm:max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ===== Đầu trang ===== */}
        <div className="flex shrink-0 items-start justify-between gap-3 px-4 pb-3.5 pt-4 sm:px-6 sm:pb-4 sm:pt-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="font-mono text-[11px] font-bold tracking-[0.16em] text-[var(--hb-accent)]">MỤC 02</span>
              <span className="h-px w-5 bg-[var(--hb-line-strong)]" aria-hidden="true" />
              <span className="hb-eyebrow text-[11px] leading-snug text-[var(--hb-ink-soft)]">
                Tiện ích chuẩn bị đi khám · BHYT · Thanh toán
              </span>
            </div>
            <h2
              id="digital-health-title"
              className="hb-title mt-2 text-[23px] leading-[1.15] sm:text-[28px]"
            >
              Chuẩn bị đi khám &amp; Tiện ích bệnh nhân
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Đóng cửa sổ tiện ích bệnh nhân"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[3px] border border-[var(--hb-line-strong)] text-[var(--hb-ink-soft)] transition-colors hover:bg-[var(--hb-surface-2)] hover:text-[var(--hb-ink)]"
          >
            <X className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>

        {/* ===== Các tab ===== */}
        <div
          role="tablist"
          aria-label="Các tab tiện ích"
          className="hb-scroll flex shrink-0 items-center overflow-x-auto border-y border-[var(--hb-line)] bg-[var(--hb-surface-2)] px-4 sm:px-6"
        >
          {(
            [
              { id: 'booking', label: 'Chuẩn bị đi khám', Icon: CalendarCheck2 },
              { id: 'bhyt', label: 'Tra cứu BHYT', Icon: ShieldCheck },
              { id: 'zalo', label: 'Liên hệ & CSKH', Icon: MessageCircle },
              { id: 'vietqr', label: 'VietQR (minh họa)', Icon: QrCode },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              aria-controls={`panel-${id}`}
              id={`tab-${id}`}
              onClick={() => setTab(id)}
              className="hb-tab min-h-11 shrink-0 gap-1.5 px-1 text-[13px] last:mr-0"
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        <div
          id={`panel-${tab}`}
          role="tabpanel"
          aria-labelledby={`tab-${tab}`}
          className="hb-scroll hb-selectable flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5"
        >
          {tab === 'booking' && (
            <>
              <div className="hb-notice hb-notice-gold flex items-start gap-2.5 text-[13px] leading-relaxed">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--hb-gold)]" aria-hidden="true" />
                <div>
                  <strong className="font-semibold">Đây là phiếu chuẩn bị và dẫn đường, không phải lịch hẹn đã xác nhận.</strong>{' '}
                  Trang web chưa kết nối hệ thống đặt khám của bệnh viện. Vui lòng gọi{' '}
                  <a
                    href={`tel:${HOSPITAL_PROFILE_2026.hotline.replace(/\./g, '')}`}
                    className="hb-link font-bold whitespace-nowrap"
                  >
                    {HOSPITAL_PROFILE_2026.hotline}
                  </a>{' '}
                  để xác nhận lịch trước khi đến.
                </div>
              </div>

              {!ticket ? (
                <form onSubmit={handleSubmitBooking} noValidate className="space-y-4">
                  <div className="grid grid-cols-1 gap-x-4 gap-y-3.5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="booking-block" className={FIELD_LABEL_CLASS}>
                        Khối nhà / Chuyên khoa dự kiến
                      </label>
                      <select
                        id="booking-block"
                        value={selectedBlockId}
                        onChange={(e) => setSelectedBlockId(e.target.value)}
                        className={`${FIELD_INPUT_CLASS} font-medium`}
                      >
                        {BOOKABLE_BLOCKS.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.code} — {b.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <span className={FIELD_LABEL_CLASS}>Hình thức định danh</span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          aria-pressed={idMode === 'vneid'}
                          onClick={() => setIdMode('vneid')}
                          className={`hb-btn min-h-12 px-3 text-[14px] ${
                            idMode === 'vneid' ? 'hb-btn-primary' : 'hb-btn-ghost'
                          }`}
                        >
                          VNeID / CCCD
                        </button>
                        <button
                          type="button"
                          aria-pressed={idMode === 'bhyt'}
                          onClick={() => setIdMode('bhyt')}
                          className={`hb-btn min-h-12 px-3 text-[14px] ${
                            idMode === 'bhyt' ? 'hb-btn-primary' : 'hb-btn-ghost'
                          }`}
                        >
                          BHYT / VssID
                        </button>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="booking-name" className={FIELD_LABEL_CLASS}>
                        Họ và tên người khám
                      </label>
                      <input
                        id="booking-name"
                        type="text"
                        value={patientName}
                        onChange={(e) => setPatientName(e.target.value)}
                        placeholder="VD: Nguyễn Văn An"
                        autoComplete="name"
                        aria-invalid={Boolean(showError('patientName'))}
                        aria-describedby={showError('patientName') ? 'booking-name-error' : undefined}
                        className={FIELD_INPUT_CLASS}
                      />
                      {showError('patientName') && (
                        <p
                          id="booking-name-error"
                          role="alert"
                          className="mt-1.5 text-[12px] font-medium leading-snug text-[var(--hb-accent)]"
                        >
                          {showError('patientName')}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="booking-phone" className={FIELD_LABEL_CLASS}>
                        Số điện thoại liên hệ
                      </label>
                      <input
                        id="booking-phone"
                        type="tel"
                        inputMode="tel"
                        value={patientPhone}
                        onChange={(e) => setPatientPhone(e.target.value)}
                        placeholder="VD: 0912 345 678"
                        autoComplete="tel"
                        aria-invalid={Boolean(showError('patientPhone'))}
                        aria-describedby={showError('patientPhone') ? 'booking-phone-error' : undefined}
                        className={FIELD_INPUT_CLASS}
                      />
                      {showError('patientPhone') && (
                        <p
                          id="booking-phone-error"
                          role="alert"
                          className="mt-1.5 text-[12px] font-medium leading-snug text-[var(--hb-accent)]"
                        >
                          {showError('patientPhone')}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="booking-date" className={FIELD_LABEL_CLASS}>
                        Ngày dự kiến đến khám
                      </label>
                      <input
                        id="booking-date"
                        type="date"
                        value={visitDate}
                        min={today}
                        max={maxDate}
                        onChange={(e) => setVisitDate(e.target.value)}
                        aria-invalid={Boolean(showError('visitDate'))}
                        aria-describedby={showError('visitDate') ? 'booking-date-error' : 'booking-date-hint'}
                        className={`${FIELD_INPUT_CLASS} font-medium tabular-nums`}
                      />
                      <p id="booking-date-hint" className="mt-1.5 text-[12px] leading-snug hb-muted">
                        Chọn trong vòng 60 ngày tới (giờ Việt Nam).
                      </p>
                      {showError('visitDate') && (
                        <p
                          id="booking-date-error"
                          role="alert"
                          className="mt-1.5 text-[12px] font-medium leading-snug text-[var(--hb-accent)]"
                        >
                          {showError('visitDate')}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="booking-slot" className={FIELD_LABEL_CLASS}>
                        Khung giờ ưu tiên
                      </label>
                      <select
                        id="booking-slot"
                        value={timeSlot}
                        onChange={(e) => setTimeSlot(e.target.value)}
                        className={`${FIELD_INPUT_CLASS} font-medium`}
                      >
                        {APPOINTMENT_TIME_SLOTS.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--hb-line)] pt-4">
                    <a
                      href={`tel:${HOSPITAL_PROFILE_2026.hotline.replace(/\./g, '')}`}
                      className="hb-link inline-flex min-h-11 items-center gap-1.5 text-[13px] leading-snug"
                    >
                      <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Gọi tổng đài để đặt lịch thật: {HOSPITAL_PROFILE_2026.hotline}
                    </a>
                    <button type="submit" className="hb-btn hb-btn-primary min-h-12 px-5 text-[14px]">
                      <CalendarCheck2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Tạo phiếu chuẩn bị đi khám
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-3 rounded-[4px] border border-[var(--hb-line-strong)] bg-[var(--hb-surface)]">
                  <div className="flex items-start justify-between gap-3 rounded-t-[3px] border-b border-[var(--hb-line)] bg-[var(--hb-ok-soft)] px-4 py-3.5">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="mt-0.5 h-5 w-5 shrink-0 text-[var(--hb-ok)]"
                        aria-hidden="true"
                      />
                      <div>
                        <div className="hb-title text-[17px] leading-snug">
                          Đã tạo phiếu chuẩn bị đi khám
                        </div>
                        <div className="mt-0.5 text-[12px] font-medium leading-snug text-[var(--hb-ink-soft)]">
                          Lưu trên thiết bị này · Không phải lịch hẹn đã xác nhận
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-[3px] border border-[var(--hb-line-strong)] bg-[var(--hb-surface)] px-2.5 py-1.5 font-mono text-[16px] font-bold leading-none tabular-nums text-[var(--hb-ink)]">
                      {ticket.queueNumber}
                    </span>
                  </div>

                  <div className="mx-4 grid grid-cols-1 gap-x-5 rounded-[3px] border border-[var(--hb-line)] bg-[var(--hb-surface-2)] px-3.5 text-[13px] sm:grid-cols-2">
                    <div className="border-b border-[var(--hb-line)] py-2.5">
                      <div className="hb-eyebrow text-[11px]">Người khám</div>
                      <div className="mt-0.5 text-[14px] font-semibold leading-snug text-[var(--hb-ink)]">
                        {ticket.name}
                      </div>
                    </div>
                    <div className="border-b border-[var(--hb-line)] py-2.5 sm:border-l sm:border-l-[var(--hb-line)] sm:pl-4">
                      <div className="hb-eyebrow text-[11px]">Mã phiếu</div>
                      <div className="mt-0.5 font-mono text-[14px] font-bold leading-snug text-[var(--hb-brand)]">
                        {ticket.code}
                      </div>
                    </div>
                    <div className="border-b border-[var(--hb-line)] py-2.5 sm:border-b-0">
                      <div className="hb-eyebrow text-[11px]">Điểm tiếp đón</div>
                      <div className="mt-0.5 text-[14px] font-semibold leading-snug text-[var(--hb-ink)]">
                        {ticket.blockCode} · {ticket.blockName}
                      </div>
                    </div>
                    <div className="py-2.5 sm:border-l sm:border-l-[var(--hb-line)] sm:pl-4">
                      <div className="hb-eyebrow text-[11px]">Thời gian &amp; Cổng vào</div>
                      <div className="mt-0.5 text-[14px] font-semibold leading-snug tabular-nums text-[var(--hb-ink)]">
                        {formatVietnameseDate(ticket.date)} ({ticket.slot}) · {ticket.gateName}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 px-4 sm:flex-row sm:items-center">
                    <svg
                      viewBox="0 0 108 108"
                      className="h-24 w-24 shrink-0 self-center rounded-[3px] border border-[var(--hb-line)] bg-[#ffffff] p-1.5"
                      role="img"
                      aria-label={`Mã tham chiếu của phiếu ${ticket.code}`}
                    >
                      <rect width="108" height="108" fill="#ffffff" />
                      <path d={buildTicketQrPath(ticket.code, 25, 4)} fill="#14231f" />
                    </svg>
                    <p className="text-[12.5px] leading-relaxed hb-soft">
                      Mã tham chiếu giúp bạn đối chiếu khi gọi tổng đài. Mã này <strong className="font-semibold text-[var(--hb-ink)]">không quét được</strong> tại
                      Kiosk — Kiosk dùng mã do bệnh viện cấp khi bạn đến.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 px-4">
                    <button
                      type="button"
                      onClick={() => {
                        onRouteToBlock(ticket.blockId);
                        onClose();
                      }}
                      className="hb-btn hb-btn-primary min-h-12 px-4 text-[14px]"
                    >
                      <Navigation className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Dẫn đường 3D tới {ticket.blockCode}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadIcs(ticket)}
                      className="hb-btn hb-btn-ghost min-h-12 px-3.5 text-[14px]"
                    >
                      <CalendarPlus className="h-4 w-4 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                      Thêm vào lịch (.ics)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy('ticket', ticketText(ticket))}
                      className="hb-btn hb-btn-ghost min-h-12 px-3.5 text-[14px]"
                    >
                      <Copy className="h-4 w-4 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                      {copiedKey === 'ticket' ? 'Đã sao chép!' : 'Sao chép phiếu'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTicket(null);
                        setSubmitted(false);
                      }}
                      className="inline-flex min-h-11 items-center px-2 text-[13px] font-semibold text-[var(--hb-brand)] underline-offset-4 hover:underline"
                    >
                      Tạo phiếu khác
                    </button>
                  </div>

                  {copyError && (
                    <p
                      role="alert"
                      className="mx-4 flex items-start gap-1.5 text-[12px] leading-snug text-[var(--hb-accent)]"
                    >
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {copyError}
                    </p>
                  )}

                  <div className="rounded-b-[3px] border-l-[3px] border-t border-t-[var(--hb-line)] border-l-[var(--hb-gold)] bg-[var(--hb-gold-soft)] px-4 py-3 text-[13px] leading-relaxed">
                    Nhớ gọi{' '}
                    <a
                      href={`tel:${HOSPITAL_PROFILE_2026.hotline.replace(/\./g, '')}`}
                      className="hb-link font-bold whitespace-nowrap"
                    >
                      {HOSPITAL_PROFILE_2026.hotline}
                    </a>{' '}
                    để xác nhận lịch, và mang theo {ticket.idLabel}.
                  </div>
                </div>
              )}

              {storedTickets.length > 0 && !ticket && (
                <div className="hb-inset px-3.5 py-3">
                  <div className="mb-1 flex items-center gap-1.5 text-[12px] font-semibold text-[var(--hb-ink-soft)]">
                    <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    Phiếu đã lưu trên thiết bị ({storedTickets.length})
                  </div>
                  <ul className="divide-y divide-[var(--hb-line)]">
                    {storedTickets.slice(0, 4).map((t) => (
                      <li
                        key={t.code}
                        className="flex items-center justify-between gap-2 py-1.5 text-[13px] text-[var(--hb-ink-soft)]"
                      >
                        <span className="min-w-0 truncate">
                          {formatVietnameseDate(t.date)} · {t.blockCode} · {t.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDownloadIcs(t)}
                          className="hb-btn hb-btn-ghost min-h-10 shrink-0 px-2.5 text-[12px]"
                        >
                          .ics
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          {tab === 'bhyt' && (
            <div className="space-y-4">
              <div className="hb-inset space-y-3 p-4">
                <div className="hb-title text-[19px] leading-snug">
                  Tra cứu giá trị sử dụng thẻ BHYT &amp; Bảo lãnh viện phí Bảo Việt
                </div>
                <p className="text-[13.5px] leading-relaxed hb-soft">
                  Bệnh viện Đa khoa Hòa Bình tiếp nhận khám chữa bệnh BHYT liên thông toàn quốc bằng{' '}
                  <strong className="font-semibold text-[var(--hb-ink)]">CCCD gắn chip</strong>, ứng dụng{' '}
                  <strong className="font-semibold text-[var(--hb-ink)]">VNeID mức 2</strong>,{' '}
                  <strong className="font-semibold text-[var(--hb-ink)]">VssID</strong> và hỗ trợ bảo lãnh trực tiếp cho khách hàng{' '}
                  <strong className="font-semibold text-[var(--hb-ink)]">Bảo hiểm Bảo Việt</strong>.
                </p>
                <ul className="space-y-2 border-t border-[var(--hb-line)] pt-3 text-[13.5px] leading-relaxed text-[var(--hb-ink)]">
                  <li className="flex items-start gap-2">
                    <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-[1px] bg-[var(--hb-accent)]" aria-hidden="true" />
                    <span>1. Chuẩn bị mã số BHXH (10 chữ số) hoặc CCCD gắn chip còn hiệu lực.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-[1px] bg-[var(--hb-accent)]" aria-hidden="true" />
                    <span>
                      2. Khám BHYT thông thường đi thẳng vào <strong className="font-semibold">Nhà A2 (Khoa Khám bệnh)</strong>{' '}
                      qua Cổng số 1.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-[1px] bg-[var(--hb-accent)]" aria-hidden="true" />
                    <span>
                      3. Cấp cứu 24/7 (không cần giấy chuyển tuyến) rẽ trái ngay Cổng 1 vào{' '}
                      <strong className="font-semibold">Nhà B4</strong>.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <a
                  href="https://baohiemxahoi.gov.vn/tracuu/Pages/tra-cuu-thoi-han-su-dung-the-bhyt.aspx"
                  target="_blank"
                  rel="noreferrer"
                  className="hb-btn hb-btn-primary min-h-12 px-4 text-[13.5px]"
                >
                  <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Mở Cổng tra cứu BHYT (BHXH Việt Nam)
                </a>
                <button
                  type="button"
                  onClick={() => {
                    onRouteToBlock('A2');
                    onClose();
                  }}
                  className="hb-btn hb-btn-ghost min-h-12 px-4 text-[13.5px]"
                >
                  <Navigation className="h-4 w-4 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                  Dẫn đường 3D tới quầy BHYT (Nhà A2)
                </button>
              </div>
            </div>
          )}

          {tab === 'zalo' && (
            <div className="space-y-4">
              <div className="hb-inset space-y-3 p-4">
                <div className="flex items-start gap-2.5">
                  <MessageCircle className="mt-1 h-5 w-5 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                  <div className="hb-title text-[19px] leading-snug">
                    Kênh hỗ trợ bệnh nhân &amp; nhận kết quả
                  </div>
                </div>
                <p className="text-[13.5px] leading-relaxed hb-soft">
                  Trang web chưa kết nối Zalo OA hay hệ thống trả kết quả xét nghiệm. Để hỏi lịch trực,
                  nhận số thứ tự hoặc hỏi kết quả, vui lòng gọi tổng đài hoặc tra cứu trên cổng thông tin
                  điện tử của bệnh viện.
                </p>
                <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
                  <a
                    href={`tel:${HOSPITAL_PROFILE_2026.hotline.replace(/\./g, '')}`}
                    className="group flex min-h-16 items-center justify-between gap-3 rounded-[3px] border border-[var(--hb-line-strong)] bg-[var(--hb-surface)] p-3.5 transition-colors hover:border-[var(--hb-brand)] hover:bg-[var(--hb-surface-2)]"
                  >
                    <span className="min-w-0">
                      <span className="hb-eyebrow block text-[11px]">Tổng đài bệnh viện</span>
                      <span className="mt-1 block font-mono text-[18px] font-bold leading-none tabular-nums text-[var(--hb-brand)]">
                        {HOSPITAL_PROFILE_2026.hotline}
                      </span>
                    </span>
                    <Phone className="h-5 w-5 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                  </a>
                  <a
                    href={HOSPITAL_PROFILE_2026.website}
                    target="_blank"
                    rel="noreferrer"
                    className="group flex min-h-16 items-center justify-between gap-3 rounded-[3px] border border-[var(--hb-line-strong)] bg-[var(--hb-surface)] p-3.5 transition-colors hover:border-[var(--hb-brand)] hover:bg-[var(--hb-surface-2)]"
                  >
                    <span className="min-w-0">
                      <span className="hb-eyebrow block text-[11px]">
                        Cổng thông tin điện tử
                      </span>
                      <span className="mt-1 block text-[14px] font-semibold leading-snug text-[var(--hb-brand)] [overflow-wrap:anywhere]">
                        {HOSPITAL_PROFILE_2026.website.replace(/^https?:\/\//, '')}
                      </span>
                    </span>
                    <ExternalLink className="h-5 w-5 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          )}

          {tab === 'vietqr' && (
            <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-[1fr_210px]">
              <div className="space-y-4">
                <div className="hb-notice hb-notice-gold flex items-start gap-2.5 text-[13px] leading-relaxed">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--hb-gold)]" aria-hidden="true" />
                  <div>
                    <strong className="font-semibold">Hình minh họa — không dùng để thanh toán.</strong> Mức phí dưới đây chỉ mang
                    tính tham khảo cho quy trình quét mã tại quầy thu viện phí, không phải báo giá và không
                    phải mã QR thật của bệnh viện.
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="hb-eyebrow pb-1 text-[11px] leading-relaxed">
                    Chọn hạng mục để xem mức phí tham khảo:
                  </div>
                  {VIETQR_PACKAGES.map((pkg) => {
                    const active = selectedQrPkg === pkg.id;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedQrPkg(pkg.id)}
                        className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-[3px] border px-3.5 py-3 text-left transition-colors ${
                          active
                            ? 'border-[var(--hb-brand)] bg-[var(--hb-brand-soft)]'
                            : 'border-[var(--hb-line)] bg-[var(--hb-surface)] hover:border-[var(--hb-line-strong)] hover:bg-[var(--hb-surface-2)]'
                        }`}
                      >
                        <span className="flex min-w-0 items-start gap-2.5">
                          <span
                            aria-hidden="true"
                            className={`mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-[2px] border ${
                              active ? 'border-[var(--hb-brand)]' : 'border-[var(--hb-line-strong)]'
                            }`}
                          >
                            {active && <span className="h-2 w-2 rounded-[1px] bg-[var(--hb-brand)]" />}
                          </span>
                          <span className="min-w-0">
                            <span
                              className={`block text-[14px] font-semibold leading-snug ${
                                active ? 'text-[var(--hb-ink)]' : 'text-[var(--hb-ink-soft)]'
                              }`}
                            >
                              {pkg.label}
                            </span>
                            <span className="mt-0.5 block text-[12px] leading-snug hb-muted">{pkg.counter}</span>
                          </span>
                        </span>
                        <span className="shrink-0 whitespace-nowrap font-mono text-[13.5px] font-bold tabular-nums text-[var(--hb-ink)]">
                          {pkg.amount}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col items-center rounded-[4px] border border-[var(--hb-line-strong)] bg-[var(--hb-surface-2)] p-4 text-center">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--hb-ink-soft)]">
                  <CreditCard className="h-4 w-4 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                  VietQR · VietinBank
                </div>
                <div className="relative mt-3">
                  <svg
                    viewBox="0 0 120 120"
                    className="h-36 w-36 rounded-[3px] border border-[var(--hb-line)] bg-[#ffffff] p-2 opacity-80"
                    role="img"
                    aria-label="Hình minh họa mã VietQR, không phải mã thanh toán thật"
                  >
                    <rect width="120" height="120" fill="#ffffff" />
                    <rect x="8" y="8" width="28" height="28" fill="#14231f" />
                    <rect x="13" y="13" width="18" height="18" fill="#ffffff" />
                    <rect x="17" y="17" width="10" height="10" fill="#0c4a43" />
                    <rect x="84" y="8" width="28" height="28" fill="#14231f" />
                    <rect x="89" y="13" width="18" height="18" fill="#ffffff" />
                    <rect x="93" y="17" width="10" height="10" fill="#0c4a43" />
                    <rect x="8" y="84" width="28" height="28" fill="#14231f" />
                    <rect x="13" y="89" width="18" height="18" fill="#ffffff" />
                    <rect x="17" y="93" width="10" height="10" fill="#b33a2b" />
                    {[
                      [44, 12], [52, 12], [68, 12], [44, 20], [60, 20], [72, 20],
                      [48, 28], [64, 28], [12, 44], [24, 44], [40, 44], [56, 44], [76, 44], [92, 44], [104, 44],
                      [16, 54], [32, 54], [48, 54], [72, 54], [88, 54], [100, 54],
                      [12, 66], [28, 66], [44, 66], [64, 66], [80, 66], [96, 66],
                      [44, 80], [56, 80], [76, 80], [92, 80], [104, 80],
                      [48, 92], [68, 92], [84, 92], [100, 92],
                      [44, 104], [60, 104], [76, 104], [96, 104],
                    ].map(([x, y], idx) => (
                      <rect key={idx} x={x} y={y} width="7" height="7" rx="1" fill="#14231f" />
                    ))}
                    <rect x="52" y="52" width="16" height="16" rx="3" fill="#b33a2b" />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="-rotate-12 rounded-[2px] border-2 border-[#b33a2b] bg-[#fbf9f4] px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#b33a2b]">
                      Minh họa
                    </span>
                  </span>
                </div>
                <div className="mt-3 font-mono text-[15px] font-bold tabular-nums text-[var(--hb-ink)]">
                  {activeQrPkg.amount}
                </div>
                <div className="mt-1 text-[11px] leading-snug hb-muted">
                  Mức phí tham khảo · Không quét mã này
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
