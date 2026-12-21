import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Phone, RotateCw } from 'lucide-react';

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  error: Error | null;
}

/**
 * Last-resort guard so a rendering failure (blocked WebGL, driver crash, broken
 * browser extension) never turns the whole page into a blank white screen for
 * patients. Shows a readable Vietnamese message and a hard reload button.
 */
export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[AppErrorBoundary]', error, info.componentStack);
  }

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="hb-selectable flex min-h-screen w-full items-center justify-center bg-[var(--hb-bg)] p-5 sm:p-8">
        <div
          role="alert"
          className="hb-sheet w-full max-w-xl overflow-hidden"
        >
          {/* Masthead: giấy mực + đường kẻ đỏ gạch của sổ tay */}
          <div className="border-b border-[var(--hb-line)] bg-[var(--hb-surface-2)] px-6 py-4 sm:px-8">
            <div className="flex items-center justify-between gap-3">
              <span className="hb-eyebrow text-[var(--hb-brand)]">
                Bệnh viện Đa khoa Hòa Bình · Sổ tay chỉ dẫn 3D
              </span>
              <span className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[var(--hb-accent)] uppercase">
                Sự cố hiển thị
              </span>
            </div>
          </div>

          <div className="px-6 py-7 sm:px-8">
            <div className="flex items-start gap-4">
              <span
                aria-hidden="true"
                className="hb-serif hidden h-12 w-12 shrink-0 items-center justify-center rounded-[3px] border border-[var(--hb-accent)] bg-[var(--hb-accent-soft)] text-2xl font-semibold text-[var(--hb-accent)] sm:flex"
              >
                !
              </span>
              <div className="min-w-0">
                <h1 className="hb-display text-2xl sm:text-[28px]">
                  Không hiển thị được giao diện 3D
                </h1>
                <p className="hb-soft mt-3 text-sm leading-relaxed">
                  Trình duyệt gặp lỗi khi tải mô hình bệnh viện. Bạn có thể tải lại trang, hoặc gọi tổng đài
                  bệnh viện <a className="hb-link tabular-nums whitespace-nowrap" href="tel:0353919595">0353.919.595</a>{' '}
                  để được hướng dẫn trực tiếp.
                </p>
              </div>
            </div>

            <div className="mt-6">
              <div className="hb-rule-label">Chi tiết kỹ thuật</div>
              <p className="hb-inset mt-2.5 break-words px-3 py-2.5 font-mono text-[11px] leading-relaxed text-[var(--hb-muted)]">
                {error.message}
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-[var(--hb-line)] pt-5">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="hb-btn hb-btn-primary px-4 py-2.5 text-[13px]"
              >
                <RotateCw aria-hidden="true" className="h-3.5 w-3.5" />
                Tải lại trang
              </button>
              <a
                href="tel:115"
                className="hb-btn hb-btn-ghost border-[var(--hb-accent)] px-4 py-2.5 text-[13px] text-[var(--hb-accent)] hover:bg-[var(--hb-accent-soft)]"
              >
                <Phone aria-hidden="true" className="h-3.5 w-3.5" />
                Cấp cứu 115
              </a>
            </div>
          </div>

          <div className="hb-panel-foot flex flex-wrap items-center justify-between gap-2 px-6 py-2.5 sm:px-8">
            <span className="hb-eyebrow">Hướng dẫn trực tiếp qua tổng đài</span>
            <span className="font-mono text-[10px] tracking-[0.08em] text-[var(--hb-muted)]">
              BVHB · 0353.919.595 · 115
            </span>
          </div>
        </div>
      </div>
    );
  }
}
