import { Layers, Navigation, X } from 'lucide-react';
import {
  CATEGORY_LABELS,
  HOSPITAL_GATES,
  type HospitalBlock,
} from '../data/hospitalData';

interface BuildingInspectorProps {
  block: HospitalBlock | null;
  onClose: () => void;
  onRouteToBlock: (blockId: string) => void;
}

export function BuildingInspector({
  block,
  onClose,
  onRouteToBlock,
}: BuildingInspectorProps) {
  if (!block) return null;

  const preferredGate = HOSPITAL_GATES[block.preferredGate];

  return (
    <section
      aria-label={`Thông tin ${block.name}`}
      className="fixed bottom-20 left-4 z-[850] flex max-h-[calc(100vh-190px)] w-[332px] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white/95 shadow-xl"
    >
      <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>{CATEGORY_LABELS[block.category]}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono font-semibold text-slate-700">
              {block.floors} tầng
            </span>
          </div>
          <h3 className="mt-1 text-base font-bold text-slate-900 leading-tight">
            <span className="font-mono text-red-600">{block.code}</span>
            <span className="mx-1.5 text-slate-300">/</span>
            {block.name}
          </h3>
        </div>
        <button
          type="button"
          aria-label="Đóng thông tin khối nhà"
          onClick={onClose}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="hb-scroll flex-1 overflow-y-auto px-4 py-3 space-y-3">
        <p className="text-xs text-slate-600 leading-relaxed">{block.summary}</p>

        <div>
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-800">
            <Layers className="h-3.5 w-3.5 text-sky-700" />
            Phân bổ khoa phòng theo tầng
          </div>
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/70">
            {block.floorDetails.map((f) => (
              <div
                key={f.floor}
                className="grid grid-cols-[68px_1fr] gap-2 px-3 py-2 text-xs"
              >
                <div className="font-mono font-semibold text-slate-700">
                  {f.label}
                </div>
                <div className="space-y-0.5 text-slate-800">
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
          <p className="text-[11px] text-slate-500 leading-relaxed">
            {block.note}
          </p>
        )}

        <button
          type="button"
          onClick={() => onRouteToBlock(block.id)}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-700 px-3.5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-sky-800"
        >
          <Navigation className="h-3.5 w-3.5" />
          Chỉ đường từ bản đồ vào {block.code} ({preferredGate.shortName})
        </button>
      </div>
    </section>
  );
}
