import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import {
  Ambulance,
  ArrowRight,
  Banknote,
  Bike,
  BookOpen,
  CarFront,
  DoorOpen,
  Flower2,
  Footprints,
  HeartPulse,
  Layers,
  Navigation,
  Phone,
  Ruler,
  ShieldAlert,
  SquareParking,
  UsersRound,
  X,
  type LucideIcon,
} from 'lucide-react';
import { HOSPITAL_GATES, HOSPITAL_PROFILE_2026 } from '../data/hospitalData';
import {
  PARKING_ESTIMATE_NOTE,
  PARKING_FACILITIES,
  PARKING_FEE_NOTE,
  PARKING_UNVERIFIED_CONTROLS_NOTE,
  VEHICLE_GATE_GUIDES,
  VEHICLE_GUIDE_DISCLAIMER,
  type ParkingAudience,
  type ParkingFacility,
  type VehicleGateGuide,
} from '../data/parkingData';

export interface ParkingGuideModalProps {
  /** Bật/tắt sổ tay “Gửi xe & lối vào khuôn viên”. */
  open: boolean;
  /** Đóng hộp thoại (nút X, phím Escape hoặc bấm ra nền tối). */
  onClose: () => void;
  /** Mở bản đồ 3D và dẫn đường tới khối/bãi; sổ tay tự đóng sau khi gọi. */
  onRouteToBlock: (blockId: string) => void;
}

type ParkingGuideTab = 'vehicles' | 'facilities';

const TAB_ORDER: readonly ParkingGuideTab[] = ['vehicles', 'facilities'];
const TAB_PANEL_ID = 'parking-guide-panel';
const FOCUSABLE_SELECTOR =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const HOTLINE_TEL = `tel:${HOSPITAL_PROFILE_2026.hotline.replace(/\./g, '')}`;
const EMERGENCY_TEL = 'tel:115';

const PARKING_TABS: readonly { id: ParkingGuideTab; label: string; Icon: LucideIcon }[] = [
  { id: 'vehicles', label: 'Theo phương tiện', Icon: CarFront },
  { id: 'facilities', label: 'Bốn bãi đỗ', Icon: SquareParking },
];

const GUIDE_ICONS: Record<VehicleGateGuide['mode'], LucideIcon> = {
  car: CarFront,
  motorbike: Bike,
  emergency: Ambulance,
  staff: UsersRound,
  funeral: Flower2,
};

const KIND_META: Record<ParkingFacility['kind'], { label: string; Icon: LucideIcon }> = {
  motorbike: { label: 'Xe máy', Icon: Bike },
  car: { label: 'Ô tô', Icon: CarFront },
};

const AUDIENCE_LABELS: Record<ParkingAudience, string> = {
  visitor: 'Dành cho khách',
  staff: 'Dành cho CBNV',
  both: 'Khách & CBNV',
};

/** Đích dẫn đường khi nhóm phương tiện không có bãi đỗ riêng trong dữ liệu. */
const GUIDE_FALLBACK_ROUTE_TARGETS: Partial<Record<VehicleGateGuide['mode'], string>> = {
  emergency: 'B4',
  funeral: 'ĐT',
};

/**
 * Ghi chú cổng vào PKO viết lại cho người bệnh: dữ liệu gốc trong
 * `parkingData.ts` nhắc tên trường nội bộ (`hospitalData`, `preferredGate`, `ave4`)
 * nên không đưa nguyên văn lên giao diện; nội dung và mức độ chưa xác minh giữ nguyên.
 */
const PKO_GATE_CAVEAT =
  'Sơ đồ khối ghi cổng ưu tiên của PKO là Cổng số 2, trong khi Cổng số 2 được mô tả là lối xe máy khách hàng. Hướng dẫn gửi ô tô tạm theo phương án vào Cổng số 1 rồi theo trục nội viện ra PKO (phía sau B5); cổng vào/ra thực tế của PKO chưa được khảo sát, cần xác minh tại chỗ.';

function formatIndex(index: number): string {
  return String(index + 1).padStart(2, '0');
}

function formatNumber(value: number): string {
  return String(value).replace('.', ',');
}

/** “Cổng số 1 (Cổng chính · …)” → “Cổng số 1” để làm huy hiệu cổng gọn. */
function getGateBadgeLabel(gateId: VehicleGateGuide['gateId']): string {
  if (gateId === 'gate_rear') return 'Cổng vành đai';
  return HOSPITAL_GATES[gateId].name.split(' (')[0];
}

function getGuideRouteTarget(guide: VehicleGateGuide): string | null {
  return guide.parkingBlockId ?? GUIDE_FALLBACK_ROUTE_TARGETS[guide.mode] ?? null;
}

function getFacilityGateNote(facility: ParkingFacility): string | undefined {
  if (facility.blockId === 'PKO' && facility.gateNote) return PKO_GATE_CAVEAT;
  return facility.gateNote;
}

/**
 * `capacityNote` trong dữ liệu gồm phần căn cứ ước tính + hai câu ghi chú chung
 * (lặp lại ở khối lưu ý cuối sổ, trong đó câu thứ hai nhắc tên trường nội bộ
 * `hasBarrier`/`hasAttendant`). Ở thẻ bãi chỉ giữ phần căn cứ ước tính; hiện trạng
 * barie/người trông giữ được diễn đạt riêng cho người bệnh ngay bên dưới.
 */
function getCapacityBasis(facility: ParkingFacility): string {
  let text = facility.capacityNote;
  for (const suffix of [PARKING_ESTIMATE_NOTE, PARKING_UNVERIFIED_CONTROLS_NOTE]) {
    const index = text.lastIndexOf(suffix);
    if (index > 0) text = text.slice(0, index);
  }
  return text.trim();
}

/**
 * Sổ tay “Gửi xe & lối vào khuôn viên” — hướng dẫn vào cổng theo 5 nhóm phương tiện
 * và tra cứu 4 bãi đỗ (PKK, PKC1, PKC2, PKO). Component thuần props, không gọi mạng;
 * mọi số liệu lấy từ `parkingData.ts` và được trình bày như ước tính theo sơ đồ bệnh viện.
 */
export function ParkingGuideModal({ open, onClose, onRouteToBlock }: ParkingGuideModalProps) {
  const [tab, setTab] = useState<ParkingGuideTab>('vehicles');
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const tabRefs = useRef<Record<ParkingGuideTab, HTMLButtonElement | null>>({
    vehicles: null,
    facilities: null,
  });
  const onCloseRef = useRef(onClose);
  const onRouteToBlockRef = useRef(onRouteToBlock);
  onCloseRef.current = onClose;
  onRouteToBlockRef.current = onRouteToBlock;

  // Mỗi lần mở lại, sổ bắt đầu ở trang “Theo phương tiện”: đặt lại trang khi sổ đóng
  // (lúc này hộp thoại đã ẩn) để lần mở kế tiếp không bị nháy trang cũ.
  useEffect(() => {
    if (!open) setTab('vehicles');
  }, [open]);

  // Đưa nội dung về đầu sổ khi đổi trang hoặc mở lại.
  useEffect(() => {
    const panel = panelRef.current;
    if (panel) panel.scrollTop = 0;
  }, [tab, open]);

  // Đóng bằng Escape, giữ focus trong hộp thoại và hoàn trả focus cho phần tử đã mở sổ.
  useEffect(() => {
    if (!open) return;
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus({ preventScroll: true });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const container = dialogRef.current;
      if (!container) return;
      const focusables = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (element) =>
          element.offsetParent !== null &&
          !element.hasAttribute('disabled') &&
          element.getAttribute('aria-hidden') !== 'true',
      );
      if (focusables.length === 0) {
        event.preventDefault();
        container.focus();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !container.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !container.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (previousFocus && document.contains(previousFocus)) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (!open) return null;

  const routeAndClose = (blockId: string) => {
    onRouteToBlockRef.current(blockId);
    onCloseRef.current();
  };

  // Điều hướng tab bằng bàn phím theo chuẩn ARIA tabs (mũi tên trái/phải, Home, End).
  const handleTabKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    const currentIndex = TAB_ORDER.indexOf(tab);
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TAB_ORDER.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_ORDER.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    event.stopPropagation();
    const nextTab = TAB_ORDER[nextIndex];
    setTab(nextTab);
    tabRefs.current[nextTab]?.focus();
  };

  return (
    <div
      className="fixed inset-0 z-[1075] flex items-end justify-center bg-[rgba(8,20,17,0.68)] p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="parking-guide-title"
        aria-describedby="parking-guide-desc"
        tabIndex={-1}
        className="hb-sheet flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-[6px] rounded-b-none border-t-[3px] border-t-[var(--hb-brand)] outline-none sm:max-h-[90vh] sm:rounded-[6px]"
        onClick={(event) => event.stopPropagation()}
      >
        {/* ===== Đầu sổ: số mục, tiêu đề serif, lời dẫn in nghiêng ===== */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--hb-line-strong)] bg-[var(--hb-surface)] px-4 pb-4 pt-4 sm:px-6 sm:pb-5 sm:pt-5">
          <div className="flex min-w-0 items-start gap-3">
            <span
              aria-hidden="true"
              className="mt-1 hidden h-11 w-11 shrink-0 items-center justify-center rounded-[3px] border border-[var(--hb-line-strong)] bg-[var(--hb-brand-soft)] text-[var(--hb-brand)] sm:flex"
            >
              <SquareParking className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="font-mono text-[11px] font-bold tracking-[0.16em] text-[var(--hb-accent)]">
                  MỤC 04
                </span>
                <span className="h-px w-5 bg-[var(--hb-line-strong)]" aria-hidden="true" />
                <span className="hb-eyebrow text-[11px] leading-relaxed text-[var(--hb-ink-soft)]">
                  Sổ tay chỉ dẫn · Lối vào khuôn viên
                </span>
              </div>
              <h2
                id="parking-guide-title"
                className="hb-display mt-1.5 text-[25px] leading-[1.08] sm:text-[32px]"
              >
                Gửi xe &amp; lối vào khuôn viên
              </h2>
              <p
                id="parking-guide-desc"
                className="hb-serif mt-2 max-w-2xl text-balance text-[14px] italic leading-relaxed text-[var(--hb-ink-soft)] sm:text-[15px]"
              >
                Chọn đúng cổng theo phương tiện, gửi xe đúng bãi rồi đi bộ vào khối khám. Hướng dẫn
                tổng hợp theo sơ đồ bệnh viện, chưa khảo sát thực địa.
              </p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Đóng hướng dẫn gửi xe và lối vào"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[3px] border border-[var(--hb-line-strong)] text-[var(--hb-ink-soft)] transition-colors hover:bg-[var(--hb-surface-2)] hover:text-[var(--hb-ink)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* ===== Hai trang sổ: Theo phương tiện / Bốn bãi đỗ ===== */}
        <div
          role="tablist"
          aria-label="Nội dung hướng dẫn gửi xe"
          className="hb-scroll flex shrink-0 items-center overflow-x-auto border-b border-[var(--hb-line)] bg-[var(--hb-surface-2)] px-4 sm:px-6"
        >
          {PARKING_TABS.map((item) => {
            const selected = tab === item.id;
            const TabIcon = item.Icon;
            return (
              <button
                key={item.id}
                ref={(node) => {
                  tabRefs.current[item.id] = node;
                }}
                id={`parking-tab-${item.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={TAB_PANEL_ID}
                tabIndex={selected ? 0 : -1}
                onClick={() => setTab(item.id)}
                onKeyDown={handleTabKeyDown}
                className="hb-tab min-h-11 shrink-0 gap-1.5 px-1 text-[13px] last:mr-0"
              >
                <TabIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div
          ref={panelRef}
          id={TAB_PANEL_ID}
          role="tabpanel"
          aria-labelledby={`parking-tab-${tab}`}
          className="hb-scroll hb-selectable min-h-0 flex-1 space-y-4 overflow-y-auto bg-[var(--hb-surface)] px-4 py-4 sm:px-6 sm:py-5"
        >
          {tab === 'vehicles' && (
            <>
              <h3 className="hb-rule-label text-[11px]">
                <BookOpen className="h-3.5 w-3.5 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                <span>Chọn nhóm phương tiện của bạn</span>
              </h3>

              {VEHICLE_GATE_GUIDES.map((guide, index) => {
                const isEmergency = guide.mode === 'emergency';
                const GuideIcon = GUIDE_ICONS[guide.mode];
                const gate = HOSPITAL_GATES[guide.gateId];
                const routeTarget = getGuideRouteTarget(guide);
                return (
                  <article
                    key={guide.mode}
                    className={`overflow-hidden rounded-[4px] border bg-[var(--hb-surface-2)] ${
                      isEmergency
                        ? 'border-[var(--hb-accent)]'
                        : 'border-[var(--hb-line-strong)]'
                    }`}
                  >
                    {/* Đầu trang sổ: số thứ tự mono, tiêu đề serif, huy hiệu cổng */}
                    <header
                      className={`flex items-start gap-3 border-b px-3.5 py-3.5 sm:px-4 ${
                        isEmergency
                          ? 'border-[var(--hb-accent)] bg-[var(--hb-accent-soft)]'
                          : 'border-[var(--hb-line)]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[3px] border font-mono text-[15px] font-bold leading-none tabular-nums ${
                          isEmergency
                            ? 'border-[var(--hb-accent)] bg-[var(--hb-accent)] text-[var(--hb-on-accent)]'
                            : 'border-[var(--hb-line-strong)] bg-[var(--hb-surface)] text-[var(--hb-ink)]'
                        }`}
                      >
                        {formatIndex(index)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                          <h4 className="flex min-w-0 items-center gap-2">
                            <GuideIcon
                              className={`h-5 w-5 shrink-0 ${
                                isEmergency ? 'text-[var(--hb-accent)]' : 'text-[var(--hb-brand)]'
                              }`}
                              aria-hidden="true"
                            />
                            <span className="hb-title text-[19px] leading-snug sm:text-[21px]">
                              {guide.label}
                            </span>
                          </h4>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-[3px] px-2 py-1 text-[11.5px] font-bold leading-tight sm:text-[12px] ${
                              isEmergency
                                ? 'bg-[var(--hb-accent)] text-[var(--hb-on-accent)]'
                                : 'bg-[var(--hb-brand)] text-[var(--hb-on-brand)]'
                            }`}
                          >
                            <DoorOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            {getGateBadgeLabel(guide.gateId)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[12px] font-medium leading-snug text-[var(--hb-muted)]">
                          {gate.vehicleLabel}
                        </p>
                      </div>
                    </header>

                    <div className="space-y-3 px-3.5 pb-4 pt-3.5 sm:px-4">
                      <p className="text-[14px] font-semibold leading-relaxed text-[var(--hb-ink)]">
                        {guide.summary}
                      </p>
                      <p className="text-[13.5px] leading-relaxed text-[var(--hb-ink-soft)]">
                        {guide.detail}
                      </p>

                      <div className="flex flex-wrap items-center gap-2.5 border-t border-[var(--hb-line)] pt-3">
                        {routeTarget && (
                          <button
                            type="button"
                            onClick={() => routeAndClose(routeTarget)}
                            className={`hb-btn ${
                              isEmergency ? 'hb-btn-accent' : 'hb-btn-primary'
                            } min-h-11 gap-1.5 px-3.5 py-2.5 text-[13.5px] font-bold`}
                          >
                            <Navigation className="h-4 w-4 shrink-0" aria-hidden="true" />
                            Dẫn đường tới {routeTarget}
                            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                          </button>
                        )}
                        {guide.mode === 'staff' && (
                          <button
                            type="button"
                            onClick={() => routeAndClose('PKC2')}
                            className="hb-btn hb-btn-ghost min-h-11 gap-1.5 bg-[var(--hb-surface)] px-3.5 py-2.5 text-[13.5px] font-bold"
                          >
                            <Navigation className="h-4 w-4 shrink-0" aria-hidden="true" />
                            Dẫn đường tới PKC2
                          </button>
                        )}
                        {isEmergency && (
                          <a
                            href={EMERGENCY_TEL}
                            className="hb-btn min-h-11 gap-2 border-2 border-[var(--hb-accent)] bg-[var(--hb-surface)] px-4 py-2.5 text-[14px] font-bold text-[var(--hb-accent)] transition-colors hover:bg-[var(--hb-accent)] hover:text-[var(--hb-on-accent)]"
                          >
                            <HeartPulse className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                            Gọi 115
                          </a>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </>
          )}

          {tab === 'facilities' && (
            <>
              <h3 className="hb-rule-label text-[11px]">
                <SquareParking className="h-3.5 w-3.5 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                <span>Bốn bãi đỗ · số liệu ước tính</span>
              </h3>

              {PARKING_FACILITIES.map((facility) => {
                const kindMeta = KIND_META[facility.kind];
                const KindIcon = kindMeta.Icon;
                const gateIn = HOSPITAL_GATES[facility.gateIn];
                const gateNote = getFacilityGateNote(facility);
                const layoutAxisLabel = facility.layout.axis === 'x' ? 'ngang' : 'dọc';
                return (
                  <article
                    key={facility.blockId}
                    className="overflow-hidden rounded-[4px] border border-[var(--hb-line-strong)] bg-[var(--hb-surface-2)]"
                  >
                    {/* Đầu thẻ: mã bãi mono, tên serif, loại xe & đối tượng */}
                    <header className="flex items-start gap-3 border-b border-[var(--hb-line)] px-3.5 py-3.5 sm:px-4">
                      <span className="flex h-10 min-w-12 shrink-0 items-center justify-center rounded-[3px] bg-[var(--hb-brand)] px-2 font-mono text-[12px] font-bold leading-none tracking-[0.04em] text-[var(--hb-on-brand)]">
                        {facility.code}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h4 className="hb-title text-[19px] leading-snug sm:text-[21px]">
                          {facility.name}
                        </h4>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1.5 rounded-[3px] border border-[var(--hb-line-strong)] bg-[var(--hb-surface)] px-2 py-1 text-[12px] font-semibold leading-none text-[var(--hb-ink)]">
                            <KindIcon
                              className="h-3.5 w-3.5 shrink-0 text-[var(--hb-brand)]"
                              aria-hidden="true"
                            />
                            {kindMeta.label}
                          </span>
                          <span className="inline-flex items-center gap-1.5 rounded-[3px] border border-[var(--hb-line-strong)] bg-[var(--hb-surface)] px-2 py-1 text-[12px] font-semibold leading-none text-[var(--hb-ink)]">
                            <UsersRound
                              className="h-3.5 w-3.5 shrink-0 text-[var(--hb-brand)]"
                              aria-hidden="true"
                            />
                            {AUDIENCE_LABELS[facility.audience]}
                          </span>
                        </div>
                      </div>
                    </header>

                    <div className="space-y-3.5 px-3.5 pb-4 pt-3.5 sm:px-4">
                      {/* Bảng biên bản ba ô: cổng vào, diện tích, sức chứa ước tính */}
                      <dl className="grid grid-cols-1 overflow-hidden rounded-[4px] border border-[var(--hb-line)] bg-[var(--hb-surface)] sm:grid-cols-3">
                        <div className="border-b border-[var(--hb-line)] px-3.5 py-3 sm:border-b-0 sm:border-r">
                          <dt className="flex items-center gap-1.5">
                            <DoorOpen className="h-3.5 w-3.5 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                            <span className="hb-eyebrow text-[10.5px]">Cổng vào theo sơ đồ</span>
                          </dt>
                          <dd className="mt-1.5 text-[13px] font-semibold leading-snug text-[var(--hb-ink)]">
                            {gateIn.name}
                          </dd>
                        </div>
                        <div className="border-b border-[var(--hb-line)] px-3.5 py-3 sm:border-b-0 sm:border-r">
                          <dt className="flex items-center gap-1.5">
                            <Ruler className="h-3.5 w-3.5 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                            <span className="hb-eyebrow text-[10.5px]">Diện tích mặt bằng</span>
                          </dt>
                          <dd className="mt-1.5 font-mono text-[19px] font-bold leading-none tabular-nums text-[var(--hb-ink)]">
                            {formatNumber(facility.areaM2)} m²
                          </dd>
                        </div>
                        <div className="px-3.5 py-3">
                          <dt className="flex items-center gap-1.5">
                            <SquareParking
                              className="h-3.5 w-3.5 shrink-0 text-[var(--hb-brand)]"
                              aria-hidden="true"
                            />
                            <span className="hb-eyebrow text-[10.5px]">Sức chứa ước tính</span>
                          </dt>
                          <dd className="mt-1.5 text-[14px] font-bold leading-snug text-[var(--hb-ink)]">
                            ≈ {facility.estimatedCapacity} chỗ (ước tính)
                          </dd>
                        </div>
                      </dl>

                      <p className="text-[12.5px] leading-relaxed text-[var(--hb-ink-soft)]">
                        <span className="font-semibold text-[var(--hb-ink)]">Bố trí ước tính:</span>{' '}
                        {facility.layout.rows} dãy ô đỗ · vạch chia {formatNumber(facility.layout.stallWidthM)} m ·
                        trục {layoutAxisLabel}.
                      </p>
                      <p className="text-[12.5px] leading-relaxed text-[var(--hb-muted)]">
                        {getCapacityBasis(facility)}
                      </p>

                      {/* Hiện trạng theo sơ đồ — không khẳng định vắng barie/người trông giữ */}
                      <div className="flex items-start gap-2 border-t border-[var(--hb-line)] pt-3 text-[12.5px] leading-relaxed text-[var(--hb-ink-soft)]">
                        <Layers
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--hb-brand)]"
                          aria-hidden="true"
                        />
                        <p>
                          <span className="font-semibold text-[var(--hb-ink)]">
                            Hiện trạng theo sơ đồ (chưa khảo sát thực địa):
                          </span>{' '}
                          {facility.covered ? 'có mái che' : 'chưa ghi nhận mái che'} · {facility.levels} tầng ·
                          barie: {facility.hasBarrier ? 'có ghi nhận trong sơ đồ' : 'chưa ghi nhận trong sơ đồ'} ·
                          người trông giữ:{' '}
                          {facility.hasAttendant
                            ? 'có ghi nhận trong sơ đồ'
                            : 'chưa ghi nhận trong sơ đồ'}
                          .
                        </p>
                      </div>

                      {/* Lối đi bộ ước tính từ bãi tới từng khối */}
                      <div>
                        <h5 className="flex items-center gap-1.5 text-[13px] font-semibold leading-snug text-[var(--hb-ink)]">
                          <Footprints
                            className="h-4 w-4 shrink-0 text-[var(--hb-brand)]"
                            aria-hidden="true"
                          />
                          Đi bộ ước tính từ bãi tới các khối
                        </h5>
                        <ul className="mt-2 grid grid-cols-1 gap-x-6 border-t border-[var(--hb-line)] sm:grid-cols-2">
                          {facility.walkTargets.map((target) => (
                            <li
                              key={target.blockId}
                              className="flex items-baseline justify-between gap-3 border-b border-[var(--hb-line)] py-2 last:border-b-0"
                            >
                              <span className="min-w-0 text-[13px] font-medium leading-snug text-[var(--hb-ink)]">
                                {target.label}
                              </span>
                              <span className="shrink-0 whitespace-nowrap font-mono text-[12px] font-semibold tabular-nums text-[var(--hb-ink-soft)]">
                                {target.meters} m · ~{target.minutes} phút
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {gateNote && (
                        <div className="hb-notice flex items-start gap-2.5 px-3 py-2.5 text-[12.5px] leading-relaxed text-[var(--hb-ink)]">
                          <DoorOpen
                            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--hb-brand)]"
                            aria-hidden="true"
                          />
                          <p>
                            <span className="font-semibold">Ghi chú cổng vào:</span> {gateNote}
                          </p>
                        </div>
                      )}

                      <p className="flex items-start gap-2 text-[12px] leading-relaxed text-[var(--hb-muted)]">
                        <Banknote
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--hb-gold)]"
                          aria-hidden="true"
                        />
                        <span>{facility.note}</span>
                      </p>

                      <div className="flex flex-wrap items-center gap-2.5 border-t border-[var(--hb-line)] pt-3">
                        <button
                          type="button"
                          onClick={() => routeAndClose(facility.blockId)}
                          className="hb-btn hb-btn-primary min-h-11 gap-1.5 px-3.5 py-2.5 text-[13.5px] font-bold"
                        >
                          <Navigation className="h-4 w-4 shrink-0" aria-hidden="true" />
                          Dẫn đường tới {facility.blockId}
                          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </>
          )}

          {/* ===== Lưu ý vàng son cuối sổ: phí, ước tính, miễn trừ & hotline ===== */}
          <aside
            aria-label="Lưu ý trước khi gửi xe"
            className="hb-notice hb-notice-gold space-y-2.5 px-3.5 py-3.5"
          >
            <p className="flex items-center gap-2 text-[13px] font-semibold leading-snug text-[var(--hb-ink)]">
              <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--hb-gold)]" aria-hidden="true" />
              Lưu ý trước khi gửi xe
            </p>
            <ul className="space-y-1.5 text-[12.5px] leading-relaxed text-[var(--hb-ink)]">
              <li className="flex items-start gap-2">
                <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 bg-[var(--hb-gold)]" />
                <span>{PARKING_FEE_NOTE}</span>
              </li>
              <li className="flex items-start gap-2">
                <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 bg-[var(--hb-gold)]" />
                <span>{PARKING_ESTIMATE_NOTE}</span>
              </li>
              <li className="flex items-start gap-2">
                <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 bg-[var(--hb-gold)]" />
                <span>{VEHICLE_GUIDE_DISCLAIMER}</span>
              </li>
            </ul>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 border-t border-[var(--hb-line-strong)] pt-2.5 text-[13px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--hb-ink)]">
                <Phone className="h-4 w-4 shrink-0 text-[var(--hb-gold)]" aria-hidden="true" />
                Cần hỗ trợ? Gọi tổng đài bệnh viện
              </span>
              <a
                href={HOTLINE_TEL}
                className="hb-link font-mono text-[14px] font-bold tabular-nums"
              >
                {HOSPITAL_PROFILE_2026.hotline}
              </a>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
