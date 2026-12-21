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
      className="fixed bottom-20 left-3.5 md:left-[72px] z-[860] w-[356px] max-w-[calc(100vw-28px)] overflow-hidden rounded-2xl border border-white/60 dark:border-slate-700/80 bg-white/92 dark:bg-slate-900/92 backdrop-blur-xl shadow-2xl"
    >
      <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 px-4 py-3">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold text-sky-700 dark:text-sky-400">
            {stop.subtitle}
          </div>
          <h3 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white leading-snug">
            {stop.title}
          </h3>
        </div>
        <button
          type="button"
          aria-label="Kết thúc tham quan 3D"
          onClick={onClose}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="px-4 py-3">
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          {stop.description}
        </p>
        <div className="mt-2.5 text-[11px] font-semibold text-slate-800 dark:text-slate-200">
          {stop.highlightFact}
        </div>

        {/* Step progress bar */}
        <div className="mt-3 flex items-center gap-1" aria-hidden="true">
          {GUIDED_3D_TOUR_STOPS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onStepChange(idx)}
              aria-label={`Điểm dừng ${idx + 1}: ${item.title}`}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                idx === stepIndex
                  ? 'bg-slate-900 dark:bg-sky-500'
                  : idx < stepIndex
                    ? 'bg-slate-400 dark:bg-slate-500'
                    : 'bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600'
              }`}
            />
          ))}
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpenAiVoice(stop.blockId)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors hover:bg-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
          >
            <Volume2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            Thuyết minh AI
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Điểm dừng trước"
              onClick={() => onStepChange((stepIndex - 1 + total) % total)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Điểm dừng tiếp theo"
              onClick={() => onStepChange((stepIndex + 1) % total)}
              className="flex items-center gap-1 rounded-lg bg-slate-900 dark:bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:hover:bg-sky-700 whitespace-nowrap"
            >
              Tiếp
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
