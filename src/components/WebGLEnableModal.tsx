import { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Gauge, MonitorSmartphone, Phone, RefreshCw, ShieldAlert, X } from 'lucide-react';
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
  note?: string;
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
  'Bỏ chọn “Sử dụng tăng tốc phần cứng khi có thể” rồi chọn lại — hoặc tắt “Chặn nội dung có thể gây chậm máy”.',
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

/**
 * Popup that opens automatically when the visitor enters the site without
 * WebGL (or when the GPU context is lost). It guides them to turn hardware
 * acceleration on and offers a one-click retry.
 */
export function WebGLEnableModal({ open, contextLost = false, onClose, onRetry }: WebGLEnableModalProps) {
  const family = useMemo(
    () => (typeof navigator !== 'undefined' ? detectBrowserFamily(navigator.userAgent) : 'other'),
    [],
  );
  const guide = BROWSER_GUIDES[family];
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const [retryState, setRetryState] = useState<'idle' | 'checking' | 'still-blocked'>('idle');

  useEffect(() => {
    if (!open) {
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

  if (!open) return null;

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
        className="hb-scroll flex max-h-[92vh] w-full max-w-lg flex-col overflow-y-auto rounded-2xl border border-white/60 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3 border-b border-slate-200 bg-gradient-to-r from-sky-50 to-indigo-50 px-5 py-4 dark:border-slate-800 dark:from-slate-900 dark:to-slate-900">
          <span className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sky-700 text-white">
            <MonitorSmartphone className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="webgl-enable-title" className="text-base font-bold leading-tight text-slate-900 dark:text-white sm:text-lg">
              {contextLost ? 'Kết nối đồ họa 3D vừa bị gián đoạn' : 'Bật WebGL để xem mô hình 3D'}
            </h2>
            <p id="webgl-enable-desc" className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {contextLost
                ? 'Trình duyệt vừa tạm dừng GPU (thường do máy ngủ hoặc driver khởi động lại). Nhấn “Bật lại WebGL & thử lại” để dựng lại mô hình 3D.'
                : 'Mô hình 3D mở mái toàn khuôn viên bệnh viện sử dụng WebGL. Trình duyệt của bạn đang tắt WebGL hoặc chưa bật tăng tốc đồ họa, nên mô hình chưa hiển thị được.'}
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

        <div className="space-y-4 px-5 py-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-800/60">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Gauge className="h-4 w-4 text-sky-700 dark:text-sky-400" aria-hidden="true" />
              Hướng dẫn cho {guide.name}
            </div>
            <ol className="mt-2.5 space-y-2">
              {guide.steps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-slate-700 dark:text-slate-200">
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
                Nếu đang dùng Remote Desktop, máy ảo hoặc trình duyệt bị quản trị công ty khóa GPU: hãy thử mở trang này
                bằng Chrome/Edge mới nhất trên chính máy tính đó. Ô địa chỉ trình duyệt cũng có thể nhập{' '}
                <span className="whitespace-nowrap rounded bg-white/70 px-1 font-mono text-[11px] dark:bg-slate-900/70">chrome://gpu</span>{' '}
                để xem mục <em>WebGL</em> có ghi “Unavailable” hay không.
              </span>
            </div>
          </div>

          {retryState === 'still-blocked' && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-3 text-xs leading-relaxed text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                WebGL vẫn chưa được bật. Hãy làm theo hướng dẫn ở trên rồi <strong>khởi động lại trình duyệt</strong>,
                sau đó quay lại trang này và nhấn “Bật WebGL &amp; thử lại”.
              </span>
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => {
                setRetryState('checking');
                // Give the scene a moment to mount and report back; if it fails
                // again the parent keeps this dialog open and we explain why.
                window.setTimeout(() => {
                  onRetry();
                  window.setTimeout(() => {
                    setRetryState((prev) => (prev === 'checking' ? 'still-blocked' : prev));
                  }, 900);
                }, 30);
              }}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-sky-800"
            >
              <RefreshCw
                className={`h-4 w-4 ${retryState === 'checking' ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {retryState === 'checking' ? 'Đang kiểm tra lại...' : contextLost ? 'Bật lại WebGL & thử lại' : 'Bật WebGL & thử lại'}
            </button>
            <a
              href="https://get.webgl.org/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              Kiểm tra WebGL
            </a>
          </div>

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
