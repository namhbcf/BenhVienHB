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
      className="fixed inset-0 z-[1060] flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-xs sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/60 bg-white/95 shadow-2xl backdrop-blur-xl dark:border-slate-700/80 dark:bg-slate-900/95"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 px-5 py-4 dark:border-slate-800">
          <div>
            <div className="text-xs font-semibold text-sky-700 dark:text-sky-400">
              Tiện ích chuẩn bị đi khám · BHYT · Thanh toán
            </div>
            <h2
              id="digital-health-title"
              className="mt-0.5 text-base font-bold text-slate-900 dark:text-white sm:text-lg"
            >
              Chuẩn bị đi khám &amp; Tiện ích bệnh nhân
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Đóng cửa sổ tiện ích bệnh nhân"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Các tab tiện ích"
          className="flex flex-wrap items-center gap-1 border-b border-slate-200/80 bg-slate-50/80 px-5 py-2 dark:border-slate-800 dark:bg-slate-950/60"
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
              className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                tab === id
                  ? 'bg-slate-900 text-white dark:bg-sky-600'
                  : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        <div
          id={`panel-${tab}`}
          role="tabpanel"
          aria-labelledby={`tab-${tab}`}
          className="hb-scroll flex-1 space-y-4 overflow-y-auto px-5 py-4"
        >
          {tab === 'booking' && (
            <>
              <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
                <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div>
                  <strong>Đây là phiếu chuẩn bị và dẫn đường, không phải lịch hẹn đã xác nhận.</strong>{' '}
                  Trang web chưa kết nối hệ thống đặt khám của bệnh viện. Vui lòng gọi{' '}
                  <a
                    href={`tel:${HOSPITAL_PROFILE_2026.hotline.replace(/\./g, '')}`}
                    className="font-bold underline"
                  >
                    {HOSPITAL_PROFILE_2026.hotline}
                  </a>{' '}
                  để xác nhận lịch trước khi đến.
                </div>
              </div>

              {!ticket ? (
                <form onSubmit={handleSubmitBooking} noValidate className="space-y-3.5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="booking-block"
                        className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        Khối nhà / Chuyên khoa dự kiến
                      </label>
                      <select
                        id="booking-block"
                        value={selectedBlockId}
                        onChange={(e) => setSelectedBlockId(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-900 focus:border-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      >
                        {BOOKABLE_BLOCKS.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.code} — {b.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Hình thức định danh
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          aria-pressed={idMode === 'vneid'}
                          onClick={() => setIdMode('vneid')}
                          className={`rounded-xl border py-2.5 text-xs font-semibold transition-colors ${
                            idMode === 'vneid'
                              ? 'border-sky-700 bg-sky-700 text-white'
                              : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                          }`}
                        >
                          VNeID / CCCD
                        </button>
                        <button
                          type="button"
                          aria-pressed={idMode === 'bhyt'}
                          onClick={() => setIdMode('bhyt')}
                          className={`rounded-xl border py-2.5 text-xs font-semibold transition-colors ${
                            idMode === 'bhyt'
                              ? 'border-emerald-700 bg-emerald-700 text-white'
                              : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                          }`}
                        >
                          BHYT / VssID
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="booking-name"
                        className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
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
                        className={`w-full rounded-xl border px-3 py-2.5 text-xs text-slate-900 placeholder:text-slate-500 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 ${
                          showError('patientName')
                            ? 'border-rose-500 dark:border-rose-500'
                            : 'border-slate-300 dark:border-slate-700'
                        }`}
                      />
                      {showError('patientName') && (
                        <p
                          id="booking-name-error"
                          role="alert"
                          className="mt-1 text-[11px] font-medium text-rose-600 dark:text-rose-400"
                        >
                          {showError('patientName')}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="booking-phone"
                        className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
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
                        className={`w-full rounded-xl border px-3 py-2.5 text-xs text-slate-900 placeholder:text-slate-500 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 ${
                          showError('patientPhone')
                            ? 'border-rose-500 dark:border-rose-500'
                            : 'border-slate-300 dark:border-slate-700'
                        }`}
                      />
                      {showError('patientPhone') && (
                        <p
                          id="booking-phone-error"
                          role="alert"
                          className="mt-1 text-[11px] font-medium text-rose-600 dark:text-rose-400"
                        >
                          {showError('patientPhone')}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="booking-date"
                        className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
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
                        className={`w-full rounded-xl border px-3 py-2.5 text-xs text-slate-900 dark:bg-slate-800 dark:text-slate-100 ${
                          showError('visitDate')
                            ? 'border-rose-500 dark:border-rose-500'
                            : 'border-slate-300 dark:border-slate-700'
                        }`}
                      />
                      <p id="booking-date-hint" className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        Chọn trong vòng 60 ngày tới (giờ Việt Nam).
                      </p>
                      {showError('visitDate') && (
                        <p
                          id="booking-date-error"
                          role="alert"
                          className="mt-1 text-[11px] font-medium text-rose-600 dark:text-rose-400"
                        >
                          {showError('visitDate')}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="booking-slot"
                        className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        Khung giờ ưu tiên
                      </label>
                      <select
                        id="booking-slot"
                        value={timeSlot}
                        onChange={(e) => setTimeSlot(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-900 focus:border-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      >
                        {APPOINTMENT_TIME_SLOTS.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2 dark:border-slate-800">
                    <a
                      href={`tel:${HOSPITAL_PROFILE_2026.hotline.replace(/\./g, '')}`}
                      className="text-[11px] font-semibold text-sky-700 hover:underline dark:text-sky-400"
                    >
                      Gọi tổng đài để đặt lịch thật: {HOSPITAL_PROFILE_2026.hotline}
                    </a>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-sky-700 px-4 py-3 text-xs font-bold text-white transition-colors hover:bg-sky-800"
                    >
                      <CalendarCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Tạo phiếu chuẩn bị đi khám
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-800/70 dark:bg-emerald-950/35">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2">
                      <CheckCircle2
                        className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                      <div>
                        <div className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
                          Đã tạo phiếu chuẩn bị đi khám
                        </div>
                        <div className="text-[11px] text-emerald-800 dark:text-emerald-400">
                          Lưu trên thiết bị này · Không phải lịch hẹn đã xác nhận
                        </div>
                      </div>
                    </div>
                    <span className="rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-white dark:bg-emerald-600">
                      {ticket.queueNumber}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-white/90 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/90 sm:grid-cols-2">
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Người khám</div>
                      <div className="font-bold text-slate-900 dark:text-white">{ticket.name}</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Mã phiếu</div>
                      <div className="font-mono font-bold text-sky-700 dark:text-sky-400">{ticket.code}</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Điểm tiếp đón</div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        {ticket.blockCode} · {ticket.blockName}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Thời gian &amp; Cổng vào</div>
                      <div className="font-semibold tabular-nums text-slate-900 dark:text-white">
                        {formatVietnameseDate(ticket.date)} ({ticket.slot}) · {ticket.gateName}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <svg
                      viewBox="0 0 108 108"
                      className="h-24 w-24 shrink-0 self-center rounded-lg border border-slate-200 bg-white p-1.5 dark:border-slate-700"
                      role="img"
                      aria-label={`Mã tham chiếu của phiếu ${ticket.code}`}
                    >
                      <rect width="108" height="108" fill="#ffffff" />
                      <path d={buildTicketQrPath(ticket.code, 25, 4)} fill="#0f172a" />
                    </svg>
                    <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                      Mã tham chiếu giúp bạn đối chiếu khi gọi tổng đài. Mã này <strong>không quét được</strong> tại
                      Kiosk — Kiosk dùng mã do bệnh viện cấp khi bạn đến.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onRouteToBlock(ticket.blockId);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-700"
                    >
                      <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                      Dẫn đường 3D tới {ticket.blockCode}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadIcs(ticket)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      Thêm vào lịch (.ics)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy('ticket', ticketText(ticket))}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      {copiedKey === 'ticket' ? 'Đã sao chép!' : 'Sao chép phiếu'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTicket(null);
                        setSubmitted(false);
                      }}
                      className="px-2 py-2.5 text-xs font-semibold text-slate-600 hover:underline dark:text-slate-300"
                    >
                      Tạo phiếu khác
                    </button>
                  </div>

                  {copyError && (
                    <p role="alert" className="flex items-start gap-1.5 text-[11px] text-rose-700 dark:text-rose-400">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {copyError}
                    </p>
                  )}

                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-[11px] leading-relaxed text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
                    Nhớ gọi{' '}
                    <a
                      href={`tel:${HOSPITAL_PROFILE_2026.hotline.replace(/\./g, '')}`}
                      className="font-bold underline"
                    >
                      {HOSPITAL_PROFILE_2026.hotline}
                    </a>{' '}
                    để xác nhận lịch, và mang theo {ticket.idLabel}.
                  </div>
                </div>
              )}

              {storedTickets.length > 0 && !ticket && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
                  <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Phiếu đã lưu trên thiết bị ({storedTickets.length})
                  </div>
                  <ul className="space-y-1">
                    {storedTickets.slice(0, 4).map((t) => (
                      <li
                        key={t.code}
                        className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300"
                      >
                        <span className="truncate">
                          {formatVietnameseDate(t.date)} · {t.blockCode} · {t.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDownloadIcs(t)}
                          className="shrink-0 font-semibold text-sky-700 hover:underline dark:text-sky-400"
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
            <div className="space-y-3.5">
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-800/60">
                <div className="font-bold text-slate-900 dark:text-white">
                  Tra cứu giá trị sử dụng thẻ BHYT &amp; Bảo lãnh viện phí Bảo Việt
                </div>
                <p className="leading-relaxed text-slate-600 dark:text-slate-300">
                  Bệnh viện Đa khoa Hòa Bình tiếp nhận khám chữa bệnh BHYT liên thông toàn quốc bằng{' '}
                  <strong>CCCD gắn chip</strong>, ứng dụng <strong>VNeID mức 2</strong>,{' '}
                  <strong>VssID</strong> và hỗ trợ bảo lãnh trực tiếp cho khách hàng{' '}
                  <strong>Bảo hiểm Bảo Việt</strong>.
                </p>
                <ul className="space-y-1.5 pt-1 text-slate-700 dark:text-slate-200">
                  <li>1. Chuẩn bị mã số BHXH (10 chữ số) hoặc CCCD gắn chip còn hiệu lực.</li>
                  <li>
                    2. Khám BHYT thông thường đi thẳng vào <strong>Nhà A2 (Khoa Khám bệnh)</strong>{' '}
                    qua Cổng số 1.
                  </li>
                  <li>
                    3. Cấp cứu 24/7 (không cần giấy chuyển tuyến) rẽ trái ngay Cổng 1 vào{' '}
                    <strong>Nhà B4</strong>.
                  </li>
                </ul>
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href="https://baohiemxahoi.gov.vn/tracuu/Pages/tra-cuu-thoi-han-su-dung-the-bhyt.aspx"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-700 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-sky-800"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Mở Cổng tra cứu BHYT (BHXH Việt Nam)
                </a>
                <button
                  type="button"
                  onClick={() => {
                    onRouteToBlock('A2');
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  <Navigation className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
                  Dẫn đường 3D tới quầy BHYT (Nhà A2)
                </button>
              </div>
            </div>
          )}

          {tab === 'zalo' && (
            <div className="space-y-3.5">
              <div className="space-y-2 rounded-xl border border-sky-200 bg-sky-50/70 p-4 text-xs dark:border-sky-900/70 dark:bg-sky-950/35">
                <div className="font-bold text-sky-950 dark:text-sky-200">
                  Kênh hỗ trợ bệnh nhân &amp; nhận kết quả
                </div>
                <p className="leading-relaxed text-slate-700 dark:text-slate-300">
                  Trang web chưa kết nối Zalo OA hay hệ thống trả kết quả xét nghiệm. Để hỏi lịch trực,
                  nhận số thứ tự hoặc hỏi kết quả, vui lòng gọi tổng đài hoặc tra cứu trên cổng thông tin
                  điện tử của bệnh viện.
                </p>
                <div className="grid grid-cols-1 gap-2.5 pt-2 sm:grid-cols-2">
                  <a
                    href={`tel:${HOSPITAL_PROFILE_2026.hotline.replace(/\./g, '')}`}
                    className="flex items-center justify-between rounded-xl border border-emerald-200 bg-white p-3 transition-colors hover:bg-emerald-50 dark:border-emerald-800 dark:bg-slate-900 dark:hover:bg-emerald-950/40"
                  >
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Tổng đài bệnh viện</div>
                      <div className="font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {HOSPITAL_PROFILE_2026.hotline}
                      </div>
                    </div>
                    <Phone className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  </a>
                  <a
                    href={HOSPITAL_PROFILE_2026.website}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-xl border border-sky-200 bg-white p-3 transition-colors hover:bg-sky-50 dark:border-sky-800 dark:bg-slate-900 dark:hover:bg-sky-950/40"
                  >
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Cổng thông tin điện tử
                      </div>
                      <div className="text-xs font-bold text-sky-700 dark:text-sky-400">
                        {HOSPITAL_PROFILE_2026.website.replace(/^https?:\/\//, '')}
                      </div>
                    </div>
                    <ExternalLink className="h-4 w-4 text-sky-600" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          )}

          {tab === 'vietqr' && (
            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-[1fr_200px]">
              <div className="space-y-3">
                <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div>
                    <strong>Hình minh họa — không dùng để thanh toán.</strong> Mức phí dưới đây chỉ mang
                    tính tham khảo cho quy trình quét mã tại quầy thu viện phí, không phải báo giá và không
                    phải mã QR thật của bệnh viện.
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Chọn hạng mục để xem mức phí tham khảo:
                  </div>
                  {VIETQR_PACKAGES.map((pkg) => (
                    <button
                      key={pkg.id}
                      type="button"
                      aria-pressed={selectedQrPkg === pkg.id}
                      onClick={() => setSelectedQrPkg(pkg.id)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs transition-colors ${
                        selectedQrPkg === pkg.id
                          ? 'border-sky-600 bg-sky-50/90 text-slate-900 dark:bg-sky-950/60 dark:text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="truncate font-semibold">{pkg.label}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{pkg.counter}</div>
                      </div>
                      <span className="whitespace-nowrap font-mono font-bold tabular-nums text-sky-700 dark:text-sky-400">
                        {pkg.amount}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col items-center rounded-2xl border border-slate-300 bg-white p-3.5 text-center dark:border-slate-700 dark:bg-slate-950">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-sky-700 dark:text-sky-400">
                  <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                  VietQR · VietinBank
                </div>
                <div className="relative mt-2.5">
                  <svg
                    viewBox="0 0 120 120"
                    className="h-36 w-36 rounded-lg border border-slate-200 bg-white p-2 opacity-70"
                    role="img"
                    aria-label="Hình minh họa mã VietQR, không phải mã thanh toán thật"
                  >
                    <rect width="120" height="120" fill="#ffffff" />
                    <rect x="8" y="8" width="28" height="28" fill="#0f172a" />
                    <rect x="13" y="13" width="18" height="18" fill="#ffffff" />
                    <rect x="17" y="17" width="10" height="10" fill="#0284c7" />
                    <rect x="84" y="8" width="28" height="28" fill="#0f172a" />
                    <rect x="89" y="13" width="18" height="18" fill="#ffffff" />
                    <rect x="93" y="17" width="10" height="10" fill="#0284c7" />
                    <rect x="8" y="84" width="28" height="28" fill="#0f172a" />
                    <rect x="13" y="89" width="18" height="18" fill="#ffffff" />
                    <rect x="17" y="93" width="10" height="10" fill="#dc2626" />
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
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="-rotate-12 rounded border-2 border-rose-600 bg-white/90 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-rose-600">
                      Minh họa
                    </span>
                  </span>
                </div>
                <div className="mt-2 font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                  {activeQrPkg.amount}
                </div>
                <div className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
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
