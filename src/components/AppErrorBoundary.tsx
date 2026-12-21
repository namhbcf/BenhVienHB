import { Component, type ErrorInfo, type ReactNode } from 'react';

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
      <div className="flex min-h-screen w-full items-center justify-center bg-slate-100 p-6 dark:bg-slate-950">
        <div
          role="alert"
          className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xl dark:border-slate-700 dark:bg-slate-900"
        >
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">
            Không hiển thị được giao diện 3D
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Trình duyệt gặp lỗi khi tải mô hình bệnh viện. Bạn có thể tải lại trang, hoặc gọi tổng đài
            bệnh viện <a className="font-semibold text-sky-700 underline dark:text-sky-400" href="tel:0353919595">0353.919.595</a>{' '}
            để được hướng dẫn trực tiếp.
          </p>
          <p className="mt-2 break-words text-[11px] text-slate-500 dark:text-slate-400">
            {error.message}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-700"
            >
              Tải lại trang
            </button>
            <a
              href="tel:115"
              className="rounded-xl border-2 border-rose-600 px-4 py-2.5 text-sm font-bold text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40"
            >
              Cấp cứu 115
            </a>
          </div>
        </div>
      </div>
    );
  }
}
