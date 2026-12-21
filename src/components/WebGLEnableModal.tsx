import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  ExternalLink,
  MonitorSmartphone,
  Phone,
  RefreshCw,
  Rocket,
  ShieldAlert,
  X,
} from 'lucide-react';
import { detectBrowserFamily, type BrowserFamily } from '../utils/webgl';

interface WebGLEnableModalProps {
  open: boolean;
  /** True when the popup was triggered by an existing context being lost mid-session */
  contextLost?: boolean;
  onClose: () => void;
  /** Try to create the WebGL scene again without reloading */
  onRetry: () => void;
}

interface BrowserGuide {
  name: string;
  steps: string[];
}

const CHROMIUM_STEPS = [
  'Mở menu ⋮ (góc trên bên phải) → Cài đặt (Settings).',
  'Chọn mục Hệ thống (System) ở thanh bên trái.',
  'Bật công tắc “Sử dụng tăng tốc đồ họa khi có thể” (Use graphics acceleration when available).',
  'Nhấn “Khởi chạy lại” (Relaunch) để trình duyệt áp dụng thay đổi.',
];

const FIREFOX_STEPS = [
  'Mở menu ☰ → Cài đặt (Settings).',
  'Kéo xuống phần Hiệu suất (Performance).',
  'Bật “Sử dụng tăng tốc phần cứng khi có thể” và tắt “Chặn nội dung có thể gây chậm máy”.',
  'Khởi động lại Firefox.',
];

const SAFARI_STEPS = [
  'Mở Safari → Cài đặt (Settings) → Nâng cao (Advanced).',
  'Bật “Hiển thị các tính năng dành cho nhà phát triển web” nếu cần.',
  'Mở menu Phát triển (Develop) → thử tắt “Chế độ tương thích rủi ro cao”.',
  'Khởi động lại Safari.',
];

const BROWSER_GUIDES: Record<BrowserFamily, BrowserGuide> = {
  chromium: { name: 'Chrome / Edge / Cốc Cốc', steps: CHROMIUM_STEPS },
  firefox: { name: 'Firefox', steps: FIREFOX_STEPS },
  safari: { name: 'Safari', steps: SAFARI_STEPS },
  other: {
    name: 'Trình duyệt của bạn',
    steps: [
      'Mở Cài đặt trình duyệt và tìm mục Hệ thống / Hiệu suất / Đồ họa.',
      'Bật tăng tốc phần cứng (Hardware acceleration) nếu đang tắt.',
      'Khởi động lại trình duyệt rồi quay lại trang này.',
    ],
  },
};

type LaunchState = 'idle' | 'opening' | 'waiting';

/**
 * Popup that opens automatically when the visitor enters the site without
 * WebGL (or when the GPU context is lost).
 *
 * On Windows it offers a single big button: "Mở ngay bản 3D" which launches the
 * preconfigured Chrome profile (WebGL enabled) through the `bvweb3d://` handler
 * installed on this machine, so the visitor does not need to change any setting.
 * The manual guide stays available in a collapsible section.
 */
export function WebGLEnableModal({ open, contextLost = false, onClose, onRetry }: WebGLEnableModalProps) {
  const family = useMemo(
    () => (typeof navigator !== 'undefined' ? detectBrowserFamily(navigator.userAgent) : 'other'),
    [],
  );
  const isWindows = useMemo(
    () => (typeof navigator !== 'undefined' ? /Windows/i.test(navigator.userAgent) : false),
    [],
  );
  const guide = BROWSER_GUIDES[family];
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const [launchState, setLaunchState] = useState<LaunchState>('idle');
  const [retryState, setRetryState] = useState<'idle' | 'checking' | 'still-blocked'>('idle');

  useEffect(() => {
    if (!open) {
      setLaunchState('idle');
      setRetryState('idle');
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const timer = window.setTimeout(() => closeRef.current?.focus(), 60);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(timer);
    };
  }, [open, onClose]);

  // Once the external 3D browser window has been requested, after a short delay
  // switch to "waiting" so we can show where to look if nothing appeared.
  useEffect(() => {
    if (launchState !== 'opening') return;
    const timer = window.setTimeout(() => setLaunchState('waiting'), 2600);
    return () => window.clearTimeout(timer);
  }, [launchState]);

  if (!open) return null;

  const handleOneClickLaunch = () => {
    setLaunchState('opening');
    try {
      // Custom protocol registered on this PC (HKCU\Software\Classes\bvweb3d).
      // Browsers that do not know the protocol simply ignore the navigation.
      window.location.href = 'bvweb3d://open';
    } catch {
      setLaunchState('waiting');
    }
  };

  const handleRetry = () => {
    setRetryState('checking');
    window.setTimeout(() => {
      onRetry();
      window.setTimeout(() => {
        setRetryState((prev) => (prev === 'checking' ? 'still-blocked' : prev));
      }, 900);
    }, 30);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="webgl-enable-title"
      aria-describedby="webgl-enable-desc"
      className="fixed inset-0 z-[1090] flex items-center justify-center bg-slate-950/70 p-3 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="hb-scroll flex max-h-[94vh] w-full max-w-lg flex-col overflow-y-auto rounded-2xl border border-white/60 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start gap-3 border-b border-slate-200 bg-gradient-to-r from-sky-50 to-indigo-50 px-5 py-4 dark:border-slate-800 dark:from-slate-900 dark:to-slate-900">
          <span className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sky-700 text-white">
            <MonitorSmartphone className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2
              id="webgl-enable-title"
              className="text-base font-bold leading-tight text-slate-900 dark:text-white sm:text-lg"
            >
              {contextLost ? 'Kết nối đồ họa 3D vừa bị gián đoạn' : 'Chỉ một bước để xem mô hình 3D'}
            </h2>
            <p
              id="webgl-enable-desc"
              className="mt-1 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300"
            >
              {contextLost
                ? 'Trình duyệt vừa tạm dừng GPU (thường do máy ngủ hoặc driver khởi động lại). Nhấn nút bên dưới để dựng lại mô hình 3D.'
                : 'Trình duyệt hiện tại chưa bật WebGL nên chưa vẽ được mô hình 3D. Không cần làm gì phức tạp — bấm nút bên dưới, trang sẽ tự mở ở chế độ 3D đã bật sẵn WebGL.'}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label="Đóng hướng dẫn bật WebGL"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-white hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3.5 px-5 py-4">
          {/* ONE-CLICK primary action (Windows) */}
          {isWindows && (
            <div className="rounded-2xl border-2 border-sky-600 bg-sky-50/70 p-3.5 dark:border-sky-500 dark:bg-sky-950/40">
              <button
                type="button"
                onClick={handleOneClickLaunch}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-sky-800 sm:text-base"
              >
                <Rocket className="h-5 w-5 shrink-0" aria-hidden="true" />
                {launchState === 'opening'
                  ? 'Đang mở trình duyệt 3D...'
                  : 'Mở ngay bản 3D (tự bật WebGL)'}
              </button>
              {launchState === 'idle' ? (
                <p className="mt-2 text-center text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Một cửa sổ Chrome mới sẽ hiện mô hình 3D toàn khuôn viên. Nếu trình duyệt hỏi
                  &ldquo;Mở ứng dụng?&rdquo;, chọn <strong>Mở liên kết</strong> (có thể tích
                  &ldquo;Luôn cho phép&rdquo; để lần sau không hỏi lại).
                </p>
              ) : launchState === 'opening' ? (
                <p className="mt-2 text-center text-xs text-sky-800 dark:text-sky-200" role="status">
                  Đang khởi động cửa sổ 3D...
                </p>
              ) : (
                <div role="status" className="mt-2 rounded-lg bg-white/80 px-3 py-2 text-xs leading-relaxed text-slate-700 dark:bg-slate-900/70 dark:text-slate-200">
                  Cửa sổ 3D chưa hiện? Bấm đúp biểu tượng{' '}
                  <strong>“Benh vien 3D (WebGL)”</strong> trên Desktop, hoặc mở{' '}
                  <button
                    type="button"
                    onClick={handleOneClickLaunch}
                    className="font-semibold text-sky-700 underline dark:text-sky-300"
                  >
                    thử lại nút này
                  </button>
                  . Nếu vẫn không được, xem hướng dẫn thủ công bên dưới.
                </div>
              )}
            </div>
          )}

          {/* Secondary: already enabled WebGL manually? */}
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={handleRetry}
              className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                isWindows
                  ? 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
                  : 'bg-sky-700 text-white hover:bg-sky-800'
              }`}
            >
              <RefreshCw
                className={`h-4 w-4 ${retryState === 'checking' ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {retryState === 'checking'
                ? 'Đang kiểm tra lại...'
                : contextLost
                  ? 'Bật lại WebGL & thử lại'
                  : 'Tôi đã bật WebGL — thử lại'}
            </button>
            <a
              href="https://get.webgl.org/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              Kiểm tra WebGL
            </a>
          </div>

          {retryState === 'still-blocked' && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-3 text-xs leading-relaxed text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Trình duyệt này vẫn chưa bật WebGL. Cách dễ nhất:{' '}
                {isWindows ? 'bấm nút “Mở ngay bản 3D” ở trên hoặc biểu tượng ngoài Desktop. ' : ''}
                Còn nếu muốn tự bật, xem hướng dẫn thủ công bên dưới rồi khởi động lại trình duyệt.
              </span>
            </div>
          )}

          {/* Collapsible manual guide — keeps the popup simple for non-technical visitors */}
          <details className="group rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-3 text-sm font-semibold text-slate-800 dark:text-slate-100">
              <span>Không tự mở được? Hướng dẫn thủ công cho {guide.name}</span>
              <ChevronDown
                className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="border-t border-slate-200 px-3.5 pb-3.5 pt-3 dark:border-slate-700">
              <ol className="space-y-2">
                {guide.steps.map((step, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-[13px] leading-relaxed text-slate-700 dark:text-slate-200"
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-700 font-mono text-[11px] font-bold text-white">
                      {idx + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
              <div className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Kiểm tra nhanh: gõ{' '}
                  <span className="whitespace-nowrap rounded bg-white/70 px-1 font-mono text-[11px] dark:bg-slate-900/70">
                    chrome://gpu
                  </span>{' '}
                  vào ô địa chỉ — mục <em>WebGL</em> phải ghi “Hardware accelerated” hoặc “Available”.
                  Nếu vẫn khó, gọi tổng đài bệnh viện để được hỗ trợ trực tiếp.
                </span>
              </div>
              <a
                href="./launch-3d.cmd"
                download="launch-3d.cmd"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 hover:underline dark:text-sky-400"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Tải công cụ mở nhanh cho máy Windows khác
              </a>
            </div>
          </details>

          <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span>Cần hỗ trợ? Gọi tổng đài bệnh viện</span>
            <a
              href="tel:0353919595"
              className="inline-flex items-center gap-1.5 font-mono font-bold text-sky-700 hover:underline dark:text-sky-400"
            >
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              0353.919.595
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
