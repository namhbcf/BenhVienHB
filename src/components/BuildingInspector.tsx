import { Layers, Navigation, Play, Video, X } from 'lucide-react';
import {
  CATEGORY_LABELS,
  HOSPITAL_GATES,
  type HospitalBlock,
} from '../data/hospitalData';
import { getVideosForBlock, getYoutubeThumbnail } from '../data/youtubeVideos';

interface BuildingInspectorProps {
  block: HospitalBlock | null;
  onClose: () => void;
  onRouteToBlock: (blockId: string) => void;
  onOpenVideo: (videoId: string) => void;
}

export function BuildingInspector({
  block,
  onClose,
  onRouteToBlock,
  onOpenVideo,
}: BuildingInspectorProps) {
  if (!block) return null;

  const preferredGate = HOSPITAL_GATES[block.preferredGate];
  const blockVideos = getVideosForBlock(block.id);

  return (
    <section
      aria-label={`Thông tin ${block.name}`}
      className="fixed bottom-20 left-4 z-[850] flex max-h-[calc(100vh-180px)] w-[340px] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
    >
      <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>{CATEGORY_LABELS[block.category]}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono font-semibold text-slate-700 tabular-nums">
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
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="hb-scroll flex-1 overflow-y-auto px-4 py-3.5 space-y-3.5">
        <p className="text-xs text-slate-600 leading-relaxed">{block.summary}</p>

        {/* Floor-by-floor directory */}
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
                <div className="font-mono font-semibold text-slate-700 tabular-nums">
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

        {/* Real YouTube videos filmed inside this exact building/department */}
        {blockVideos.length > 0 && (
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-800">
              <span className="flex items-center gap-1.5">
                <Video className="h-3.5 w-3.5 text-red-600" />
                Video thực tế tại {block.code}
              </span>
              <span className="font-mono text-[11px] font-medium text-slate-400 tabular-nums">
                {blockVideos.length} video
              </span>
            </div>
            <div className="space-y-1.5">
              {blockVideos.slice(0, 2).map((video) => (
                <button
                  key={video.id}
                  type="button"
                  onClick={() => onOpenVideo(video.id)}
                  className="group flex w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-1.5 text-left transition-colors hover:border-slate-300 hover:bg-slate-100"
                >
                  <div className="relative aspect-video w-20 shrink-0 overflow-hidden rounded-lg bg-slate-900">
                    <img
                      src={getYoutubeThumbnail(video.id)}
                      alt={video.shortTitle}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-slate-950/35">
                      <Play className="h-3.5 w-3.5 fill-white text-white" />
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate-900 leading-snug line-clamp-2 group-hover:text-sky-800">
                      {video.shortTitle}
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-slate-500 tabular-nums">
                      YouTube · {video.duration}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {block.note && (
          <p className="text-[11px] text-slate-500 leading-relaxed">
            {block.note}
          </p>
        )}

        <button
          type="button"
          onClick={() => onRouteToBlock(block.id)}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
        >
          <Navigation className="h-3.5 w-3.5 text-sky-400" />
          Chỉ đường từ bản đồ vào {block.code} ({preferredGate.shortName})
        </button>
      </div>
    </section>
  );
}
