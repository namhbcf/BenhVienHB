import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Info,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  getBlockById,
  HOSPITAL_GATES,
  HOSPITAL_PROFILE_2026,
} from '../data/hospitalData';
import { PATIENT_CHECKUP_STEPS } from '../data/youtubeVideos';

/**
 * Các mục của sổ tay tĩnh.
 * - 'booking': Chuẩn bị đi khám (giấy tờ, trước khi đi, 4 bước khám, lối vào).
 * - 'bhyt': Thông tin trung tính về BHYT và giấy tờ.
 * - 'zalo': Liên hệ tổng đài & cổng thông tin (giữ id cũ để tương thích App).
 * - 'vietqr': chỉ giữ trong union để tương thích ngược; KHÔNG còn nội dung
 *   thanh toán QR, khi được truyền vào sẽ hiển thị mục 'booking'.
 */
export type DigitalHealthTab = 'booking' | 'bhyt' | 'zalo' | 'vietqr';

interface DigitalHealthModalProps {
  open: boolean;
  initialTab?: DigitalHealthTab;
  initialBlockId?: string | null;
  onClose: () => void;
  onRouteToBlock: (blockId: string) => void;
}

type ActiveHealthTab = Exclude<DigitalHealthTab, 'vietqr'>;

const HOTLINE_TEL = `tel:${HOSPITAL_PROFILE_2026.hotline.replace(/\./g, '')}`;

const QUICK_ROUTES = [
  { blockId: 'A2', label: 'Nhà A2 · Tiếp đón & khám bệnh' },
  { blockId: 'B3', label: 'Nhà B3 · Cận lâm sàng' },
  { blockId: 'TH', label: 'Nhà thuốc TH · Nhận thuốc' },
] as const;

/** Danh sách giấy tờ nên mang — lời khuyên chung, không phải yêu cầu hồ sơ chính thức. */
const BRING_ITEMS = [
  'CCCD hoặc giấy tờ tùy thân có ảnh.',
  'Thẻ BHYT còn hiệu lực hoặc thẻ điện tử trên VssID (nếu có).',
  'Giấy hẹn, giấy chỉ định hoặc thông tin lịch khám nếu bạn đã đăng ký trước.',
  'Đơn thuốc, kết quả xét nghiệm hoặc phim chụp cũ (nếu có) để bác sĩ tham khảo.',
  'Danh sách các thuốc đang dùng (tên thuốc, liều lượng).',
] as const;

const BEFORE_YOU_GO_NOTES = [
  'Nên đến sớm hơn giờ hẹn khoảng 15–30 phút để làm thủ tục tiếp đón và tìm đúng khối nhà.',
  'Hỏi trước bác sĩ hoặc tổng đài nếu bạn được dặn nhịn ăn, nhịn uống hay ngừng thuốc cho xét nghiệm, siêu âm hoặc nội soi.',
  'Chọn cổng phù hợp: Cổng số 1 (Cổng chính) dành cho ô tô và xe cấp cứu; Cổng số 2 dành cho xe máy khách hàng.',
] as const;

function normalizeHealthTab(tab: DigitalHealthTab | undefined): ActiveHealthTab {
  if (tab === 'bhyt' || tab === 'zalo') return tab;
  return 'booking';
}

export function DigitalHealthModal({
  open,
  initialTab = 'booking',
  initialBlockId,
  onClose,
  onRouteToBlock,
}: DigitalHealthModalProps) {
  const [tab, setTab] = useState<ActiveHealthTab>(() => normalizeHealthTab(initialTab));
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setTab(normalizeHealthTab(initialTab));
  }, [open, initialTab]);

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

  /** Khối nhà được chọn khi mở sổ tay (từ bảng chỉ dẫn khối nhà hoặc mặc định A2). */
  const selectedBlock = useMemo(() => {
    if (initialBlockId) {
      const fromProp = getBlockById(initialBlockId);
      if (fromProp) return fromProp;
    }
    return getBlockById('A2') ?? null;
  }, [initialBlockId]);

  if (!open) return null;

  const selectedGate = selectedBlock ? HOSPITAL_GATES[selectedBlock.preferredGate] : null;

  const routeAndClose = (blockId: string) => {
    onRouteToBlock(blockId);
    onClose();
  };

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
                Giấy tờ cần mang · Bốn bước khám · Lối vào &amp; liên hệ
              </span>
            </div>
            <h2
              id="digital-health-title"
              className="hb-title mt-2 text-[23px] leading-[1.15] sm:text-[28px]"
            >
              Sổ tay chuẩn bị đi khám
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Đóng sổ tay chuẩn bị đi khám"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[3px] border border-[var(--hb-line-strong)] text-[var(--hb-ink-soft)] transition-colors hover:bg-[var(--hb-surface-2)] hover:text-[var(--hb-ink)]"
          >
            <X className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>

        {/* ===== Các mục ===== */}
        <div
          role="tablist"
          aria-label="Các mục của sổ tay"
          className="hb-scroll flex shrink-0 items-center overflow-x-auto border-y border-[var(--hb-line)] bg-[var(--hb-surface-2)] px-4 sm:px-6"
        >
          {(
            [
              { id: 'booking', label: 'Chuẩn bị đi khám', Icon: CalendarCheck2 },
              { id: 'bhyt', label: 'BHYT & giấy tờ', Icon: ShieldCheck },
              { id: 'zalo', label: 'Liên hệ tổng đài', Icon: MessageCircle },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              id={`tab-${id}`}
              type="button"
              role="tab"
              aria-selected={tab === id}
              aria-controls="digital-health-panel"
              onClick={() => setTab(id)}
              className="hb-tab min-h-11 shrink-0 gap-1.5 px-1 text-[13px] last:mr-0"
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        <div
          id="digital-health-panel"
          role="tabpanel"
          aria-labelledby={`tab-${tab}`}
          className="hb-scroll hb-selectable flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5"
        >
          {tab === 'booking' && (
            <>
              <div className="hb-notice hb-notice-gold flex items-start gap-2.5 text-[13px] leading-relaxed">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--hb-gold)]" aria-hidden="true" />
                <div>
                  <strong className="font-semibold">Đây là sổ tay hướng dẫn tĩnh, không phải lịch hẹn đã xác nhận.</strong>{' '}
                  Trang không thu thập thông tin cá nhân, không tạo mã đặt khám và chưa kết nối hệ thống đặt lịch
                  của bệnh viện. Vui lòng gọi{' '}
                  <a href={HOTLINE_TEL} className="hb-link font-bold whitespace-nowrap">
                    {HOSPITAL_PROFILE_2026.hotline}
                  </a>{' '}
                  để đặt lịch hoặc xác nhận lịch trước khi đến.
                </div>
              </div>

              {/* 1. Giấy tờ nên mang */}
              <section aria-labelledby="prep-bring-title" className="space-y-2.5">
                <h3
                  id="prep-bring-title"
                  className="hb-rule-label text-[13px] font-semibold text-[var(--hb-ink)]"
                >
                  <FileText className="h-4 w-4 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                  <span>Giấy tờ và đồ dùng nên mang</span>
                </h3>
                <ul className="hb-inset grid grid-cols-1 gap-x-5 gap-y-2 p-4 text-[13px] leading-relaxed text-[var(--hb-ink)] sm:grid-cols-2">
                  {BRING_ITEMS.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--hb-brand)]"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>

              {/* 2. Trước khi xuất phát */}
              <section aria-labelledby="prep-before-title" className="space-y-2.5">
                <h3
                  id="prep-before-title"
                  className="hb-rule-label text-[13px] font-semibold text-[var(--hb-ink)]"
                >
                  <Clock className="h-4 w-4 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                  <span>Trước khi xuất phát</span>
                </h3>
                <ol className="space-y-2 text-[13px] leading-relaxed text-[var(--hb-ink-soft)]">
                  {BEFORE_YOU_GO_NOTES.map((note, index) => (
                    <li key={note} className="flex items-start gap-2.5">
                      <span
                        className="mt-[1px] inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[2px] border border-[var(--hb-line-strong)] bg-[var(--hb-surface-2)] font-mono text-[11px] font-bold tabular-nums text-[var(--hb-brand)]"
                        aria-hidden="true"
                      >
                        {index + 1}
                      </span>
                      <span>{note}</span>
                    </li>
                  ))}
                </ol>
              </section>

              {/* 3. Bốn bước khi đến khám (nguồn: PATIENT_CHECKUP_STEPS) */}
              <section aria-labelledby="prep-steps-title" className="space-y-2.5">
                <h3
                  id="prep-steps-title"
                  className="hb-rule-label text-[13px] font-semibold text-[var(--hb-ink)]"
                >
                  <MapPin className="h-4 w-4 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                  <span>Bốn bước khi đến bệnh viện</span>
                </h3>
                <ol className="overflow-hidden rounded-[4px] border border-[var(--hb-line)] bg-[var(--hb-surface)]">
                  {PATIENT_CHECKUP_STEPS.map((item) => (
                    <li
                      key={item.step}
                      className="grid grid-cols-[34px_1fr] gap-2.5 border-b border-[var(--hb-line)] px-3.5 py-3 last:border-b-0"
                    >
                      <span
                        className="font-mono text-[17px] font-bold leading-none tabular-nums text-[var(--hb-accent)]"
                        aria-hidden="true"
                      >
                        {String(item.step).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                          <span className="hb-serif text-[14px] font-semibold leading-snug text-[var(--hb-ink)]">
                            {item.title}
                          </span>
                          <span className="rounded-[2px] border border-[var(--hb-line-strong)] px-1.5 py-px font-mono text-[10px] font-semibold tracking-[0.02em] text-[var(--hb-brand)]">
                            {item.blockLabel}
                          </span>
                        </div>
                        <p className="hb-soft mt-1 text-[12.5px] leading-relaxed">{item.detail}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>

              {/* 4. Lối vào & dẫn đường 3D */}
              {selectedBlock && (
                <section aria-labelledby="prep-route-title" className="hb-inset space-y-3 p-4">
                  <h3 id="prep-route-title" className="hb-eyebrow text-[11px]">
                    Lối vào &amp; dẫn đường 3D
                  </h3>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="hb-eyebrow text-[10.5px] text-[var(--hb-muted)]">Khối nhà đang chọn</div>
                      <div className="hb-serif mt-1 text-[16px] font-semibold leading-snug text-[var(--hb-ink)]">
                        <span className="mr-1.5 font-mono text-[12px] font-bold tracking-[0.04em] text-[var(--hb-accent)]">
                          {selectedBlock.code}
                        </span>
                        {selectedBlock.name}
                      </div>
                      {selectedGate && (
                        <div className="hb-soft mt-1 text-[12.5px] leading-snug">
                          Cổng gợi ý: {selectedGate.shortName} · {selectedGate.vehicleLabel}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => routeAndClose(selectedBlock.id)}
                      className="hb-btn hb-btn-primary min-h-11 shrink-0 gap-2 px-3.5 text-[13px]"
                    >
                      <Navigation className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Dẫn đường 3D tới {selectedBlock.code}
                    </button>
                  </div>
                  <div className="border-t border-[var(--hb-line)] pt-3">
                    <div className="hb-eyebrow mb-2 text-[10.5px]">Điểm đến thường gặp</div>
                    <div className="flex flex-wrap gap-2">
                      {QUICK_ROUTES.map((route) => (
                        <button
                          key={route.blockId}
                          type="button"
                          onClick={() => routeAndClose(route.blockId)}
                          className="hb-btn hb-btn-soft min-h-11 gap-1.5 px-3 text-[12px] leading-snug"
                        >
                          <Navigation
                            className="h-3.5 w-3.5 shrink-0 text-[var(--hb-brand)]"
                            aria-hidden="true"
                          />
                          {route.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </section>
              )}

              {/* Thanh toán & lưu ý trung thực */}
              <div className="hb-notice flex items-start gap-2.5 text-[13px] leading-relaxed">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                <div>
                  <strong className="font-semibold">Thanh toán tại quầy theo hướng dẫn của nhân viên.</strong>{' '}
                  Chi phí khám, xét nghiệm và các dịch vụ khác được thu theo quy định hiện hành của bệnh viện.
                  Trang web không hiển thị bảng giá và không tạo mã thanh toán; vui lòng hỏi nhân viên tại quầy
                  thu viện phí hoặc quầy tiếp đón về hình thức thanh toán được áp dụng.
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--hb-line)] pt-4">
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold leading-snug text-[var(--hb-ink)]">
                    Cần hỗ trợ trước khi đi khám?
                  </div>
                  <div className="hb-soft mt-0.5 text-[12.5px] leading-snug">
                    Gọi tổng đài bệnh viện hoặc xem mục Liên hệ tổng đài.
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={HOTLINE_TEL}
                    className="hb-btn hb-btn-ghost min-h-11 gap-2 px-3.5 text-[13px] font-semibold tabular-nums"
                  >
                    <Phone className="h-4 w-4 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                    {HOSPITAL_PROFILE_2026.hotline}
                  </a>
                  <button
                    type="button"
                    onClick={() => setTab('zalo')}
                    className="hb-link min-h-11 px-1 text-[12.5px]"
                  >
                    Liên hệ tổng đài →
                  </button>
                </div>
              </div>

              <div className="hb-notice hb-notice-accent flex items-start gap-2.5 text-[12.5px] leading-relaxed">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--hb-accent)]" aria-hidden="true" />
                <div>
                  <strong className="font-semibold">Trường hợp khẩn cấp:</strong> gọi{' '}
                  <a href="tel:115" className="hb-link font-bold whitespace-nowrap">
                    115
                  </a>{' '}
                  hoặc đến Nhà B4 — Khoa Hồi sức cấp cứu. Hãy ưu tiên xử lý cấp cứu trước; giấy tờ và thủ tục
                  BHYT có thể hoàn tất sau theo hướng dẫn của nhân viên y tế.
                </div>
              </div>
            </>
          )}

          {tab === 'bhyt' && (
            <div className="space-y-4">
              <div className="hb-inset space-y-3 p-4">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck
                    className="mt-1 h-5 w-5 shrink-0 text-[var(--hb-brand)]"
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="hb-title text-[19px] leading-snug">Thẻ BHYT và giấy tờ khi đi khám</h3>
                    <p className="mt-2 text-[13.5px] leading-relaxed hb-soft">
                      Khi đi khám bằng BHYT, bạn nên mang theo thẻ BHYT còn hiệu lực (bản giấy hoặc thẻ điện tử
                      trên VssID) cùng CCCD hoặc giấy tờ tùy thân có ảnh. Xuất trình giấy tờ tại quầy tiếp đón để
                      được hướng dẫn thủ tục và quyền lợi theo quy định.
                    </p>
                  </div>
                </div>
                <ul className="space-y-2 border-t border-[var(--hb-line)] pt-3 text-[13.5px] leading-relaxed text-[var(--hb-ink)]">
                  <li className="flex items-start gap-2">
                    <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-[1px] bg-[var(--hb-accent)]" aria-hidden="true" />
                    <span>
                      Kiểm tra thời hạn sử dụng thẻ trên cổng thông tin của BHXH Việt Nam trước khi đến khám.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-[1px] bg-[var(--hb-accent)]" aria-hidden="true" />
                    <span>
                      Thông tin về mức hưởng, giấy chuyển tuyến (nếu có) và các khoản chi trả: hỏi trực tiếp nhân
                      viên quầy tiếp đón hoặc bộ phận thu viện phí.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-[1px] bg-[var(--hb-accent)]" aria-hidden="true" />
                    <span>
                      Trang web chỉ hướng dẫn chuẩn bị; không tra cứu dữ liệu BHYT cá nhân và không thay thế thông
                      báo của cơ quan BHXH.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="hb-notice hb-notice-accent flex items-start gap-2.5 text-[13px] leading-relaxed">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--hb-accent)]" aria-hidden="true" />
                <div>
                  <strong className="font-semibold">Trường hợp cấp cứu:</strong> gọi ngay{' '}
                  <a href="tel:115" className="hb-link font-bold whitespace-nowrap">
                    115
                  </a>{' '}
                  hoặc đến Nhà B4 — Khoa Hồi sức cấp cứu. Ưu tiên xử lý cấp cứu trước; giấy tờ và thủ tục BHYT
                  có thể hoàn tất sau theo hướng dẫn của nhân viên y tế.
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <a
                  href="https://baohiemxahoi.gov.vn/tracuu/Pages/tra-cuu-thoi-han-su-dung-the-bhyt.aspx"
                  target="_blank"
                  rel="noreferrer"
                  className="hb-btn hb-btn-primary min-h-12 px-4 text-[13.5px]"
                >
                  <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Tra cứu thời hạn thẻ trên cổng BHXH Việt Nam
                </a>
                <button
                  type="button"
                  onClick={() => routeAndClose('A2')}
                  className="hb-btn hb-btn-ghost min-h-12 px-4 text-[13.5px]"
                >
                  <Navigation className="h-4 w-4 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                  Dẫn đường 3D tới Nhà A2
                </button>
                <button
                  type="button"
                  onClick={() => routeAndClose('B4')}
                  className="hb-btn hb-btn-ghost min-h-12 px-4 text-[13.5px]"
                >
                  <Navigation className="h-4 w-4 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                  Dẫn đường 3D tới Nhà B4
                </button>
              </div>
              <p className="text-[12px] leading-relaxed hb-muted">
                Liên kết tra cứu mở cổng thông tin điện tử của Bảo hiểm xã hội Việt Nam trong thẻ mới; trang này
                không đăng nhập thay bạn.
              </p>
            </div>
          )}

          {tab === 'zalo' && (
            <div className="space-y-4">
              <div className="hb-inset space-y-3 p-4">
                <div className="flex items-start gap-2.5">
                  <MessageCircle
                    className="mt-1 h-5 w-5 shrink-0 text-[var(--hb-brand)]"
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="hb-title text-[19px] leading-snug">
                      Liên hệ tổng đài &amp; cổng thông tin
                    </h3>
                    <p className="mt-2 text-[13.5px] leading-relaxed hb-soft">
                      Để hỏi giờ làm việc, lịch khám hoặc cần hỗ trợ trước khi đến, vui lòng gọi tổng đài bệnh
                      viện hoặc xem cổng thông tin điện tử. Trang web này là sổ tay chỉ dẫn tĩnh, không phải kênh
                      đặt khám hay nhận kết quả trực tuyến.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
                  <a
                    href={HOTLINE_TEL}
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
                      <span className="hb-eyebrow block text-[11px]">Cổng thông tin điện tử</span>
                      <span className="mt-1 block text-[14px] font-semibold leading-snug text-[var(--hb-brand)] [overflow-wrap:anywhere]">
                        {HOSPITAL_PROFILE_2026.website.replace(/^https?:\/\//, '')}
                      </span>
                    </span>
                    <ExternalLink className="h-5 w-5 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                  </a>
                </div>
              </div>
              <div className="hb-notice hb-notice-gold flex items-start gap-2.5 text-[13px] leading-relaxed">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--hb-gold)]" aria-hidden="true" />
                <div>
                  <strong className="font-semibold">Giờ làm việc (tham khảo):</strong>{' '}
                  {HOSPITAL_PROFILE_2026.workingHours}. Vui lòng gọi tổng đài để xác nhận trước khi đến, đặc biệt
                  vào ngày lễ, Tết.
                </div>
              </div>
              <div className="hb-notice hb-notice-accent flex items-start gap-2.5 text-[13px] leading-relaxed">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--hb-accent)]" aria-hidden="true" />
                <div>
                  <strong className="font-semibold">Cấp cứu:</strong> gọi{' '}
                  <a href="tel:115" className="hb-link font-bold whitespace-nowrap">
                    115
                  </a>{' '}
                  hoặc đến Nhà B4 — Khoa Hồi sức cấp cứu.
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
