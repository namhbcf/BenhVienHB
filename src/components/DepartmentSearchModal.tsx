import { useEffect, useState } from 'react';
import { Navigation, Search, X } from 'lucide-react';
import {
  CATEGORY_LABELS,
  searchHospitalBlocks,
  type BlockCategory,
} from '../data/hospitalData';

interface DepartmentSearchModalProps {
  open: boolean;
  onClose: () => void;
  onSelectBlock: (blockId: string) => void;
  onRouteToBlock: (blockId: string) => void;
}

export function DepartmentSearchModal({
  open,
  onClose,
  onSelectBlock,
  onRouteToBlock,
}: DepartmentSearchModalProps) {
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState<BlockCategory | 'all'>('all');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const matches = searchHospitalBlocks(query).filter(
    (b) => catFilter === 'all' || b.category === catFilter,
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tra cứu 33 khối nhà và khoa phòng"
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/60 dark:border-slate-700/80 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-200/80 dark:border-slate-800 px-4 py-3">
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo mã tòa nhà (B8, B6, B3, B7...) hoặc khoa (Tim mạch, Cấp cứu, Phụ sản, X-Quang...)"
            className="w-full bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            aria-label="Đóng cửa sổ tra cứu"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Category filter tabs */}
        <div className="flex items-center gap-1.5 border-b border-slate-200/80 dark:border-slate-800 px-4 py-2 overflow-x-auto">
          {(
            [
              ['all', 'Tất cả (33)'],
              ['clinical', 'Khám & điều trị'],
              ['admin', 'Hành chính'],
              ['service', 'Phục vụ & gửi xe'],
              ['utility', 'Kỹ thuật'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setCatFilter(key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                catFilter === key
                  ? 'bg-slate-900 dark:bg-sky-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Result list */}
        <div className="hb-scroll flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {matches.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              Không tìm thấy khoa phòng hoặc khối nhà phù hợp với &ldquo;{query}&rdquo;.
            </div>
          ) : (
            matches.map((block) => (
              <div
                key={block.id}
                className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/70"
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectBlock(block.id);
                    onClose();
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-red-600 dark:text-rose-400">
                      {block.code}
                    </span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {block.name}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      · {block.floors} tầng
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                    {CATEGORY_LABELS[block.category]} · {block.summary}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onRouteToBlock(block.id);
                    onClose();
                  }}
                  className="flex items-center gap-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/70 px-3 py-1.5 text-xs font-semibold text-sky-800 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/70 whitespace-nowrap shrink-0"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  Đường vào
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
