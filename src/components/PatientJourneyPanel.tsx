import { useEffect, useMemo, useRef } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Bike,
  CalendarCheck2,
  Car,
  ChevronRight,
  Clock,
  Footprints,
  Info,
  Layers,
  MapPin,
  Navigation,
  Phone,
  Route,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  X,
} from 'lucide-react';
import { HOSPITAL_GATES, type GateId } from '../data/hospitalData';
import {
  buildPatientJourney,
  formatDistanceMeters,
  formatDuration,
  type PatientJourneyTravelMode,
} from '../utils/patientJourney';

export interface PatientJourneyPanelProps {
  /** Bật/tắt hộp thoại Quy trình khám bệnh. */
  open: boolean;
  /** Đóng hộp thoại (nút X, phím Escape, click nền mờ). */
  onClose: () => void;
  /** Phương tiện người bệnh tới viện — dùng để tính thời gian di chuyển nội viện. */
  travelMode: PatientJourneyTravelMode;
  /** Cổng vào đang chọn; 'auto' để hệ thống tự chọn theo khối khám đầu tiên. */
  gateId: GateId | 'auto';
  /** Đổi phương tiện di chuyển. */
  onSelectTravelMode: (mode: PatientJourneyTravelMode) => void;
  /** Đổi cổng vào (hoặc 'auto'). */
  onSelectGate: (gate: GateId | 'auto') => void;
  /** Mở bản đồ 3D và dẫn đường tới khối nhà của một bước. */
  onRouteToBlock: (blockId: string) => void;
  /** Mở luồng đặt lịch khám (mặc định gắn với Khoa Khám bệnh · Nhà A2). */
  onOpenBooking: () => void;
}

const TRAVEL_MODE_OPTIONS = [
  { id: 'driving', label: 'Ô tô', Icon: Car },
  { id: 'bike', label: 'Xe máy', Icon: Bike },
  { id: 'foot', label: 'Đi bộ', Icon: Footprints },
] as const;

const GATE_ORDER: GateId[] = ['gate1', 'gate2'];

/**
 * Hộp thoại "Quy trình khám bệnh": hành trình từ cổng vào tới nhận thuốc,
 * hiển thị dạng timeline dễ đọc cho người lớn tuổi. Component thuần props, không gọi mạng.
 */
export function PatientJourneyPanel({
  open,
  onClose,
  travelMode,
  gateId,
  onSelectTravelMode,
  onSelectGate,
  onRouteToBlock,
  onOpenBooking,
}: PatientJourneyPanelProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  const journey = useMemo(
    () => buildPatientJourney({ travelMode, gateId }),
    [travelMode, gateId],
  );

  // Đóng bằng phím Escape.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  // Giữ focus trong hộp thoại và hoàn trả focus khi đóng.
  useEffect(() => {
    if (!open) return;
    lastFocusedRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusTimer = window.setTimeout(() => closeButtonRef.current?.focus(), 30);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const container = dialogRef.current;
      if (!container) return;
      const focusable = Array.from(
        container.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && (active === first || !container.contains(active))) {
        event.preventDefault();
        last.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      const previous = lastFocusedRef.current;
      if (previous && document.contains(previous)) previous.focus();
    };
  }, [open]);

  if (!open) return null;

  const hotlineHref = `tel:${journey.hotline.replace(/\./g, '')}`;

  return (
    <div
      className="fixed inset-0 z-[1070] flex items-end justify-center bg-[rgba(8,20,17,0.68)] p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="patient-journey-title"
        aria-describedby="patient-journey-summary"
        className="hb-scroll flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-[6px] border border-[var(--hb-line-strong)] border-t-[3px] border-t-[var(--hb-brand)] bg-[var(--hb-surface)] text-[var(--hb-ink)] shadow-[var(--hb-shadow)] sm:max-h-[90vh] sm:rounded-[6px]"
        onClick={(event) => event.stopPropagation()}
      >
        {/* ===== Đầu trang: số mục, tiêu đề serif, lời dẫn in nghiêng ===== */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--hb-line-strong)] bg-[var(--hb-surface)] px-4 pb-4 pt-4 sm:px-6 sm:pb-5 sm:pt-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="font-mono text-[11px] font-bold tracking-[0.16em] text-[var(--hb-accent)]">MỤC 03</span>
              <span className="h-px w-5 bg-[var(--hb-line-strong)]" aria-hidden="true" />
              <span className="hb-eyebrow flex items-center gap-1.5 text-[11px] leading-relaxed text-[var(--hb-ink-soft)]">
                <Stethoscope className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Hướng dẫn người bệnh
              </span>
            </div>
            <h2
              id="patient-journey-title"
              className="hb-display mt-2 text-[28px] leading-[1.08] sm:text-[34px]"
            >
              Quy trình khám bệnh
            </h2>
            <p
              id="patient-journey-summary"
              className="hb-serif mt-2 max-w-2xl text-balance text-[15px] italic leading-relaxed text-[var(--hb-ink-soft)] sm:text-[16px]"
            >
              {journey.summary}
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Đóng hướng dẫn quy trình khám bệnh"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[3px] border border-[var(--hb-line-strong)] text-[var(--hb-ink-soft)] transition-colors hover:bg-[var(--hb-surface-2)] hover:text-[var(--hb-ink)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* ===== Thân cuộn ===== */}
        <div className="hb-scroll hb-selectable flex-1 space-y-5 overflow-y-auto bg-[var(--hb-surface)] px-4 py-4 sm:px-6 sm:py-5">
          {/* Tổng quan: bảng biên bản ba cột, chỉ kẻ hairline */}
          <div className="grid grid-cols-1 overflow-hidden rounded-[4px] border border-[var(--hb-line-strong)] bg-[var(--hb-surface-2)] sm:grid-cols-3">
            <div className="border-b border-[var(--hb-line)] px-4 py-3.5 sm:border-b-0 sm:border-r">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[10px] font-bold tracking-[0.14em] text-[var(--hb-accent)]" aria-hidden="true">
                  01
                </span>
                <Clock className="h-4 w-4 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                <span className="hb-eyebrow text-[11px] leading-snug text-[var(--hb-ink-soft)]">Tổng thời gian</span>
              </div>
              <div className="hb-title mt-2 text-[28px] leading-none sm:text-[30px]">
                {formatDuration(journey.estimatedMinutes)}
              </div>
              <div className="mt-2.5 text-pretty text-[12.5px] font-medium leading-snug text-[var(--hb-ink-soft)]">
                {formatDuration(journey.totalWalkMinutes)} di chuyển · {journey.totalServiceMinutes} phút làm thủ tục
              </div>
            </div>

            <div className="border-b border-[var(--hb-line)] px-4 py-3.5 sm:border-b-0 sm:border-r">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[10px] font-bold tracking-[0.14em] text-[var(--hb-accent)]" aria-hidden="true">
                  02
                </span>
                <Route className="h-4 w-4 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                <span className="hb-eyebrow text-[11px] leading-snug text-[var(--hb-ink-soft)]">Đi bộ nội viện</span>
              </div>
              <div className="hb-title mt-2 text-[28px] leading-none sm:text-[30px]">
                {formatDistanceMeters(journey.totalInternalMeters)}
              </div>
              <div className="mt-2.5 text-pretty text-[12.5px] font-medium leading-snug text-[var(--hb-ink-soft)]">
                {journey.validStepCount} bước · {journey.travelModeLabel}
              </div>
            </div>

            <div className="px-4 py-3.5">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[10px] font-bold tracking-[0.14em] text-[var(--hb-accent)]" aria-hidden="true">
                  03
                </span>
                <MapPin className="h-4 w-4 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                <span className="hb-eyebrow text-[11px] leading-snug text-[var(--hb-ink-soft)]">Cổng nên vào</span>
              </div>
              <div className="hb-title mt-2 text-pretty text-[21px] leading-tight sm:text-[22px]">
                {journey.gate.shortName}
              </div>
              <div className="mt-2.5 text-pretty text-[12.5px] font-medium leading-snug text-[var(--hb-ink-soft)]">
                {journey.gate.vehicleLabel}
                {journey.gateSelectionWasAuto ? ' · Tự động chọn' : ''}
              </div>
            </div>
          </div>

          {/* Bộ chọn phương tiện & cổng */}
          <div className="hb-inset p-3.5 sm:p-4">
            <p className="text-[14px] font-semibold leading-snug text-[var(--hb-ink)]">
              Bạn tới bệnh viện bằng phương tiện nào?
            </p>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              {TRAVEL_MODE_OPTIONS.map(({ id, label, Icon }) => {
                const active = travelMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectTravelMode(id)}
                    aria-pressed={active}
                    className={`hb-btn min-h-12 gap-2 px-2 py-2.5 text-[15px] font-bold ${
                      active ? 'hb-btn-primary' : 'hb-btn-ghost bg-[var(--hb-surface)]'
                    }`}
                  >
                    <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                    {label}
                  </button>
                );
              })}
            </div>

            <p className="mt-4 border-t border-[var(--hb-line)] pt-3.5 text-[14px] font-semibold leading-snug text-[var(--hb-ink)]">
              Chọn cổng vào
            </p>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => onSelectGate('auto')}
                aria-pressed={gateId === 'auto'}
                className={`hb-btn min-h-12 w-full flex-col items-start justify-center gap-0.5 px-3 py-2.5 text-left text-[14px] font-bold ${
                  gateId === 'auto' ? 'hb-btn-primary' : 'hb-btn-ghost bg-[var(--hb-surface)]'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Tự động
                </span>
                <span
                  className={`mt-0.5 block text-[12px] font-medium leading-snug ${
                    gateId === 'auto' ? 'text-[var(--hb-on-brand)] opacity-80' : 'text-[var(--hb-muted)]'
                  }`}
                >
                  Chọn cổng gần khối khám nhất
                </span>
              </button>
              {GATE_ORDER.map((id) => {
                const gate = HOSPITAL_GATES[id];
                const active = gateId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectGate(id)}
                    aria-pressed={active}
                    className={`hb-btn min-h-12 w-full flex-col items-start justify-center gap-0.5 px-3 py-2.5 text-left text-[14px] font-bold ${
                      active ? 'hb-btn-primary' : 'hb-btn-ghost bg-[var(--hb-surface)]'
                    }`}
                  >
                    <span className="block">{gate.code}</span>
                    <span
                      className={`mt-0.5 block text-[12px] font-medium leading-snug ${
                        active ? 'text-[var(--hb-on-brand)] opacity-80' : 'text-[var(--hb-muted)]'
                      }`}
                    >
                      {gate.vehicleLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Hướng dẫn vào cổng */}
          <div className="hb-notice flex items-start gap-2.5 px-3.5 py-3">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
            <p className="text-[14px] font-medium leading-relaxed text-[var(--hb-ink)]">
              {journey.entryInstructions}
            </p>
          </div>

          {/* ===== Timeline các bước ===== */}
          <section aria-labelledby="patient-journey-steps-heading">
            <h3
              id="patient-journey-steps-heading"
              className="flex items-center gap-2 pb-2.5 sm:pb-3"
            >
              <Layers className="h-5 w-5 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
              <span className="hb-title text-[19px] leading-snug sm:text-[21px]">
                Các bước cần làm ({journey.stepCount} bước)
              </span>
            </h3>

            <ol className="relative">
              {journey.steps.map((step, index) => {
                const isLast = index === journey.steps.length - 1;
                return (
                  <li key={`${step.sourceStep}-${step.blockId}`} className="relative pb-3 pl-12 last:pb-0 sm:pl-14">
                    {/* Đường trục dọc mảnh, kiểu thước kẻ bản vẽ */}
                    {!isLast && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-[-12px] left-[19px] top-11 w-px bg-[var(--hb-line-strong)] sm:left-[23px]"
                      />
                    )}
                    {/* Số thứ tự kiểu biên bản */}
                    <span
                      aria-hidden="true"
                      className={`absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-[3px] border font-mono text-[18px] font-bold leading-none tabular-nums sm:h-12 sm:w-12 sm:text-[21px] ${
                        step.skipped
                          ? 'border-[var(--hb-gold)] bg-[var(--hb-gold-soft)] text-[var(--hb-gold)]'
                          : 'border-[var(--hb-line-strong)] bg-[var(--hb-surface-2)] text-[var(--hb-ink)]'
                      }`}
                    >
                      {step.step}
                    </span>

                    <div
                      className={`rounded-[4px] border p-3.5 sm:p-4 ${
                        step.skipped
                          ? 'border-[var(--hb-gold)] bg-[var(--hb-gold-soft)]'
                          : 'border-[var(--hb-line)] bg-[var(--hb-surface-2)]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                        <h4 className="hb-title text-[18px] leading-snug sm:text-[20px]">
                          {step.title}
                        </h4>
                        {step.inDefaultRoute && !step.skipped && (
                          <span className="inline-flex items-center gap-1 rounded-[3px] border border-[var(--hb-ok)] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] leading-relaxed text-[var(--hb-ok)]">
                            <BadgeCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                            Bước chính
                          </span>
                        )}
                      </div>

                      {step.block ? (
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center rounded-[3px] bg-[var(--hb-accent)] px-2 py-1 font-mono text-[12px] font-bold leading-none tracking-wide text-[var(--hb-on-accent)]">
                            {step.block.code}
                          </span>
                          <span className="inline-flex items-center gap-1.5 rounded-[3px] border border-[var(--hb-line)] bg-[var(--hb-surface)] px-2 py-1 text-[12.5px] font-semibold leading-snug text-[var(--hb-ink)]">
                            <Layers className="h-3.5 w-3.5 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                            {step.floorLabel}
                          </span>
                          <span className="inline-flex items-center gap-1.5 rounded-[3px] border border-[var(--hb-line)] bg-[var(--hb-surface)] px-2 py-1 text-[12.5px] font-semibold leading-snug text-[var(--hb-ink)]">
                            <Clock className="h-3.5 w-3.5 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                            ~{step.serviceMinutes} phút
                          </span>
                          {step.legMeters > 0 && (
                            <span className="inline-flex items-center gap-1.5 rounded-[3px] border border-[var(--hb-brand)] bg-[var(--hb-brand-soft)] px-2 py-1 text-[12.5px] font-semibold leading-snug text-[var(--hb-brand)]">
                              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              {formatDistanceMeters(step.legMeters)}
                              {step.legMinutes > 0 ? ` · ${step.legMinutes} phút` : ''}
                            </span>
                          )}
                        </div>
                      ) : (
                        <p className="mt-2.5 rounded-[3px] border border-[var(--hb-gold)] bg-[var(--hb-gold-soft)] px-3 py-2 text-[13px] font-medium leading-relaxed text-[var(--hb-ink)]">
                          {step.skippedReason ?? 'Bước này chưa có khối nhà tương ứng.'}
                        </p>
                      )}

                      {step.block && (
                        <p className="mt-2 text-[13px] font-semibold leading-snug text-[var(--hb-ink-soft)]">
                          {step.block.name}
                        </p>
                      )}

                      <p className="mt-2 text-[14.5px] leading-relaxed text-[var(--hb-ink)]">
                        {step.description}
                      </p>

                      <p className="mt-3 flex items-start gap-2 rounded-[3px] border border-[var(--hb-line)] bg-[var(--hb-surface)] px-3 py-2.5 text-[13.5px] font-medium leading-relaxed text-[var(--hb-ink-soft)]">
                        <Navigation className="mt-0.5 h-4 w-4 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                        {step.travelHint}
                      </p>

                      {step.notes.length > 0 && (
                        <ul className="mt-3 space-y-1.5">
                          {step.notes.map((note) => (
                            <li
                              key={note}
                              className="flex items-start gap-1.5 text-[13px] font-medium leading-relaxed text-[var(--hb-ink-soft)]"
                            >
                              <ChevronRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                              {note}
                            </li>
                          ))}
                        </ul>
                      )}

                      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2.5 border-t border-[var(--hb-line)] pt-3">
                        <span className="text-[12.5px] font-medium leading-snug text-[var(--hb-muted)]">
                          Hoàn thành bước này: khoảng {formatDuration(step.cumulativeMinutes)} sau khi vào viện
                        </span>
                        {step.block && (
                          <button
                            type="button"
                            onClick={() => onRouteToBlock(step.block!.id)}
                            className="hb-btn hb-btn-primary min-h-11 gap-1.5 px-3.5 py-2.5 text-[14px] font-bold"
                          >
                            <Navigation className="h-4 w-4 shrink-0" aria-hidden="true" />
                            Dẫn đường tới khối này
                            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          {/* ===== Ghi chú BHYT / VNeID ===== */}
          <section aria-labelledby="patient-journey-insurance-heading" className="hb-inset p-3.5 sm:p-4">
            <h3 id="patient-journey-insurance-heading" className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
              <span className="hb-title text-[18px] leading-snug sm:text-[19px]">
                Giấy tờ &amp; thanh toán cần chuẩn bị
              </span>
            </h3>
            <ul className="mt-3 space-y-2 border-t border-[var(--hb-line)] pt-3">
              {journey.insuranceNotes.map((note) => (
                <li
                  key={note}
                  className="flex items-start gap-2.5 text-[13.5px] font-medium leading-relaxed text-[var(--hb-ink-soft)]"
                >
                  <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                  {note}
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* ===== Hành động cố định dưới chân ===== */}
        <div className="hb-panel-foot shrink-0 px-4 py-3.5 sm:px-6">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={onOpenBooking}
              className="hb-btn hb-btn-primary min-h-12 flex-1 gap-2 px-4 py-3 text-[15px] font-bold"
            >
              <CalendarCheck2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              Xem sổ tay chuẩn bị đi khám
            </button>
            <a
              href={hotlineHref}
              className="hb-btn min-h-12 flex-1 gap-2 border-2 border-[var(--hb-accent)] bg-[var(--hb-accent-soft)] px-4 py-3 text-[15px] font-bold text-[var(--hb-accent)] transition-colors hover:bg-[var(--hb-accent)] hover:text-[var(--hb-on-accent)]"
            >
              <Phone className="h-5 w-5 shrink-0" aria-hidden="true" />
              Gọi hotline {journey.hotline}
            </a>
          </div>
          <p className="mx-auto mt-2.5 max-w-2xl text-balance text-center text-[12px] font-medium leading-relaxed text-[var(--hb-muted)]">
            Thời gian chỉ là ước tính, có thể thay đổi theo số lượng người bệnh. Cần hỗ trợ khẩn cấp, hãy tới Nhà B4 (Khoa Hồi sức cấp cứu).
          </p>
        </div>
      </div>
    </div>
  );
}
