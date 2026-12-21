import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Clapperboard,
  Copy,
  Download,
  ExternalLink,
  Film,
  Loader2,
  MapPin,
  Search,
  Send,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { getBlockById, HOSPITAL_BLOCKS } from '../data/hospitalData';
import type { CombinedEntranceRoute } from '../utils/campusRouting';
import type { HospitalScene3DHandle, LightingMode3D } from '../scene/HospitalScene3D';

export type AIStudioTab = 'cinema' | 'guide' | 'voice';

interface AIStudioModalProps {
  open: boolean;
  initialTab?: AIStudioTab;
  onClose: () => void;
  sceneRef: React.RefObject<HospitalScene3DHandle | null>;
  selectedBlockId: string | null;
  lightingMode: LightingMode3D;
  activeRoute: CombinedEntranceRoute;
  onFocusBlock: (blockId: string) => void;
  onRouteToBlock: (blockId: string) => void;
}

interface GuideResponse {
  answer: string;
  mentionedBlocks: string[];
  sources: Array<{ title: string; url: string }>;
}

interface VeoPromptResponse {
  veoPromptEn: string;
  vietnameseDirectorNotes: string[];
  cameraSpecs: string;
}

const QUICK_AI_QUESTIONS = [
  'Đi cấp cứu vào cổng nào và nhà nào gần nhất?',
  'Khoa Sản và Nhi nằm ở tòa nhà nào, tầng mấy?',
  'Khám bệnh theo yêu cầu & chụp MRI ở khối nào?',
  'Gửi ô tô ở đâu gần khu khám bệnh A2?',
];

export function AIStudioModal({
  open,
  initialTab = 'cinema',
  onClose,
  sceneRef,
  selectedBlockId,
  lightingMode,
  activeRoute,
  onFocusBlock,
  onRouteToBlock,
}: AIStudioModalProps) {
  const [tab, setTab] = useState<AIStudioTab>(initialTab);

  // Tab 1: Live 3D Drone Video Recorder + Veo 3 Prompt Studio
  const [isRecording, setIsRecording] = useState(false);
  const [recordProgress, setRecordProgress] = useState(0);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null);
  const [keyframeUrl, setKeyframeUrl] = useState<string | null>(null);
  const [recorderError, setRecorderError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordTimerRef = useRef<number | null>(null);

  const [veoStyle, setVeoStyle] = useState<'architectural_drone' | 'cinematic_orbit' | 'street_to_campus'>('architectural_drone');
  const [veoBlockId, setVeoBlockId] = useState<string>(selectedBlockId || '');
  const [veoLoading, setVeoLoading] = useState(false);
  const [veoResult, setVeoResult] = useState<VeoPromptResponse | null>(null);
  const [veoError, setVeoError] = useState<string | null>(null);
  const [copiedVeo, setCopiedVeo] = useState(false);

  // Tab 2: Gemini AI + Google Search Guide
  const [question, setQuestion] = useState('');
  const [guideLoading, setGuideLoading] = useState(false);
  const [guideResult, setGuideResult] = useState<GuideResponse | null>(null);
  const [guideError, setGuideError] = useState<string | null>(null);

  // Tab 3: Gemini Vietnamese TTS Voice Narration
  const [voiceScope, setVoiceScope] = useState<'overview' | 'block' | 'route'>(
    selectedBlockId ? 'block' : 'overview',
  );
  const [voiceBlockId, setVoiceBlockId] = useState<string>(selectedBlockId || 'B8');
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voiceAudioUrl, setVoiceAudioUrl] = useState<string | null>(null);
  const [voiceScript, setVoiceScript] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    if (selectedBlockId) {
      setVeoBlockId(selectedBlockId);
      setVoiceBlockId(selectedBlockId);
      if (initialTab === 'voice') setVoiceScope('block');
    }
  }, [open, initialTab, selectedBlockId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isRecording) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, isRecording, onClose]);

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      if (recordedVideoUrl) URL.revokeObjectURL(recordedVideoUrl);
    };
  }, [recordedVideoUrl]);

  if (!open) return null;

  const stopRecording = () => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    sceneRef.current?.stopCinemaFlyover();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const startLiveDroneRecording = () => {
    setRecorderError(null);
    const canvas = sceneRef.current?.getCanvasElement();
    if (!canvas || typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      setRecorderError(
        'Trình duyệt hiện tại không hỗ trợ quay trực tiếp từ khung hình 3D (WebGL MediaRecorder).',
      );
      return;
    }

    try {
      const durationMs = 10000;
      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 5_000_000 })
        : new MediaRecorder(stream);

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
        setRecordedVideoUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });
        setRecordProgress(100);
        setIsRecording(false);
      };

      mediaRecorderRef.current = recorder;
      setRecordProgress(0);
      setIsRecording(true);
      recorder.start(250);
      sceneRef.current?.startCinemaFlyover(durationMs);

      const startedAt = Date.now();
      recordTimerRef.current = window.setInterval(() => {
        const pct = Math.min(100, Math.round(((Date.now() - startedAt) / durationMs) * 100));
        setRecordProgress(pct);
        if (pct >= 100) {
          stopRecording();
        }
      }, 150);
    } catch (err) {
      setIsRecording(false);
      setRecorderError(
        err instanceof Error ? err.message : 'Không thể khởi động trình quay video 3D.',
      );
    }
  };

  const handleCaptureKeyframe = () => {
    const png = sceneRef.current?.captureScreenshot();
    if (png) setKeyframeUrl(png);
  };

  const handleGenerateVeoPrompt = async () => {
    setVeoLoading(true);
    setVeoError(null);
    try {
      const res = await fetch('/api/ai/veo-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          blockId: veoBlockId,
          lighting: lightingMode,
          style: veoStyle,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        throw new Error(
          data?.error ||
            'Tính năng tạo kịch bản Gemini AI cần chạy ở chế độ máy chủ (không khả dụng trên bản tĩnh GitHub Pages).',
        );
      }
      setVeoResult(data as VeoPromptResponse);
    } catch (err) {
      setVeoError(
        err instanceof Error
          ? err.message
          : 'Không thể kết nối máy chủ Gemini AI. Bạn vẫn có thể quay video Drone 3D trực tiếp ở khung trên.',
      );
    } finally {
      setVeoLoading(false);
    }
  };

  const handleCopyVeoPrompt = async () => {
    if (!veoResult?.veoPromptEn) return;
    try {
      await navigator.clipboard.writeText(veoResult.veoPromptEn);
      setCopiedVeo(true);
      window.setTimeout(() => setCopiedVeo(false), 2000);
    } catch {
      // Clipboard blocked in iframe
    }
  };

  const handleAskGuide = async (customQuestion?: string) => {
    const q = (customQuestion ?? question).trim();
    if (!q) return;
    if (customQuestion) setQuestion(customQuestion);
    setGuideLoading(true);
    setGuideError(null);
    try {
      const res = await fetch('/api/ai/guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          selectedBlockId,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        throw new Error(
          data?.error ||
            'Trợ lý Gemini AI cần chạy qua máy chủ Node/Express (bản tĩnh GitHub Pages không gọi API server).',
        );
      }
      setGuideResult(data as GuideResponse);
    } catch (err) {
      setGuideError(
        err instanceof Error ? err.message : 'Không thể kết nối Trợ lý Gemini AI lúc này.',
      );
    } finally {
      setGuideLoading(false);
    }
  };

  const handleGenerateVoice = async () => {
    setVoiceLoading(true);
    setVoiceError(null);
    const distText =
      activeRoute.totalDistanceMeters >= 1000
        ? `${(activeRoute.totalDistanceMeters / 1000).toFixed(1)} km`
        : `${Math.round(activeRoute.totalDistanceMeters)} mét`;
    const routeSummary = `Đi từ ${activeRoute.originName} vào ${activeRoute.gateName}, tổng quãng đường khoảng ${distText}, thời gian dự kiến ${Math.max(1, Math.round(activeRoute.estimatedMinutes))} phút, đích đến khối ${activeRoute.destinationBlockId} (${activeRoute.destinationBlockName}).`;
    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scope: voiceScope,
          blockId: voiceBlockId,
          routeSummary,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.audioDataUrl) {
        if (data?.script) setVoiceScript(data.script);
        throw new Error(
          data?.error ||
            'Giọng nói Gemini AI TTS cần kết nối máy chủ Express (không hỗ trợ trên trang tĩnh GitHub Pages).',
        );
      }
      setVoiceScript(data.script || null);
      setVoiceAudioUrl(data.audioDataUrl);
    } catch (err) {
      setVoiceError(
        err instanceof Error ? err.message : 'Không thể tạo giọng thuyết minh AI lúc này.',
      );
    } finally {
      setVoiceLoading(false);
    }
  };

  const selectedBlockObj = getBlockById(selectedBlockId);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Google AI Studio & Quay Video 3D Drone"
      className="fixed inset-0 z-[1050] flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-3 sm:p-4"
      onClick={() => {
        if (!isRecording) onClose();
      }}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/60 dark:border-slate-700/80 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-400">
              <Sparkles className="h-3.5 w-3.5" />
              Google AI Studio · Quay Drone 3D · Gemini Search & TTS
            </div>
            <h2 className="mt-0.5 text-lg font-bold text-slate-900 dark:text-white">
              AI Studio & Quay Video 3D Mở Mái
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {selectedBlockObj
                ? `Đang chọn khối ${selectedBlockObj.code} (${selectedBlockObj.name}) · Chế độ ${lightingMode === 'night' ? 'Ban đêm' : lightingMode === 'golden' ? 'Hoàng hôn' : 'Ban ngày'}`
                : 'Quay video 3D Drone trực tiếp, soạn kịch bản Veo 3, hỏi đáp AI dẫn đường và nghe thuyết minh tiếng Việt'}
            </p>
          </div>
          <button
            type="button"
            disabled={isRecording}
            aria-label="Đóng AI Studio"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Clean 3-tab Switcher */}
        <div className="flex items-center gap-1 border-b border-slate-200/80 dark:border-slate-800 px-5 py-2 overflow-x-auto">
          {[
            { id: 'cinema' as const, label: 'Quay 3D & Kịch bản Veo 3', icon: Clapperboard },
            { id: 'guide' as const, label: 'Trợ lý AI Dẫn đường', icon: Search },
            { id: 'voice' as const, label: 'Thuyết minh AI (TTS)', icon: Volume2 },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                  tab === item.id
                    ? 'bg-slate-900 dark:bg-sky-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="hb-scroll flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* TAB 1: LIVE 3D DRONE VIDEO RECORDER + VEO 3 PROMPT ARCHITECT */}
          {tab === 'cinema' && (
            <>
              <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Film className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                      Quay Video Drone 3D Trực Tiếp (WebM · 100% cục bộ)
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                      Tự động bay Drone 10 giây vòng quanh 33 khối nhà mở mái, hàng cây xanh và sông Đà ngay trên cảnh 3D thật.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {!isRecording ? (
                      <button
                        type="button"
                        onClick={startLiveDroneRecording}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-sky-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 dark:hover:bg-sky-700 transition-colors"
                      >
                        <Film className="h-3.5 w-3.5" />
                        Quay Drone 3D (10s)
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={stopRecording}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700 transition-colors"
                      >
                        <Square className="h-3.5 w-3.5 fill-current" />
                        Dừng ({recordProgress}%)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleCaptureKeyframe}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      Chụp Keyframe
                    </button>
                  </div>
                </div>

                {isRecording && (
                  <div className="space-y-1.5">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className="h-full bg-sky-600 transition-all duration-150"
                        style={{ width: `${recordProgress}%` }}
                      />
                    </div>
                    <p className="text-[11px] font-medium text-sky-700 dark:text-sky-300">
                      Đang ghi hình đường bay Drone 3D ({recordProgress}%)...
                    </p>
                  </div>
                )}

                {recorderError && (
                  <p className="rounded-lg bg-rose-50 dark:bg-rose-950/50 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                    {recorderError}
                  </p>
                )}

                {recordedVideoUrl && (
                  <div className="space-y-2 pt-1">
                    <video
                      src={recordedVideoUrl}
                      controls
                      className="w-full max-h-60 rounded-xl bg-slate-950"
                    />
                    <a
                      href={recordedVideoUrl}
                      download="bvdk-hoa-binh-3d-drone.webm"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Tải Video 3D Drone (.webm)
                    </a>
                  </div>
                )}

                {keyframeUrl && (
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 pt-1">
                    <img
                      src={keyframeUrl}
                      alt="Khung hình 3D bệnh viện"
                      className="h-24 w-40 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
                    />
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                        Khung hình 3D đầu vào cho Veo 3 (Image-to-Video)
                      </div>
                      <a
                        href={keyframeUrl}
                        download="bvdk-hoa-binh-veo3-keyframe.png"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Tải ảnh PNG Keyframe
                      </a>
                    </div>
                  </div>
                )}
              </div>

              {/* Veo 3 Prompt Studio (Powered by free-tier Gemini Helium) */}
              <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                    Xưởng Kịch bản Veo 3 Điện ảnh (Gemini AI)
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Tạo prompt chuẩn Veo 3 theo góc máy, ánh sáng 3D và khối nhà để ghép cùng Keyframe PNG trên Google Veo 3 / Flow (render Veo 3 trực tiếp yêu cầu khóa API trả phí).
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Khối nhà trọng tâm
                    </label>
                    <select
                      value={veoBlockId}
                      onChange={(e) => setVeoBlockId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-900 dark:text-white"
                    >
                      <option value="">Toàn cảnh 33 khối mở mái & Sông Đà</option>
                      {HOSPITAL_BLOCKS.map((b) => (
                        <option key={b.id} value={b.id}>
                          [{b.code}] {b.name} ({b.floors} tầng)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Phong cách cú máy
                    </label>
                    <select
                      value={veoStyle}
                      onChange={(e) =>
                        setVeoStyle(
                          e.target.value as
                            | 'architectural_drone'
                            | 'cinematic_orbit'
                            | 'street_to_campus',
                        )
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-900 dark:text-white"
                    >
                      <option value="architectural_drone">Drone kiến trúc mở mái toàn cảnh</option>
                      <option value="cinematic_orbit">Quay vòng 360° tòa nhà cận cảnh</option>
                      <option value="street_to_campus">Bay từ đường Cù Chính Lan vào Cổng số 1</option>
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={veoLoading}
                  onClick={handleGenerateVeoPrompt}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-700 px-4 py-2 text-xs font-bold text-white hover:bg-sky-800 disabled:opacity-60"
                >
                  {veoLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  {veoLoading ? 'Đang soạn kịch bản Veo 3...' : 'Tạo Kịch bản Veo 3 bằng Gemini'}
                </button>

                {veoError && (
                  <div className="rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                    {veoError}
                  </div>
                )}

                {veoResult && (
                  <div className="space-y-3 rounded-xl border border-slate-200/80 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-800/70 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-sky-700 dark:text-sky-400">
                        {veoResult.cameraSpecs}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyVeoPrompt}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {copiedVeo ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                        {copiedVeo ? 'Đã sao chép' : 'Sao chép Prompt'}
                      </button>
                    </div>
                    <p className="select-text rounded-lg bg-white dark:bg-slate-950/70 p-3 font-mono text-xs text-slate-800 dark:text-slate-200 leading-relaxed border border-slate-200/70 dark:border-slate-800">
                      {veoResult.veoPromptEn}
                    </p>
                    {veoResult.vietnameseDirectorNotes.length > 0 && (
                      <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
                        {veoResult.vietnameseDirectorNotes.map((note, idx) => (
                          <li key={idx}>{note}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          {/* TAB 2: GEMINI AI HOSPITAL NAVIGATOR + GOOGLE SEARCH */}
          {tab === 'guide' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {QUICK_AI_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleAskGuide(q)}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-sky-400 hover:text-sky-700 dark:hover:text-sky-300 transition-colors text-left"
                  >
                    {q}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAskGuide();
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Hỏi đường vào cổng, khoa phòng, gửi xe, giờ khám tại BVĐK tỉnh Hòa Bình..."
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={guideLoading || !question.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-sky-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 dark:hover:bg-sky-700 disabled:opacity-50"
                >
                  {guideLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  Hỏi AI
                </button>
              </form>

              {guideError && (
                <div className="rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
                  {guideError}
                </div>
              )}

              {guideResult && (
                <div className="space-y-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 p-4">
                  <div className="whitespace-pre-line text-xs text-slate-800 dark:text-slate-100 leading-relaxed">
                    {guideResult.answer}
                  </div>

                  {guideResult.mentionedBlocks.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200/70 dark:border-slate-700">
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
                        Bay tới khối trên 3D:
                      </span>
                      {guideResult.mentionedBlocks.map((code) => (
                        <div key={code} className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onFocusBlock(code);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2.5 py-1 font-mono text-[11px] font-bold text-red-600 dark:text-rose-400 hover:border-sky-500"
                          >
                            <MapPin className="h-3 w-3" />
                            {code}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onRouteToBlock(code);
                              onClose();
                            }}
                            className="rounded-lg bg-sky-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-sky-700"
                          >
                            Dẫn đường
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {guideResult.sources.length > 0 && (
                    <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700 space-y-1">
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Nguồn tham khảo Google Search:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {guideResult.sources.map((src) => (
                          <a
                            key={src.url}
                            href={src.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-sky-700 dark:text-sky-400 hover:underline max-w-[260px] truncate"
                          >
                            <ExternalLink className="h-3 w-3 shrink-0" />
                            <span className="truncate">{src.title}</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: GEMINI VIETNAMESE AI VOICE NARRATION (TTS) */}
          {tab === 'voice' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 p-4 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Volume2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  Thuyết minh Giọng nói Tiếng Việt AI (Gemini TTS)
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Tạo bản thuyết minh âm thanh WAV sắc nét giới thiệu khối nhà đang chọn, lộ trình đường vào đang hiển thị hoặc toàn cảnh 33 khối nhà bệnh viện.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Nội dung thuyết minh
                    </label>
                    <select
                      value={voiceScope}
                      onChange={(e) =>
                        setVoiceScope(e.target.value as 'overview' | 'block' | 'route')
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-900 dark:text-white"
                    >
                      <option value="block">Giới thiệu 1 khối nhà cụ thể</option>
                      <option value="route">Đọc hướng dẫn lộ trình đường vào hiện tại</option>
                      <option value="overview">Giới thiệu toàn cảnh BVĐK tỉnh Hòa Bình</option>
                    </select>
                  </div>

                  {voiceScope === 'block' && (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Chọn khối nhà
                      </label>
                      <select
                        value={voiceBlockId}
                        onChange={(e) => setVoiceBlockId(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-900 dark:text-white"
                      >
                        {HOSPITAL_BLOCKS.map((b) => (
                          <option key={b.id} value={b.id}>
                            [{b.code}] {b.name} ({b.floors} tầng)
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={voiceLoading}
                  onClick={handleGenerateVoice}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {voiceLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                  {voiceLoading ? 'Đang tạo giọng nói AI...' : 'Tạo & Nghe Thuyết minh AI'}
                </button>
              </div>

              {voiceError && (
                <div className="rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
                  {voiceError}
                </div>
              )}

              {voiceScript && (
                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Lời thuyết minh:
                  </div>
                  <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                    {voiceScript}
                  </p>
                  {voiceAudioUrl && (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-1">
                      <audio controls autoPlay src={voiceAudioUrl} className="w-full h-10" />
                      <a
                        href={voiceAudioUrl}
                        download="thuyet-minh-bvdk-hoa-binh.wav"
                        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Tải WAV
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
