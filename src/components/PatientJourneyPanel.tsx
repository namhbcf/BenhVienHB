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

const GATE_BUTTON_STYLES: Record<GateId, string> = {
  gate1: 'bg-sky-700 text-white',
  gate2: 'bg-emerald-700 text-white',
  gate_rear: 'bg-slate-800 text-white',
};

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
      className="fixed inset-0 z-[1070] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="patient-journey-title"
        aria-describedby="patient-journey-summary"
        className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-white/60 bg-white shadow-2xl dark:border-slate-700/80 dark:bg-slate-900 sm:max-h-[90vh] sm:rounded-3xl"
        onClick={(event) => event.stopPropagation()}
      >
        {/* ===== Header ===== */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-gradient-to-r from-sky-50 to-emerald-50 px-4 py-4 dark:border-slate-800 dark:from-slate-900 dark:to-slate-900 sm:px-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-sky-800 dark:text-sky-300">
              <Stethoscope className="h-4 w-4 shrink-0" aria-hidden="true" />
              Hướng dẫn người bệnh
            </div>
            <h2
              id="patient-journey-title"
              className="mt-1 text-xl font-bold leading-tight text-slate-900 dark:text-white sm:text-2xl"
            >
              Quy trình khám bệnh
            </h2>
            <p
              id="patient-journey-summary"
              className="mt-1 text-sm font-medium leading-snug text-slate-700 dark:text-slate-300"
            >
              {journey.summary}
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Đóng hướng dẫn quy trình khám bệnh"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-white hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>

        {/* ===== Scrollable body ===== */}
        <div className="hb-scroll flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {/* Tổng quan thời gian & cổng vào */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="rounded-2xl border-2 border-sky-200 bg-sky-50 p-3.5 dark:border-sky-900/70 dark:bg-sky-950/40">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-sky-800 dark:text-sky-300">
                <Clock className="h-4 w-4" aria-hidden="true" />
                Tổng thời gian
              </div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {formatDuration(journey.estimatedMinutes)}
              </div>
              <div className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                {formatDuration(journey.totalWalkMinutes)} di chuyển · {journey.totalServiceMinutes} phút làm thủ tục
              </div>
            </div>

            <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 p-3.5 dark:border-emerald-900/70 dark:bg-emerald-950/40">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                <Route className="h-4 w-4" aria-hidden="true" />
                Đi bộ nội viện
              </div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {formatDistanceMeters(journey.totalInternalMeters)}
              </div>
              <div className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                {journey.validStepCount} bước · {journey.travelModeLabel}
              </div>
            </div>

            <div className="rounded-2xl border-2 border-amber-200 bg-amber-50 p-3.5 dark:border-amber-900/70 dark:bg-amber-950/40">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-800 dark:text-amber-300">
                <MapPin className="h-4 w-4" aria-hidden="true" />
                Cổng nên vào
              </div>
              <div className="mt-1 text-lg font-bold leading-tight text-slate-900 dark:text-white">
                {journey.gate.shortName}
              </div>
              <div className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                {journey.gate.vehicleLabel}
                {journey.gateSelectionWasAuto ? ' · Tự động chọn' : ''}
              </div>
            </div>
          </div>

          {/* Bộ chọn phương tiện & cổng */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Bạn tới bệnh viện bằng phương tiện nào?
            </p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {TRAVEL_MODE_OPTIONS.map(({ id, label, Icon }) => {
                const active = travelMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectTravelMode(id)}
                    aria-pressed={active}
                    className={`flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border-2 px-2 py-2.5 text-base font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 ${
                      active
                        ? 'border-sky-700 bg-sky-700 text-white dark:border-sky-500 dark:bg-sky-600'
                        : 'border-slate-300 bg-white text-slate-800 hover:border-sky-400 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                    {label}
                  </button>
                );
              })}
            </div>

            <p className="mt-3.5 text-sm font-semibold text-slate-800 dark:text-slate-200">
              Chọn cổng vào
            </p>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => onSelectGate('auto')}
                aria-pressed={gateId === 'auto'}
                className={`min-h-12 rounded-xl border-2 px-3 py-2.5 text-left text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 ${
                  gateId === 'auto'
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-sky-500 dark:bg-sky-600'
                    : 'border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Tự động
                </span>
                <span
                  className={`mt-0.5 block text-xs font-medium ${
                    gateId === 'auto' ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'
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
                    className={`min-h-12 rounded-xl border-2 px-3 py-2.5 text-left text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 ${
                      active
                        ? `${GATE_BUTTON_STYLES[id]} border-transparent`
                        : 'border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    <span className="block">{gate.code}</span>
                    <span
                      className={`mt-0.5 block text-xs font-medium ${
                        active ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'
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
          <div className="flex items-start gap-2.5 rounded-2xl border-l-4 border-sky-600 bg-sky-50 px-3.5 py-3 dark:border-sky-500 dark:bg-sky-950/40">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-sky-700 dark:text-sky-400" aria-hidden="true" />
            <p className="text-sm font-medium leading-relaxed text-sky-950 dark:text-sky-100">
              {journey.entryInstructions}
            </p>
          </div>

          {/* ===== Timeline các bước ===== */}
          <section aria-labelledby="patient-journey-steps-heading">
            <h3
              id="patient-journey-steps-heading"
              className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white"
            >
              <Layers className="h-5 w-5 text-sky-700 dark:text-sky-400" aria-hidden="true" />
              Các bước cần làm ({journey.stepCount} bước)
            </h3>

            <ol className="mt-3 space-y-3">
              {journey.steps.map((step, index) => {
                const isLast = index === journey.steps.length - 1;
                return (
                  <li key={`${step.sourceStep}-${step.blockId}`} className="relative pl-11">
                    {/* Đường nối dọc timeline */}
                    {!isLast && (
                      <span
                        aria-hidden="true"
                        className="absolute left-[17px] top-10 bottom-[-12px] w-1 rounded-full bg-slate-200 dark:bg-slate-700"
                      />
                    )}
                    {/* Số thứ tự */}
                    <span
                      aria-hidden="true"
                      className={`absolute left-0 top-0 flex h-9 w-9 items-center justify-center rounded-full text-base font-bold text-white shadow ${
                        step.skipped ? 'bg-amber-600' : 'bg-sky-700 dark:bg-sky-600'
                      }`}
                    >
                      {step.step}
                    </span>

                    <div
                      className={`rounded-2xl border-2 p-3.5 ${
                        step.skipped
                          ? 'border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40'
                          : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h4 className="text-base font-bold leading-tight text-slate-900 dark:text-white">
                          {step.title}
                        </h4>
                        {step.inDefaultRoute && !step.skipped && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                            <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                            Bước chính
                          </span>
                        )}
                      </div>

                      {step.block ? (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center rounded-lg bg-red-600 px-2 py-1 font-mono text-xs font-bold text-white">
                            {step.block.code}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-800 dark:bg-slate-700 dark:text-slate-100">
                            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                            {step.floorLabel}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-800 dark:bg-slate-700 dark:text-slate-100">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            ~{step.serviceMinutes} phút
                          </span>
                          {step.legMeters > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-sky-100 px-2 py-1 text-xs font-semibold text-sky-900 dark:bg-sky-950 dark:text-sky-200">
                              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                              {formatDistanceMeters(step.legMeters)}
                              {step.legMinutes > 0 ? ` · ${step.legMinutes} phút` : ''}
                            </span>
                          )}
                        </div>
                      ) : (
                        <p className="mt-2 rounded-lg bg-amber-100 px-2.5 py-1.5 text-xs font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                          {step.skippedReason ?? 'Bước này chưa có khối nhà tương ứng.'}
                        </p>
                      )}

                      {step.block && (
                        <p className="mt-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                          {step.block.name}
                        </p>
                      )}

                      <p className="mt-2 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                        {step.description}
                      </p>

                      <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-slate-50 px-2.5 py-2 text-sm font-medium leading-relaxed text-slate-700 dark:bg-slate-900/70 dark:text-slate-300">
                        <Navigation className="mt-0.5 h-4 w-4 shrink-0 text-sky-700 dark:text-sky-400" aria-hidden="true" />
                        {step.travelHint}
                      </p>

                      {step.notes.length > 0 && (
                        <ul className="mt-2 space-y-1">
                          {step.notes.map((note) => (
                            <li
                              key={note}
                              className="flex items-start gap-1.5 text-xs font-medium leading-relaxed text-slate-600 dark:text-slate-400"
                            >
                              <ChevronRight className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              {note}
                            </li>
                          ))}
                        </ul>
                      )}

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          Hoàn thành bước này: khoảng {formatDuration(step.cumulativeMinutes)} sau khi vào viện
                        </span>
                        {step.block && (
                          <button
                            type="button"
                            onClick={() => onRouteToBlock(step.block!.id)}
                            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 dark:bg-sky-600 dark:hover:bg-sky-700"
                          >
                            <Navigation className="h-4 w-4" aria-hidden="true" />
                            Dẫn đường tới khối này
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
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
          <section
            aria-labelledby="patient-journey-insurance-heading"
            className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-950/50"
          >
            <h3
              id="patient-journey-insurance-heading"
              className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white"
            >
              <ShieldCheck className="h-5 w-5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
              Giấy tờ &amp; thanh toán cần chuẩn bị
            </h3>
            <ul className="mt-2 space-y-1.5">
              {journey.insuranceNotes.map((note) => (
                <li
                  key={note}
                  className="flex items-start gap-2 text-sm font-medium leading-relaxed text-slate-700 dark:text-slate-300"
                >
                  <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                  {note}
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* ===== Sticky actions ===== */}
        <div className="shrink-0 border-t border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900 sm:px-6">
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={onOpenBooking}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 py-3 text-base font-bold text-white transition-colors hover:bg-sky-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 dark:bg-sky-600 dark:hover:bg-sky-700"
            >
              <CalendarCheck2 className="h-5 w-5" aria-hidden="true" />
              Đặt lịch khám trực tuyến
            </button>
            <a
              href={hotlineHref}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border-2 border-rose-300 bg-rose-50 px-4 py-3 text-base font-bold text-rose-800 transition-colors hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200 dark:hover:bg-rose-950"
            >
              <Phone className="h-5 w-5" aria-hidden="true" />
              Gọi hotline {journey.hotline}
            </a>
          </div>
          <p className="mt-2 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
            Thời gian chỉ là ước tính, có thể thay đổi theo số lượng người bệnh. Cần hỗ trợ khẩn cấp, hãy tới Nhà B4 (Khoa Hồi sức cấp cứu).
          </p>
        </div>
      </div>
    </div>
  );
}
