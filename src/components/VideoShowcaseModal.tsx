import { useEffect, useMemo, useState } from 'react';
import {
  Compass,
  ExternalLink,
  Navigation,
  Play,
  Search,
  Video,
  X,
} from 'lucide-react';
import { getBlockById } from '../data/hospitalData';
import {
  getYoutubeEmbedUrl,
  getYoutubeThumbnail,
  getYoutubeWatchUrl,
  HOSPITAL_YOUTUBE_VIDEOS,
  OFFICIAL_YOUTUBE_CHANNEL,
  VIDEO_CATEGORY_LABELS,
  type HospitalYouTubeVideo,
  type VideoCategory,
} from '../data/youtubeVideos';

interface VideoShowcaseModalProps {
  open: boolean;
  initialVideoId?: string | null;
  onClose: () => void;
  onFocusBlock: (blockId: string, cameraPreset?: string) => void;
  onRouteToBlock: (blockId: string) => void;
}

export function VideoShowcaseModal({
  open,
  initialVideoId,
  onClose,
  onFocusBlock,
  onRouteToBlock,
}: VideoShowcaseModalProps) {
  const [category, setCategory] = useState<VideoCategory>('all');
  const [query, setQuery] = useState('');
  const [activeVideoId, setActiveVideoId] = useState<string>(
    HOSPITAL_YOUTUBE_VIDEOS[0].id,
  );
  const [isPlayingEmbed, setIsPlayingEmbed] = useState(false);
  const [brokenThumbIds, setBrokenThumbIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!open) return;
    if (initialVideoId) {
      setActiveVideoId(initialVideoId);
      setIsPlayingEmbed(true);
      setCategory('all');
      setQuery('');
    }
  }, [open, initialVideoId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filteredVideos = useMemo(() => {
    const q = query.trim().toLowerCase();
    return HOSPITAL_YOUTUBE_VIDEOS.filter((v) => {
      if (category !== 'all' && v.category !== category) return false;
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.shortTitle.toLowerCase().includes(q) ||
        v.summary.toLowerCase().includes(q) ||
        (v.blockId && v.blockId.toLowerCase().includes(q))
      );
    });
  }, [category, query]);

  const activeVideo: HospitalYouTubeVideo = useMemo(() => {
    return (
      HOSPITAL_YOUTUBE_VIDEOS.find((v) => v.id === activeVideoId) ??
      HOSPITAL_YOUTUBE_VIDEOS[0]
    );
  }, [activeVideoId]);

  const linkedBlock = activeVideo.blockId
    ? getBlockById(activeVideo.blockId) ?? null
    : null;

  if (!open) return null;

  const handleSelectVideo = (video: HospitalYouTubeVideo) => {
    setActiveVideoId(video.id);
    setIsPlayingEmbed(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Thư viện Video YouTube chính thức Bệnh viện Đa khoa Hòa Bình"
      className="fixed inset-0 z-[1050] flex items-center justify-center bg-slate-950/60 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex h-[90vh] max-h-[820px] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Bar */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="text-base font-bold tracking-tight text-slate-900 truncate">
              Thư viện Video Giới thiệu · Bệnh viện Đa khoa Hòa Bình
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 truncate">
              Kênh YouTube chính thức {OFFICIAL_YOUTUBE_CHANNEL.handle} ·{' '}
              {HOSPITAL_YOUTUBE_VIDEOS.length} video phóng sự, quy trình & khoa phòng gắn trực tiếp khối nhà 3D
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={OFFICIAL_YOUTUBE_CHANNEL.videosUrl}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Kênh YouTube
            </a>
            <button
              type="button"
              aria-label="Đóng thư viện video"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Category Filter & Search Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200 bg-slate-50/70 px-5 py-2.5">
          <div
            role="tablist"
            aria-label="Danh mục video"
            className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/70 p-1"
          >
            {(Object.keys(VIDEO_CATEGORY_LABELS) as VideoCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={category === cat}
                onClick={() => setCategory(cat)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                  category === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {VIDEO_CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm khoa, kỹ thuật, B3, B8..."
              aria-label="Tìm video theo tên khoa hoặc mã tòa nhà"
              className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>

        {/* Two-column Theater + Playlist Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1.55fr_1fr] divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden">
          {/* LEFT: Main Video Theater Stage */}
          <div className="hb-scroll flex flex-col overflow-y-auto p-5">
            <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-slate-900 border border-slate-200">
              {isPlayingEmbed ? (
                <iframe
                  key={activeVideo.id}
                  src={getYoutubeEmbedUrl(activeVideo.id, true)}
                  title={activeVideo.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                  className="h-full w-full border-0"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setIsPlayingEmbed(true)}
                  aria-label={`Phát video ${activeVideo.title}`}
                  className="group relative h-full w-full text-left"
                >
                  {!brokenThumbIds[activeVideo.id] ? (
                    <img
                      src={getYoutubeThumbnail(activeVideo.id)}
                      alt={activeVideo.title}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenThumbIds((prev) => ({ ...prev, [activeVideo.id]: true }))
                      }
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-slate-900 text-slate-300">
                      <Video className="h-10 w-10 text-slate-500" />
                      <span className="mt-2 text-xs font-medium">{activeVideo.shortTitle}</span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="flex h-16 w-16 items-center justify-center rounded-full bg-red-600 text-white shadow-xl transition-transform duration-200 group-hover:scale-105">
                      <Play className="ml-1 h-7 w-7 fill-current" />
                    </span>
                  </div>
                  <div className="absolute right-4 bottom-3.5 left-4 flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-slate-200">
                        {VIDEO_CATEGORY_LABELS[activeVideo.category]} · {activeVideo.duration}
                      </div>
                      <div className="mt-0.5 text-sm font-bold text-white line-clamp-2">
                        {activeVideo.title}
                      </div>
                    </div>
                  </div>
                </button>
              )}
            </div>

            {/* Video Metadata & Summary (Zero-pill clean typography) */}
            <div className="mt-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-slate-700">{activeVideo.channel}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{activeVideo.duration}</span>
                <span aria-hidden="true">·</span>
                <span>{activeVideo.published}</span>
                {activeVideo.views && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{activeVideo.views}</span>
                  </>
                )}
              </div>

              <h3 className="mt-1.5 text-base font-bold text-slate-900 leading-snug">
                {activeVideo.title}
              </h3>

              <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                {activeVideo.summary}
              </p>

              {/* Direct 3D Sync Actions */}
              <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
                {linkedBlock && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onFocusBlock(linkedBlock.id, activeVideo.cameraPreset);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
                    >
                      <Compass className="h-3.5 w-3.5" />
                      Bay tới {linkedBlock.code} trên 3D
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onRouteToBlock(linkedBlock.id);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
                    >
                      <Navigation className="h-3.5 w-3.5 text-sky-700" />
                      Dẫn đường vào {linkedBlock.code}
                    </button>
                  </>
                )}
                <a
                  href={getYoutubeWatchUrl(activeVideo.id)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Xem trên YouTube
                </a>
              </div>
            </div>
          </div>

          {/* RIGHT: Playlist Rail */}
          <div className="hb-scroll flex flex-col overflow-y-auto bg-slate-50/50 p-3">
            <div className="mb-2 flex items-center justify-between px-1.5 text-xs text-slate-500">
              <span className="font-semibold text-slate-700">
                Danh sách phát chính thức
              </span>
              <span className="font-mono tabular-nums">{filteredVideos.length} video</span>
            </div>

            {filteredVideos.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-xs text-slate-500">
                Không tìm thấy video phù hợp với từ khóa "{query}".
              </div>
            ) : (
              <div className="space-y-1.5">
                {filteredVideos.map((video) => {
                  const isActive = video.id === activeVideo.id;
                  return (
                    <button
                      key={video.id}
                      type="button"
                      onClick={() => handleSelectVideo(video)}
                      className={`group flex w-full items-start gap-2.5 rounded-xl p-2 text-left transition-colors ${
                        isActive
                          ? 'bg-slate-900 text-white'
                          : 'bg-white text-slate-900 border border-slate-200/80 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-lg bg-slate-800">
                        {!brokenThumbIds[video.id] ? (
                          <img
                            src={getYoutubeThumbnail(video.id)}
                            alt={video.shortTitle}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenThumbIds((prev) => ({ ...prev, [video.id]: true }))
                            }
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-slate-400">
                            <Video className="h-4 w-4" />
                          </div>
                        )}
                        <span className="absolute right-1 bottom-1 rounded bg-slate-950/85 px-1 py-0.5 font-mono text-[10px] font-semibold text-white tabular-nums">
                          {video.duration}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-xs font-semibold leading-snug line-clamp-2 ${
                            isActive ? 'text-white' : 'text-slate-900'
                          }`}
                        >
                          {video.shortTitle}
                        </div>
                        <div
                          className={`mt-1 flex items-center gap-1.5 text-[11px] ${
                            isActive ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {video.blockId && (
                            <>
                              <span
                                className={`font-mono font-bold ${
                                  isActive ? 'text-sky-300' : 'text-red-600'
                                }`}
                              >
                                {video.blockId}
                              </span>
                              <span aria-hidden="true">·</span>
                            </>
                          )}
                          <span className="truncate">{video.published}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
