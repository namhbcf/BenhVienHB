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
      className="fixed inset-0 z-[1050] flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'color-mix(in srgb, var(--hb-ink) 58%, transparent)' }}
      onClick={() => {
        if (!isRecording) onClose();
      }}
    >
      <div
        className="hb-sheet flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header — đầu sổ: nhãn mono, tên hồ sơ serif, đường chỉ đỏ bên trái */}
        <div className="hb-panel-head relative flex items-start justify-between gap-3 px-5 py-4 sm:px-6">
          <span aria-hidden="true" className="absolute top-0 bottom-0 left-0 w-[3px] bg-[var(--hb-accent)]" />
          <div className="min-w-0">
            <div className="hb-eyebrow flex items-center gap-1.5 text-[var(--hb-brand)]">
              <Sparkles aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              Google AI Studio · Quay Drone 3D · Gemini Search & TTS
            </div>
            <h2 className="hb-display mt-1.5 text-xl sm:text-[26px]">
              AI Studio & Quay Video 3D Mở Mái
            </h2>
            <p className="hb-muted mt-1.5 text-xs leading-relaxed">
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
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[3px] border border-[var(--hb-line)] text-[var(--hb-muted)] transition-colors hover:bg-[var(--hb-surface-2)] hover:text-[var(--hb-ink)] disabled:opacity-40"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        {/* Tab điều hướng kiểu mục lục sổ tay: gạch chân đỏ gạch cho mục đang mở */}
        <div
          className="flex items-center overflow-x-auto border-b border-[var(--hb-line)] bg-[var(--hb-surface-2)] px-5 sm:px-6"
        >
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
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id)}
                className="hb-tab"
              >
                <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="hb-scroll flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
          {/* TAB 1: LIVE 3D DRONE VIDEO RECORDER + VEO 3 PROMPT ARCHITECT */}
          {tab === 'cinema' && (
            <>
              <section className="hb-sheet-flat space-y-3.5 p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="hb-title flex items-center gap-2 text-[17px] leading-snug">
                      <Film aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--hb-brand)]" />
                      Quay Video Drone 3D Trực Tiếp (WebM · 100% cục bộ)
                    </h3>
                    <p className="hb-soft mt-1 max-w-xl text-xs leading-relaxed">
                      Tự động bay Drone 10 giây vòng quanh 33 khối nhà mở mái, hàng cây xanh và sông Đà ngay trên cảnh 3D thật.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {!isRecording ? (
                      <button
                        type="button"
                        onClick={startLiveDroneRecording}
                        className="hb-btn hb-btn-primary px-3.5 py-2"
                      >
                        <Film aria-hidden="true" className="h-3.5 w-3.5" />
                        Quay Drone 3D (10s)
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={stopRecording}
                        className="hb-btn hb-btn-accent px-3.5 py-2"
                      >
                        <Square aria-hidden="true" className="h-3.5 w-3.5 fill-current" />
                        Dừng ({recordProgress}%)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleCaptureKeyframe}
                      className="hb-btn hb-btn-ghost px-3 py-2"
                    >
                      <Camera aria-hidden="true" className="h-3.5 w-3.5" />
                      Chụp Keyframe
                    </button>
                  </div>
                </div>

                {isRecording && (
                  <div className="space-y-1.5 border-t border-[var(--hb-line)] pt-3">
                    <div className="h-1.5 w-full overflow-hidden rounded-[2px] border border-[var(--hb-line)] bg-[var(--hb-surface-3)]">
                      <div
                        className="h-full bg-[var(--hb-accent)] transition-all duration-150"
                        style={{ width: `${recordProgress}%` }}
                      />
                    </div>
                    <p className="flex items-center gap-1.5 font-mono text-[11px] font-medium text-[var(--hb-accent)] tabular-nums">
                      <span aria-hidden="true" className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--hb-accent)]" />
                      Đang ghi hình đường bay Drone 3D ({recordProgress}%)...
                    </p>
                  </div>
                )}

                {recorderError && (
                  <p className="hb-notice hb-notice-accent text-xs leading-relaxed">
                    {recorderError}
                  </p>
                )}

                {recordedVideoUrl && (
                  <div className="space-y-2.5 border-t border-[var(--hb-line)] pt-3">
                    <video
                      src={recordedVideoUrl}
                      controls
                      className="max-h-60 w-full rounded-[3px] border border-[var(--hb-line-strong)] bg-black"
                    />
                    <a
                      href={recordedVideoUrl}
                      download="bvdk-hoa-binh-3d-drone.webm"
                      className="hb-btn hb-btn-primary px-3.5 py-2"
                    >
                      <Download aria-hidden="true" className="h-3.5 w-3.5" />
                      Tải Video 3D Drone (.webm)
                    </a>
                  </div>
                )}

                {keyframeUrl && (
                  <div className="flex flex-col items-start gap-3 border-t border-[var(--hb-line)] pt-3 sm:flex-row sm:items-center">
                    <img
                      src={keyframeUrl}
                      alt="Khung hình 3D bệnh viện"
                      className="h-24 w-40 rounded-[3px] border border-[var(--hb-line-strong)] object-cover"
                    />
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-[var(--hb-ink)]">
                        Khung hình 3D đầu vào cho Veo 3 (Image-to-Video)
                      </div>
                      <a
                        href={keyframeUrl}
                        download="bvdk-hoa-binh-veo3-keyframe.png"
                        className="hb-btn hb-btn-ghost px-3 py-1.5"
                      >
                        <Download aria-hidden="true" className="h-3.5 w-3.5" />
                        Tải ảnh PNG Keyframe
                      </a>
                    </div>
                  </div>
                )}
              </section>

              {/* Veo 3 Prompt Studio (Powered by free-tier Gemini Helium) */}
              <section className="hb-sheet-flat space-y-3.5 p-4 sm:p-5">
                <div>
                  <h3 className="hb-title flex items-center gap-2 text-[17px] leading-snug">
                    <Sparkles aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--hb-gold)]" />
                    Xưởng Kịch bản Veo 3 Điện ảnh (Gemini AI)
                  </h3>
                  <p className="hb-muted mt-1 max-w-2xl text-xs leading-relaxed">
                    Tạo prompt chuẩn Veo 3 theo góc máy, ánh sáng 3D và khối nhà để ghép cùng Keyframe PNG trên Google Veo 3 / Flow (render Veo 3 trực tiếp yêu cầu khóa API trả phí).
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="hb-eyebrow mb-1.5 block text-[var(--hb-ink-soft)]">
                      Khối nhà trọng tâm
                    </label>
                    <select
                      value={veoBlockId}
                      onChange={(e) => setVeoBlockId(e.target.value)}
                      className="hb-input"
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
                    <label className="hb-eyebrow mb-1.5 block text-[var(--hb-ink-soft)]">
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
                      className="hb-input"
                    >
                      <option value="architectural_drone">Drone kiến trúc mở mái toàn cảnh</option>
                      <option value="cinematic_orbit">Quay vòng 360° tòa nhà cận cảnh</option>
                      <option value="street_to_campus">Bay từ đường Cù Chính Lan vào Cổng số 1</option>
                    </select>
                  </div>
                </div>

                <div className="border-t border-[var(--hb-line)] pt-3.5">
                  <button
                    type="button"
                    disabled={veoLoading}
                    onClick={handleGenerateVeoPrompt}
                    className="hb-btn hb-btn-primary px-4 py-2"
                  >
                    {veoLoading ? (
                      <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                    )}
                    {veoLoading ? 'Đang soạn kịch bản Veo 3...' : 'Tạo Kịch bản Veo 3 bằng Gemini'}
                  </button>
                </div>

                {veoError && (
                  <div className="hb-notice hb-notice-gold text-xs leading-relaxed">
                    {veoError}
                  </div>
                )}

                {veoResult && (
                  <div className="hb-inset space-y-3 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[var(--hb-brand)]">
                        {veoResult.cameraSpecs}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyVeoPrompt}
                        className="hb-btn hb-btn-ghost px-2.5 py-1 text-[11px]"
                      >
                        {copiedVeo ? (
                          <Check aria-hidden="true" className="h-3 w-3 text-[var(--hb-ok)]" />
                        ) : (
                          <Copy aria-hidden="true" className="h-3 w-3" />
                        )}
                        {copiedVeo ? 'Đã sao chép' : 'Sao chép Prompt'}
                      </button>
                    </div>
                    <p className="hb-selectable rounded-[3px] border border-[var(--hb-line)] bg-[var(--hb-surface)] p-3 font-mono text-xs leading-relaxed text-[var(--hb-ink)]">
                      {veoResult.veoPromptEn}
                    </p>
                    {veoResult.vietnameseDirectorNotes.length > 0 && (
                      <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-[var(--hb-ink-soft)]">
                        {veoResult.vietnameseDirectorNotes.map((note, idx) => (
                          <li key={idx}>{note}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </section>
            </>
          )}

          {/* TAB 2: GEMINI AI HOSPITAL NAVIGATOR + GOOGLE SEARCH */}
          {tab === 'guide' && (
            <div className="space-y-4">
              <div className="border-t border-[var(--hb-line)] pt-4">
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_AI_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handleAskGuide(q)}
                      className="hb-chip max-w-full px-3 py-1.5 text-left text-[11px] leading-snug font-medium whitespace-normal"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAskGuide();
                }}
                className="flex items-stretch gap-2"
              >
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Hỏi đường vào cổng, khoa phòng, gửi xe, giờ khám tại BVĐK tỉnh Hòa Bình..."
                  className="hb-input min-w-0 flex-1 px-3.5 py-2.5 text-[13px]"
                />
                <button
                  type="submit"
                  disabled={guideLoading || !question.trim()}
                  className="hb-btn hb-btn-primary shrink-0 px-4 py-2.5"
                >
                  {guideLoading ? (
                    <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send aria-hidden="true" className="h-3.5 w-3.5" />
                  )}
                  Hỏi AI
                </button>
              </form>

              {guideError && (
                <div className="hb-notice hb-notice-gold text-xs leading-relaxed">
                  {guideError}
                </div>
              )}

              {guideResult && (
                <section className="hb-sheet-flat space-y-3 border-l-[3px] border-l-[var(--hb-brand)] p-4 sm:p-5">
                  <div className="hb-selectable text-[13px] leading-relaxed whitespace-pre-line text-[var(--hb-ink)]">
                    {guideResult.answer}
                  </div>

                  {guideResult.mentionedBlocks.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--hb-line)] pt-3">
                      <span className="hb-eyebrow mr-1">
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
                            className="hb-chip px-2.5 py-1 font-mono text-[11px] font-bold text-[var(--hb-accent)]"
                          >
                            <MapPin aria-hidden="true" className="h-3 w-3" />
                            {code}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onRouteToBlock(code);
                              onClose();
                            }}
                            className="hb-btn hb-btn-primary px-2 py-1 text-[11px]"
                          >
                            Dẫn đường
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {guideResult.sources.length > 0 && (
                    <div className="space-y-2 border-t border-[var(--hb-line)] pt-3">
                      <div className="hb-eyebrow">
                        Nguồn tham khảo Google Search:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {guideResult.sources.map((src) => (
                          <a
                            key={src.url}
                            href={src.url}
                            target="_blank"
                            rel="noreferrer"
                            className="hb-chip max-w-[260px] truncate px-2.5 py-1 text-[11px] font-medium text-[var(--hb-brand)] hover:bg-[var(--hb-surface)] hover:text-[var(--hb-brand-strong)]"
                          >
                            <ExternalLink aria-hidden="true" className="h-3 w-3 shrink-0" />
                            <span className="truncate">{src.title}</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              )}
            </div>
          )}

          {/* TAB 3: GEMINI VIETNAMESE AI VOICE NARRATION (TTS) */}
          {tab === 'voice' && (
            <div className="space-y-4">
              <section className="hb-sheet-flat space-y-3.5 p-4 sm:p-5">
                <div>
                  <h3 className="hb-title flex items-center gap-2 text-[17px] leading-snug">
                    <Volume2 aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--hb-brand)]" />
                    Thuyết minh Giọng nói Tiếng Việt AI (Gemini TTS)
                  </h3>
                  <p className="hb-soft mt-1 max-w-2xl text-xs leading-relaxed">
                    Tạo bản thuyết minh âm thanh WAV sắc nét giới thiệu khối nhà đang chọn, lộ trình đường vào đang hiển thị hoặc toàn cảnh 33 khối nhà bệnh viện.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 border-t border-[var(--hb-line)] pt-3.5 sm:grid-cols-2">
                  <div>
                    <label className="hb-eyebrow mb-1.5 block text-[var(--hb-ink-soft)]">
                      Nội dung thuyết minh
                    </label>
                    <select
                      value={voiceScope}
                      onChange={(e) =>
                        setVoiceScope(e.target.value as 'overview' | 'block' | 'route')
                      }
                      className="hb-input"
                    >
                      <option value="block">Giới thiệu 1 khối nhà cụ thể</option>
                      <option value="route">Đọc hướng dẫn lộ trình đường vào hiện tại</option>
                      <option value="overview">Giới thiệu toàn cảnh BVĐK tỉnh Hòa Bình</option>
                    </select>
                  </div>

                  {voiceScope === 'block' && (
                    <div>
                      <label className="hb-eyebrow mb-1.5 block text-[var(--hb-ink-soft)]">
                        Chọn khối nhà
                      </label>
                      <select
                        value={voiceBlockId}
                        onChange={(e) => setVoiceBlockId(e.target.value)}
                        className="hb-input"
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

                <div className="border-t border-[var(--hb-line)] pt-3.5">
                  <button
                    type="button"
                    disabled={voiceLoading}
                    onClick={handleGenerateVoice}
                    className="hb-btn hb-btn-primary px-4 py-2"
                  >
                    {voiceLoading ? (
                      <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Volume2 aria-hidden="true" className="h-3.5 w-3.5" />
                    )}
                    {voiceLoading ? 'Đang tạo giọng nói AI...' : 'Tạo & Nghe Thuyết minh AI'}
                  </button>
                </div>
              </section>

              {voiceError && (
                <div className="hb-notice hb-notice-gold text-xs leading-relaxed">
                  {voiceError}
                </div>
              )}

              {voiceScript && (
                <section className="hb-sheet-flat space-y-3 p-4 sm:p-5">
                  <div className="hb-eyebrow">
                    Lời thuyết minh:
                  </div>
                  <p className="hb-selectable border-l-2 border-[var(--hb-line-strong)] pl-3 text-[13px] leading-relaxed text-[var(--hb-ink)]">
                    {voiceScript}
                  </p>
                  {voiceAudioUrl && (
                    <div className="flex flex-col gap-2.5 border-t border-[var(--hb-line)] pt-3.5 sm:flex-row sm:items-center">
                      <audio controls autoPlay src={voiceAudioUrl} className="h-10 w-full" />
                      <a
                        href={voiceAudioUrl}
                        download="thuyet-minh-bvdk-hoa-binh.wav"
                        className="hb-btn hb-btn-ghost shrink-0 justify-center px-3 py-2"
                      >
                        <Download aria-hidden="true" className="h-3.5 w-3.5" />
                        Tải WAV
                      </a>
                    </div>
                  )}
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
