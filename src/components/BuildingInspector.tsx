import {
  AlertCircle,
  CalendarCheck2,
  Clock,
  Layers,
  Navigation,
  Phone,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  HOSPITAL_GATES,
  HOSPITAL_LEADERSHIP_2026,
  HOSPITAL_PROFILE_2026,
  type HospitalBlock,
} from '../data/hospitalData';
import { getBlockOperatingInfo } from '../utils/operatingHours';

interface BuildingInspectorProps {
  block: HospitalBlock | null;
  onClose: () => void;
  onRouteToBlock: (blockId: string) => void;
  onOpenBooking: (blockId: string) => void;
  onOpenAiVoice?: (blockId: string) => void;
}

export function BuildingInspector({
  block,
  onClose,
  onRouteToBlock,
  onOpenBooking,
  onOpenAiVoice,
}: BuildingInspectorProps) {
  if (!block) return null;

  const preferredGate = HOSPITAL_GATES[block.preferredGate];
  const operating = getBlockOperatingInfo(block.id);
  const totalUnitCount = block.floorDetails.reduce((acc, f) => acc + f.departments.length, 0);

  return (
    <section
      aria-label={`Thông tin ${block.name}`}
      className="fixed bottom-20 left-3.5 md:left-[72px] z-[850] flex max-h-[calc(100vh-176px)] w-[356px] max-w-[calc(100vw-28px)] flex-col overflow-hidden rounded-2xl border border-white/60 dark:border-slate-700/80 bg-white/94 dark:bg-slate-900/94 backdrop-blur-xl shadow-2xl"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 px-4 py-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="truncate">{CATEGORY_LABELS[block.category]}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap">
              {block.floors} tầng · {totalUnitCount} đơn vị
            </span>
          </div>
          <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-white leading-tight">
            <span className="font-mono text-red-600 dark:text-rose-400">{block.code}</span>
            <span className="mx-1.5 text-slate-300 dark:text-slate-600">/</span>
            {block.name}
          </h3>
          <div className="mt-1.5 flex items-start gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
            <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
            <span className="leading-snug">
              <span
                className={`mr-1.5 inline-block rounded px-1.5 py-px text-[10px] font-bold ${
                  operating.open24h
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {operating.badge}
              </span>
              {operating.schedule}
            </span>
          </div>
          {operating.note && (
            <div className="mt-1.5 flex items-start gap-1.5 rounded-lg bg-amber-50 px-2 py-1.5 text-[11px] leading-snug text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
              <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
              {operating.note}
            </div>
          )}
        </div>
        <button
          type="button"
          aria-label="Đóng thông tin khối nhà"
          onClick={onClose}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="hb-scroll flex-1 overflow-y-auto px-4 py-3.5 space-y-3.5">
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{block.summary}</p>

        {/* Official Leadership highlight on A1 */}
        {block.id === 'A1' && (
          <div className="rounded-xl border border-sky-200/80 dark:border-sky-900/60 bg-sky-50/75 dark:bg-sky-950/35 p-3 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-sky-800 dark:text-sky-300">
              <Users className="h-3.5 w-3.5" />
              Ban Giám đốc Bệnh viện (Tầng 3)
            </div>
            {HOSPITAL_LEADERSHIP_2026.map((leader) => (
              <div key={leader.id} className="text-[11px] leading-snug text-slate-700 dark:text-slate-200">
                <span className="font-semibold text-slate-900 dark:text-white">{leader.titleAndName}</span>
                <span className="text-slate-500 dark:text-slate-400"> · {leader.role}</span>
              </div>
            ))}
          </div>
        )}

        {/* Floor-by-floor directory */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
            <span className="flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
              Phân bổ khoa, phòng ban theo tầng
            </span>
            <span className="font-mono text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              {block.floors} tầng
            </span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/60">
            {block.floorDetails.map((f) => (
              <div
                key={f.floor}
                className="grid grid-cols-[68px_1fr] gap-2 px-3 py-2 text-xs"
              >
                <div className="font-mono font-semibold text-slate-700 dark:text-sky-300 tabular-nums">
                  {f.label}
                </div>
                <div className="space-y-0.5 text-slate-800 dark:text-slate-200">
                  {f.departments.map((d, i) => (
                    <div key={i} className="leading-snug">
                      {d}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {block.note && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            {block.note}
          </p>
        )}
      </div>

      {/* Sticky Primary & Quick Action Cluster */}
      <div className="shrink-0 space-y-2 border-t border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-900/90 px-4 py-3">
        <button
          type="button"
          onClick={() => onRouteToBlock(block.id)}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-sky-600 px-3.5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-slate-800 dark:hover:bg-sky-700"
        >
          <Navigation className="h-3.5 w-3.5 text-sky-300 dark:text-white" />
          Dẫn đường 3D tới {block.code} ({preferredGate.shortName})
        </button>

        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => onOpenBooking(block.id)}
            className="flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-2 text-[11px] font-semibold text-slate-800 dark:text-slate-100 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700"
          >
            <CalendarCheck2 className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
            Đặt lịch
          </button>
          {onOpenAiVoice && (
            <button
              type="button"
              onClick={() => onOpenAiVoice(block.id)}
              className="flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-2 text-[11px] font-semibold text-slate-800 dark:text-slate-100 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              <Volume2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              Nghe AI
            </button>
          )}
          <a
            href={`tel:${HOSPITAL_PROFILE_2026.hotline.replace(/\./g, '')}`}
            className="flex items-center justify-center gap-1 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/90 dark:bg-rose-950/50 px-2 py-2 text-[11px] font-semibold text-rose-700 dark:text-rose-300 transition-colors hover:bg-rose-100 dark:hover:bg-rose-900/60"
          >
            <Phone className="h-3.5 w-3.5 shrink-0" />
            Cấp cứu
          </a>
        </div>
      </div>
    </section>
  );
}
