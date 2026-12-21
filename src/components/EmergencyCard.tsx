import { useEffect, useRef } from 'react';
import {
  AlertTriangle,
  Ambulance,
  HeartPulse,
  ListChecks,
  MapPin,
  Navigation,
  Phone,
  ShieldAlert,
  X,
} from 'lucide-react';
import { getEmergencyGuidance } from '../utils/emergency';

interface EmergencyCardProps {
  open: boolean;
  onClose: () => void;
  /** Jump to the 3D/2D directions for the emergency block */
  onRouteToBlock: (blockId: string) => void;
}

/**
 * Offline-first emergency card.
 *
 * Renders purely from the baked hospital dataset (no network, no Gemini, no map
 * tiles), exposes the national emergency number 115 as the primary action and
 * includes a one-tap 3D route to Nhà B4 (Hồi sức Cấp cứu 24/7).
 */
export function EmergencyCard({ open, onClose, onRouteToBlock }: EmergencyCardProps) {
  const guidance = getEmergencyGuidance();
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    const timer = window.setTimeout(() => closeRef.current?.focus(), 30);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(timer);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="emergency-title"
      aria-describedby="emergency-subtitle"
      className="fixed inset-0 z-[1080] flex items-center justify-center bg-[rgba(8,20,17,0.68)] p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="hb-scroll flex max-h-[92vh] w-full max-w-xl flex-col overflow-y-auto rounded-[6px] border border-[var(--hb-line-strong)] border-t-[4px] border-t-[var(--hb-accent)] bg-[var(--hb-surface)] text-[var(--hb-ink)] shadow-[var(--hb-shadow)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ===== Đầu thẻ: dải đỏ gạch, tiêu đề serif ===== */}
        <div className="flex items-start justify-between gap-3 px-5 pb-4 pt-5">
          <div className="flex min-w-0 items-start gap-3.5">
            <span className="mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-[3px] bg-[var(--hb-accent)] text-[var(--hb-on-accent)]">
              <Ambulance className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="font-mono text-[11px] font-bold tracking-[0.16em] text-[var(--hb-accent)]">
                  MỤC CẤP CỨU
                </span>
                <span className="h-px w-5 bg-[var(--hb-line-strong)]" aria-hidden="true" />
                <span className="hb-eyebrow whitespace-nowrap text-[11px] leading-relaxed text-[var(--hb-ink-soft)]">
                  Sổ tay chỉ dẫn
                </span>
              </div>
              <h2
                id="emergency-title"
                className="hb-display mt-1 text-[24px] leading-[1.12] sm:text-[28px]"
              >
                {guidance.headline}
              </h2>
              <p
                id="emergency-subtitle"
                className="mt-1.5 text-[13px] font-medium leading-snug text-[var(--hb-ink-soft)]"
              >
                {guidance.subheadline} · Dùng được khi mất mạng
              </p>
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label="Đóng thẻ cấp cứu"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[3px] border border-[var(--hb-line-strong)] text-[var(--hb-ink-soft)] transition-colors hover:bg-[var(--hb-surface-2)] hover:text-[var(--hb-ink)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-5 px-5 pb-5">
          {/* ===== Hai số điện thoại: 115 nổi bật bằng đỏ gạch ===== */}
          <div className="grid gap-2.5 sm:grid-cols-2">
            {guidance.contacts.map((contact) => (
              <a
                key={contact.id}
                href={`tel:${contact.tel}`}
                className={`flex min-h-16 items-start gap-3 rounded-[4px] border p-3.5 transition-colors ${
                  contact.primary
                    ? 'border-[var(--hb-accent)] bg-[var(--hb-accent-soft)] hover:border-[var(--hb-accent-strong)]'
                    : 'border-[var(--hb-line-strong)] bg-[var(--hb-surface-2)] hover:border-[var(--hb-brand)] hover:bg-[var(--hb-surface-3)]'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[3px] ${
                    contact.primary
                      ? 'bg-[var(--hb-accent)] text-[var(--hb-on-accent)]'
                      : 'border border-[var(--hb-line-strong)] bg-[var(--hb-surface)] text-[var(--hb-brand)]'
                  }`}
                >
                  <Phone className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="hb-eyebrow block text-[11px] leading-relaxed text-[var(--hb-ink-soft)]">
                    {contact.label}
                  </span>
                  <span
                    className={`mt-1 block font-mono font-bold leading-none tabular-nums ${
                      contact.primary
                        ? 'text-[32px] tracking-[-0.02em] text-[var(--hb-accent)]'
                        : 'text-[25px] tracking-[-0.01em] text-[var(--hb-ink)]'
                    }`}
                  >
                    {contact.number}
                  </span>
                  <span className="mt-2 block text-[12.5px] leading-relaxed text-[var(--hb-ink-soft)]">
                    {contact.description}
                  </span>
                </span>
              </a>
            ))}
          </div>

          {/* ===== Lưu ý vàng son ===== */}
          <div className="hb-notice hb-notice-gold">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--hb-ink)]">
              <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--hb-gold)]" aria-hidden="true" />
              Trong tình huống nguy kịch
            </div>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--hb-ink-soft)]">
              {guidance.disclaimer}
            </p>
          </div>

          {/* ===== Các bước tới Nhà B4: đánh số kiểu biên bản ===== */}
          <div>
            <div className="mb-2 flex items-start gap-2">
              <MapPin className="mt-1 h-4 w-4 shrink-0 text-[var(--hb-accent)]" aria-hidden="true" />
              <h3 className="hb-title text-[17px] leading-snug">
                Đường tới {guidance.emergencyBlockCode} · {guidance.emergencyBlockName}
              </h3>
            </div>
            <ol className="border-t border-[var(--hb-line)]">
              {guidance.steps.map((step, idx) => (
                <li
                  key={step.title}
                  className="flex items-start gap-3 border-b border-[var(--hb-line)] py-3"
                >
                  <span
                    className="w-6 shrink-0 pt-px font-mono text-[19px] font-semibold leading-none tabular-nums text-[var(--hb-accent)]"
                    aria-hidden="true"
                  >
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold leading-snug text-[var(--hb-ink)]">
                      {step.title}
                    </div>
                    <p className="mt-1 text-[13px] leading-relaxed text-[var(--hb-ink-soft)]">
                      {step.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          {/* ===== Chuẩn bị trên đường đi ===== */}
          <div className="hb-inset p-3.5">
            <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--hb-ink)]">
              <ListChecks className="h-4 w-4 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
              Chuẩn bị trên đường đi
            </div>
            <ul className="mt-2 space-y-1.5">
              {guidance.preparation.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[var(--hb-ink-soft)]"
                >
                  <span aria-hidden="true" className="mt-[8px] h-[2px] w-2.5 shrink-0 bg-[var(--hb-gold)]" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          {!guidance.dataComplete && (
            <p
              role="alert"
              className="hb-notice hb-notice-accent flex items-center gap-2 text-[13px] font-semibold leading-snug"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--hb-accent)]" aria-hidden="true" />
              Dữ liệu khối cấp cứu chưa đầy đủ — vui lòng gọi 115.
            </p>
          )}

          {/* ===== Hành động ===== */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => {
                onRouteToBlock(guidance.emergencyBlockId);
                onClose();
              }}
              className="hb-btn hb-btn-accent min-h-12 flex-1 px-4 py-3 text-[15px] font-bold"
            >
              <Navigation className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              Dẫn đường tới {guidance.emergencyBlockCode}
            </button>
            <a
              href="tel:115"
              className="hb-btn min-h-12 flex-1 border-2 border-[var(--hb-accent)] bg-transparent px-4 py-3 text-[15px] font-bold text-[var(--hb-accent)] hover:bg-[var(--hb-accent-soft)] sm:flex-none"
            >
              <HeartPulse className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              Gọi 115
            </a>
          </div>

          <p className="border-t border-[var(--hb-line)] pt-3 text-center font-mono text-[11px] leading-relaxed tracking-[0.03em] text-[var(--hb-muted)]">
            {guidance.lastVerified} · Cổng vào: {guidance.gateName}
          </p>
        </div>
      </div>
    </div>
  );
}
