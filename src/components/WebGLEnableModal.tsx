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
      className="fixed inset-0 z-[1090] flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(8, 19, 16, 0.68)' }}
      onClick={onClose}
    >
      <div
        className="hb-sheet hb-rise flex max-h-[94vh] w-full max-w-[560px] flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Masthead rule: pine + ochre */}
        <div className="flex h-[3px] shrink-0" aria-hidden="true">
          <span className="h-full w-[76%]" style={{ backgroundColor: 'var(--hb-brand)' }} />
          <span className="h-full flex-1" style={{ backgroundColor: 'var(--hb-gold)' }} />
        </div>

        {/* Header — an advisory notice from the guide */}
        <div
          className="hb-panel-head relative shrink-0 px-5 pb-4 pt-4 sm:px-6 sm:pb-5 sm:pt-5"
          style={{ backgroundColor: 'var(--hb-surface-2)', borderBottom: '1px solid var(--hb-line)' }}
        >
          <div className="flex items-start gap-3 sm:gap-4">
            <span
              className="mt-0.5 hidden h-11 w-11 shrink-0 items-center justify-center rounded-[3px] sm:flex"
              style={{ backgroundColor: 'var(--hb-brand)', color: 'var(--hb-on-brand)' }}
            >
              <MonitorSmartphone className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="hb-eyebrow mb-2 pr-12 leading-[1.6] tracking-[0.14em] sm:pr-10">
                Hướng dẫn bật WebGL
              </div>
              <h2
                id="webgl-enable-title"
                className="hb-display pr-10 text-[22px] leading-[1.2] sm:pr-0 sm:text-[26px]"
              >
                {contextLost ? 'Kết nối đồ họa 3D vừa bị gián đoạn' : 'Chỉ một bước để xem mô hình 3D'}
              </h2>
              <p
                id="webgl-enable-desc"
                className="mt-2.5 text-[13px] leading-[1.7] sm:pr-2"
                style={{ color: 'var(--hb-ink-soft)' }}
              >
                {contextLost
                  ? 'Trình duyệt vừa tạm dừng GPU (thường do máy ngủ hoặc driver khởi động lại). Nhấn nút bên dưới để dựng lại mô hình 3D.'
                  : 'Trình duyệt hiện tại chưa bật WebGL nên chưa vẽ được mô hình 3D. Không cần làm gì phức tạp — bấm nút bên dưới, trang sẽ tự mở ở chế độ 3D đã bật sẵn WebGL.'}
              </p>
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label="Đóng hướng dẫn bật WebGL"
            onClick={onClose}
            className="hb-btn hb-btn-ghost absolute right-3 top-3 h-11 w-11 border-transparent p-0 hover:bg-[var(--hb-surface-3)] sm:right-4 sm:top-4 sm:h-9 sm:w-9"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="hb-scroll hb-selectable flex-1 overflow-y-auto px-5 py-4 space-y-4 sm:px-6 sm:py-5">
          {/* ONE-CLICK primary action (Windows) */}
          {isWindows && (
            <div
              className="rounded-[4px] border p-3.5 sm:p-4"
              style={{
                backgroundColor: 'var(--hb-brand-soft)',
                borderColor: 'var(--hb-line)',
                borderLeft: '3px solid var(--hb-brand)',
              }}
            >
              <button
                type="button"
                onClick={handleOneClickLaunch}
                className="hb-btn hb-btn-primary min-h-[52px] w-full gap-2.5 px-4 py-3.5 text-[14px] leading-snug sm:text-[15px]"
              >
                <Rocket className="h-5 w-5 shrink-0" aria-hidden="true" />
                {launchState === 'opening'
                  ? 'Đang mở trình duyệt 3D...'
                  : 'Mở ngay bản 3D (tự bật WebGL)'}
              </button>
              {launchState === 'idle' ? (
                <p
                  className="mx-auto mt-3 max-w-[46ch] text-center text-[12px] leading-[1.7]"
                  style={{ color: 'var(--hb-ink-soft)' }}
                >
                  Một cửa sổ Chrome mới sẽ hiện mô hình 3D toàn khuôn viên. Nếu trình duyệt hỏi
                  &ldquo;Mở ứng dụng?&rdquo;, chọn <strong>Mở liên kết</strong> (có thể tích
                  &ldquo;Luôn cho phép&rdquo; để lần sau không hỏi lại).
                </p>
              ) : launchState === 'opening' ? (
                <p
                  className="mt-3 text-center text-[12px] leading-relaxed"
                  role="status"
                  style={{ color: 'var(--hb-brand)' }}
                >
                  Đang khởi động cửa sổ 3D...
                </p>
              ) : (
                <div
                  role="status"
                  className="mt-3 rounded-[3px] border px-3 py-2.5 text-[12px] leading-[1.7]"
                  style={{
                    backgroundColor: 'var(--hb-gold-soft)',
                    borderColor: 'var(--hb-line)',
                    borderLeft: '3px solid var(--hb-gold)',
                    color: 'var(--hb-ink-soft)',
                  }}
                >
                  Cửa sổ 3D chưa hiện? Bấm đúp biểu tượng{' '}
                  <strong style={{ color: 'var(--hb-ink)' }}>“Benh vien 3D (WebGL)”</strong> trên Desktop, hoặc mở{' '}
                  <button
                    type="button"
                    onClick={handleOneClickLaunch}
                    className="hb-link inline-block px-0.5 py-1.5 text-[12px] underline"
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
              className={`hb-btn min-h-11 flex-1 gap-2 px-4 py-2.5 text-[13.5px] font-semibold leading-snug ${
                isWindows ? 'hb-btn-ghost' : 'hb-btn-primary'
              }`}
            >
              <RefreshCw
                className={`h-4 w-4 shrink-0 ${retryState === 'checking' ? 'animate-spin' : ''}`}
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
              className="hb-btn hb-btn-ghost min-h-11 gap-1.5 px-3.5 py-2.5 text-[13.5px] font-semibold leading-snug"
            >
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              Kiểm tra WebGL
            </a>
          </div>

          {retryState === 'still-blocked' && (
            <div
              role="alert"
              className="hb-notice hb-notice-accent flex items-start gap-2.5 px-3.5 py-3 text-[12.5px] leading-[1.7]"
            >
              <ShieldAlert
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
                style={{ color: 'var(--hb-accent)' }}
              />
              <span>
                Trình duyệt này vẫn chưa bật WebGL. Cách dễ nhất:{' '}
                {isWindows ? 'bấm nút “Mở ngay bản 3D” ở trên hoặc biểu tượng ngoài Desktop. ' : ''}
                Còn nếu muốn tự bật, xem hướng dẫn thủ công bên dưới rồi khởi động lại trình duyệt.
              </span>
            </div>
          )}

          {/* Collapsible manual guide — keeps the popup simple for non-technical visitors */}
          <details
            className="group rounded-[4px] border"
            style={{ backgroundColor: 'var(--hb-surface)', borderColor: 'var(--hb-line-strong)' }}
          >
            <summary
              className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-3 text-[13px] font-semibold leading-snug marker:hidden [&::-webkit-details-marker]:hidden"
              style={{ color: 'var(--hb-ink)' }}
            >
              <span>Không tự mở được? Hướng dẫn thủ công cho {guide.name}</span>
              <ChevronDown
                className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180"
                aria-hidden="true"
                style={{ color: 'var(--hb-muted)' }}
              />
            </summary>
            <div
              className="border-t px-3.5 pb-3.5 pt-3.5"
              style={{ borderColor: 'var(--hb-line)', backgroundColor: 'var(--hb-surface-2)' }}
            >
              <ol className="space-y-2.5">
                {guide.steps.map((step, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-[13px] leading-[1.65]"
                    style={{ color: 'var(--hb-ink-soft)' }}
                  >
                    <span
                      className="mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-[2px] font-mono text-[10px] font-semibold tabular-nums"
                      style={{ backgroundColor: 'var(--hb-brand)', color: 'var(--hb-on-brand)' }}
                      aria-hidden="true"
                    >
                      {idx + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
              <div className="hb-notice hb-notice-gold mt-3.5 flex items-start gap-2.5 px-3 py-2.5 text-[12px] leading-[1.7]">
                <ShieldAlert
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                  style={{ color: 'var(--hb-gold)' }}
                />
                <span>
                  Kiểm tra nhanh: gõ{' '}
                  <span className="hb-kbd whitespace-nowrap text-[11px]">
                    chrome://gpu
                  </span>{' '}
                  vào ô địa chỉ — mục <em>WebGL</em> phải ghi “Hardware accelerated” hoặc “Available”.
                  Nếu vẫn khó, gọi tổng đài bệnh viện để được hỗ trợ trực tiếp.
                </span>
              </div>
              <a
                href="./launch-3d.cmd"
                download="launch-3d.cmd"
                className="hb-link mt-3.5 inline-flex items-center gap-1.5 py-1 text-[12px]"
              >
                <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Tải công cụ mở nhanh cho máy Windows khác
              </a>
            </div>
          </details>

          <div
            className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-t pt-3.5 text-[11.5px]"
            style={{ borderColor: 'var(--hb-line)', color: 'var(--hb-muted)' }}
          >
            <span>Cần hỗ trợ? Gọi tổng đài bệnh viện</span>
            <a
              href="tel:0353919595"
              className="hb-link inline-flex min-h-11 items-center gap-1.5 py-1.5 font-mono text-[12px] font-semibold tabular-nums sm:min-h-0 sm:py-0.5"
            >
              <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              0353.919.595
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
