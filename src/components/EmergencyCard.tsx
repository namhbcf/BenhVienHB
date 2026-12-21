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
      className="fixed inset-0 z-[1080] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-4"
      onClick={onClose}
    >
      <div
        className="hb-scroll flex max-h-[90vh] w-full max-w-xl flex-col overflow-y-auto rounded-2xl border-2 border-rose-300 bg-white shadow-2xl dark:border-rose-900 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 rounded-t-2xl bg-rose-600 px-5 py-4 text-white">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20">
              <Ambulance className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="emergency-title" className="text-base font-bold leading-tight sm:text-lg">
                {guidance.headline}
              </h2>
              <p id="emergency-subtitle" className="mt-1 text-xs font-medium text-rose-50">
                {guidance.subheadline} · Dùng được khi mất mạng
              </p>
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label="Đóng thẻ cấp cứu"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/20"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          <div className="grid gap-2 sm:grid-cols-2">
            {guidance.contacts.map((contact) => (
              <a
                key={contact.id}
                href={`tel:${contact.tel}`}
                className={`flex items-start gap-2.5 rounded-xl border p-3 transition-colors ${
                  contact.primary
                    ? 'border-rose-600 bg-rose-50 hover:bg-rose-100 dark:border-rose-500 dark:bg-rose-950/50 dark:hover:bg-rose-950'
                    : 'border-slate-200 bg-slate-50 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:hover:bg-slate-800'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                    contact.primary
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-700 text-white dark:bg-slate-600'
                  }`}
                >
                  <Phone className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                    {contact.label}
                  </span>
                  <span
                    className={`block font-mono text-xl font-bold tabular-nums ${
                      contact.primary
                        ? 'text-rose-700 dark:text-rose-300'
                        : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {contact.number}
                  </span>
                  <span className="mt-1 block text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                    {contact.description}
                  </span>
                </span>
              </a>
            ))}
          </div>

          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950/40">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-200">
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              Trong tình huống nguy kịch
            </div>
            <p className="mt-1 text-xs leading-relaxed text-amber-900 dark:text-amber-100">
              {guidance.disclaimer}
            </p>
          </div>

          <div>
            <div className="mb-2 flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
              <MapPin className="h-4 w-4 text-rose-600 dark:text-rose-400" aria-hidden="true" />
              Đường tới {guidance.emergencyBlockCode} · {guidance.emergencyBlockName}
            </div>
            <ol className="space-y-2">
              {guidance.steps.map((step, idx) => (
                <li key={step.title} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-rose-600 font-mono text-[11px] font-bold text-white">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      {step.title}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                      {step.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
              <ListChecks className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              Chuẩn bị trên đường đi
            </div>
            <ul className="mt-1.5 space-y-1">
              {guidance.preparation.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-700 dark:text-slate-200"
                >
                  <span aria-hidden="true" className="mt-1 h-1 w-1 shrink-0 rounded-full bg-slate-500" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          {!guidance.dataComplete && (
            <p
              role="alert"
              className="flex items-center gap-1.5 rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
            >
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              Dữ liệu khối cấp cứu chưa đầy đủ — vui lòng gọi 115.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onRouteToBlock(guidance.emergencyBlockId);
                onClose();
              }}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-rose-700"
            >
              <Navigation className="h-4 w-4" aria-hidden="true" />
              Dẫn đường tới {guidance.emergencyBlockCode}
            </button>
            <a
              href="tel:115"
              className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-rose-600 px-4 py-3 text-sm font-bold text-rose-700 transition-colors hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40"
            >
              <HeartPulse className="h-4 w-4" aria-hidden="true" />
              Gọi 115
            </a>
          </div>

          <p className="text-center text-[10px] text-slate-500 dark:text-slate-400">
            {guidance.lastVerified} · Cổng vào: {guidance.gateName}
          </p>
        </div>
      </div>
    </div>
  );
}
