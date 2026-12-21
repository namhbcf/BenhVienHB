import { ChevronLeft, ChevronRight, Volume2, X } from 'lucide-react';
import { GUIDED_3D_TOUR_STOPS } from '../data/youtubeVideos';

interface GuidedTourBarProps {
  active: boolean;
  stepIndex: number;
  onStepChange: (nextIndex: number) => void;
  onOpenAiVoice: (blockId?: string | null) => void;
  onClose: () => void;
}

export function GuidedTourBar({
  active,
  stepIndex,
  onStepChange,
  onOpenAiVoice,
  onClose,
}: GuidedTourBarProps) {
  if (!active) return null;

  const stop = GUIDED_3D_TOUR_STOPS[stepIndex] ?? GUIDED_3D_TOUR_STOPS[0];
  const total = GUIDED_3D_TOUR_STOPS.length;

  return (
    <aside
      aria-label="Tham quan khuôn viên 3D có thuyết minh"
      className="hb-sheet hb-rise fixed bottom-20 left-3.5 md:left-[72px] z-[860] w-[356px] max-w-[calc(100vw-28px)] overflow-hidden"
    >
      {/* Masthead rule: pine + ochre */}
      <div className="flex h-[3px]" aria-hidden="true">
        <span className="h-full w-[76%]" style={{ backgroundColor: 'var(--hb-brand)' }} />
        <span className="h-full flex-1" style={{ backgroundColor: 'var(--hb-gold)' }} />
      </div>

      {/* Stop heading — like a numbered entry in a walking-tour booklet */}
      <div
        className="flex items-start justify-between gap-3 px-4 pb-3.5 pt-3.5"
        style={{
          backgroundColor: 'var(--hb-surface-2)',
          borderBottom: '1px solid var(--hb-line)',
        }}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="hb-eyebrow min-w-0 flex-1 pt-1 text-[9.5px] leading-[1.65] tracking-[0.055em]">
              {stop.subtitle}
            </div>
            <div
              className="shrink-0 select-none text-right leading-none"
              aria-hidden="true"
            >
              <span className="hb-serif text-[34px] font-medium italic tabular-nums" style={{ color: 'var(--hb-brand)' }}>
                {String(stepIndex + 1).padStart(2, '0')}
              </span>
              <span
                className="ml-1 font-mono text-[10px] font-medium tabular-nums"
                style={{ color: 'var(--hb-muted)' }}
              >
                /{String(total).padStart(2, '0')}
              </span>
            </div>
          </div>
          <h3 className="hb-title mt-1.5 pr-1 text-[18px] leading-[1.25]">
            {stop.title}
          </h3>
        </div>

        <button
          type="button"
          aria-label="Kết thúc tham quan 3D"
          onClick={onClose}
          className="hb-btn hb-btn-ghost h-11 w-11 shrink-0 p-0 hover:bg-[var(--hb-surface-3)] sm:h-8 sm:w-8"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="px-4 pb-4 pt-3.5">
        <p
          className="text-[13px] leading-[1.68]"
          style={{ color: 'var(--hb-ink-soft)' }}
        >
          {stop.description}
        </p>
        <div
          className="hb-serif mt-3 border-l-2 pl-2.5 text-[12.5px] font-medium italic leading-snug"
          style={{ borderColor: 'var(--hb-gold)', color: 'var(--hb-gold)' }}
        >
          {stop.highlightFact}
        </div>

        {/* Step progress bar — an index of ruled ticks, like a page-edge thumb index */}
        <div
          className="mt-3 flex items-stretch gap-1"
          aria-hidden="true"
          style={{ borderTop: '1px solid var(--hb-line)' }}
        >
          {GUIDED_3D_TOUR_STOPS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onStepChange(idx)}
              aria-label={`Điểm dừng ${idx + 1}: ${item.title}`}
              className="group flex h-11 flex-1 items-center pt-1.5"
            >
              <span
                className={`block w-full rounded-[1px] transition-colors ${
                  idx === stepIndex
                    ? 'h-[5px] bg-[var(--hb-accent)]'
                    : idx < stepIndex
                      ? 'h-[3px] bg-[var(--hb-brand)] group-hover:bg-[var(--hb-brand-strong)]'
                      : 'h-[3px] bg-[var(--hb-line-strong)] group-hover:bg-[var(--hb-muted)]'
                }`}
              />
            </button>
          ))}
        </div>

        <div className="mt-1 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpenAiVoice(stop.blockId)}
            className="hb-btn hb-btn-soft h-11 shrink-0 gap-1.5 px-3 py-2 text-[12px] font-semibold whitespace-nowrap"
          >
            <Volume2
              className="h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
              style={{ color: 'var(--hb-gold)' }}
            />
            Thuyết minh AI
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Điểm dừng trước"
              onClick={() => onStepChange((stepIndex - 1 + total) % total)}
              className="hb-btn hb-btn-ghost h-11 w-11 shrink-0 p-0"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Điểm dừng tiếp theo"
              onClick={() => onStepChange((stepIndex + 1) % total)}
              className="hb-btn hb-btn-primary h-11 shrink-0 gap-1.5 px-3.5 py-2 text-[12px] font-semibold whitespace-nowrap"
            >
              Tiếp
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
